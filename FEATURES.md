# SubToken — Feature Reference

Feature status is based on the committed code in this checkout as of 2026-12-17. The project owner reports that the application is deployed, but no canonical URL, deployed commit, or production service evidence is present in the repository/GitHub deployment records; availability in that environment is not independently verified.

## Core workload flow

### Input, import, and draft state

- Structured workload form supports up to 10 lines, six task types, three quality preferences, model selection, request/token volume, repeated-prefix share, batch-eligible share, routing split, and optional Meterline discount.
- Plain-English extraction uses `POST /api/intake`, Gemini structured output, Zod parsing/normalization, manual fallback, and inferred-field badges.
- OpenAI/Anthropic usage CSV parsing happens in the browser. The app includes sample CSV and three starter presets.
- Form draft and plain-English text persist in browser `localStorage`.
- UI offers a prompt token estimator based on a simple character/word heuristic; it is not a tokenizer and can be inaccurate.
- CSV uploads are limited to 512 KB and checked for `.csv` extension, allowed MIME types, and likely plain-text content. Plain-text fields are sanitized and integer inputs are clamped to their allowed ranges.
- Mobile navigation includes edge-swipe back behavior, contextual back/restart controls, and a viewport-contained pricing drawer rendered in a portal.

**Review caveat:** the interface asks users to review inferred values, but calculation is not blocked until each field has been explicitly acknowledged. Do not describe the review as mandatory.

### Cost analysis and charts

- Deterministic TypeScript engine calculates monthly costs, downgrade/routing/cache/batch/Meterline levers, cost scenarios, and top alternatives.
- Results show KPI cards, per-workload costs and recommendations, a savings-by-lever chart, workload comparison chart, and cost-vs-`intelligenceScore` Pareto chart.
- Cost scenarios and quality warning notes are implemented. The Pareto chart's quality axis is not fully validated: only three values have a reviewed public leaderboard source and two differ from the registry.
- A Markdown executive summary can be copied/exported. The results view offers browser print/PDF.
- The rate card drawer displays all 21 catalog entries with `Verified` vs `Est.` badges and a manual `Refresh Rates` trigger. `/api/pricing` reuses a Supabase pricing snapshot for up to six hours and fetches OpenRouter on a stale/missing cache; it is request-triggered, not a scheduled job. The code marks exact nonzero OpenRouter matches `verified`, which is feed provenance and not an independent check against the provider's own price sheet. The static catalog leaves `qwen/qwen3.8-27b` and the three Together entries marked `Est.`.

### Live prompt spot-check

- `POST /api/spot-check` sends a user-entered prompt to Gemini and returns two outputs, latencies, token counts, and deterministic Jaccard keyword overlap.
- Relabeled explicitly in the UI as **Live Tier Spot-Check (Gemini Preview)**: both comparison sides use Gemini model calls (`Gemini 4 Hydrogen` vs `Gemini 3.5 Flash-Lite`) as a workload proxy rather than calling third-party provider APIs. This is a directional proxy, not an evaluation proving native cross-provider model equivalence.
- UI and server limits include a 600-character prompt maximum, up to 220 output tokens, 3 requests/IP/hour, a 10-second timeout, and a $0.02 estimated reservation per run. These are subject to the shared-guard limitations in `ARCHITECTURE.md`.

## Saving, sharing, and embed

- After calculation, a user can submit email and optional company/role/spend-band details to `POST /api/reports`.
- The server validates workload data and recomputes cost totals, then stores a report and a separate lead record when Supabase is configured. Without Supabase, report storage is process-local memory and is not durable.
- Resend sends a summary email when configured. Missing email configuration yields an outcome note rather than a durable delivery guarantee.
- `/r/[slug]` renders a saved report and `/r/[slug]/opengraph-image` generates a 1200×630 PNG when the report can be retrieved.
- The report query returns workload lines and report data, not lead columns. Email/company fields are kept separate; however, public workload line labels and user-entered fields are not automatically scrubbed for PII. Users should not put sensitive data in a public report. PII stripping is not comprehensive.
- `/embed` and `public/embed.js` provide an embeddable widget/snippet.
- `GET /api/health` reports catalog counts, configured service flags, Supabase readiness, and daily AI budget status.

## Runtime protections and important limits

- Intake: 1,500-character limit, 1,200-token output ceiling, 8-second timeout, 10 requests/IP/hour, $0.015 estimated spend reservation per call, and a configured $4.80/day cap.
- Spot-check: limits described above; reconciles its reservation against returned usage metadata using configured Gemini rates.
- Live rate refresh: `GET /api/pricing` lazily reuses or refreshes the cache; `POST` force-refresh is limited to 5 requests/IP/hour. Data uses a 6-hour freshness window and falls back to cached or bundled catalog values if refresh is unavailable.
- Lead saving: 5 requests/IP/hour; recent duplicate submissions are deduplicated by a 60-second in-memory cache.
- Rate limits and daily spend reservations execute through Postgres RPCs (`supabase/migrations/20261216000002_atomic_guards.sql`) and fail closed on configured RPC errors or on Vercel without Supabase; only local non-Vercel operation without Supabase falls back to process memory. The repository records migrations `20261216000002_atomic_guards.sql` and `20261216000003_live_pricing.sql` as applied to a configured development Supabase database; this audit did not verify a production database. Fallback report stores remain process-local when Supabase is unconfigured.
- The code uses a server-side Supabase service-role client. Deployments must apply migrations and configure secrets safely.

## Not included or not yet verified

- No verified customer conversations, quotes, or testimonials are included. See `CUSTOMER_CONVERSATIONS.md`.
- The owner reports deployment, but no canonical URL or deployed commit is supplied or independently verified. Public screenshots and demo video are not documented.
- No production load, uptime, security, accessibility, retention, or privacy audit is documented.
- Provider quality scores (`intelligenceScore`), routing shares, cache-hit assumptions, Batch terms, and Meterline discount claims have unresolved caveats documented in `PRICING_SOURCES.md`, `MODEL_TIERS.md`, and `UNIT_ECONOMICS.md`. Unverified rate rows are explicitly labeled `Est.` in both the Rate Card drawer and Top-3 Options table.
