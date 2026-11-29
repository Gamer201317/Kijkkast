import { authenticateRequest } from '../_shared/auth.ts';
import { errorResponse, HttpError, jsonResponse, methodResponse } from '../_shared/http.ts';
import { loadProviderKey } from '../_shared/provider-keys.ts';

type MediaType = 'movie' | 'tv' | 'music' | 'book';
type CatalogProvider = 'musicbrainz' | 'google-books';
type RequestBody = {
  action?: unknown;
  query?: unknown;
  mediaType?: unknown;
  tmdbId?: unknown;
  provider?: unknown;
  id?: unknown;
};

type TmdbItem = {
  id: number;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  vote_average?: number;
};

type TmdbDetails = TmdbItem & {
  imdb_id?: string | null;
  external_ids?: { imdb_id?: string | null };
  genres?: Array<{ name?: string }>;
  credits?: {
    cast?: Array<{ name?: string }>;
    crew?: Array<{ name?: string; job?: string }>;
  };
  runtime?: number | null;
  episode_run_time?: number[];
  created_by?: Array<{ name?: string }>;
};

type GoogleBook = {
  id?: string;
  volumeInfo?: {
    title?: string;
    authors?: string[];
    publishedDate?: string;
    description?: string;
    imageLinks?: { thumbnail?: string; smallThumbnail?: string };
    categories?: string[];
    averageRating?: number;
    ratingsCount?: number;
    infoLink?: string;
    pageCount?: number;
    printType?: string;
    industryIdentifiers?: Array<{ type?: string; identifier?: string }>;
  };
};

type MusicBrainzCredit = {
  name?: string;
  artist?: { name?: string };
  joinphrase?: string;
};

type MusicBrainzReleaseGroup = {
  id?: string;
  title?: string;
  'first-release-date'?: string;
  'primary-type'?: string;
  'artist-credit'?: Array<string | MusicBrainzCredit>;
  tags?: Array<{ name?: string; count?: number }>;
  'cover-art-archive'?: { front?: boolean };
  rating?: { value?: number | null; 'votes-count'?: number };
};

type CatalogResult = {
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
};

const TMDB_BASE = 'https://api.themoviedb.org/3';
const GOOGLE_BOOKS_BASE = 'https://www.googleapis.com/books/v1/volumes';
const MUSICBRAINZ_BASE = 'https://musicbrainz.org/ws/2';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

function numeric(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function count(value: unknown): number | null {
  const parsed = numeric(value);
  return parsed === null || parsed < 0 ? null : Math.floor(parsed);
}

function year(value: string | undefined): number | null {
  const matched = value?.match(/^\d{4}/)?.[0];
  return matched ? Number(matched) : null;
}

function imageUrl(path: string | null | undefined, size: 'w500' | 'w1280') {
  return path ? `${TMDB_IMAGE_BASE}/${size}${path}` : null;
}

async function jsonFromProvider<T>(
  url: URL,
  provider: 'TMDB' | 'OMDb' | 'Google Books' | 'MusicBrainz',
  headers?: HeadersInit,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { headers });
  } catch {
    throw new HttpError(502, `${provider} is tijdelijk niet bereikbaar.`);
  }
  if (response.status === 404) {
    throw new HttpError(404, `Geen resultaat gevonden bij ${provider}.`);
  }
  if (!response.ok) {
    if (provider === 'TMDB' && response.status === 401) {
      throw new HttpError(422, 'TMDB heeft deze API-sleutel geweigerd. Controleer de sleutel in Instellingen.');
    }
    throw new HttpError(502, `${provider} gaf een fout (${response.status}).`);
  }
  return (await response.json()) as T;
}

