import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { Link, Route, Switch, Router as WouterRouter } from 'wouter';
import {
  useCreateLibraryItem, useGetLibrarySummary, useGetMetadataDetails,
  useGetMetadataStatus, useListLibraryItems, useSearchMetadata, useSearchCatalogMetadata,
  useGetCatalogMetadataDetails, useUpdateLibraryItem,
  getListLibraryItemsQueryKey, getGetLibrarySummaryQueryKey,
} from '@workspace/api-client-react';
import type { CatalogSearchResult, LibraryItem, LibraryItemInput, MetadataDetails, MetadataSearchResult } from '@workspace/api-client-react';
import {
  ArrowLeft, BookOpen, Check, ChevronDown, Clapperboard, Disc3, Film, Heart, Library,
  LoaderCircle, LockKeyhole, Plus, Search, Settings, Sparkles, Star, Tv, X,
} from 'lucide-react';
import NotFound from '@/pages/not-found';
import './index.css';

const queryClient = new QueryClient();
type Category = 'movie' | 'tv' | 'music' | 'book';
const categoryTabs: { key: Category; label: string; icon: typeof Film }[] = [
  { key: 'movie', label: 'Movies', icon: Film },
  { key: 'tv', label: 'Series', icon: Tv },
  { key: 'music', label: 'Music', icon: Disc3 },
  { key: 'book', label: 'Books', icon: BookOpen },
];
const statusNames: Record<string, string> = {
  planned: 'Op mijn lijst', in_library: 'In collectie', watched: 'Gezien', finished: 'Uitgelezen',
};
const typeName: Record<string, string> = { movie: 'Film', tv: 'Serie', music: 'Muziek', book: 'Boek' };
function apiErrorMessage(error: unknown, fallback: string) {
  if (error && typeof error === 'object') {
    const value = error as { message?: unknown; error?: unknown; response?: { data?: { error?: unknown } } };
    const message = value.response?.data?.error ?? value.error ?? value.message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return fallback;
}

function AppFrame({ children }: { children: React.ReactNode }) {
  return <div className="app-shell"><div className="grain" />
    <header className="topbar">
      <Link href="/" className="brand" data-testid="link-home">
        <span className="brand-mark"><Library size={20} strokeWidth={2.4} /></span>
        <span><span className="brand-title">Kijkkast</span><span className="brand-sub">jouw mediacollectie</span></span>
      </Link>
      <div className="header-right">
        <span className="privacy-note"><Library size={13} /> Jouw collectie</span>
        <Link href="/settings" className="icon-button" aria-label="Instellingen" title="Instellingen" data-testid="link-settings"><Settings size={17} /></Link>
      </div>
    </header>
    {children}
  </div>;
}

function BrowsePage() {
  const [category, setCategory] = useState<Category>('movie');
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [activeItem, setActiveItem] = useState<LibraryItem | null>(null);
  const { data: items, isLoading, isError, refetch } = useListLibraryItems({ mediaType: category, search: search.trim() || undefined });
  const { data: summary, isLoading: summaryLoading } = useGetLibrarySummary();
  const queryClient = useQueryClient();
  const update = useUpdateLibraryItem();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListLibraryItemsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetLibrarySummaryQueryKey() });
  };
  const toggleFavorite = (item: LibraryItem) => update.mutate(
    { id: item.id, data: { isFavorite: !item.isFavorite } }, {
      onSuccess: () => {
        invalidate();
        setActiveItem((current) => current?.id === item.id ? { ...current, isFavorite: !item.isFavorite } : current);
      },
    },
  );
  const updateStatus = (item: LibraryItem, status: LibraryItem['status']) => update.mutate(
    { id: item.id, data: { status } }, {
      onSuccess: () => {
        invalidate();
        setActiveItem((current) => current?.id === item.id ? { ...current, status } : current);
      },
    },
  );
  return <AppFrame><main className="page-wrap">
    <div className="hero-line">
      <div><div className="eyebrow">Een plek voor alles wat blijft hangen</div>
        <h1 className="hero-title">Jouw eigen <em>kijkkast.</em></h1></div>
      <p className="hero-caption">Films voor later, platen op repeat, verhalen die je wilt bewaren. Alles wat van jou is, op één plek.</p>
    </div>
    <section className="summary-strip" aria-label="Collectieoverzicht">
      <div className="summary-cell total"><div><div className="summary-label">In jouw collectie</div><div className="summary-number">{summaryLoading ? '—' : summary?.total ?? 0}</div></div><Sparkles size={20} className="summary-glyph" /></div>
      {[
        { label: 'Movies', count: summary?.movies ?? 0, icon: Clapperboard },
        { label: 'Series', count: summary?.series ?? 0, icon: Tv },
        { label: 'Music', count: summary?.music ?? 0, icon: Disc3 },
        { label: 'Books', count: summary?.books ?? 0, icon: BookOpen },
      ].map(({ label, count, icon: Icon }) => <div className="summary-cell" key={label}>
        <div><div className="summary-label">{label}</div><div className="summary-number">{summaryLoading ? '—' : count}</div></div><Icon size={17} className="summary-glyph" />
      </div>)}
    </section>
    <div className="toolbar">
      <nav className="tabs" aria-label="Collectiecategorieën">
        {categoryTabs.map(({ key, label, icon: Icon }) => <button key={key} className={`tab ${category === key ? 'active' : ''}`} onClick={() => setCategory(key)} data-testid={`tab-${key}`}><Icon size={14} style={{ verticalAlign: '-2px', marginRight: 7 }} />{label}</button>)}
      </nav>
      <div className="toolbar-actions">
        <label className="searchbox"><Search size={15} /><input aria-label="Zoek in je collectie" data-testid="input-library-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Zoek in je collectie..." /></label>
        <button className="button-primary" onClick={() => setAddOpen(true)} data-testid="button-add-item"><Plus size={15} /> Toevoegen</button>
      </div>
    </div>
    <div className="section-heading"><h2>{categoryTabs.find(t => t.key === category)?.label}</h2><span>{items?.length ?? 0} {items?.length === 1 ? 'titel' : 'titels'}</span></div>
    {isLoading ? <div className="media-grid" aria-label="Collectie laden">{Array.from({ length: 5 }, (_, i) => <div className="skeleton" key={i} />)}</div>
      : isError ? <div className="error-state"><div className="empty-icon"><Library size={22} /></div><h3>Je collectie is even niet bereikbaar</h3><p>Er ging iets mis bij het ophalen van je titels. Probeer het nog eens.</p><button className="button-quiet" onClick={() => refetch()}>Opnieuw proberen</button></div>
      : !items?.length ? <div className="empty-state"><div className="empty-icon"><Library size={22} /></div><h3>{search ? 'Geen titels gevonden' : 'Deze plank is nog leeg'}</h3><p>{search ? `Niets gevonden voor “${search}”. Pas je zoekopdracht aan.` : 'Bewaar hier de films, series, muziek en boeken waar je graag naar terugkeert.'}</p>{!search && <button className="button-primary" onClick={() => setAddOpen(true)}><Plus size={15} /> Voeg je eerste titel toe</button>}</div>
      : <div className="media-grid">{items.map((item, index) => <article className="media-card" style={{ animationDelay: `${index * 45}ms` }} key={item.id} data-testid={`card-item-${item.id}`}>
        <button className="poster" onClick={() => setActiveItem(item)} aria-label={`Bekijk ${item.title}`} data-testid={`button-view-${item.id}`}>
          {item.posterUrl ? <img src={item.posterUrl} alt={`Poster: ${item.title}`} loading="lazy" /> : <span className="poster-missing"><Film size={25} /><b>{typeName[item.mediaType]}</b></span>}
        </button>
        <button className={`card-favorite ${item.isFavorite ? 'on' : ''}`} onClick={() => toggleFavorite(item)} aria-label={item.isFavorite ? 'Verwijder favoriet' : 'Markeer als favoriet'} data-testid={`button-favorite-${item.id}`}><Heart size={14} fill={item.isFavorite ? 'currentColor' : 'none'} /></button>
        <div className="card-info"><div className="card-title-row"><div className="card-title" title={item.title}>{item.title}</div><span className="card-year">{item.releaseYear || '—'}</span></div>
          <div className="card-meta"><span className="type-label">{typeName[item.mediaType]}</span><span className="status-label">{statusNames[item.status] || item.status}</span></div>
           {item.sourceRating != null && <div className="card-rating"><Star size={11} fill="currentColor" /> {item.sourceRating.toFixed(1)}<span>/ 5 · {item.sourceProvider === 'google-books' ? 'Google Books' : 'MusicBrainz'}</span></div>}
        </div>
      </article>)}</div>}
    {addOpen && <AddModal initialKind={category} onClose={() => setAddOpen(false)} onSaved={invalidate} />}
    {activeItem && <ItemModal item={activeItem} onClose={() => setActiveItem(null)} onStatus={updateStatus} onFavorite={toggleFavorite} pending={update.isPending} />}
  </main></AppFrame>;
}

