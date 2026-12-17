# Product Metrics (`METRICS.md`)

## Status

These are proposed metrics, not collected results. No product analytics/event instrumentation or measured funnel data was found in the repository. The project owner reports deployment, but the canonical URL and production analytics configuration are not available to verify. No current visitor, calculation, report-save, lead, referral, or call-booking count is available.

## Candidate north-star metric

**Qualified report saves per measurement period:** reports with estimated monthly savings above a threshold chosen by the product owner, for which the visitor submits a valid email and explicitly requests the relevant follow-up.

The prior `$1,000/month` threshold was a product assumption, not validated evidence of lead quality or user value. Decide the threshold and period only after interviewing target users and validating the sales handoff.

## Candidate funnel measures

1. **Intake-to-calculation completion:** number of validated calculations divided by unique workload-intake starts, segmented by manual entry, CSV import, preset, and AI extraction.
2. **Inference correction rate:** inferred fields changed before calculation divided by inferred fields shown. Current UI shows inferred badges but does not enforce acknowledgement; no event currently tracks edits.
3. **Result-to-save rate:** report saves divided by completed calculations, with consent and lead classification handled clearly.
4. **Share usage:** public report views/referrals per saved report, only after filtering out internal and automated traffic.
5. **Spot-check use:** attempts and failures; do not treat Jaccard overlap as verified quality or equivalence.

## Instrumentation proposal

If analytics is introduced, define data minimization, consent, retention, and event schemas before implementation. Candidate events are `intake_submitted`, `calculation_completed`, `report_saved`, and `public_report_viewed`. Avoid logging raw prompts, emails, company names, or workload text in analytics. None of these events is currently implemented.

## Pivot criteria

**TBD — user input required.** Select an observation window and thresholds after initial customer discovery and a decision about the primary product outcome. The prior `>500 calculations in 14 days` / `<4% save` rule was not supported by observed usage and is not retained as a decision rule.
