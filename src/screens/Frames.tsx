import { useEffect, useMemo, useState } from 'react'
import { GuessBox } from '../components/GuessBox'
import { ArrowLeft, Check, Close } from '../components/Icons'
import { FRAME_LEVELS, FRAME_POINTS, FRAME_ZOOM, isMatch, pickFilms } from '../lib/guess'
import { getBest, setBest } from '../lib/store'
import type { Lite } from '../lib/tmdb'
import type { Film } from '../lib/types'

type Props = { onBackdrop: (images: (string | undefined)[]) => void; onSave: (f: Film) => void; savedIds: number[] }
type Result = { film: Film; points: number; level: number }
const ROUNDS = 5
const BEST = 'frames'

// Guess the film from a still. It starts zoomed into one detail; every wrong
// guess or skip shows more: a wider crop, the whole frame, other scenes, a hint.
export function Frames({ onBackdrop, onSave, savedIds }: Props) {
  const [phase, setPhase] = useState<'intro' | 'loading' | 'play' | 'done'>('intro')
  const [films, setFilms] = useState<Film[]>([])
  const [i, setI] = useState(0)
  const [level, setLevel] = useState(0)
  const [wrong, setWrong] = useState<Lite[]>([])
  const [solved, setSolved] = useState<boolean | null>(null)
  const [results, setResults] = useState<Result[]>([])
  const [best, setBestState] = useState(getBest(BEST))
  const [error, setError] = useState<string | null>(null)

  const film = films[i]
  const score = results.reduce((s, r) => s + r.points, 0)
  // A random spot to zoom into, kept away from the edges; new for each film.
  const focus = useMemo(() => ({ x: 25 + Math.random() * 50, y: 30 + Math.random() * 40 }), [film?.id])

  // The real still only goes behind the page once the film is out.
  useEffect(() => {
    if (phase === 'play' && film && solved !== null) onBackdrop([film.backdrop])
    else if (phase === 'done') onBackdrop(results.slice(0, 4).map((r) => r.film.backdropSm))
    else onBackdrop([])
  }, [phase, film, solved, results, onBackdrop])

  async function start() {
    setPhase('loading'); setError(null)
    try {
      const fs = await pickFilms(ROUNDS, (f) => f.stills.length >= 4)
      if (fs.length < 3) throw new Error('few')
      setFilms(fs); setI(0); setLevel(0); setWrong([]); setSolved(null); setResults([]); setPhase('play')
    } catch {
      setError('Couldn’t load the reels. Try again in a moment.'); setPhase('intro')
    }
  }

  function end(ok: boolean, lvl: number) {
    setSolved(ok)
    setResults((r) => [...r, { film, points: ok ? FRAME_POINTS[lvl] : 0, level: lvl }])
  }
  function guess(g: Lite) {
    if (!film || solved !== null) return
    if (isMatch(g, film)) return end(true, level)
    setWrong((w) => [...w, g])
    reveal()
  }
  function reveal() {
    if (level + 1 >= FRAME_LEVELS) return end(false, level)
    setLevel(level + 1)
  }
  function next() {
    if (i + 1 < films.length) { setI(i + 1); setLevel(0); setWrong([]); setSolved(null); return }
    if (score > best) { setBest(BEST, score); setBestState(score) }
    setPhase('done')
  }

  if (phase === 'intro' || phase === 'loading') {
    return (
      <section className="split">
        <div className="hero-col">
          <a href="#games" className="back-pill" aria-label="All games"><ArrowLeft size={20} /><span className="back-label">games</span></a>
          <h1 className="display hero">Frame <em>by frame</em></h1>
        </div>
        <div className="glass panel">
          <p className="intro-lede">Five films. Each starts as one zoomed-in detail from a single frame.</p>
          <ol className="rundown">
            <li><span className="num">1</span>Type your guess<span className="label">Pick the film from the suggestions.</span></li>
            <li><span className="num">2</span>Wrong or stuck? See more<span className="label">A wider crop, the whole frame, other scenes, then a hint.</span></li>
            <li><span className="num">3</span>Fewer looks, more points<span className="label">600 on the first look, down to 100 on the sixth.</span></li>
          </ol>
          <p className="label">Best so far: <strong className="ink">{best}</strong></p>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="panel-foot">
            <button className="btn block" type="button" onClick={start} disabled={phase === 'loading'}>
              {phase === 'loading' ? 'Threading the projector…' : 'Start'}
            </button>
          </div>
        </div>
      </section>
    )
  }

  if (phase === 'done') return <Summary title="frames" results={results} score={score} best={best} onAgain={start} onSave={onSave} savedIds={savedIds} />
  if (!film) return null

  const still = film.stills[level <= 3 ? 0 : level === 4 ? 1 : 2] ?? film.stills[0]
  const zoom = solved !== null ? 1 : FRAME_ZOOM[level]
  const hints = [level >= 4 ? `Released in ${film.year}` : '', level >= 5 ? `Directed by ${film.director}` : ''].filter(Boolean)

  return (
    <section className="split frames">
      <div className="hero-col">
        <p className="label round-meta">Film {i + 1} of {films.length} · look {Math.min(level + 1, FRAME_LEVELS)} of {FRAME_LEVELS}</p>
        <div className="frame-box" role="img" aria-label={solved !== null ? `A still from ${film.title}` : 'A cropped film still'}>
          <div className="frame-img" style={{ backgroundImage: `url(${(solved !== null ? film.stills[0] : still).replace('/w1280/', '/original/')})`, transform: `scale(${zoom})`, transformOrigin: `${focus.x}% ${focus.y}%` }} />
        </div>
      </div>
      <div className="glass panel">
        <div className="scorebar">
          <div className="progress" aria-hidden="true"><span style={{ width: `${((i + (solved !== null ? 1 : 0)) / films.length) * 100}%` }} /></div>
          <p><strong>{score}</strong> pts</p>
        </div>
        <ol className="looks" aria-label="Looks used">
          {Array.from({ length: FRAME_LEVELS }, (_, n) => <li key={n} className={n < level || (solved === false && n === level) ? 'used' : n === level ? 'now' : ''} />)}
        </ol>
        {hints.length > 0 && solved === null && <ul className="hints">{hints.map((h) => <li key={h}>{h}</li>)}</ul>}
        {solved === null ? (
          <GuessBox onGuess={guess} onSkip={reveal} wrong={wrong}
            skipLabel={level + 1 >= FRAME_LEVELS ? 'Give up' : `Show me more (worth ${FRAME_POINTS[Math.min(level + 1, 5)]})`} />
        ) : (
          <div className="verdict panel-foot" role="status">
            <p className="v-head">{solved ? `Got it. +${FRAME_POINTS[level]}` : 'It was…'}</p>
            <p className="reveal-title">{film.title} <span className="yr">{film.year}</span></p>
            <p className="label">Directed by {film.director}{film.cast[0] ? `, with ${film.cast.slice(0, 2).join(' and ')}` : ''}.</p>
            <button className="btn block" type="button" onClick={next}>{i + 1 < films.length ? 'Next film' : 'See your score'}</button>
          </div>
        )}
      </div>
    </section>
  )
}

