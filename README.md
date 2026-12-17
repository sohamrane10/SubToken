# SubToken - LLM Cost Optimizer

SubToken is a local-first workload cost estimator and routing-advice prototype for Meterline. It can accept structured inputs, parse OpenAI/Anthropic usage CSV exports in the browser, or use a server-configured Gemini call to extract fields from plain English. It calculates estimates deterministically, shows cost scenarios and a model Pareto chart, and can save a PII-separated report when the required services are configured.

> **Deployment:** The project owner reports that the application is deployed. This checkout does not contain a canonical public URL or deployment configuration; the local `NEXT_PUBLIC_APP_URL` is `localhost`, and GitHub has no deployment records for this repository. The live deployment/version and its production services could not be independently verified in this audit.
>
> **Demo video / product screenshots:** TBD. `public/poster.jpg` is a poster asset, not a live-browser screenshot or demo recording.

## Current status and launch caveats

- The model catalog contains 21 IDs across seven providers. `GET /api/pricing` reuses a Supabase pricing snapshot for up to six hours; on a stale/missing cache it fetches OpenRouter when available, while `POST /api/pricing` requests a rate-limited refresh. This is request-triggered refresh, not a scheduled job. The code marks matched nonzero OpenRouter entries `verified`; that badge means feed match, not independent confirmation against the model provider's own current price sheet. See [PRICING_SOURCES.md](PRICING_SOURCES.md) for model-level caveats.
- The Pareto chart consumes internal `intelligenceScore` values. Only three models have corresponding public leaderboard scores in the reviewed source snapshot; other values are not validated benchmark results.
- AI extraction and report saving require server configuration. Supabase and Resend are optional for local operation but must be configured and verified for durable reports/email. In-memory fallbacks are not durable.
- The tracked migrations define atomic Supabase guard RPCs and the live pricing cache. Earlier repository documentation records these migrations as applied to a configured development Supabase database; production database application and runtime behavior have not been independently verified here. Configured guard RPC failures and Vercel deployments without Supabase fail closed.
- The current source FAQ describes Gemini intake, public report labels, and pricing refresh, but its pricing-verification and “review before math” wording still overstates the evidence/required UI behavior. See [LANDING_COPY.md](LANDING_COPY.md); application copy is not changed by this documentation update.
- No customer interviews, canonical public URL, browser screenshots, measured acquisition results, pricing contracts, or validated unit-economics inputs are documented. Deployment is owner-reported, not independently verified.

## Quick start

```bash
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Manual calculation and local CSV parsing can be tried without a Gemini key. To enable server-side AI intake and spot-check, configure `GEMINI_API_KEY`. For persistent reports and shared rate/spend state configure `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, then apply `supabase/migrations/*.sql`. For report email configure `RESEND_API_KEY` and `RESEND_FROM_EMAIL`. Set `NEXT_PUBLIC_APP_URL` to the canonical deployment origin when deployed.

See `.env.example` for the variable list. Never commit `.env.local` or service-role credentials.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Local run on **2026-12-17**: `npm run lint`, `npm run typecheck`, `npm test` (38 tests passed across 9 files), and `npm run build` all passed. GitHub Actions also passed all four checks for current `main` HEAD `379930894d6da384613c5867aeb3791e59f64335e868371ae5f17c390d31ef28` ([run 50065037838](https://github.com/sohamrane10/SubToken/actions/runs/50065037838)). This verifies repository CI, not production deployment.

## Implemented product flow

1. Enter one or more workloads manually, import supported OpenAI/Anthropic usage CSV data, use a starter preset, or request Gemini extraction from a plain-English description.
2. Inspect fields marked as inferred and edit as needed. The UI prompts review but does not enforce a field-by-field confirmation step before calculation.
3. Calculate deterministic cost estimates, scenario ranges, and model comparisons. Results include a Pareto chart based partly on unverified catalog scores.
4. Optionally compare one prompt through Gemini model tiers, copy a Markdown summary, use the local prompt token estimator, or save a report.
5. Saving creates a public report URL and submits lead details. Public report reads exclude lead fields; persistence and email depend on service configuration.

See [FEATURES.md](FEATURES.md) for functionality and caveats, [TECH_STACK.md](TECH_STACK.md) for architecture, [TESTS.md](TESTS.md) for coverage, and [ARCHITECTURE.md](ARCHITECTURE.md) for current-vs-proposed flow.

## Documentation and evidence

- [BUILD_LOG.md](BUILD_LOG.md): six-day log. Personal hours and retrospective details remain user-confirmation placeholders.
- [CUSTOMER_CONVERSATIONS.md](CUSTOMER_CONVERSATIONS.md): interview record template; no verified interviews are included.
- [GTM.md](GTM.md), [METRICS.md](METRICS.md), and [UNIT_ECONOMICS.md](UNIT_ECONOMICS.md): hypotheses and measurement plans, not research or observed business results.
- [LANDING_COPY.md](LANDING_COPY.md): proposed truthful copy; do not use fabricated testimonials.
- [PRICING_SOURCES.md](PRICING_SOURCES.md): current-code price IDs aligned with the registry and source verification status.
- [MODEL_TIERS.md](MODEL_TIERS.md): current task-eligibility rules, benchmark limitations, and score issues.
