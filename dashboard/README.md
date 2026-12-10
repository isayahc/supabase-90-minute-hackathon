# Factory dashboard

## Vercel configuration

Use `dashboard` as the Vercel project root. `vercel.json` runs `node build.mjs`
and publishes `dist`. Configure these variables for each deployment environment:

- `SUPABASE_URL`: the Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: the browser-safe `sb_publishable_...` key.

The build generates `config.js` containing only these public values. Sign-in
uses this configuration directly; connection credentials are not form inputs.
Redeploy after changing them. Never use a service-role or secret key here.
For local development, set both environment variables, run `node build.mjs`,
and serve `dist`.

The factory selector loads IDs and names from Supabase after sign-in. Inventory,
machines, orders, and events are scoped to the selected factory. No demo GIF is
displayed.

## GitHub OAuth

1. Register a GitHub OAuth App with your deployed dashboard URL as its homepage.
   Use `https://<supabase-project-ref>.supabase.co/auth/v1/callback` as the
   authorization callback URL (not the Vercel URL).
2. In Supabase Authentication → Sign In / Providers → GitHub, enable GitHub and
   save the OAuth app's client ID and client secret. The secret belongs only in
   Supabase, never in frontend environment variables.
3. In Supabase Authentication → URL Configuration, add the deployed dashboard
   origin with a trailing slash to Redirect URLs. Preserve any existing URLs
   used by other apps sharing the project.
4. Click **Continue with GitHub**. The dashboard uses PKCE, restores the session
   after the redirect, and keeps it across refreshes. Email sign-in is also
   available.

Apply the Supabase migration and create an Auth email/password user. Sign in,
select a factory, and submit one-can orders; run the P0.3 worker separately.
Orders, inventory and events refresh on Realtime changes. Machine status is the
database value; worker integration does not yet update it.