function AddModal({ initialKind, onClose, onSaved }: { initialKind: Category; onClose: () => void; onSaved: () => void }) {
  const [kind, setKind] = useState<Category>(initialKind);
  return <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
    <section className="modal" role="dialog" aria-modal="true" aria-labelledby="add-title">
      <div className="modal-head"><h2 id="add-title">Toevoegen aan je kast</h2><button className="modal-close" onClick={onClose} aria-label="Sluiten"><X size={19} /></button></div>
      <div className="modal-body">
        <div className="media-kind-pills">{categoryTabs.map(({ key, label }) => <button key={key} className={`kind-pill ${kind === key ? 'active' : ''}`} onClick={() => setKind(key)}>{label}</button>)}</div>
        {kind === 'movie' || kind === 'tv'
          ? <MetadataAdd kind={kind} onSaved={onSaved} onClose={onClose} />
          : <CatalogMetadataAdd kind={kind} onSaved={onSaved} onClose={onClose} />}
      </div>
    </section>
  </div>;
}

function MetadataAdd({ kind, onSaved, onClose }: { kind: 'movie' | 'tv'; onSaved: () => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<MetadataSearchResult | null>(null);
  const params = { query: query.trim() || ' ', mediaType: kind };
  const searchResults = useSearchMetadata(params, { query: { enabled: query.trim().length > 1, queryKey: ['/api/metadata/search', params], staleTime: 30_000 } });
  const detail = useGetMetadataDetails(kind, selected?.tmdbId ?? 0, { query: { enabled: !!selected, queryKey: ['/api/metadata', kind, selected?.tmdbId], staleTime: 60_000 } });
  const create = useCreateLibraryItem();
  const saveTitle = () => {
    const data = detail.data;
    if (!selected) return;
    const input: LibraryItemInput = {
      mediaType: kind, title: data?.title ?? selected.title, releaseYear: data?.releaseYear ?? selected.releaseYear,
      overview: data?.overview ?? selected.overview, posterUrl: data?.posterUrl ?? selected.posterUrl,
      backdropUrl: data?.backdropUrl ?? selected.backdropUrl, genres: data?.genres ?? selected.genres,
      cast: data?.cast ?? selected.cast, tmdbRating: data?.tmdbRating ?? selected.tmdbRating,
      director: data?.director ?? null, imdbId: data?.imdbId ?? null,
      imdbRating: data?.imdbRating ?? null, rottenTomatoesScore: data?.rottenTomatoesScore ?? null,
      tmdbId: selected.tmdbId, status: 'planned',
    };
    create.mutate({ data: input }, { onSuccess: () => { onSaved(); onClose(); } });
  };
  return <>
    {!selected ? <>
      <label className="form-label" htmlFor="metadata-query">Zoek in de filmdatabase</label>
      <div className="metadata-search-row"><input id="metadata-query" className="field" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void searchResults.refetch(); } }} placeholder={kind === 'movie' ? 'Bijvoorbeeld: In the Mood for Love' : 'Bijvoorbeeld: The Bear'} data-testid="input-metadata-search" /><button className="button-primary" onClick={() => void searchResults.refetch()} disabled={query.trim().length < 2 || searchResults.isFetching} data-testid="button-search-metadata"><Search size={15} /> Zoek</button></div>
      {searchResults.isFetching && <div className="inline-status">Zoeken in TMDB…</div>}
      {searchResults.isError && <div className="notice">{apiErrorMessage(searchResults.error, 'De TMDB-zoekopdracht is niet gelukt.')} Controleer de providerinstellingen of probeer later opnieuw.</div>}
      {!!searchResults.data?.length && <div className="metadata-results">{searchResults.data.map((result) => <button className="metadata-result" key={result.tmdbId} onClick={() => setSelected(result)} data-testid={`button-select-result-${result.tmdbId}`}>
        {result.posterUrl ? <img src={result.posterUrl} className="result-poster" alt="" /> : <span className="result-poster poster-missing"><Film size={15} /></span>}
        <span><span className="result-title">{result.title}</span><span className="result-year">{result.releaseYear || 'Jaar onbekend'} · {typeName[result.mediaType]}</span></span>
        {result.tmdbRating != null && <span className="result-rating"><Star size={11} fill="currentColor" /> {result.tmdbRating.toFixed(1)}</span>}
      </button>)}</div>}
      {query.trim().length > 1 && !searchResults.isFetching && !searchResults.isError && searchResults.data?.length === 0 && <div className="inline-status">Geen resultaten. Controleer de titel of spelling.</div>}
    </> : <>
      <button className="small-action" style={{ flex: 'none', marginBottom: 17 }} onClick={() => setSelected(null)}><ArrowLeft size={13} /> Terug naar resultaten</button>
      {detail.isLoading ? <div className="detail-preview"><div className="skeleton" /><div className="inline-status">Details en beoordelingen ophalen…</div></div> : detail.isError ? <div className="notice">{apiErrorMessage(detail.error, 'Extra details en IMDb / Rotten Tomatoes zijn tijdelijk niet beschikbaar.')} Je kunt de gevonden titel toch bewaren met TMDB-gegevens.</div> : null}
      <MetadataPreview result={detail.data ?? selected} />
      <div className="modal-actions"><button className="button-quiet" onClick={onClose}>Annuleren</button><button className="button-primary" onClick={saveTitle} disabled={create.isPending} data-testid="button-save-metadata">{create.isPending ? <LoaderCircle size={14} /> : <Plus size={15} />} Bewaar titel</button></div>
      {create.isError && <div className="notice">Opslaan is niet gelukt. Probeer het opnieuw.</div>}
    </>}
  </>;
}

