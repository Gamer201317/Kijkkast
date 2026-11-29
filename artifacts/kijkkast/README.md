# Kijkkast

Kijkkast is a static React app for personal movie, series, music, and book collections. The site can be hosted on GitHub Pages; Supabase provides sign-in, per-user collection storage, and server-side metadata functions.

## Local setup

1. Create a Supabase project.
2. Run `../../supabase/migrations/202611290001_kijkkast_accounts_and_library.sql` in the Supabase SQL Editor.
3. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Allow the local app URL and its `/settings` and `/reset-password` paths in Supabase Auth redirect settings.
5. Set the `PROVIDER_KEYS_ENCRYPTION_KEY` Supabase secret and deploy `provider-settings` and `catalog` from the repository root, following `../../.github/workflows/README-pages.md`.
6. From the repository root, run:

   ```sh
   pnpm install
   pnpm --filter @workspace/kijkkast run dev
   ```

## Hosting outside Replit

The repository's `.github/workflows/deploy-pages.yml` builds the static site and publishes it to GitHub Pages on pushes to `main`. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as GitHub Actions **Variables**, then select **GitHub Actions** under the repository's Pages settings. Detailed Supabase and Pages setup steps are in `../../.github/workflows/README-pages.md`.

The browser receives only Supabase's public anon/publishable key. Collection access is restricted by row-level security. The Supabase service-role key and users' provider API keys must never be added to the frontend or GitHub repository.

## Provider keys

Each signed-in account can save its own TMDB key, OMDb key, and optional Google Books key in **Instellingen**. A Supabase Edge Function encrypts the keys with AES-GCM before storing them. The encryption key is a Supabase function secret; it is never sent to the app. Provider functions decrypt keys only while making authenticated server-side requests.

MusicBrainz does not require an API key. Its public API has rate limits and is intended for non-commercial use under its terms.
