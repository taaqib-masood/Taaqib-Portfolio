// Facts that live in more than one file must agree. Run offline: node --experimental-strip-types scripts/check-consistency.mjs
// The public repos appear in four places: the GitHub section's cards, the /api/github whitelist, the agent's
// system prompt and the agent's repo knowledge. Projects with a public repo must be among them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { projects, githubRepos } = await import("../src/data/projects.ts");
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const norm = (xs) => [...new Set(xs.map((x) => x.toLowerCase()))].sort();

const cardsBlock = read("src/components/GithubGraph.tsx").match(/const FALLBACK_REPOS: Repo\[\] = \[([\s\S]*?)\n\];/)?.[1];
const trackedBlock = read("src/app/api/github/route.ts").match(/const TRACKED_REPOS = new Set\(\[([\s\S]*?)\]\);/)?.[1];
const promptLine = read("src/app/api/chat/stream/route.ts").match(/public GitHub repositories are: ([^.]+)\./)?.[1];
assert.ok(cardsBlock && trackedBlock && promptLine, "repo lists are where this check expects them");

const cards = norm([...cardsBlock.matchAll(/name: "([^"]+)"/g)].map((m) => m[1]));
const tracked = norm([...trackedBlock.matchAll(/"([^"]+)"/g)].map((m) => m[1]));
const prompt = norm(promptLine.match(/\b[A-Za-z]+(?:-[A-Za-z0-9]+)+\b/g) ?? []);
const knowledge = norm(githubRepos.map((r) => r.name));

assert.deepEqual(tracked, cards, "/api/github tracks exactly the repos the GitHub section shows");
assert.deepEqual(prompt, cards, "the agent's prompt lists exactly the repos the GitHub section shows");
assert.deepEqual(knowledge, cards, "the agent's repo knowledge (githubRepos) matches the GitHub section");
const projectRepos = norm(projects.filter((p) => p.repo).map((p) => p.repo.split("/").pop()));
assert.deepEqual(projectRepos.filter((r) => !cards.includes(r)), [], "every project with a public repo has a card");
const slugs = [...cardsBlock.matchAll(/slug: "([^"]+)"/g)].map((m) => m[1]);
assert.deepEqual(slugs.filter((s) => !projects.some((p) => p.slug === s)), [], "every card's case-study link points at a real project");

console.log(`PASS: ${cards.length} public repos agree across the GitHub section, /api/github, the agent's prompt and its knowledge`);
