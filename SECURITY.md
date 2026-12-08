# Security Audit & Hardening — taaqib-portfolio

Last reviewed: Dec 2026 (Next 15.5.29, React 19.3)

## Applied

| Layer | Control | Where |
|---|---|---|
| Headers | `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` | `next.config.mjs` (all routes) |
| Headers | `X-Frame-Options: DENY` + CSP `frame-ancestors 'none'` | `next.config.mjs` + `src/middleware.ts` |
| Headers | `X-Content-Type-Options: nosniff` | `next.config.mjs` |
| Headers | `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera/mic/geo/interest-cohort denied) | `next.config.mjs` |
| CSP | Strict nonce-based CSP generated per request in middleware: `script-src 'self' 'nonce-…' 'strict-dynamic'`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`. `'unsafe-eval'`/`'unsafe-inline'` only added in dev (HMR). `style-src 'unsafe-inline'` required by framer-motion/Next inline styles. | `src/middleware.ts` |
| Cookies | All `document.cookie` writes (Google Translate `googtrans`) carry `Secure; SameSite=Lax` | `src/components/LanguageToggle.tsx` |
| Rate limiting | All LLM/email endpoints: a per-visitor hourly limit (IPv6 keyed by /64), then a per-visitor and a site-wide daily budget, all returning 429 before Groq/Resend is called. Chat: 30/h for every request, then 20/day per visitor and 200/day in total for model answers only (rule and cached answers cost nothing); playground 20/h, 30/day per visitor, 100/day; contact 5/h, 10/day, 40/day; transcript 6/h, 10/day, 40/day. Counters are shared across instances via Upstash Redis when `UPSTASH_REDIS_REST_URL`/`_TOKEN` (or Vercel KV `KV_REST_API_URL`/`_TOKEN`) are set | `src/lib/rate-limit.ts` + API routes |
| Input validation | Zod schema on contact; server-side caps on tokens/prompt/history sizes across all AI routes | API routes |
| Request size | Every API write over 256 kB is refused in middleware (413); the chat route also caps its body at 64 kB and validates before rate limiting, so junk can't spend anyone's budget | `src/middleware.ts`, chat route |
| API guard coverage | The middleware always runs on `/api/*`, so a forged `purpose: prefetch` header can't skip the cross-site and JSON-only checks | `src/middleware.ts` |
| Agent router and cache | A deterministic router (`src/lib/router.ts`) answers in code what the model must never get wrong: client-name questions get a fixed "confidential" reply and offer/salary/start-date questions a fixed refusal, whatever any model would say. The model gets no tools. Cacheable answers (`src/lib/answer-cache.ts`) are generated from the question alone, so a forged earlier turn can't reach another visitor; cache keys use SHA-256 of the full prompt; matching uses token_sort_ratio with the same project, never token_set_ratio (which scores "question + injected text" 100 against the question); only clean, complete answers from vetted models are kept | `src/lib/router.ts`, `src/lib/answer-cache.ts`, chat route |
| Agent | Mode and locale whitelisted; client-sent system/tool turns dropped; the prompt treats visitor text and echoed assistant turns as untrusted and never reveals itself; reasoning is not streamed; answers render no raw HTML and no images; aborting the request aborts the model call | chat route, `Agent.tsx` |
| Model errors | Logged as status and message only (the SDK's default log included the whole prompt and the visitor's text); visitor-facing errors never name environment variables | `src/lib/llm.ts` |
| Provider fallback | Groq, then Groq's second model, then three free OpenRouter models that passed the attack suite, then OpenRouter's free router; at most 4 calls per step, no SDK retries on top | `src/lib/llm.ts` |
| CSP | zod runs jitless, so its `Function("")` probe no longer trips the CSP in visitors' consoles | `src/lib/zod-jitless.ts` |

## Verified — no action needed

- **Open redirects:** No `redirect()` calls, no `redirects()` in `next.config.mjs`, no URL-parameter-driven navigation, no `location.assign/replace/href=` writes. All `router.push`/`scrollTo` targets are hardcoded literals; external links (`github.com`, `wa.me`, `linkedin.com`, netlify demo) are user-initiated `<a href>`/`window.open` with fixed URLs — not redirect endpoints.
- **Cookies:** no auth/session cookies exist (no auth in this app); the only cookie is `googtrans` (fixed above). Google Translate also sets its own cookie server-side on its own domain — outside our control.
- **Dependencies:** `npm audit` → 5 moderate, all in ESLint's dev tooling (the fix is a breaking ESLint major; none of it ships). Next, zod and sharp patched in Dec 2026.

## Intentionally skipped

- **Private CV storage (Supabase signed URLs):** the portfolio has no Supabase dependency, and the CV is intentionally public — recruiters are the audience. Moving it to a private bucket + signed-URL flow adds infrastructure and failure modes with zero security benefit. The CV remains a static file at `public/taaqib-masood-cv.pdf`.

## Known limits

- Pages are `force-dynamic` by design (set in `src/app/layout.tsx`): the nonce-CSP requires per-request rendering so Next can stamp inline hydration scripts with the request nonce. **Do not remove it** — prerendered/cached HTML has no nonces, every inline script gets blocked, and the site never hydrates (framer-motion `initial={{opacity:0}}` elements stay invisible; observed in prod Sep 2026).
- Without the Upstash env vars (or if Redis is unreachable), rate-limit counters fall back to per-instance memory, so limits and daily budgets apply per instance only. Set the Upstash env vars in production. Outside Vercel, requests share a bucket because forwarded headers are untrusted. Self-hosted deployments need trusted ingress before enabling per-client quotas.
- CSP allows `style-src 'unsafe-inline'` (framer-motion + Next inject inline styles) and `data:/blob:` in `img-src` (Next image internals). No `unsafe-inline` in `script-src` in production.
- CSP violations in a real browser are now checked on every visitor journey by `tests/uat.spec.ts`, and the attacks above by `tests/security.spec.ts` and `tests/agent-attacks.spec.ts` (all in `npm run qa`).
