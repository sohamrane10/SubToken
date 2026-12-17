# Automated Tests (`TESTS.md`)

Automated tests use Vitest. The configured GitHub Actions workflow runs lint, typecheck, tests, and build on pushes/pull requests to `main`. The latest run for current `main` HEAD passed all four checks on 2026-12-17: [GitHub Actions run 50065037838](https://github.com/sohamrane10/SubToken/actions/runs/50065037838). This verifies that source revision in CI, not the owner-reported deployment.

## Run

```bash
npm test
```

## Test inventory — 38 tests in 9 files

| File | Count | Coverage |
| --- | ---: | --- |
| `src/data/models.test.ts` | 2 | Catalog/provider presence, positive prices, and cache read-rate invariants for supported cache entries. |
| `src/lib/cost-engine.test.ts` | 12 | Baseline math, savings conservation, quality/task filtering, caching floors, Groq cache/Batch non-stacking behavior, frontier-only routing, Meterline discount, savings bands, schema bounds, cohort notes, configurable routing/discount, and scenarios/quality notes. |
| `src/lib/pricing/live-sync.test.ts` | 5 | OpenRouter Zod feed parsing, pricing/cache/batch merge, unmapped model preservation, Supabase row application, and HTTP 503 static fallback. |
| `src/lib/pareto.test.ts` | 1 | Pareto frontier and dominated points across catalog models. |
| `src/lib/import/usage-csv.test.ts` | 3 | OpenAI/Anthropic CSV parsing, aggregation and invalid input handling. |
| `src/lib/import/input-validators.test.ts` | 4 | Strict CSV MIME/extension/binary payload checks, plain-text control-char sanitization, and integer input clamping. |
| `src/lib/gemini/intake.test.ts` | 5 | Structured output parsing, malformed/out-of-range response rejection, model normalization, timeout/key fallback and guard behavior in test conditions. |
| `src/lib/gemini/spot-check.test.ts` | 3 | Spot-check schema/bounds, rate guard behavior, and deterministic Jaccard overlap. |
| `src/lib/reports/reports.test.ts` | 3 | Lead schema, public report separation of email/company fields, and lead rate limiting. |

These are unit/schema tests (with mocked external HTTP feeds for pricing/intake/spot-check unit tests), not a browser Playwright end-to-end suite or load test.

## Local verification

On **2026-12-17**, `npm test` passed: **9 test files, 38 tests**. The same local check session also passed `npm run lint`, `npm run typecheck`, and `npm run build`. GitHub Actions passed the same four workflow steps for current HEAD, as linked above. Neither local nor CI checks verify the live deployment, production service configuration, or database migration state.
