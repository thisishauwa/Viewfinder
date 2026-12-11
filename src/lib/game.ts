import { backdropUrl, getFilm, personCredits, popularAcrossEras, recommendationsFor, yearOf, type TListItem } from './tmdb'
import type { Film } from './types'

// ---- Round types -------------------------------------------------------------
export type VersusKind = 'older' | 'longer' | 'rated' | 'earned' | 'budget'
export type Round =
  | { type: 'versus'; kind: VersusKind; films: [Film, Film]; answer: 0 | 1 }
  | { type: 'ladder'; film: Film; options: Film[]; clues: string[] }
  | { type: 'cast'; film: Film; options: Film[]; names: string[] }
  | { type: 'line'; film: Film; options: Film[]; line: string; isTagline: boolean }
  | { type: 'timeline'; films: Film[] } // films in random order; answer is by year
  | { type: 'odd'; options: Film[]; odd: Film; link: string } // three share `link`
  | { type: 'director'; film: Film; names: string[] } // film.director is right
  | { type: 'character'; film: Film; options: Film[]; character: string; actor: string }
  | { type: 'year'; film: Film }

export const ROUND_NAMES: Record<Round['type'], string> = {
  versus: 'Spot the difference',
  ladder: 'Clue ladder',
  cast: 'Cast connect',
  line: 'Name that line',
  timeline: 'Timeline',
  odd: 'Odd one out',
  director: 'Who directed it?',
  character: 'Character call',
  year: 'Guess the year',
}

export const ROUND_BLURBS: Record<Round['type'], string> = {
  versus: 'Two films. Which came first, ran longer, cost more?',
  ladder: 'Guess early for more points.',
  cast: 'Three names, one film.',
  line: 'A tagline or plot with the title blacked out.',
  timeline: 'Put four films in release order.',
  odd: 'Three share a director or star. Find the one that doesn’t.',
  director: 'Four directors, one film.',
  character: 'Which film has a character with this name?',
  year: 'Slide to the year. Closer means more points.',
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
  budget: 'Which one cost more to make?',
}

export function versusValue(kind: VersusKind, f: Film): string {
  if (kind === 'older') return String(f.year)
  if (kind === 'longer') return hm(f.runtime)
  if (kind === 'rated') return (f.rating ?? 0).toFixed(1)
  if (kind === 'budget') return f.budget ? money(f.budget) : 'n/a'
  return f.revenue ? money(f.revenue) : 'n/a'
}

// ---- Scoring -----------------------------------------------------------------
export const yearPoints = (diff: number) => (diff === 0 ? 400 : diff === 1 ? 300 : diff === 2 ? 200 : diff <= 4 ? 100 : 0)
export const timelineOrder = (films: Film[]) => [...films].sort((a, b) => a.year - b.year).map((f) => f.id)

// ---- Pool ----------------------------------------------------------------------
export async function loadPool(): Promise<{ films: Film[]; list: TListItem[] }> {
  const list = await popularAcrossEras(4)
  const picks = shuffle(list).slice(0, 16)
  const films = (await Promise.all(picks.map((r) => getFilm(r.id).catch(() => null))))
    .filter((f): f is Film => !!f && !!f.backdrop && f.cast.length >= 2 && f.runtime > 0)
  return { films, list }
}

const lite = (r: TListItem): Film => ({
  id: r.id, title: r.title, year: yearOf(r.release_date), runtime: 0, director: '', cast: [], castIds: [], characters: [],
  genres: [], countries: [], keywords: [], stills: [], language: r.original_language, overview: r.overview ?? '',
  backdrop: backdropUrl(r.backdrop_path, 'original'), backdropSm: backdropUrl(r.backdrop_path),
})

export type Ctx = { films: Film[]; list: TListItem[]; used: Set<number> }

const take = (c: Ctx, ok: (f: Film) => boolean = () => true) => {
  const f = shuffle(c.films).find((x) => !c.used.has(x.id) && ok(x))
  if (f) c.used.add(f.id)
  return f
}

