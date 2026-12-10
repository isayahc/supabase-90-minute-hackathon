# Factory dashboard

## Vercel configuration

Use `dashboard` as the Vercel project root. `vercel.json` runs `node build.mjs`
and publishes `dist`. Configure these variables for each deployment environment:

- `SUPABASE_URL`: the Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: the browser-safe `sb_publishable_...` key.

The build generates `config.js` containing only these public values and prefills
the connection form. Redeploy after changing them. Never use a service-role or
secret key here. For local static serving, `config.js` leaves the fields empty
so you can enter the connection details manually.

Serve this directory with `python -m http.server 8080 --directory dashboard` or deploy it as a static site. Apply the Supabase migration, create an Auth email/password user, and enter the project URL and publishable/anon key in the page. Submit one-can orders; run the P0.3 worker separately. Orders, inventory and events refresh on Realtime changes. The OI GIF is recorded evidence, not a live viewport. Machine status is the database value; worker integration does not yet update it. Browser integration and deployment remain unverified.