function MetadataPreview({ result }: { result: MetadataSearchResult | MetadataDetails }) {
  const extended = result as MetadataDetails;
  return <div className="detail-preview">
    {result.posterUrl ? <img className="detail-poster" src={result.posterUrl} alt={`Poster: ${result.title}`} /> : <div className="detail-poster poster-missing"><Film size={24} /></div>}
    <div className="detail-copy"><div className="eyebrow">{typeName[result.mediaType]}{result.releaseYear ? ` · ${result.releaseYear}` : ''}{extended.runtime ? ` · ${extended.runtime} min` : ''}</div>
      <h3>{result.title}</h3>
      <div className="rating-row">
        <span className="rating-chip">TMDB <b>{result.tmdbRating != null ? result.tmdbRating.toFixed(1) : '—'}</b></span>
        <span className="rating-chip">IMDb <b>{extended.imdbRating != null ? extended.imdbRating.toFixed(1) : '—'}</b></span>
        <span className="rating-chip">Rotten Tomatoes <b>{extended.rottenTomatoesScore != null ? `${extended.rottenTomatoesScore}%` : '—'}</b></span>
      </div>
      {extended.director && <div className="cast-line">Regie · {extended.director}</div>}
      {!!result.cast?.length && <div className="cast-line" style={{ marginTop: 5 }}>Cast · {result.cast.slice(0, 5).join(', ')}</div>}
      <p>{result.overview || 'Geen beschrijving beschikbaar.'}</p>
    </div>
  </div>;
}