export function Summary({ title, results, score, best, onAgain, onSave, savedIds }: {
  title: string; results: { film: Film; points: number }[]; score: number; best: number; onAgain: () => void; onSave: (f: Film) => void; savedIds: number[]
}) {
  const right = results.filter((r) => r.points > 0).length
  return (
    <section className="split">
      <div className="hero-col">
        <a href="#games" className="back-pill" aria-label="All games"><ArrowLeft size={20} /><span className="back-label">games</span></a>
        <h1 className="display hero">{score} <em>points</em></h1>
      </div>
      <div className="glass panel">
        <p className="label">{right} of {results.length} solved{score >= best && score > 0 ? ', and that’s your best yet.' : `. Your best is ${best}.`}</p>
        <ul className="recap">
          {results.map((r) => (
            <li key={r.film.id}>
              <span className={`mark ${r.points > 0 ? 'ok' : ''}`}>{r.points > 0 ? <Check size={18} /> : <Close size={18} />}</span>
              <span className="grow" title={r.film.title}>{r.film.title} <span className="yr">{r.film.year}</span></span>
              <span className="pts">{r.points}</span>
              <button type="button" className="pill-btn" disabled={savedIds.includes(r.film.id)} onClick={() => onSave(r.film)}>
                {savedIds.includes(r.film.id) ? 'Saved' : 'Save'}
              </button>
            </li>
          ))}
        </ul>
        <div className="panel-foot">
          <button className="btn block" type="button" onClick={onAgain}>Play again</button>
        </div>
        <span hidden>{title}</span>
      </div>
    </section>
  )
}
