# Factory builder

Users sign in, create a blank factory, and place simple machines on a grid.

- Four machine types: conveyor, press, assembler, and storage.
- Click a palette item, then an empty tile to place it.
- Select a machine to rename, rotate, move, or remove it. Desktop users can
  also drag machines between empty tiles.
- Rename the factory and click **Save layout** to persist changes.
- Create and switch between multiple factories. Unsaved edits are flagged.
- Layouts are private to their owner through Supabase row-level security.

This is a layout designer. Saved machines do not execute the legacy robot
worker or simulate a production line.

## Database

Apply `supabase/migrations/20261210010000_factory_builder.sql`. This standalone
migration creates `user_factories`, validates layouts and occupancy, and sets
owner-only policies. The builder does not require the legacy demo migration.
Each save compares `updated_at` to avoid overwriting another tab's changes.

## Checks

Run `npm test` inside `dashboard` for placement and movement constraints.
Browser checks cover creation, four machine types, naming, rotation, movement,
save/reload, removal, re-login, deletion, and desktop/mobile rendering.
Live API checks verify cross-account read/write isolation and layout validation.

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

The workspace loads the signed-in user's factories from Supabase. New factories
start with an empty floor.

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
