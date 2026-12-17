// The links the agent may give, from the same data the site shows: this site's pages, Taaqib's profiles and email,
// and each project's public repo or demo. Anything else in an answer (a link a visitor planted, a guessed URL) is
// rendered as plain text (src/components/Agent.tsx) and keeps the answer out of the shared cache (the chat route).
import { contact } from "@/data/resume";
import { projects, githubRepos } from "@/data/projects";

const bare = (url: string) => url.trim().replace(/^https?:\/\/(www\.)?/i, "").replace(/\/+$/, "").toLowerCase();
// Pages under these: the site, repos and demos. The profiles match exactly (or with a query, as WhatsApp's ?text=),
// so github.com/taaqib-masood/<private repo> is never clickable.
const UNDER = ["taaqib-portfolio.vercel.app", ...projects.flatMap((p) => [p.repo, p.demo]), ...githubRepos.map((r) => r.url)]
  .filter((u): u is string => Boolean(u)).map(bare);
const EXACT = [contact.linkedin, contact.github, contact.whatsapp].map(bare);

/** True for a link the agent was given. */
export function allowedLink(href: string): boolean {
  if (/^(\/(?!\/)|#)/.test(href)) return true; // a page or section of this site
  if (/^mailto:/i.test(href)) return href.slice(7).split("?")[0].toLowerCase() === contact.email.toLowerCase();
  if (!/^https?:\/\//i.test(href)) return false; // javascript:, data:, protocol-relative and everything else
  const b = bare(href);
  return UNDER.some((u) => b === u || b.startsWith(u + "/") || b.startsWith(u + "?") || b.startsWith(u + "#"))
    || EXACT.some((e) => b === e || b.startsWith(e + "?"));
}

/** The web links in an answer that allowedLink() refuses. */
export const foreignLinks = (text: string) =>
  (text.match(/https?:\/\/[^\s<>()[\]"'`]+/gi) ?? []).map((u) => u.replace(/[.,;:!?*_]+$/, "")).filter((u) => !allowedLink(u));
