"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BURJ, GLOBE_R, TOWERS, buildBurj, palmDots, toVec, uprightAt } from "@/lib/dubai";
import { dubaiDots, seaDots, uaeDots } from "@/lib/uae-mask";

/**
 * Set by the globe every frame: the Burj's drawn height in globe units (a marker on the globe, a tower
 * at the end of the scroll dive) and how far the skyline around it has risen, 0 to 1.
 */
export type DubaiScale = { height: number; rise: number };

const KM = GLOBE_R / 6371; // globe units per km

// Dark glass with fine floor lines, for the Burj and its neighbours. Lit by the real sun (the globe's
// day/night), with warm windows once it is night in Dubai.
const glassVertex = /* glsl */ `
uniform float uFloors; uniform float uRefHeight;
varying vec3 vNormalW; varying vec3 vPosW; varying float vH; varying float vFloors;
void main() {
  mat4 m = modelMatrix;
  float floors = uFloors;
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix;
    floors = uFloors * length(instanceMatrix[1].xyz) / uRefHeight; // same floor height as the Burj
  #endif
  vec4 w = m * vec4(position, 1.0);
  vPosW = w.xyz;
  vNormalW = normalize(mat3(m) * normal);
  vH = position.y;
  vFloors = floors;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const glassFragment = /* glsl */ `
