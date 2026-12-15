// Run offline with: node scripts/check-audience.mjs
// The reading mode lives in a cookie: Technical by default, the saved choice otherwise, and the first render
// always matches what the server rendered (so returning Plain visitors see no Technical flash).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const compile = (f) => ts.transpileModule(readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;
const i18n = {};
vm.runInNewContext(compile("lib/i18n.ts"), { exports: i18n });

function load(cookie, server, protocol = "https:") {
  const exports = {}, document = { cookie }, events = [];
  vm.runInNewContext(compile("lib/audience.ts"), {
    exports, document, location: { protocol }, Event: class { constructor(type) { this.type = type; } },
    window: { dispatchEvent: (e) => events.push(e.type), addEventListener() {}, removeEventListener() {} },
    require(name) {
      if (name === "@/lib/i18n") return i18n;
      if (name === "@/components/LocaleProvider") return { useServerAudience: () => server };
      assert.equal(name, "react");
      return { useSyncExternalStore(_subscribe, read, readServer) {
        assert.equal(readServer(), server, "the first render matches the server's mode");
        return read();
      } };
    },
  });
  return { ...exports, document, events };
}

for (const [cookie, server, expected] of [
  ["", "tech", "tech"],
  ["audience=plain", "tech", "plain"],
  ["lang=ar; audience=plain", "tech", "plain"],
  ["audience=tech", "plain", "tech"],
  ["audience=evil", "tech", "tech"],
  ["xaudience=plain", "tech", "tech"],
]) assert.equal(load(cookie, server).useAudience(), expected, `cookie "${cookie}"`);

const secure = load("", "tech");
secure.setAudience("plain");
assert.equal(secure.document.cookie, "audience=plain; path=/; max-age=31536000; SameSite=Lax; Secure");
assert.deepEqual(secure.events, ["audience-change"], "every reader re-renders");
const local = load("", "tech", "http:");
local.setAudience("tech");
assert.doesNotMatch(local.document.cookie, /Secure/, "plain http (localhost) can still save it");
assert.deepEqual([i18n.audienceFromCookie("plain"), i18n.audienceFromCookie(undefined), i18n.audienceFromCookie("PLAIN")], ["plain", "tech", "tech"]);
console.log("PASS: reading mode from the cookie, Technical by default, first render matches the server, saved for a year");
