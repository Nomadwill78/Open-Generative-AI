# Sprint 4F: Brand Kit Designer, Creative Review Center and Campaign Export Center

**Status:** Development Preview only, draft PR #4. Isolated Supabase sandbox `srybidmpvzgddjvcxugz` only.  
**Business guardrails:** Lifetime Google+fal supplier pilot ceiling **$10.00**; recorded paid supplier spend $0; `spending_authorized=false`, `generation_enabled=false`; no live AI generation, customer billing, publishing or production deployment.

## Feature 1. Brand Kit Designer

Route `/brands/kit?brand_id=<brand-id>`, linked from Brand Library.

- Owner-editable design presets: Minimal, Editorial and Bold Impact.
- Composition: 1:1 square, 4:5 portrait and 16:9 landscape.
- CTA styling: Square, Rounded or Pill. Background: Solid, Soft or Contrast.
- Primary and alternate approved logo selection from private, owned Brand Library. No arbitrary URL/image references. The light and dark preview switch only renders the explicitly assigned variant on its intended surface; it does not substitute an unsuitable mark.
- A responsive live UI preview renders brand colors, typography suggestions and a demo CTA locally without model calls or design file generation.
- Settings saved in `public.nomad_brand_design_kits` via `public.nomad_save_brand_design`, an authenticated, owner-checking PostgreSQL function that verifies active owned logo assets.
- No customer direct insert/update grant on design kit table. RLS restricts reads. Owner and cross-user SQL tests passed.
- Future campaign production-kit drafts include the selected preset, layout, background, CTA style and approved brand direction.
- Design-kit version timestamp is recorded at initial asset creation; users receive a stale-source warning if design choices change while drafts are under review.

## Feature 2. Creative Review & Approval Center

Route `/campaigns/review`, linked from Campaign Workspace, Account and Production Kit.

- Overview of draft, in-review and approved items across the signed-in customer's campaigns, with status filters.
- Per-deliverable save, submit for review, comment, request changes, approve and reopen actions remain in `/campaigns/kit`.
- Revisions and decisions stored in private append-only `nomad_asset_versions` and `nomad_asset_review_notes`. Current `version_no` is on the item.
- Enforced editorial state transitions: Draft -> Review -> Approved; Review -> Draft (feedback); Approved -> Draft (reopen with reason). Approved copy cannot be edited until reopened.
- Owner approvals cannot alter submitted text while accepting it. Comments are stored without modifying the current version. Direct owner REST PATCH on asset body/status is revoked.
- All revision mutations pass `public.nomad_change_asset`, a definer function that requires `auth.uid()`, exact asset and campaign ownership and a row lock.
- Database SQL acceptance tests, wrapped in `BEGIN/ROLLBACK`, passed: seed versions, direct update denial, comments, review, approval guard, correction, reapproval and post-approval edit refusal.
- This is **single-owner editorial signoff** in this phase. Inviting independent external approvers, notifications and multi-role approval are future work.

## Feature 3. Campaign Export Center

Route `/campaigns/export?campaign_id=<campaign-id>`, linked from the Production Kit and Review Center.

The private GET endpoint `/api/campaign-exports/[id]?format=pdf|csv|json|zip` offers:
- A multi-page, text-based **PDF summary** with campaign context and all approved copy.
- A UTF-8, Excel-compatible **CSV schedule**, escaping spreadsheet formula syntax.
- A structured **JSON manifest** for internal reuse.
- A **ZIP package** containing the PDF, CSV, JSON, eight individual copy drafts and up to six private authorized/owned/licensed brand reference files, prioritized by selected primary and alternate logos. Assigned logo variants use `brand-references/logo-primary-light.jpg` and `brand-references/logo-alternate-dark.jpg` (or matching supported image extension); ZIP sizes are capped at approximately 18 MiB.

**Critical approval gate:** All eight fixed deliverable slots must be present, each marked `approved`, and each must have a recorded revision version greater than 1. Incomplete or unapproved kits fail closed with HTTP 409. Downloads require a signed-in, verified owner. They use `Cache-Control: private, no-store` and attachment disposition. The backend accesses any brand references only through the owner's JWT and private Storage API. Nothing is sent, posted, bought or deployed to outside providers.

The PDF is intentionally lightweight and uses Helvetica with ASCII transliteration for unusual Unicode characters. UTF-8 text is preserved in the JSON, CSV and ZIP text drafts. The ZIP generator uses Node's built-in deflate and validates names, duplicate paths, entry count and size. No external archive library or runtime network dependency was added.

## Files changed

- `db/generation/sprint-04f-brand-designer.sql`
- `db/generation/sprint-04f-creative-reviews.sql`
- `db/generation/sprint-04f-design-kit-snapshot.sql`
- `lib/generation/brand-design.mjs`
- `lib/generation/campaign-production-kit.mjs`
- `lib/generation/campaign-export.mjs`
- `app/brands/kit/BrandDesigner.js`, `page.js`, `actions.js`
- `app/campaigns/review/page.js`
- `app/campaigns/kit/page.js`, `actions.js`
- `app/campaigns/export/page.js`
- `app/api/campaign-exports/[id]/route.js`
- Associated navigation links from Brand Library, Account and Campaign Workspace.
- `tests/nomadStudioCommercialWorkflow.test.mjs`

## Tests and acceptance

- Owner-created brand kit and cross-owner denial: passed in sandbox with transaction rollback.
- Owner-only review, immutable history, feedback, review transitions and direct mutation denial: passed in sandbox with transaction rollback.
- Preview CI: must pass tests and Next.js application build on the latest commit.
- Browser sign-in acceptance test remains necessary: choose brand logo, preview layout, save, review eight briefs, download all four formats and verify account isolation. This requires a signed-in test account and must not be claimed from backend-only checks.
- A production launch, supplier credit purchase or live generation still requires separate explicit approval.

## Known MVP limitations

- A review is signed off by the content owner, not by a separate client with a new role.
- Export ZIP limits included brand references to six files and 18 MiB total; larger libraries remain separately accessible in the private Brand Library.
- Revisions are immutable in application grants but do not yet have administrator-only legal retention/hold policies.
- Brand settings and linked references are not copied as final visual templates. Visual rendering beyond the designer demo requires a later graphics layout stage.
- No content is automatically published, scheduled or emailed.

## Nomad Consulting logo integration acceptance

- Official supplied references: navy-on-white compass mark for light layouts; white-on-navy compass mark for dark layouts. Both are distinct assets, not dynamically recolored copies.
- Upload of source JPGs still requires authenticated brand-owner session via `/brands`; no account storage upload or user authorization has been simulated.
- Assign both uploaded assets in `/brands/kit`, then preview each surface. Missing alternate selection intentionally shows the brand-name fallback rather than a potentially invisible mark.
- Approved campaign ZIP packages provide recognizable role-specific file names. Individual PDF summaries remain text-based and do not falsely imply that branded artwork has been rendered into PDF or social media files.
- `tests/nomadStudioCommercialWorkflow.test.mjs` covers light/dark match selection and ZIP role naming. CI and signed-in browser acceptance should be assessed separately.