async function tmdbJson<T>(
  admin: Parameters<typeof loadProviderKey>[0],
  userId: string,
  path: string,
  params: Record<string, string> = {},
): Promise<T> {
  const key = await loadProviderKey(admin, userId, 'tmdb');
  if (!key) {
    throw new HttpError(409, 'Voeg eerst je TMDB API-sleutel toe in Instellingen.');
  }
  const url = new URL(`${TMDB_BASE}${path}`);
  url.searchParams.set('api_key', key);
  url.searchParams.set('language', 'nl-NL');
  for (const [name, value] of Object.entries(params)) {
    url.searchParams.set(name, value);
  }
  return jsonFromProvider<T>(url, 'TMDB');
}

function mapTmdbItem(item: TmdbItem, mediaType: 'movie' | 'tv') {
  const releaseDate = mediaType === 'movie' ? item.release_date : item.first_air_date;
  return {
    mediaType,
    title: item.title ?? item.name ?? 'Onbekende titel',
    creator: null,
    releaseYear: year(releaseDate),
    overview: item.overview || null,
    posterUrl: imageUrl(item.poster_path, 'w500'),
    backdropUrl: imageUrl(item.backdrop_path, 'w1280'),
    genres: [],
    cast: [],
    tmdbId: item.id,
    tmdbRating: numeric(item.vote_average),
  };
}

async function searchTmdb(
  admin: Parameters<typeof loadProviderKey>[0],
  userId: string,
  query: string,
  mediaType: 'movie' | 'tv',
) {
  const result = await tmdbJson<{ results?: TmdbItem[] }>(
    admin,
    userId,
    `/search/${mediaType}`,
    { query, include_adult: 'false', page: '1' },
  );
  return (result.results ?? []).slice(0, 16).map((item) => mapTmdbItem(item, mediaType));
}

async function movieDetails(
  admin: Parameters<typeof loadProviderKey>[0],
  userId: string,
  tmdbId: number,
  mediaType: 'movie' | 'tv',
) {
  const details = await tmdbJson<TmdbDetails>(
    admin,
    userId,
    `/${mediaType}/${tmdbId}`,
    { append_to_response: 'credits,external_ids' },
  );
  const imdbId = details.imdb_id ?? details.external_ids?.imdb_id ?? null;
  let imdbRating: number | null = null;
  let rottenTomatoesScore: number | null = null;

  const omdbKey = await loadProviderKey(admin, userId, 'omdb');
  if (omdbKey && imdbId) {
    const omdbUrl = new URL('https://www.omdbapi.com/');
    omdbUrl.searchParams.set('apikey', omdbKey);
    omdbUrl.searchParams.set('i', imdbId);
    omdbUrl.searchParams.set('type', mediaType === 'movie' ? 'movie' : 'series');
    try {
      const omdb = await jsonFromProvider<{
        Response?: string;
        imdbRating?: string;
        Ratings?: Array<{ Source?: string; Value?: string }>;
      }>(omdbUrl, 'OMDb');
      if (omdb.Response === 'True') {
        imdbRating = numeric(omdb.imdbRating);
        const score = omdb.Ratings?.find((rating) => rating.Source === 'Rotten Tomatoes')?.Value;
        const parsedScore = score ? Number.parseInt(score.replace('%', ''), 10) : NaN;
        rottenTomatoesScore = Number.isFinite(parsedScore) ? parsedScore : null;
      }
    } catch {
      // OMDb is optional; keep the valid TMDB details if this provider is unavailable.
    }
  }

  const crew = details.credits?.crew ?? [];
  const creators = details.created_by?.map((entry) => entry.name).filter(Boolean);
  const directors = crew
    .filter((member) => member.job === 'Director')
    .map((member) => member.name)
    .filter(Boolean);
  const releaseDate = mediaType === 'movie' ? details.release_date : details.first_air_date;
  const base = mapTmdbItem(details, mediaType);

  return {
    ...base,
    genres: details.genres?.map((genre) => genre.name).filter(Boolean) ?? [],
    cast: details.credits?.cast?.slice(0, 10).map((person) => person.name).filter(Boolean) ?? [],
    director: (mediaType === 'tv' ? creators : directors)?.join(', ') || null,
    imdbId,
    imdbRating,
    rottenTomatoesScore,
    releaseYear: year(releaseDate),
    runtime: details.runtime ?? details.episode_run_time?.[0] ?? null,
  };
}

