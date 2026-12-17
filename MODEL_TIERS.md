# Model Quality Tiers

## Evidence and limits

The tier and task mappings here reproduce `qualityTier` and `supportedTasks` in `src/data/models.ts`; they are internal recommendation rules, not provider labels or measured quality guarantees. No local task-specific benchmark run is documented. The owner reports deployment, but no deployment URL/version was supplied to verify the model catalog or settings active in production.

The Artificial Analysis leaderboard snapshot reviewed on **2026-12-16** showed GPT-6.3 Astra **64**, Claude Opus 5.5 **59**, and Gemini 4 Carbon **60**. These are general model scores, not evidence that a model meets a given application's task quality bar. The current model registry stores `intelligenceScore` values 64, 63, and 61 for those three models respectively: only Astra matches that snapshot. Opus and Carbon values conflict with the reviewed leaderboard values. The remaining catalog scores have no cited evidence in this repository. Since the Pareto calculation directly consumes these numbers, its quality axis is partly unverified and should not be presented as a validated benchmark.

## Tier definitions and task-specific rules

- **Frontier (`frontier`):** a code label for the three entries currently grouped at the top. It is not a provider tier and no numeric cutoff is implemented.
- **Workhorse (`workhorse`):** an internal middle grouping. It does not imply comparable performance between models.
- **Small (`small`):** an internal grouping for lower-cost or compact catalog entries. It does not imply task suitability by itself.

`isModelEligible` applies these rules when finding downgrade candidates:

| User quality preference | Current filter |
| --- | --- |
| `must_stay_frontier` | `qualityTier === "frontier"` |
| `good_enough` | Tier is `frontier` or `workhorse` |
| `cheapest_that_works` | `supportedTasks` includes the selected task |

| Task | Eligible models with `cheapest_that_works` | Task exclusions among small-tier entries |
| --- | ---: | --- |
| `classification_extraction` | 21 | None |
| `summarisation` | 21 | None |
| `chat` | 20 | `ministral-3-3b` |
| `rag_qa` | 19 | `ministral-3-3b`, `meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo` |
| `code_generation` | 14 | All small entries except `deepseek-flash`, `deepseek-flash-offpeak`, and `openai/gpt-oss-120b` |
| `agentic_multi_step` | 11 | All small entries |

All three frontier entries and all eight workhorse entries declare support for all six tasks. Counts above are derived from catalog arrays, not benchmark outcomes. The committed cost engine disables routing when the selected quality preference is `must_stay_frontier`; `src/lib/cost-engine.test.ts` includes a regression test for that behavior. This protects the routing split setting but does not make model-quality placements a measured guarantee.

## Current model placements and source references

Provider documentation links identify the listed model or provider catalog; unless explicitly identified as leaderboard evidence, they do **not** prove the quality placement. Every placement other than the three general leaderboard snapshots below is judgment pending task-specific evaluation.

