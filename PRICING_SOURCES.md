# Pricing Sources

Rates are USD per 1,000,000 input/output tokens. The official provider base-rate pages below were last checked on **2026-12-16**; this audit did not re-fetch or revalidate those external prices on 2026-12-17. Quoted values describe the bundled catalog snapshot unless explicitly identified as dynamic feed data. Values marked *catalog only/unverified* are implementation values, not confirmed by the linked provider source. Cache details checked on 2026-12-15 are dated separately.

`pricingCheckedAt` in the bundled catalog is a source-review date, not proof that every exact model, cache term, or rate is verified. Runtime pricing can differ from this snapshot when the live sync described below succeeds.

## OpenAI

Official API pricing: https://developers.openai.com/api/docs/pricing — base rates checked 2026-12-16. Standard short-context rates match the current catalog. Cache details below were previously checked 2026-12-15 and were not independently rechecked in today's source refresh.

- **GPT-6.3 Astra** (`gpt-6.3-astra`): input **$8.00**, output **$40.00**. Prior cache check: write $10.00 / read $0.40 per 1M; Batch API 50% discount.
- **GPT-6.2 Sol** (`gpt-6.2-sol`): input **$2.00**, output **$10.00**. Prior cache check: write $2.50 / read $0.10 per 1M; Batch API 50% discount.
- **GPT-6 Luna** (`gpt-6-luna`): input **$0.10**, output **$0.50**. Prior cache check: write $0.125 / read $0.01 per 1M; Batch API 50% discount.

The code's rates match the current base rates; cache/write/Batch catalog assumptions should still be independently rechecked before commercial use.

## Anthropic

Official API pricing: https://platform.claude.com/docs/en/about-claude/pricing — base rates checked 2026-12-16. Cache details below were previously checked 2026-12-15 and were not independently rechecked in today's source refresh.

- **Claude Opus 5.5** (`claude-opus-5-5`): input **$4.00**, output **$20.00**. Prior cache check: 5-minute write $5.00 / read $0.20 per 1M; Batch API 50% discount.
- **Claude Sonnet 5.5** (`claude-sonnet-5-5`): input **$2.00**, output **$10.00**. Prior cache check: 5-minute write $2.50 / read $0.10 per 1M; Batch API 50% discount.
- **Claude Haiku 5.5** (`claude-haiku-5-5`): input **$0.10**, output **$0.50** for prompts ≤100K tokens. Prior cache check: 5-minute write $0.125 / read $0.01 per 1M; Batch API 50% discount.

The reviewed prior source indicated Batch and cache discounts stack. Confirm conditions and current rates in the linked provider documentation before treating a combined calculation as guaranteed.

## Google (Gemini)

Official AI Studio pricing: https://aistudio.google.com/docs/pricing — checked 2026-12-16.

- **Gemini 4 Carbon** (`gemini-4-carbon`): verified input **$4.00**, output **$20.00**; code matches.
- **Gemini 4 Hydrogen** (`gemini-4-hydrogen`): verified input **$1.50**, output **$7.50**; code matches.
- **Gemini 3.5 Flash-Lite** (`gemini-3.5-flash-lite`): code input **$0.30**, output **$2.50**; exact current official rate was not confirmed in the retrieved table.

Google's current behavior for these models is implicit caching; a repeated-prefix share does not guarantee a cache hit. The provider notes a Gemini 4 cache-write price change scheduled for **2027-01-12**. Do not apply a future price before its effective date. The code's per-model write/read cache rates and blanket 50% Batch discount have not been verified against current model-specific terms. Recheck caching eligibility, token rates, storage costs, and Batch pricing before using those values.

## Mistral AI

Official inference API pricing: https://docs.mistral.ai/inference/pricing/ — base rates checked 2026-12-16.

- **Mistral Large 4** (`mistral-large-4`): verified input **$0.70**, output **$2.10**; code matches. Code cache assumption: write $0.70 / read $0.07 per 1M; exact conditions and Batch stacking are not confirmed here.
- **Mistral Small 4** (`mistral-small-4`): verified input **$0.15**, output **$0.60**; code matches. Code marks caching unsupported, with unused fields set to write/read $0.15; its 50% Batch discount remains unverified here.
- **Ministral 3 (3B)** (`ministral-3-3b`): verified input **$0.10**, output **$0.10**; code matches. Code marks caching unsupported, with unused fields set to write/read $0.10; its 50% Batch discount remains unverified here.

Provider documentation includes caching and batch information; exact current model eligibility and combined terms should be confirmed before treating registry assumptions as provider-confirmed prices.

## DeepSeek

Official API pricing: https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16.

