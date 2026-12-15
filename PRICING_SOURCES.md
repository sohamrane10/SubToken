# Pricing Sources

All amounts are USD per 1,000,000 tokens. The source review date below was supplied for the official pages checked on **2026-12-15**. “Catalog” means the current values in `src/data/models.ts`; “verified” means the supplied source review confirmed that exact price. A catalog value marked unverified is not represented as an official current rate. Prices can change, and context length, endpoint, region, service tier, and usage terms may affect billing.

## OpenAI

Official API pricing: https://developers.openai.com/api/docs/pricing — checked 2026-12-15. The standard short-context rates below match the catalog.

- **GPT-6.3 Astra** (`gpt-6.3-astra`): input **$8.00**, output **$40.00**. Prompt cache: write $10.00 / read $0.40; Batch: 50% discount ($4.00 / $20.00).
- **GPT-6.2 Sol** (`gpt-6.2-sol`): input **$2.00**, output **$10.00**. Prompt cache: write $2.50 / read $0.10; Batch: 50% discount ($1.00 / $5.00).
- **GPT-6 Luna** (`gpt-6-luna`): input **$0.10**, output **$0.50**. Prompt cache: write $0.125 / read $0.01; Batch: 50% discount ($0.05 / $0.25).

## Anthropic

Official API pricing: https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-15. The rates below match the catalog; Haiku's listed rate applies to prompts of 100K tokens or fewer.

- **Claude Opus 5.5** (`claude-opus-5-5`): input **$4.00**, output **$20.00**. Prompt cache: 5-minute write $5.00 / read $0.20; Batch: 50% discount and stacks with caching ($2.00 / $10.00 before cache effects).
- **Claude Sonnet 5.5** (`claude-sonnet-5-5`): input **$2.00**, output **$10.00**. Prompt cache: 5-minute write $2.50 / read $0.10; Batch: 50% discount and stacks with caching ($1.00 / $5.00 before cache effects).
- **Claude Haiku 5.5** (`claude-haiku-5-5`): input **$0.10**, output **$0.50** for prompts ≤100K tokens. Prompt cache: 5-minute write $0.125 / read $0.01; Batch: 50% discount and stacks with caching ($0.05 / $0.25 before cache effects).

## Google (Gemini)

Official AI Studio pricing: https://aistudio.google.com/docs/pricing — checked 2026-12-15. The source review confirms the Carbon and Hydrogen standard rates and confirms that Gemini 3.5 Flash-Lite exists; the exact Flash-Lite rate was not confirmed in the supplied review.

- **Gemini 4 Carbon** (`gemini-4-carbon`): verified input **$4.00**, output **$20.00**; catalog matches. Catalog cache assumption: write $4.00 / read $0.20; not verified as applicable to the implicit-only caching behavior.
- **Gemini 4 Hydrogen** (`gemini-4-hydrogen`): verified input **$1.50**, output **$7.50**; catalog matches. Catalog cache assumption: write $1.50 / read $0.075; not verified as applicable to the implicit-only caching behavior.
- **Gemini 3.5 Flash-Lite** (`gemini-3.5-flash-lite`): catalog input **$0.30**, output **$2.50**; exact official rate **unverified** in the source review. Catalog cache assumption: write $0.30 / read $0.03; not verified.

**Caching and batch:** Google describes implicit caching for the covered models; an assumed repeated prefix is not a guaranteed cache hit. The catalog also applies a blanket 50% batch discount. Those cache and batch assumptions do not reflect verified model-specific terms here. Recheck each model's actual caching eligibility, token rates, storage costs, and batch rate before presenting these as savings.

## Mistral AI

Official inference API pricing: https://docs.mistral.ai/inference/pricing/ — checked 2026-12-15. The base rates below match the supplied source review.

- **Mistral Large 4** (`mistral-large-4`): verified input **$0.70**, output **$2.10**; catalog matches. Catalog cache assumption: write $0.70 / read $0.07; exact cache terms and batch stacking require model/endpoint-specific confirmation.
- **Mistral Small 4** (`mistral-small-4`): verified input **$0.15**, output **$0.60**; catalog matches. The registry marks caching unsupported (its unused cache fields are write $0.15 / read $0.15); verify endpoint eligibility before relying on that setting. The catalog applies a 50% batch discount; the exact model terms should be rechecked.
- **Ministral 3 (3B)** (`ministral-3-3b`): verified input **$0.10**, output **$0.10**; catalog matches. The registry marks caching unsupported (its unused cache fields are write $0.10 / read $0.10) and applies a 50% batch discount; verify current endpoint terms before using either assumption.

