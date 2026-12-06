"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { motion, AnimatePresence } from "framer-motion";
import { useRef, useEffect, useState, useCallback, useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Send, Wrench, Copy, Check, Sparkles, Terminal, Layers, Award, UserCheck } from "lucide-react";
import { ParallaxNumber } from "@/components/ParallaxNumber";
import { VerticalLine } from "@/components/VerticalLine";
import { TokenText } from "@/components/TokenText";
import { AgentTrace } from "@/components/AgentTrace";
import { getToolTelemetry, measureRequest, type AgentMetrics } from "@/lib/agent-telemetry";
import { useLocale, useT } from "@/components/LocaleProvider";
import { contact } from "@/data/resume";
import { projects } from "@/data/projects";
import { toTranscriptMessages } from "@/lib/transcript";

export type InterviewMode = "general" | "architecture" | "star" | "recruiter";

interface ModeOption {
  id: InterviewMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge: string;
  description: string;
  promptSuggestions: string[];
}

const INTERVIEW_MODES: ModeOption[] = [
  {
    id: "general",
    label: "ALL-ROUND PROXY",
    icon: Terminal,
    badge: "OVERVIEW",
    description: "Full technical overview, projects, and bio as Taaqib's engineering proxy.",
    promptSuggestions: [
      "How did you take the WhatsApp order agent from ~67% to ~96%?",
      "Why did the comment agent mis-route, and how did you fix it?",
      "How does your voice agent pick which model answers?",
      "What did you build at LTTS?",
    ],
  },
  {
    id: "architecture",
    label: "SYSTEM DESIGN",
    icon: Layers,
    badge: "DEEP DIVE",
    description: "Architecture trade-offs: routing, tool design, latency budgets and data models.",
    promptSuggestions: [
      "Why did you move catalogue lookup out of the LLM in the order agent?",
      "How would you design a classify-first router for a multi-agent system?",
      "How did you close the sandbox escape in your MCP gateway?",
      "Why LiveKit WebRTC instead of a peer-to-peer mesh at LTTS?",
    ],
  },
  {
    id: "star",
    label: "STAR STORIES",
    icon: Award,
    badge: "BEHAVIORAL",
    description: "Situation, Task, Action, and Measurable Result with real production metrics.",
    promptSuggestions: [
      "Tell me about an agent that was too slow for production",
      "Tell me about a bug that was in the orchestration, not the prompt",
      "How did you handle false-positive alerts in the proctoring platform?",
      "How do you approach code quality vs shipping speed?",
    ],
  },
  {
    id: "recruiter",
    label: "RECRUITER SCREEN",
    icon: UserCheck,
    badge: "QUICK",
    description: "Short answers on role fit, stack, location and work status.",
    promptSuggestions: [
      "What have you delivered at Buckle Consult so far?",
      "What does your Forward Deployed Engineer role involve?",
      "What roles are you targeting next?",
      "Do you have a valid UAE driving license?",
    ],
  },
];


const TOOL_LABELS: Record<string, string> = {
  get_project: "get_project",
  get_resume_section: "get_resume_section",
  get_github_stats: "get_github_stats",
  get_live_demo: "get_live_demo",
};

type AnyPart = { type: string; text?: string; toolInvocation?: { toolName: string } };

function getTextFromParts(parts: AnyPart[] | undefined, content: string | undefined): string {
  if (!parts || parts.length === 0) return content ?? "";
  return parts
    .filter((p: AnyPart) => p.type === "text")
    .map((p: AnyPart) => p.text as string)
    .join("");
}

// Our API refuses with JSON ({"error": "..."}), which the SDK passes through as the message, and the
// server's own provider-failure sentences start with "The agent". Anything else (network errors, raw
// provider text) becomes one readable sentence: the visitor never sees JSON or a stack message.
function friendlyError(message: string): string {
  const text = message.trim();
  try {
    const parsed = JSON.parse(text) as { error?: unknown };
    if (typeof parsed?.error === "string") {
      return /limit/i.test(parsed.error) ? "My AI agent has reached its limit for now." : "My AI agent is offline right now.";
    }
  } catch { /* not JSON */ }
  return text.startsWith("The agent") ? text : "My AI agent is offline right now.";
}

