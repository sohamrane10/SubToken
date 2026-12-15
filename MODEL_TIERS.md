# Model Quality Tiers

## How to read these tiers

The tier names below reproduce the current `qualityTier` and `supportedTasks` values in `src/data/models.ts`; they are internal selection labels, not provider-defined quality grades. The task list in each row is the catalog's declared eligibility, not a result of a task-specific evaluation. No local benchmark suite or comparative task results are present in the repository.

The public leaderboard review checked on **2026-12-15** reports Artificial Analysis Intelligence Index scores for three catalog models: GPT-6.3 Astra **64**, Gemini 4 Carbon **60**, and Claude Opus 5.5 **59**. These are general leaderboard scores, not proof of quality for every task. For all other models, the cited provider documentation identifies or describes the model but does not independently establish its tier. Those placements are judgment and should be validated against workload-specific benchmarks before being treated as guarantees.

## Tier definitions and task-specific eligibility

- **Frontier (`frontier`):** the three models currently assigned the highest catalog tier. This is a relative internal grouping; there is no cutoff score in the implementation.
- **Workhorse (`workhorse`):** catalog grouping for models between the three frontier entries and the small tier. These placements are heuristic, not a claim that the models have equal quality.
- **Small (`small`):** catalog grouping for the remaining lower-cost or compact entries. The tier alone does not establish that a model is suitable for a task.

Eligibility is deterministic in `isModelEligible`:

| Quality preference | Current code rule | Current effect |
| --- | --- | --- |
| `must_stay_frontier` | `qualityTier === "frontier"` | Only the three frontier catalog entries qualify for downgrade selection. |
| `good_enough` | `qualityTier` is `frontier` or `workhorse` | The three frontier and eight workhorse entries qualify. |
| `cheapest_that_works` | `supportedTasks` contains the selected task | The task-specific catalog mapping below determines eligibility; it does not use a numeric benchmark floor. |

| Task | Models eligible under `cheapest_that_works` | Small-tier entries excluded by the current task mapping |
| --- | ---: | --- |
| `classification_extraction` | 21 | None |
| `summarisation` | 21 | None |
| `chat` | 20 | `ministral-3-3b` |
| `rag_qa` | 19 | `ministral-3-3b`, `meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo` |
| `code_generation` | 14 | All small entries except `deepseek-flash`, `deepseek-flash-offpeak`, and `openai/gpt-oss-120b` |
| `agentic_multi_step` | 11 | All small entries |

These counts are derived from the current catalog's `supportedTasks` arrays. They are not independent claims that a model is accurate or safe for a given production task.

## Current placements, declared tasks, and evidence

`All six` means `chat`, `classification_extraction`, `summarisation`, `code_generation`, `rag_qa`, and `agentic_multi_step`. `General non-agentic` means `chat`, `classification_extraction`, `summarisation`, and `rag_qa`.

