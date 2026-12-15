// One command for the whole QA pass.
//   npm run qa       lint, types, offline checks, build, bundle budgets, browser suites (~4 min)
//   npm run qa:fast  lint, types, offline checks (~20 s)
// A step's output is shown only when it fails. Browser failures leave traces and screenshots in test-results/
// and a report you can open with: npx playwright show-report
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";

const fast = process.argv.includes("--fast");
const node = (script) => `node --experimental-strip-types scripts/${script}.mjs`;
const OFFLINE = [
  "check-content", "check-consistency", "check-router", "check-ai-limits", "check-audience", "check-questions",
  "check-transcript", "check-agent", "check-embedding", "check-globe", "check-isr-cache", "check-temp-artifacts",
];
const steps = [
  ["lint", "npx next lint"],
  // Route types are regenerated first: types left by an older build can name routes that no longer exist.
  ["types", "rm -rf .next/types && npx next typegen && npx tsc --noEmit"],
  ...OFFLINE.map((s) => [s, node(s)]),
  ["agent graders", `${node("qa-agent")} --self-test`], // the real-model run itself is npm run qa:agent
  ...(process.env.RESEND_API_KEY ? [["check-mail", node("check-mail")]] : []), // needs a real key
  ...(fast ? [] : [
    ["build", "npx next build", ".next/qa-build.txt"],
    ["check-headers", node("check-headers")], // reads the built routes manifest
    ["bundle budgets", node("check-bundle")],
    ["browser suites", "npx playwright test"],
  ]),
];

const run = (cmd) => new Promise((resolve) => {
  const start = Date.now();
  const { FORCE_COLOR, ...env } = process.env; // any FORCE_COLOR, even "0", turns colours on
  const child = spawn(cmd, { shell: true, env: { ...env, NO_COLOR: "1" } });
  let out = "";
  child.stdout.on("data", (d) => (out += d));
  child.stderr.on("data", (d) => (out += d));
  child.on("close", (code) => resolve({ code, out, seconds: (Date.now() - start) / 1000 }));
});

const failed = [];
for (const [name, cmd, saveTo] of steps) {
  const r = await run(cmd);
  if (saveTo) writeFileSync(saveTo, r.out);
  console.log(`${r.code === 0 ? "✓" : "✗"} ${name.padEnd(22)}${r.seconds.toFixed(1).padStart(7)}s`);
  if (r.code !== 0) {
    failed.push(name);
    console.log(r.out.trim().split("\n").slice(-60).map((l) => `    ${l}`).join("\n"));
    if (name === "build") break; // nothing after it can run
  }
}
console.log(failed.length ? `\n✗ ${failed.length} step(s) failed: ${failed.join(", ")}` : `\n✓ All ${steps.length} steps passed.`);
process.exit(failed.length ? 1 : 0);