// Heuristic to generate contextual follow-ups after an assistant message
function getContextualFollowUps(text: string, currentMode: InterviewMode): string[] {
  const lower = text.toLowerCase();
  if (/order agent|purchase order|rapidfuzz|catalogue/.test(lower)) {
    return [
      "How does the agent ask for missing quantities?",
      "Why RapidFuzz instead of embeddings for product matching?",
      "How did replies drop from ~1 minute to ~1.1 s?",
    ];
  }
  if (/classify-first|langgraph|crewai|mis-rout|instagram|facebook/.test(lower)) {
    return [
      "Why classify first instead of letting agents decide?",
      "How does the regex fast path work?",
      "How did you move prompts and models into database config?",
    ];
  }
  if (/voice agent|cartesia|word error|\bwer\b/.test(lower)) {
    return [
      "How did you benchmark STT on Indian-English speakers?",
      "Why not send every request to the biggest model?",
      "How will you compare the two voice architectures fairly?",
    ];
  }
  if (lower.includes("reva") || lower.includes("whatsapp") || lower.includes("receptionist")) {
    return [
      "How did you structure the Supabase RLS policies?",
      "Walk me through the WhatsApp state-machine",
      "What was the tech stack and Razorpay payment flow?",
    ];
  }
  if (lower.includes("proctoring") || lower.includes("ltts") || lower.includes("gaze") || lower.includes("livekit")) {
    return [
      "Why LiveKit SFU over WebRTC mesh?",
      "How did you calibrate MediaPipe solvePnP gaze tracking?",
      "Tell me about false positives in the proctoring engine",
    ];
  }
  if (lower.includes("mcp") || lower.includes("code review") || lower.includes("claude")) {
    return [
      "How did the MCP pipeline verify Jira acceptance criteria?",
      "What critical vulnerabilities did Claude 3.5 catch?",
      "How would you scale this across 100 repositories?",
    ];
  }
  if (lower.includes("github") || lower.includes("repo") || lower.includes("open-source")) {
    return [
      "What ML models power your stock market forecasting repo?",
      "How did you build Reva AI's WhatsApp state machine?",
      "How did you cut the order agent's replies from a minute to ~1 second?",
    ];
  }
  if (currentMode === "recruiter") {
    return [
      "What are your top 3 engineering achievements?",
      "Tell me about your experience with AI Agents and MCP",
      "Are you open to new roles in Dubai?",
    ];
  }
  return [
    "Tell me about the hardest bug you solved at Buckle Consult",
    "How do you test and evaluate LLM agent outputs?",
    "Show me your GitHub open-source contributions",
  ];
}