function CatalogMetadataAdd({ kind, onSaved, onClose }: { kind: 'music' | 'book'; onSaved: () => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selected, setSelected] = useState<CatalogSearchResult | null>(null);
  const [manual, setManual] = useState(false);
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedQuery(query.trim()), 350);
    return () => window.clearTimeout(timeout);
  }, [query]);
  const params = { query: debouncedQuery || ' ', mediaType: kind };
  const searchResults = useSearchCatalogMetadata(params, {
    query: { enabled: debouncedQuery.length > 1, queryKey: ['/api/metadata/catalog-search', params], staleTime: 30_000 },
  });
  const musicDetails = useGetCatalogMetadataDetails('musicbrainz', selected?.id ?? '', {
    query: {
      enabled: selected?.provider === 'musicbrainz',
      queryKey: ['/api/metadata/catalog-details', selected?.provider, selected?.id],
      staleTime: 60_000,
    },
  });
  const create = useCreateLibraryItem();

  if (manual) return <>
    <button className="small-action" style={{ flex: 'none', marginBottom: 16 }} onClick={() => setManual(false)}><ArrowLeft size={13} /> Terug naar zoeken</button>
    <ManualAdd kind={kind} onSaved={onSaved} onClose={onClose} />
  </>;

  const saveTitle = () => {
    if (!selected) return;
    const result = kind === 'music' ? musicDetails.data ?? selected : selected;
    const input: LibraryItemInput = {
      mediaType: kind,
      title: result.title,
      creator: result.creator,
      releaseYear: result.releaseYear,
      overview: result.overview,
      posterUrl: result.posterUrl,
      genres: result.genres,
      cast: [],
      sourceId: result.id,
      sourceProvider: result.provider,
      sourceRating: result.rating,
      sourceRatingCount: result.ratingCount,
      sourceUrl: result.sourceUrl,
      isbn: result.isbn,
      pages: result.pages,
      format: result.format,
      status: 'in_library',
    };
    create.mutate({ data: input }, { onSuccess: () => { onSaved(); onClose(); } });
  };

  const preview = kind === 'music' ? musicDetails.data ?? selected : selected;
  const detailPending = kind === 'music' && musicDetails.isLoading;

  return <>
    {!selected ? <>
      <label className="form-label" htmlFor="catalog-query">{kind === 'book' ? 'Zoek in Google Books' : 'Zoek albums in MusicBrainz'}</label>
      <div className="metadata-search-row">
        <input id="catalog-query" className="field" autoFocus value={query} onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setDebouncedQuery(query.trim()); } }}
          placeholder={kind === 'book' ? 'Titel of auteur, bijvoorbeeld Dune Frank Herbert' : 'Album of artiest, bijvoorbeeld Blue Joni Mitchell'}
          data-testid="input-catalog-search" />
        <button className="button-primary" onClick={() => setDebouncedQuery(query.trim())} disabled={query.trim().length < 2 || searchResults.isFetching} data-testid="button-search-catalog">
          {searchResults.isFetching ? <LoaderCircle size={14} /> : <Search size={15} />} Zoek
        </button>
      </div>
      <div className="provider-hint">
        {kind === 'book'
          ? 'Google Books toont de gemiddelde gebruikersscore en het aantal beoordelingen als die beschikbaar zijn.'
          : 'MusicBrainz-scores lopen van 0 tot 5. De stemmentelling verschijnt zodra je een album selecteert; niet elk album heeft stemmen.'}
      </div>
      {searchResults.isFetching && <div className="inline-status">Zoeken…</div>}
      {searchResults.isError && <div className="notice">{apiErrorMessage(searchResults.error, 'Zoeken is niet gelukt.')} Probeer het later opnieuw.</div>}
      {!!searchResults.data?.length && <div className="metadata-results">{searchResults.data.map((result) => (
        <button className="metadata-result" key={`${result.provider}-${result.id}`} onClick={() => setSelected(result)} data-testid={`button-select-catalog-${result.id}`}>
          {result.posterUrl ? <img src={result.posterUrl} className="result-poster" alt="" onError={(event) => { event.currentTarget.style.display = 'none'; }} /> : <span className="result-poster poster-missing">{kind === 'book' ? <BookOpen size={15} /> : <Disc3 size={15} />}</span>}
          <span className="result-main"><span className="result-title">{result.title}</span>
            <span className="result-year">{result.creator || 'Maker onbekend'} · {result.releaseYear || 'Jaar onbekend'}</span>
            <span className="result-source">{result.provider === 'google-books' ? 'Google Books' : 'MusicBrainz'}{result.ratingCount ? ` · ${result.ratingCount} beoordelingen` : ''}</span>
          </span>
          <span className="result-rating">{result.rating != null ? <><Star size={11} fill="currentColor" /> {result.rating.toFixed(1)}<small>/ 5</small></> : <small>{kind === 'music' ? 'Score na selectie' : 'Geen score'}</small>}</span>
        </button>
      ))}</div>}
      {debouncedQuery.length > 1 && !searchResults.isFetching && !searchResults.isError && searchResults.data?.length === 0 && <div className="inline-status">Geen resultaten. Controleer de titel of spelling.</div>}
      <button className="small-action manual-fallback" onClick={() => setManual(true)}>Niet gevonden? Handmatig invoeren</button>
    </> : <>
      <button className="small-action" style={{ flex: 'none', marginBottom: 17 }} onClick={() => setSelected(null)}><ArrowLeft size={13} /> Terug naar resultaten</button>
      {detailPending && <div className="inline-status">MusicBrainz-beoordeling ophalen…</div>}
      {kind === 'music' && musicDetails.isError && <div className="notice">{apiErrorMessage(musicDetails.error, 'De MusicBrainz-score kon niet worden opgehaald.')} Je kunt het album zonder score bewaren.</div>}
      {preview && <CatalogMetadataPreview result={preview} />}
      <div className="modal-actions">
        <button className="button-quiet" onClick={onClose}>Annuleren</button>
        <button className="button-primary" onClick={saveTitle} disabled={create.isPending || detailPending} data-testid="button-save-catalog">
          {create.isPending ? <LoaderCircle size={14} /> : <Plus size={15} />} Bewaar titel
        </button>
      </div>
      {create.isError && <div className="notice">{apiErrorMessage(create.error, 'Opslaan is niet gelukt.')} Probeer het opnieuw.</div>}
    </>}
  </>;
}

