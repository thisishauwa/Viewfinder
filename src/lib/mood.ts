import { GENRE_IDS, discover, getFilm, recommendationsFor, yearOf, type TListItem } from './tmdb'
import type { Film, MoodChoice, More } from './types'

export const FEELS = ['nostalgic', 'warm', 'dreamy', 'bittersweet', 'playful', 'tense', 'strange', 'epic']
export const GOTS = Object.keys(GENRE_IDS).map((g) => g.toLowerCase())
export const GOOD_FOR = ['a night alone', 'date night', 'a rainy afternoon', 'family time', 'a sleepover with friends', 'a long weekend']

export const DECADES = ['any', '1940', '1950', '1960', '1970', '1980', '1990', '2000', '2010', '2020']
export const LENGTHS: Record<string, string> = { any: 'Any length', short: 'Under 100 min', medium: '100–140 min', long: 'Over 140 min' }
export const COUNTRIES: Record<string, string> = {
  any: 'Anywhere', NG: 'Nigeria', US: 'United States', GB: 'United Kingdom', FR: 'France', KR: 'South Korea',
  JP: 'Japan', IN: 'India', IT: 'Italy', ES: 'Spain', MX: 'Mexico', HK: 'Hong Kong', IR: 'Iran', ZA: 'South Africa',
}
export const EMPTY_MORE: More = { genres: [], decade: 'any', length: 'any', country: 'any', gems: false }
export const moreCount = (m: More) =>
  m.genres.length + (m.decade !== 'any' ? 1 : 0) + (m.length !== 'any' ? 1 : 0) + (m.country !== 'any' ? 1 : 0) + (m.gems ? 1 : 0)

const gid = (name: string) => GENRE_IDS[Object.keys(GENRE_IDS).find((g) => g.toLowerCase() === name.toLowerCase()) ?? '']

type Q = Record<string, string | number>

// How each feeling nudges a TMDB discover query.
function feelParams(feel: string, decadeSet: boolean): Q {
  switch (feel) {
    case 'nostalgic': return decadeSet ? {} : { 'primary_release_date.lte': '2004-12-31' }
    case 'warm': return { without_genres: `${GENRE_IDS.Horror},${GENRE_IDS.Thriller},${GENRE_IDS.War}` }
    case 'dreamy': return { with_genres: `${GENRE_IDS.Fantasy}|${GENRE_IDS.Romance}|${GENRE_IDS.Animation}|${GENRE_IDS.Music}` }
    case 'bittersweet': return { with_genres: `${GENRE_IDS.Drama}` }
    case 'playful': return { with_genres: `${GENRE_IDS.Comedy}|${GENRE_IDS.Animation}|${GENRE_IDS.Family}` }
    case 'tense': return { with_genres: `${GENRE_IDS.Thriller}|${GENRE_IDS.Mystery}|${GENRE_IDS.Crime}|${GENRE_IDS.Horror}` }
    case 'strange': return { with_genres: `${GENRE_IDS.Fantasy}|${GENRE_IDS['Science Fiction']}|${GENRE_IDS.Mystery}` }
    case 'epic': return { 'with_runtime.gte': 130 }
    default: return {}
  }
}

function occasionParams(goodFor: string): Q {
  switch (goodFor) {
    case 'family time': return { certification_country: 'US', 'certification.lte': 'PG', without_genres: `${GENRE_IDS.Horror}` }
    case 'date night': return { without_genres: `${GENRE_IDS.Horror},${GENRE_IDS.War},${GENRE_IDS.Family}` }
    case 'a rainy afternoon': return { 'with_runtime.gte': 95 }
    case 'a sleepover with friends': return { 'with_runtime.lte': 135 }
    case 'a long weekend': return { 'with_runtime.gte': 120 }
    default: return {}
  }
}

function moreParams(m: More): Q {
  const q: Q = {}
  if (m.genres.length) q.with_genres = m.genres.map(gid).filter(Boolean).join(',')
  if (m.decade !== 'any') {
    const d = Number(m.decade)
    q['primary_release_date.gte'] = `${d}-01-01`
    q['primary_release_date.lte'] = `${d + 9}-12-31`
  }
  if (m.length === 'short') q['with_runtime.lte'] = 99
  if (m.length === 'medium') { q['with_runtime.gte'] = 100; q['with_runtime.lte'] = 140 }
  if (m.length === 'long') q['with_runtime.gte'] = 141
  if (m.country !== 'any') q.with_origin_country = m.country
  return q
}

