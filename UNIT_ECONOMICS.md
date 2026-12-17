# Unit Economics (`UNIT_ECONOMICS.md`)

## Status and source of figures

This is an input template, not a financial forecast. No verified Meterline price list, wholesale costs, gross margin, retention, customer count, CAC, contract value, cloud bill, or conversion data was provided. Prior concrete customer, margin, CAC, funnel, and ARR figures were unsupported and have been removed rather than presented as facts.

The application code contains an estimated **$0.015 intake reservation per request**, a configured **$4.80/day** Gemini spend ceiling, and a **$0.02 spot-check reservation**. These are engineering guard assumptions, not measured provider charges. Configured Supabase uses atomic Postgres RPCs; local non-Vercel execution without Supabase uses process-local state, and Vercel fails closed without Supabase. The project owner reports deployment, but production Supabase configuration/migration status was not independently verified. These reservations are not a production spend audit; see `ARCHITECTURE.md`.

The optional 20% Meterline discount in the calculator is an assignment/product assumption. It does not establish an available contract, customer savings, provider rate, or Meterline margin. The owner reports deployment, but no production hosting/database bills or independently verified deployed configuration are available in this repository.

## Inputs required

| Input | Current evidence |
| --- | --- |
| Meterline customer price / committed-capacity terms | TBD — confirm with Meterline; no contract or public price source supplied. |
| Provider wholesale price and routing costs | TBD — supplier/finance evidence required. |
| Average customer monthly routed spend | TBD — no customer data supplied. |
| Gross margin after provider and operating costs | TBD — requires verified price/cost inputs. |
| Retention, churn, expansion, and lifetime | TBD — requires cohort data; no customers documented. |
| Acquisition channel spend and conversion | TBD — no campaigns or funnel results documented. |
| Hosting, database, email, and support costs | TBD — no production bills supplied. |
| User conversion and sales cycle | TBD — no verified interviews, leads, or sales data supplied. |

## Calculation template

Once inputs are verified, calculate rather than assume:

- **Annual contract value:** monthly recurring revenue × 12.
- **Annual gross profit:** annual recurring revenue × gross-margin rate.
- **Gross-profit LTV:** annual gross profit × observed customer lifetime in years.
- **CAC by channel:** channel-attributable acquisition and sales costs ÷ new paying customers attributed to that channel.
- **LTV:CAC:** gross-profit LTV ÷ CAC, with cohort, time window, and uncertainty stated.
- **Payback period:** CAC ÷ monthly gross profit per customer.

No values can be responsibly computed from the available evidence. Do not use prior scenario assumptions as external claims.

## What must be measured before a forecast

Collect approved customer discovery evidence, valid provider/Meterline commercial terms, actual product costs, and instrumented funnel/cohort data. Keep calculated savings estimates separate from realized customer savings.
