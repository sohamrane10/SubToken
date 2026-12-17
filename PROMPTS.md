# LLM Prompts & Output Schema (`PROMPTS.md`)

SubToken calls Google Gemini for plain-English workload extraction (`POST /api/intake`) and for an optional prompt comparison (`POST /api/spot-check`). The deterministic cost engine does not ask an LLM to calculate prices or savings.

## 1. Plain-English intake system prompt

Defined in `src/lib/gemini/intake.ts` as `INTAKE_SYSTEM_PROMPT`. The provider/model directory is interpolated from the current `MODEL_CATALOG` at runtime.

```text
You extract structured LLM API workload lines from a user's plain-English description.
Return ONLY valid JSON matching the schema. Never calculate prices or savings.

Available provider:modelId options:
<MODEL_CATALOG formatted as provider:id (name, modelClass)>

Mapping & inference rules:
1. Split distinct workflows into separate workload lines.
2. Map vague model mentions to the closest current model in the catalog.
3. When a number or setting is omitted, estimate it conservatively and include that field name in inferredFields. Example defaults are specified for long-prompt support chat and nightly classification/tagging.
4. If quality is unspecified, default by task type (good_enough for chat/RAG/code/agentic; cheapest_that_works for classification/summarisation).
5. Include every estimated field in inferredFields.
```

The source contains explicit provider/model mapping examples and token/share estimates; see `src/lib/gemini/intake.ts` for the maintained prompt. Model output is treated as untrusted input and parsed/normalized before it is returned. The UI shows inferred badges and asks the user to review, but it does not enforce a separate acknowledgement before calculation.

## 2. Request bounds and schema validation

- Intake request description: 5–1,500 trimmed characters (`IntakeRequestSchema`).
- Gemini response: JSON MIME type, structured response schema, temperature `0.1`, output maximum 1,200 tokens, 8-second abort timeout.
- Response parsing: `IntakeResponseSchema` validates lines, fields and ranges; `parseAndNormalizeIntakeJson` maps unknown model IDs to a provider fallback and marks the model field inferred.
- Workload calculation: `WorkloadPortfolioSchema` validates submitted/manual fields independently.

The current Gemini `responseJsonSchema` includes the catalog's model-ID enum as well as structural definitions. Zod validation and normalization still run afterward. Do not describe the Gemini schema as containing only compact enums.

## 3. Local input and upload validation

`src/lib/import/input-validators.ts` sanitizes C0 control characters from text inputs and clamps integer values to their UI bounds. CSV import accepts `.csv` files up to 512 KB with an allowed or empty MIME type, then rejects content that appears binary rather than plain text. These checks are client-side input hygiene; they do not prove a file is a valid provider export or replace server-side authorization and schema validation. The project owner reports deployment, but the live URL/version and deployed validator behavior are not independently verified.

## 4. Spot-check behavior and limits

`POST /api/spot-check` sends the same user prompt through two Gemini model configurations and returns output text, latency, token counts, and Jaccard keyword overlap. It does **not** call the user's selected OpenAI, Anthropic, or other native model endpoint. A matching overlap score does not establish semantic quality or production equivalence. Limits are 600 prompt characters, 220 generated tokens per side, 10 seconds per side, 3 requests/IP/hour, and a $0.02 estimated reservation per run.

## 5. Historical prompt-debugging notes

Earlier documentation described a Gemini schema-state error and model availability failures as historical tests. The repository does not include request logs or test fixtures proving those live incidents. Treat the incident narrative as **unverified** until the user supplies evidence; the current implementation can be described from source as above, but this file does not present an unsupported debugging story as fact.
