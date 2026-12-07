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

/** Tower silhouettes, each built at unit height by buildTower. */
export type TowerShape = "slab" | "setback" | "taper" | "crown" | "twist" | "wedge" | "lens";

/**
 * Supertalls around the Burj at real heights: [lat, lon, height m, landmark shape, generic shape, footprint
 * as a fraction of height, yaw in degrees]. The landmark shapes echo the real towers at those spots (the
 * Emirates Towers' wedges, Address Downtown, Cayan's twist, Princess Tower, Marina 101, Almas); the generic
 * ones are plain modern towers. Drawn far taller than life, neighbouring towers would merge, so they stand at
 * least ~0.6 km apart and 1 km from the Burj. Natural Earth's 10m coast runs ~0.5 km inland of today's Marina
 * waterfront, so the Marina towers follow the drawn coast.
 */
export const TOWERS: [lat: number, lon: number, height: number, landmark: TowerShape, generic: TowerShape, width: number, yaw: number][] = [
  // Sheikh Zayed Road, running north-east past DIFC to the Emirates Towers
  [25.203, 55.266, 330, "setback", "setback", 0.13, 44], [25.2078, 55.2705, 356, "crown", "taper", 0.12, 40],
  [25.2127, 55.2749, 333, "taper", "slab", 0.1, 44], [25.2175, 55.2794, 355, "wedge", "crown", 0.15, 10], [25.2223, 55.2839, 309, "wedge", "setback", 0.15, 70],
  // Downtown and Business Bay: Address Downtown by the Burj
  [25.2028, 55.2852, 302, "taper", "twist", 0.13, 30], [25.1857, 55.2577, 355, "slab", "crown", 0.13, 62], [25.1845, 55.269, 270, "setback", "slab", 0.15, 15],
  // Dubai Marina, on the waterfront by the Palm (Cayan, 23 Marina, Princess, Marina 101, Elite, The Torch), and JLT (Almas) behind it
  [25.0632, 55.1336, 307, "twist", "slab", 0.12, 20], [25.0674, 55.1368, 392, "setback", "taper", 0.12, 46], [25.0711, 55.1416, 413, "crown", "setback", 0.11, 40],
  [25.0755, 55.1446, 425, "crown", "crown", 0.12, 46], [25.0791, 55.1496, 380, "setback", "twist", 0.12, 50], [25.0836, 55.1528, 352, "taper", "slab", 0.11, 44],
  [25.0569, 55.1408, 360, "lens", "setback", 0.15, 135], [25.0629, 55.1468, 300, "slab", "taper", 0.12, 45], [25.0689, 55.1528, 285, "slab", "crown", 0.13, 45],
];

/** Low and mid-rise blocks for depth around Downtown and JLT: [lat, lon, height m, yaw]. Seeded, so stable. */
export function lowBlocks(): [lat: number, lon: number, height: number, yaw: number][] {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const out: [number, number, number, number][] = [];
  for (const [lat, lon, n, spread] of [[25.1972, 55.2744, 18, 0.024], [25.0629, 55.1468, 8, 0.012]] as const)
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2, r = spread * (0.35 + 0.65 * Math.sqrt(rand()));
      out.push([lat + r * Math.sin(a), lon + r * Math.cos(a), 60 + rand() * 120, rand() * 90]);
    }
  return out;
}

const box = (w: number, d: number, h: number, y = 0, segs = 1) => new THREE.BoxGeometry(w, h, d, 1, segs, 1).translate(0, y + h / 2, 0);
const prism = (r: number, h: number, sides: number, y = 0, top = r) => new THREE.CylinderGeometry(top, r, h, sides).translate(0, y + h / 2, 0);