function CatalogMetadataPreview({ result }: { result: CatalogSearchResult }) {
  const ratingLabel = result.provider === 'google-books' ? 'Google Books' : 'MusicBrainz';
  return <div className="detail-preview">
    {result.posterUrl
      ? <img className="detail-poster" src={result.posterUrl} alt={`Omslag: ${result.title}`} onError={(event) => { event.currentTarget.style.visibility = 'hidden'; }} />
      : <div className="detail-poster poster-missing">{result.mediaType === 'book' ? <BookOpen size={24} /> : <Disc3 size={24} />}</div>}
    <div className="detail-copy">
      <div className="eyebrow">{typeName[result.mediaType]}{result.releaseYear ? ` · ${result.releaseYear}` : ''}{result.pages ? ` · ${result.pages} pagina’s` : ''}</div>
      <h3>{result.title}</h3>
      {result.creator && <div className="cast-line">{result.mediaType === 'book' ? 'Auteur' : 'Artiest'} · {result.creator}</div>}
      <div className="rating-row">
        <span className="rating-chip">{ratingLabel} <b>{result.rating != null ? `${result.rating.toFixed(1)} / 5` : 'Geen score'}</b></span>
        {result.ratingCount != null && <span className="rating-chip">{result.ratingCount} {result.provider === 'musicbrainz' ? 'stemmen' : 'beoordelingen'}</span>}
      </div>
      {!!result.genres.length && <div className="cast-line">{result.genres.join(' · ')}</div>}
      {result.isbn && <div className="cast-line" style={{ marginTop: 5 }}>ISBN · {result.isbn}</div>}
      <p>{result.overview || 'Geen beschrijving beschikbaar.'}</p>
      {result.sourceUrl && <a className="source-link" href={result.sourceUrl} target="_blank" rel="noreferrer">Bekijk bron: {ratingLabel}</a>}
    </div>
  </div>;
}

