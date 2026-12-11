import type { Film } from './types'

// Every TMDB call goes through /api/tmdb, a tiny proxy that adds your token
// server-side (vite.config.ts in dev, api/tmdb.ts on Vercel).

const IMG = 'https://image.tmdb.org/t/p/'

async function get<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v))
  const res = await fetch(`/api/tmdb/${path}?${q}`, { headers: { Accept: 'application/json' } })
  const type = res.headers.get('content-type') || ''
  if (!res.ok || !type.includes('json')) throw new Error(`TMDB ${res.status}`)
  return res.json() as Promise<T>
}

// ---- Genres -------------------------------------------------------------
export const GENRE_IDS: Record<string, number> = {
  Action: 28, Adventure: 12, Animation: 16, Comedy: 35, Crime: 80, Documentary: 99,
  Drama: 18, Family: 10751, Fantasy: 14, History: 36, Horror: 27, Music: 10402,
  Mystery: 9648, Romance: 10749, 'Science Fiction': 878, Thriller: 53, War: 10752, Western: 37,
}

// ---- Shapes -------------------------------------------------------------
export type TListItem = {
  id: number; title: string; release_date?: string; genre_ids?: number[]
  poster_path?: string | null; backdrop_path?: string | null
  vote_average?: number; vote_count?: number; overview?: string; original_language?: string
}
type TList = { results: TListItem[]; total_pages: number }
type TImage = { file_path: string; width: number; iso_639_1: string | null; vote_average: number }
type TVideo = { site: string; type: string; key: string; official?: boolean; iso_639_1?: string }
type TDetail = TListItem & {
  runtime: number | null
  tagline: string | null
  budget: number
  revenue: number
  genres: { id: number; name: string }[]
  origin_country?: string[]
  production_countries?: { iso_3166_1: string }[]
  credits?: { cast: { name: string }[]; crew: { job: string; name: string }[] }
  videos?: { results: TVideo[] }
  images?: { backdrops: TImage[] }
}

export const yearOf = (d?: string) => (d ? Number(d.slice(0, 4)) : 0)
export const backdropUrl = (path?: string | null, size = 'w1280') => (path ? `${IMG}${size}${path}` : undefined)

function pickTrailer(vs: TVideo[] = []): string | undefined {
  const yt = vs.filter((v) => v.site === 'YouTube')
  const rank = (v: TVideo) =>
    (v.type === 'Trailer' ? 0 : v.type === 'Teaser' ? 2 : 4) + (v.official ? 0 : 1) + (v.iso_639_1 === 'en' ? 0 : 0.5)
  return yt.filter((v) => ['Trailer', 'Teaser', 'Clip'].includes(v.type)).sort((a, b) => rank(a) - rank(b))[0]?.key
}

// TMDB's default still is sometimes small (Notorious's is 1470px wide), which
// looks soft full-screen. Prefer a textless still at least 1920px wide,
// best-voted first, and fall back to the default when there isn't one.
function bestBackdrop(d: TDetail): string | null | undefined {
  const sharp = (d.images?.backdrops ?? [])
    .filter((b) => !b.iso_639_1 && b.width >= 1920)
    .sort((a, b) => b.vote_average - a.vote_average || b.width - a.width)
  return sharp[0]?.file_path ?? d.backdrop_path
}

function fromDetail(d: TDetail): Film {
  const still = bestBackdrop(d)
  return {
    id: d.id,
    title: d.title,
    year: yearOf(d.release_date),
    runtime: d.runtime ?? 0,
    director: d.credits?.crew.find((c) => c.job === 'Director')?.name ?? 'Unknown',
    cast: (d.credits?.cast ?? []).slice(0, 4).map((c) => c.name),
    genres: d.genres.map((g) => g.name),
    language: d.original_language,
    countries: [...new Set([...(d.origin_country ?? []), ...(d.production_countries ?? []).map((c) => c.iso_3166_1)])],
    overview: d.overview ?? '',
    tagline: d.tagline || undefined,
    rating: d.vote_average,
    budget: d.budget || undefined,
    revenue: d.revenue || undefined,
    backdrop: backdropUrl(still, 'original'),
    backdropSm: backdropUrl(still),
    poster: d.poster_path ? `${IMG}w342${d.poster_path}` : undefined,
    trailer: pickTrailer(d.videos?.results),
  }
}

const detailCache = new Map<number, Film>()
export async function getFilm(id: number): Promise<Film> {
  const hit = detailCache.get(id)
  if (hit) return hit
  const film = fromDetail(await get<TDetail>(`movie/${id}`, {
    append_to_response: 'credits,videos,images',
    include_video_language: 'en,null',
    include_image_language: 'null',
  }))
  detailCache.set(id, film)
  return film
}

// ---- Search (for "kind of like…") --------------------------------------
export type Lite = { id: number; title: string; year: number }
export async function searchFilms(query: string): Promise<Lite[]> {
  const q = query.trim()
  if (!q) return []
  const res = await get<TList>('search/movie', { query: q, include_adult: 'false' })
  return res.results
    .filter((r) => (r.vote_count ?? 0) > 20)
    .slice(0, 7)
    .map((r) => ({ id: r.id, title: r.title, year: yearOf(r.release_date) }))
}

// ---- Discover helpers used by mood + game -------------------------------
export async function discover(params: Record<string, string | number | undefined>, spread = 5): Promise<TListItem[]> {
  const first = await get<TList>('discover/movie', { include_adult: 'false', include_video: 'false', ...params })
  const pages = Math.min(first.total_pages, spread)
  if (pages <= 1) return first.results
  const page = 1 + Math.floor(Math.random() * pages)
  if (page === 1) return first.results
  const more = await get<TList>('discover/movie', { include_adult: 'false', include_video: 'false', ...params, page })
  return more.results.length ? more.results : first.results
}

export async function recommendationsFor(id: number): Promise<TListItem[]> {
  const [a, b] = await Promise.all([
    get<TList>(`movie/${id}/recommendations`).catch(() => ({ results: [] as TListItem[] })),
    get<TList>(`movie/${id}/similar`).catch(() => ({ results: [] as TListItem[] })),
  ])
  const seen = new Set<number>()
  return [...a.results, ...b.results].filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)))
}
