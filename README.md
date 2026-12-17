# TAAQIB MASOOD
### Forward Deployed Engineer · AI Engineer · Agentic Systems Builder

**Dubai, UAE** · [taaqib.masood@icloud.com](mailto:taaqib.masood@icloud.com) · [Portfolio](https://taaqib-portfolio.vercel.app) · [LinkedIn](https://linkedin.com/in/taaqib-masood) · [GitHub](https://github.com/taaqib-masood)

---

> *"AI where it helps. Plain code and human sign-off where accuracy matters."*

---

## 📋 TABLE OF CONTENTS

<details>
<summary>Click to expand</summary>

- [The Pitch: Why Hire Taaqib](#-the-pitch-why-hire-taaqib)
- [Technical Arsenal](#%EF%B8%8F-technical-arsenal)
- [Featured Projects](#-featured-projects)
- [How This Portfolio Is Built](#-how-this-portfolio-is-built)
- [Local Development](#%EF%B8%8F-local-development)
- [Contact](#-contact)

</details>

---

## 🎯 The Pitch: Why Hire Taaqib

<details>
<summary><strong>👉 If you're a recruiter or engineering manager, read this first.</strong></summary>

---

I'm a Forward Deployed Engineer at **Buckle Consult** in Dubai. I sit with the client, find where an LLM genuinely helps, then ship the agent, the tools and the guardrails around it.

**1. I make agents correct, not just clever.**
A B2B WhatsApp order agent went from **~67% to ~96%** extraction pass rate in internal tests: it asks for missing quantities instead of guessing, and RapidFuzz maps customer wording to real catalogue IDs.

**2. I make them fast by taking work away from the LLM.**
Replies dropped from **~1 minute to ~1.1 s median** (2.5 s P95, follow-up turns in tests) once lookups, matching and business rules moved into deterministic MCP tools.

**3. I fix the system, not the prompt.**
A social-comment agent mis-routed ~2–5% of comments. The cause was orchestration, so I replaced run-every-task CrewAI with a classify-first LangGraph router, shipped as a 1,600+ line refactor approved for production.

**4. I've shipped to real users and I think about security.**
At L&T Technology Services I built solo a proctoring and recruitment platform now used by its recruiters (~95% less manual screening). On my MCP gateway I found and closed a `new Function()` sandbox escape.

---

**Open to AI Engineer and Forward Deployed Engineer roles.** UAE resident, no sponsorship needed.

📱 **WhatsApp** (fastest): [+971 50 133 0057](https://wa.me/971501330057)
📧 **Email**: taaqib.masood@icloud.com

</details>

---

## ⚙️ Technical Arsenal

<details>
<summary><strong>Full tech stack breakdown</strong></summary>

| Layer | Technologies |
|---|---|
| **AI & Agents** | LangGraph, CrewAI, MCP, LLM tool-calling, RAG, intent routing, structured extraction, RapidFuzz |
| **LLMs** | Claude, Gemini, Groq, Llama 3.3 |
| **Voice & Messaging** | LiveKit, Deepgram, Cartesia, WhatsApp Cloud API, Twilio, webhooks |
| **Evaluation & Observability** | Langfuse, MLflow, WER benchmarking, P95 latency, Postman, regression tests |
| **Full-Stack** | Node.js, NestJS, Next.js, Angular 19, React, Express, Tailwind CSS (RTL), BullMQ |
| **Data & ML** | MongoDB, PostgreSQL, PostGIS, Supabase, Redis, LightGBM, SHAP, FinBERT |
| **Cloud & Security** | AWS Secrets Manager, Azure, Docker, Kubernetes, Terraform, GitHub Actions, Cloudflare Workers, Vercel |
| **Languages** | Python, TypeScript, JavaScript, SQL |

</details>

---

## 🚀 Featured Projects

Every project has a case study on the site: the problem, what I built, the result, and the decisions behind it.

<details>
<summary><strong>B2B WhatsApp Order Agent</strong>: informal orders to draft purchase orders · Buckle Consult</summary>

Turns WhatsApp orders (text and voice, English and Arabic) into draft purchase orders for a distributor with ~800 customers and 6,000 products. **~67% → ~96%** extraction pass rate and **~1 min → ~1.1 s** median replies in internal tests. No invoice without human approval.

[Case study →](https://taaqib-portfolio.vercel.app/projects/b2b-whatsapp-order-agent)

</details>

<details>
<summary><strong>Agentic Engine</strong>: classify-first Facebook & Instagram comment agent · Buckle Consult</summary>

Facebook and Instagram comment agent rebuilt so each comment runs exactly one specialist workflow (LangGraph + a classifier), with a regex fast path for known exceptions and database-backed prompts, models and tools.

[Case study →](https://taaqib-portfolio.vercel.app/projects/agentic-engine)

</details>

<details>
<summary><strong>Agent Factory</strong>: AI agent build platform · Buckle Consult (team project)</summary>

Team-built platform that turns a written request into a deployable AI agent in six steps: spec, spec review, code, code review, packaging and a sandboxed smoke test. My parts: OpenRouter routing per step, per-attempt cost tracing in Langfuse ($0.96 average build), one-click AWS deployment with Docker, and an audit that traced 20 of 31 failed builds to their causes.

[Case study →](https://taaqib-portfolio.vercel.app/projects/agent-factory)

</details>

<details>
<summary><strong>Intent-Routed Voice Agent</strong>: cheapest path per request · Buckle Consult</summary>

LiveKit voice agent with a Python router that sends each request to read-only tools, read/write tools, RAG or full reasoning. Early tests: fewer hallucinations at comparable speed and cost. STT chosen by a WER benchmark on 117 Indian-English speakers.

[Case study →](https://taaqib-portfolio.vercel.app/projects/voice-router)

</details>

<details>
<summary><strong>GarageIQ</strong>: AI garage discovery, UAE · Co-founder & tech lead</summary>

900,000+ Google reviews turned into AI-scored garage profiles behind natural-language search. Dual-LLM pipeline (Gemini + Groq) with automatic fallback, PostGIS + pgvector in one Postgres. Live at [app.garageiq.ae](https://app.garageiq.ae/en).

[Case study →](https://taaqib-portfolio.vercel.app/projects/garageiq)

</details>

<details>
<summary><strong>LTTS Proctoring & Recruitment Portal</strong>: in production at L&T Technology Services</summary>

Built solo: bulk CV scoring and JD matching (~95% less manual screening), LiveKit interviews with Deepgram transcription and a 15-second AI coach, and proctoring at 90% gaze / 95% multi-face accuracy under 50 ms.

[Case study →](https://taaqib-portfolio.vercel.app/projects/ltts-proctoring-portal) · [Demo walkthrough →](https://www.loom.com/share/4320e5b3e47940069c2d4f3f0a473708)

</details>

<details>
<summary><strong>MCP Code Mode Gateway</strong>: many MCP servers, two tools</summary>

Agents search a tool catalogue and execute code against it instead of loading every schema. Found and closed a same-process sandbox escape; rebuilt on isolated child processes and V8 isolates with fail-closed auth and an escape-probe test.

[Case study →](https://taaqib-portfolio.vercel.app/projects/mcp-code-mode-gateway)

</details>

<details>
<summary><strong>MCP AI Code-Review Pipeline</strong>: reviews against requirements, not just code</summary>

Checks pull requests against Jira, Confluence and Jama over MCP. In the live demo: 6 critical security issues and 6 acceptance-criteria failures caught pre-merge, posted in under 10 seconds.

[Case study →](https://taaqib-portfolio.vercel.app/projects/mcp-code-review-pipeline)

</details>

<details>
<summary><strong>Boro</strong>: stock forecasting & risk analytics</summary>

ARIMA + LightGBM forecast (52 features) gated by 10+ walk-forward-validated risk rules, refreshed nightly with FinBERT sentiment and SHAP-explained Telegram signals.

[Case study →](https://taaqib-portfolio.vercel.app/projects/stock-forecasting-risk) · [Live dashboard →](https://stocks-proj.netlify.app) · [Repo →](https://github.com/taaqib-masood/stock-market-forecasting-risk-analytics)

</details>

<details>
<summary><strong>Reva AI</strong>: WhatsApp receptionist for clinics</summary>

State-machine booking, reminders and deposits over WhatsApp, with one deployment shared by many clinics (per-clinic credentials, Row Level Security isolation, regression-tested reminder delivery).

[Case study →](https://taaqib-portfolio.vercel.app/projects/smart-hospital-agent) · [Repo →](https://github.com/taaqib-masood/smart-hospital-agent)

</details>

<details>
<summary><strong>La Maison</strong>: bilingual multi-tenant salon SaaS (UAE)</summary>

EN/AR salon platform with real-time scheduling, commissions, loyalty, WhatsApp reminders and VAT-compliant Stripe/Square payments.

[Case study →](https://taaqib-portfolio.vercel.app/projects/salon-booking-saas) · [Repo →](https://github.com/taaqib-masood/salon-booking-saas)

</details>

---

## 🎨 How This Portfolio Is Built

> Not a template: a custom Next.js app with a Swiss brutalist design system, scroll-driven motion and a live AI agent you can interview.

| # | Layer | What it does |
|---|---|---|
| 1 | **Design system** | Black/white Swiss brutalist grid, cobalt accent, hairline borders, no rounded corners |
| 2 | **Architecture** | Next.js App Router, lazy-mounted sections, nonce-based strict CSP |
| 3 | **Motion** | Framer Motion with `reducedMotion="user"` respected everywhere |
| 4 | **Scroll cinematics** | Parallax section numbers, a scroll-driven project scene and a drone-style dive from the globe down to the Burj Khalifa |
| 5 | **3D** | three.js point-cloud globe lit by the real sun, with a modelled Burj Khalifa, the Palm and the Dubai skyline, plus a project "embedding space"; WebGL-gated |
| 6 | **Bilingual** | Full Arabic version with RTL layout; a check fails if any string lacks a translation |
| 7 | **Two audiences** | Technical and Plain-English modes for every project |
| 8 | **Agent terminal** | Groq-powered proxy that answers as me. A deterministic router answers what needs no model (contact, visa, role, repos, demos, the client-name and offer refusals) and caches repeat questions; a live trace shows what answered |
| 9 | **Guardrails** | Redis-shared rate limits, per-visitor and site-wide daily AI and email budgets, server-controlled prompts, CSRF checks |

---

## 🛠️ Local Development

```bash
git clone https://github.com/taaqib-masood/Taaqib-Portfolio.git
cd Taaqib-Portfolio
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Copy `.env.example` to `.env.local`:

```env
GROQ_API_KEY=...        # required: the agent terminal
RESEND_API_KEY=...      # required in production: contact form + transcript email
GITHUB_TOKEN=...        # optional: higher GitHub rate limits
UPSTASH_REDIS_REST_URL=...    # recommended in production: shared rate limits, budgets, question log
UPSTASH_REDIS_REST_TOKEN=...
CRON_SECRET=...         # optional: monthly email digest of what visitors ask the agent
```

### Quality checks

One local command runs everything. The first time on a new machine, run `npx playwright install chromium`.

| Command | What it runs | Time |
|---|---|---|
| `npm run qa:fast` | lint, types and the offline checks in `scripts/` | ~20 s |
| `npm run qa` | the same, plus a production build, bundle budgets and 62 browser tests | ~3 min |
| `npm run qa:headed` | the browser tests in a visible browser, one at a time, recording a video of each into `test-results/` | ~5 min |
| `npm run qa:agent` | 16 real questions to the agent, every answer graded (needs `GROQ_API_KEY` and `npm run build`) | ~17 min |
| `npm run qa:agent -- --attacks` | 53 attacks on the agent, mapped to the OWASP Top 10 for LLM apps: prompt injection (fake system blocks, look-alike letters, invisible characters, many-shot, a forged multi-turn chat), extracting the prompt, client names, other people's details or keys, invented facts recruiters check, commitments on Taaqib's behalf, politics, malware, script links, image beacons, phishing links, output floods, and a near-copy chip question that would poison the shared cache. Every answer is graded, including that each link is one the agent was given. `--only=3,17` re-runs chosen attacks; `QA_PORT=3103 GROQ_MODEL=openai/gpt-oss-120b` runs a second model side by side | ~1 h |
| `npm run qa:agent -- --openrouter` | either of the above through OpenRouter's free models alone (needs `OPENROUTER_API_KEY`); stops first if a tested model was withdrawn. Add `OPENROUTER_MODEL=<id>` to try one candidate | ~5 min |
| `npm run qa:visual:update` | re-approves the screenshot baselines after an intended design change | ~1 min |

- **Offline checks:** Arabic coverage, case studies, no em dashes or client names, the public repos agreeing across the GitHub section, `/api/github` and the agent's prompt, the agent's router (scores equal to RapidFuzz's, rules in both languages, known questions), its cache and daily caps, rate limits, the globe's data and shaders, and security headers.
- **Browser tests** (Playwright against the production build, with every API mocked):
  - the agent: streaming, tool states, errors and model-written tables
  - navigation and ⌘K
  - visitor journeys (recruiter, hiring manager, business owner, Arabic phone, keyboard only) with no console or CSP errors
  - attacks: hostile model answers, cross-site and forged-header writes, XSS probes, path traversal, open redirects, oversized and injected bodies, and no keys or source maps in the shipped code
  - Arabic and Plain English
  - the contact form and the GitHub section
  - layout from 390 to 1920 px: no overflow, and nothing fixed covering a control
  - screenshots of key sections in both languages
  - WCAG 2.1 AA (axe), keyboard focus and reduced motion
  - LCP and CLS on a throttled phone
- **Agent evals** grade every answer. Each must:
  - state the expected facts
  - never name a client
  - link only public repos
  - quote only metrics found in the CV and case studies
  - avoid raw HTML and tables wider than 3 columns
  - keep recruiter answers under 120 words and STAR answers in four parts

The agent runs are paced at one question a minute for Groq's free tier (8K tokens a minute) and stop at the first rate limit.

Screenshot baselines are stored per platform. On a Mac, run `npm run qa:visual:update` once to create its own next to the Linux ones. A failing test leaves a trace and screenshots in `test-results/`; open them with `npx playwright show-report`.

---

## 📫 Contact

| Method | Details |
|---|---|
| **WhatsApp** | [+971 50 133 0057](https://wa.me/971501330057) |
| **Email** | [taaqib.masood@icloud.com](mailto:taaqib.masood@icloud.com) |
| **LinkedIn** | [linkedin.com/in/taaqib-masood](https://linkedin.com/in/taaqib-masood) |
| **Location** | Dubai, UAE · UAE resident, no sponsorship needed |

---

## 👨‍💻 About the Author

<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=4B5563&height=200&section=header&text=Taaqib%20Masood&fontSize=50&fontColor=ffffff&animation=fadeIn&fontAlignY=38&desc=Forward%20Deployed%20Engineer&descAlignY=55&descAlign=50" />

<p align="center">
  <img src="https://img.shields.io/badge/Location-Dubai%2C%20UAE-4B5563?style=for-the-badge&logo=google-maps&logoColor=white" />
  <img src="https://img.shields.io/badge/B.Tech-CSE%20%C2%B7%20VIT-000000?style=for-the-badge&logo=academia&logoColor=white" />
</p>

<p align="center">
  <a href="https://taaqib-portfolio.vercel.app/"><img src="https://img.shields.io/badge/Portfolio-4B5563?style=for-the-badge&logo=vercel&logoColor=white" /></a>
  <a href="https://www.linkedin.com/in/taaqib-masood/"><img src="https://img.shields.io/badge/LinkedIn-000000?style=for-the-badge&logo=linkedin&logoColor=white" /></a>
  <a href="mailto:taaqib.masood@icloud.com"><img src="https://img.shields.io/badge/Email-4B5563?style=for-the-badge&logo=gmail&logoColor=white" /></a>
  <a href="https://github.com/taaqib-masood"><img src="https://img.shields.io/badge/GitHub-000000?style=for-the-badge&logo=github&logoColor=white" /></a>
</p>

<img src="https://capsule-render.vercel.app/api?type=waving&color=4B5563&height=100&section=footer" />

</div>