/** Unit-height tower, base at y = 0, `w` = footprint as a fraction of height; body plus its crisp outline. */
export function buildTower(shape: TowerShape, w: number): { body: THREE.BufferGeometry; edges: THREE.BufferGeometry } {
  const parts: THREE.BufferGeometry[] = [];
  const mast = (y: number) => parts.push(prism(0.006, 1 - y, 6, y, 0.002));
  if (shape === "slab") parts.push(box(w, w * 0.62, 1));
  if (shape === "setback") { parts.push(box(w, w, 0.6), box(w * 0.8, w * 0.8, 0.2, 0.6), box(w * 0.58, w * 0.58, 0.1, 0.8)); mast(0.9); }
  if (shape === "taper") { parts.push(prism(w * 0.7, 0.84, 4, 0, w * 0.45).rotateY(Math.PI / 4), prism(w * 0.45, 0.06, 4, 0.84, w * 0.2).rotateY(Math.PI / 4)); mast(0.9); }
  if (shape === "crown") { parts.push(box(w, w, 0.8), box(w * 0.86, w * 0.86, 0.06, 0.8), prism(w * 0.55, 0.06, 4, 0.86, 0).rotateY(Math.PI / 4)); mast(0.92); }
  if (shape === "lens") parts.push(prism(w * 0.5, 0.94, 20, 0, w * 0.42).scale(1, 1, 0.5), prism(w * 0.42, 0.06, 20, 0.94, 0.004).scale(1, 1, 0.5));
  if (shape === "twist") {
    // Cayan: a square shaft turned a quarter as it rises.
    const g = box(w, w, 1, 0, 24), p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const a = (p.getY(i) * Math.PI) / 2, x = p.getX(i), z = p.getZ(i);
      p.setXYZ(i, x * Math.cos(a) - z * Math.sin(a), p.getY(i), x * Math.sin(a) + z * Math.cos(a));
    }
    parts.push(g);
  }
  if (shape === "wedge") {
    // Emirates Towers: a triangle in plan, its top sliced on a slope.
    const g = prism(w * 0.62, 1, 3), p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.5) p.setY(i, 1 - 0.16 * (0.5 - p.getX(i) / (w * 1.24)));
    parts.push(g);
  }
  const body = mergeGeometries(parts.map((g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute("uv"); n.deleteAttribute("normal"); return n; }))!;
  body.computeVertexNormals();
  return { body, edges: new THREE.EdgesGeometry(body, 30) };
}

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

/** Y-shaped floor plan: a hexagonal core and three wings with rounded tips, `reach` = each wing's length. */
function plan(reach: number[], tip = 6) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < 3; i++) {
    const { a, d, p } = wingAxes(i);
    pts.push(new THREE.Vector2(Math.cos(a - Math.PI / 3), Math.sin(a - Math.PI / 3)).multiplyScalar(CORE)); // valley before this wing
    const centre = reach[i] - HALF;
    if (centre <= CORE * 0.6) { pts.push(d.clone().multiplyScalar(CORE)); continue; } // wing fully set back
    pts.push(d.clone().multiplyScalar(CORE * 0.6).addScaledVector(p, -HALF));
    const arc: THREE.Vector2[] = [];
    for (let k = 0; k <= tip; k++) {
      const t = -Math.PI / 2 + (k / tip) * Math.PI;
      arc.push(d.clone().multiplyScalar(centre + Math.cos(t) * HALF).addScaledVector(p, Math.sin(t) * HALF));
    }
    pts.push(...arc, d.clone().multiplyScalar(CORE * 0.6).addScaledVector(p, HALF));
  }
  return pts;
}

/**
 * Unit-height Burj Khalifa: 28 tiers whose wings step back one at a time in a spiral (27 setbacks),
 * then a tapering crown and the spire. Base at y = 0; wing 0 points along -z (north once placed).
 * Returns the merged body and its line drawing: the vertical creases, the base and the crown. (Rings at the
 * setbacks made it read as a stack of plates at this size.)
 */
export function buildBurj(): { body: THREE.BufferGeometry; edges: THREE.BufferGeometry } {
  const tiers = 28, top = 0.7, reach0 = 0.105;
  const step = (reach0 - CORE) / 9; // each wing steps back 9 times, until only the core is left
  const setbacks = [0, 0, 0];
  const parts: THREE.BufferGeometry[] = [];
  const lines: number[] = [];
  for (let j = 0; j < tiers; j++) {
    const y = (j * top) / tiers;
    if (j > 0) setbacks[(j - 1) % 3]++;
    const slab = new THREE.ExtrudeGeometry(new THREE.Shape(plan(setbacks.map((s) => reach0 - s * step), 10)), { depth: top / tiers, bevelEnabled: false });
    parts.push(slab.rotateX(-Math.PI / 2).translate(0, y, 0));
  }
  parts.push(new THREE.CylinderGeometry(0.022, CORE, 0.09, 12).translate(0, 0.745, 0)); // crown
  parts.push(new THREE.CylinderGeometry(0.013, 0.02, 0.04, 12).translate(0, 0.81, 0));
  parts.push(new THREE.ConeGeometry(0.011, 0.17, 12).translate(0, 0.915, 0)); // spire, tip at y = 1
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
