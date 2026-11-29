# GitHub Pages configuration

First put this project in a GitHub repository and push it to the `main` branch. GitHub Pages hosts the website; Supabase provides accounts, the private collection database, and secure API-key handling.

1. Create a Supabase project and run `supabase/migrations/202611290001_kijkkast_accounts_and_library.sql` in its SQL Editor.
2. In Supabase Auth settings, enable email/password sign-in, set the site URL to your GitHub Pages address, and add that address (including `/settings` and `/reset-password`) to the allowed redirect URLs.
3. Set `PROVIDER_KEYS_ENCRYPTION_KEY` as a Supabase Edge Function secret. Generate a private 32-byte key locally (for example, `openssl rand -hex 32`). Keep it outside GitHub; losing it makes saved provider keys unreadable.
4. Deploy both Edge Functions from the repository root with the Supabase CLI:

   ```sh
   supabase link --project-ref YOUR_PROJECT_REF
   supabase secrets set PROVIDER_KEYS_ENCRYPTION_KEY=YOUR_64_CHARACTER_HEX_KEY
   supabase functions deploy provider-settings
   supabase functions deploy catalog
   ```

   Optionally restrict function requests to your GitHub Pages origin with `supabase secrets set APP_ALLOWED_ORIGINS=https://OWNER.github.io`.

5. In the GitHub repository, open **Settings → Secrets and variables → Actions → Variables** and add:
   - `VITE_SUPABASE_URL` — the project URL from Supabase.
   - `VITE_SUPABASE_ANON_KEY` — the public anon/publishable key from Supabase.
6. In **Settings → Pages**, choose **GitHub Actions** as the build and deployment source. Push to `main` to publish.

The Supabase anon/publishable key is public by design. Row-level security protects the collection. Never put the Supabase service-role key or a provider API key in GitHub Pages variables, source files, or browser storage. Users enter their own TMDB, OMDb, and optional Google Books keys in Kijkkast Settings; Supabase Edge Functions encrypt and use them server-side. MusicBrainz does not require a user API key.

By default, the workflow builds a project Pages site at `https://OWNER.github.io/REPOSITORY/`. If the repository uses a custom domain, add a `CNAME` file to `artifacts/kijkkast/public/`; the build then uses the domain root.
