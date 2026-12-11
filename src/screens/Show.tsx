import { useEffect, useState } from 'react'
import { ArrowLeft, Check, Close, Ticket } from '../components/Icons'
import {
  buildEpisode, factFor, ROUND_BLURBS, ROUND_NAMES, timelineOrder, VERSUS_Q, versusValue, yearPoints, type Round,
} from '../lib/game'
import { getBest, setBest } from '../lib/store'
import { backdropUrl, popularAcrossEras } from '../lib/tmdb'
import type { Film } from '../lib/types'

type Props = {
  onBackdrop: (images: (string | undefined)[]) => void
  onSave: (f: Film) => void
  savedIds: number[]
}
type Result = { right: boolean; points: number; film: Film }
type Choice = { key: string; title: string; sub?: string; img?: string }

const BEST = 'show'
const KINDS = Object.keys(ROUND_NAMES) as Round['type'][]

// ---- What each round is about -------------------------------------------------
function answerFilm(r: Round): Film {
  if (r.type === 'versus') return r.films[r.answer]
  if (r.type === 'timeline') return [...r.films].sort((a, b) => a.year - b.year)[0]
  if (r.type === 'odd') return r.odd
  return r.film
}

function prompt(r: Round) {
  switch (r.type) {
    case 'versus': return VERSUS_Q[r.kind]
    case 'ladder': return 'Which film is this?'
    case 'cast': return 'What do these three share?'
    case 'line': return r.isTagline ? 'Name the film from its tagline' : 'Name the film from its plot'
    case 'timeline': return 'Put these in release order'
    case 'odd': return 'Which one doesn’t belong?'
    case 'director': return `Who directed ${r.film.title}?`
    case 'character': return `Which film has a character called “${r.character}”?`
    case 'year': return `What year did ${r.film.title} come out?`
  }
}

function choices(r: Round): Choice[] {
  const film = (f: Film, withImg: boolean, withYear: boolean): Choice => ({
    key: String(f.id), title: f.title, sub: withYear ? String(f.year) : undefined, img: withImg ? f.poster ?? f.backdropSm : undefined,
  })
  switch (r.type) {
    case 'versus': return r.films.map((f) => film(f, true, false))
    case 'ladder': return r.options.map((f) => film(f, false, false))
    case 'cast': case 'line': case 'character': return r.options.map((f) => film(f, false, true))
    case 'odd': return r.options.map((f) => film(f, true, true))
    case 'director': return r.names.map((n) => ({ key: n, title: n }))
    default: return []
  }
}

function correctIndex(r: Round): number {
  switch (r.type) {
    case 'versus': return r.answer
    case 'odd': return r.options.findIndex((o) => o.id === r.odd.id)
    case 'director': return r.names.indexOf(r.film.director)
    case 'ladder': case 'cast': case 'line': case 'character': return r.options.findIndex((o) => o.id === r.film.id)
    default: return -1
  }
}

function stillsBefore(r: Round): (string | undefined)[] {
  switch (r.type) {
    case 'versus': return r.films.map((f) => f.backdropSm)
    case 'timeline': return r.films.map((f) => f.backdropSm)
    case 'odd': return r.options.map((f) => f.backdropSm)
    case 'director': case 'year': return [r.film.backdrop]
    default: return r.options.map((f) => f.backdropSm)
  }
}