| Model ID | Current tier | Catalog-declared tasks | Public reference and evidence status |
| --- | --- | --- | --- |
| `gpt-6.3-astra` | Frontier | All six | [Artificial Analysis leaderboard](https://artificialanalysis.ai/leaderboards/models), score 64 in reviewed snapshot; general score only. |
| `claude-opus-5-5` | Frontier | All six | [Artificial Analysis leaderboard](https://artificialanalysis.ai/leaderboards/models), score 59 in reviewed snapshot; code score 63 conflicts. |
| `gemini-4-carbon` | Frontier | All six | [Artificial Analysis leaderboard](https://artificialanalysis.ai/leaderboards/models), score 60 in reviewed snapshot; code score 61 conflicts. |
| `gpt-6.2-sol` | Workhorse | All six | [OpenAI model docs](https://developers.openai.com/api/docs/models); reference, not comparative quality evidence. |
| `gpt-6-luna` | Small | `chat`, `classification_extraction`, `summarisation`, `rag_qa` | [OpenAI model docs](https://developers.openai.com/api/docs/models); reference, placement is heuristic. |
| `claude-sonnet-5-5` | Workhorse | All six | [Anthropic model docs](https://platform.claude.com/docs/en/about-claude/models); reference, not comparative evidence. |
| `claude-haiku-5-5` | Small | `chat`, `classification_extraction`, `summarisation`, `rag_qa` | [Anthropic model docs](https://platform.claude.com/docs/en/about-claude/models); reference, placement is heuristic. |
| `gemini-4-hydrogen` | Workhorse | All six | [Gemini model docs](https://ai.google.dev/gemini-api/docs/models); reference, not comparative evidence. |
| `gemini-3.5-flash-lite` | Small | `chat`, `classification_extraction`, `summarisation`, `rag_qa` | [Gemini model docs](https://ai.google.dev/gemini-api/docs/models); reference, placement is heuristic. |
| `mistral-large-4` | Workhorse | All six | [Mistral API docs](https://docs.mistral.ai/inference/pricing/); model/rate reference, not tier evidence. |
| `mistral-small-4` | Small | `chat`, `classification_extraction`, `summarisation`, `rag_qa` | [Mistral API docs](https://docs.mistral.ai/inference/pricing/); model/rate reference, placement is heuristic. |
| `ministral-3-3b` | Small | `classification_extraction`, `summarisation` | [Mistral API docs](https://docs.mistral.ai/inference/pricing/); task restriction is internal judgment. |
| `deepseek-v4-pro` | Workhorse | All six | [DeepSeek pricing docs](https://api-docs.deepseek.com/quick_start/pricing); model/rate reference, not tier evidence. |
| `deepseek-flash` | Small | `chat`, `classification_extraction`, `summarisation`, `rag_qa`, `code_generation` | [DeepSeek pricing docs](https://api-docs.deepseek.com/quick_start/pricing); task/tier placement is internal judgment. |
| `deepseek-flash-offpeak` | Small | `chat`, `classification_extraction`, `summarisation`, `rag_qa`, `code_generation` | [DeepSeek pricing docs](https://api-docs.deepseek.com/quick_start/pricing); same model under time-based pricing, not a separate capability tier. |
| `qwen/qwen3.8-27b` | Workhorse | All six | [Groq model docs](https://console.groq.com/docs/models); exact current entry was not confirmed in retrieved table; tier is judgment. |
| `openai/gpt-oss-120b` | Small | `chat`, `classification_extraction`, `summarisation`, `rag_qa`, `code_generation` | [Groq model docs](https://console.groq.com/docs/models); provider reference, tier is judgment. |
| `openai/gpt-oss-20b` | Small | `chat`, `classification_extraction`, `summarisation`, `rag_qa` | [Groq model docs](https://console.groq.com/docs/models); provider reference, tier is judgment. |
| `Qwen/Qwen3.7-Max` | Workhorse | All six | [Together model catalog](https://docs.together.ai/docs/serverless/models); exact current entry was not confirmed in retrieved table; tier is judgment. |
| `meta-llama/Llama-3.3-70B-Instruct-Turbo` | Workhorse | All six | [Together model catalog](https://docs.together.ai/docs/serverless/models); exact current entry was not confirmed in retrieved table; tier is judgment. |
| `meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo` | Small | `chat`, `classification_extraction`, `summarisation` | [Together model catalog](https://docs.together.ai/docs/serverless/models); exact current entry was not confirmed in retrieved table; tier is judgment. |

## Judgment and validation needed

1. The frontier grouping is a product heuristic. The general leaderboard is not task-specific and the current registry's Opus/Carbon scores do not match the reviewed snapshot.
2. The remaining 18 catalog score values used by the Pareto chart are not backed by a source in this documentation. Every tier assignment except the three general leaderboard observations is a judgment; provider model pages alone do not substantiate it.
3. The app's spot-check invokes Gemini models for both sides as a tier proxy. Its Jaccard keyword overlap and latency readings are illustrative, not validation of a user's selected provider/model equivalence.
4. The `must_stay_frontier` routing guard is implemented and regression-tested, but the tier placements themselves still need task-specific evaluation.
5. Check exact model IDs and current prices separately in [PRICING_SOURCES.md](PRICING_SOURCES.md). Unknown or mismatched rate entries can invalidate cost rankings regardless of tier.
