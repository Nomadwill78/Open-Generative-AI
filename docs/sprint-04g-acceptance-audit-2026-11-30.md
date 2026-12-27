# Nomad Creative Studio Sprint 4G: Acceptance and Release Gate Audit

**Audit date:** 2026-11-30  
**Environment:** Isolated Vercel Preview, Supabase project `srybidmpvzgddjvcxugz`  
**PR:** #4 (`nomad/sprint-04-guardrails-provider-evaluation`)  
**Decision:** **CONDITIONAL PASS for static/database checks; RELEASE HOLD pending signed-in browser evidence and security follow-up.**

## Verified evidence

| Acceptance criterion | Status | Evidence |
|---|---|---|
| Latest implementation compiles and automated checks pass | PASS | GitHub Actions latest checked commit `f473c4cc76b7e55d2348d336a6b94b8c307f2677`, completed success before this report |
| Sandbox brand persisted | PASS (database) | One profile `Nomad Consulting PR4 QA` |
| Two official-logo slots populated | PASS (database) | Two active, owned JPEG logo records, each with an associated object in private `nomad-brand-assets` bucket |
| Brand Kit saves two distinct logo choices | PASS (database) | One saved design kit with both distinct logo IDs; primary points to “Nomad logo A” and alternate to “Nomad logo B” |
| Campaign and all eight deliverables persisted | PASS (database) | One campaign, eight unique asset slots |
| Revision and approval history | PASS (database) | 29 revision rows, 22 review-note rows; all eight deliverables approved, seven at version 3 and one at version 8 |
| Export approval preconditions | PASS (database) | All eight slots approved with version numbers > 1; code includes `requireApprovedCampaign` fail-closed check |
| Owner association of brand assets | PASS (database) | 2 matching owner associations; 0 mismatches |
| Campaign asset-owner association | PASS (database) | 0 mismatches |
| Storage integrity of asset references | PASS (metadata) | Two private storage objects and zero unmatched asset paths; content bytes not independently downloaded |
| Database RLS enabled | PASS (configuration) | All seven feature tables have policies; 1-4 policies each as configured |
| Development/production database separation | PASS (configuration) | Independent Supabase projects; seven newer feature tables absent from customer database `raqcqstsqphemgldkwbv` |
| Sprint 4 environment isolation | PASS (configuration) | `NOMAD_*` Sprint 4 env entries are Preview-branch scoped; none of the inspected `NOMAD_*` entries target Production |
| Vercel production promotion | PASS (not promoted) | Project reports `live:false`, current deployment is Preview |
| Four pull requests preserved | PASS | PR #1-4 open and unmerged; stacked foundation -> commerce -> gateway -> Sprint 4 |
| Supplier budget | PASS | `total_cash_ceiling_cents=1000`, `cash_outlay_cents=0`, `unpaid_supplier_liability_cents=0`, `reserved_supplier_cents=0`, `spending_authorized=false`, `generation_enabled=false` |

## Not yet verified in a customer-authenticated browser

These steps were **not** simulated through privileged database credentials:

1. Login in a real browser to the protected Preview as account A, upload/re-download the actual two provided JPGs, and visually inspect both light and dark previews.
2. Reload Brand Kit Designer and verify saved settings persist under the signed-in session.
3. Exercise draft -> review -> approved transitions in the browser, including invalid transitions and revision/reopen behavior.
4. Download PDF, CSV, JSON, and ZIP through the owner's signed-in browser session; inspect bytes, filenames, and both logo files in ZIP.
5. Sign in as an independent account B and confirm that direct requests for account A's brand/asset/campaign/export URLs are rejected. Then confirm account A still succeeds.
6. Confirm account-specific error behavior for expired sessions and unauthorized exports. A read-only deployment fetch displayed sign-in requirements, but did not authenticate as either customer.

**Do not mark any of these six checks PASS until captured HTTP/UI evidence exists.** The sandbox currently has four Auth users, but database user existence alone does not provide an interactive authenticated session.

## Security advisor follow-up

Supabase security advisor returns:
- WARN `authenticated_security_definer_function_executable` (three notices). Review intentional owner-checked RPC grants and revoke any unintended executable privilege. [Remediation](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)
- WARN `auth_leaked_password_protection` (one notice). Enable leaked-password protection where available and verify customer login compatibility. [Remediation](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)
- INFO `rls_enabled_no_policy` (eight notices). Confirm these are intentionally private, noncustomer tables. [Remediation](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)

No advisor configuration was modified in this audit.

## Commerce/supplier release gate review

- Stripe test-mode validation and authenticated webhook/credit-ledger testing are distinct from any permission to charge customers in live mode.
- Pilot spending cap is **$10 lifetime total**, not an authorization to spend. No supplier reservations/spend.
- Production supplier calls must remain disabled until provider-side prepaid limits, final quote envelopes, reconciliation of ambiguous failures, callback idempotency, consumer content/safety and storage policies, and separate written approval are complete.
- Existing code's `dispatchSupplierPilot` remains intentionally nonfunctional, and the mock workflow does not produce paid media.

## Release disposition

**Sprint 4G remains BLOCKED for a complete authenticated E2E signoff**, despite passing automated CI and confirmed sandbox persistence. This is not a defect claim; it is a missing evidence claim.

**No merge, production deployment, live billing, real supplier generation, supplier purchase, or budget change is authorized.**

For final signoff, attach authenticated browser screenshots/recordings, request/response codes, export samples (without secrets), and account-A/account-B isolation evidence. Update the checklist with actual results; rerun CI on any subsequent code changes.