// Later parts win for single values; genre lists are AND-ed together.
function merge(...parts: Q[]): Q {
  const out: Q = {}
  for (const p of parts) {
    for (const [k, v] of Object.entries(p)) {
      if ((k === 'with_genres' || k === 'without_genres') && out[k]) out[k] = `${out[k]},${v}`
      else if (k === 'with_runtime.gte' && out[k]) out[k] = Math.max(Number(out[k]), Number(v))
      else if (k === 'with_runtime.lte' && out[k]) out[k] = Math.min(Number(out[k]), Number(v))
      else out[k] = v
    }
  }
  return out
}

function fitsMore(f: Film, m: More) {
  if (m.length === 'short' && f.runtime > 99) return false
  if (m.length === 'medium' && (f.runtime < 100 || f.runtime > 140)) return false
  if (m.length === 'long' && f.runtime <= 140) return false
  if (m.country !== 'any' && !f.countries.includes(m.country)) return false
  return f.runtime >= 60
}

export function whyLine(m: MoodChoice, film: Film): string {
  const like = m.like && m.like.id !== film.id ? ` Same shelf as ${m.like.title}.` : ''
  return `${m.feel[0].toUpperCase()}${m.feel.slice(1)}, with ${m.got}, for ${m.goodFor}.${like}`
}

const shuffle = <T,>(xs: T[]) => [...xs].sort(() => Math.random() - 0.5)

// Fetch details for a few candidates and return the first that fits every filter.
async function firstFit(cands: TListItem[], m: More): Promise<Film | null> {
  for (const c of cands.slice(0, 6)) {
    const f = await getFilm(c.id).catch(() => null)
    if (f && fitsMore(f, m)) return f
  }
  return null
}

// ---- The pick -------------------------------------------------------------
export async function recommend(mood: MoodChoice, exclude: number[] = []): Promise<Film | null> {
  const m = mood.more
  const genre = gid(mood.got)
  const extra = m.genres.map(gid)
  const skip = (id: number) => exclude.includes(id) || id === mood.like?.id
  const decadeSet = m.decade !== 'any'

  // 1. "Kind of like…" leads: TMDB's recommendations for that film,
  //    kept to the chosen genres and era, and to films people rate well.
  if (mood.like) {
    const recs = (await recommendationsFor(mood.like.id)).filter((r) => {
      const y = yearOf(r.release_date)
      const g = r.genre_ids ?? []
      if (skip(r.id) || !g.includes(genre) || !extra.every((e) => g.includes(e))) return false
      if (g.includes(GENRE_IDS.Documentary) && mood.got !== 'documentary') return false
      if ((r.vote_count ?? 0) < (m.gems ? 80 : 300) || (r.vote_average ?? 0) < 6.4) return false
      if (decadeSet && (y < Number(m.decade) || y > Number(m.decade) + 9)) return false
      if (!decadeSet && mood.feel === 'nostalgic' && y > 2004) return false
      return true
    })
    const hit = await firstFit(shuffle(recs.slice(0, 8)), m)
    if (hit) return hit
  }

  // 2. Otherwise, discover feature films that fit the whole sentence.
  const country = m.country !== 'any'
  const votes: Q = m.gems ? { 'vote_count.gte': country ? 15 : 150, 'vote_count.lte': country ? 400 : 1500 } : { 'vote_count.gte': country ? 40 : 1000 }
  const base: Q = {
    with_genres: String(genre),
    sort_by: 'vote_average.desc',
    'vote_average.gte': country || m.gems ? 6.2 : 6.8,
    'with_runtime.gte': 75,
    'with_runtime.lte': 180,
    ...votes,
  }
  const noDocs: Q = mood.got === 'documentary' || extra.includes(GENRE_IDS.Documentary) ? {} : { without_genres: `${GENRE_IDS.Documentary}` }

  // Strictest first; loosen the mood words before the person's own filters.
  const attempts: Q[] = [
    merge(base, noDocs, feelParams(mood.feel, decadeSet), occasionParams(mood.goodFor), moreParams(m)),
    merge(base, noDocs, feelParams(mood.feel, decadeSet), moreParams(m)),
    merge(base, noDocs, moreParams(m)),
    merge(base, noDocs, moreParams(m), { 'vote_count.gte': 5, 'vote_average.gte': 5.5 }),
  ]
  for (const q of attempts) {
    const pool = (await discover(q)).filter((r) => !skip(r.id))
    if (!pool.length) continue
    const hit = await firstFit(shuffle(pool.slice(0, 12)), m)
    if (hit) return hit
  }
  return null
}
