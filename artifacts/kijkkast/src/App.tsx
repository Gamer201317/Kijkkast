import { useEffect, useRef, useState } from 'react';
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, Route, Switch, Router as WouterRouter } from 'wouter';
import type { User } from '@supabase/supabase-js';
import { ArrowLeft, BookOpen, Check, ChevronDown, Disc3, Film, Heart, Library, LoaderCircle, LockKeyhole, LogOut, Plus, Search, Settings as SettingsIcon, SlidersHorizontal, Sparkles, Star, Tv, X } from 'lucide-react';
import { authApi, libraryApi, metadataApi, providerApi } from '@/lib/kijkkast-api';
import { isSupabaseConfigured } from '@/lib/supabase';
import NotFound from '@/pages/not-found';
import './index.css';

type MediaType = 'movie' | 'tv' | 'music' | 'book';
type Status = 'planned' | 'in_library' | 'watched' | 'finished';
type LibraryItem = {
  id: string; mediaType: MediaType; title: string; creator?: string | null; releaseYear?: number | null;
  overview?: string | null; posterUrl?: string | null; backdropUrl?: string | null; genres?: string[]; cast?: string[];
  director?: string | null; tmdbId?: number | null; imdbId?: string | null; imdbRating?: number | null;
  rottenTomatoesScore?: number | null; tmdbRating?: number | null; sourceId?: string | null;
  sourceProvider?: string | null; sourceRating?: number | null; sourceRatingCount?: number | null;
  sourceUrl?: string | null; isbn?: string | null; pages?: number | null; format?: string | null;
  status: Status; isFavorite: boolean; addedAt?: string;
};
type SearchResult = Partial<LibraryItem> & { id?: string; tmdbId?: number; provider?: string; rating?: number | null; ratingCount?: number | null };
type Summary = { total: number; movies: number; series: number; music: number; books: number; recentItems?: LibraryItem[] };
const queryClient = new QueryClient();
const categories: { key: MediaType; label: string; icon: typeof Film }[] = [
  { key: 'movie', label: 'Films', icon: Film }, { key: 'tv', label: 'Series', icon: Tv },
  { key: 'music', label: 'Muziek', icon: Disc3 }, { key: 'book', label: 'Boeken', icon: BookOpen },
];
const statusLabels: Record<Status, string> = { planned: 'Op mijn lijst', in_library: 'In collectie', watched: 'Gezien', finished: 'Uitgelezen' };
const kindLabels: Record<MediaType, string> = { movie: 'Film', tv: 'Serie', music: 'Muziek', book: 'Boek' };
const emptySummary: Summary = { total: 0, movies: 0, series: 0, music: 0, books: 0 };
function message(error: unknown, fallback: string) {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') return error.message;
  return fallback;
}
function AppFrame({ children }: { children: React.ReactNode }) {
  return <div className="app-shell"><div className="grain" />
    <header className="topbar"><Link href="/" className="brand" data-testid="link-home"><span className="brand-mark"><Library size={20} /></span><span><span className="brand-title">Kijkkast</span><span className="brand-sub">jouw mediacollectie</span></span></Link>
      <div className="header-right"><span className="privacy-note"><Sparkles size={13} /> Een plek voor wat blijft hangen</span><Link href="/settings" className="icon-button" aria-label="Instellingen" title="Instellingen" data-testid="link-settings"><SettingsIcon size={17} /></Link></div>
    </header>{children}
  </div>;
}
function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const queryClient = useQueryClient();
  const lastUserId = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setReady(true);
      return;
    }
    try {
      return authApi.subscribe((_event, session) => {
        const nextUserId = session?.user.id ?? null;
        if (lastUserId.current !== undefined && lastUserId.current !== nextUserId) {
          queryClient.removeQueries({ queryKey: ['library'] });
          queryClient.removeQueries({ queryKey: ['library-summary'] });
          queryClient.removeQueries({ queryKey: ['provider-status'] });
        }
        lastUserId.current = nextUserId;
        setUser(session?.user ?? null);
        setReady(true);
      });
    } catch {
      setReady(true);
      return undefined;
    }
  }, [queryClient]);
  return { user, ready, setUser };
}
function BrowsePage({ user, ready }: { user: User | null; ready: boolean }) {
  const [category, setCategory] = useState<MediaType>('movie');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const [selected, setSelected] = useState<LibraryItem | null>(null);
  const [editing, setEditing] = useState<LibraryItem | null>(null);
  const client = useQueryClient();
  const itemsQuery = useQuery({ queryKey: ['library', category, search], queryFn: () => libraryApi.list({ mediaType: category, search: search.trim() || undefined }), enabled: !!user });
  const summaryQuery = useQuery({ queryKey: ['library-summary'], queryFn: () => libraryApi.summary(), enabled: !!user });
  const items = (itemsQuery.data ?? []) as LibraryItem[];
  const summary = (summaryQuery.data ?? emptySummary) as Summary;
  const refresh = () => { void client.invalidateQueries({ queryKey: ['library'] }); void client.invalidateQueries({ queryKey: ['library-summary'] }); };
  const update = useMutation({ mutationFn: ({ id, patch }: { id: LibraryItem['id']; patch: Partial<LibraryItem> }) => libraryApi.update(id, patch), onSuccess: (updated: LibraryItem) => { refresh(); setSelected((current) => current?.id === updated.id ? updated : current); } });
  const changeStatus = (item: LibraryItem, status: Status) => update.mutate({ id: item.id, patch: { status } });
  const toggleFavorite = (item: LibraryItem) => update.mutate({ id: item.id, patch: { isFavorite: !item.isFavorite } });
  const signedOut = ready && !user;
  const cat = categories.find((c) => c.key === category)!;
  return <AppFrame><main className="page-wrap">
    <div className="hero-line"><div><div className="eyebrow">Een plek voor alles wat blijft hangen</div><h1 className="hero-title">{user ? <>Jouw eigen <em>kijkkast.</em></> : <>Alles wat je raakt,<br /><em>bewaar je hier.</em></>}</h1></div><p className="hero-caption">Films voor later, platen op repeat, verhalen die je wilt bewaren. Alles wat van jou is, op één plek.</p></div>
    {signedOut ? <section className="empty-state auth-prompt"><div className="empty-icon"><LockKeyhole size={22} /></div><h3>Jouw kast wacht op je</h3><p>Meld je aan om je verzameling te bekijken, titels toe te voegen en favorieten te bewaren.</p><Link className="button-primary" href="/settings">Naar je account <ArrowLeft size={14} /></Link></section> : !ready ? <div className="collection-loading"><div className="loading-line" /><div className="loading-panel" /><div className="media-grid">{Array.from({ length: 5 }, (_, i) => <div className="skeleton" key={i} />)}</div></div> : <>
      <section className="summary-strip" aria-label="Collectieoverzicht"><div className="summary-cell total"><div><div className="summary-label">In jouw collectie</div><div className="summary-number">{summaryQuery.isLoading ? '—' : summary.total ?? 0}</div></div><Sparkles size={20} className="summary-glyph" /></div>
        {[{ label: 'Films', count: summary.movies, icon: Film }, { label: 'Series', count: summary.series, icon: Tv }, { label: 'Muziek', count: summary.music, icon: Disc3 }, { label: 'Boeken', count: summary.books, icon: BookOpen }].map(({ label, count, icon: Icon }) => <div className="summary-cell" key={label}><div><div className="summary-label">{label}</div><div className="summary-number">{summaryQuery.isLoading ? '—' : count ?? 0}</div></div><Icon size={17} className="summary-glyph" /></div>)}
      </section>
      <div className="toolbar"><nav className="tabs" aria-label="Collectiecategorieën">{categories.map(({ key, label, icon: Icon }) => <button key={key} className={`tab ${category === key ? 'active' : ''}`} onClick={() => setCategory(key)} data-testid={`tab-${key}`}><Icon size={14} />{label}</button>)}</nav>
        <div className="toolbar-actions"><label className="searchbox"><Search size={15} /><input aria-label="Zoek in je collectie" data-testid="input-library-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Zoek in je collectie..." /></label><button className="button-primary" onClick={() => setModal(true)} data-testid="button-add-item"><Plus size={15} /> Toevoegen</button></div>
      </div>
      <div className="section-heading"><h2>{cat.label}</h2><span>{items.length} {items.length === 1 ? 'titel' : 'titels'}</span></div>
      {itemsQuery.isLoading ? <div className="media-grid" aria-label="Collectie laden">{Array.from({ length: 5 }, (_, i) => <div className="skeleton" key={i} />)}</div>
        : itemsQuery.isError ? <div className="error-state"><div className="empty-icon"><Library size={22} /></div><h3>Je collectie is even niet bereikbaar</h3><p>{message(itemsQuery.error, 'Er ging iets mis bij het ophalen van je titels.')}</p><button className="button-quiet" onClick={() => void itemsQuery.refetch()}>Opnieuw proberen</button></div>
        : !items.length ? <div className="empty-state"><div className="empty-icon"><Library size={22} /></div><h3>{search ? 'Geen titels gevonden' : 'Deze plank is nog leeg'}</h3><p>{search ? `Niets gevonden voor “${search}”. Pas je zoekopdracht aan.` : 'Bewaar hier de films, series, muziek en boeken waar je graag naar terugkeert.'}</p>{!search && <button className="button-primary" onClick={() => setModal(true)}><Plus size={15} /> Voeg je eerste titel toe</button>}</div>
        : <div className="media-grid">{items.map((item, index) => <article className="media-card" style={{ animationDelay: `${index * 45}ms` }} key={item.id} data-testid={`card-item-${item.id}`}>
          <button className="poster" onClick={() => setSelected(item)} aria-label={`Bekijk ${item.title}`} data-testid={`button-view-${item.id}`}>{item.posterUrl ? <img src={item.posterUrl} alt={`Omslag: ${item.title}`} loading="lazy" /> : <span className="poster-missing"><Film size={25} /><b>{kindLabels[item.mediaType]}</b></span>}</button>
          <button className={`card-favorite ${item.isFavorite ? 'on' : ''}`} onClick={() => toggleFavorite(item)} aria-label={item.isFavorite ? 'Verwijder favoriet' : 'Markeer als favoriet'} data-testid={`button-favorite-${item.id}`}><Heart size={14} fill={item.isFavorite ? 'currentColor' : 'none'} /></button>
          <div className="card-info"><div className="card-title-row"><div className="card-title" title={item.title}>{item.title}</div><span className="card-year">{item.releaseYear || '—'}</span></div><div className="card-meta"><span className="type-label">{kindLabels[item.mediaType]}</span><span className="status-label">{statusLabels[item.status] || item.status}</span></div>{item.sourceRating != null && <div className="card-rating"><Star size={11} fill="currentColor" /> {item.sourceRating.toFixed(1)}<span>/ 5</span></div>}<div className="card-actions"><button className="small-action" onClick={() => setEditing(item)}>Bewerken</button><button className="small-action" onClick={() => setSelected(item)}>Details</button></div></div>
        </article>)}</div>}
      {modal && <AddModal kind={category} onClose={() => setModal(false)} onSaved={refresh} />}
      {selected && <ItemModal item={selected} onClose={() => setSelected(null)} onStatus={changeStatus} onFavorite={toggleFavorite} pending={update.isPending} onEdit={() => { setEditing(selected); setSelected(null); }} onDelete={async () => { if (window.confirm(`“${selected.title}” uit je kast verwijderen?`)) { await libraryApi.remove(selected.id); refresh(); setSelected(null); } }} />}
      {editing && <EditModal item={editing} onClose={() => setEditing(null)} onSaved={refresh} />}
    </>}
  </main></AppFrame>;
}
function AddModal({ kind: initialKind, onClose, onSaved }: { kind: MediaType; onClose: () => void; onSaved: () => void }) {
  const [kind, setKind] = useState(initialKind);
  return <Modal title="Toevoegen aan je kast" close={onClose}><div className="media-kind-pills">{categories.map((item) => <button key={item.key} className={`kind-pill ${kind === item.key ? 'active' : ''}`} onClick={() => setKind(item.key)}>{item.label}</button>)}</div><SearchAdd key={kind} kind={kind} onClose={onClose} onSaved={onSaved} /></Modal>;
}
function SearchAdd({ kind, onClose, onSaved }: { kind: MediaType; onClose: () => void; onSaved: () => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [chosen, setChosen] = useState<SearchResult | null>(null);
  const [detail, setDetail] = useState<SearchResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [manual, setManual] = useState(false);
  const create = useMutation({ mutationFn: (data: any) => libraryApi.create(data), onSuccess: () => { onSaved(); onClose(); } });
  const doSearch = async () => {
    if (query.trim().length < 2) return;
    setBusy(true); setError('');
    try { setResults((await (kind === 'movie' || kind === 'tv' ? metadataApi.search(query.trim(), kind) : metadataApi.searchCatalog(query.trim(), kind))) as SearchResult[]); }
    catch (e) { setError(message(e, 'Zoeken is niet gelukt. Probeer het later opnieuw.')); }
    finally { setBusy(false); }
  };
  const choose = async (result: SearchResult) => {
    setChosen(result); setDetail(null); setError('');
    setBusy(true);
    try {
      const full = kind === 'movie' || kind === 'tv'
        ? await metadataApi.details(kind, result.tmdbId ?? 0)
        : await metadataApi.catalogDetails((result.provider ?? (kind === 'book' ? 'google-books' : 'musicbrainz')) as 'google-books' | 'musicbrainz', result.id ?? result.sourceId ?? '');
      setDetail(full as SearchResult);
    } catch (e) { setError(message(e, 'Extra details zijn tijdelijk niet beschikbaar. Je kunt de gevonden titel toch bewaren.')); }
    finally { setBusy(false); }
  };
  const save = () => {
    if (!chosen) return;
    const data = { ...chosen, ...detail, mediaType: kind, title: detail?.title || chosen.title, status: kind === 'movie' || kind === 'tv' ? 'planned' : 'in_library' };
    const input = (kind === 'movie' || kind === 'tv') ? {
      mediaType: kind, title: data.title, releaseYear: data.releaseYear ?? null, overview: data.overview ?? null, posterUrl: data.posterUrl ?? null,
      backdropUrl: data.backdropUrl ?? null, genres: data.genres ?? [], cast: data.cast ?? [], director: data.director ?? null,
      tmdbId: chosen.tmdbId ?? null, imdbId: data.imdbId ?? null, imdbRating: data.imdbRating ?? null,
      rottenTomatoesScore: data.rottenTomatoesScore ?? null, tmdbRating: data.tmdbRating ?? null, status: 'planned',
    } : {
      mediaType: kind, title: data.title, creator: data.creator ?? null, releaseYear: data.releaseYear ?? null, overview: data.overview ?? null,
      posterUrl: data.posterUrl ?? null, genres: data.genres ?? [], cast: [], sourceId: chosen.id ?? chosen.sourceId ?? null,
      sourceProvider: chosen.provider ?? chosen.sourceProvider ?? (kind === 'book' ? 'google-books' : 'musicbrainz'),
      sourceRating: data.rating ?? data.sourceRating ?? null, sourceRatingCount: data.ratingCount ?? data.sourceRatingCount ?? null,
      sourceUrl: data.sourceUrl ?? null, isbn: data.isbn ?? null, pages: data.pages ?? null, format: data.format ?? null, status: 'in_library',
    };
    create.mutate(input);
  };
  if (manual && (kind === 'music' || kind === 'book')) return <ManualForm kind={kind} onBack={() => setManual(false)} onClose={onClose} onSaved={onSaved} />;
  return chosen ? <><button className="small-action back-action" onClick={() => { setChosen(null); setDetail(null); }}><ArrowLeft size={13} /> Terug naar resultaten</button>{!detail && busy ? <div className="inline-status">Details ophalen…</div> : null}{error && <div className="notice">{error}</div>}<Preview result={{ ...chosen, ...detail, mediaType: kind }} /><div className="modal-actions"><button className="button-quiet" onClick={onClose}>Annuleren</button><button className="button-primary" onClick={save} disabled={create.isPending || (busy && !detail)}>{create.isPending ? <LoaderCircle size={14} /> : <Plus size={15} />} Bewaar titel</button></div>{create.isError && <div className="notice">{message(create.error, 'Opslaan is niet gelukt.')}</div>}</>
    : <><label className="form-label" htmlFor="metadata-query">{kind === 'movie' || kind === 'tv' ? 'Zoek in de filmdatabase' : kind === 'book' ? 'Zoek in Google Books' : 'Zoek albums in MusicBrainz'}</label><div className="metadata-search-row"><input id="metadata-query" className="field" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void doSearch(); } }} placeholder={kind === 'book' ? 'Titel of auteur' : kind === 'music' ? 'Album of artiest' : 'Zoek op titel'} data-testid="input-metadata-search" /><button className="button-primary" onClick={() => void doSearch()} disabled={query.trim().length < 2 || busy} data-testid="button-search-metadata">{busy ? <LoaderCircle size={14} /> : <Search size={15} />} Zoek</button></div>
      {(kind === 'book' || kind === 'music') && <p className="provider-hint">{kind === 'book' ? 'Boeken zoeken we in Google Books. Scores verschijnen waar beschikbaar.' : 'Albums zoeken we in MusicBrainz; waarderingen zijn niet voor elk album beschikbaar.'}</p>}
      {busy && <div className="inline-status">Zoeken…</div>}{error && <div className="notice">{error}</div>}
      {!!results.length && <div className="metadata-results">{results.map((r, i) => <button className="metadata-result" key={`${r.provider}-${r.id ?? r.tmdbId ?? i}`} onClick={() => void choose(r)} data-testid={`button-select-result-${i}`}>{r.posterUrl ? <img className="result-poster" src={r.posterUrl} alt="" /> : <span className="result-poster poster-missing">{kind === 'book' ? <BookOpen size={15} /> : kind === 'music' ? <Disc3 size={15} /> : <Film size={15} />}</span>}<span className="result-main"><span className="result-title">{r.title}</span><span className="result-year">{r.creator || r.releaseYear || 'Jaar onbekend'}{r.creator && r.releaseYear ? ` · ${r.releaseYear}` : ''}</span><span className="result-source">{r.provider || (kind === 'movie' || kind === 'tv' ? 'TMDB' : '')}</span></span>{(r.tmdbRating ?? r.rating) != null && <span className="result-rating"><Star size={11} fill="currentColor" /> {Number(r.tmdbRating ?? r.rating).toFixed(1)}</span>}</button>)}</div>}
      {query.trim().length > 1 && !busy && !error && !results.length && <div className="inline-status">Geen resultaten. Controleer de titel of spelling.</div>}
      {(kind === 'music' || kind === 'book') && <button className="small-action manual-fallback" onClick={() => setManual(true)}>Niet gevonden? Handmatig invoeren</button>}</>;
}
function Preview({ result }: { result: SearchResult }) {
  const kind = result.mediaType || 'movie';
  return <div className="detail-preview">{result.posterUrl ? <img className="detail-poster" src={result.posterUrl} alt={`Omslag: ${result.title}`} /> : <div className="detail-poster poster-missing"><Film size={24} /></div>}<div className="detail-copy"><div className="eyebrow">{kindLabels[kind]}{result.releaseYear ? ` · ${result.releaseYear}` : ''}{result.pages ? ` · ${result.pages} pagina’s` : ''}</div><h3>{result.title}</h3>{result.creator && <div className="cast-line">{kind === 'book' ? 'Auteur' : 'Maker'} · {result.creator}</div>}<div className="rating-row">{result.tmdbRating != null && <span className="rating-chip">TMDB <b>{result.tmdbRating}</b></span>}{result.imdbRating != null && <span className="rating-chip">IMDb <b>{result.imdbRating}</b></span>}{result.rottenTomatoesScore != null && <span className="rating-chip">Rotten Tomatoes <b>{result.rottenTomatoesScore}%</b></span>}{result.rating != null && <span className="rating-chip">Score <b>{result.rating.toFixed(1)} / 5</b></span>}</div>{result.director && <div className="cast-line">Regie · {result.director}</div>}{result.cast?.length ? <div className="cast-line">Met · {result.cast.slice(0, 5).join(', ')}</div> : null}<p>{result.overview || 'Geen beschrijving beschikbaar.'}</p></div></div>;
}
function ManualForm({ kind, onBack, onClose, onSaved }: { kind: 'music' | 'book'; onBack: () => void; onClose: () => void; onSaved: () => void }) {
  const create = useMutation({ mutationFn: (input: any) => libraryApi.create(input), onSuccess: () => { onSaved(); onClose(); } });
  const [error, setError] = useState('');
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const data = new FormData(event.currentTarget); const title = String(data.get('title') || '').trim();
    if (!title) { setError('Vul een titel in om op te slaan.'); return; }
    create.mutate({ mediaType: kind, title, creator: String(data.get('creator') || '').trim() || null, releaseYear: Number(data.get('year')) || null, format: String(data.get('format') || '').trim() || null, overview: String(data.get('overview') || '').trim() || null, posterUrl: String(data.get('posterUrl') || '').trim() || null, isbn: kind === 'book' ? String(data.get('isbn') || '').trim() || null : null, pages: kind === 'book' ? Number(data.get('pages')) || null : null, genres: [], cast: [], status: 'in_library' });
  };
  return <><button className="small-action back-action" onClick={onBack}><ArrowLeft size={13} /> Terug naar zoeken</button><form onSubmit={submit}><div className="notice">{kind === 'music' ? 'Bewaar een album dat je niet in de catalogus vindt.' : 'Voeg een boek toe dat je zelf wilt bewaren.'}</div><div className="form-grid manual-grid"><Field name="title" label="Titel *" required placeholder={kind === 'music' ? 'Album of release' : 'Boektitel'} /><Field name="creator" label={kind === 'music' ? 'Artiest' : 'Auteur'} /><Field name="year" label="Jaar" type="number" /><Field name="format" label={kind === 'music' ? 'Formaat' : 'Editie / formaat'} placeholder={kind === 'music' ? 'Vinyl, cd, digitaal…' : 'Paperback, hardcover…'} />{kind === 'book' && <><Field name="isbn" label="ISBN" /><Field name="pages" label="Pagina’s" type="number" /></>}<Field name="posterUrl" label="Artwork URL" type="url" className="span-two" /><div className="field-block span-two"><label className="form-label" htmlFor="manual-overview">Notitie / beschrijving</label><textarea className="field-area" id="manual-overview" name="overview" placeholder="Wat wil je onthouden?" /></div></div>{error && <div className="inline-status">{error}</div>}{create.isError && <div className="notice">{message(create.error, 'Opslaan is niet gelukt.')}</div>}<div className="modal-actions"><button type="button" className="button-quiet" onClick={onClose}>Annuleren</button><button type="submit" className="button-primary" disabled={create.isPending}>{create.isPending ? <LoaderCircle size={14} /> : <Plus size={15} />} Bewaar in collectie</button></div></form></>;
}
function Field({ name, label, type = 'text', required = false, placeholder, defaultValue, className = '' }: { name: string; label: string; type?: string; required?: boolean; placeholder?: string; defaultValue?: string; className?: string }) {
  return <div className={`field-block ${className}`}><label className="form-label" htmlFor={`field-${name}`}>{label}</label><input className="field" id={`field-${name}`} name={name} type={type} required={required} placeholder={placeholder} defaultValue={defaultValue} /></div>;
}
function ItemModal({ item, onClose, onStatus, onFavorite, pending, onEdit, onDelete }: { item: LibraryItem; onClose: () => void; onStatus: (item: LibraryItem, status: Status) => void; onFavorite: (item: LibraryItem) => void; pending: boolean; onEdit: () => void; onDelete: () => Promise<void> }) {
  return <Modal title="Titel in jouw collectie" close={onClose}><div className="detail-preview">{item.posterUrl ? <img className="detail-poster" src={item.posterUrl} alt={`Omslag: ${item.title}`} /> : <div className="detail-poster poster-missing"><Film size={24} /></div>}<div className="detail-copy"><div className="eyebrow">{kindLabels[item.mediaType]}{item.releaseYear ? ` · ${item.releaseYear}` : ''}</div><h3>{item.title}</h3>{item.creator && <div className="cast-line">{item.mediaType === 'book' ? 'Auteur' : 'Maker'} · {item.creator}</div>}<div className="rating-row">{item.tmdbRating != null && <span className="rating-chip">TMDB <b>{item.tmdbRating}</b></span>}{item.imdbRating != null && <span className="rating-chip">IMDb <b>{item.imdbRating}</b></span>}{item.rottenTomatoesScore != null && <span className="rating-chip">Rotten Tomatoes <b>{item.rottenTomatoesScore}%</b></span>}{item.sourceRating != null && <span className="rating-chip">{item.sourceProvider || 'Score'} <b>{item.sourceRating.toFixed(1)} / 5</b></span>}</div>{item.director && <div className="cast-line">Regie · {item.director}</div>}{item.cast?.length ? <div className="cast-line">Met · {item.cast.join(', ')}</div> : null}<p>{item.overview || 'Geen beschrijving beschikbaar.'}</p>{item.genres?.length ? <div className="cast-line">{item.genres.join(' · ')}</div> : null}</div></div><div className="detail-controls"><label className="form-label" htmlFor="item-status">Status</label><div className="select-wrap"><select id="item-status" className="field-select" value={item.status} disabled={pending} onChange={(e) => onStatus(item, e.target.value as Status)}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><ChevronDown size={15} /></div><button className={`button-quiet favorite-toggle ${item.isFavorite ? 'selected' : ''}`} onClick={() => onFavorite(item)} disabled={pending}><Heart size={15} fill={item.isFavorite ? 'currentColor' : 'none'} />{item.isFavorite ? 'Favoriet' : 'Markeer favoriet'}</button></div><div className="modal-actions"><button className="button-quiet danger-quiet" onClick={() => void onDelete()}>Verwijder uit kast</button><button className="button-quiet" onClick={onEdit}>Bewerken</button><button className="button-primary" onClick={onClose}><Check size={15} /> Klaar</button></div></Modal>;
}
function EditModal({ item, onClose, onSaved }: { item: LibraryItem; onClose: () => void; onSaved: () => void }) {
  const mutation = useMutation({ mutationFn: (patch: any) => libraryApi.update(item.id, patch), onSuccess: () => { onSaved(); onClose(); } });
  const submit = (event: React.FormEvent<HTMLFormElement>) => { event.preventDefault(); const fd = new FormData(event.currentTarget); mutation.mutate({ title: String(fd.get('title')).trim(), creator: String(fd.get('creator') || '').trim() || null, releaseYear: Number(fd.get('year')) || null, overview: String(fd.get('overview') || '').trim() || null, format: String(fd.get('format') || '').trim() || null, status: fd.get('status'), isFavorite: fd.get('favorite') === 'on' }); };
  return <Modal title="Titel bewerken" close={onClose}><form onSubmit={submit}><div className="form-grid"><Field name="title" label="Titel" required defaultValue={item.title} /><Field name="creator" label={item.mediaType === 'book' ? 'Auteur' : 'Maker'} defaultValue={item.creator || ''} /><Field name="year" label="Jaar" type="number" defaultValue={String(item.releaseYear || '')} /><Field name="format" label="Formaat" defaultValue={item.format || ''} /><div className="field-block"><label className="form-label" htmlFor="edit-status">Status</label><select className="field-select" id="edit-status" name="status" defaultValue={item.status}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div><label className="favorite-check"><input type="checkbox" name="favorite" defaultChecked={item.isFavorite} /> Favoriet bewaren</label><div className="field-block span-two"><label className="form-label" htmlFor="edit-overview">Notitie / beschrijving</label><textarea className="field-area" id="edit-overview" name="overview" defaultValue={item.overview || ''} /></div></div>{mutation.isError && <div className="notice">{message(mutation.error, 'Wijzigingen opslaan is niet gelukt.')}</div>}<div className="modal-actions"><button type="button" className="button-quiet" onClick={onClose}>Annuleren</button><button className="button-primary" type="submit" disabled={mutation.isPending}>{mutation.isPending ? <LoaderCircle size={14} /> : <Check size={15} />} Wijzigingen bewaren</button></div></form></Modal>;
}
function Modal({ title, close, children }: { title: string; close: () => void; children: React.ReactNode }) {
  return <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close()}><section className="modal" role="dialog" aria-modal="true" aria-label={title}><div className="modal-head"><h2>{title}</h2><button className="modal-close" onClick={close} aria-label="Sluiten"><X size={19} /></button></div><div className="modal-body">{children}</div></section></div>;
}
function SettingsPage({ user, ready, setUser }: { user: User | null; ready: boolean; setUser: (u: User | null) => void }) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [providerKeys, setProviderKeys] = useState<Record<string, string>>({});
  const [providerFeedback, setProviderFeedback] = useState('');
  const queryClient = useQueryClient();
  const status = useQuery({ queryKey: ['provider-status'], queryFn: () => providerApi.status(), enabled: !!user });
  const doAuth = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setFeedback('');
    const fd = new FormData(event.currentTarget); const email = String(fd.get('email') || '').trim(); const password = String(fd.get('password') || '');
    try {
      if (mode === 'reset') { await authApi.requestPasswordReset(email); setFeedback('Als dit e-mailadres bij ons bekend is, ontvang je een link om je wachtwoord opnieuw in te stellen.'); return; }
      const result = mode === 'signup' ? await authApi.signUp(email, password) : await authApi.signIn(email, password);
      if (result.session) { setUser(result.session.user ?? null); setFeedback(mode === 'signup' ? 'Je account is aangemaakt.' : 'Je bent ingelogd.'); await queryClient.invalidateQueries(); }
      else if (mode === 'signup') setFeedback('Je account is aangemaakt. Controleer je e-mail om je registratie te bevestigen.');
    } catch (e) { setError(message(e, 'Inloggen is niet gelukt. Controleer je gegevens en probeer opnieuw.')); }
  };
  const saveProvider = async (provider: 'tmdb' | 'omdb' | 'google_books') => {
    const key = providerKeys[provider]?.trim(); if (!key) return;
    setProviderFeedback('');
    try { await providerApi.save(provider, key); setProviderKeys((current) => ({ ...current, [provider]: '' })); setProviderFeedback(`${providerLabels[provider]} is gekoppeld.`); await queryClient.invalidateQueries({ queryKey: ['provider-status'] }); }
    catch (e) { setProviderFeedback(message(e, 'De sleutel kon niet worden opgeslagen.')); }
  };
  const removeProvider = async (provider: 'tmdb' | 'omdb' | 'google_books') => {
    try { await providerApi.remove(provider); setProviderFeedback(`${providerLabels[provider]} is ontkoppeld.`); await queryClient.invalidateQueries({ queryKey: ['provider-status'] }); }
    catch (e) { setProviderFeedback(message(e, 'Verwijderen is niet gelukt.')); }
  };
  const providers = (status.data ?? {}) as { tmdb?: boolean; omdb?: boolean; googleBooks?: boolean; musicBrainz?: boolean };
  const isReady = ready;
  return <AppFrame><main className="page-wrap settings-page"><div className="settings-wrap"><div className="settings-heading"><div className="eyebrow">Jouw account, jouw gegevens</div><h1>{user ? 'Instellingen' : 'Welkom bij je kijkkast'}</h1><p>{user ? 'Beheer je account en de bronnen waarmee je titels aanvult.' : 'Log in om je verzameling te openen of maak een eigen plek aan.'}</p></div>
     {!isSupabaseConfigured ? <section className="settings-panel auth-panel"><div className="auth-mark"><LockKeyhole size={19} /></div><h2>Accountbackend nog niet gekoppeld</h2><p>Voeg de Supabase-projectgegevens toe voor lokale ontwikkeling. Op GitHub Pages stel je deze in als repositoryvariabelen.</p><p className="provider-hint">Volg de installatiehandleiding van Kijkkast om accounts, je privécollectie en serverfuncties in te schakelen.</p></section> : !isReady ? <div className="settings-panel"><div className="loading-line" /><div className="loading-line short" /></div> : !user ? <section className="settings-panel auth-panel"><div className="auth-mark"><LockKeyhole size={19} /></div><div className="auth-tabs"><button className={mode === 'signin' ? 'active' : ''} onClick={() => { setMode('signin'); setFeedback(''); }}>Inloggen</button><button className={mode === 'signup' ? 'active' : ''} onClick={() => { setMode('signup'); setFeedback(''); }}>Account maken</button></div><form onSubmit={doAuth}><div className="field-block"><label className="form-label" htmlFor="auth-email">E-mailadres</label><input className="field" id="auth-email" name="email" type="email" autoComplete="email" required placeholder="jij@voorbeeld.nl" data-testid="input-auth-email" /></div>{mode !== 'reset' && <div className="field-block"><label className="form-label" htmlFor="auth-password">Wachtwoord</label><input className="field" id="auth-password" name="password" type="password" minLength={8} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required placeholder="Minimaal 8 tekens" data-testid="input-auth-password" /></div>}{mode === 'reset' && <p className="provider-hint">We sturen je een veilige link om een nieuw wachtwoord in te stellen.</p>}{error && <div className="notice" role="alert">{error}</div>}{feedback && <div className="notice success-notice" role="status">{feedback}</div>}<button className="button-primary auth-submit" type="submit">{mode === 'signup' ? 'Account aanmaken' : mode === 'reset' ? 'Herstellink aanvragen' : 'Inloggen'} <ArrowLeft size={14} /></button></form><div className="auth-links">{mode !== 'reset' ? <button onClick={() => { setMode('reset'); setError(''); setFeedback(''); }}>Wachtwoord vergeten?</button> : <button onClick={() => setMode('signin')}>Terug naar inloggen</button>}</div></section>
    : <><section className="settings-panel account-panel"><div className="account-avatar">{String(user.email || 'K').slice(0, 1).toUpperCase()}</div><div className="account-copy"><div className="summary-label">Aangemeld als</div><strong>{user.email || 'Je account'}</strong><span>Je collectie is gekoppeld aan dit account.</span></div><button className="button-quiet logout-button" onClick={async () => { await authApi.signOut(); setUser(null); await queryClient.invalidateQueries(); }}><LogOut size={14} /> Uitloggen</button></section>
      <div className="section-heading settings-section-heading"><h2>Bronnen voor je collectie</h2><span>Privé opgeslagen</span></div><p className="settings-intro">Koppel je eigen provider-sleutels om filmdetails en catalogusgegevens op te halen. Sleutels worden alleen naar de server verstuurd en zijn hierna niet meer zichtbaar.</p>
      <ProviderCard name="TMDB" provider="tmdb" description="Vereist voor films en series. Levert omslagen, beschrijvingen, genres, cast en beoordelingen." active={!!providers.tmdb} value={providerKeys.tmdb || ''} onChange={(value) => setProviderKeys({ ...providerKeys, tmdb: value })} onSave={() => void saveProvider('tmdb')} onRemove={() => void removeProvider('tmdb')} />
      <ProviderCard name="OMDb" provider="omdb" description="Optioneel. Vult filminformatie aan met IMDb- en Rotten Tomatoes-beoordelingen." active={!!providers.omdb} value={providerKeys.omdb || ''} onChange={(value) => setProviderKeys({ ...providerKeys, omdb: value })} onSave={() => void saveProvider('omdb')} onRemove={() => void removeProvider('omdb')} />
      <ProviderCard name="Google Books" provider="google_books" description="Optioneel. Verhoogt de beschikbaarheid van boekzoekopdrachten en lezersscores." active={!!providers.googleBooks} value={providerKeys.google_books || ''} onChange={(value) => setProviderKeys({ ...providerKeys, google_books: value })} onSave={() => void saveProvider('google_books')} onRemove={() => void removeProvider('google_books')} />
      <section className="provider-card"><div className="provider-top"><div className="provider-brand"><span className="provider-symbol">MB</span><div><div className="provider-name">MusicBrainz</div><div className="provider-role">Albums en communitybeoordelingen</div></div></div><span className={`availability ${providers.musicBrainz ? 'connected' : ''}`}><i />{providers.musicBrainz ? 'Beschikbaar' : 'Niet beschikbaar'}</span></div><p>MusicBrainz heeft geen API-sleutel nodig. De openbare API is beperkt in snelheid en bedoeld voor niet-commercieel gebruik.</p></section>
      {providerFeedback && <div className="inline-status" role="status">{providerFeedback}</div>}{status.isError && <div className="notice">Providerstatus kon niet geladen worden. <button className="inline-link" onClick={() => void status.refetch()}>Opnieuw proberen</button></div>}
      <section className="settings-panel privacy-panel"><div className="provider-brand"><span className="provider-symbol"><SlidersHorizontal size={17} /></span><div><div className="provider-name">Jouw gegevens blijven van jou</div><div className="provider-role">Persoonlijke collectie</div></div></div><p>Kijkkast gebruikt je eigen provider-instellingen alleen voor de functies die jij aanvraagt. Je sleutels worden niet in deze interface getoond of lokaal bewaard.</p></section>
    </>}
  </div></main></AppFrame>;
}
const providerLabels: Record<'tmdb' | 'omdb' | 'google_books', string> = { tmdb: 'TMDB', omdb: 'OMDb', google_books: 'Google Books' };
function ProviderCard({ name, provider, description, active, value, onChange, onSave, onRemove }: { name: string; provider: string; description: string; active: boolean; value: string; onChange: (v: string) => void; onSave: () => void; onRemove: () => void }) {
  return <section className="provider-card"><div className="provider-top"><div className="provider-brand"><span className="provider-symbol">{provider === 'tmdb' ? 'TM' : provider === 'omdb' ? 'OM' : 'GB'}</span><div><div className="provider-name">{name}</div><div className="provider-role">Metadata-provider</div></div></div><span className={`availability ${active ? 'connected' : ''}`}><i />{active ? 'Gekoppeld' : 'Niet gekoppeld'}</span></div><p>{description}</p><div className="provider-setup"><label className="form-label" htmlFor={`key-${provider}`}>{active ? 'Sleutel vervangen' : 'API-sleutel'}</label><div className="metadata-search-row"><input id={`key-${provider}`} className="field" type="password" autoComplete="new-password" value={value} onChange={(e) => onChange(e.target.value)} placeholder={active ? 'Nieuwe sleutel invoeren om te vervangen' : 'Plak je sleutel hier'} data-testid={`input-provider-${provider}`} /><button className="button-primary" onClick={onSave} disabled={!value.trim()}>{active ? 'Vervangen' : 'Opslaan'}</button></div><div className="provider-card-actions">{active && <button className="small-action" onClick={onRemove}>Ontkoppelen</button>}<span className="provider-hint">De sleutel wordt na opslaan leeggemaakt en nooit opnieuw getoond.</span></div></div></section>;
}
function SettingsRoute() {
  const auth = useAuth();
  return <SettingsPage user={auth.user} ready={auth.ready} setUser={auth.setUser} />;
}
function ResetPasswordRoute() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setFeedback('');
    if (password.length < 8 || password !== confirm) { setError(password !== confirm ? 'De wachtwoorden zijn niet gelijk.' : 'Kies een wachtwoord van minimaal 8 tekens.'); return; }
    setBusy(true);
    try { await authApi.updatePassword(password); setFeedback('Je wachtwoord is bijgewerkt. Je kunt nu inloggen.'); }
    catch (e) { setError(message(e, 'Wachtwoord bijwerken is niet gelukt. Vraag een nieuwe herstellink aan.')); }
    finally { setBusy(false); }
  };
  return <AppFrame><main className="page-wrap settings-page"><div className="settings-wrap"><div className="settings-heading"><div className="eyebrow">Accountbeveiliging</div><h1>Nieuw wachtwoord</h1><p>Kies een nieuw wachtwoord voor je Kijkkast-account.</p></div><form className="settings-panel auth-panel" onSubmit={submit}><div className="field-block"><label className="form-label" htmlFor="new-password">Nieuw wachtwoord</label><input className="field" id="new-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></div><div className="field-block"><label className="form-label" htmlFor="confirm-password">Herhaal wachtwoord</label><input className="field" id="confirm-password" type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>{error && <div className="notice" role="alert">{error}</div>}{feedback && <div className="notice success-notice" role="status">{feedback}</div>}<button className="button-primary auth-submit" disabled={busy}>{busy ? <LoaderCircle size={14} /> : <Check size={14} />} Wachtwoord bewaren</button></form><Link href="/settings" className="return-settings"><ArrowLeft size={14} /> Terug naar account</Link></div></main></AppFrame>;
}
function BrowseRoute() {
  const auth = useAuth();
  return <BrowsePage user={auth.user} ready={auth.ready} />;
}
function Router() {
  return <Switch><Route path="/" component={BrowseRoute} /><Route path="/settings" component={SettingsRoute} /><Route path="/reset-password" component={ResetPasswordRoute} /><Route component={NotFound} /></Switch>;
}
function App() {
  return <QueryClientProvider client={queryClient}><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Router /></WouterRouter></QueryClientProvider>;
}
export default App;
