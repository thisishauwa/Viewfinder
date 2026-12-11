import { backdropUrl, discover, getFilm, recommendationsFor, yearOf, type TListItem } from './tmdb'
import type { Film } from './types'

export type VersusKind = 'older' | 'longer' | 'rated' | 'earned'
export type Round =
  | { type: 'versus'; kind: VersusKind; films: [Film, Film]; answer: 0 | 1 }
  | { type: 'ladder'; film: Film; options: Film[]; clues: string[] }
  | { type: 'cast'; film: Film; options: Film[]; names: string[] }
  | { type: 'line'; film: Film; options: Film[]; line: string; isTagline: boolean }

export const ROUND_NAMES: Record<Round['type'], string> = {
  versus: 'Spot the difference',
  ladder: 'Clue ladder',
  cast: 'Cast connect',
  line: 'Name that line',
}

const shuffle = <T,>(xs: T[]) => {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export const money = (n: number) => (n >= 1e9 ? `$${(n / 1e9).toFixed(1)}B` : `$${Math.round(n / 1e6)}M`)
export const hm = (m: number) => `${Math.floor(m / 60)}h ${m % 60}m`

export const VERSUS_Q: Record<VersusKind, string> = {
  older: 'Which one came out first?',
  longer: 'Which one runs longer?',
  rated: 'Which one do TMDB users rate higher?',
  earned: 'Which one made more at the box office?',
}

export function versusValue(kind: VersusKind, f: Film): string {
  if (kind === 'older') return String(f.year)
  if (kind === 'longer') return hm(f.runtime)
  if (kind === 'rated') return (f.rating ?? 0).toFixed(1)
  return f.revenue ? money(f.revenue) : 'n/a'
}

// ---- The pool ---------------------------------------------------------------
// Well-known films from every era, so rounds can pair like with like.
async function loadPool(): Promise<{ films: Film[]; list: TListItem[] }> {
  const eras: [string, string][] = [['1930-01-01', '1969-12-31'], ['1970-01-01', '1994-12-31'], ['1995-01-01', '2009-12-31'], ['2010-01-01', '2026-12-31']]
  const lists = await Promise.all(eras.map(([from, to]) =>
    discover({ sort_by: 'vote_count.desc', 'vote_count.gte': 1500, 'primary_release_date.gte': from, 'primary_release_date.lte': to }, 4).catch(() => [] as TListItem[])))
  const list = [...new Map(lists.flat().filter((r) => r.backdrop_path).map((r) => [r.id, r])).values()]
  const picks = shuffle(list).slice(0, 14)
  const films = (await Promise.all(picks.map((r) => getFilm(r.id).catch(() => null))))
    .filter((f): f is Film => !!f && !!f.backdrop && f.cast.length >= 2 && f.runtime > 0)
  return { films, list }
}

// ---- Spot the difference: two films close enough that you have to know ----
const CLOSE: Record<VersusKind, (a: Film, b: Film) => boolean> = {
  // Same era, 1 to 6 years apart: no black-and-white next to a blockbuster.
  older: (a, b) => a.year !== b.year && Math.abs(a.year - b.year) <= 6,
  longer: (a, b) => Math.abs(a.runtime - b.runtime) >= 4 && Math.abs(a.runtime - b.runtime) <= 22 && Math.abs(a.year - b.year) <= 15,
  rated: (a, b) => Math.abs((a.rating ?? 0) - (b.rating ?? 0)) >= 0.1 && Math.abs((a.rating ?? 0) - (b.rating ?? 0)) <= 0.5 && Math.abs(a.year - b.year) <= 20,
  earned: (a, b) => {
    if (!a.revenue || !b.revenue) return false
    const r = Math.max(a.revenue, b.revenue) / Math.min(a.revenue, b.revenue)
    return r >= 1.1 && r <= 2.2 && Math.abs(a.year - b.year) <= 12
  },
}
const value = (k: VersusKind, f: Film) =>
  k === 'older' ? -f.year : k === 'longer' ? f.runtime : k === 'rated' ? f.rating ?? 0 : f.revenue ?? 0

async function pickVersus(films: Film[], list: TListItem[], used: Set<number>): Promise<Round | null> {
  for (const kind of shuffle<VersusKind>(['older', 'longer', 'rated', 'earned'])) {
    const free = shuffle(films.filter((f) => !used.has(f.id)))
    for (const a of free) {
      let b = free.find((x) => x.id !== a.id && CLOSE[kind](a, x))
      // For "which came first", look further afield in the wider list for a near neighbour.
      if (!b && kind === 'older') {
        const near = shuffle(list.filter((r) => !used.has(r.id) && r.id !== a.id && Math.abs(yearOf(r.release_date) - a.year) <= 6 && yearOf(r.release_date) !== a.year))[0]
        if (near) b = await getFilm(near.id).catch(() => undefined)
      }
      if (!b || !b.backdrop) continue
      used.add(a.id).add(b.id)
      const pair: [Film, Film] = Math.random() < 0.5 ? [a, b] : [b, a]
      return { type: 'versus', kind, films: pair, answer: value(kind, pair[0]) > value(kind, pair[1]) ? 0 : 1 }
    }
  }
  return null
}

// ---- Wrong answers that look right ------------------------------------------
// Taken from TMDB's films similar to the answer: same language, similar era.
const lite = (r: TListItem): Film => ({
  id: r.id, title: r.title, year: yearOf(r.release_date), runtime: 0, director: '', cast: [], genres: [],
  countries: [], language: r.original_language, overview: r.overview ?? '',
  backdrop: backdropUrl(r.backdrop_path, 'original'), backdropSm: backdropUrl(r.backdrop_path),
})

async function lookalikes(film: Film, pool: Film[], list: TListItem[], used: Set<number>, strict = false): Promise<Film[] | null> {
  const near = (y: number) => Math.abs(y - film.year) <= 15
  const similar = (await recommendationsFor(film.id).catch(() => [] as TListItem[])).filter((r) =>
    r.id !== film.id && !used.has(r.id) && r.backdrop_path && (r.vote_count ?? 0) >= 150 &&
    r.original_language === film.language && near(yearOf(r.release_date)) &&
    r.title.toLowerCase() !== film.title.toLowerCase())
  let picks = shuffle(similar).slice(0, 3).map(lite)
  if (picks.length < 3) {
    const fill = shuffle(list.filter((r) => r.id !== film.id && !used.has(r.id) && !picks.some((p) => p.id === r.id) &&
      r.original_language === film.language && near(yearOf(r.release_date))))
    picks = [...picks, ...fill.slice(0, 3 - picks.length).map(lite)]
  }
  if (picks.length < 3) {
    // Not enough convincing look-alikes: let the caller try another film.
    if (strict) return null
    const fill = shuffle(pool.filter((f) => f.id !== film.id && !used.has(f.id) && !picks.some((p) => p.id === f.id)))
    picks = [...picks, ...fill.slice(0, 3 - picks.length)]
  }
  picks.forEach((p) => used.add(p.id))
  return shuffle([film, ...picks])
}

function redact(text: string, title: string) {
  const words = title.replace(/[^\p{L}\p{N}\s]/gu, '').split(/\s+/).filter((w) => w.length > 3)
  const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // Blank the whole word the title word appears in (robot → robotics too).
  return words.reduce((t, w) => t.replace(new RegExp(`[\\p{L}\\p{N}]*${esc(w)}[\\p{L}\\p{N}]*`, 'giu'), '▇▇▇'), text)
}

function firstSentence(t: string) {
  const m = t.match(/^.{40,200}?[.!?](\s|$)/)
  return (m ? m[0] : t.slice(0, 180) + '…').trim()
}

export async function buildEpisode(): Promise<Round[]> {
  const { films, list } = await loadPool()
  const used = new Set<number>()
  const take = (ok: (f: Film) => boolean = () => true) => {
    const f = films.find((x) => !used.has(x.id) && ok(x))
    if (f) used.add(f.id)
    return f
  }
  const rounds: Round[] = []
  // Try films in turn until one has three convincing wrong answers.
  const withOptions = async (ok: (f: Film) => boolean) => {
    for (let tries = 0; tries < 5; tries++) {
      const f = take(ok)
      if (!f) break
      const options = await lookalikes(f, films, list, used, tries < 4)
      if (options) return { film: f, options }
    }
    return null
  }

  const v1 = await pickVersus(films, list, used)
  if (v1) rounds.push(v1)

  const l = await withOptions(() => true)
  if (l) {
    rounds.push({
      type: 'ladder', film: l.film, options: l.options,
      clues: [
        firstSentence(redact(l.film.overview, l.film.title)),
        `${l.film.year} · ${l.film.genres.slice(0, 2).join(', ')}`,
        `Starring ${l.film.cast[0]}`,
        `Directed by ${l.film.director}`,
      ],
    })
  }

  const c = await withOptions((f) => f.cast.length >= 3)
  if (c) rounds.push({ type: 'cast', film: c.film, options: c.options, names: c.film.cast.slice(0, 3) })

  const n = (await withOptions((f) => !!f.tagline)) ?? (await withOptions(() => true))
  if (n) {
    rounds.push({
      type: 'line', film: n.film, options: n.options,
      line: n.film.tagline ? redact(n.film.tagline, n.film.title) : firstSentence(redact(n.film.overview, n.film.title)),
      isTagline: !!n.film.tagline,
    })
  }

  const v2 = await pickVersus(films, list, used)
  if (v2) rounds.push(v2)
  return rounds
}

export function factFor(f: Film): string {
  const parts = [`${f.title} (${f.year})`, `directed by ${f.director}`]
  if (f.cast.length) parts.push(`with ${f.cast.slice(0, 2).join(' and ')}`)
  return `${parts.join(', ')}. ${hm(f.runtime)}${f.revenue ? `, ${money(f.revenue)} worldwide` : ''}.`
}
