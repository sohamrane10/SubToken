# SubToken — Technical Stack & Architecture

This reference reflects source and configuration present in the local repository on 2026-12-16. It does not assert production deployment, external service configuration, or measured runtime behavior.

## Technology inventory

| Area | Dependency or service | Current use |
| --- | --- | --- |
| Framework | Next.js `^15.3.0`, React `^19.1.0` | App Router UI, route handlers, public report route, dynamic OG image. |
| Language | TypeScript `^5.8.2` | Typed application, workload and model structures. |
| Styling/UI | Tailwind CSS `^3.4.17`, Radix slot, CVA, clsx, tailwind-merge, lucide-react | Utility styling and local reusable UI primitives. |
| Fonts | `@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono` | Self-hosted font assets. |
| Validation | Zod `^3.24.2` | Runtime schemas for workload, intake, report leads and spot-check requests/responses. |
| Model API | `@google/genai` | Gemini intake parsing and Gemini-based prompt comparison proxy. |
| Database | Supabase JS `^2.109.0`, Postgres, `ws` | Optional durable report/lead and guard storage; server-side service role. |
| Email | Resend `^6.45.0` | Optional report email when configured. |
| Charts | Recharts `^3.11.3`, Next dynamic import | Results visualizations, including Pareto plot. |
| Testing | Vitest `^3.1.1` | 38 tests in 9 files. |
| CI | ESLint `^9.24.0`, GitHub Actions | Workflow configured for lint, typecheck, tests and build. No remote CI result is asserted. |
| Hosting | Vercel is documented as the intended host | No deployment or production configuration verified. |

Installed versions are resolved in `package-lock.json`; package version ranges above are manifest ranges, not exact installed runtime versions.

## Application routes

| Route | Current purpose |
| --- | --- |
| `/` | Workload form, CSV import/presets, cost results, charts, prompt spot-check, report save, estimator and pricing drawer. |
| `/embed` | Embeddable mini calculator; `public/embed.js` supplies the embedding script. |
| `/r/[slug]` | Public report route; reads reports without querying the separate leads table. |
| `/r/[slug]/opengraph-image` | Dynamic 1200×630 PNG when the report can be read. |
| `POST /api/intake` | Validates plain-English description, applies estimated guards and calls Gemini structured output. |
| `POST /api/spot-check` | Runs two Gemini requests as a tier proxy; returns output text, latency and Jaccard overlap. It does not call selected native provider models. |
| `GET` / `POST /api/pricing` | Serves live model pricing (`public.model_pricing` 6h Supabase cache synced from OpenRouter `/api/v1/models`) and rate-limited manual force refresh (5/IP/hr). |
| `POST /api/reports` | Validates submission, recomputes report costs using live synced catalog rates, stores report and lead separately, optionally sends email. |
| `GET /api/health` | Reports service configuration/readiness, catalog totals and spend status. |

## Data and trust boundaries

- Intake and spot-check prompts go to Google Gemini when the user requests those features and the server API key is configured.
- CSV parsing and deterministic cost analysis run in the browser. Workload form drafts are stored in browser `localStorage`.
- Saving a report submits workload lines and lead details to the server. With Supabase configured, report workload data and lead data are written to separate tables. Without it, process-local fallback stores are not durable.
- Public report reads select only report columns, but the public record includes workload lines and their labels. Email and company fields are separate; arbitrary PII inside workload labels or line data is not sanitized automatically.
- The service-role Supabase key is used only server-side. Migrations enable RLS and grant service-role table access while revoking direct anon/authenticated table access.

## Shared guards and operational caveats

The current application executes Postgres RPCs (`atomic_check_rate_limit`, `atomic_reserve_daily_spend`, `atomic_reconcile_daily_spend`) for atomic shared rate-limit checks and daily spend reservations. With Supabase configured, rate-limit and reservation RPC failures fail closed; on Vercel without Supabase, these guarded routes also fail closed. Only local/non-Vercel operation without Supabase uses process-local memory. Both `20261216000002_atomic_guards.sql` and `20261216000003_live_pricing.sql` have been applied to the configured Supabase project; repeat verification on any new production database before launch.

Intake limits description length, output tokens, timeout, per-IP rate and reserved cost. Spot-check limits prompt length, output tokens, timeout, per-IP rate and a separate spend reservation. Both limits are protection settings, not measured provider spend or latency guarantees.

## Verification snapshot

On 2026-12-17, local verification completed cleanly on the updated codebase: `npm run lint`, `npm run typecheck`, `npm test` (38 tests / 9 files), and `npm run build` all passed with exit code 0. The production build reported 162 kB First Load JS for `/`. These local results do not guarantee remote CI status or deployed Vercel runtime capacity.

For the implemented-vs-proposed system diagram, use `ARCHITECTURE.md`; for unsupported product claims and launch blockers, use `FEATURES.md`.
