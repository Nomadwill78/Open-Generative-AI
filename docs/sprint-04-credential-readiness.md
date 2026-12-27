# Sprint 4: Provider credential readiness and correction

**Checked November 29, 2026. Isolated test project `srybidmpvzgddjvcxugz` only. No supplier API calls or purchases.**

## Results of direct Edge Function diagnostic

The diagnostic ran *inside* the project's Supabase Edge Function runtime, checked `Deno.env.get('GEMINI_API_KEY')` and `Deno.env.get('FAL_KEY')` for non-empty strings and wrote **only boolean presence results** to the private `nomad_ops.supplier_credential_checks` table. The SQL database confirmed that the diagnostic returned HTTP 204 and wrote its results.

- `GEMINI_API_KEY`: **not detected**.
- `FAL_KEY`: **not detected**.
- API key values were **not accessed outside Supabase**, logged, copied or returned.
- Provider API endpoints were **not contacted**.
- The temporary anonymous diagnostic route was immediately replaced by version 2 using `verify_jwt=true`, Supabase Auth session validation and verified-account checks. Direct unauthenticated calls are not permitted.

These results only describe the runtime configuration at the diagnostic timestamp. They do **not** prove the user's keys are invalid, expired or incorrectly issued.

## Corrective steps

1. Open the **specific isolated project**: https://supabase.com/dashboard/project/srybidmpvzgddjvcxugz
2. Select **Edge Functions > Secrets** for that project, not the Vercel environment variables page and not Supabase Vault or another Supabase project.
3. Confirm **exact names** (case sensitive):
   - `GEMINI_API_KEY` (the value is the AI Studio key)
   - `FAL_KEY` (the value is the fal API key)
4. If absent, create secrets with those names. If named differently, add the expected names without exposing the private values.
5. Save the changes. Do not post or screenshot the key values in ChatGPT, GitHub or public previews.
6. Open the protected **Sprint 4 Preview > Mock Generation Lab**, sign in with the sandbox test user, and select **Check supplier keys (no spend)**. The app calls the JWT-protected `nomad-credential-check` Edge Function and shows the two boolean results.
7. The checker never sends a request to Google or fal. A positive presence result **does not authenticate or verify access to the supplier**. Provider validity would need a separately approved no-charge mechanism or later paid pilot.

## Safety gates

- `REAL_PROVIDER_USAGE_ENABLED=false`
- `SUPPLIER_SPENDING_AUTHORIZED=false`
- Private supplier pilot ceiling: **$12 total**, **$0 recorded outlay**, **$0 recorded liabilities**, `generation_enabled=false`.
- No API credit purchases, supplier requests, live customer charges, or production deployment authorized.
- Draft PR #4 remains unmerged.