function ManualAdd({ kind, onSaved, onClose }: { kind: 'music' | 'book'; onSaved: () => void; onClose: () => void }) {
  const create = useCreateLibraryItem();
  const [error, setError] = useState('');
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    const title = String(fd.get('title') || '').trim();
    if (!title) { setError('Vul een titel in om op te slaan.'); return; }
    const input: LibraryItemInput = {
      mediaType: kind, title, creator: String(fd.get('creator') || '').trim() || null,
      releaseYear: Number(fd.get('year')) || null, overview: String(fd.get('overview') || '').trim() || null,
      posterUrl: String(fd.get('posterUrl') || '').trim() || null, genres: [], cast: [],
      isbn: kind === 'book' ? String(fd.get('isbn') || '').trim() || null : null,
      pages: kind === 'book' ? Number(fd.get('pages')) || null : null,
      format: String(fd.get('format') || '').trim() || null, status: 'in_library',
    };
    create.mutate({ data: input }, { onSuccess: () => { onSaved(); onClose(); }, onError: () => setError('Opslaan is niet gelukt. Probeer het opnieuw.') });
  };
  return <form onSubmit={submit}>
    <div className="notice">{kind === 'music' ? 'Muziek voeg je handmatig toe. Artwork en gegevens kun je hieronder zelf aanvullen.' : 'Boeken voeg je handmatig toe. Je gegevens blijven bij jouw collectie.'}</div>
    <div className="form-grid" style={{ marginTop: 17 }}>
      <div className="field-block"><label className="form-label" htmlFor="manual-title">Titel *</label><input className="field" id="manual-title" name="title" required maxLength={300} placeholder={kind === 'music' ? 'Album of release' : 'Boektitel'} data-testid="input-manual-title" /></div>
      <div className="field-block"><label className="form-label" htmlFor="manual-creator">{kind === 'music' ? 'Artiest' : 'Auteur'}</label><input className="field" id="manual-creator" name="creator" placeholder={kind === 'music' ? 'Naam artiest' : 'Naam auteur'} data-testid="input-manual-creator" /></div>
      <div className="field-block"><label className="form-label" htmlFor="manual-year">Jaar</label><input className="field" id="manual-year" name="year" type="number" min="0" max="2200" placeholder="2024" /></div>
      <div className="field-block"><label className="form-label" htmlFor="manual-format">{kind === 'music' ? 'Formaat' : 'Editie / formaat'}</label><input className="field" id="manual-format" name="format" placeholder={kind === 'music' ? 'Vinyl, cd, digitaal…' : 'Paperback, hardcover…'} /></div>
      {kind === 'book' && <>
        <div className="field-block"><label className="form-label" htmlFor="manual-isbn">ISBN</label><input className="field" id="manual-isbn" name="isbn" /></div>
        <div className="field-block"><label className="form-label" htmlFor="manual-pages">Pagina’s</label><input className="field" id="manual-pages" name="pages" type="number" min="1" /></div>
      </>}
      <div className="field-block span-two"><label className="form-label" htmlFor="manual-poster">Artwork URL</label><input className="field" id="manual-poster" name="posterUrl" type="url" placeholder="https://" /></div>
      <div className="field-block span-two"><label className="form-label" htmlFor="manual-overview">Notitie / beschrijving</label><textarea className="field-area" id="manual-overview" name="overview" placeholder="Wat wil je onthouden?" /></div>
    </div>
    {error && <div className="inline-status" role="alert">{error}</div>}
    <div className="modal-actions"><button type="button" className="button-quiet" onClick={onClose}>Annuleren</button><button className="button-primary" type="submit" disabled={create.isPending} data-testid="button-save-manual">{create.isPending ? <LoaderCircle size={14} /> : <Plus size={15} />} Bewaar in collectie</button></div>
  </form>;
}