// ---- Spot the difference ------------------------------------------------------
function ratio(x?: number, y?: number, lo = 1.1, hi = 2.2) {
  if (!x || !y) return false
  const r = Math.max(x, y) / Math.min(x, y)
  return r >= lo && r <= hi
}
const CLOSE: Record<VersusKind, (a: Film, b: Film) => boolean> = {
  older: (a, b) => a.year !== b.year && Math.abs(a.year - b.year) <= 6,
  longer: (a, b) => Math.abs(a.runtime - b.runtime) >= 4 && Math.abs(a.runtime - b.runtime) <= 22 && Math.abs(a.year - b.year) <= 15,
  rated: (a, b) => Math.abs((a.rating ?? 0) - (b.rating ?? 0)) >= 0.1 && Math.abs((a.rating ?? 0) - (b.rating ?? 0)) <= 0.5 && Math.abs(a.year - b.year) <= 20,
  earned: (a, b) => ratio(a.revenue, b.revenue, 1.1, 2.2) && Math.abs(a.year - b.year) <= 12,
  budget: (a, b) => ratio(a.budget, b.budget, 1.15, 2.5) && Math.abs(a.year - b.year) <= 12,
}
const value = (k: VersusKind, f: Film) =>
  k === 'older' ? -f.year : k === 'longer' ? f.runtime : k === 'rated' ? f.rating ?? 0 : k === 'budget' ? f.budget ?? 0 : f.revenue ?? 0

async function versus(c: Ctx): Promise<Round | null> {
  for (const kind of shuffle<VersusKind>(['older', 'longer', 'rated', 'earned', 'budget'])) {
    const free = shuffle(c.films.filter((f) => !c.used.has(f.id)))
    for (const a of free) {
      let b = free.find((x) => x.id !== a.id && CLOSE[kind](a, x))
      if (!b && kind === 'older') {
        const near = shuffle(c.list.filter((r) => !c.used.has(r.id) && r.id !== a.id && Math.abs(yearOf(r.release_date) - a.year) <= 6 && yearOf(r.release_date) !== a.year))[0]
        if (near) b = await getFilm(near.id).catch(() => undefined)
      }
      if (!b || !b.backdrop) continue
      c.used.add(a.id).add(b.id)
      const pair: [Film, Film] = Math.random() < 0.5 ? [a, b] : [b, a]
      return { type: 'versus', kind, films: pair, answer: value(kind, pair[0]) > value(kind, pair[1]) ? 0 : 1 }
    }
  }
  return null
}

// ---- Look-alike wrong answers: same language, similar era ---------------------
// Never offer a sequel or spin-off of the answer: they share casts and characters,
// so two options would be right. Titles sharing a real word count as one franchise.
const STOP = new Set(['the', 'and', 'of', 'a', 'an', 'in', 'on', 'to', 'for', 'part', 'movie', 'film', 'with', 'from', 'chapter'])
const titleWords = (t: string) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w))
export const sameFranchise = (a: string, b: string) => {
  const wa = new Set(titleWords(a))
  return titleWords(b).some((w) => wa.has(w))
}

async function lookalikes(film: Film, c: Ctx, strict = true): Promise<Film[] | null> {
  const near = (y: number) => Math.abs(y - film.year) <= 15
  const similar = (await recommendationsFor(film.id).catch(() => [] as TListItem[])).filter((r) =>
    r.id !== film.id && !c.used.has(r.id) && r.backdrop_path && (r.vote_count ?? 0) >= 1000 &&
    r.original_language === film.language && near(yearOf(r.release_date)) && !sameFranchise(r.title, film.title))
  // One option per franchise among the wrong answers too.
  const distinct: TListItem[] = []
  for (const r of shuffle(similar)) if (!distinct.some((d) => sameFranchise(d.title, r.title))) distinct.push(r)
  let picks = distinct.slice(0, 3).map(lite)
  if (picks.length < 3) {
    const fill = shuffle(c.list.filter((r) => r.id !== film.id && !c.used.has(r.id) && !picks.some((p) => p.id === r.id || sameFranchise(p.title, r.title)) &&
      r.original_language === film.language && near(yearOf(r.release_date)) && !sameFranchise(r.title, film.title)))
    picks = [...picks, ...fill.slice(0, 3 - picks.length).map(lite)]
  }
  if (picks.length < 3) {
    if (strict) return null
    const fill = shuffle(c.films.filter((f) => f.id !== film.id && !c.used.has(f.id) && !picks.some((p) => p.id === f.id) && !sameFranchise(f.title, film.title)))
    picks = [...picks, ...fill.slice(0, 3 - picks.length)]
  }
  picks.forEach((p) => c.used.add(p.id))
  return shuffle([film, ...picks])
}

