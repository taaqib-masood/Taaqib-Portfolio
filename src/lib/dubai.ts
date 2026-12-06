// Dubai for the hero globe: landmarks at their real coordinates. Buildings are drawn far taller than life
// (an 828 m tower is a fraction of a pixel on a 2-unit globe), so each one scales around its own base and
// the geography between them stays true.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const DEG = Math.PI / 180;
export const GLOBE_R = 2;

/** A point on (or above, with r) the hero globe. */
export const toVec = (lat: number, lon: number, r = GLOBE_R) =>
  new THREE.Vector3(r * Math.cos(lat * DEG) * Math.sin(lon * DEG), r * Math.sin(lat * DEG), r * Math.cos(lat * DEG) * Math.cos(lon * DEG));

/** Local axes at (lat, lon), globe-local: up (surface normal), east and north. */
export function surfaceAxes(lat: number, lon: number) {
  const up = toVec(lat, lon, 1);
  const east = new THREE.Vector3(Math.cos(lon * DEG), 0, -Math.sin(lon * DEG));
  return { up, east, north: new THREE.Vector3().crossVectors(up, east) };
}

/** Rotation that stands an object upright at (lat, lon): +y up, +x east, -z north. */
export function uprightAt(lat: number, lon: number) {
  const { up, east, north } = surfaceAxes(lat, lon);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, up, north.negate()));
}

export const BURJ = { lat: 25.1972, lon: 55.2744, height: 828 };
/** Palm Jumeirah's centre. */
export const PALM = { lat: 25.112, lon: 55.139 };

/**
 * Supertalls around the Burj at real heights: [lat, lon, height in m]. Positions are laid out in rows along
 * the real streets rather than surveyed: drawn far taller than life, neighbouring towers would merge, so
 * they stand at least ~0.6 km apart and 1 km from the Burj. Natural Earth's 10m coast runs ~0.5 km inland of
 * today's Marina waterfront, so the Marina row follows the drawn coast.
 */
export const TOWERS: [lat: number, lon: number, height: number][] = [
  // Sheikh Zayed Road, running north-east past DIFC
  [25.203, 55.266, 330], [25.2078, 55.2705, 356], [25.2127, 55.2749, 333], [25.2175, 55.2794, 355], [25.2223, 55.2839, 309],
  // Downtown and Business Bay
  [25.2028, 55.2852, 302], [25.1857, 55.2577, 355], [25.1845, 55.269, 270],
  // Dubai Marina, on the waterfront by the Palm, and JLT behind it
  [25.0632, 55.133, 307], [25.0672, 55.137, 392], [25.0712, 55.141, 413], [25.0753, 55.145, 425], [25.0793, 55.149, 380], [25.0833, 55.153, 352],
  [25.0569, 55.1408, 360], [25.0629, 55.1468, 300], [25.0689, 55.1528, 285],
];

/** Palm Jumeirah as dots: trunk, 16 fronds and the crescent breakwater, from its real shore point and heading. */
export function palmDots(step = 0.06): [lat: number, lon: number][] {
  const shore = { lat: 25.0975, lon: 55.153 }, heading = 318 * DEG; // trunk points out to sea, north-west
  const kmLon = 111.32 * Math.cos(shore.lat * DEG), kmLat = 110.95;
  // (u, v) in km: u along the trunk out to sea, v across it.
  const at = (u: number, v: number): [number, number] => {
    const north = u * Math.cos(heading) - v * Math.sin(heading), east = u * Math.sin(heading) + v * Math.cos(heading);
    return [shore.lat + north / kmLat, shore.lon + east / kmLon];
  };
  const out: [number, number][] = [];
  const strip = (u0: number, v0: number, u1: number, v1: number, width: number) => {
    const len = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(len / step)), m = Math.max(1, Math.round(width / step));
    const nu = -(v1 - v0) / len, nv = (u1 - u0) / len;
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        const t = i / n, w = (j / m - 0.5) * width;
        out.push(at(u0 + (u1 - u0) * t + nu * w, v0 + (v1 - v0) * t + nv * w));
      }
  };
  strip(0, 0, 2.3, 0, 0.45); // trunk
  // Fronds fan out from the trunk; their tips sit on a circle, the lowest ones splayed widest.
  for (let k = 0; k < 8; k++) {
    const attach = 0.55 + k * 0.22, phi = (100 - k * 12) * DEG;
    for (const s of [-1, 1]) strip(attach, s * 0.22, 1.7 + 1.9 * Math.cos(phi), s * 1.9 * Math.sin(phi), 0.09);
  }
  // Crescent: an ~11 km arc around the fronds, open towards the shore.
  const r = 2.6;
  for (let a = -128 * DEG; a <= 128 * DEG; a += step / r)
    for (const o of [-0.08, 0, 0.08]) out.push(at(2.4 + (r + o) * Math.cos(a), (r + o) * Math.sin(a)));
  return out;
}

