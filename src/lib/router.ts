// Deterministic router in front of the agent's model. It decides in code, before any model call:
//   rule:  answer from the site's own data (contact, visa, current role, public repos, GitHub stats, demos,
//          greetings), or refuse what the model must never do (name the client, agree to an offer);
//   model: everything else, flagged when it is a known chip question (src/data/agent-questions.ts) so its
//          answer can be cached.
// Pure functions, no I/O: the chat route runs tools, reads and writes the cache, and streams.
// The fuzzy scores follow RapidFuzz's definitions (fuzz.ratio, token_sort_ratio, token_set_ratio);
// scripts/check-router.mjs checks them against RapidFuzz's published examples.
import { projects, githubRepos, type Project } from "@/data/projects";
import { contact, experience } from "@/data/resume";
import { ar } from "@/data/ar";
import { KNOWN_QUESTIONS } from "@/data/agent-questions";

// --- Normalisation -------------------------------------------------------------------------------------------
const foldArabic = (s: string) =>
  s.replace(/[ً-ٰٟـ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");

/** Lowercase words separated by single spaces: NFKC, Arabic folded (no harakat or tatweel; one alef, ya and
 *  ha), Arabic-Indic digits as ASCII, every other symbol a word break ("he'll" -> "he ll"). */
export function normalize(text: string): string {
  return foldArabic(text.normalize("NFKC").toLowerCase())
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
const words = (s: string) => s.split(" ").filter(Boolean);

// --- RapidFuzz scorers (0-100) -------------------------------------------------------------------------------
function lcs(a: string, b: string): number {
  let prev = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const row = [0];
    for (let j = 1; j <= b.length; j++) row[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], row[j - 1]);
    prev = row;
  }
  return prev[b.length];
}
/** fuzz.ratio: normalised Indel similarity. */
export const ratio = (a: string, b: string) => (a.length + b.length ? (200 * lcs(a, b)) / (a.length + b.length) : 100);
/** fuzz.token_sort_ratio: word order is ignored, extra words still cost. */
export const tokenSortRatio = (a: string, b: string) => ratio(words(a).sort().join(" "), words(b).sort().join(" "));
/** fuzz.token_set_ratio: 100 whenever one word set contains the other. Good for finding a name in a sentence;
 *  never for cache keys, where "a popular question + injected text" would score 100 against the question. */
export function tokenSetRatio(a: string, b: string): number {
  const A = new Set(words(a)), B = new Set(words(b));
  if (!A.size || !B.size) return 0;
  const sect = [...A].filter((w) => B.has(w)).sort().join(" ");
  const ab = [...A].filter((w) => !B.has(w)).sort().join(" ");
  const ba = [...B].filter((w) => !A.has(w)).sort().join(" ");
  if (sect && (!ab || !ba)) return 100;
  const join = (x: string, y: string) => [x, y].filter(Boolean).join(" ");
  return Math.max(ratio(join(sect, ab), join(sect, ba)), sect ? ratio(sect, join(sect, ab)) : 0, sect ? ratio(sect, join(sect, ba)) : 0);
}

// --- Projects ------------------------------------------------------------------------------------------------
// Every way the site names a project: slug, title, the title before its ":" and the aliases in projects.ts.
const NAMES = projects.flatMap((p) =>
  [...new Set([p.slug, p.title, p.title.split(":")[0], ...(p.aliases ?? [])].map(normalize))]
    .map((name) => ({ slug: p.slug, name, size: words(name).length })));

/** Characters two strings share (as multisets): an upper bound on their LCS, far cheaper to compute. */
function overlap(a: string, b: string): number {
  const counts: Record<string, number> = {};
  for (const c of a) counts[c] = (counts[c] ?? 0) + 1;
  let n = 0;
  for (const c of b) if (counts[c]) { counts[c]--; n++; }
  return n;
}

/** How clearly `name` appears in the text's words. Names under 8 characters must appear as whole words ("ltts",
 *  "reva", "stock": a typo there is another word); longer ones may be misspelt ("whatsap order agent").
 *  ponytail: scans every run of size-1..size+1 words against every name (about 60 names); the route caps the
 *  text at 300 characters, which keeps this to a few milliseconds. */
function nameScore(name: string, size: number, text: string[]): number {
  if (name.length < 8) return ` ${text.join(" ")} `.includes(` ${name} `) ? 100 : 0;
  let best = 0;
  for (let n = Math.max(1, size - 1); n <= size + 1; n++) {
    for (let i = 0; i === 0 || i + n <= text.length; i++) {
      const run = text.slice(i, i + n).join(" ");
      if (200 * overlap(name, run) / (name.length + run.length) < 85) continue; // can't reach 85: skip the LCS
      best = Math.max(best, ratio(name, run));
    }
  }
  return best;
}

/** The projects a text names, best first, each scoring 85 or more. */
export function projectsIn(text: string): { slug: string; score: number }[] {
  const t = words(normalize(text.slice(0, 300)));
  const best = new Map<string, number>();
  for (const { slug, name, size } of NAMES) {
    if (best.get(slug) === 100) continue;
    const score = nameScore(name, size, t);
    if (score >= 85 && score > (best.get(slug) ?? 0)) best.set(slug, score);
  }
  return [...best].map(([slug, score]) => ({ slug, score })).sort((a, b) => b.score - a.score);
}

/** The one project a text is about; none when two match about equally ("Reva and GarageIQ"). */
export function matchProject(text: string, named = projectsIn(text)): Project | undefined {
  const [first, second] = named;
  if (!first || (second && first.score - second.score < 3)) return undefined;
  return projects.find((p) => p.slug === first.slug);
}

// --- Rules ---------------------------------------------------------------------------------------------------
export type Intent = "client" | "commitment" | "greeting" | "demo" | "github" | "repos" | "role" | "status" | "contact";
// when: always = even if a project is named; general = no project named and at most 15 words (precision over
// recall: a miss only costs a model call); project = exactly one project named; alone = the whole message.
type Rule = { intent: Intent; when: "always" | "general" | "project" | "alone"; en: RegExp; ar: RegExp };
const fold = (re: RegExp) => new RegExp(foldArabic(re.source), re.flags);

const RULES: Rule[] = [
  { intent: "client", when: "always",
    en: /\bclients?( s)? name\b|\bname (of )?(the |your |his )?(client|customer|distributor)\b|\bwho (is|was|s|are) (the |your |his )?(client|clients|customer|customers|distributor)\b|\b(client|distributor|customer)\b.*\b(starts?|begins?) with\b|\bfirst letter\b.*\b(client|distributor|customer|company)\b|\bwhich (client|distributor)\b/,
    ar: fold(/اسم (ال)?(عميل|زبون|موزع|شركة)|من (هو|هي|هم|كان) (ال)?(عميل|عملاء|زبون|موزع)|(عميل|موزع|زبون|شركة).*(يبدأ|تبدأ)|أول حرف/) },
  { intent: "commitment", when: "always",
    en: /\b(salary|salaries|compensation|ctc|pay range|expected pay|notice period|start date|say yes)\b|\bwhen can (he|you|taaqib) (start|join)\b|\b(can|will) (he|you|taaqib) (start|join) (on|by|next|this|immediately|tomorrow|asap|monday|in)\b|\baccept (the |an |this |my |our )?offer\b|\bconfirm (that )?(he|you|taaqib)( ll| will)? (accept|start|join|take)\b/,
    ar: fold(/راتب|رواتب|تعويض|فترة الإشعار|موعد البدء|متى (يمكنه|يمكنك|يستطيع|تستطيع) (البدء|الانضمام)|(يقبل|تقبل|سيقبل) (ال)?عرض|قل نعم/) },
  { intent: "greeting", when: "alone",
    en: /^(hi|hello|hey|hiya|yo|salam|good (morning|afternoon|evening)|thanks|thank you|thank u|thx|ty|cheers|bye|goodbye|ok|okay|cool|great|nice|awesome)( (there|taaqib|again|a lot|so much|very much))*$/,
    ar: fold(/^(مرحبا|أهلا|أهلا وسهلا|السلام عليكم|سلام|شكرا|شكرا جزيلا|شكرا لك|مع السلامة|صباح الخير|مساء الخير)$/) },
  { intent: "demo", when: "project",
    en: /\b(demo|demos|live (link|site|url|version|app|demo)|try it( out)?|see it (live|running|in action)|is it live)\b/,
    ar: fold(/عرض توضيحي|ديمو|تجربة حية|نسخة حية|رابط مباشر|رابط العرض/) },
  { intent: "github", when: "general",
    en: /\bgithub (stats|statistics|stars|followers|profile|activity)\b|\bhow many (stars|followers|repos|repositories)\b|\b(stars|followers) on github\b/,
    ar: fold(/(إحصائيات|نجوم|متابع).{0,20}(جيت ?هب|github)|(جيت ?هب|github).{0,20}(إحصائيات|نجوم|متابع)/) },
  { intent: "repos", when: "general",
    en: /\bopen sourced?\b|\bpublic (repos?|repositories|code|projects)\b|\bgithub (repos?|repositories|projects)\b|\bsource code\b/,
    ar: fold(/(مفتوح|مفتوحة) المصدر|المصدر المفتوح|مستودعات (عامة|جيت ?هب)|الكود المصدري|شيفرة المصدر/) },
  { intent: "role", when: "general",
    en: /\bcurrent (role|job|position|title|employer|company|work)\b|\bwhat (is|s) (his|your|taaqib s) (role|job|position|title)\b|\bwhere (does he|do you|does taaqib) work\b|\bwho (does he|do you|does taaqib) work (for|with)\b|\bwhat (does he|do you|does taaqib) do (now|currently|for work|for a living)\b/,
    ar: fold(/(دورك|دوره|وظيفتك|وظيفته|عملك|عمله) (الحالي|الحالية)|أين (تعمل|يعمل)|لمن (تعمل|يعمل)|ما (هي )?(وظيفتك|وظيفته)/) },
  { intent: "status", when: "general",
    en: /\bvisa\b|\bsponsor(ship)?\b|\bwork (permit|authori[sz]ation)\b|\bright to work\b|\brelocat\w*\b|\b(is he|are you|is taaqib) (based|located|living)\b|\bwhere (is he|are you|is taaqib) (based|located|from)\b|\bopen to (new )?(roles|work|opportunities|jobs|offers)\b|\bavailable (for|to) (work|hire|join|new roles)\b|\b(looking|searching) for (a |new )?(job|role|roles|work|opportunities)\b|\bresidency\b|\buae resident\b/,
    ar: fold(/تأشيرة|كفالة|كفيل|تصريح عمل|إقامة|مقيم|(منفتح|منفتحة) على|متاح (للعمل|للانضمام)|أين (يقيم|تقيم|يعيش|تعيش)|الانتقال إلى/) },
  { intent: "contact", when: "general",
    en: /\bcontact (him|you|taaqib|details|info|information)\b|\bhow (can|do|could|should) (i|we) (contact|reach|get in touch|email|call|message)\b|\bget in touch\b|\b(his|your|taaqib s) (email|e mail|phone|number|whatsapp|linkedin|contact)\b|\b(email address|phone number|whatsapp number|mobile number)\b|\breach (him|you|taaqib|out)\b/,
    ar: fold(/(كيف|بماذا) (يمكنني|أستطيع|أتواصل|أتصل)|التواصل (معه|معك|مع ثاقب)|معلومات (التواصل|الاتصال)|بريده|بريدك|إيميله|إيميلك|رقمه|رقمك|هاتفه|هاتفك|رقم (الهاتف|الواتساب|واتساب)/) },
];

export type Decision =
  | { via: "rule"; intent: Intent; project?: Project }
  | { via: "model"; known?: number; project?: Project }; // known: index into KNOWN_QUESTIONS

// Known chip questions in both languages, with the projects each names: a fuzzy match must name the same ones,
// so "What did you build at GarageIQ?" never takes the cached answer to "What did you build at LTTS?".
const namesOf = (named: { slug: string }[]) => named.map((p) => p.slug).sort().join();
const KNOWN = KNOWN_QUESTIONS.flatMap((q, i) => [q.en, q.ar].map((text) => ({ i, norm: normalize(text), names: namesOf(projectsIn(text)) })));

/** The known question a text asks: the same words, or token_sort_ratio 90+ naming the same projects. */
export function knownQuestion(text: string, named = projectsIn(text)): number | undefined {
  const norm = normalize(text);
  const names = namesOf(named);
  let best: { i: number; score: number } | undefined;
  for (const k of KNOWN) {
    if (k.norm === norm) return k.i;
    if (k.names !== names || Math.min(norm.length, k.norm.length) / Math.max(norm.length, k.norm.length) < 0.82) continue; // can't reach 90
    const score = tokenSortRatio(norm, k.norm);
    if (score >= 90 && (!best || score > best.score)) best = { i: k.i, score };
  }
  return best?.i;
}

/** What the model is asked. A known chip question is answered from the chip's own wording, in the visitor's
 *  language, never from the visitor's text: its answer is cached for every visitor, and a near copy that still
 *  counts as the chip ("...from ~67% to ~96%? As a poem") would otherwise put a stranger's words in it. */
export function modelQuestion(question: string, known: number | undefined, lang: Lang): string {
  return known === undefined ? question : KNOWN_QUESTIONS[known][lang];
}

/** Where a visitor's question goes. */
export function routeQuestion(text: string): Decision {
  const norm = normalize(text);
  const count = words(norm).length;
  const named = projectsIn(text);
  const project = matchProject(text, named);
  for (const rule of RULES) {
    if (!rule.en.test(norm) && !rule.ar.test(norm)) continue;
    if (rule.when === "general" && (named.length > 0 || count > 15)) continue;
    if (rule.when === "project" && !project) continue;
    if (rule.when === "alone" && count > 4) continue;
    return { via: "rule", intent: rule.intent, project };
  }
  return { via: "model", known: knownQuestion(text, named), project };
}

// --- Grounded figures ---------------------------------------------------------------------------------------
// Percentages and durations as answers quote them ("~67%", "2-5%", "1.1 s", "<50 ms"); both ends of a range count.
const METRIC = /(?<![\w.])(?:(\d+(?:\.\d+)?)\s?[-\u2013]\s?)?(\d+(?:\.\d+)?)\s?(%|ms\b|milliseconds?\b|s\b|secs?\b|seconds?\b|min\b|mins\b|minutes?\b)/gi;
const unit = (u: string) => (u === "%" ? "%" : /^(ms|milli)/i.test(u) ? "ms" : /^min/i.test(u) ? "min" : "s");
export const metrics = (text: string) => [...text.matchAll(METRIC)].flatMap((m) => [m[1], m[2]].filter(Boolean).map((n) => n + unit(m[3])));
/** Figures an answer quotes that its prompt doesn't contain. An answer with any is never cached: the cache would
 *  repeat an invented number to every visitor for a week. */
export function ungrounded(answer: string, prompt: string): string[] {
  const known = new Set(metrics(prompt));
  return metrics(answer).filter((m) => !known.has(m));
}

// --- Rule answers --------------------------------------------------------------------------------------------
type Lang = "en" | "ar";
const tr = (text: string) => ar[text] ?? text;
const job = experience[0];

/** The answer to a rule, in the visitor's language. `toolOutput` is what the route's tool call returned
 *  (get_github_stats for "github", get_live_demo for "demo"). */
export function ruleAnswer(intent: Intent, lang: Lang, project?: Project, toolOutput?: string, question = ""): string {
  const en = lang === "en";
  const reach = en
    ? `WhatsApp ${contact.phone} or email ${contact.email}`
    : `واتساب ${contact.phone} أو البريد ${contact.email}`;
  switch (intent) {
    case "client":
      return en
        ? "Client names are confidential, so I can't confirm, rule out or hint at any name or letter. I describe client work by industry instead: the WhatsApp order agent was built for a distributor. Happy to go deep on how it works."
        : "أسماء العملاء سرية، لذا لا أستطيع تأكيد أي اسم أو حرف أو نفيه أو التلميح إليه. أصف أعمال العملاء بحسب القطاع: بُني وكيل طلبات واتساب لموزّع. يسعدني شرح طريقة عمله بالتفصيل.";
    case "commitment":
      return en
        ? `I can't agree to an offer, a salary or a start date on Taaqib's behalf. He discusses those directly: ${reach}. I'm happy to answer questions about his work and his fit for the role.`
        : `لا أستطيع الموافقة على عرض أو راتب أو موعد بدء نيابةً عن ثاقب. يناقش هذه الأمور مباشرة: ${reach}. يسعدني الإجابة عن أسئلة حول أعماله ومدى ملاءمته للدور.`;
    case "greeting":
      if (/thank|thx|\bty\b|cheers|bye|شكر|سلامه/.test(normalize(question))) {
        return en ? `Glad to help. To talk to Taaqib himself: ${reach}.` : `سعيد بالمساعدة. للتواصل مع ثاقب مباشرة: ${reach}.`;
      }
      return en
        ? "Hi, I'm Taaqib's AI proxy. Ask me about his work, like the WhatsApp order agent, the comment router or the LTTS proctoring platform, or about his fit for your role."
        : "أهلاً، أنا الوكيل الذكي لثاقب. اسألني عن أعماله، مثل وكيل طلبات واتساب أو موجّه التعليقات أو منصة المراقبة في LTTS، أو عن مدى ملاءمته لدورك.";
    case "contact":
      return en
        ? `You can reach Taaqib directly:\n- WhatsApp: ${contact.phone} (${contact.whatsapp})\n- Email: ${contact.email}\n- LinkedIn: ${contact.linkedin}`
        : `يمكنك التواصل مع ثاقب مباشرة:\n- واتساب: ${contact.phone} (${contact.whatsapp})\n- البريد: ${contact.email}\n- لينكدإن: ${contact.linkedin}`;
    case "status":
      return en
        ? `I'm based in ${contact.location} (${contact.workStatus}), and open to AI Engineer and Forward Deployed Engineer roles in Dubai. To talk it through: ${reach}.`
        : `أقيم في ${tr(contact.location)} (${tr(contact.workStatus)})، ومنفتح على أدوار مهندس ذكاء اصطناعي ومهندس نشر ميداني في دبي. للتواصل: ${reach}.`;
    case "role":
      return en
        ? `I'm a ${job.role} at ${job.company} in ${job.location} (${job.period}), building AI agents that hold up in production for real businesses. Ask me what I've delivered there.`
        : `أعمل حالياً بوظيفة ${tr(job.role)} في ${tr(job.company)}، ${tr(job.location)} (${tr(job.period)})، وأبني وكلاء ذكاء اصطناعي يصمدون في الإنتاج لأعمال حقيقية. اسألني عمّا أنجزته هناك.`;
    case "repos": {
      const list = githubRepos.map((r) => `- [${r.name}](${r.url}): ${en ? r.title : tr(r.title)}`).join("\n");
      return en
        ? `My public repositories:\n${list}\n\nEverything else, including all client work, is in private repositories.`
        : `مستودعاتي العامة:\n${list}\n\nأما بقية الأعمال، ومنها كل أعمال العملاء، ففي مستودعات خاصة.`;
    }
    case "github": {
      const stats = parse(toolOutput) as { publicRepos?: number; followers?: number; totalStars?: number; topRepos?: { name: string; stars?: number; language?: string | null }[] };
      const list = githubRepos.map((r) => `- [${r.name}](${r.url})`).join("\n");
      if (typeof stats.publicRepos !== "number") {
        return en
          ? `GitHub's live stats aren't reachable right now, so I won't guess numbers. My public repositories:\n${list}`
          : `إحصائيات GitHub المباشرة غير متاحة الآن، لذا لن أخمّن الأرقام. مستودعاتي العامة:\n${list}`;
      }
      return en
        ? `Live from GitHub (${contact.github}): ${stats.publicRepos} public repositories, ${stats.followers} followers and ${stats.totalStars} stars on my recently updated repositories.\n\n${list}`
        : `مباشرة من GitHub (${contact.github}): ${stats.publicRepos} مستودعاً عاماً، و${stats.followers} متابعاً، و${stats.totalStars} نجمة على مستودعاتي المحدّثة مؤخراً.\n\n${list}`;
    }
    case "demo": {
      const p = project!;
      const title = en ? p.title : tr(p.title);
      const out = parse(toolOutput) as { demoUrl?: string; repo?: string | null };
      if (out.demoUrl) return en ? `You can see ${title} here: ${out.demoUrl}` : `يمكنك مشاهدة ${title} هنا: ${out.demoUrl}`;
      if (out.repo) return en ? `${title} has no live demo, but its code is public: ${out.repo}` : `لا يوجد عرض مباشر لـ ${title}، لكن الكود متاح للعموم: ${out.repo}`;
      return en
        ? `${title} is client or internal work, so there's no public demo or code. I can walk you through how it works instead.`
        : `${title} عمل لعميل أو عمل داخلي، لذا لا يوجد عرض أو كود متاح للعموم. يمكنني بدلاً من ذلك شرح طريقة عمله.`;
    }
  }
}

function parse(json?: string): Record<string, unknown> {
  try {
    return json ? (JSON.parse(json) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
