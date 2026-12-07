"use client";

import "@/lib/zod-jitless";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { motion, AnimatePresence } from "framer-motion";
import { Children, useRef, useEffect, useState, useCallback, useMemo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Send, Copy, Check } from "lucide-react";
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
  description: string;
  promptSuggestions: string[];
}

const INTERVIEW_MODES: ModeOption[] = [
  {
    id: "general",
    label: "Overview",
    description: "Full technical overview, projects, and bio as Taaqib's engineering proxy.",
    promptSuggestions: [
      "How did you take the WhatsApp order agent from ~67% to ~96%?",
      "Why did the comment agent mis-route, and how did you fix it?",
      "What did you build at LTTS?",
    ],
  },
  {
    id: "architecture",
    label: "System design",
    description: "Architecture trade-offs: routing, tool design, latency budgets and data models.",
    promptSuggestions: [
      "Why did you move catalogue lookup out of the LLM in the order agent?",
      "How would you design a classify-first router for a multi-agent system?",
      "How did you close the sandbox escape in your MCP gateway?",
    ],
  },
  {
    id: "star",
    label: "STAR",
    description: "Situation, Task, Action, and Measurable Result with real production metrics.",
    promptSuggestions: [
      "Tell me about an agent that was too slow for production",
      "Tell me about a bug that was in the orchestration, not the prompt",
      "How did you handle false-positive alerts in the proctoring platform?",
    ],
  },
  {
    id: "recruiter",
    label: "Recruiter",
    description: "Short answers on role fit, stack, location and work status.",
    promptSuggestions: [
      "What have you delivered at Buckle Consult so far?",
      "What does your Forward Deployed Engineer role involve?",
      "What roles are you targeting next?",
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

// Models put <br> inside table cells, where markdown has no other line break. Raw HTML stays disabled, so
// only that tag is turned into real line breaks.
function withBreaks(children: React.ReactNode): React.ReactNode {
  return Children.map(children, (child) =>
    typeof child === "string" && /<br\s*\/?>/i.test(child)
      ? child.split(/<br\s*\/?>/i).flatMap((part, i) => (i ? [<br key={i} />, part] : [part]))
      : child,
  );
}

// Answers are styled by .agent-md (globals.css). Wide tables scroll inside the bubble instead of overflowing it.
const MARKDOWN: Components = {
  // Wide tables and code scroll sideways; tabIndex lets keyboard users scroll them too.
  table: ({ node, ...props }) => (void node, <div className="overflow-x-auto" tabIndex={0}><table {...props} /></div>),
  pre: ({ node, ...props }) => (void node, <pre tabIndex={0} {...props} />),
  td: ({ node, children, ...props }) => (void node, <td {...props}>{withBreaks(children)}</td>),
  th: ({ node, children, ...props }) => (void node, <th {...props}>{withBreaks(children)}</th>),
  p: ({ node, children, ...props }) => (void node, <p {...props}>{withBreaks(children)}</p>),
  li: ({ node, children, ...props }) => (void node, <li {...props}>{withBreaks(children)}</li>),
  a: ({ node, ...props }) => (void node, <a {...props} target="_blank" rel="noopener noreferrer" />),
  // No images from an answer: a model talked into it could point one anywhere. Its alt text stays.
  img: ({ alt }) => (alt ? <span>[{alt}]</span> : null),
};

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
  const [, setElapsedMs] = useState<number | null>(null); // ticks every 100 ms during a request, so the live trace redraws

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat/stream",
        headers: () => ({
          "x-interview-mode": activeMode,
          "x-locale": locale,
        }),
        // The server reads only the last 8 messages and refuses more than 30, so a long chat sends its
        // recent turns only (sending all of them broke every chat at the 16th question).
        prepareSendMessagesRequest: ({ id, messages, body }) => ({ body: { ...body, id, messages: messages.slice(-8) } }),
      }),
    [activeMode, locale]
  );

  const { messages, sendMessage, status, stop } = useChat<UIMessage<{ outputTokens?: number; model?: string; provider?: string }>>({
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

  // The latest request's tool calls drive both the trace and the tool chips.
  const latest = messages.at(-1);
  const latestTools = latest?.role === "assistant" && latest.id !== requestTiming.current.previousId
    ? getToolTelemetry(latest.parts, isLoading)
    : [];
  const lastModel = lastAssistantMessage?.metadata?.model?.split("/").pop();
  const lastProvider = lastAssistantMessage?.metadata?.provider ?? "Groq";
  const waitingForText = isLoading && latest?.role === "user";

  return (
    <section id="agent" className="max-w-[1440px] mx-auto border-b border-surface/20 bg-foreground text-surface">
      {/* Header */}
      <div className="relative grid grid-cols-1 lg:grid-cols-12 border-b border-surface/20 overflow-hidden z-0">
        <ParallaxNumber number="05" />
        <div className="lg:col-span-4 p-6 md:p-8 relative flex flex-col justify-center">
          <div className="flex items-center gap-3 mb-2">
            <span className="inline-block w-2.5 h-2.5 bg-emerald-400 animate-pulse" />
            <span className="text-[11px] font-mono uppercase tracking-widest text-emerald-700 font-bold">
              {t("AI agent online")}
            </span>
          </div>
          <h2 className="text-[24px] md:text-[48px] font-bold uppercase tracking-[-0.03em] leading-[1] relative z-10">
            <TokenText text="Agent Terminal" />
          </h2>
          <VerticalLine className="bg-surface/20" />
        </div>
        <div className="lg:col-span-8 px-6 pb-6 md:p-8 flex flex-col justify-center">
          <p className="max-w-[44ch] text-[16px] md:text-[19px] leading-[1.45] text-surface/80">
            {t("Interview my AI instead of me. It answers as me, 24/7, from my real CV and projects.")}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Chat */}
        <div className="lg:col-span-8 flex flex-col min-h-[560px] lg:border-e border-surface/20">
          {/* Answer style: plain tabs, the active one underlined; its one-line description below. */}
          <div className="px-6 md:px-8 pt-4 border-b border-surface/20">
            <div className="flex gap-x-5 sm:gap-x-6 overflow-x-auto whitespace-nowrap">
              {INTERVIEW_MODES.map((mode) => (
                <button
                  key={mode.id}
                  onClick={() => setActiveMode(mode.id)}
                  aria-pressed={activeMode === mode.id}
                  className={`shrink-0 min-h-10 border-b-2 text-[11px] sm:text-[12px] font-mono font-bold uppercase tracking-wider sm:tracking-widest transition-colors ${
                    activeMode === mode.id ? "border-surface text-surface" : "border-transparent text-surface/60 hover:text-surface"
                  }`}
                >
                  {t(mode.label)}
                </button>
              ))}
            </div>
            <p className="py-3 text-[13px] leading-[1.5] text-surface/60">{t(activeModeConfig.description)}</p>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-6 md:px-8 py-6 space-y-5" style={{ minHeight: 340, maxHeight: 620 }}>
            {messages.length === 0 && !apiError && (
              <div className="flex flex-col items-start gap-5 py-4">
                <h3 className="text-[20px] md:text-[26px] font-bold tracking-[-0.02em] text-surface">
                  {t("Ask me anything about my work.")}
                </h3>
                <div className="flex flex-col items-start gap-2 w-full">
                  {activeModeConfig.promptSuggestions.map((prompt) => (
                    <button
                      key={prompt}
                      dir="auto"
                      onClick={() => handleSuggestedPrompt(prompt)}
                      disabled={isLoading}
                      className="max-w-full border border-surface/20 px-4 py-2.5 text-start text-[14px] md:text-[15px] leading-[1.4] text-surface/90 transition-colors hover:bg-surface hover:text-foreground disabled:opacity-50"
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
                const model = msg.metadata?.model?.split("/").pop();

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className={`flex ${isAssistant ? "justify-start" : "justify-end"}`}
                  >
                    <div
                      dir="auto"
                      className={`relative group min-w-0 max-w-[88%] border px-5 py-4 text-[14px] leading-[1.65] ${
                        isAssistant ? "bg-surface/5 text-surface border-surface/20" : "bg-surface text-foreground border-surface font-mono"
                      }`}
                    >
                      {isAssistant ? (
                        <>
                          {textContent && (
                            <button
                              onClick={() => handleCopy(msg.id, textContent)}
                              className="absolute top-2 end-2 p-1.5 text-surface/60 opacity-0 transition-opacity hover:text-surface focus:opacity-100 group-hover:opacity-100"
                              title={t("Copy answer")}
                              aria-label="Copy response"
                            >
                              {copiedId === msg.id ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                            </button>
                          )}
                          <div className="agent-md min-w-0 pe-5">
                            <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN}>{textContent}</ReactMarkdown>
                            {msg.id === messages[messages.length - 1]?.id && isLoading && (
                              <span className="inline-block w-2.5 h-3.5 bg-emerald-400 ml-1.5 animate-pulse align-middle" />
                            )}
                          </div>
                          {/* One mono line of provenance: the tools this answer called and the model that wrote it. */}
                          {(toolsUsed.length > 0 || model) && (
                            <div className="mt-3 pt-2.5 border-t border-surface/15 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-surface/60">
                              {toolsUsed.length > 0 && (
                                <ul aria-label="Tool activity" dir="ltr" className="flex flex-wrap gap-x-4 gap-y-1">
                                  {toolsUsed.map((tool) => (
                                    <li key={tool.id} className={`flex items-center gap-2 ${tool.state === "failed" ? "text-red-400" : "text-surface/80"}`}>
                                      <span>▸ {tool.name}()</span>
                                      <span className="uppercase tracking-wider">
                                        {tool.state === "complete" ? "✓ " : tool.state === "failed" ? "× " : "· "}{tool.state}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                              {model && <span dir="ltr" className="uppercase tracking-wider">{model}</span>}
                            </div>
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

            {/* Before the first words arrive, a cursor where the answer will be; the trace shows the rest. */}
            {waitingForText && (
              <div className="flex justify-start" aria-hidden="true">
                <span className="border border-surface/20 bg-surface/5 px-5 py-4">
                  <span className="inline-block w-2.5 h-3.5 bg-emerald-400 animate-pulse align-middle" />
                </span>
              </div>
            )}

            {!isLoading && followUpSuggestions.length > 0 && messages.length > 0 && (
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="pt-1">
                <span className="mb-2 block text-[10px] font-mono uppercase tracking-widest text-surface/60">{t("Ask next")}</span>
                <div className="flex flex-wrap gap-2">
                  {followUpSuggestions.slice(0, 3).map((prompt) => (
                    <button
                      key={prompt}
                      dir="auto"
                      onClick={() => handleSuggestedPrompt(prompt)}
                      className="border border-surface/20 px-3 py-1.5 text-start text-[13px] leading-[1.4] text-surface/80 transition-colors hover:bg-surface hover:text-foreground"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Follow-up: the recruiter leaves an email and Taaqib gets the whole conversation. */}
          {hasAnswer && !isLoading && (
            <form onSubmit={requestFollowUp} className="border-t border-surface/20 px-6 md:px-8 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
              {followUp === "sent" ? (
                <p role="status" className="text-[13px] font-mono text-surface">{t("Sent. Taaqib will get this conversation and reply to you.")}</p>
              ) : (
                <>
                  <label htmlFor="follow-up-email" className="text-[11px] font-bold uppercase tracking-widest text-surface/70 sm:shrink-0">{t("Want Taaqib to follow up?")}</label>
                  <input
                    id="follow-up-email"
                    type="email"
                    required
                    value={followUpEmail}
                    onChange={(e) => setFollowUpEmail(e.target.value)}
                    placeholder={t("your@company.com")}
                    className="flex-1 min-w-0 min-h-10 border border-surface/20 bg-transparent px-3 text-[14px] text-surface placeholder-surface/40 focus:outline-none focus:border-surface"
                  />
                  <button type="submit" disabled={followUp === "sending"} className="min-h-10 px-4 bg-surface text-foreground text-[11px] font-bold uppercase tracking-widest hover:bg-surface/90 disabled:opacity-50">
                    {t("Send conversation")}
                  </button>
                  {followUp === "error" && <p role="alert" className="text-[12px] text-red-400">{t("Could not send. Email me at")} {contact.email}</p>}
                </>
              )}
            </form>
          )}

          {/* Input */}
          <form onSubmit={handleFormSubmit} className="border-t border-surface/20 px-6 md:px-8 pt-4 pb-3">
            <div className="flex items-end gap-3">
              <textarea
                ref={textareaRef}
                rows={1}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={t("Ask about the order agent, the comment router, LTTS, or role fit...")}
                disabled={isLoading}
                aria-label="Chat input"
                maxLength={2000}
                className="flex-1 resize-none border border-surface/25 bg-transparent px-4 py-3 text-[15px] leading-[1.4] text-surface placeholder-surface/40 font-mono transition-colors focus:outline-none focus:border-surface disabled:opacity-50"
                style={{ minHeight: 48, maxHeight: 160 }}
              />
              {isLoading ? (
                <button
                  type="button"
                  onClick={stop}
                  className="shrink-0 flex h-12 w-12 items-center justify-center border border-surface/25 text-surface hover:bg-surface/10 transition-colors"
                  aria-label="Stop generation"
                >
                  <span className="h-3 w-3 bg-surface" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!inputValue.trim() || isLoading}
                  className="shrink-0 flex h-12 w-12 items-center justify-center bg-surface text-foreground hover:bg-surface/90 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4 rtl:-scale-x-100" />
                </button>
              )}
            </div>
            <p role="note" className="mt-2.5 text-[11px] leading-[1.5] text-surface/55">
              {t("Answers come from an AI service. Questions are saved without your name, email or IP so Taaqib can see what people ask; he gets the full conversation only if you send it.")}
            </p>
          </form>
        </div>

        {/* Under the hood: what the agent is doing, live, instead of a spec sheet. */}
        <aside aria-label={t("Under the hood")} className="lg:col-span-4 border-t lg:border-t-0 border-surface/20 bg-surface/[0.03] p-6 md:p-8 flex flex-col gap-7">
          <h3 className="text-[11px] font-mono font-bold uppercase tracking-widest text-surface/80">{t("Under the hood")}</h3>

          <AgentTrace timing={requestTiming.current} tools={latestTools} isLoading={isLoading} />

          <div>
            <span className="mb-2 block text-[10px] font-mono uppercase tracking-widest text-surface/60">{t("Tools")}</span>
            <ul aria-label="Agent tools" className="flex flex-wrap gap-1.5 font-mono text-[11px]">
              {Object.keys(TOOL_LABELS).map((name) => {
                const call = latestTools.findLast((tool) => tool.name === name);
                const state = call?.state;
                const tone = !call ? "border-surface/15 text-surface/60"
                  : state === "complete" ? "border-surface bg-surface text-foreground"
                  : state === "failed" ? "border-red-500 text-red-500"
                  : state === "interrupted" ? "border-surface/30 text-surface/60"
                  : "border-primary text-primary animate-pulse";
                return (
                  <li key={name} dir="ltr" className={`border px-2 py-1 transition-colors ${tone}`}>
                    {name}(){call && <span className="ms-1.5">{state === "complete" ? "✓" : state === "failed" ? "×" : "·"}</span>}
                    {call && <span className="sr-only"> {state}</span>}
                  </li>
                );
              })}
            </ul>
          </div>

          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 font-mono text-[12px] leading-[1.45]">
            <dt className="uppercase tracking-wider text-surface/60">{t("Model")}</dt>
            <dd className="text-surface">{lastModel ? `${lastModel} · ${lastProvider}` : t("gpt-oss-20b on Groq, then gpt-oss-120b, then OpenRouter's free models")}</dd>
            <dt className="uppercase tracking-wider text-surface/60">{t("Grounding")}</dt>
            <dd className="text-surface/80">{t("CV + {{count}} projects in context, details via tool calls").replace("{{count}}", String(projects.length))}</dd>
            <dt className="uppercase tracking-wider text-surface/60">{t("Guardrails")}</dt>
            <dd className="text-surface/80">{t("Per-visitor rate limit · short memory · anonymous question log")}</dd>
            <dt className="uppercase tracking-wider text-surface/60">{t("Runtime")}</dt>
            <dd className="text-surface/80">{t("Next.js edge route · Vercel AI SDK streaming")}</dd>
          </dl>
        </aside>
      </div>
    </section>
  );
}
