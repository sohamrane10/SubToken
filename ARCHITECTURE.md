# Architecture

## System diagram

The following describes the current shared working tree. Some UI implementation files are uncommitted, so this is not a release or deployment claim. Solid arrows show implemented paths; dashed nodes/edges are schema-only or planned.

```mermaid
flowchart LR
    U[User describes workload or enters fields]
    UI[WorkloadOptimizer UI<br/>current working tree]
    API[POST /api/intake]
    REQ[IntakeRequestSchema<br/>Zod validation]
    GUARD[IP rate limit and daily spend reservation]
    DBGUARD[(Supabase rate_limits and usage_guards<br/>when configured)]
    GEM[Gemini structured JSON extraction<br/>8-second timeout]
    PARSE[Parse and normalize model output]
    REVIEW[Review inferred fields or edit manually]
    FORM[WorkloadPortfolioSchema validation]
    ENGINE[Deterministic cost engine<br/>client-side calculation]
    REPORT[PortfolioCostReport]
    DASH[ResultsDashboard and LeverChart]
    LOCAL[(Browser localStorage draft)]
    DBREPORT[(reports/leads schema<br/>no save route)]
    MAIL[Resend dependency<br/>no email flow]

    U --> UI
    UI -->|Plain-English description| API
    API --> REQ
    REQ --> GUARD
    GUARD -. configured persistence .-> DBGUARD
    GUARD --> GEM
    GEM --> PARSE
    PARSE --> REVIEW
    UI -->|Manual structured fields| REVIEW
    REVIEW --> FORM
    FORM --> ENGINE
    ENGINE --> REPORT
    REPORT --> DASH
    UI <--> LOCAL
    REPORT -. planned persistence .-> DBREPORT
    DASH -. planned email .-> MAIL
```

## Plain-English input to final report

The current page renders `WorkloadOptimizer`. A user can submit a plain-English description to `POST /api/intake` or enter structured workload lines manually. The intake route validates the request, checks a per-IP rate limit and reserves estimated daily model spend, then calls Gemini for JSON matching a defined response schema. The parser validates and normalizes model/provider IDs, numbers, and inferred fields. The UI marks inferred values for review and also allows manual editing; the Calculate action validates the workload with Zod before calling the deterministic portfolio calculator. The result is rendered locally with `ResultsDashboard` and `LeverChart`. Draft form state is saved in browser `localStorage`.

The code presents a review prompt for inferred values, but does not require the user to change each inferred field before calculating. Report data is not saved to Supabase: the migration defines reports/leads tables, but there is no persistence handler, public share route, or working email flow. The dashboard's save/report target is only a placeholder. Resend is a dependency, not an integrated service.

## Stack and rationale

The repository includes Next.js 15 App Router, React 19, TypeScript, Tailwind CSS 3.4, shadcn-style primitives, Recharts, Supabase JS, Google GenAI, Resend, Zod, and Vitest. The original decision history is not documented; this is a fit rationale, not a claim about the user's personal reasoning.

| Component | Role and fit |
| --- | --- |
| Next.js, React, TypeScript | Application shell and typed UI/server boundaries for the workload form, intake route, and results dashboard. |
| Tailwind CSS and UI primitives | Consistent styling and reusable input, selection, and display components. |
| Zod and workload types | Validate intake JSON and structured workload inputs before cost calculation. |
| Cost engine and model catalog | Keep price arithmetic deterministic and separate from LLM extraction. |
| Supabase | Stores rate-limit/spend-guard state when configured; report/lead schema exists, but report persistence is not wired. |
| Google GenAI SDK | Extract structured workload fields from plain English; current code uses schema-constrained JSON and a bounded request timeout/output size. |
| Resend | Intended email delivery; no email implementation exists today. |
| Recharts | Renders the current per-lever savings chart. |
| Vitest and GitHub Actions | Unit-level verification and CI for lint, typecheck, tests, and build. |

## Bounded LLM cost and latency

The cost engine makes no model calls. The Gemini intake path is configured for at most 1,500 input characters, 1,200 output tokens, and an 8-second abort timeout. The API route limits requests to 10 per IP per hour, reserves $0.015 worst-case cost per call against a configured $4.80 daily cap, and falls back to manual entry when the API key is absent or extraction fails. The reservation amount/cap imply at most 320 nominal reservations in a day if every call uses the full reservation, but they are estimates rather than metered provider charges. Free-tier Gemini quotas remain unverified.

These are not yet production-grade global guarantees. The current Supabase rate-limit and spend-guard code uses read/modify/upsert operations rather than atomic database reservations; if Supabase is unavailable or unconfigured, it falls back to per-process in-memory state. Concurrent requests or multiple instances can therefore exceed a shared limit. Before describing the cap as hard across a deployment, move both guards to atomic shared operations and test race behavior.

Cost estimates themselves are deterministic but include modeled assumptions: configured routing splits, TTL-based cache-hit amortization, catalog cache/batch rates, and a 20% Meterline committed-capacity assumption. A repeated-prefix share is not proof of a provider cache hit. See [PRICING_SOURCES.md](PRICING_SOURCES.md) for rate mismatches and unverified assumptions.

## Proposed changes for 10,000 reports/day

10,000 reports per day averages about 0.12 reports per second across a full day; that does not describe burst traffic. The current calculator runs in the browser, and the intake API only performs extraction; report persistence and sharing are not built. Proposed work—not implemented—would include:

- Move report persistence, sharing, and email delivery to idempotent asynchronous jobs with bounded retries and user-visible pending status.
- Keep cost calculations local and deterministic; cache/version the model-price catalog and avoid an LLM call when structured input is sufficient.
- Replace per-process fallback guards and non-atomic database updates with distributed rate limiting and atomic daily spend reservations.
- Add database connection pooling, indexes/query review, retention rules, and explicit least-privilege policies before exposing saved reports or lead data.
- Instrument intake latency, provider calls, reserved/actual spend, queue depth, database errors, and per-report failure rates; then load-test the selected hosting and database tiers against a peak-traffic target.

These are scale-readiness recommendations, not evidence that the present working tree can serve 10,000 reports/day.
