// Confidential client names, kept only as SHA-256 hashes of their lowercased words, so this public repo never
// spells them out. namesClient(text) is true when any 1- to 3-word phrase in the text hashes to one of them.
// The first client's guard predates this file and stays a pattern.
import { createHash } from "node:crypto";

export const sha = (s) => createHash("sha256").update(s).digest("hex");
const HASHES = new Set([
  "215c5900d7beac9af54e262003b1e747d920120231314f91e72ab3241fc5e3ce",
  "0d750c4569602bb948f599d8187234b919b182da5032634a3474d0d92c844ec9",
]);

export function namesClient(text, hashes = HASHES) {
  if (/fresh.?exp/i.test(text)) return true;
  const words = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  for (let n = 1; n <= 3; n++)
    for (let i = 0; i + n <= words.length; i++) if (hashes.has(sha(words.slice(i, i + n).join(" ")))) return true;
  return false;
}
