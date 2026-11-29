import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { getSupabase } from './supabase';

export type MediaType = 'movie' | 'tv' | 'music' | 'book';
export type LibraryStatus = 'planned' | 'in_library' | 'watched' | 'finished';
export type CatalogProvider = 'musicbrainz' | 'google-books';
export type ProviderKey = 'tmdb' | 'omdb' | 'google_books';

export interface LibraryItem {
  id: string;
  mediaType: MediaType;
  title: string;
  creator: string | null;
  releaseYear: number | null;
  overview: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  genres: string[];
  cast: string[];
  director: string | null;
  tmdbId: number | null;
  imdbId: string | null;
  imdbRating: number | null;
  rottenTomatoesScore: number | null;
  tmdbRating: number | null;
  sourceId: string | null;
  sourceProvider: string | null;
  sourceRating: number | null;
  sourceRatingCount: number | null;
  sourceUrl: string | null;
  isbn: string | null;
  pages: number | null;
  format: string | null;
  status: LibraryStatus;
  isFavorite: boolean;
  addedAt: string;
}

export type LibraryItemInput = Pick<LibraryItem, 'mediaType' | 'title'> &
  Partial<Omit<LibraryItem, 'id' | 'mediaType' | 'title' | 'addedAt'>>;

export type LibraryItemPatch = Partial<LibraryItemInput>;

export interface LibrarySummary {
  total: number;
  movies: number;
  series: number;
  music: number;
  books: number;
  recentItems: LibraryItem[];
}

export type MetadataSearchResult = LibraryItemInput;
export type MetadataDetails = LibraryItemInput & { runtime?: number | null };

export interface CatalogSearchResult {
  id: string;
  mediaType: 'music' | 'book';
  provider: CatalogProvider;
  title: string;
  creator: string | null;
  releaseYear: number | null;
  overview: string | null;
  posterUrl: string | null;
  genres: string[];
  rating: number | null;
  ratingCount: number | null;
  sourceUrl: string | null;
  isbn: string | null;
  pages: number | null;
  format: string | null;
}

export interface ProviderStatus {
  tmdb: boolean;
  omdb: boolean;
  googleBooks: boolean;
  musicBrainz: true;
}

export interface LibraryItemRow extends Record<string, unknown> {
  id: string;
  user_id: string;
  media_type: MediaType;
  title: string;
  creator: string | null;
  release_year: number | null;
  overview: string | null;
  poster_url: string | null;
  backdrop_url: string | null;
  genres: string[];
  cast: string[];
  director: string | null;
  tmdb_id: number | null;
  imdb_id: string | null;
  imdb_rating: number | null;
  rotten_tomatoes_score: number | null;
  tmdb_rating: number | null;
  source_id: string | null;
  source_provider: string | null;
  source_rating: number | null;
  source_rating_count: number | null;
  source_url: string | null;
  isbn: string | null;
  pages: number | null;
  format: string | null;
  status: LibraryStatus;
  is_favorite: boolean;
  added_at: string;
}