function googleBookResult(volume: GoogleBook): CatalogResult | null {
  const info = volume.volumeInfo;
  if (!volume.id || !info?.title) return null;
  const isbn =
    info.industryIdentifiers?.find((entry) => entry.type === 'ISBN_13')?.identifier ??
    info.industryIdentifiers?.find((entry) => entry.type === 'ISBN_10')?.identifier ??
    null;
  const image = info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail;
  return {
    id: volume.id,
    mediaType: 'book',
    provider: 'google-books',
    title: info.title,
    creator: info.authors?.join(', ') ?? null,
    releaseYear: year(info.publishedDate),
    overview: info.description ?? null,
    posterUrl: image?.replace(/^http:/, 'https:') ?? null,
    genres: info.categories ?? [],
    rating: numeric(info.averageRating),
    ratingCount: count(info.ratingsCount),
    sourceUrl: info.infoLink ?? `https://books.google.com/books?id=${encodeURIComponent(volume.id)}`,
    isbn,
    pages: count(info.pageCount),
    format: info.printType ?? null,
  };
}

function musicArtist(credits: MusicBrainzReleaseGroup['artist-credit']) {
  const artist = credits
    ?.map((credit) =>
      typeof credit === 'string'
        ? credit
        : `${credit.name ?? credit.artist?.name ?? ''}${credit.joinphrase ?? ''}`,
    )
    .join('')
    .trim();
  return artist || null;
}

function musicResult(group: MusicBrainzReleaseGroup): CatalogResult | null {
  if (!group.id || !group.title) return null;
  const votes = count(group.rating?.['votes-count']);
  return {
    id: group.id,
    mediaType: 'music',
    provider: 'musicbrainz',
    title: group.title,
    creator: musicArtist(group['artist-credit']),
    releaseYear: year(group['first-release-date']),
    overview: group['primary-type'] ?? null,
    posterUrl:
      group['cover-art-archive']?.front === true
        ? `https://coverartarchive.org/release-group/${group.id}/front-250`
        : null,
    genres: (group.tags ?? [])
      .filter((tag): tag is { name: string; count?: number } => Boolean(tag.name))
      .sort((first, second) => (second.count ?? 0) - (first.count ?? 0))
      .slice(0, 5)
      .map((tag) => tag.name),
    rating: votes ? numeric(group.rating?.value) : null,
    ratingCount: votes,
    sourceUrl: `https://musicbrainz.org/release-group/${group.id}`,
    isbn: null,
    pages: null,
    format: group['primary-type'] ?? null,
  };
}

async function searchBooks(
  admin: Parameters<typeof loadProviderKey>[0],
  userId: string,
  query: string,
) {
  const url = new URL(GOOGLE_BOOKS_BASE);
  url.searchParams.set('q', query);
  url.searchParams.set('maxResults', '12');
  url.searchParams.set('printType', 'books');
  url.searchParams.set('projection', 'full');
  const key = await loadProviderKey(admin, userId, 'google_books');
  if (key) url.searchParams.set('key', key);
  const result = await jsonFromProvider<{ items?: GoogleBook[] }>(url, 'Google Books');
  return (result.items ?? [])
    .map(googleBookResult)
    .filter((item): item is CatalogResult => item !== null);
}

let musicQueue: Promise<void> = Promise.resolve();
let lastMusicRequestAt = 0;

async function musicBrainzJson<T>(url: URL): Promise<T> {
  const request = musicQueue.then(async () => {
    const delay = Math.max(0, 1100 - (Date.now() - lastMusicRequestAt));
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    lastMusicRequestAt = Date.now();
    return jsonFromProvider<T>(url, 'MusicBrainz', {
      'User-Agent': 'Kijkkast/1.0 (personal media collection)',
    });
  });
  musicQueue = request.then(
    () => undefined,
    () => undefined,
  );
  return request;
}