// Full details (cast, characters) for options that only came from a list.
async function details(fs: Film[]): Promise<Film[]> {
  return (await Promise.all(fs.map((f) => (f.cast.length ? f : getFilm(f.id).catch(() => f))))) as Film[]
}

async function withOptions(c: Ctx, ok: (f: Film) => boolean) {
  for (let tries = 0; tries < 5; tries++) {
    const f = take(c, ok)
    if (!f) break
    const options = await lookalikes(f, c, tries < 4)
    if (options) return { film: f, options }
  }
  return null
}

export function redact(text: string, title: string) {
  const words = title.replace(/[^\p{L}\p{N}\s]/gu, '').split(/\s+/).filter((w) => w.length > 3)
  const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return words.reduce((t, w) => t.replace(new RegExp(`[\\p{L}\\p{N}]*${esc(w)}[\\p{L}\\p{N}]*`, 'giu'), '▇▇▇'), text)
}
function firstSentence(t: string) {
  const m = t.match(/^.{40,200}?[.!?](\s|$)/)
  return (m ? m[0] : t.slice(0, 180) + '…').trim()
}

// ---- Builders ----------------------------------------------------------------
export const BUILD: Record<Round['type'], (c: Ctx) => Promise<Round | null>> = {
  versus,

  async ladder(c) {
    const r = await withOptions(c, (f) => !!f.overview)
    if (!r) return null
    const f = r.film
    return {
      type: 'ladder', film: f, options: r.options,
      clues: [firstSentence(redact(f.overview, f.title)), `${f.year} · ${f.genres.slice(0, 2).join(', ')}`, `Starring ${f.cast[0]}`, `Directed by ${f.director}`],
    }
  },

  // No wrong option may share two or more of the three names.
  async cast(c) {
    for (let tries = 0; tries < 4; tries++) {
      const r = await withOptions(c, (f) => f.cast.length >= 3)
      if (!r) return null
      const names = r.film.cast.slice(0, 3)
      const others = await details(r.options.filter((o) => o.id !== r.film.id))
      const clash = others.some((o) => o.cast.filter((n) => names.includes(n)).length >= 2)
      if (!clash) return { type: 'cast', film: r.film, options: r.options, names }
    }
    return null
  },

  async line(c) {
    const r = (await withOptions(c, (f) => !!f.tagline)) ?? (await withOptions(c, (f) => !!f.overview))
    if (!r) return null
    const f = r.film
    return { type: 'line', film: f, options: r.options, line: f.tagline ? redact(f.tagline, f.title) : firstSentence(redact(f.overview, f.title)), isTagline: !!f.tagline }
  },

  // Four films within about 20 years of each other, all different years.
  async timeline(c) {
    const pool = shuffle(c.list.filter((r) => !c.used.has(r.id)))
    for (const anchor of pool) {
      const y = yearOf(anchor.release_date)
      const group: TListItem[] = [anchor]
      for (const r of pool) {
        const ry = yearOf(r.release_date)
        if (group.length < 4 && r.id !== anchor.id && Math.abs(ry - y) <= 10 && !group.some((g) => yearOf(g.release_date) === ry)) group.push(r)
      }
      if (group.length === 4) {
        group.forEach((g) => c.used.add(g.id))
        return { type: 'timeline', films: shuffle(group.map(lite)) }
      }
    }
    return null
  },

  // Three films by the same director (or with the same star), plus one that isn't.
  async odd(c) {
    for (let tries = 0; tries < 4; tries++) {
      const f = take(c, (x) => !!x.directorId || x.castIds.length > 0)
      if (!f) return null
      const byDirector = tries % 2 === 0 && !!f.directorId
      const personId = byDirector ? f.directorId! : f.castIds[0]
      const person = byDirector ? f.director : f.cast[0]
      const credits = await personCredits(personId).catch(() => null)
      if (!credits) continue
      const theirs = (byDirector ? credits.crew.filter((x) => x.job === 'Director') : credits.cast.filter((x) => (x.order ?? 99) <= 2))
        .filter((x) => x.id !== f.id && !c.used.has(x.id) && x.backdrop_path && (x.vote_count ?? 0) >= 400)
      const twins = shuffle([...new Map(theirs.map((x) => [x.id, x])).values()]).slice(0, 2)
      if (twins.length < 2) continue
      const all = new Set([...credits.crew, ...credits.cast].map((x) => x.id))
      const recs = (await recommendationsFor(f.id).catch(() => [] as TListItem[])).filter((r) =>
        !all.has(r.id) && !c.used.has(r.id) && r.backdrop_path && (r.vote_count ?? 0) >= 300 && Math.abs(yearOf(r.release_date) - f.year) <= 15 &&
        ![f, ...twins].some((x) => sameFranchise(x.title, r.title)))
      const odd = recs[0]
      if (!odd) continue
      const three = [f, ...twins.map(lite)]
      three.forEach((x) => c.used.add(x.id)); c.used.add(odd.id)
      return { type: 'odd', options: shuffle([...three, lite(odd)]), odd: lite(odd), link: byDirector ? `directed by ${person}` : `starring ${person}` }
    }
    return null
  },

  // The wrong names are well-known directors of similar films from a similar era,
  // so no obscure name gives the answer away.
  async director(c) {
    for (let tries = 0; tries < 4; tries++) {
      const f = take(c, (x) => x.director !== 'Unknown')
      if (!f) return null
      const famous = (await recommendationsFor(f.id).catch(() => [] as TListItem[]))
        .filter((r) => (r.vote_count ?? 0) >= 1500 && Math.abs(yearOf(r.release_date) - f.year) <= 20)
      const others: string[] = []
      const consider = (d?: string) => { if (d && d !== 'Unknown' && d !== f.director && !others.includes(d) && others.length < 3) others.push(d) }
      for (const r of shuffle(famous).slice(0, 8)) {
        if (others.length >= 3) break
        consider((await getFilm(r.id).catch(() => null))?.director)
      }
      // Top up from the pool's directors (all well-known films), nearest era first.
      for (const x of [...c.films].sort((a, b) => Math.abs(a.year - f.year) - Math.abs(b.year - f.year))) consider(x.director)
      if (others.length === 3) return { type: 'director', film: f, names: shuffle([f.director, ...others]) }
    }
    return null
  },

  // A full character name, and none of the wrong options may have that character.
  async character(c) {
    const ok = (f: Film) => {
      const plain = (f.characters[0] ?? '').split('/')[0].trim()
      const last = plain.toLowerCase().split(' ').pop() ?? ''
      // No character name that gives the title away ("Robert 'Rocky' Balboa" in Rocky).
      return plain.split(/\s+/).length >= 2 && plain.length >= 7 && !/himself|herself|narrator|voice|uncredited/i.test(plain) &&
        !f.title.toLowerCase().includes(last) && !sameFranchise(plain, f.title)
    }
    for (let tries = 0; tries < 4; tries++) {
      const r = await withOptions(c, ok)
      if (!r) return null
      const character = r.film.characters[0].split('/')[0].trim()
      const surname = character.toLowerCase().split(' ').pop() ?? ''
      const others = await details(r.options.filter((o) => o.id !== r.film.id))
      const clash = others.some((o) => o.characters.some((ch) => ch.toLowerCase().includes(surname)))
      if (!clash) return { type: 'character', film: r.film, options: r.options, character, actor: r.film.cast[0] }
    }
    return null
  },

  async year(c) {
    const f = take(c, (x) => x.year > 1900)
    return f ? { type: 'year', film: f } : null
  },
}

// Six rounds, all different kinds, in a fresh order each episode.
export async function buildEpisode(count = 6): Promise<Round[]> {
  const { films, list } = await loadPool()
  const c: Ctx = { films, list, used: new Set() }
  const rounds: Round[] = []
  for (const type of shuffle(Object.keys(BUILD) as Round['type'][])) {
    if (rounds.length >= count) break
    const r = await BUILD[type](c).catch(() => null)
    if (r) rounds.push(r)
  }
  return rounds
}

export function factFor(f: Film): string {
  if (!f.director) return `${f.title} (${f.year}).`
  const parts = [`${f.title} (${f.year})`, `directed by ${f.director}`]
  if (f.cast.length) parts.push(`with ${f.cast.slice(0, 2).join(' and ')}`)
  return `${parts.join(', ')}. ${hm(f.runtime)}${f.revenue ? `, ${money(f.revenue)} worldwide` : ''}.`
}