// Burj plan, as fractions of its height: core radius and half the width of a wing.
const CORE = 0.034, HALF = 0.026;
const wingAxes = (i: number) => {
  const a = Math.PI / 2 + (i * 2 * Math.PI) / 3, d = new THREE.Vector2(Math.cos(a), Math.sin(a));
  return { a, d, p: new THREE.Vector2(-d.y, d.x) };
};

/**
 * Y-shaped floor plan: a hexagonal core and three wings with rounded tips, `reach` = each wing's length.
 * `tips[i]` holds the points of wing i's rounded tip, empty once the wing is fully set back.
 */
function plan(reach: number[], tip = 6) {
  const pts: THREE.Vector2[] = [], tips: THREE.Vector2[][] = [];
  for (let i = 0; i < 3; i++) {
    const { a, d, p } = wingAxes(i);
    pts.push(new THREE.Vector2(Math.cos(a - Math.PI / 3), Math.sin(a - Math.PI / 3)).multiplyScalar(CORE)); // valley before this wing
    const centre = reach[i] - HALF;
    if (centre <= CORE * 0.6) { pts.push(d.clone().multiplyScalar(CORE)); tips.push([]); continue; } // wing fully set back
    pts.push(d.clone().multiplyScalar(CORE * 0.6).addScaledVector(p, -HALF));
    const arc: THREE.Vector2[] = [];
    for (let k = 0; k <= tip; k++) {
      const t = -Math.PI / 2 + (k / tip) * Math.PI;
      arc.push(d.clone().multiplyScalar(centre + Math.cos(t) * HALF).addScaledVector(p, Math.sin(t) * HALF));
    }
    pts.push(...arc, d.clone().multiplyScalar(CORE * 0.6).addScaledVector(p, HALF));
    tips.push(arc);
  }
  return { pts, tips };
}

/**
 * Unit-height Burj Khalifa: 28 tiers whose wings step back one at a time in a spiral (27 setbacks),
 * then a tapering crown and the spire. Base at y = 0; wing 0 points along -z (north once placed).
 * Returns the merged body and its line drawing: the vertical creases, the ledge left by each setback,
 * the base and the crown. (Tiers stacked flush would otherwise draw a ring at every tier.)
 */
export function buildBurj(): { body: THREE.BufferGeometry; edges: THREE.BufferGeometry } {
  const tiers = 28, top = 0.7, reach0 = 0.105;
  const step = (reach0 - CORE) / 9; // each wing steps back 9 times, until only the core is left
  const setbacks = [0, 0, 0];
  const parts: THREE.BufferGeometry[] = [];
  const lines: number[] = [];
  let below = plan([reach0, reach0, reach0]);
  for (let j = 0; j < tiers; j++) {
    const y = (j * top) / tiers;
    if (j > 0) {
      // The ledge a setback leaves: the tip of the stepped wing on the tier below, plus the stretch of its
      // sides that the shorter wing above no longer covers.
      const w = (j - 1) % 3, arc = below.tips[w];
      setbacks[w]++;
      if (arc.length) {
        const { d, p } = wingAxes(w), from = Math.max(reach0 - setbacks[w] * step - HALF, CORE * 0.6);
        const ledge = [d.clone().multiplyScalar(from).addScaledVector(p, -HALF), ...arc, d.clone().multiplyScalar(from).addScaledVector(p, HALF)];
        for (let k = 0; k < ledge.length - 1; k++) lines.push(ledge[k].x, y, -ledge[k].y, ledge[k + 1].x, y, -ledge[k + 1].y);
      }
    }
    below = plan(setbacks.map((s) => reach0 - s * step));
    const slab = new THREE.ExtrudeGeometry(new THREE.Shape(below.pts), { depth: top / tiers, bevelEnabled: false });
    parts.push(slab.rotateX(-Math.PI / 2).translate(0, y, 0));
  }
  parts.push(new THREE.CylinderGeometry(0.022, CORE, 0.09, 6).translate(0, 0.745, 0)); // crown
  parts.push(new THREE.CylinderGeometry(0.013, 0.02, 0.04, 6).translate(0, 0.81, 0));
  parts.push(new THREE.ConeGeometry(0.011, 0.17, 6).translate(0, 0.915, 0)); // spire, tip at y = 1
  const body = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
  body.computeVertexNormals();
  const creases = new THREE.EdgesGeometry(body, 35).getAttribute("position");
  for (let i = 0; i < creases.count; i += 2) {
    const y0 = creases.getY(i), y1 = creases.getY(i + 1);
    if (Math.abs(y0 - y1) > 1e-6 || Math.min(y0, y1) > top - 1e-4 || Math.max(y0, y1) < 1e-6)
      lines.push(creases.getX(i), y0, creases.getZ(i), creases.getX(i + 1), y1, creases.getZ(i + 1));
  }
  const edges = new THREE.BufferGeometry();
  edges.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
  return { body, edges };
}
