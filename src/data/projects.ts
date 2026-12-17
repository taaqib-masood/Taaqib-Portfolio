export interface Project {
  slug: string;
  aliases?: string[];
  title: string;
  blurb: string;
  stack: string[];
  metrics: string[];
  categories: string[];
  /** null = private code: no link anywhere (not even the GitHub profile). */
  repo: string | null;
  demo: string | null;
  role: string;
  highlights?: string[];
}

export interface GithubRepoInfo {
  name: string;
  title: string;
  description: string;
  language: string;
  url: string;
  category: string;
  highlights: string[];
}

export const githubRepos: GithubRepoInfo[] = [
  {
    name: "smart-hospital-agent",
    title: "Reva AI: WhatsApp Clinic Receptionist",
    description: "AI WhatsApp receptionist and clinic management dashboard built with Next.js 16, Supabase (PostgreSQL with RLS), Meta Cloud API v19.0, and Razorpay.",
    language: "TypeScript",
    url: "https://github.com/taaqib-masood/smart-hospital-agent",
    category: "AI/LLM & Full-Stack",
    highlights: [
      "State-machine booking engine (idle -> greeting -> collect_name -> show_doctors -> confirm_slot -> booked)",
      "Automated Razorpay deposit payment links with webhook reconciliation",
      "AI no-show prediction model scoring morning appointments",
      "Multi-tenant clinic architecture with 13 Supabase tables protected by Row Level Security"
    ]
  },
  {
    name: "stock-market-forecasting-risk-analytics",
    title: "Boro: Stock Forecasting & Risk Analytics",
    description: "Systematic quant trading pipeline forecasting price movements (ARIMA + LightGBM ensemble, 52 features) with walk-forward validation and 10+ strict risk rules.",
    language: "Python",
    url: "https://github.com/taaqib-masood/stock-market-forecasting-risk-analytics",
    category: "ML & Quant Finance",
    highlights: [
      "10+ automated risk rules: 2% max portfolio risk sizing, ATR volatility stops, regime switching gates",
      "FinBERT NLP news sentiment analysis integrated into feature matrix",
      "SHAP-explained trading signals delivered to Telegram bot",
      "Automated daily execution via GitHub Actions with MLflow experiment tracking"
    ]
  },
  {
    name: "salon-booking-saas",
    title: "La Maison: Multi-Tenant Salon SaaS",
    description: "Production-grade multi-tenant salon management platform tailored for UAE businesses with bilingual EN/AR interface and RTL layout.",
    language: "TypeScript / Node.js",
    url: "https://github.com/taaqib-masood/salon-booking-saas",
    category: "Full-Stack SaaS",
    highlights: [
      "Bilingual Arabic/English RTL scheduling engine with staff commission tracking",
      "UAE VAT-compliant payments via Stripe and Square POS",
      "Redis + BullMQ asynchronous job queues for SMS/WhatsApp reminders",
      "Containerized with Docker and orchestrated with Kubernetes; Terraform-provisioned infra"
    ]
  },
  {
    name: "garageIQ-landing-page",
    title: "GarageIQ: Marketing Site",
    description: "Static marketing site for GarageIQ, the UAE garage-intelligence platform (the product itself lives in a private repo). No build step, no dependencies, deployed on Vercel.",
    language: "HTML / CSS",
    url: "https://github.com/taaqib-masood/garageIQ-landing-page",
    category: "Frontend",
    highlights: [
      "Dependency-free static site served straight from public/",
      "Public face of the private GarageIQ product"
    ]
  },
  {
    name: "Taaqib-Portfolio",
    title: "Taaqib Masood: Swiss Brutalist Engineering Portfolio",
    description: "Production Next.js portfolio featuring a mechanical Swiss brutalist design system and interactive AI Agent Terminal.",
    language: "TypeScript",
    url: "https://github.com/taaqib-masood/Taaqib-Portfolio",
    category: "Full-Stack & AI",
    highlights: [
      "Interactive Groq-powered AI Agent Terminal operating as an interview proxy",
      "WebGL point-cloud scenes (three.js + React Three Fiber): hero monolith and a scroll-driven project embedding space",
      "Nonce-based strict CSP, lazy-loaded 3D, and a live request trace of every agent tool call"
    ]
  }
];

