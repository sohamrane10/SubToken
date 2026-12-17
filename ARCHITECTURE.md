# Architecture

## System diagram

This diagram reflects the committed repository implementation as of 2026-12-17. Dashed links are optional configuration, fallback paths, or proposed work rather than a verified production guarantee.

```mermaid
flowchart LR
    U[Visitor]
    UI[Next.js workload UI]
    CSV[Browser CSV parser]
    LOCAL[(Browser localStorage)]
    INTAKE[POST /api/intake]
    GUARDS[Rate/spend guards]
    SUPABASE[(Supabase guard state)]
    GEMINI[Gemini structured extraction]
    VALID[Zod validate and normalize]
    ENGINE[Deterministic cost engine]
    DASH[Results, charts, scenarios]
    SPOT[POST /api/spot-check]
    SAVE[POST /api/reports]
    REPO[Report repository]
    DB[(Supabase reports and leads)]
    PUBLIC[/r/[slug] and OG image]
    EMAIL[Resend email]
    EMBED[/embed and public/embed.js]
    PRICING[GET/POST /api/pricing]
    OPENROUTER[OpenRouter public model feed]
    PRICECACHE[(Supabase model_pricing)]

    U --> UI
    UI --> CSV
    CSV --> UI
    UI <--> LOCAL
    UI --> INTAKE
    INTAKE --> GUARDS
    GUARDS -. when configured .-> SUPABASE
    GUARDS --> GEMINI
    GEMINI --> VALID
    VALID --> UI
    UI --> ENGINE
    ENGINE --> DASH
    DASH --> SPOT
    DASH --> SAVE
    SAVE --> ENGINE
    SAVE --> REPO
    REPO -. configured durable store .-> DB
    REPO --> PUBLIC
    SAVE -. when configured .-> EMAIL
    EMBED --> UI
    UI --> PRICING
    PRICING --> OPENROUTER
    PRICING <--> PRICECACHE
    PRICING --> UI
```

## Plain-English input to final report

The user can fill the structured workload form, import a supported OpenAI or Anthropic usage CSV in the browser, choose a starter preset, or send a plain-English description to `POST /api/intake`. CSV upload validation checks the extension, MIME type, size (512 KB maximum) and decoded text for binary content. Plain-text fields are sanitized and numeric form fields are clamped in the browser. The intake route validates the request, checks a rate limit and reserves estimated spend, and then calls Gemini for schema-shaped JSON. Zod validates and normalizes that response. The UI displays inferred-field badges and offers manual review; this is a prompt, not a blocking confirmation for each inferred field. Drafts are stored in browser `localStorage`.

When the user calculates, Zod validates the workload and the browser runs the deterministic cost engine. Results include cost scenarios, per-workload options, visualizations and Markdown export. An optional prompt spot-check compares two Gemini model configurations; it does not call the user's selected native model provider and is not an equivalence or production-quality evaluation.

On optional report save, `POST /api/reports` validates the submission and recomputes costs server-side. The repository saves the report and lead separately in Supabase when credentials are configured; otherwise it uses a process-local memory store that is not durable. The report route generates a public slug, the public page and OG image read report records without querying lead data, and Resend sends email when configured. The `/api/health` endpoint reports service configuration/readiness. The `/embed` page and `public/embed.js` expose an embeddable widget.

The pricing drawer loads `GET /api/pricing`. The route first uses a process cache or a Supabase `model_pricing` snapshot less than six hours old; if no fresh snapshot is available, it fetches OpenRouter's public model feed and attempts to persist the merged rates. The client can request a manual `POST` refresh, limited to five requests per IP per hour. This is lazy, request-triggered revalidation, not a scheduled six-hour sync. Unavailable feed/cache paths return a cached or bundled static catalog with a warning. A feed match changes the registry status to `verified`; that status does not establish independent verification against the provider's own API pricing page.

## Stack rationale

| Component | Role and fit |
| --- | --- |
| Next.js 15 App Router, React 19, TypeScript | One typed application for the page, API route handlers, public report route, and dynamic OG image. |
| Tailwind CSS 3.4 and shadcn-style primitives | Utility styling and reusable UI controls. |
| Zod | Runtime validation for intake requests/output, workload portfolios, lead submissions, and spot-check inputs. |
| Deterministic TypeScript engine | Separates cost estimates from LLM responses and recomputes report totals on the server. |
| Google GenAI SDK | Structured plain-English extraction and optional Gemini-based spot-check proxy. |
| Supabase JS/Postgres | Durable reports, leads, and shared guard tables when configured; service-role use is server-side. |
| Resend | Optional transactional email delivery for saved reports. |
| Recharts, dynamically imported | Results visualizations without putting chart code on the initial route bundle. |
| Vitest and GitHub Actions | Unit tests and a configured CI workflow for lint, typecheck, tests, and build. Latest Actions run passed for repository HEAD on 2026-12-17; this does not verify deployment. |
| Self-hosted font packages | Avoid runtime dependency on fetching Google Fonts during build. |

This is a technical fit summary, not a claim about the user's personal decision history.

## LLM cost and latency bounds

Cost calculation itself makes no model calls. Intake limits the description to 1,500 characters, requests up to 1,200 output tokens, and aborts after 8 seconds; it sets a per-IP limit of 10 requests/hour and reserves $0.015 per intake against a configured $4.80/day budget. The spot-check accepts at most 600 characters, requests up to 220 output tokens, has a 10-second timeout, limits to 3 requests/hour/IP, and reserves $0.02 per run. It reconciles the reservation with returned token usage using configured rates. These are estimates, not provider bills or measured latency guarantees.

The committed code calls Postgres RPCs for atomic rate-limit checks and daily spend reservations. The route guards fail closed if Supabase is configured but an RPC errors or returns no row; on Vercel they also fail closed when Supabase is not configured. Only local/non-Vercel execution without Supabase uses process-local in-memory guards. Migrations `20261216000002_atomic_guards.sql` and `20261216000003_live_pricing.sql` are tracked in the repository. Earlier repository documentation records them as applied to a configured development Supabase database; this audit did not connect to or verify a production database. The owner reports the application deployed, but no canonical URL or production service evidence was supplied to verify the live environment or migration state. The provider free-tier quota is not verified.

Other savings are modelled: routing shares, cache hit-rate amortization, catalog cache/batch assumptions and an optional 20% Meterline discount. Prefix share is not a guaranteed provider cache hit. The current cost engine disables routing when the quality preference is `must_stay_frontier`; task suitability and measured quality still require application-specific validation.

## Proposed changes for 10,000 reports/day

10,000 daily reports averages approximately 0.12 reports/second over 24 hours; peak bursts and the actual report path must be load-tested before making a capacity claim. The current report calculation runs in the browser and is recomputed in the save API. There is no durable work queue or event analytics. Proposed work—not implemented—includes:

- Verify that the deployed Supabase database has all tracked migrations, exercise service-role RPC permissions and fail-closed behavior, and monitor outcomes.
- Record the canonical deployment URL, hosting project/environment, deployed commit, and production service configuration so the live build can be checked against repository CI.
- Use a durable queue and idempotent jobs for report creation and email if they become asynchronous or burst-heavy.
- Add connection pooling, query/index review, retention and privacy controls; load-test Supabase and the selected hosting tier.
- Instrument intake latency, actual/reserved model spend, guard decisions, save/email outcomes, public views, queue depth, and errors with privacy-aware data retention.
- Cache/version price data, re-verify rates, and recalibrate cost assumptions before using reports as commercial commitments.

These proposals do not establish that the current application is ready for production traffic at this volume.
