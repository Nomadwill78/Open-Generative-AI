# Sprint 4D: Guided Campaign Production Kit

**Project:** Nomad Creative Studio, isolated development sandbox `srybidmpvzgddjvcxugz`.
**Release status:** Draft PR #4 only. No production changes, purchases, customer billing, email/social publishing or paid AI requests.

## Outcome

A customer creates a private campaign brief at `/campaigns`. The customer then opens **Production Kit** at `/campaigns/kit?campaign_id=<brief-id>`. A local deterministic generator turns the saved brief into eight *draft* deliverable specifications, which can be saved, edited and marked for review.

The eight items are:
1. Launch social caption
2. Follow-up / engagement social caption
3. Paid-ad copy draft (not published)
4. Campaign hero-image production brief (no image is generated)
5. Supporting-image production brief (no image is generated)
6. 15-second short-video storyboard (no video is generated)
7. Outreach email draft (not sent)
8. Two-week publishing and review calendar (no scheduling action is performed)

Templates cover small businesses, nonprofits and music releases. Drafts reuse only the saved title, audience, objective, message, CTA, tone and channels. They explicitly ask for verification of claims and media rights and avoid fabricated testimonials or statistics. These drafts are original rule-based templates, not outputs of an AI model.

## Files

- `lib/generation/campaign-production-kit.mjs`: pure zero-network original drafting logic.
- `db/generation/sprint-04d-production-kits.sql`: owner-scoped deliverable records and atomic idempotent seed RPC.
- `app/campaigns/kit/page.js`: editable private draft cards, review status and stale source warning.
- `app/campaigns/kit/actions.js`: signed-in sandbox-only initialize and update actions.
- `app/campaigns/page.js`: link to each brief's kit.
- `tests/nomadProductionKit.test.mjs`: deterministic output, template safety and privilege tests.

## Guardrails

- The feature is enabled only in the Vercel `preview` environment when `NOMAD_MOCK_DATABASE_REF` and `NOMAD_SUPABASE_URL` match the isolated sandbox project.
- Every database read and update is signed into Supabase and owner-filtered. RLS enforces `auth.uid()=user_id`.
- Asset table has an immutable compound owner foreign key `(campaign_id,user_id)`, eight fixed slots, and unique `(campaign_id,asset_key)`.
- Initialization RPC uses caller JWT and checks ownership, eight allowable slots, payload fields and limits before committing all eight. Repeating the same request does not overwrite previously edited drafts.
- Customers can update only asset body and review status, not ownership, associated campaign, asset type, or source timestamp.
- Edits to a source brief are detected as stale by the UI; existing asset edits are preserved.
- No connected generation services, publishing APIs or customer wallet operations in this workflow.
- The **$10 total supplier pilot limit** remains unchanged with spending and real generation disabled.

## Verification

Postgres `BEGIN ... ROLLBACK` test in the sandbox confirmed eight-row initialization, replay idempotency, rejection of invalid payload, owner read and cross-owner denial of reads and updates. No test records persist. Unit tests validate all eight deliverables and their sector-specific editorial cautions.

## Next development targets

1. Add a reusable brand profile (logo, colors, voice rules, approved links and licensing notes).
2. Introduce versioned editorial reviews and explicit approval requirements before publish.
3. Introduce one-click export of reviewed copy and calendar as files or data, without sending messages.
4. Only after separate authorization and verified provider-side hard caps, add real media production behind supplier reservations and receipt reconciliation.
