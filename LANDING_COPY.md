# Landing Page Copy (`LANDING_COPY.md`)

**Status:** Proposed copy. The currently committed home-page FAQ still contains broader privacy and pricing/benchmark claims than this evidence supports. Update the app copy before public launch; this document does not change application code.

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

   Manual calculation and CSV parsing run in the browser; draft values are kept in browser local storage. If you request plain-English extraction or a live prompt spot-check, that text is sent to SubToken's server and then to Google Gemini. If you choose to save a report, workload fields and lead details are sent to the server. Configured deployments store report and lead data separately in Supabase; local fallback storage is not durable.

2. **Does a public report contain personal data?**

   Email and company fields are stored separately and are not selected by the public-report route. Workload lines and labels are included in the public report and are not comprehensively scanned or scrubbed for personal data. Do not include secrets, customer data, or sensitive identifiers in workload descriptions or labels.

3. **How accurate are the estimates?**

   Cost arithmetic is deterministic for the prices and assumptions in the catalog. Some catalog prices are unresolved or conflict with current provider pages, and several quality scores are not sourced. Cache hits, routing shares, batch eligibility, and the optional Meterline discount are assumptions. Review `PRICING_SOURCES.md` and `MODEL_TIERS.md`; results are estimates, not a quote or a guarantee of savings.

4. **Do I need an account or API key?**

   The visitor does not enter a key or create an account to calculate manually. Plain-English extraction and prompt spot-check require a Gemini key configured by the service operator. Saving a report asks for an email address.

5. **What does the live prompt comparison prove?**

   It shows two Gemini outputs and simple latency/keyword-overlap measurements. It does not call your selected native provider models and does not prove that replacing one model preserves production quality. Test representative prompts in your own evaluation setup before switching.

## Launch copy checks

- Remove or correct the current in-app statement that no workload data leaves the browser unless the user saves a report.
- Do not say every rate is verified or every tier placement has a benchmark.
- Do not imply inferred fields must be reviewed before calculation unless the UI enforces that requirement.
- Remove all fictional/mock testimonial text from public-facing content.