export interface Database {
  public: {
    Tables: {
      library_items: {
        Row: LibraryItemRow;
        Insert: Omit<LibraryItemRow, 'id' | 'user_id' | 'added_at'> &
          Partial<Pick<LibraryItemRow, 'id' | 'user_id' | 'added_at'>>;
        Update: Partial<
          Omit<LibraryItemRow, 'id' | 'user_id' | 'added_at'>
        >;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

function fromRow(row: LibraryItemRow): LibraryItem {
  const numberOrNull = (value: number | string | null) =>
    value === null ? null : Number(value);

  return {
    id: row.id,
    mediaType: row.media_type,
    title: row.title,
    creator: row.creator,
    releaseYear: row.release_year,
    overview: row.overview,
    posterUrl: row.poster_url,
    backdropUrl: row.backdrop_url,
    genres: row.genres ?? [],
    cast: row.cast ?? [],
    director: row.director,
    tmdbId: row.tmdb_id,
    imdbId: row.imdb_id,
    imdbRating: numberOrNull(row.imdb_rating),
    rottenTomatoesScore: row.rotten_tomatoes_score,
    tmdbRating: numberOrNull(row.tmdb_rating),
    sourceId: row.source_id,
    sourceProvider: row.source_provider,
    sourceRating: numberOrNull(row.source_rating),
    sourceRatingCount: row.source_rating_count,
    sourceUrl: row.source_url,
    isbn: row.isbn,
    pages: row.pages,
    format: row.format,
    status: row.status,
    isFavorite: row.is_favorite,
    addedAt: row.added_at,
  };
}

function toInsert(input: LibraryItemInput): Database['public']['Tables']['library_items']['Insert'] {
  return {
    media_type: input.mediaType,
    title: input.title.trim(),
    creator: input.creator ?? null,
    release_year: input.releaseYear ?? null,
    overview: input.overview ?? null,
    poster_url: input.posterUrl ?? null,
    backdrop_url: input.backdropUrl ?? null,
    genres: input.genres ?? [],
    cast: input.cast ?? [],
    director: input.director ?? null,
    tmdb_id: input.tmdbId ?? null,
    imdb_id: input.imdbId ?? null,
    imdb_rating: input.imdbRating ?? null,
    rotten_tomatoes_score: input.rottenTomatoesScore ?? null,
    tmdb_rating: input.tmdbRating ?? null,
    source_id: input.sourceId ?? null,
    source_provider: input.sourceProvider ?? null,
    source_rating: input.sourceRating ?? null,
    source_rating_count: input.sourceRatingCount ?? null,
    source_url: input.sourceUrl ?? null,
    isbn: input.isbn ?? null,
    pages: input.pages ?? null,
    format: input.format ?? null,
    status: input.status ?? 'in_library',
    is_favorite: input.isFavorite ?? false,
  };
}

function toUpdate(patch: LibraryItemPatch): Database['public']['Tables']['library_items']['Update'] {
  const values: Database['public']['Tables']['library_items']['Update'] = {};
  const assign = <K extends keyof typeof values>(
    column: K,
    value: (typeof values)[K] | undefined,
  ) => {
    if (value !== undefined) values[column] = value;
  };

  assign('media_type', patch.mediaType);
  assign('title', patch.title?.trim());
  assign('creator', patch.creator);
  assign('release_year', patch.releaseYear);
  assign('overview', patch.overview);
  assign('poster_url', patch.posterUrl);
  assign('backdrop_url', patch.backdropUrl);
  assign('genres', patch.genres);
  assign('cast', patch.cast);
  assign('director', patch.director);
  assign('tmdb_id', patch.tmdbId);
  assign('imdb_id', patch.imdbId);
  assign('imdb_rating', patch.imdbRating);
  assign('rotten_tomatoes_score', patch.rottenTomatoesScore);
  assign('tmdb_rating', patch.tmdbRating);
  assign('source_id', patch.sourceId);
  assign('source_provider', patch.sourceProvider);
  assign('source_rating', patch.sourceRating);
  assign('source_rating_count', patch.sourceRatingCount);
  assign('source_url', patch.sourceUrl);
  assign('isbn', patch.isbn);
  assign('pages', patch.pages);
  assign('format', patch.format);
  assign('status', patch.status);
  assign('is_favorite', patch.isFavorite);
  return values;
}

async function invokeFunction<T>(name: string, body: Record<string, unknown>) {
  const { data, error } = await getSupabase().functions.invoke<T>(name, { body });
  if (error) throw error;
  return data;
}

export const authApi = {
  getSession: async (): Promise<Session | null> => {
    const { data, error } = await getSupabase().auth.getSession();
    if (error) throw error;
    return data.session;
  },
  subscribe: (
    listener: (event: AuthChangeEvent, session: Session | null) => void,
  ) => {
    const {
      data: { subscription },
    } = getSupabase().auth.onAuthStateChange(listener);
    return () => subscription.unsubscribe();
  },
  signIn: async (email: string, password: string) => {
    const { data, error } = await getSupabase().auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    return data;
  },
  signUp: async (email: string, password: string) => {
    const { data, error } = await getSupabase().auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}`,
      },
    });
    if (error) throw error;
    return data;
  },
  signOut: async () => {
    const { error } = await getSupabase().auth.signOut();
    if (error) throw error;
  },
  requestPasswordReset: async (email: string) => {
    const resetUrl = new URL(
      'reset-password',
      `${window.location.origin}${import.meta.env.BASE_URL}`,
    );
    const { error } = await getSupabase().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: resetUrl.toString(),
    });
    if (error) throw error;
  },
  updatePassword: async (password: string) => {
    const { data, error } = await getSupabase().auth.updateUser({ password });
    if (error) throw error;
    return data.user;
  },
};

export const libraryApi = {
  list: async ({
    mediaType,
    search,
  }: {
    mediaType?: MediaType;
    search?: string;
  } = {}): Promise<LibraryItem[]> => {
    let query = getSupabase()
      .from('library_items')
      .select('*')
      .order('added_at', { ascending: false });

    if (mediaType) query = query.eq('media_type', mediaType);
    const term = search?.trim();
    if (term) {
      const safeTerm = term
        .replace(/[\\%_]/g, (character) => `\\${character}`)
        .replace(/[(),]/g, ' ')
        .trim();
      if (safeTerm) {
        query = query.or(
          `title.ilike.%${safeTerm}%,creator.ilike.%${safeTerm}%`,
        );
      }
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []).map(fromRow);
  },
  summary: async (): Promise<LibrarySummary> => {
    const client = getSupabase();
    const countFor = async (mediaType?: MediaType) => {
      let query = client
        .from('library_items')
        .select('id', { count: 'exact', head: true });
      if (mediaType) query = query.eq('media_type', mediaType);
      const { count, error } = await query;
      if (error) throw error;
      return count ?? 0;
    };

    const [total, movies, series, music, books, recent] = await Promise.all([
      countFor(),
      countFor('movie'),
      countFor('tv'),
      countFor('music'),
      countFor('book'),
      client
        .from('library_items')
        .select('*')
        .order('added_at', { ascending: false })
        .limit(6),
    ]);
    if (recent.error) throw recent.error;

    return {
      total,
      movies,
      series,
      music,
      books,
      recentItems: (recent.data ?? []).map(fromRow),
    };
  },
  create: async (input: LibraryItemInput): Promise<LibraryItem> => {
    const { data, error } = await getSupabase()
      .from('library_items')
      .insert(toInsert(input))
      .select('*')
      .single();
    if (error) throw error;
    return fromRow(data);
  },
  update: async (id: string, patch: LibraryItemPatch): Promise<LibraryItem> => {
    const { data, error } = await getSupabase()
      .from('library_items')
      .update(toUpdate(patch))
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;
    return fromRow(data);
  },
  remove: async (id: string): Promise<void> => {
    const { error } = await getSupabase()
      .from('library_items')
      .delete()
      .eq('id', id);
    if (error) throw error;
  },
};

export const metadataApi = {
  search: (query: string, mediaType: 'movie' | 'tv') =>
    invokeFunction<MetadataSearchResult[]>('catalog', {
      action: 'search',
      query,
      mediaType,
    }),
  details: (mediaType: 'movie' | 'tv', tmdbId: number) =>
    invokeFunction<MetadataDetails>('catalog', {
      action: 'details',
      mediaType,
      tmdbId,
    }),
  searchCatalog: (query: string, mediaType: 'music' | 'book') =>
    invokeFunction<CatalogSearchResult[]>('catalog', {
      action: 'search',
      query,
      mediaType,
    }),
  catalogDetails: (provider: CatalogProvider, id: string) =>
    invokeFunction<CatalogSearchResult>('catalog', {
      action: 'details',
      provider,
      id,
    }),
};

export const providerApi = {
  status: () => invokeFunction<ProviderStatus>('provider-settings', { action: 'status' }),
  save: async (provider: ProviderKey, apiKey: string) => {
    await invokeFunction<{ saved: true }>('provider-settings', {
      action: 'save',
      provider,
      apiKey,
    });
  },
  remove: async (provider: ProviderKey) => {
    await invokeFunction<{ removed: true }>('provider-settings', {
      action: 'delete',
      provider,
    });
  },
};