- **DeepSeek V4 Pro (peak)** (`deepseek-v4-pro`): peak input **$1.32**, output **$3.96**. Cache-hit input **$0.044**; automatic cache has no separate write surcharge. Off-peak effective rates are $0.66 / $1.98.
- **DeepSeek Flash (peak)** (`deepseek-flash`): peak input **$0.30**, output **$1.20**. Cache-hit input **$0.006**; automatic cache has no separate write surcharge. Code write fields equal standard input prices and are not an additional provider write charge.
- **DeepSeek Flash (off-peak schedule)** (`deepseek-flash-offpeak`): effective input **$0.15**, output **$0.60**; cache-hit input **$0.003**. This is the same model under a time-based price schedule, not a separate capability tier.

Off-peak rates apply during the provider's stated UTC windows (01:00–04:00 and 06:00–10:00, Monday–Friday). The current catalog assigns no separate Batch discount to these entries. Do not equate time-scheduled off-peak pricing with batch processing.

## Groq (Hosted Open-Weight Models)

Official model and pricing page: https://console.groq.com/docs/models — checked 2026-12-16. The separate `https://console.groq.com/docs/pricing` page returned 404 in the earlier review.

- **Qwen 3.8 27B on Groq** (`qwen/qwen3.8-27b`): code input **$0.80**, output **$4.00**; the exact entry/rates were **not confirmed** in the current fetched model table. Code cache fields are write/read $0.80, but the model is marked as not cache-supported; these are not verified cache prices.
- **GPT-OSS 120B on Groq** (`openai/gpt-oss-120b`): current official input **$0.33**, output **$0.71**; matches the current working-tree catalog.
- **GPT-OSS 20B on Groq** (`openai/gpt-oss-20b`): current official input **$0.17**, output **$0.36**; matches the current working-tree catalog.

Current fetched table lists Llama endpoints as Enterprise/contact-sales, not public per-token rates. The current catalog marks GPT-OSS caching unsupported and applies no Batch discount. **Qwen 3.8 27B and its $0.80/$4.00 catalog rates remain unverified** against the retrieved current table. The rate-card UI still calls the full 21-model list “Verified” despite these unresolved entries; do not treat that label as evidence.

## Together AI (Hosted Open-Weight Models)

Official serverless model catalog: https://docs.together.ai/docs/serverless/models — checked 2026-12-16. The current fetched table did not confirm the exact catalog entries below. Keep the existing IDs aligned with code, but treat the current registry prices as unresolved, not as verified provider rates.

- **Qwen 3.7 Max on Together** (`Qwen/Qwen3.7-Max`): code input **$2.50**, output **$7.50**; exact model/rates **not confirmed**.
- **Llama 3.3 70B Turbo on Together** (`meta-llama/Llama-3.3-70B-Instruct-Turbo`): code input **$1.04**, output **$1.04**; exact model/rates **not confirmed**.
- **Llama 3.1 8B Turbo on Together** (`meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo`): code input **$0.18**, output **$0.18**; exact model/rates **not confirmed**.

The current provider table includes other models, including Qwen3.5 9B at $0.17 / $0.25 and DeepSeek V4.1 Flash 1214 at $0.24 / $0.96, but they are not substitutes for the exact existing IDs. Do not silently substitute them. The code's Qwen cache assumption (write $2.50 / read $0.50), cache support flags, and zero Batch discounts are not confirmed by this current table.

## Runtime feed, cache, and status semantics

The application has `GET` and `POST /api/pricing` endpoints. A fresh process-local or Supabase `model_pricing` snapshot is reused for up to six hours. If it is stale or absent, the route fetches `https://openrouter.ai/api/v1/models`, merges nonzero input/output prices for catalog models with matching `openRouterId` values, and may update cache read/write prices and Batch discounts when corresponding feed IDs are configured. It then attempts to upsert the catalog snapshot. This is lazy, request-triggered refresh, not a scheduled job. The POST force-refresh path is limited to five requests per IP per hour. If refresh fails, the route serves a cached or bundled static catalog with a warning.

The merge marks a matched model `verified` and updates its check date even though the source is OpenRouter, not necessarily the upstream provider's own price sheet. Consequently, this UI status means “matched in the configured OpenRouter feed” and is not independent confirmation of provider billing terms. Unmatched IDs retain their bundled rate and status. OpenRouter's feed is an additional distributor source; it does not resolve the direct-provider uncertainties listed above.

## Meterline committed-capacity assumption

- **Meterline discount:** optional flat **20%** after the other optimization levers. This is an application assumption, not a provider API rate or verified customer contract. No public pricing source applies.
