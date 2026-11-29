# Kijkkast

Een privécollectie voor films, series, albums en boeken, met accounts en persoonlijke metadata-instellingen.

## Run & Operate

- `pnpm --filter @workspace/kijkkast run dev` — run the web app
- `pnpm --filter @workspace/kijkkast run typecheck` — check the web app's TypeScript
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- Required frontend env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- Supabase Edge Function secret: `PROVIDER_KEYS_ENCRYPTION_KEY` (private 32-byte hex key)
- GitHub Pages deployment: `.github/workflows/deploy-pages.yml`

## Stack

- pnpm workspaces, Node.js, TypeScript
- Frontend: React + Vite
- Authentication and database: Supabase Auth + PostgreSQL row-level security
- Metadata lookups and encrypted user keys: Supabase Edge Functions

## Where things live

- `artifacts/kijkkast` — React app and GitHub Pages build
- `artifacts/kijkkast/src/lib/kijkkast-api.ts` — typed auth, collection, provider, and metadata client calls
- `supabase/migrations` — collection schema and row-level security
- `supabase/functions` — provider-key management and server-side metadata requests
- `.github/workflows/deploy-pages.yml` — GitHub Pages publishing workflow

## Architecture decisions

- The static frontend uses Supabase directly, so the website can be hosted independently of Replit.
- Each user's collection is isolated by PostgreSQL row-level security.
- API keys entered in Settings are AES-GCM encrypted by a Supabase Edge Function and are never returned to the browser.
- Only TMDB, OMDb, and optional Google Books require user-managed API keys; MusicBrainz is public.

## Product

- Users can create an account, sign in, and manage a private media collection.
- Users can save their own metadata provider keys through the Settings page.

## User preferences

- The app must remain usable when hosted on GitHub Pages without Replit.

## Gotchas

- Run the SQL migration and deploy both Supabase functions before enabling accounts and provider settings.
- Never put a Supabase service-role key, provider key, or encryption key in frontend files or GitHub Actions variables.

## Pointers

- Hosting instructions: `artifacts/kijkkast/README.md` and `.github/workflows/README-pages.md`
