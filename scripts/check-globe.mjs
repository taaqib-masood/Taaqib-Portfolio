import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { isLand } from "../src/lib/land-mask.ts";

// Inland cities: at 1° resolution coastal cities (Dubai, Chennai) can land on a sea cell, which is
// fine since globe markers use real coordinates. Inland points prove the map isn't flipped or mirrored.
for (const [name, lat, lon] of [["Riyadh", 24.7, 46.7], ["Delhi", 28.6, 77.2], ["Madrid", 40.4, -3.7], ["Brasilia", -15.8, -47.9], ["Alice Springs", -23.7, 133.9], ["Denver", 39.7, -105.0]])
  assert.ok(isLand(lat, lon), `${name} should be land`);
for (const [name, lat, lon] of [["mid-Atlantic", 30, -40], ["mid-Pacific", 0, -150], ["Indian Ocean", -20, 75]])
  assert.ok(!isLand(lat, lon), `${name} should be ocean`);
console.log("PASS: land mask orientation");

// Day/night: at the March equinox, 12:00 UTC, the sun is overhead near (0°, 0°).
const { subsolarPoint, getVisitor } = await import("../src/lib/visitor-location.ts");
const s = subsolarPoint(new Date(Date.UTC(2026, 2, 20, 12, 0)));
assert.ok(Math.abs(s.lat) < 1.5 && Math.abs(s.lon) < 1, `equinox subsolar point ${JSON.stringify(s)}`);
const june = subsolarPoint(new Date(Date.UTC(2026, 5, 21, 0, 0)));
assert.ok(june.lat > 23 && Math.abs(Math.abs(june.lon) - 180) < 1, "June solstice midnight UTC: sun over the Pacific, tropic of Cancer");

// Visitor arc: London in September (BST, UTC+1) sees Dubai (UTC+4) as +3h.
process.env.TZ = "Europe/London";
const v = getVisitor(new Date(Date.UTC(2026, 8, 24, 12)));
assert.equal(v?.city, "London");
assert.ok(v.label.endsWith("DXB +3H"), v.label);
process.env.TZ = "Asia/Dubai";
assert.equal(getVisitor()?.sameZone, true);
console.log("PASS: sun position (equinox, solstice) and visitor timezone arc offsets");

// UAE mask (Natural Earth 10m): its cities are inside, neighbours are not, Oman's Musandam included.
const { inUae, uaeDots, dubaiDots } = await import("../src/lib/uae-mask.ts");
for (const [name, lat, lon] of [["Dubai", 25.2, 55.3], ["Burj Khalifa", 25.1972, 55.2744], ["Abu Dhabi island", 24.47, 54.37], ["Al Ain", 24.2, 55.7], ["Fujairah", 25.12, 56.3], ["Sharjah", 25.34, 55.42]])
  assert.ok(inUae(lat, lon), `${name} should be in the UAE`);
for (const [name, lat, lon] of [["Doha", 25.29, 51.53], ["Muscat", 23.59, 58.41], ["Riyadh", 24.7, 46.7], ["Gulf", 26.0, 54.0], ["Musandam", 26.1, 56.25]])
  assert.ok(!inUae(lat, lon), `${name} should be outside the UAE`);
assert.ok(uaeDots().length > 10000 && dubaiDots().length > 10000, "UAE dot layers too sparse");
// Sea near Dubai excludes every country's land, not just the UAE's.
const { seaDots } = await import("../src/lib/uae-mask.ts");
const sea = seaDots();
const isSea = (lat, lon) => sea.some(([a, b]) => Math.abs(a - lat) < 0.021 && Math.abs(b - lon) < 0.021);
for (const [name, lat, lon] of [["the Gulf off Dubai", 25.4, 55.0], ["the Strait of Hormuz", 26.5, 56.5]]) assert.ok(isSea(lat, lon), `${name} should be sea`);
for (const [name, lat, lon] of [["Oman's Hajar, by Hatta", 24.95, 56.15], ["Musandam", 26.1, 56.25], ["Qeshm island", 26.85, 55.9], ["the Burj", 25.1972, 55.2744]]) assert.ok(!isSea(lat, lon), `${name} should be land`);
console.log("PASS: UAE mask, sea around Dubai");

// Dubai landmarks: the Palm sits offshore at its real place, the towers on land, the Burj has its real shape.
const { palmDots, PALM, TOWERS, buildBurj } = await import("../src/lib/dubai.ts");
const km = (a, b) => Math.hypot((a[0] - b[0]) * 110.95, (a[1] - b[1]) * 100.7);
const palm = palmDots();
assert.ok(palm.every((p) => km(p, [PALM.lat, PALM.lon]) < 6), "Palm dots stay within ~6 km of Palm Jumeirah");
assert.ok(palm.filter((p) => !inUae(...p)).length > palm.length * 0.85, "the Palm is offshore");
assert.ok(TOWERS.every(([lat, lon]) => inUae(lat, lon)), "towers stand on land");
const burjAt = [25.1972, 55.2744];
assert.ok(TOWERS.every((a) => km(a, burjAt) > 1 && TOWERS.every((b) => a === b || km(a, b) > 0.55)), "drawn tall, towers would merge if closer than ~0.6 km");
const { body } = buildBurj();
body.computeBoundingBox();
assert.ok(Math.abs(body.boundingBox.min.y) < 1e-6 && Math.abs(body.boundingBox.max.y - 1) < 1e-6, "unit height, base at 0");
const pos = body.getAttribute("position");
const reach = (y0, y1) => { let r = 0; for (let i = 0; i < pos.count; i++) if (pos.getY(i) >= y0 && pos.getY(i) <= y1) r = Math.max(r, Math.hypot(pos.getX(i), pos.getZ(i))); return r; };
assert.ok(reach(0, 0.02) > 0.1 && reach(0.6, 0.7) < reach(0.3, 0.4) && reach(0.3, 0.4) < reach(0, 0.02), "wings step back as it rises");
assert.ok(reach(0.84, 1) <= 0.012, "the top ~16% is the spire");
for (const a of [90, 210, 330]) { // three wings at the base, 120° apart (plan x/y becomes x/-z once extruded upright)
  const dir = [Math.cos((a * Math.PI) / 180), -Math.sin((a * Math.PI) / 180)];
  let best = 0;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0.02) best = Math.max(best, pos.getX(i) * dir[0] + pos.getZ(i) * dir[1]);
  assert.ok(best > 0.1, `wing at ${a}°`);
}
console.log("PASS: Palm offshore, towers on land, Burj shape (3 wings, setbacks, spire)");

// React Three Fiber copies each uniform of an inline <shaderMaterial uniforms={...}> into a new object, so
// values a scene changes every frame (fades, time, focus) never reach the GPU. Scenes build their own.
const src = new URL("../src/", import.meta.url);
for (const f of readdirSync(src, { recursive: true }).filter((f) => f.endsWith(".tsx"))) {
  const code = readFileSync(new URL(f, src), "utf8").replace(/\/\/.*$/gm, "");
  assert.ok(!/<shaderMaterial[^>]*uniforms=/.test(code), `${f}: build the ShaderMaterial with new THREE.ShaderMaterial(...) so live uniforms reach the GPU`);
}
console.log("PASS: WebGL scenes own their shader materials, so per-frame uniforms reach the GPU");