export const projects: Project[] = [
  {
    slug: "b2b-whatsapp-order-agent",
    aliases: ["whatsapp order agent", "order agent", "b2b order agent", "b2b whatsapp agent"],
    title: "B2B WhatsApp Order Agent",
    blurb: "Turns informal WhatsApp orders (text and voice, English and Arabic) into structured draft purchase orders for a distributor with ~800 customers and 6,000 products.",
    stack: ["Python", "MCP", "RapidFuzz", "Structured extraction", "LLM tool-calling", "WhatsApp Cloud API"],
    metrics: [
      "~67% → ~96% extraction pass rate (internal tests)",
      "~1 min → ~1.1 s median reply on follow-up turns (tests)",
      "No invoice without human approval",
    ],
    highlights: [
      "Fragment-based extraction asks the customer for missing quantities instead of inventing them",
      "RapidFuzz maps customer wording to canonical catalogue item IDs; deterministic MCP tools handle catalogue, pricing and draft orders",
      "LLM is kept to short conversational replies, which is what cut latency from ~1 minute to ~1.1 s median / 2.5 s P95 in tests",
      "Purchase-order-first lifecycle: customer service checks stock and approves, account managers can take over any chat",
    ],
    categories: ["AI/LLM"],
    repo: null,
    demo: null,
    role: "Forward Deployed Engineer at Buckle Consult, 2026 (client work, private)",
  },
  {
    slug: "agentic-engine",
    aliases: ["agentic engine", "comment agent", "facebook agent", "instagram agent", "comment router", "social comment router"],
    title: "Agentic Engine: Facebook & Instagram Comment Agent",
    blurb: "Production agent that answers Facebook and Instagram comments, rebuilt around a classify-first router so each comment runs exactly one specialist workflow.",
    stack: ["Python", "LangGraph", "CrewAI", "Intent routing", "MongoDB", "AWS Secrets Manager", "Langfuse"],
    metrics: [
      "Fixed the flaw behind ~2–5% intermittent mis-routes",
      "Regex fast path: one LLM call for known exceptions",
      "1,600+ line refactor approved for production",
    ],
    highlights: [
      "Replaced run-every-task CrewAI execution with a classify-first LangGraph router; a classifier picks one category",
      "Feature-flagged emergency path: regex gate on a configured tracking list, single LLM call, bypasses the multi-agent pipeline",
      "Prompts, tool descriptions, models and knowledge sources moved to database config; secrets in AWS Secrets Manager",
      "Debugged with Langfuse traces, a local MongoDB clone and prod vs dev prompt comparison to catch configuration drift",
    ],
    categories: ["AI/LLM"],
    repo: null,
    demo: null,
    role: "Forward Deployed Engineer at Buckle Consult, 2026 (client work, private)",
  },
  {
    slug: "agent-factory",
    aliases: ["agent factory", "agentfactory", "agent build platform"],
    title: "Agent Factory: AI Agent Build Platform",
    blurb: "Team-built platform that turns a written request into a tested, deployable AI agent through six steps: spec, spec review, code, code review, packaging and a sandboxed smoke test.",
    stack: ["Python", "FastAPI", "Celery", "Redis", "MongoDB", "React", "Vite", "OpenRouter", "Langfuse", "Docker", "AWS"],
    metrics: [
      "Audit traced 20 of 31 failed builds to their causes",
      "Claude Sonnet 5 finished 7 of 7 builds, OpenAI Sol 1 of 10",
      "$0.96 average build cost, traced per attempt",
    ],
    highlights: [
      "Per-step model routing through OpenRouter, plus builds on users' own Claude or ChatGPT plans",
      "One-click AWS EC2 deployment with Docker, and a three-phase React/Vite generation path",
      "Audit fixes: a $10 per-build cap, customer keys out of saved build data (17.3 MiB → 382 bytes), checks for clashing packages, 1,800+ tests",
    ],
    categories: ["AI/LLM"],
    repo: null,
    demo: null,
    role: "Forward Deployed Engineer at Buckle Consult, 2026 (team project, private)",
  },
  {
    slug: "garageiq",
    aliases: ["garage-iq", "garage iq", "garages", "garage marketplace", "garage intelligence"],
    title: "GarageIQ: AI Garage Discovery, UAE",
    blurb: "Helps UAE drivers pick a garage: turns 900,000+ Google reviews into AI-scored profiles (trust, specialisation, price) behind natural-language search.",
    stack: ["Next.js", "NestJS", "PostgreSQL", "PostGIS", "Gemini", "Groq", "Python", "Celery", "Redis"],
    metrics: [
      "900,000+ reviews turned into AI-scored trust profiles",
      "Dual-LLM pipeline (Gemini + Groq) with automatic fallback",
      "PostGIS geo search + pgvector embeddings in one Postgres",
    ],
    highlights: [
      "Natural-language search: \"brakes squeaking near Al Quoz\" is parsed into service, location, brand and price band by Gemini",
      "Dual-LLM enrichment (Gemini + Groq) with automatic fallback, so scoring keeps running through provider failures",
      "Admin overrides pin AI-generated tags so nightly re-enrichment can never silently overwrite a human decision",
      "Hardened for real users: claim approval, access-control boundaries, upload validation and regression tests",
    ],
    categories: ["AI/LLM", "Full-Stack"],
    repo: "https://github.com/taaqib-masood/garageIQ-landing-page",
    demo: "https://app.garageiq.ae/en",
    role: "Co-founder & tech lead, 2026 – present (product repo private)",
  },
  {
    slug: "ltts-proctoring-portal",
    aliases: ["ltts", "ltts portal", "proctoring portal", "proctoring platform", "interview proctoring"],
    title: "LTTS Test Management & Live Interview Proctoring Portal",
    blurb: "Proctored assessment and recruitment platform used by LTTS recruiters: live video interviews, real-time transcription, AI follow-up suggestions and auto-generated hiring reports.",
    stack: ["Angular 19", "Node.js", "Express", "LiveKit", "Deepgram", "Groq", "MediaPipe", "MongoDB"],
    metrics: [
      "~95% less manual screening (estimate)",
      "90% gaze-tracking accuracy",
      "95% multi-face detection at <50ms",
    ],
    categories: ["AI/LLM", "Full-Stack"],
    repo: null,
    demo: "https://www.loom.com/share/4320e5b3e47940069c2d4f3f0a473708",
    role: "Sole-built end-to-end at L&T Technology Services, Feb–Jun 2026",
  },
  {
    slug: "mcp-code-mode-gateway",
    aliases: ["codemode", "code mode", "codemode-gateway", "mcp gateway", "sandbox"],
    title: "MCP Code Mode Gateway",
    blurb: "Collapses many upstream MCP servers behind two tools, search and execute, so agents find and call tools on demand instead of loading every schema into context.",
    stack: ["TypeScript", "Node.js", "MCP", "Cloudflare Workers"],
    metrics: [
      "Many MCP servers → 2 tools in context",
      "Sandbox escape found and closed",
      "Fail-closed auth + escape-probe regression test",
    ],
    highlights: [
      "search over an aggregated tool catalogue; execute runs model-written JavaScript against selected tool namespaces",
      "First same-process executor (new Function()) could reach host env and child processes via the constructor chain",
      "Rebuilt on isolated child processes (empty env, permission flags, JSON IPC, timeouts) plus a V8-isolate Cloudflare Worker path",
      "Documented limit: Node's permission model does not block outbound network",
    ],
    categories: ["AI/LLM"],
    repo: null,
    demo: null,
    role: "Personal project, Oct 2026",
  },
  {
    slug: "voice-router",
    aliases: ["voice agent", "voice router", "dynamic voice agent", "livekit agent"],
    title: "Intent-Routed Voice Agent",
    blurb: "LiveKit voice agent that sends each request to the cheapest path that can answer it, instead of pushing every utterance through one expensive LLM.",
    stack: ["Python", "LiveKit", "Deepgram", "Cartesia", "Intent routing", "Langfuse", "Postman"],
    metrics: [
      "Fewer hallucinations at comparable speed and cost (early tests)",
      "STT benchmark: 117 Indian-English speakers, 18 states",
      "4 execution tiers + a classifier fallback for ambiguous requests",
    ],
    highlights: [
      "Lightweight Python router picks read-only tools, read/write tools, RAG or full reasoning; models configurable per tier",
      "Deepgram Nova 3 chosen over AssemblyAI and Flux on WER; Cartesia for TTS; manual call tests because WER misses noise and turn-taking",
      "Building a shared configuration API so the old and new architectures run on identical prompts, tools and models for the head-to-head",
    ],
    categories: ["AI/LLM"],
    repo: null,
    demo: null,
    role: "Forward Deployed Engineer at Buckle Consult, 2026 (client work, private)",
  },
  {
    slug: "mcp-code-review-pipeline",
    aliases: ["mcp code review", "code review pipeline", "mcp code reviewer", "mcp reviewer", "code reviewer"],
    title: "MCP AI Code-Review Pipeline",
    blurb: "AI code reviewer that checks pull requests against Jira, Confluence and Jama requirements over MCP, citing the exact clause each change violates.",
    stack: ["Python", "MCP", "Claude", "GitHub API", "GitLab API", "Jira", "Confluence", "Jama"],
    metrics: [
      "Caught 6 critical security issues pre-merge (RCE via eval(), 4 SQL injection vectors, MD5 hashing)",
      "6 acceptance-criteria failures flagged",
      "Review posted as GitHub PR comment in <10 seconds",
    ],
    categories: ["AI/LLM"],
    repo: null,
    demo: null,
    role: "Built at L&T Technology Services, Apr–Jun 2026",
  },
  {
    slug: "stock-forecasting-risk",
    aliases: ["boro", "stock", "stocks", "trading", "stock-market-forecasting-risk-analytics", "trading risk compliance"],
    title: "Boro: Stock Forecasting & Risk Analytics",
    blurb: "Rules-driven trading pipeline: an ARIMA + LightGBM forecast gated by 10+ walk-forward-validated risk rules, refreshed nightly with FinBERT sentiment and SHAP-explained Telegram signals.",
    stack: ["Python", "ARIMA", "LightGBM", "FinBERT", "SHAP", "MLflow", "GitHub Actions", "Telegram Bot API"],
    metrics: [
      "10+ enforced risk rules (2% max-risk sizing, ATR stops, regime gates, earnings blackout)",
      "ARIMA + LightGBM ensemble on 52 features, gated by walk-forward validation",
      "Telegram signals in plain English with SHAP + Groq reasoning per signal",
    ],
    categories: ["ML", "AI/LLM"],
    repo: "https://github.com/taaqib-masood/stock-market-forecasting-risk-analytics",
    demo: "https://stocks-proj.netlify.app",
    role: "Personal project, Dec 2025 – present",
  },
  {
    slug: "smart-hospital-agent",
    aliases: ["reva-ai", "reva", "smart-hospital-agent", "whatsapp-receptionist", "reva-whatsapp", "hospital-agent"],
    title: "Reva AI: WhatsApp Clinic Receptionist",
    blurb: "WhatsApp receptionist for clinics: books appointments, sends reminders and collects deposits 24/7, with one deployment shared by many clinics, each isolated by Row Level Security.",
    stack: ["Next.js", "TypeScript", "Supabase", "WhatsApp Cloud API", "Razorpay", "Vercel"],
    metrics: [
      "Automated state-machine booking via WhatsApp",
      "Per-clinic WhatsApp credentials + tenant-isolated auth",
      "Failed sends never logged as delivered (regression-tested)",
    ],
    highlights: [
      "Deterministic WhatsApp state machine (idle -> greeting -> collect_name -> show_doctors -> confirm_slot -> booked)",
      "Automated Razorpay deposit links sent via WhatsApp with webhook payment reconciliation",
      "Multi-tenant clinic architecture with 13 Supabase tables protected by Row Level Security; WhatsApp sender credentials per clinic",
      "Reminder delivery fix: a failed WhatsApp send is no longer marked as a sent reminder, covered by regression tests",
    ],
    categories: ["AI/LLM", "Full-Stack"],
    repo: "https://github.com/taaqib-masood/smart-hospital-agent",
    demo: null,
    role: "Personal project / SaaS, 2026",
  },
  {
    slug: "salon-booking-saas",
    aliases: ["salon", "salon booking", "salon saas", "salon booking saas"],
    title: "La Maison: Multi-Tenant Salon SaaS",
    blurb: "Bilingual (EN/AR) multi-tenant salon platform for UAE businesses: real-time scheduling, commissions, loyalty, WhatsApp reminders and VAT-compliant payments.",
    stack: ["React", "Node.js", "Express", "PostgreSQL", "Redis", "BullMQ", "Docker", "Kubernetes", "Terraform", "Stripe", "Twilio"],
    metrics: [
      "UAE VAT-compliant payments via Stripe + Square POS",
      "Bilingual EN/AR with RTL",
      "Redis + BullMQ async job queues",
    ],
    categories: ["Full-Stack"],
    repo: "https://github.com/taaqib-masood/salon-booking-saas",
    demo: null,
    role: "Personal project, Feb–May 2026",
  },
];
