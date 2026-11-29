# Sprint 4B: Google + fal preparation, $10 maximum total supplier exposure

**Prepared November 29, 2026. Status: isolated sandbox implementation, zero paid generation.**
**No live supplier calls, purchases, production deployments, Stripe charges or PR merges authorized.**

## Scope and readiness

- Sandbox Supabase project: `srybidmpvzgddjvcxugz`; live customer DB is `raqcqstsqphemgldkwbv` and remains untouched.
- Gemini `GEMINI_API_KEY` and fal `FAL_KEY` were **present** in the isolated Edge Function runtime at the latest no-spend presence diagnostic. Values were never printed or checked against the providers; **presence does not establish validity**.
- Owner-approved November 25 retail rate card stays unchanged. The quoted supplier base rates and model IDs must be reverified with the vendor before launch, including taxes, input tokens and output media quality.
- Budget: **$10 USD total across all vendors**, reduced from $12 on November 29, 2026. No automatic top-ups, renewals, monthly reset or approval to place a purchase.
- Runtime toggles: `SUPPLIER_SPENDING_AUTHORIZED=false`, `REAL_PROVIDER_USAGE_ENABLED=false`. Existing sandbox budget row `spending_authorized=false, generation_enabled=false`.
- No new function that calls Google or fal was deployed. The existing `nomad-mock-generation` remains the only generation gateway and it creates **no media**.

## Implemented USD reservation and receipt accounting

Migrations:
- `db/generation/sprint-04b-supplier-commitments.sql`: private supplier reservations and audit events, singleton row lock, `cash_outlay_cents + unpaid_supplier_liability_cents + reserved_supplier_cents <= 1000`, service-only RPC, repeat-request and account-ownership protection.
- `db/generation/sprint-04b-revise-10-dollar-cap.sql`: the authoritative November 29 override, reducing the earlier $12 migration constraint to $10, limiting one reservation to $10, and lowering the alert threshold to $7.50. Historical migrations remain immutable.
- `db/generation/sprint-04b-supplier-auth-guard.sql`: a restricted private auth check instead of granting the service role access to the entire Supabase `auth.users` table.
- `db/generation/sprint-04b-offline-settlement.sql`: allow previously reserved jobs to be reconciled or refunded after the kill switch closes; no NEW reservations while disabled.
- `db/generation/sprint-04b-supplier-monitoring.sql`: five-minute internal cron; alerts on total exposure at or above $7.50 (75%) and reservations older than 45 minutes. These appear in existing `nomad_ops.alerts` where the hourly ChatGPT condition-watch can discover them.

Only `google` image and `fal` video tiers from the approved catalog are allowed by the database reserve RPC; Runway and unknown models are explicitly excluded. The business-approved customer-credit rates have NOT been applied to live billing.

Server-side planning:
- `lib/generation/supplier-pilot-planner.mjs`: maps approved tiers to provider model IDs, computes proposed supplier ceiling, hashes the prompt and rejects unsupported/mismatched suppliers.
- `dispatchSupplierPilot` is **intentionally nonfunctional and always throws**; it has no HTTP request path or ability to spend money.

## Test evidence

- Sandbox `BEGIN ... ROLLBACK` transactional tests passed:
  - default disabled switch rejects admission;
  - one reservation records one debit of the *internal exposure allowance* and idempotent replays record no extra debit;
  - success settles a supplier receipt into unpaid liability;
  - failed request with zero charge releases exposure;
  - a request larger than remaining $10 is rejected;
  - request-key conflicts and non-allowlisted providers are rejected;
  - existing reservations can settle after spending is disabled, while new reservations stay blocked;
  - a synthetic $7.50 exposure generates a warning and is rolled back; the $10 reservation ceiling was also verified with a one-cent overage rejection.
- After testing: `nomad_ops.supplier_reservations` and `supplier_reservation_events` contain **zero persisted pilot records**, budget counters are zero, and the paid toggles remain off.
- CI test: `tests/nomadSupplierPilot.test.mjs` checks hard-disabled dispatch, approved quote envelopes, database migration guards and monitoring configuration.
- User and anonymous database roles cannot select private supplier reservations or invoke the privileged RPC.

## Important limitation: This is NOT a fully wired provider spending governor

The budget reservation system controls **our database's accounting and admission**. It cannot stop a provider from externally charging more than its estimate, billing a failed job, rounding billing duration up, or retrying without our knowledge.

Before any real provider request can be authorized, all these gates remain REQUIRED:

1. Confirm the **actual vendor quote / maximum billable units** for a specific model, output duration, resolution and inputs. Disable unexpected tools, search grounding and automatic retries.
2. Configure **provider-side hard prepaid/lockout or spend controls**, ensure no overdraft or automatic reload, and check the maximum combined provider deposits remain at or below $10. Google and fal charges must be reconciled with receipts.
3. Decide how to count prepaid balances without double-counting their later consumption; the existing conservation rule is **intentionally conservative** and cannot efficiently spend a fully prepaid $10 balance until prepaid accounting is upgraded.
4. Build an isolated service worker that authenticates user JWTs, verifies spend permission, reserves maximum USD exposure atomically before provider submission, securely uses keys in Edge Functions only and handles asynchronous status, timeouts and idempotent callbacks.
5. Implement a supplier **pending/unknown** state so network failures do not cause blind retries or premature customer refunds. Manual reconciliation must be possible on vendor overages, provider-billed failures and disappeared jobs.
6. Verify output safety, vendor licensing, private media retention/storage, lossless invoice matching and customer consent to exact credit costs.
7. Obtain a separate explicit instruction authorizing **specific provider top-ups** (e.g., $5 Google and $7 fal only if minimums permit). Current business budget approval **does not** allow purchases.
8. Obtain separate explicit go-live authorization before production billing, deployment or paid generation.

## Provider references (no API calls were made)

- Google Gemini image model names and published token pricing: https://ai.google.dev/gemini-api/docs/pricing
- Google Cloud Gemini API spend caps: https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps
- fal H3 Max Turbo text-to-video API and queue semantics: https://fal.ai/models/minimax/h3-max-turbo/text-to-video/api
- fal FAQ on prepaid lockout, potentially billable client-side failures, media and output URLs: https://fal.ai/docs/documentation/model-apis/faq
