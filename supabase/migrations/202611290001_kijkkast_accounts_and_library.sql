create extension if not exists pgcrypto;

create table if not exists public.library_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  media_type text not null check (media_type in ('movie', 'tv', 'music', 'book')),
  title text not null check (length(trim(title)) between 1 and 500),
  creator text,
  release_year integer,
  overview text,
  poster_url text,
  backdrop_url text,
  genres text[] not null default '{}',
  cast text[] not null default '{}',
  director text,
  tmdb_id integer,
  imdb_id text,
  imdb_rating numeric(3, 1),
  rotten_tomatoes_score integer,
  tmdb_rating numeric(3, 1),
  source_id text,
  source_provider text,
  source_rating numeric(3, 1),
  source_rating_count integer,
  source_url text,
  isbn text,
  pages integer,
  format text,
  status text not null default 'in_library'
    check (status in ('planned', 'in_library', 'watched', 'finished')),
  is_favorite boolean not null default false,
  added_at timestamptz not null default now(),
  constraint library_items_unique_tmdb unique (user_id, media_type, tmdb_id),
  constraint library_items_unique_catalog unique (user_id, media_type, source_provider, source_id)
);

create index if not exists library_items_user_added_idx
  on public.library_items (user_id, added_at desc);
create index if not exists library_items_user_type_idx
  on public.library_items (user_id, media_type);

alter table public.library_items enable row level security;
revoke all on table public.library_items from anon;
grant select, insert, update, delete on table public.library_items to authenticated;

drop policy if exists "Users manage their own library items" on public.library_items;
create policy "Users manage their own library items"
  on public.library_items
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table if not exists public.provider_secrets (
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('tmdb', 'omdb', 'google_books')),
  key_ciphertext text not null,
  key_iv text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, provider)
);

alter table public.provider_secrets enable row level security;
revoke all on table public.provider_secrets from public, anon, authenticated;
grant all on table public.provider_secrets to service_role;