function ItemModal({ item, onClose, onStatus, onFavorite, pending }: {
  item: LibraryItem; onClose: () => void; onStatus: (item: LibraryItem, status: LibraryItem['status']) => void;
  onFavorite: (item: LibraryItem) => void; pending: boolean;
}) {
  const rating = (name: string, value: number | null | undefined, suffix = '') => value == null ? <span className="rating-chip" key={name}>{name} <b>—</b></span> : <span className="rating-chip" key={name}>{name} <b>{value}{suffix}</b></span>;
  return <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="detail-title">
    <div className="modal-head"><h2 id="detail-title">Titel in jouw collectie</h2><button className="modal-close" onClick={onClose} aria-label="Sluiten"><X size={19} /></button></div>
    <div className="modal-body"><div className="detail-preview">
      {item.posterUrl ? <img className="detail-poster" src={item.posterUrl} alt={`Poster: ${item.title}`} /> : <div className="detail-poster poster-missing"><Film size={24} /></div>}
      <div className="detail-copy"><div className="eyebrow">{typeName[item.mediaType]}{item.releaseYear ? ` · ${item.releaseYear}` : ''}</div><h3>{item.title}</h3>
        {item.creator && <div className="cast-line">{item.mediaType === 'book' ? 'Auteur' : 'Artiest'} · {item.creator}</div>}
        {['movie', 'tv'].includes(item.mediaType) && <div className="rating-row">{rating('TMDB', item.tmdbRating)}{rating('IMDb', item.imdbRating)}{rating('Rotten Tomatoes', item.rottenTomatoesScore, '%')}</div>}
        {item.sourceProvider && <div className="rating-row">
          <span className="rating-chip">{item.sourceProvider === 'google-books' ? 'Google Books' : item.sourceProvider === 'musicbrainz' ? 'MusicBrainz' : item.sourceProvider} <b>{item.sourceRating != null ? `${item.sourceRating.toFixed(1)} / 5` : 'Geen score'}</b></span>
          {item.sourceRatingCount != null && <span className="rating-chip">{item.sourceRatingCount} {item.sourceProvider === 'musicbrainz' ? 'stemmen' : 'beoordelingen'}</span>}
        </div>}
        {item.director && <div className="cast-line">Regie · {item.director}</div>}
        {!!item.cast.length && <div className="cast-line" style={{ marginTop: 5 }}>Cast · {item.cast.join(', ')}</div>}
        {!!item.genres.length && <div className="cast-line" style={{ marginTop: 5 }}>{item.genres.join(' · ')}</div>}
        {item.isbn && <div className="cast-line" style={{ marginTop: 5 }}>ISBN · {item.isbn}{item.pages ? ` · ${item.pages} pagina’s` : ''}</div>}
        {item.format && <div className="cast-line" style={{ marginTop: 5 }}>Formaat · {item.format}</div>}
        {item.sourceUrl && <a className="source-link" href={item.sourceUrl} target="_blank" rel="noreferrer">Bekijk bron: {item.sourceProvider === 'google-books' ? 'Google Books' : item.sourceProvider === 'musicbrainz' ? 'MusicBrainz' : 'metadata'}</a>}
        <p>{item.overview || 'Geen beschrijving toegevoegd.'}</p>
      </div>
    </div>
    <div className="field-block" style={{ marginTop: 20 }}><label className="form-label" htmlFor="item-status">Status</label>
      <div style={{ position: 'relative' }}><select id="item-status" className="field-select" value={item.status} disabled={pending} onChange={(e) => onStatus(item, e.target.value as LibraryItem['status'])} data-testid={`select-status-${item.id}`}>
        {(['planned', 'in_library', 'watched', 'finished'] as const).map((status) => <option key={status} value={status}>{statusNames[status]}</option>)}
      </select><ChevronDown size={14} style={{ position: 'absolute', right: 12, top: 13, pointerEvents: 'none', color: '#9d9388' }} /></div>
    </div>
    <div className="modal-actions">
      <div style={{ display: 'flex', gap: 9, marginLeft: 'auto' }}><button className="button-quiet" onClick={() => onFavorite(item)} disabled={pending}><Heart size={14} fill={item.isFavorite ? 'currentColor' : 'none'} /> {item.isFavorite ? 'Favoriet' : 'Favoriet maken'}</button><button className="button-primary" onClick={onClose}><Check size={14} /> Klaar</button></div>
    </div></div>
  </section></div>;
}

