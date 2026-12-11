import { getFilm, keywordReach, popularAcrossEras, type Lite } from './tmdb'
import type { Film } from './types'

const shuffle = <T,>(xs: T[]) => [...xs].sort(() => Math.random() - 0.5)

// Five well-known films from across the decades that pass a check.
export async function pickFilms(n: number, ok: (f: Film) => boolean, exclude: number[] = []): Promise<Film[]> {
  const list = shuffle((await popularAcrossEras(5)).filter((r) => !exclude.includes(r.id)))
  const out: Film[] = []
  for (let k = 0; k < list.length && out.length < n; k += 6) {
    const batch = await Promise.all(list.slice(k, k + 6).map((r) => getFilm(r.id).catch(() => null)))
    for (const f of batch) if (f && ok(f) && out.length < n) out.push(f)
  }
  return out
}

const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

// Right if it's the same TMDB film, or the same title within a year (remakes aside).
export const isMatch = (g: Lite, f: Film) => g.id === f.id || (norm(g.title) === norm(f.title) && Math.abs(g.year - f.year) <= 1)

// ---- Frame by Frame ---------------------------------------------------------------
export const FRAME_POINTS = [600, 500, 400, 300, 200, 100]
export const FRAME_LEVELS = 6
// Zoom per level: tight crop, wider, wider, then whole frames from different scenes.
export const FRAME_ZOOM = [4.2, 2.6, 1.6, 1, 1, 1]

// ---- Plot Detective ---------------------------------------------------------------
const NOISE = /stinger|woman director|short film|duringcredits|aftercredits|^\d+s$|remake|sequel|prequel/i
export const PLOT_POINTS = (revealed: number) => Math.max(100, 800 - 100 * (revealed - 1))

export type Clue = { kind: 'keyword' | 'year' | 'star' | 'genre'; text: string }

// Keywords ordered from vague (shared by thousands of films) to specific (a handful),
// then the year, the genre and the star as last resorts.
export async function plotClues(f: Film): Promise<Clue[]> {
  // No clue may name the title, a character, an actor or the director.
  const banned = [f.title, ...f.characters, ...f.cast, f.director].join(' ').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3)
  const usable = f.keywords.filter((k) => !NOISE.test(k.name) && !banned.some((w) => k.name.toLowerCase().includes(w)))
  const reach = await Promise.all(usable.map(async (k) => ({ k, n: await keywordReach(k.id) })))
  const sorted = reach.filter((r) => r.n > 0).sort((a, b) => b.n - a.n)
  // Spread six picks across the range so the case gets sharper as it goes.
  const take = Math.min(6, sorted.length)
  const picks = Array.from({ length: take }, (_, i) => sorted[Math.round((i * (sorted.length - 1)) / Math.max(1, take - 1))])
  const unique = [...new Map(picks.map((p) => [p.k.id, p])).values()]
  return [
    ...unique.map((p) => ({ kind: 'keyword' as const, text: p.k.name.trim() })),
    { kind: 'genre', text: f.genres.slice(0, 2).join(', ') },
    { kind: 'year', text: `Released in ${f.year}` },
    { kind: 'star', text: `Starring ${f.cast[0]}` },
  ]
}