| Model ID | Current tier | Catalog-declared tasks | Public evidence and placement status |
| --- | --- | --- | --- |
| `gpt-6.3-astra` | Frontier | All six | [Artificial Analysis leaderboard](https://artificialanalysis.ai/leaderboards/models): score 64 in the reviewed snapshot. Score is general, not a task-specific guarantee. |
| `claude-opus-5-5` | Frontier | All six | [Artificial Analysis leaderboard](https://artificialanalysis.ai/leaderboards/models): score 59 in the reviewed snapshot. Score is general, not a task-specific guarantee. |
| `gemini-4-carbon` | Frontier | All six | [Artificial Analysis leaderboard](https://artificialanalysis.ai/leaderboards/models): score 60 in the reviewed snapshot. Score is general, not a task-specific guarantee. |
| `gpt-6.2-sol` | Workhorse | All six | [OpenAI model documentation](https://developers.openai.com/api/docs/models): provider reference; workhorse placement is internal judgment, not a cited comparative score. |
| `claude-sonnet-5-5` | Workhorse | All six | [Anthropic model documentation](https://platform.claude.com/docs/en/about-claude/models): provider reference; workhorse placement is internal judgment, not a cited comparative score. |
| `gemini-4-hydrogen` | Workhorse | All six | [Gemini model documentation](https://ai.google.dev/gemini-api/docs/models): provider reference; workhorse placement is internal judgment, not a cited comparative score. |
| `mistral-large-4` | Workhorse | All six | [Mistral API pricing documentation](https://docs.mistral.ai/inference/pricing/): model/rate reference; workhorse placement is internal judgment, not a cited comparative score. |
| `deepseek-v4-pro` | Workhorse | All six | [DeepSeek pricing documentation](https://api-docs.deepseek.com/quick_start/pricing): model/rate reference; workhorse placement is internal judgment, not a cited comparative score. |
| `qwen/qwen3.8-27b` | Workhorse | All six | [Groq model documentation](https://console.groq.com/docs/models): provider reference; exact catalog entry was not confirmed in the supplied current-page review. Tier remains internal judgment. |
| `Qwen/Qwen3.7-Max` | Workhorse | All six | [Together serverless model catalog](https://docs.together.ai/docs/serverless/models): provider reference; exact catalog entry was not confirmed in the supplied current-page review. Tier remains internal judgment. |
| `meta-llama/Llama-3.3-70B-Instruct-Turbo` | Workhorse | All six | [Together serverless model catalog](https://docs.together.ai/docs/serverless/models): provider reference; exact catalog entry was not confirmed in the supplied current-page review. Tier remains internal judgment. |
| `gpt-6-luna` | Small | General non-agentic | [OpenAI model documentation](https://developers.openai.com/api/docs/models): provider reference; small placement is internal judgment, not a cited comparative score. |
| `claude-haiku-5-5` | Small | General non-agentic | [Anthropic model documentation](https://platform.claude.com/docs/en/about-claude/models): provider reference; small placement is internal judgment, not a cited comparative score. |
| `gemini-3.5-flash-lite` | Small | General non-agentic | [Gemini model documentation](https://ai.google.dev/gemini-api/docs/models): provider reference; small placement is internal judgment, not a cited comparative score. |
| `mistral-small-4` | Small | General non-agentic | [Mistral API pricing documentation](https://docs.mistral.ai/inference/pricing/): model/rate reference; small placement is internal judgment, not a cited comparative score. |
| `ministral-3-3b` | Small | `classification_extraction`, `summarisation` | [Mistral API pricing documentation](https://docs.mistral.ai/inference/pricing/): model/rate reference; task restriction and small placement are internal catalog judgment, not benchmark results. |
| `deepseek-flash` | Small | General non-agentic, `code_generation` | [DeepSeek pricing documentation](https://api-docs.deepseek.com/quick_start/pricing): model/rate reference; code eligibility and small placement are internal catalog judgment, not benchmark results. |
| `deepseek-flash-offpeak` | Small | General non-agentic, `code_generation` | [DeepSeek pricing documentation](https://api-docs.deepseek.com/quick_start/pricing): same model at an off-peak schedule, not a distinct capability tier; placement is internal judgment. |
| `openai/gpt-oss-120b` | Small | General non-agentic, `code_generation` | [Groq model documentation](https://console.groq.com/docs/models): provider reference; code eligibility and small placement are internal catalog judgment, not benchmark results. |
| `openai/gpt-oss-20b` | Small | General non-agentic | [Groq model documentation](https://console.groq.com/docs/models): provider reference; small placement is internal judgment, not a cited comparative score. |
| `meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo` | Small | `chat`, `classification_extraction`, `summarisation` | [Together serverless model catalog](https://docs.together.ai/docs/serverless/models): provider reference; exact catalog entry was not confirmed in the supplied current-page review. Tier and task mapping remain internal judgment. |

## Judgment and implementation review notes

1. The frontier grouping is supported by three scores from one general leaderboard snapshot. It should not be read as proof that any of the three is best for every task, nor as proof that models in other tiers cannot perform well on a particular task.
2. The remaining tier placements have no verified comparative benchmark evidence in this document. The provider links are references for model documentation, not evidence for the tier assignment itself. Validate placements with a documented, task-specific evaluation before making performance promises.
3. DeepSeek off-peak pricing is a time-based rate for the same model family. It must not be interpreted as a capability upgrade or downgrade.
4. Review the quality-preference behavior with the application developer: the engine selects a cheapest qualifying model for downgrade, then its routing step can route a configured share of work to a `small` model based on `supportedTasks` alone. That routing lookup does not reapply the chosen quality preference. As written, a report set to `must_stay_frontier` can therefore include a small-tier routing target; the label and behavior may conflict.
5. Cache eligibility, batch discounts, and provider price accuracy are separate from quality tiers. See [PRICING_SOURCES.md](PRICING_SOURCES.md) for rate verification and unresolved catalog mismatches.
