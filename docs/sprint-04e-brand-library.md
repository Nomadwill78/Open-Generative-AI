# Sprint 4E: Brand Profiles and Private Creative Asset Management

**Workspace:** `/brands` in the Nomad Creative Studio isolated Vercel Preview.  
**Sandbox Supabase:** `srybidmpvzgddjvcxugz`.  
**Status:** Development-only, draft PR #4. No production deployment, supplier purchases, real AI generation, customer billing, publishing or asset-sharing endpoints.

## What is implemented

### Brand profiles
- Create, revisit, update and archive private brand records.
- Brand name, tagline, primary/secondary/accent HEX colors, typography, voice, intended audience, approved messaging, phrases to avoid, visual guidelines and an optional approved HTTPS website.
- Each profile belongs to one verified Supabase Auth customer.
- Campaign briefs can now select an active brand from their own account; an archived existing brand can be displayed without being silently reassigned.
- Future draft production kits incorporate selected palette, voice, claims, prohibited phrasing, typography and visual directions into the locally composed drafts.
- A source-brand version timestamp is captured when the kit is initialized; users see a warning if a source brand or campaign brief changes without overwriting edited drafts.

### Creative asset management
- An isolated **private** Supabase Storage bucket: `nomad-brand-assets`, with a 5 MiB maximum per object.
- Supported upload formats: JPEG, PNG, WebP and PDF (PDF downloaded as an attachment, not embedded in the app).
- The server inspects file signature bytes, refuses mismatched MIME metadata and unsupported file formats, and uses new random IDs for object paths.
- Strong user-path and Supabase Storage RLS ensure each customer's objects are private.
- Uploads require the user to affirm ownership, a license, or permission to use the content; this is attestation, not third-party rights verification.
- Reusable asset metadata: title, type, rights basis, notes, up to eight tags, active/archived status, and brand association.
- Users can view images, download PDFs, update labels, archive or restore items and permanently delete their own file.
- Each active brand holds at most 40 files; this is checked under a row lock to prevent simultaneous inserts bypassing the limit.
- The campaign production kit can show the selected brand's private reference assets.

### Storage and security
- Never expose Supabase service-role credentials or direct shareable asset URLs. Browsing media uses `/api/brand-assets/[id]`, which verifies current session and row ownership before fetching the object with the user's JWT.
- Supabase bucket and `storage.objects` policies reject anonymous public access.
- Paths are strictly `<authenticated-user-uuid>/<random-asset-uuid>.<allowed extension>`, and uploads are non-upserting.
- The server rejects cross-origin upload forms, files above 5 MiB, mismatched file signatures and missing rights acknowledgement.
- Actual storage changes use Storage REST APIs, never direct DML on `storage.objects`.
- A failed metadata save attempts to remove the uploaded object.
- Customer role cannot change a record's immutable `user_id`, `brand_id`, `storage_path`, `mime_type` or `rights` after upload.
- RLS enforces owner-only brand/asset records, with a composite foreign key disallowing cross-account attachment to campaigns.
- Archive avoids deletion; permanently removing an asset deletes the storage object and then the associated metadata. An interrupted delete could require manual orphan cleanup; additional observability is a subsequent hardening item.

### Implementation map
- `db/generation/sprint-04e-brands-assets.sql`: brand and asset tables, row-level security, private bucket, storage access policies, asset count restriction, campaign brand linkage.
- `db/generation/sprint-04e-brand-kit-snapshots.sql`: brand-version snapshot for the existing deterministic production-kit RPC.
- `lib/generation/brand-profiles.mjs`: validation and secure file signature detection.
- `lib/generation/brand-storage.mjs`: signed-in, sandbox-only Storage fetch utility.
- `app/brands/page.js` and `app/brands/actions.js`: brand editor, archive, metadata management, deletion and private asset gallery.
- `app/api/brand-assets/route.js`: upload route.
- `app/api/brand-assets/[id]/route.js`: authenticated download / image response.
- `app/campaigns/page.js`, `app/campaigns/actions.js`, `lib/generation/campaign-briefs.mjs`: select and preserve associated brands.
- `app/campaigns/kit/page.js`, `app/campaigns/kit/actions.js`, `lib/generation/campaign-production-kit.mjs`: brand-aware content and reference assets.
- `tests/nomadBrandProfiles.test.mjs`: brand validation, file signatures, rights, generated content and storage policy checks.

### Verification / commercial guardrails
- Sandbox transaction tests verified owner brand creation, own campaign-to-brand association, owner-only asset visibility, cross-account insert denial and asset count limit of 40.
- Those tests used `BEGIN...ROLLBACK` and created no persistent sample user data or assets.
- A real signed-in browser upload, download and delete acceptance test is still required before declaring the full pipeline production-ready.
- **Budget**: $10 total lifetime supplier pilot, recorded spend $0, with vendor spending and real generation disabled. Storage usage costs, if incurred by real uploads, are *not* covered by this supplier-only $10 cap.
- Draft PR #4 remains unmerged, and the commercial product is not yet live.

## Next development steps
1. Run authenticated Preview acceptance tests with a real sample PNG and PDF.
2. Add an asset audit log and orphan-upload cleanup queue.
3. Build reusable brand templates and linked creative approvals across campaigns.
4. Add an explicitly user-approved export function before considering external sharing or publishing.