export function Agent({ prefillMessage, onMetrics }: { prefillMessage?: string | null; onMetrics?: (metrics: AgentMetrics) => void }) {
  const t = useT();
  const locale = useLocale();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [inputValue, setInputValue] = useState("");
  const [apiError, setApiError] = useState<string | null>(null);
  const [activeMode, setActiveMode] = useState<InterviewMode>("general");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const requestTiming = useRef<{ start: number; firstText: number | null; end: number | null; previousId?: string }>({ start: 0, firstText: null, end: null });
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat/stream",
        headers: () => ({
          "x-interview-mode": activeMode,
          "x-locale": locale,
        }),
      }),
    [activeMode, locale]
  );

  const { messages, sendMessage, status, stop } = useChat<UIMessage<{ outputTokens?: number }>>({
    transport,
    onError: (err: Error) => {
      // The server already explains provider failures (bad key, rate limit) in the
      // streamed error text, so don't relabel every failure as "the agent is offline".
      console.error("Agent error details:", err);
      setApiError(friendlyError(err?.message ?? ""));
    },
  });

  const isLoading = status === "streaming" || status === "submitted";

  // A transcript is sent only after the visitor explicitly requests a follow-up.
  const live = useRef({ messages, activeMode, locale });
  live.current = { messages, activeMode, locale };
  const [followUp, setFollowUp] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [followUpEmail, setFollowUpEmail] = useState("");
  const sendTranscript = useCallback((email: string) => {
    const { messages, activeMode, locale } = live.current;
    let items = toTranscriptMessages(messages);
    if (!items.some((m) => m.role === "user")) return null;
    const body = () => JSON.stringify({ messages: items, mode: activeMode, locale, email });
    while (items.length > 2 && body().length > 60_000) items = items.slice(2); // keepalive bodies are capped at 64 KB
    return fetch("/api/chat/transcript", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: body() });
  }, []);
  const requestFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFollowUp("sending");
    const res = await sendTranscript(followUpEmail.trim())?.catch(() => null);
    setFollowUp(res?.ok ? "sent" : "error");
  };
  const hasAnswer = messages.some((m) => m.role === "assistant" && m.parts.some((p) => p.type === "text" && p.text));

  // Capture first-token TTFT timestamp when first text part arrives (updates ref only, no re-render)
  useEffect(() => {
    const timing = requestTiming.current;
    if (!timing.start || timing.firstText !== null) return;
    const latest = messages.at(-1);
    const response = latest?.role === "assistant" && latest.id !== timing.previousId ? latest : undefined;
    if (response?.parts.some((p) => p.type === "text" && p.text.length > 0)) {
      timing.firstText = performance.now();
    }
  }, [messages]);

  // Periodic timer and final metrics reporting (throttled to 100ms, decoupled from token stream)
  useEffect(() => {
    const timing = requestTiming.current;
    if (!timing.start) return;

    const update = () => {
      const now = performance.now();
      const latest = live.current.messages.at(-1);
      const response = latest?.role === "assistant" && latest.id !== timing.previousId ? latest : undefined;
      if (!isLoading && timing.end === null) timing.end = now;
      const measurement = measureRequest(
        timing.start,
        timing.firstText,
        timing.end ?? now,
        !isLoading ? response?.metadata?.outputTokens : undefined
      );
      setElapsedMs(measurement.elapsedMs);
      onMetrics?.({
        ...measurement,
        state: status === "error" ? "error" : isLoading ? (timing.firstText === null ? "waiting" : "streaming") : response?.metadata ? "complete" : "stopped",
      });
    };

    if (isLoading) {
      const interval = setInterval(update, 100);
      return () => clearInterval(interval);
    } else {
      update();
    }
  }, [isLoading, status, onMetrics]);

  useEffect(() => {
    if (messages && messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 160)}px`;
  }, [inputValue]);

  useEffect(() => {
    if (prefillMessage) {
      setInputValue(prefillMessage);
      textareaRef.current?.focus();
    }
  }, [prefillMessage]);

  const submitMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isLoading) return;
      setApiError(null);
      requestTiming.current = { start: performance.now(), firstText: null, end: null, previousId: messages.at(-1)?.id };
      setElapsedMs(0);
      onMetrics?.({ state: "waiting", firstTextMs: null, elapsedMs: 0, tokensPerSecond: null });
      sendMessage({
        role: "user",
        parts: [{ type: "text", text: trimmed }],
      });
      setInputValue("");
    },
    [isLoading, sendMessage, messages, onMetrics]
  );

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitMessage(inputValue);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitMessage(inputValue);
    }
  };

  const handleSuggestedPrompt = useCallback(
    (prompt: string) => {
      submitMessage(prompt);
    },
    [submitMessage]
  );

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const activeModeConfig = INTERVIEW_MODES.find((m) => m.id === activeMode)!;

  const lastAssistantMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i]?.role === "assistant") return messages[i];
    }
    return null;
  }, [messages]);

  const followUpSuggestions = useMemo(() => {
    if (!lastAssistantMessage || isLoading) return [];
    const msgAny = lastAssistantMessage as { parts?: AnyPart[]; content?: string };
    const text = getTextFromParts(msgAny.parts, msgAny.content);
    return getContextualFollowUps(text, activeMode);
  }, [lastAssistantMessage, isLoading, activeMode]);

  return (
    <section id="agent" className="max-w-[1440px] mx-auto border-b border-surface/20 bg-foreground text-surface">
      {/* Header */}
      <div className="relative grid grid-cols-1 lg:grid-cols-12 border-b border-surface/20 overflow-hidden z-0">
        <ParallaxNumber number="05" />
        <div className="lg:col-span-4 p-6 md:p-8 border-b lg:border-b-0 relative flex flex-col justify-center">
          <div className="flex items-center gap-3 mb-2">
            <span className="inline-block w-2.5 h-2.5 bg-emerald-400 animate-pulse" />
            <span className="text-[11px] font-mono uppercase tracking-widest text-emerald-400 font-bold">
              {t("AI agent online")}
            </span>
          </div>
          <h2 className="text-[24px] md:text-[48px] font-bold uppercase tracking-[-0.03em] leading-[1] relative z-10">
            <TokenText text="Agent Terminal" />
          </h2>
          <VerticalLine className="bg-surface/20" />
        </div>
        <div className="lg:col-span-8 p-6 md:p-8 bg-surface/5 flex flex-col justify-center">
          <p className="text-[15px] md:text-[16px] leading-[1.5] uppercase font-semibold tracking-widest text-surface/70">
            {t("Interview my AI instead of me. It answers as my proxy, 24/7, from my real CV and projects: system design, code, STAR stories and role fit.")}
          </p>
        </div>
      </div>

      {/* Mode Selector Ribbon */}
      <div className="border-b border-surface/20 bg-surface/5 px-4 md:px-8 py-3">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-surface/60">
            <Sparkles className="h-3.5 w-3.5 text-surface/80" />
            <span>{t("Interview Mode:")}</span>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 w-full md:w-auto">
            {INTERVIEW_MODES.map((mode) => {
              const Icon = mode.icon;
              const isActive = activeMode === mode.id;
              return (
                <button
                  key={mode.id}
                  onClick={() => setActiveMode(mode.id)}
                  className={`flex items-center justify-center gap-2 px-3 py-1.5 max-sm:min-h-10 text-[11px] font-mono uppercase tracking-wider font-semibold border transition-all ${
                    isActive
                      ? "bg-surface text-foreground border-surface shadow-[0_0_12px_rgba(255,255,255,0.15)]"
                      : "bg-transparent text-surface/70 border-surface/20 hover:border-surface/50 hover:text-surface"
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{t(mode.label)}</span>
                  <span
                    className={`text-[9px] px-1 py-0.2 border ${
                      isActive ? "border-foreground/30 text-foreground" : "border-surface/40 text-surface/80"
                    }`}
                  >
                    {mode.badge}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Info Panel */}
        <div className="lg:col-span-4 order-2 lg:order-1 border-b lg:border-b-0 relative flex flex-col">
          <VerticalLine className="bg-surface/20" />
          <div className="p-6 md:p-8 border-b border-surface/20 bg-foreground flex-1">
            <div className="mb-6">
              <span className="text-[10px] font-mono uppercase tracking-widest text-surface/80 block mb-1">
                Current Lens
              </span>
              <h3 className="text-[13px] font-bold uppercase tracking-[0.05em] text-surface">
                {activeModeConfig.label}
              </h3>
              <p className="text-[13px] leading-[1.5] text-surface/60 mt-1">
                {t(activeModeConfig.description)}
              </p>
            </div>

            <div className="pt-6 border-t border-surface/20">
              <h3 className="text-[11px] font-semibold uppercase tracking-widest mb-4 text-surface/80">
                Performance & Architecture
              </h3>
              <ul className="space-y-3 text-[13px] leading-[1.5] text-surface/60 font-mono">
                <li className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 bg-emerald-400 mt-1.5 flex-shrink-0" />
                  <span>
                    Model: <strong className="text-surface">Groq-hosted LLM</strong> (latency shown per answer)
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 bg-emerald-400 mt-1.5 flex-shrink-0" />
                  <span>
                    Context: <strong className="text-surface">In-Prompt Portfolio Context</strong> (all {projects.length} projects, CV and public repos)
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 bg-emerald-400 mt-1.5 flex-shrink-0" />
                  <span>
                    Runtime: <strong className="text-surface">Next.js Edge Streaming</strong>
                  </span>
                </li>
              </ul>
            </div>

            <div className="mt-6 pt-6 border-t border-surface/20">
              <h3 className="text-[11px] font-semibold uppercase tracking-widest mb-3 text-surface/80">
                Registered Tools
              </h3>
              <p className="text-[12px] leading-[1.5] text-surface/60 mb-3">
                {t("When the agent needs a fact it doesn\u2019t already hold, it fetches it through one of these calls, and the trace under the chat shows each call as it runs. It\u2019s the same pattern as the MCP code-review pipeline, only small enough to watch.")}
              </p>
              <div className="flex flex-col gap-1.5">
                {Object.keys(TOOL_LABELS).map((t) => (
                  <div
                    key={t}
                    className="flex items-center gap-2 border border-surface/15 bg-surface/5 px-2.5 py-1.5 text-[11px] font-mono uppercase tracking-wider text-surface/70"
                  >
                    <Wrench className="h-3 w-3 text-surface/80 shrink-0" />
                    <span>{t}()</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-6 border-t border-surface/20">
              <div className="p-3 border border-surface/15 bg-surface/5 text-[11px] text-surface/60 font-mono leading-relaxed">
                <span className="text-surface font-bold">📍 Dubai, UAE:</span> Forward Deployed Engineer at Buckle Consult, UAE resident. Open to AI Engineer / FDE roles.
              </div>
            </div>
          </div>
        </div>

        {/* Chat Window */}
        <div className="lg:col-span-8 order-1 lg:order-2 flex flex-col bg-foreground min-h-[550px] border-b border-surface/20 lg:border-b-0">
          <p role="note" className="border-b border-surface/20 px-6 py-3 text-[11px] leading-[1.5] text-surface/80">
            {t("Messages are processed by an AI service. Questions are saved without your name, email or IP so Taaqib can see what people ask. Your full conversation is emailed to him only if you enter your email and select Send conversation.")}
          </p>
          {/* Message list */}
          <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6" style={{ minHeight: 450, maxHeight: 650 }}>
            {messages.length === 0 && !apiError && (
              <div className="h-full flex flex-col items-start justify-center gap-6 py-8">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-2 h-2 bg-emerald-400" />
                    <span className="text-[11px] font-mono uppercase tracking-widest text-surface/60">
                      SESSION READY · MODE: [{activeModeConfig.label}]
                    </span>
                  </div>
                  <h4 className="text-[18px] md:text-[22px] font-bold uppercase tracking-tight text-surface">
                    Ask me anything about my systems, decisions, or career.
                  </h4>
                  <p className="text-[13px] text-surface/60 mt-1 max-w-xl">
                    Select a starter prompt below or enter any technical question. Switch modes above to adjust answer depth.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {activeModeConfig.promptSuggestions.map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => handleSuggestedPrompt(prompt)}
                      disabled={isLoading}
                      className="px-3.5 py-2 border border-surface/25 text-[12px] font-mono uppercase tracking-wider bg-surface/5 text-surface/90 transition-all hover:bg-surface hover:text-foreground disabled:opacity-50 text-left"
                    >
                      → {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {apiError && (
              <div role="alert" className="border border-red-500/40 bg-red-950/30 p-4 text-[13px] font-mono tracking-wider text-red-400">
                <p>{t(apiError)}</p>
                <p className="mt-3 text-surface/80">{t("Reach me directly:")}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {[
                    { label: "WhatsApp", href: `${contact.whatsapp}?text=${encodeURIComponent("Hi Taaqib, I tried your portfolio's AI agent and would like to talk.")}` },
                    { label: "Email", href: `mailto:${contact.email}` },
                    { label: "LinkedIn", href: contact.linkedin },
                  ].map((c) => (
                    <a key={c.label} href={c.href} target={c.label === "Email" ? undefined : "_blank"} rel="noopener noreferrer" className="inline-flex min-h-10 items-center border border-surface/30 px-3 text-[11px] font-bold uppercase tracking-widest text-surface hover:bg-surface hover:text-foreground transition-colors">
                      {t(c.label)}
                    </a>
                  ))}
                </div>
              </div>
            )}

            <AnimatePresence initial={false}>
              {messages.map((msg) => {
                if (msg.role !== "user" && msg.role !== "assistant") return null;

                const msgAny = msg as { parts?: AnyPart[]; content?: string; id: string; role: string };
                const textContent = getTextFromParts(msgAny.parts, msgAny.content);
                const toolsUsed = msg.role === "assistant"
                  ? getToolTelemetry(msg.parts, isLoading && msg.id === messages.at(-1)?.id)
                  : [];
                if (!textContent && toolsUsed.length === 0 && msg.role === "assistant") return null;
                const isAssistant = msg.role === "assistant";

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[88%] border px-5 py-4 text-[14px] leading-[1.65] relative group ${
                        msg.role === "user"
                          ? "bg-surface text-foreground border-surface font-mono"
                          : "bg-surface/5 text-surface border-surface/20"
                      }`}
                    >
                      {isAssistant && (
                        <div className="flex items-center justify-between gap-4 mb-2 pb-2 border-b border-surface/10">
                          <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 font-semibold flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 bg-emerald-400" />
                            TAAQIB PROXY
                          </span>
                          <button
                            onClick={() => handleCopy(msg.id, textContent)}
                            className="text-surface/40 hover:text-surface transition-colors p-1"
                            title="Copy response to clipboard"
                            aria-label="Copy response"
                          >
                            {copiedId === msg.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      )}

                      {isAssistant ? (
                        <>
                          <div className="prose prose-sm max-w-none dark:prose-invert relative inline-block w-full prose-headings:font-bold prose-headings:tracking-tight prose-headings:uppercase prose-p:my-2 prose-li:my-0.5">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{textContent}</ReactMarkdown>
                            {msg.id === messages[messages.length - 1]?.id && isLoading && (
                              <span className="inline-block w-2.5 h-3.5 bg-emerald-400 ml-1.5 animate-pulse align-middle" />
                            )}
                          </div>
                          {toolsUsed.length > 0 && (
                            <ul aria-label="Tool activity" className="mt-3 pt-3 border-t border-surface/15 space-y-2 font-mono text-[11px]">
                              {toolsUsed.map((tool) => (
                                <li key={tool.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${tool.state === "failed" ? "text-red-400" : "text-surface/80"}`}>
                                  <span>▸ {tool.name}()</span>
                                  <span className="uppercase tracking-wider">
                                    {tool.state === "complete" ? "✓ " : tool.state === "failed" ? "× " : "· "}{tool.state}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </>
                      ) : (
                        <span>{textContent}</span>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {/* Live Streaming Indicator */}
            {isLoading && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center gap-3 text-[11px] font-mono font-bold uppercase tracking-widest text-emerald-400/90 bg-surface/5 border border-surface/15 px-3 py-2 w-fit"
              >
                <span className="w-2 h-2 bg-emerald-400 animate-ping" />
                <span>[ ANSWERING… {elapsedMs ? `${(elapsedMs / 1000).toFixed(1)}s` : ""} ]</span>
              </motion.div>
            )}

            {/* Dynamic Contextual Follow-up Chips */}
            {!isLoading && followUpSuggestions.length > 0 && messages.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="pt-2"
              >
                <span className="text-[10px] font-mono uppercase tracking-widest text-surface/80 block mb-2">
                  Follow-up questions:
                </span>
                <div className="flex flex-wrap gap-2">
                  {followUpSuggestions.map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => handleSuggestedPrompt(prompt)}
                      className="px-3 py-1.5 border border-surface/20 bg-surface/5 text-[11px] font-mono uppercase tracking-wider text-surface/80 hover:bg-surface hover:text-foreground transition-all text-left"
                    >
                      + {prompt}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {requestTiming.current.start > 0 && (
            <AgentTrace
              timing={requestTiming.current}
              tools={messages.at(-1)?.role === "assistant" && messages.at(-1)?.id !== requestTiming.current.previousId
                ? getToolTelemetry(messages.at(-1)!.parts, isLoading)
                : []}
              isLoading={isLoading}
            />
          )}

          {/* Follow-up: the recruiter leaves an email and Taaqib gets the whole conversation. */}
          {hasAnswer && !isLoading && (
            <form onSubmit={requestFollowUp} className="border-t border-surface/20 bg-surface/5 px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
              {followUp === "sent" ? (
                <p role="status" className="text-[13px] font-mono text-surface">{t("Sent. Taaqib will get this conversation and reply to you.")}</p>
              ) : (
                <>
                  <label htmlFor="follow-up-email" className="text-[12px] font-bold uppercase tracking-widest text-surface/80 sm:shrink-0">{t("Want Taaqib to follow up?")}</label>
                  <input
                    id="follow-up-email"
                    type="email"
                    required
                    value={followUpEmail}
                    onChange={(e) => setFollowUpEmail(e.target.value)}
                    placeholder={t("your@company.com")}
                    className="flex-1 min-w-0 min-h-11 border border-surface/20 bg-transparent px-3 text-[14px] text-surface placeholder-surface/40 focus:outline-none focus:border-surface"
                  />
                  <button type="submit" disabled={followUp === "sending"} className="min-h-11 px-4 bg-surface text-foreground text-[12px] font-bold uppercase tracking-widest hover:bg-surface/90 disabled:opacity-50">
                    {t("Send conversation")}
                  </button>
                  {followUp === "error" && <p role="alert" className="text-[12px] text-red-400">{t("Could not send. Email me at")} {contact.email}</p>}
                </>
              )}
            </form>
          )}

          {/* Input area */}
          <form onSubmit={handleFormSubmit} className="border-t border-surface/20 bg-foreground p-6 flex items-end gap-4">
            <div className="flex-1 border border-surface/20 relative focus-within:border-surface transition-colors">
              <div className="absolute left-4 top-3 flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-surface/80">
                  {t("Command Prompt")}
                </span>
                <span className="text-[9px] font-mono px-1.5 py-0.5 border border-surface/40 text-surface/80">
                  {activeMode.toUpperCase()}
                </span>
              </div>
              <textarea
                ref={textareaRef}
                rows={1}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={t("Ask about the order agent, the comment router, LTTS, or role fit...")}
                disabled={isLoading}
                aria-label="Chat input"
                className="w-full resize-none bg-transparent pt-8 pb-3 px-4 text-[15px] text-surface placeholder-surface/40 focus:outline-none focus:bg-surface/5 transition-colors disabled:opacity-50 font-mono"
                style={{ minHeight: 80, maxHeight: 160 }}
              />
            </div>
            {isLoading ? (
              <button
                type="button"
                onClick={stop}
                className="shrink-0 flex items-center justify-center h-[80px] w-[80px] border border-surface/20 bg-foreground text-surface hover:bg-surface/10 transition-colors"
                aria-label="Stop generation"
              >
                <span className="h-3.5 w-3.5 bg-surface" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!inputValue.trim() || isLoading}
                className="shrink-0 flex items-center justify-center h-[80px] w-[80px] border border-surface/20 bg-surface text-foreground hover:bg-surface/90 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                aria-label="Send message"
              >
                <Send className="h-5 w-5" />
              </button>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}