async function searchMusic(query: string) {
  const url = new URL(`${MUSICBRAINZ_BASE}/release-group`);
  url.searchParams.set('query', query);
  url.searchParams.set('fmt', 'json');
  url.searchParams.set('limit', '12');
  const result = await musicBrainzJson<{ 'release-groups'?: MusicBrainzReleaseGroup[] }>(url);
  return (result['release-groups'] ?? [])
    .map(musicResult)
    .filter((item): item is CatalogResult => item !== null);
}

async function catalogDetails(provider: CatalogProvider, id: string, userId: string, admin: Parameters<typeof loadProviderKey>[0]) {
  if (provider === 'google-books') {
    const url = new URL(`${GOOGLE_BOOKS_BASE}/${encodeURIComponent(id)}`);
    const key = await loadProviderKey(admin, userId, 'google_books');
    if (key) url.searchParams.set('key', key);
    const volume = await jsonFromProvider<GoogleBook>(url, 'Google Books');
    const result = googleBookResult(volume);
    if (!result) throw new HttpError(404, 'Dit boek heeft geen aanvullende gegevens.');
    return result;
  }

  const url = new URL(`${MUSICBRAINZ_BASE}/release-group/${encodeURIComponent(id)}`);
  url.searchParams.set('fmt', 'json');
  url.searchParams.set('inc', 'artist-credits+tags+ratings');
  const group = await musicBrainzJson<MusicBrainzReleaseGroup>(url);
  const result = musicResult(group);
  if (!result) throw new HttpError(404, 'Dit album heeft geen aanvullende gegevens.');
  return result;
}

function validMediaType(value: unknown): value is MediaType {
  return value === 'movie' || value === 'tv' || value === 'music' || value === 'book';
}

Deno.serve(async (request) => {
  const methodError = methodResponse(request);
  if (methodError) return methodError;

  try {
    const { admin, user } = await authenticateRequest(request);
    const body = (await request.json()) as RequestBody;

    if (body.action === 'search') {
      if (
        typeof body.query !== 'string' ||
        !body.query.trim() ||
        body.query.length > 160 ||
        !validMediaType(body.mediaType)
      ) {
        return jsonResponse(request, { error: 'Vul een geldige zoekopdracht en categorie in.' }, 400);
      }
      const query = body.query.trim();
      if (body.mediaType === 'movie' || body.mediaType === 'tv') {
        return jsonResponse(request, await searchTmdb(admin, user.id, query, body.mediaType));
      }
      if (body.mediaType === 'book') {
        return jsonResponse(request, await searchBooks(admin, user.id, query));
      }
      return jsonResponse(request, await searchMusic(query));
    }

    if (body.action === 'details' && (body.mediaType === 'movie' || body.mediaType === 'tv')) {
      if (
        typeof body.tmdbId !== 'number' ||
        !Number.isSafeInteger(body.tmdbId) ||
        body.tmdbId < 1
      ) {
        return jsonResponse(request, { error: 'De gekozen titel is ongeldig.' }, 400);
      }
      return jsonResponse(
        request,
        await movieDetails(admin, user.id, body.tmdbId, body.mediaType),
      );
    }

    if (
      body.action === 'details' &&
      (body.provider === 'musicbrainz' || body.provider === 'google-books') &&
      typeof body.id === 'string' &&
      body.id.length > 0 &&
      body.id.length < 200
    ) {
      return jsonResponse(
        request,
        await catalogDetails(body.provider, body.id, user.id, admin),
      );
    }

    return jsonResponse(request, { error: 'Ongeldige metadata-aanvraag.' }, 400);
  } catch (error) {
    return errorResponse(request, error);
  }
});
