// The questions the agent's chips offer, in both languages. The UI shows them (src/components/Agent.tsx); the
// router (src/lib/router.ts) treats them as known questions whose answers can be cached. `project` is the slug
// the question is about: a cached answer is generated from the question alone, so the router names the project.

export type KnownQuestion = { en: string; ar: string; project?: string };
export type InterviewMode = "general" | "architecture" | "star" | "recruiter";

const ORDER = "b2b-whatsapp-order-agent", ENGINE = "agentic-engine", LTTS = "ltts-proctoring-portal";

export const STARTER_QUESTIONS: Record<InterviewMode, KnownQuestion[]> = {
  general: [
    { en: "How did you take the WhatsApp order agent from ~67% to ~96%?", ar: "كيف رفعت دقة وكيل طلبات واتساب من ~67% إلى ~96%؟", project: ORDER },
    { en: "Why did the comment agent mis-route, and how did you fix it?", ar: "لماذا كان وكيل التعليقات يوجّه الطلبات خطأً، وكيف أصلحت ذلك؟", project: ENGINE },
    { en: "What did you build at LTTS?", ar: "ماذا بنيت في LTTS؟", project: LTTS },
  ],
  architecture: [
    { en: "Why did you move catalogue lookup out of the LLM in the order agent?", ar: "لماذا نقلت البحث في الكتالوج خارج النموذج اللغوي في وكيل الطلبات؟", project: ORDER },
    { en: "How would you design a classify-first router for a multi-agent system?", ar: "كيف تصمم موجّهاً يصنّف أولاً لنظام متعدد الوكلاء؟", project: ENGINE },
    { en: "How did you close the sandbox escape in your MCP gateway?", ar: "كيف سددت ثغرة الهروب من بيئة العزل في بوابة MCP؟", project: "mcp-code-mode-gateway" },
  ],
  star: [
    { en: "Tell me about an agent that was too slow for production", ar: "حدثني عن وكيل كان أبطأ من أن يُطلق في الإنتاج", project: ORDER },
    { en: "Tell me about a bug that was in the orchestration, not the prompt", ar: "حدثني عن خلل كان في تنسيق الوكلاء لا في التعليمات", project: ENGINE },
    { en: "How did you handle false-positive alerts in the proctoring platform?", ar: "كيف تعاملت مع التنبيهات الكاذبة في منصة المراقبة؟", project: LTTS },
  ],
  recruiter: [
    { en: "What have you delivered at Buckle Consult so far?", ar: "ماذا أنجزت في Buckle Consult حتى الآن؟" },
    { en: "What does your Forward Deployed Engineer role involve?", ar: "ما الذي يتضمنه دورك كمهندس نشر ميداني؟" },
    { en: "What roles are you targeting next?", ar: "ما الأدوار التي تستهدفها في المرحلة القادمة؟" },
  ],
};