export function Show({ onBackdrop, onSave, savedIds }: Props) {
  const [phase, setPhase] = useState<'intro' | 'loading' | 'play' | 'done'>('intro')
  const [rounds, setRounds] = useState<Round[]>([])
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [order, setOrder] = useState<number[]>([])
  const [guessYear, setGuessYear] = useState(1995)
  const [answered, setAnswered] = useState(false)
  const [clues, setClues] = useState(1)
  const [results, setResults] = useState<Result[]>([])
  const [best, setBestState] = useState(getBest(BEST))
  const [error, setError] = useState<string | null>(null)

  const round = rounds[i]
  const score = results.reduce((s, r) => s + r.points, 0)
  let streak = 0
  for (let k = results.length - 1; k >= 0 && results[k].right; k--) streak++

  useEffect(() => {
    if (phase !== 'intro') return
    popularAcrossEras(2)
      .then((rs) => onBackdrop([...rs].sort(() => Math.random() - 0.5).slice(0, 4).map((r) => backdropUrl(r.backdrop_path))))
      .catch(() => onBackdrop([]))
  }, [phase, onBackdrop])
  useEffect(() => {
    if (phase === 'done') { onBackdrop(results.slice(0, 4).map((r) => r.film.backdropSm)); return }
    if (phase !== 'play' || !round) return
    onBackdrop(answered ? [answerFilm(round).backdrop] : stillsBefore(round))
  }, [phase, round, answered, results, onBackdrop])

  async function start() {
    setPhase('loading'); setError(null)
    try {
      const eps = await buildEpisode(6)
      if (eps.length < 4) throw new Error('short')
      setRounds(eps); setI(0); reset(); setResults([]); setPhase('play')
    } catch {
      setError('Couldn’t set up the stage. Try again in a moment.')
      setPhase('intro')
    }
  }
  function reset() { setPicked(null); setOrder([]); setGuessYear(1995); setAnswered(false); setClues(1) }

  function finish(right: boolean, base: number) {
    if (!round) return
    const bonus = right && streak > 0 ? 50 * streak : 0
    setAnswered(true)
    setResults((r) => [...r, { right, points: base > 0 ? base + bonus : 0, film: answerFilm(round) }])
  }

  function choose(n: number) {
    if (answered || !round) return
    setPicked(n)
    const right = n === correctIndex(round)
    const base = round.type === 'versus' ? 200 : round.type === 'ladder' ? 500 - clues * 100 : 300
    finish(right, right ? base : 0)
  }

  function lockTimeline() {
    if (!round || round.type !== 'timeline' || order.length < 4) return
    const truth = timelineOrder(round.films)
    const placed = order.filter((id, k) => truth[k] === id).length
    finish(placed === 4, placed === 4 ? 400 : placed * 75)
  }

  function lockYear() {
    if (!round || round.type !== 'year') return
    const pts = yearPoints(Math.abs(guessYear - round.film.year))
    finish(pts >= 200, pts)
  }

  function next() {
    if (i + 1 < rounds.length) { setI(i + 1); reset(); return }
    if (score > best) { setBest(BEST, score); setBestState(score) }
    setPhase('done')
  }

  // ---- Intro ----
  if (phase === 'intro' || phase === 'loading') {
    return (
      <section className="split">
        <div className="hero-col">
          <a href="#games" className="back-pill" aria-label="All games"><ArrowLeft size={20} /><span className="back-label">games</span></a>
          <h1 className="display hero">Tonight on <em>the show</em></h1>
        </div>
        <div className="glass panel show-intro">
          <p className="intro-lede">Six rounds, each a different kind of question, drawn from these nine:</p>
          <ul className="kinds">
            {KINDS.map((k) => <li key={k} title={ROUND_BLURBS[k]}>{ROUND_NAMES[k]}</li>)}
          </ul>
          <p className="label">Right answers in a row stack a streak bonus. Best so far: <strong className="ink">{best}</strong></p>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="panel-foot">
            <button className="btn block" type="button" onClick={start} disabled={phase === 'loading'}>
              {phase === 'loading' ? 'Setting the stage…' : <>Roll the credits <Ticket /></>}
            </button>
          </div>
        </div>
      </section>
    )
  }

  // ---- Score ----
  if (phase === 'done') {
    const right = results.filter((r) => r.right).length
    return (
      <section className="split">
        <div className="hero-col">
          <a href="#games" className="back-pill" aria-label="All games"><ArrowLeft size={20} /><span className="back-label">games</span></a>
          <h1 className="display hero">{score} <em>points</em></h1>
        </div>
        <div className="glass panel">
          <p className="label">{right} of {results.length} right{score >= best && score > 0 ? ', and that’s your best yet.' : `. Your best is ${best}.`}</p>
          <ul className="recap">
            {results.map((r, n) => (
              <li key={n}>
                <span className={`mark ${r.right ? 'ok' : ''}`}>{r.right ? <Check size={18} /> : <Close size={18} />}</span>
                <span className="grow" title={r.film.title}>{r.film.title} <span className="yr">{r.film.year}</span></span>
                <span className="pts">{r.points}</span>
                <button type="button" className="pill-btn" disabled={savedIds.includes(r.film.id)} onClick={() => onSave(r.film)}>
                  {savedIds.includes(r.film.id) ? 'Saved' : 'Save'}
                </button>
              </li>
            ))}
          </ul>
          <div className="panel-foot">
            <button className="btn block" type="button" onClick={start}>Play another episode</button>
          </div>
        </div>
      </section>
    )
  }

  if (!round) return null
  const list = choices(round)
  const correct = correctIndex(round)
  const last = results[results.length - 1]

  return (
    <section className="split show">
      <div className="hero-col">
        <p className="label round-meta">Round {i + 1} of {rounds.length} · {ROUND_NAMES[round.type]}</p>
        <h1 className="display hero q">{prompt(round)}</h1>
      </div>
      <div className="glass panel">
        <div className="scorebar">
          <div className="progress" aria-hidden="true"><span style={{ width: `${((i + (answered ? 1 : 0)) / rounds.length) * 100}%` }} /></div>
          <p><strong>{score}</strong> pts{streak > 1 && <span className="label"> · {streak} in a row</span>}</p>
        </div>

        {round.type === 'ladder' && (
          <ol className="clues">{round.clues.slice(0, clues).map((c, n) => <li key={n}>{c}</li>)}</ol>
        )}
        {round.type === 'cast' && <p className="cast-names">{round.names.join(' · ')}</p>}
        {round.type === 'line' && <blockquote className="quote">“{round.line}”</blockquote>}

        {list.length > 0 && (
          <div className={round.type === 'versus' ? 'versus' : round.type === 'odd' ? 'versus four' : 'options'}>
            {list.map((c, n) => {
              const state = !answered ? '' : n === correct ? 'right' : n === picked ? 'wrong' : 'dim'
              return (
                <button key={c.key} type="button" className={`opt-card ${state}`} onClick={() => choose(n)} aria-disabled={answered}>
                  {c.img && <span className="mini" style={{ backgroundImage: `url(${c.img})` }} />}
                  <span className="opt-title" title={c.title}>{c.title}</span>
                  {round.type === 'versus' && answered && <span className="val">{versusValue(round.kind, round.films[n])}</span>}
                  {c.sub && <span className="yr">{c.sub}</span>}
                </button>
              )
            })}
          </div>
        )}

        {round.type === 'timeline' && (
          <Timeline films={round.films} order={order} setOrder={setOrder} answered={answered} />
        )}

        {round.type === 'year' && (
          <div className="year-pick">
            <output className="year-big" htmlFor="year-slider">{answered ? round.film.year : guessYear}</output>
            <input id="year-slider" type="range" min={1925} max={2026} step={1} value={guessYear} disabled={answered}
              onChange={(e) => setGuessYear(Number(e.target.value))} aria-label="Release year" />
            <div className="year-steps">
              <button type="button" className="pill-btn" disabled={answered} onClick={() => setGuessYear((y) => Math.max(1925, y - 1))}>− 1 year</button>
              <button type="button" className="pill-btn" disabled={answered} onClick={() => setGuessYear((y) => Math.min(2026, y + 1))}>+ 1 year</button>
            </div>
          </div>
        )}

        {round.type === 'ladder' && !answered && clues < round.clues.length && (
          <button type="button" className="link-btn ink" onClick={() => setClues(clues + 1)}>Another clue (worth 100 less)</button>
        )}

        {!answered && round.type === 'timeline' && (
          <div className="panel-foot"><button className="btn block" type="button" disabled={order.length < 4} onClick={lockTimeline}>
            {order.length < 4 ? `Tap them in order (${order.length} of 4)` : 'Lock it in'}
          </button></div>
        )}
        {!answered && round.type === 'year' && (
          <div className="panel-foot"><button className="btn block" type="button" onClick={lockYear}>Lock in {guessYear}</button></div>
        )}

        {answered && last && (
          <div className="verdict panel-foot" role="status">
            <p className="v-head">{last.points > 0 ? `${last.right ? 'Right.' : 'Close.'} +${last.points}` : 'Not this time.'}</p>
            <p className="label">{verdictLine(round, guessYear)}</p>
            <button className="btn block" type="button" onClick={next}>{i + 1 < rounds.length ? 'Next round' : 'See your score'}</button>
          </div>
        )}
      </div>
    </section>
  )
}

