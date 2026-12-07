// Bundle budgets, checked after `next build` (npm run qa saves the build's output to .next/qa-build.txt).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const BUDGET = { firstLoadKb: 200, globeKb: 20 };

// Next's own "First Load JS" figure for the home page.
const out = readFileSync(".next/qa-build.txt", "utf8").replace(/\x1b\[[0-9;]*m/g, ""); // colour codes, if any
const home = out.match(/^[┌├└]\s+[ƒ○●λ]\s+\/\s+[\d.]+ k?B\s+([\d.]+) kB/m);
assert.ok(home, "the home page row in the build output");
const firstLoad = Number(home[1]);
assert.ok(firstLoad <= BUDGET.firstLoadKb, `first-load JS for / is ${firstLoad} kB (budget ${BUDGET.firstLoadKb} kB)`);

// The lazy globe chunk (three.js itself is shared and measured by Next above only once loaded).
const dir = ".next/static/chunks";
const globe = readdirSync(dir).filter((f) => f.endsWith(".js")).map((f) => readFileSync(`${dir}/${f}`)).filter((b) => b.includes("uCamKm"));
assert.equal(globe.length, 1, "exactly one globe chunk");
const globeKb = gzipSync(globe[0]).length / 1024;
assert.ok(globeKb <= BUDGET.globeKb, `globe chunk is ${globeKb.toFixed(1)} kB gzipped (budget ${BUDGET.globeKb} kB)`);

console.log(`PASS: first-load JS ${firstLoad} kB (≤ ${BUDGET.firstLoadKb}); globe chunk ${globeKb.toFixed(1)} kB gzipped (≤ ${BUDGET.globeKb})`);
