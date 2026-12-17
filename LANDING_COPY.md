# Landing Page Copy (`LANDING_COPY.md`)

**Status:** Proposed, evidence-bounded copy; this document does not change application code. The current repository FAQ now describes local storage, Gemini data flows, and public report-label exposure, but its rate-provenance language can imply provider verification when a matched OpenRouter feed entry is only aggregator evidence. It also says inferred fields are reviewed “before math runs,” while the interface does not require an acknowledgement step. The owner reports deployment, but the URL and deployed version are not available to confirm which copy is live.

## Hero headline

**Estimate what your LLM workload could cost.**

## Subheadline

Compare model and workload cost scenarios using a deterministic calculator, editable assumptions, and provider rates with their verification limits clearly shown.

## Primary actions

- **AI intake:** `Extract Workload Fields`
- **Manual entry:** `Enter manually instead`
- **Calculation:** `Calculate Cost Breakdown`
- **Save/share:** `Email & Generate Shareable Link`
- **Prompt comparison:** `Compare [current model] vs [recommended model]`

## Social proof

**No verified testimonials or customer results are available. Do not publish invented or mocked quotes.** Add only a real, permissioned quote with attribution approved by its author.

## FAQ draft

1. **What information is sent to a service?**

   Manual calculation and CSV parsing run in the browser; draft values are kept in browser local storage. If you request plain-English extraction or a live prompt spot-check, that text is sent to SubToken's server and then to Google Gemini. If you choose to save a report, workload fields and lead details are sent to the server. Configured environments store report and lead data separately in Supabase; local fallback storage is not durable. Production configuration for the owner-reported deployment is not independently verified.

2. **Does a public report contain personal data?**

   Email and company fields are stored separately and are not selected by the public-report route. Workload lines and labels are included in the public report and are not comprehensively scanned or scrubbed for personal data. Do not include secrets, customer data, or sensitive identifiers in workload descriptions or labels.

3. **How accurate are the estimates?**

   Cost arithmetic is deterministic for the prices and assumptions loaded into the catalog. Some rates are dynamic OpenRouter feed values, some exact model/rate entries remain unresolved, and several quality scores are not sourced. A `Verified` badge for a feed-matched rate is not proof of direct provider-sheet confirmation. Cache hits, routing shares, batch eligibility, and the optional Meterline discount are assumptions. Review `PRICING_SOURCES.md` and `MODEL_TIERS.md`; results are estimates, not a quote or a guarantee of savings.

4. **Do I need an account or API key?**

   The visitor does not enter a key or create an account to calculate manually. Plain-English extraction and prompt spot-check require a Gemini key configured by the service operator. Saving a report asks for an email address. Availability on the reported deployment depends on its unverified configuration.

5. **What does the live prompt comparison prove?**

   It shows two Gemini outputs and simple latency/keyword-overlap measurements. It does not call your selected native provider models and does not prove that replacing one model preserves production quality. Test representative prompts in your own evaluation setup before switching.

## Launch copy checks

- Clarify that workload text also leaves the browser when AI intake or prompt spot-check is used, not only when a report is saved.
- Describe the OpenRouter feed as a rate source and distinguish it from direct provider-source verification; do not imply every rate is provider-verified or every tier has a benchmark.
- Do not imply inferred fields must be reviewed before calculation unless the UI enforces that requirement.
- Remove all fictional/mock testimonial text from public-facing content.