function SettingsPage() {
  const providers = useGetMetadataStatus();
  return <AppFrame><main className="page-wrap settings-wrap">
    <Link href="/" className="small-action" style={{ width: 'fit-content', flex: 'none', textDecoration: 'none', marginBottom: 25 }} data-testid="link-back-library"><ArrowLeft size={13} /> Terug naar je collectie</Link>
    <div className="settings-heading"><div className="eyebrow">Jouw kast, jouw regels</div><h1>Instellingen</h1><p>Zo haalt Kijkkast informatie op en wat je zelf kunt instellen.</p></div>
    <div className="section-heading"><h2>Databronnen</h2><span>Providerinformatie</span></div>
    <section className="provider-card">
      <div className="provider-top"><div className="provider-brand"><div className="provider-symbol">TMDB</div><div><div className="provider-name">The Movie Database</div><div className="provider-role">Films & series · kernmetadata</div></div></div>
        <div className="availability"><i />{providers.isLoading ? 'Controleren…' : providers.isError ? 'Niet bereikbaar' : providers.data?.tmdbConfigured ? 'Sleutel ingesteld' : 'Sleutel ontbreekt'}</div></div>
      <p>TMDB levert titels, artwork, synopsis, genres, cast en de TMDB-beoordeling wanneer je een film of serie toevoegt. De gegevens worden opgehaald via de Kijkkast-API. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </section>
    <section className="provider-card">
      <div className="provider-top"><div className="provider-brand"><div className="provider-symbol">OMDb</div><div><div className="provider-name">Open Movie Database</div><div className="provider-role">IMDb & Rotten Tomatoes beoordelingen</div></div></div>
        <div className="availability"><i />{providers.isLoading ? 'Controleren…' : providers.isError ? 'Niet bereikbaar' : providers.data?.omdbConfigured ? 'Sleutel ingesteld' : 'Sleutel ontbreekt'}</div></div>
      <p>OMDb vult waar beschikbaar IMDb- en Rotten Tomatoes-scores aan bij de details van films en series. Niet elke titel heeft beide scores. Ontbrekende scores worden als — getoond. OMDb-data valt onder CC BY-NC 4.0 en is bedoeld voor niet-commercieel gebruik.</p>
      {providers.isError && <div className="notice">De providerstatus kon niet worden gecontroleerd. Probeer het later opnieuw.</div>}
      {providers.data && (!providers.data.tmdbConfigured || !providers.data.omdbConfigured) && <div className="notice">Een of meer metadata-sleutels ontbreken. Voeg TMDB_API_KEY en OMDB_API_KEY toe bij de projectgeheimen en herstart de API.</div>}
    </section>
    <section className="provider-card">
      <div className="provider-top"><div className="provider-brand"><div className="provider-symbol">GB</div><div><div className="provider-name">Google Books</div><div className="provider-role">Boeken zoeken · gemiddelde score en aantal beoordelingen</div></div></div>
        <div className="availability"><i />{providers.isLoading ? 'Controleren…' : providers.data?.googleBooksAvailable ? 'Beschikbaar' : 'Niet bereikbaar'}</div></div>
      <p>Zoek titels en auteurs; Google Books levert waar beschikbaar een gemiddelde lezersscore op 5 en het aantal beoordelingen. Niet elk boek heeft beoordelingen.</p>
    </section>
    <section className="provider-card">
      <div className="provider-top"><div className="provider-brand"><div className="provider-symbol">MB</div><div><div className="provider-name">MusicBrainz</div><div className="provider-role">Albums zoeken · communityscore en stemmen</div></div></div>
        <div className="availability"><i />{providers.isLoading ? 'Controleren…' : providers.data?.musicBrainzAvailable ? 'Beschikbaar' : 'Niet bereikbaar'}</div></div>
      <p>Zoek albums op titel of artiest. Communityscores lopen van 0 tot 5 en zijn alleen beschikbaar als MusicBrainz-stemmen heeft geregistreerd. De score wordt opgehaald wanneer je een album selecteert. De gratis API is bedoeld voor niet-commercieel gebruik.</p>
    </section>
    <div className="section-heading"><h2>Collectie</h2><span>Persoonlijke instellingen</span></div>
    <section className="settings-panel">
       <div className="setting-row"><div><strong>Toegangsbeveiliging</strong><div style={{ marginTop: 5 }}><span>Deze versie heeft nog geen login. Publiceer de collectie niet als die privé moet blijven.</span></div></div><LockKeyhole size={17} color="#f2792f" /></div>
       <div className="setting-row"><div><strong>Music & Books</strong><div style={{ marginTop: 5 }}><span>Zoeken via MusicBrainz en Google Books; handmatig invoeren blijft mogelijk.</span></div></div><span>Zoeken</span></div>
      <div className="setting-row"><div><strong>Metadata-attributie</strong><div style={{ marginTop: 5 }}><span>TMDB voor filminformatie · OMDb voor aanvullende scores.</span></div></div><Sparkles size={17} color="#f2792f" /></div>
    </section>
  </main></AppFrame>;
}

function Router() {
  return <Switch><Route path="/" component={BrowsePage} /><Route path="/settings" component={SettingsPage} /><Route component={NotFound} /></Switch>;
}

function App() {
  return <QueryClientProvider client={queryClient}><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Router /></WouterRouter></QueryClientProvider>;
}

export default App;