function verdictLine(r: Round, guess: number) {
  switch (r.type) {
    case 'odd': return `${r.odd.title} (${r.odd.year}) is the odd one out. The other three are all ${r.link}.`
    case 'character': return `${r.character} was played by ${r.actor} in ${r.film.title} (${r.film.year}).`
    case 'timeline': return [...r.films].sort((a, b) => a.year - b.year).map((f) => `${f.title} (${f.year})`).join(' → ')
    case 'year': {
      const off = Math.abs(guess - r.film.year)
      return `${r.film.title} came out in ${r.film.year}. ${off === 0 ? 'Spot on.' : `You were ${off} year${off === 1 ? '' : 's'} off.`}`
    }
    default: return factFor(answerFilm(r))
  }
}

function Timeline({ films, order, setOrder, answered }: { films: Film[]; order: number[]; setOrder: (o: number[]) => void; answered: boolean }) {
  const truth = timelineOrder(films)
  const tap = (id: number) => {
    if (answered) return
    setOrder(order.includes(id) ? order.filter((x) => x !== id) : [...order, id])
  }
  return (
    <ol className="timeline" aria-label="Tap the films from oldest to newest">
      {films.map((f) => {
        const at = order.indexOf(f.id)
        const ok = answered && at >= 0 && truth[at] === f.id
        return (
          <li key={f.id}>
            <button type="button" className={`opt-card tl ${at >= 0 ? 'set' : ''} ${answered ? (ok ? 'right' : 'wrong') : ''}`} onClick={() => tap(f.id)} aria-pressed={at >= 0}>
              <span className="tl-num" aria-label={at >= 0 ? `Position ${at + 1}` : 'Not placed'}>{at >= 0 ? at + 1 : ''}</span>
              {f.backdropSm && <span className="mini" style={{ backgroundImage: `url(${f.backdropSm})` }} />}
              <span className="opt-title" title={f.title}>{f.title}</span>
              {answered && <span className="yr">{f.year}</span>}
            </button>
          </li>
        )
      })}
    </ol>
  )
}