The official pricing documentation includes caching information and the provider has batch documentation, but the exact cache/batch details above were not confirmed by the supplied source review. Do not treat the catalog assumptions as verified source rates.

## DeepSeek

Official API pricing: https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15.

- **DeepSeek V4 Pro (peak)** (`deepseek-v4-pro`): verified peak input **$1.32**, output **$3.96**; catalog matches. Cached input: **$0.044** per 1M; automatic cache has no separate write surcharge. Off-peak effective rate: $0.66 / $1.98 outside UTC 01:00–04:00 and 06:00–10:00, Monday–Friday.
- **DeepSeek V4.1 Flash (peak)** (`deepseek-flash`): verified peak input **$0.30**, output **$1.20**; catalog matches. Cached input: **$0.006** per 1M; automatic cache has no separate write surcharge. The code's catalog write fields equal standard input prices, not an additional provider write charge.
- **DeepSeek V4.1 Flash (off-peak schedule variant)** (`deepseek-flash-offpeak`): verified effective input **$0.15**, output **$0.60** outside UTC 01:00–04:00 and 06:00–10:00, Monday–Friday; cached input **$0.003** per 1M. Off-peak is a pricing schedule for the model, not a distinct capability or quality tier. The default catalog rates should not be assumed available at every time.

The catalog applies a 50% batch discount to the peak entries and no additional batch discount to the off-peak entry. The supplied source review does not confirm a separate DeepSeek batch discount; off-peak pricing is a time schedule and must not be presented as a batch discount.

## Groq (Hosted Open-Weight Models)

Official model and pricing information: https://console.groq.com/docs/models — checked 2026-12-15. The separate `https://console.groq.com/docs/pricing` URL returned 404 during the source review, so this models page is used instead.

- **Qwen 3.8 27B on Groq** (`qwen/qwen3.8-27b`): catalog input **$0.80**, output **$4.00**; exact model/rate **unverified** in the supplied current-page review. Catalog marks caching unsupported and sets unused cache fields to write $0.80 / read $0.80; these are not verified cache prices. The previous `groq.com/pricing` citation is not the verified source.
- **GPT-OSS 120B on Groq** (`openai/gpt-oss-120b`): current official rate **$0.33 input / $0.71 output**. Catalog rate is $0.15 / $0.60 and **does not match**.
- **GPT-OSS 20B on Groq** (`openai/gpt-oss-20b`): current official rate **$0.17 input / $0.36 output**. Catalog rate is $0.075 / $0.30 and **does not match**.

The catalog's GPT-OSS cache values (120B: write $0.15 / read $0.075; 20B: write $0.075 / read $0.0375) and 50% batch discount are not confirmed by the supplied current source review. Do not use them as verified pricing. The current model page lists Llama endpoints as Enterprise/contact-sales rather than public per-token rates. The Groq rate discrepancies require a separate code update by the application developer; this documentation-only change does not alter the registry.

## Together AI (Hosted Open-Weight Models)

Official serverless model catalog: https://docs.together.ai/docs/serverless/models — checked 2026-12-15. The exact catalog entries below were not confirmed in the retrieved current catalog review. Keep their registry values visible as unverified, not as confirmed official prices.

- **Qwen 3.7 Max on Together** (`Qwen/Qwen3.7-Max`): catalog input **$2.50**, output **$7.50**; exact model/rate **unverified**. Catalog cache assumption: write $2.50 / read $0.50; also unverified.
- **Llama 3.3 70B Turbo on Together** (`meta-llama/Llama-3.3-70B-Instruct-Turbo`): catalog input **$1.04**, output **$1.04**; exact model/rate **unverified**. Catalog marks caching unsupported; its unused cache fields are write $1.04 / read $1.04.
- **Llama 3.1 8B Turbo on Together** (`meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo`): catalog input **$0.18**, output **$0.18**; exact model/rate **unverified**. Catalog marks caching unsupported; its unused cache fields are write $0.18 / read $0.18.

The catalog applies no batch discount to these Together entries. Do not silently replace these entries with other models found in the current Together catalog. Confirm the exact model IDs and rates with the provider before treating them as current; route any catalog corrections to the application developer.

## Meterline committed-capacity assumption

- **Meterline discount:** flat **20%** off residual spend after the other optimization levers. This is an internal assignment assumption, not a provider API price; no public provider URL applies. It is implemented as a cost-engine constant and is not evidence of an available customer contract.
