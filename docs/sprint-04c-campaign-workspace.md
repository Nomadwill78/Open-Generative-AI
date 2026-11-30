# Sprint 4C: Guided Campaign Workspace (development only)

## Why this exists

Nomad Creative Studio will compete on completed creative campaigns, not merely access to generic AI models. Sprint 4C implements the first concrete building block: private campaign briefs that creators can draft and revisit before generating assets.

### Preview route
`/campaigns` within the protected Sprint 4 development Preview.

### What works
- Signed-in, email-verified sandbox account access.
- Create and update your own brief with title, audience, campaign objective, key message, CTA, distribution channels, tone and workflow status.
- Three initial campaign template categories: Small Business Promotion, Nonprofit Campaign, and Music Release Campaign.
- Optional linkage to an existing project owned by the same customer.
- A private list of the owner's latest 75 briefs; open a specific brief to edit.
- Campaign status values: draft, review, ready, archived. These values never publish or spend credits.

### Security
- Dedicated Supabase sandbox: `srybidmpvzgddjvcxugz`. No schema or content changes to production customer database.
- Database row-level security enforces `auth.uid()=user_id` on reads, writes and updates.
- Only owner-editable text fields, channels, tone and status may be updated. A customer cannot change `user_id` or `project_id` after creation.
- Composite `(project_id,user_id)` foreign key prevents connecting a campaign to someone else's project.
- Input length limits and server validation; no raw public sharing, uploads, image generation or supplier interaction.
- Preview and isolated-project environment checks fail closed outside the designated deployment.

### Verification
- Rolled-back database test passed: owner can create and read brief; cross-user insert/read/update blocked.
- `tests/nomadCampaignBriefs.test.mjs` covers invalid inputs, duplicates, template/tone/status allowlists and RLS migration requirements.
- At verification, zero campaign briefs and supplier reservations persisted in sandbox.
- Budget: total supplier pilot ceiling **$10.00**, actual paid spending **$0**, and `spending_authorized=false`, `generation_enabled=false`.

### Next customer-facing development stages
1. Convert a completed campaign brief into **creative deliverable specifications** for a set of coordinated posts, images and short-video scripts, still with zero-cost templates first.
2. Add a basic approval board, revision notes and a reusable brand profile.
3. Pilot with consenting creators and nonprofit/business users; measure completion time and repeat usage.
4. Only after separate approval: integrate model generation with supplier hard caps, verified cost estimates, receipts, storage and refund handling.

**Release status:** Development Preview only. No live model execution, customer billing, public launch or production deployment authorized.
