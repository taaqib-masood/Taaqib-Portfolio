export const aboutParagraphs = [
  "Forward Deployed Engineer at Buckle Consult. I sit with the client, find the steps where an LLM helps, then ship the agent, its tools and the guardrails around it.",
  "AI where it helps; plain code and human sign-off where accuracy matters. That is how a WhatsApp order agent went from ~67% to ~96% correct in internal tests. Python and TypeScript, based in Dubai, open to AI Engineer and FDE roles."
];

// Chip names match project `stack` entries exactly: clicking a skill highlights the projects that use it.
export const skills = {
  "Languages": ["Python", "TypeScript", "JavaScript", "SQL"],
  "AI & Agents": ["LangGraph", "CrewAI", "MCP", "LLM tool-calling", "RAG", "Intent routing", "Structured extraction", "RapidFuzz"],
  "LLMs": ["Claude", "Gemini", "Groq", "Llama 3.3"],
  "Voice & Messaging": ["LiveKit", "Deepgram", "Cartesia", "WhatsApp Cloud API", "Twilio", "Webhooks"],
  "Evaluation & Observability": ["Langfuse", "MLflow", "WER benchmarking", "P95 latency", "Postman", "Regression tests"],
  "Full-Stack": ["Node.js", "NestJS", "Next.js", "Angular 19", "React", "Express", "Tailwind CSS (RTL)", "BullMQ"],
  "Data & ML": ["MongoDB", "PostgreSQL", "PostGIS", "Supabase", "Redis", "LightGBM", "SHAP", "FinBERT"],
  "Cloud & Security": ["AWS Secrets Manager", "Azure", "Docker", "Kubernetes", "Terraform", "GitHub Actions", "Cloudflare Workers", "Vercel"]
};

export const experience = [
  {
    role: "Forward Deployed Engineer",
    company: "Buckle Consult",
    location: "Dubai, UAE",
    period: "Jul 2026 – Present",
    bullets: [
      "Order agent, accuracy: customers order on WhatsApp in informal English and Arabic, by text and voice. Fragment-based extraction asks for missing quantities instead of guessing, and RapidFuzz maps their wording to a 6,000-product catalogue: ~67% → ~96% pass rate in internal tests.",
      "Order agent, speed: the first build took ~1 minute to reply. I moved catalogue lookup, matching and business rules into deterministic MCP tools and kept the LLM to short replies: ~1.1 s median, 2.5 s P95 on follow-up turns in tests.",
      "Order agent, control: the first workflow could issue invoices too early. I made it purchase-order first: the agent never assumes stock, customer service validates and approves, and account managers can take over any chat.",
      "Agent Factory, platform: I co-built a six-step pipeline that turns a written request into a deployable AI agent, added OpenRouter routing, per-attempt cost tracing ($0.96 average build) and one-click AWS deploys, and traced 20 of 31 failed builds to their causes.",
      "Agentic Engine, routing: ~2–5% of Facebook/Instagram comments hit the wrong workflow (parcel questions answered from the knowledge base). I replaced run-every-task CrewAI with a classify-first LangGraph router that runs only the one relevant specialist.",
      "Agentic Engine, production: a feature-flagged regex fast path answers known tracking exceptions with one LLM call, and prompts, models and tools moved into database config with AWS Secrets Manager, so most changes skip a redeploy. 1,600+ line refactor, approved for production.",
      "Voice agent: instead of one expensive LLM for every utterance, my LiveKit agent's Python router sends each request to read-only tools, read/write tools, RAG or full reasoning. Early tests: fewer hallucinations at similar speed and cost. STT picked by a WER benchmark on 117 speakers."
    ]
  },
  {
    role: "Full Stack Developer Intern",
    company: "L&T Technology Services (LTTS)",
    location: "Chennai, India",
    period: "Feb 2026 – Jun 2026",
    bullets: [
      "Built solo a proctored assessment and recruitment platform (Angular 19, Node.js, MongoDB) now used by LTTS recruiters: bulk CV upload, ATS scoring and candidate-to-JD matching cut manual screening by an estimated 95%.",
      "Replaced Zoom and manual notes with one browser tab: LiveKit interviews, Deepgram transcription, a 15-second AI coaching loop that suggests follow-up questions, and an auto-generated hiring report with red flags.",
      "Proctoring at 90% gaze and 95% multi-face accuracy under 50 ms (MediaPipe, face-api.js) after cutting false-positive-heavy detectors; an admin Copilot whose scoped tool registry stopped hallucinated tool calls.",
      "Designed an MCP code-review pipeline (GitHub, GitLab, Jira, Confluence, Jama → Claude) that caught 6 critical security issues and 6 acceptance-criteria failures pre-merge in under 10 seconds; wrote the Azure migration runbook the team adopted."
    ]
  }
];

export const education = [
  {
    institution: "Vellore Institute of Technology (VIT)",
    degree: "B.Tech Computer Science and Engineering, Specialization in Bioinformatics",
    detail: "CGPA: 7.1 · 2022 – 2026 · Vellore, Tamil Nadu, India"
  },
  {
    institution: "GEMS Our Own Indian School",
    degree: "CBSE Class XII, Senior School, Science Stream",
    detail: "75% · 2020 – 2022 · Dubai, UAE"
  }
];

export const certifications = [
  "AWS Certified Cloud Practitioner (in progress)",
  "Oracle Generative AI Foundations"
];

export const spokenLanguages = "English (Fluent), Hindi (Fluent), Urdu (Fluent), Tamil (Fluent), Malayalam (Basic), Arabic (Basic)";

export const contact = {
  phone: "+971-501330057",
  email: "taaqib.masood@icloud.com",
  location: "Dubai, United Arab Emirates",
  linkedin: "https://www.linkedin.com/in/taaqib-masood",
  github: "https://github.com/taaqib-masood",
  whatsapp: "https://wa.me/971501330057",
  liveDemo: "https://stocks-proj.netlify.app",
  residency: "Dubai, UAE · UAE resident, no visa sponsorship needed · Open to AI Engineer / FDE roles",
  workStatus: "UAE resident · no sponsorship needed",
  licenses: "UAE (Dubai) and India driving license"
};