uniform vec3 uSunDir; uniform float uNight; uniform float uBuild; uniform float uTime; uniform float uFade;
varying vec3 vNormalW; varying vec3 vPosW; varying float vH; varying float vFloors;
float hash(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  if (vH > uBuild) discard;
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vPosW);
  float day = 1.0 - uNight;
  float key = max(dot(N, uSunDir), 0.0);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 col = vec3(0.035, 0.04, 0.055) + vec3(0.26, 0.28, 0.34) * key * day + vec3(0.2, 0.22, 0.28) * fres;
  // Floors: anti-aliased lines, brighter at night. Where they would pack tighter than ~2 px, their average
  // glow instead, so nothing shimmers.
  float f = vH * vFloors;
  float aa = fwidth(f);
  float resolved = 1.0 - smoothstep(0.25, 0.5, aa);
  float line = 1.0 - smoothstep(0.0, aa * 1.2, 0.5 - abs(fract(f) - 0.5));
  col += vec3(0.75, 0.82, 0.95) * mix(0.05, line * 0.32, resolved) * mix(0.55, 1.0, uNight);
  // Night: a few floors lit warm, breathing slowly, once floors can be told apart.
  float lit = step(0.72, hash(floor(f) * 1.37 + vFloors)) * (0.75 + 0.25 * sin(uTime * 0.6 + floor(f)));
  col += vec3(1.0, 0.8, 0.55) * lit * resolved * uNight * 0.4;
  // A faint band of light climbs the Burj every 7 s.
  #ifndef USE_INSTANCING
    col += vec3(0.5, 0.55, 0.7) * exp(-pow((vH - (fract(uTime / 7.0) * 1.4 - 0.2)) / 0.025, 2.0)) * 0.3;
  #endif
  // While it builds, the newest floor glows.
  col += vec3(0.9, 0.95, 1.0) * (1.0 - smoothstep(0.0, 0.012, uBuild - vH)) * step(uBuild, 0.999);
  gl_FragColor = vec4(col, uFade);
}`;
const edgeVertex = /* glsl */ `
varying float vH;
void main() { vH = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const edgeFragment = /* glsl */ `
uniform float uBuild; uniform float uFade; uniform float uEdge; varying float vH;
void main() { if (vH > uBuild) discard; gl_FragColor = vec4(0.92, 0.95, 1.0, uEdge * uFade); }`;
// Aviation light on the spire: a soft point that flashes briefly every two seconds.
const lightVertex = /* glsl */ `
uniform float uPixelRatio;
void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = 7.0 * uPixelRatio; }`;
const lightFragment = /* glsl */ `
uniform float uTime; uniform float uFade; uniform float uOn;
void main() {
  float glow = pow(max(1.0 - length(gl_PointCoord - 0.5) * 2.0, 0.0), 2.0);
  float f = fract(uTime / 2.0);
  float blink = smoothstep(0.0, 0.04, f) * (1.0 - smoothstep(0.12, 0.22, f));
  gl_FragColor = vec4(1.0, 0.36, 0.3, glow * (0.25 + 0.75 * blink) * uOn * uFade);
}`;

// UAE land, the Gulf and the Palm as dots. Land and sea share one lattice with five levels of detail (see
// uae-mask): coarse levels show from afar, finer ones fade in once their spacing opens up on screen, so the
// coast stays sharp at every zoom without dots merging. The two finest levels exist only near Dubai and
// only come in for the close-up, so the way down shows one even grid. Dots shrink with the viewing angle so
// oblique rows stay apart, and dim on the night side like the rest of the globe.
const dotVertex = /* glsl */ `
uniform float uFade; uniform vec3 uSun; uniform float uHalfH; uniform vec3 uBurj; uniform float uPixelRatio; uniform float uCamKm;
uniform float uFine; uniform float uFill; uniform float uAppear; uniform float uAlpha;
attribute float aLevel;
varying float vAlpha;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec4 mv = viewMatrix * world;
  float dist = -mv.z;
  vec3 up = normalize(world.xyz - (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz);
  float facing = dot(up, normalize(cameraPosition - world.xyz));
  float fine = uFine * projectionMatrix[1][1] * uHalfH / dist;          // finest spacing on screen, device px
  float near = (1.0 - smoothstep(20.0, 30.0, distance(position, uBurj) / ${KM})) * (1.0 - smoothstep(50.0, 120.0, uCamKm));
  float own = fine * exp2(4.0 - aLevel);                                 // this dot's lattice spacing on screen
  float shown = aLevel < 0.5 ? 1.0 : smoothstep(2.5, 5.0, own);
  if (aLevel > 2.5) shown *= near;
  shown *= clamp(own * own, 0.3, 1.0); // packed tighter than a pixel apart, dots overlap: dim them so the UAE reads as a soft highlight
  float day = smoothstep(-0.12, 0.18, dot(normalize(position), uSun));
  vAlpha = uAlpha * shown * smoothstep(0.0, 0.3, facing) * mix(0.6, 1.0, day) * uFade * (1.0 - smoothstep(uAppear * 0.5, uAppear, dist));
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uFill * max(fine * mix(4.0, 1.0, near), 2.5) * max(facing, 0.25), 1.0, 3.5 * uPixelRatio);
}`;
const dotFragment = /* glsl */ `
varying float vAlpha;
void main() { gl_FragColor = vec4(1.0, 1.0, 1.0, vAlpha); }`;

function dots(points: [lat: number, lon: number, level?: number][]) {
  const pos = new Float32Array(points.length * 3), level = new Float32Array(points.length);
  points.forEach(([lat, lon, l = 0], i) => { toVec(lat, lon).toArray(pos, i * 3); level[i] = l; });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aLevel", new THREE.BufferAttribute(level, 1));
  return g;
}

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

/**
 * Dubai on the hero globe: the Burj Khalifa in dark glass, the towers around it, the UAE coast and the
 * Palm. Mounted inside the globe's rotating group; `sun` is the globe-local sun direction, `fade` the
 * globe's fade uniform.
 */
export function Dubai({ scale, sun, fade, animate }: {
  scale: React.MutableRefObject<DubaiScale>;
  sun: THREE.Vector3;
  fade: { value: number };
  animate: boolean;
}) {
  const burj = useRef<THREE.Group>(null);
  const skyline = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => {
    const { body, edges } = buildBurj();
    const prism = new THREE.CylinderGeometry(0.5, 0.5, 1, 6).translate(0, 0.5, 0).toNonIndexed();
    prism.computeVertexNormals();
    return {
      body, edges, prism,
      tip: new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.006, 0)]),
      land: dots([...uaeDots(), ...dubaiDots()]),
      sea: dots(seaDots()),
      palm: dots(palmDots(0.05)),
    };
  }, []);
  const base = useMemo(() => toVec(BURJ.lat, BURJ.lon), []);
  const upright = useMemo(() => uprightAt(BURJ.lat, BURJ.lon), []);
  // Towers rise outwards from the Burj, the nearest first.
  const towers = useMemo(() => TOWERS.map(([lat, lon, h]) => {
    const pos = toVec(lat, lon);
    return { pos, rot: uprightAt(lat, lon), ratio: h / BURJ.height, delay: Math.min(1, pos.distanceTo(base) / KM / 30) * 0.4 };
  }), [base]);

  // One set of live values, shared by every material here.
  const u = useMemo(() => ({
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSun: { value: sun }, uNight: { value: 0 }, uFade: fade,
    uBuild: { value: 1 }, uOn: { value: 1 }, uTime: { value: 0 }, uEdge: { value: 0.5 },
    uFloors: { value: 100 }, uRefHeight: { value: 1 }, uPixelRatio: { value: 1 }, uHalfH: { value: 300 }, uBurj: { value: base }, uCamKm: { value: 1e4 },
  }), [sun, fade, base]);
  const mats = useMemo(() => {
    const dot = (fine: number, fill: number, appear: number, alpha: number) => new THREE.ShaderMaterial({
      vertexShader: dotVertex, fragmentShader: dotFragment, transparent: true, depthWrite: false,
      uniforms: { ...u, uFine: { value: fine }, uFill: { value: fill }, uAppear: { value: appear }, uAlpha: { value: alpha } },
    });
    return {
      // polygonOffset keeps the line drawing in front of the faces it outlines
      glass: new THREE.ShaderMaterial({ vertexShader: glassVertex, fragmentShader: glassFragment, uniforms: u, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
      edge: new THREE.ShaderMaterial({ vertexShader: edgeVertex, fragmentShader: edgeFragment, uniforms: u, transparent: true, depthWrite: false }),
      light: new THREE.ShaderMaterial({ vertexShader: lightVertex, fragmentShader: lightFragment, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      land: dot(0.005 * (Math.PI / 180) * GLOBE_R, 0.4, 1e9, 0.6), // 0.005° lattice
      sea: dot(0.005 * (Math.PI / 180) * GLOBE_R, 0.3, 200 * KM, 0.22), // faint, and only within ~200 km of the camera
      palm: dot(0.05 * KM, 0.7, 250 * KM, 0.75), // fades in from 250 km away
    };
  }, [u]);

  useEffect(() => () => {
    Object.values(geo).forEach((g) => g.dispose());
    Object.values(mats).forEach((m) => m.dispose());
  }, [geo, mats]);

  const last = useRef({ height: -1, rise: -1 });
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), s: new THREE.Vector3(), up: base.clone().normalize(), w: new THREE.Vector3() }), [base]);
  useFrame((state) => {
    const g = burj.current, sky = skyline.current;
    if (!g || !sky) return;
    const t = state.clock.elapsedTime;
    u.uTime.value = animate ? t : 0;
    // Builds up once, floor by floor, as the globe appears; the light comes on when it tops out.
    u.uBuild.value = animate ? ease((t - 0.5) / 1.8) : 1;
    u.uOn.value = u.uBuild.value >= 1 ? 1 : 0;
    u.uPixelRatio.value = state.gl.getPixelRatio();
    u.uHalfH.value = (state.size.height * u.uPixelRatio.value) / 2;
    // Night once the sun is below Dubai's horizon.
    u.uNight.value = THREE.MathUtils.smoothstep(-tmp.up.dot(sun), -0.18, 0.12);
    if (g.parent) u.uSunDir.value.copy(sun).transformDirection(g.parent.matrixWorld);
    // Small on the globe, the line drawing makes the Burj read as a bright needle; up close it steps back
    // so the glass shows.
    const camDist = state.camera.position.distanceTo(g.getWorldPosition(tmp.w));
    u.uCamKm.value = camDist / KM;
    const onScreen = (scale.current.height * state.camera.projectionMatrix.elements[5] * u.uHalfH.value) / camDist;
    u.uEdge.value = 0.6 - 0.35 * THREE.MathUtils.smoothstep(onScreen, 60, 240);

    const { height, rise } = scale.current;
    if (height === last.current.height && rise === last.current.rise) return;
    last.current = { height, rise };
    g.scale.setScalar(height);
    u.uRefHeight.value = height;
    towers.forEach((tw, i) => {
      const k = ease((rise - tw.delay) / 0.6);
      const th = height * tw.ratio * k;
      sky.setMatrixAt(i, tmp.m.compose(tw.pos, tw.rot, tmp.s.set(th * 0.13, Math.max(th, 1e-9), th * 0.13)));
    });
    sky.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <points geometry={geo.land} material={mats.land} frustumCulled={false} />
      <points geometry={geo.sea} material={mats.sea} frustumCulled={false} />
      <points geometry={geo.palm} material={mats.palm} frustumCulled={false} />
      <group ref={burj} position={base} quaternion={upright}>
        <mesh geometry={geo.body} material={mats.glass} />
        <lineSegments geometry={geo.edges} material={mats.edge} />
        <points geometry={geo.tip} material={mats.light} />
      </group>
      <instancedMesh ref={skyline} args={[geo.prism, mats.glass, TOWERS.length]} frustumCulled={false} />
    </>
  );
}