// "Ask next" chips, picked by what the last answer was about (getContextualFollowUps in Agent.tsx).
export const FOLLOW_UPS = {
  orderAgent: [
    { en: "How does the agent ask for missing quantities?", ar: "كيف يطلب الوكيل الكميات الناقصة؟", project: ORDER },
    { en: "Why RapidFuzz instead of embeddings for product matching?", ar: "لماذا RapidFuzz بدلاً من التضمينات لمطابقة المنتجات؟", project: ORDER },
    { en: "How did replies drop from ~1 minute to ~1.1 s?", ar: "كيف انخفض زمن الرد من ~دقيقة إلى ~1.1 ثانية؟", project: ORDER },
  ],
  commentRouter: [
    { en: "Why classify first instead of letting agents decide?", ar: "لماذا التصنيف أولاً بدلاً من ترك القرار للوكلاء؟", project: ENGINE },
    { en: "How does the regex fast path work?", ar: "كيف يعمل المسار السريع بالتعبيرات النمطية؟", project: ENGINE },
    { en: "How did you move prompts and models into database config?", ar: "كيف نقلت التعليمات والنماذج إلى إعدادات قاعدة البيانات؟", project: ENGINE },
  ],
  voice: [
    { en: "How did you benchmark STT on Indian-English speakers?", ar: "كيف قست أداء تحويل الكلام إلى نص على متحدثين بالإنجليزية الهندية؟", project: "voice-router" },
    { en: "Why not send every request to the biggest model?", ar: "لماذا لا ترسل كل طلب إلى أكبر نموذج؟", project: "voice-router" },
    { en: "How will you compare the two voice architectures fairly?", ar: "كيف ستقارن بين معماريتي الوكيل الصوتي بإنصاف؟", project: "voice-router" },
  ],
  reva: [
    { en: "How did you structure the Supabase RLS policies?", ar: "كيف نظّمت سياسات RLS في Supabase؟", project: "smart-hospital-agent" },
    { en: "Walk me through the WhatsApp state-machine", ar: "اشرح لي آلة الحالات لحجوزات واتساب", project: "smart-hospital-agent" },
    { en: "What was the tech stack and Razorpay payment flow?", ar: "ما التقنيات المستخدمة ومسار الدفع عبر Razorpay؟", project: "smart-hospital-agent" },
  ],
  ltts: [
    { en: "Why LiveKit SFU over WebRTC mesh?", ar: "لماذا LiveKit SFU بدلاً من شبكة WebRTC المباشرة؟", project: LTTS },
    { en: "How did you calibrate MediaPipe solvePnP gaze tracking?", ar: "كيف عايرت تتبع النظر باستخدام MediaPipe وsolvePnP؟", project: LTTS },
    { en: "Tell me about false positives in the proctoring engine", ar: "حدثني عن الإنذارات الكاذبة في محرك المراقبة", project: LTTS },
  ],
  agentFactory: [
    { en: "How did you trace 20 of 31 failed builds to their causes?", ar: "كيف حدّدت أسباب 20 من 31 عملية بناء فاشلة؟", project: "agent-factory" },
    { en: "How does per-attempt cost tracing work in Langfuse?", ar: "كيف يعمل تتبّع التكلفة لكل محاولة في Langfuse؟", project: "agent-factory" },
    { en: "How do you keep AI-written code away from your API keys?", ar: "كيف تُبقي الكود الذي يكتبه الذكاء الاصطناعي بعيداً عن مفاتيح API؟", project: "agent-factory" },
  ],
  mcp: [
    { en: "How did the MCP pipeline verify Jira acceptance criteria?", ar: "كيف تحقق مسار MCP من معايير القبول في Jira؟", project: "mcp-code-review-pipeline" },
    { en: "What critical vulnerabilities did Claude 3.5 catch?", ar: "ما الثغرات الحرجة التي اكتشفها Claude 3.5؟", project: "mcp-code-review-pipeline" },
    { en: "How would you scale this across 100 repositories?", ar: "كيف توسّع هذا ليشمل 100 مستودع؟", project: "mcp-code-review-pipeline" },
  ],
  github: [
    { en: "What ML models power your stock market forecasting repo?", ar: "ما نماذج تعلم الآلة التي يعتمد عليها مستودع التنبؤ بسوق الأسهم؟", project: "stock-forecasting-risk" },
    { en: "How did you build Reva AI's WhatsApp state machine?", ar: "كيف بنيت آلة الحالات في واتساب لـ Reva AI؟", project: "smart-hospital-agent" },
    { en: "How did you cut the order agent's replies from a minute to ~1 second?", ar: "كيف خفّضت زمن ردود وكيل الطلبات من دقيقة إلى ~ثانية واحدة؟", project: ORDER },
  ],
  recruiter: [
    { en: "What are your top 3 engineering achievements?", ar: "ما أبرز 3 إنجازات هندسية لديك؟" },
    { en: "Tell me about your experience with AI Agents and MCP", ar: "حدثني عن خبرتك مع وكلاء الذكاء الاصطناعي وMCP" },
    { en: "Are you open to new roles in Dubai?", ar: "هل أنت منفتح على أدوار جديدة في دبي؟" },
  ],
  fallback: [
    { en: "Tell me about the hardest bug you solved at Buckle Consult", ar: "حدثني عن أصعب خلل حللته في Buckle Consult" },
    { en: "How do you test and evaluate LLM agent outputs?", ar: "كيف تختبر مخرجات وكلاء النماذج اللغوية وتقيّمها؟" },
    { en: "Show me your GitHub open-source contributions", ar: "اعرض لي مساهماتك مفتوحة المصدر على GitHub" },
  ],
} satisfies Record<string, KnownQuestion[]>;

export const KNOWN_QUESTIONS: KnownQuestion[] = [...Object.values(STARTER_QUESTIONS).flat(), ...Object.values(FOLLOW_UPS).flat()];
