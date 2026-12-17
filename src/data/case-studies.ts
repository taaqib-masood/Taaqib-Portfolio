// Case-study content per project slug. Every claim is sourced from the project's README or the
// resume; numbers that aren't in a source are left out rather than rounded up.

export interface CaseStudy {
  /** One outcome-first sentence for non-technical readers (Plain-English mode). */
  plain: string;
  problem: string;
  built: string;
  result: string;
  /** Left-to-right data flow, rendered as the architecture diagram. */
  architecture: { stage: string; detail: string }[];
  decisions: string[];
}

export const caseStudies: Record<string, CaseStudy> = {
  "b2b-whatsapp-order-agent": {
    plain: "Customers order on WhatsApp the way they talk. This agent turns those messages into clean purchase orders, asks when something is missing, and leaves the final yes to staff.",
    problem: "A distributor with ~800 customers and 6,000 products took orders over WhatsApp in informal English and Arabic, by text and voice. The first agent took about a minute to reply, mis-matched products, and could issue an invoice before anyone had checked stock.",
    built: "A hybrid pipeline: fragment-based extraction that asks the customer for missing quantities instead of guessing, RapidFuzz to map their wording to canonical catalogue IDs, deterministic MCP tools for catalogue, pricing and order creation, and one small LLM call for the reply. Orders land as drafts for customer service to approve.",
    result: "In internal tests the extraction pass rate rose from ~67% to ~96% (the remaining misses were timeouts), and follow-up replies dropped from ~1 minute to ~1.1 s median and 2.5 s P95.",
    architecture: [
      { stage: "WhatsApp", detail: "text + voice, English and Arabic" },
      { stage: "Extraction", detail: "fragments + missing-field questions" },
      { stage: "RapidFuzz", detail: "customer wording to item IDs" },
      { stage: "MCP tools", detail: "catalogue, prices, draft order" },
      { stage: "Customer service", detail: "stock check + approval" },
      { stage: "Invoice", detail: "only after approval" },
    ],
    decisions: [
      "Ask, don't guess: a missing quantity becomes a question to the customer, never an invented number.",
      "The LLM writes the reply; deterministic tools do lookups, matching and maths, which is where the latency and the errors were.",
      "Purchase order first: the agent never assumes stock or issues an invoice, because the client's stock check is still done by people.",
      "Account managers can take over any chat, so the agent supports the team instead of replacing it.",
    ],
  },
  "agentic-engine": {
    plain: "Answers customers' comments on Facebook and Instagram. I fixed it so a question like \"where is my parcel?\" always reaches the tracking workflow, not the FAQ.",
    problem: "The CrewAI setup ran every task for every comment. About 2–5% of comments were intermittently mis-routed, for example parcel-tracking questions answered from the knowledge base, and every prompt or model change needed a full redeploy.",
    built: "A classify-first LangGraph graph: a classifier picks one category (tracking, knowledge, magic word and others) and only that specialist runs. A feature-flagged emergency path checks tracking references against a configured list with a regex and answers with one LLM call. Prompts, tool descriptions, models and knowledge sources moved into database config, with secrets in AWS Secrets Manager.",
    result: "One comment now runs one workflow, which removes the orchestration flaw behind the mis-routes, and most prompt, model and tool changes are a config edit instead of a redeploy. Shipped as a 1,600+ line refactor with automated QA tests, approved for production through the existing CI/CD.",
    architecture: [
      { stage: "Comment", detail: "Facebook / Instagram webhook" },
      { stage: "Regex gate", detail: "flagged exceptions, one LLM call" },
      { stage: "Classifier", detail: "one category per comment" },
      { stage: "LangGraph", detail: "runs only that specialist" },
      { stage: "Database config", detail: "prompts, models, tools" },
      { stage: "Reply", detail: "traced in Langfuse" },
    ],
    decisions: [
      "Fix the orchestration, not the wording: the bug was routing, so rewriting prompts would only have hidden it.",
      "Routes and prompts are configurable per client instead of hard-coded rules, because comment phrasing is unpredictable.",
      "Regex decides whether the emergency case applies; the LLM only writes the sentence.",
      "Debugged against a local MongoDB clone and compared production and development prompts to catch configuration drift without touching live data.",
    ],
  },
  "agent-factory": {
    plain: "A platform where a team describes the AI agent it needs in writing, and the system plans, writes, checks, packages and deploys it.",
    problem: "Building an AI agent from a written request takes many dependent steps: pin down what to build, write a multi-file app, check that its files and packages fit together, then package and deploy it. Of 51 builds that finished between August and October, only 20 completed, and failed builds could retry with no spending limit.",
    built: "With the team, I worked on a six-step pipeline (spec, spec review, code, code review, packaging, sandboxed smoke test) on FastAPI, Celery, Redis and MongoDB, with a React/Vite workspace. My parts: OpenRouter routing for each step, per-attempt cost tracing in Langfuse, one-click AWS deployment with Docker, a three-phase React/Vite generation path, builds on users' own Claude or ChatGPT plans, and an audit of the whole pipeline.",
    result: "The audit traced 20 of the 31 failures to one model trial and two known bugs. Evals showed Claude Sonnet 5 finishing 7 of 7 builds against OpenAI Sol's 1 of 10, and cost tracing put the average build at $0.96. My audit fixes add a $10 per-build cap, keep customer keys out of saved build data (17.3 MiB → 382 bytes) and come with 1,800+ tests.",
    architecture: [
      { stage: "React/Vite workspace", detail: "request and build dashboard" },
      { stage: "FastAPI", detail: "builds, models and credentials" },
      { stage: "Celery + Redis", detail: "background build workers" },
      { stage: "Six-step pipeline", detail: "a model per step via OpenRouter" },
      { stage: "Docker sandbox", detail: "no network, smoke test" },
      { stage: "AWS EC2", detail: "one-click deploy with Docker" },
    ],
    decisions: [
      "A model per step, so spend goes where it matters.",
      "Cost recorded per attempt, so a retry loop shows in Langfuse before it shows on the bill.",
      "AI-written code is untrusted: it runs in a no-network Docker sandbox and never sees the platform's keys.",
    ],
  },
  "voice-router": {
    plain: "A voice assistant that answers \"what time is breakfast?\" straight away and saves the heavy thinking for requests that need it.",
    problem: "A typical voice agent pushes every utterance, from \"what time is breakfast?\" to \"compare these two packages\", through the same LLM. That spends latency and money on simple requests and gives the model more room to hallucinate.",
    built: "A lightweight Python router in front of the LLM sends each request to read-only tools, read/write tools, RAG or full reasoning, with a classifier fallback for ambiguous cases and a configurable model per tier. For speech, I benchmarked STT by word error rate on 117 Indian-English speakers and backed it with manual call tests.",
    result: "Early side-by-side tests against the existing agent (same prompts, tools and base LLM) showed fewer hallucinations and higher accuracy at comparable speed and cost. Next: a shared configuration API so both architectures run on identical settings for the head-to-head.",
    architecture: [
      { stage: "Caller", detail: "LiveKit session" },
      { stage: "Deepgram Nova 3", detail: "speech to text" },
      { stage: "Python router", detail: "intent, no LLM call" },
      { stage: "Execution tier", detail: "tools, RAG or reasoning model" },
      { stage: "Cartesia", detail: "text to speech" },
      { stage: "Langfuse", detail: "latency per stage" },
    ],
    decisions: [
      "Deterministic routing first and the classifier only for ambiguous requests; removing the fallback didn't hurt accuracy in one test, a sign the router already covers common intents.",
      "Models are configurable per tier, so a reasoning model is only paid for when a request needs one.",
      "Deepgram Nova 3 beat AssemblyAI and Flux on WER, but WER misses noise and turn-taking, so manual calls decide too.",
      "A fair comparison needs identical prompts, tools and models, which is why the config API comes before any speed claim.",
    ],
  },
  "mcp-code-mode-gateway": {
    plain: "Lets an AI assistant use dozens of tools without loading every manual into its memory, and runs the code it writes in a locked box.",
    problem: "Agents connected to many MCP servers load every tool schema into context, which wastes tokens and muddles tool choice. Letting the model write code instead is efficient but risky: the first executor used new Function() in the same process, and the constructor chain could reach the host's environment and child processes.",
    built: "A gateway with two tools: search over an aggregated tool catalogue, and execute, which runs model-written JavaScript against chosen tool namespaces. Execution moved to isolated Node child processes (empty environment, permission flags, JSON IPC for tool calls, timeouts), plus a Cloudflare Worker path on real V8 isolates, behind fail-closed bearer auth.",
    result: "The sandbox escape is closed, and an escape-probe test checks that generated code can't read the host environment or filesystem. One known limit is documented: Node's permission model doesn't block outbound network.",
    architecture: [
      { stage: "Agent", detail: "sees only 2 tools" },
      { stage: "search", detail: "aggregated tool catalogue" },
      { stage: "execute", detail: "model-written JavaScript" },
      { stage: "Sandbox", detail: "child process or V8 isolate" },
      { stage: "Upstream MCP", detail: "tool calls over JSON IPC" },
    ],
    decisions: [
      "Hiding globals is not a sandbox; a process or isolate boundary is.",
      "Auth fails closed: no token, no tools.",
      "The escape-probe test stays in the repo, so a regression can't quietly reopen the hole.",
      "The remaining gap (outbound network) is documented instead of claiming full isolation.",
    ],
  },
  garageiq: {
    plain: "Helps UAE drivers find a garage they can trust. It reads hundreds of thousands of Google reviews and turns them into simple trust, speed and price scores.",
    problem: "Nearly every garage on Google Maps shows 4.5+ stars, so car owners in the UAE can't tell who is honest, who specialises in their car, or who turns jobs around fast.",
    built: "A search app where you describe the problem in your own words (\"brakes squeaking near Al Quoz\"). AI reads the reviews for every garage and turns them into trust, speed and price scores, brand specialisms and best-for tags.",
    result: "Live at app.garageiq.ae: 900,000+ reviews turned into AI-scored garage profiles, searchable in plain language, with scoring that keeps running when an LLM provider fails.",
    architecture: [
      { stage: "Apify", detail: "Google Maps ingestion, budget-capped runs" },
      { stage: "Python + Celery", detail: "enrichment workers on a schedule" },
      { stage: "Groq fleet", detail: "6 models routed by daily token budget" },
      { stage: "Postgres", detail: "PostGIS geo + pgvector embeddings" },
      { stage: "NestJS API", detail: "Gemini 2.0 Flash parses search intent" },
      { stage: "Next.js PWA", detail: "installable, edge-cached reads" },
    ],
    decisions: [
      "Two LLM tiers: a fast model on the live search path and a cheap fleet for batch enrichment, so search stays quick while bulk work stays affordable.",
      "Batch jobs route across six Groq models by each one's remaining daily token budget, raising throughput without paid capacity.",
      "Geo search and embeddings share one Postgres (PostGIS + pgvector) instead of adding a separate vector database.",
      "Admin-pinned tags survive nightly re-enrichment, so the AI can never silently overwrite a human decision.",
      "Sessions live in HttpOnly cookies (Better Auth) rather than localStorage, closing an XSS token-theft path.",
    ],
  },
  "ltts-proctoring-portal": {
    plain: "Automated most of a company's candidate screening: online tests with AI proctoring, plus live video interviews with transcription and an AI-written hiring report.",
    problem: "Screening candidates meant manual CV review, supervised tests and separate interview tools. It was slow, and hard to keep fair and consistent.",
    built: "One platform for the whole flow: bulk CV upload with ATS scoring and candidate-to-JD matching, webcam-proctored tests, and live video interviews with real-time transcription, an AI coach that suggests follow-up questions every 15 seconds, and an auto-generated hiring report.",
    result: "Now used internally by LTTS recruiters. An estimated 95% of manual screening eliminated. Proctoring reaches 90% gaze and 95% multiple-face detection accuracy at under 50ms, with zero-downtime deploys through GitHub Actions.",
    architecture: [
      { stage: "Candidate browser", detail: "MediaPipe + face-api.js proctoring, <50ms" },
      { stage: "LiveKit", detail: "WebRTC SFU for live interviews" },
      { stage: "Deepgram Nova-2", detail: "real-time transcription" },
      { stage: "Groq Llama 3.3 70B", detail: "15s Whisper Coach + hiring report" },
      { stage: "Node.js + MongoDB", detail: "tests, scores, violation logs" },
    ],
    decisions: [
      "LiveKit's SFU instead of a peer-to-peer mesh, so interviews hold up as participants are added.",
      "Proctoring models run in the candidate's browser, keeping detection under 50ms.",
      "After launch, dropped false-positive-heavy detectors (COCO-SSD, blink-rate, ambient-light) for a 3-strike cooldown with auto-submit at threshold.",
      "Kept only 8 high-signal violation types, trading coverage for fairness.",
      "The admin copilot's tool calls are prompt-constrained to a scoped registry, which eliminated hallucinated tool calls in production.",
    ],
  },
  "mcp-code-review-pipeline": {
    plain: "An AI reviewer that checks new code against the team's own tickets and design documents, not just for bugs, and posts its review in under 10 seconds.",
    problem: "Code-review tools only see the code. They can't tell whether it does what the ticket and the design spec asked for, so requirement gaps slip into production.",
    built: "Python connectors (MCP servers) give Claude access to GitHub/GitLab pull requests, Jira tickets, Confluence specs and Jama requirements, so every finding cites the exact clause it violates.",
    result: "In the live demo it caught 6 critical security issues (RCE via eval(), 4 SQL-injection vectors, MD5 hashing) and 6 acceptance-criteria failures, posted as a PR comment in under 10 seconds.",
    architecture: [
      { stage: "Pull request", detail: "GitHub or GitLab diff" },
      { stage: "MCP connectors", detail: "Jira · Confluence · Jama (Python)" },
      { stage: "Claude", detail: "cross-references code vs. requirements" },
      { stage: "PR comment", detail: "findings cite ticket clauses" },
    ],
    decisions: [
      "Built on the Model Context Protocol, so each source is a swappable server rather than custom glue code.",
      "Every finding cites a ticket clause or spec line, so engineers can verify it instead of trusting it.",
      "A mock Atlassian server lets the whole pipeline be tested without live credentials.",
    ],
  },
  "stock-forecasting-risk": {
    plain: "Trades by rules instead of emotion: it screens stocks, sizes every position so no trade risks more than 2% of capital, and keeps an automatic audit trail.",
    problem: "Retail traders size positions by gut feel, don't know their real risk per trade, and spend hours keeping compliance records.",
    built: "A Python pipeline that forecasts with an ARIMA + LightGBM ensemble on 52 features, including FinBERT news sentiment. It enforces 10+ risk rules, paper-trades with realistic costs, sends plain-English Telegram signals with SHAP and Groq reasoning for each one, and generates GTT orders through Zerodha.",
    result: "The backtest on RELIANCE (2019–2024) reached a Sharpe ratio of 0.67 with realistic costs. It runs daily on GitHub Actions with zero manual monitoring.",
    architecture: [
      { stage: "Market + news data", detail: "prices, FinBERT sentiment" },
      { stage: "52-feature matrix", detail: "technicals, sentiment, macro" },
      { stage: "ARIMA + LightGBM", detail: "ensemble, walk-forward validated" },
      { stage: "Risk engine", detail: "2% sizing, ATR stops, regime gates" },
      { stage: "Telegram + Zerodha", detail: "explained signals, real orders" },
    ],
    decisions: [
      "New rules must pass walk-forward validation out of sample before they ship, because in-sample backtests overfit.",
      "Position size comes from volatility and a 2% max-risk cap, never from conviction.",
      "Every decision is written to a JSON audit trail, so compliance is a by-product rather than a chore.",
      "It runs on scheduled GitHub Actions with MLflow tracking, so there's no server to maintain.",
    ],
  },
  "salon-booking-saas": {
    plain: "Online booking and business management for UAE salons, in English and Arabic, with VAT-compliant payments and automatic WhatsApp reminders.",
    problem: "UAE salons juggle phone bookings, no-shows, staff commissions and 5% VAT across branches, usually with generic tools that don't support Arabic.",
    built: "A multi-tenant platform where every salon brand and branch has its own hours, staff and bilingual catalogue, with real-time slot availability, loyalty points, Stripe online payments and Square POS in store.",
    result: "5% VAT is stored on every transaction. Reminders go out over WhatsApp and email through background queues, and it deploys with Docker, Kubernetes and Terraform.",
    architecture: [
      { stage: "React + Vite", detail: "EN/AR with RTL layout" },
      { stage: "Express API", detail: "tenant routing via X-Tenant-ID" },
      { stage: "PostgreSQL + Supabase", detail: "data, auth, storage" },
      { stage: "Redis + BullMQ", detail: "reminder and report jobs" },
      { stage: "Integrations", detail: "Twilio · SendGrid · Stripe · Square" },
    ],
    decisions: [
      "One deployment serves many salon brands, isolated by tenant rather than by separate databases.",
      "Reminders and reports run on BullMQ queues, so bookings never wait on a third-party API.",
      "Working hours and weekends (Friday/Saturday) are set per branch to match UAE norms.",
    ],
  },
  "smart-hospital-agent": {
    plain: "A WhatsApp receptionist for clinics: patients book, get reminders and pay deposits by chatting, 24/7, while staff see everything on one dashboard.",
    problem: "Clinics run on phone calls and paper registers: after-hours calls go unanswered, patients forget appointments, and no-shows cost revenue.",
    built: "A WhatsApp bot on Meta's Cloud API that walks patients through booking, sends reminders, collects deposits through Razorpay links and requests reviews, plus a real-time clinic dashboard with a daily AI doctor brief and no-show risk scoring.",
    result: "Patients book in under 60 seconds with no app to download, and each clinic's data sits in 13 Supabase tables isolated with Row Level Security.",
    architecture: [
      { stage: "WhatsApp", detail: "patient messages, no app needed" },
      { stage: "Meta Cloud API", detail: "webhook into the app" },
      { stage: "Booking state machine", detail: "Next.js route handlers" },
      { stage: "Supabase Postgres", detail: "13 tables, Row Level Security" },
      { stage: "Razorpay + dashboard", detail: "deposits, live queue, reminders" },
    ],
    decisions: [
      "Booking is a deterministic state machine, not free-form chat, so a patient can never be booked into a slot that doesn't exist.",
      "Tenant isolation is enforced in the database with Row Level Security, not only in application code.",
      "Deposits go out as payment links reconciled by webhook, which discourages no-shows.",
    ],
  },
};
