import { discover, getFilm } from './tmdb'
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

async function loadPool(): Promise<Film[]> {
  const [a, b] = await Promise.all([
    discover({ sort_by: 'vote_count.desc', 'vote_count.gte': 3000 }),
    discover({ sort_by: 'vote_average.desc', 'vote_count.gte': 1500 }),
  ])
  const ids = shuffle([...new Set([...a, ...b].map((r) => r.id))]).slice(0, 16)
  const films = await Promise.all(ids.map((id) => getFilm(id).catch(() => null)))
  return films.filter((f): f is Film => !!f && !!f.backdrop && f.cast.length >= 2 && f.runtime > 0)
}

function pickVersus(pool: Film[], used: Set<number>): Round | null {
  const kinds: VersusKind[] = ['older', 'longer', 'rated', 'earned']
  for (const kind of shuffle(kinds)) {
    const free = pool.filter((f) => !used.has(f.id))
    for (let tries = 0; tries < 30; tries++) {
      const [x, y] = shuffle(free).slice(0, 2)
      if (!x || !y) return null
      const vx = kind === 'older' ? -x.year : kind === 'longer' ? x.runtime : kind === 'rated' ? x.rating ?? 0 : x.revenue ?? 0
      const vy = kind === 'older' ? -y.year : kind === 'longer' ? y.runtime : kind === 'rated' ? y.rating ?? 0 : y.revenue ?? 0
      if (kind === 'earned' && (!x.revenue || !y.revenue)) continue
      if (vx === vy || Math.abs(vx - vy) < (kind === 'rated' ? 0.2 : kind === 'earned' ? 5e6 : 2)) continue
      used.add(x.id).add(y.id)
      return { type: 'versus', kind, films: [x, y], answer: vx > vy ? 0 : 1 }
    }
  }
  return null
}

function options(pool: Film[], film: Film) {
  return shuffle([film, ...shuffle(pool.filter((f) => f.id !== film.id)).slice(0, 3)])
}

function redact(text: string, title: string) {
  const words = title.replace(/[^\p{L}\p{N}\s]/gu, '').split(/\s+/).filter((w) => w.length > 3)
  return words.reduce((t, w) => t.replace(new RegExp(w, 'gi'), '▇▇▇'), text)
}

function firstSentence(t: string) {
  const m = t.match(/^.{40,200}?[.!?](\s|$)/)
  return (m ? m[0] : t.slice(0, 180) + '…').trim()
}

export async function buildEpisode(): Promise<Round[]> {
  const pool = await loadPool()
  const used = new Set<number>()
  const take = () => {
    const f = pool.find((x) => !used.has(x.id))
    if (f) used.add(f.id)
    return f
  }
  const rounds: Round[] = []

  const v1 = pickVersus(pool, used)
  if (v1) rounds.push(v1)

  const l = take()
  if (l) {
    rounds.push({
      type: 'ladder', film: l, options: options(pool, l),
      clues: [
        `${l.year} · ${l.genres.slice(0, 2).join(', ')}`,
        `Directed by ${l.director}`,
        `Starring ${l.cast[0]}`,
        firstSentence(redact(l.overview, l.title)),
      ],
    })
  }

  const c = take()
  if (c) rounds.push({ type: 'cast', film: c, options: options(pool, c), names: c.cast.slice(0, 3) })

  const n = pool.find((x) => !used.has(x.id) && !!x.tagline) ?? pool.find((x) => !used.has(x.id))
  if (n) {
    used.add(n.id)
    rounds.push({ type: 'line', film: n, options: options(pool, n), line: n.tagline ? redact(n.tagline, n.title) : firstSentence(redact(n.overview, n.title)), isTagline: !!n.tagline })
  }

  const v2 = pickVersus(pool, used)
  if (v2) rounds.push(v2)
  return rounds
}

export function factFor(f: Film): string {
  const parts = [`${f.title} (${f.year})`, `directed by ${f.director}`]
  if (f.cast.length) parts.push(`with ${f.cast.slice(0, 2).join(' and ')}`)
  return `${parts.join(', ')}. ${hm(f.runtime)}${f.revenue ? `, ${money(f.revenue)} worldwide` : ''}.`
}
