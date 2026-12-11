import { useEffect, useState } from 'react'
import { GuessBox } from '../components/GuessBox'
import { ArrowLeft } from '../components/Icons'
import { isMatch, pickFilms, plotClues, PLOT_POINTS, type Clue } from '../lib/guess'
import { getBest, setBest } from '../lib/store'
import type { Lite } from '../lib/tmdb'
import type { Film } from '../lib/types'
import { Summary } from './Frames'

type Props = { onBackdrop: (images: (string | undefined)[]) => void; onSave: (f: Film) => void; savedIds: number[] }
type Case = { film: Film; clues: Clue[] }
const ROUNDS = 5
const BEST = 'plot'

// Guess the film from its plot keywords, revealed from vague to specific,
// then the genre, the year and the star.
export function Plot({ onBackdrop, onSave, savedIds }: Props) {
  const [phase, setPhase] = useState<'intro' | 'loading' | 'play' | 'done'>('intro')
  const [cases, setCases] = useState<Case[]>([])
  const [i, setI] = useState(0)
  const [shown, setShown] = useState(1)
  const [wrong, setWrong] = useState<Lite[]>([])
  const [solved, setSolved] = useState<boolean | null>(null)
  const [results, setResults] = useState<{ film: Film; points: number }[]>([])
  const [best, setBestState] = useState(getBest(BEST))
  const [error, setError] = useState<string | null>(null)

  const c = cases[i]
  const score = results.reduce((s, r) => s + r.points, 0)

  useEffect(() => {
    if (phase === 'play' && c && solved !== null) onBackdrop([c.film.backdrop])
    else if (phase === 'done') onBackdrop(results.slice(0, 4).map((r) => r.film.backdropSm))
    else onBackdrop([])
  }, [phase, c, solved, results, onBackdrop])

  async function start() {
    setPhase('loading'); setError(null)
    try {
      const fs = await pickFilms(ROUNDS + 2, (f) => f.keywords.length >= 6)
      const built = (await Promise.all(fs.map(async (film) => ({ film, clues: await plotClues(film) }))))
        .filter((x) => x.clues.filter((k) => k.kind === 'keyword').length >= 4).slice(0, ROUNDS)
      if (built.length < 3) throw new Error('few')
      setCases(built); setI(0); setShown(1); setWrong([]); setSolved(null); setResults([]); setPhase('play')
    } catch {
      setError('Couldn’t open the case files. Try again in a moment.'); setPhase('intro')
    }
  }

  function end(ok: boolean) {
    setSolved(ok)
    setResults((r) => [...r, { film: c.film, points: ok ? PLOT_POINTS(shown) : 0 }])
  }
  function guess(g: Lite) {
    if (!c || solved !== null) return
    if (isMatch(g, c.film)) return end(true)
    setWrong((w) => [...w, g])
    reveal()
  }
  function reveal() {
    if (shown >= c.clues.length) return end(false)
    setShown(shown + 1)
  }
  function next() {
    if (i + 1 < cases.length) { setI(i + 1); setShown(1); setWrong([]); setSolved(null); return }
    if (score > best) { setBest(BEST, score); setBestState(score) }
    setPhase('done')
  }

  if (phase === 'intro' || phase === 'loading') {
    return (
      <section className="split">
        <div className="hero-col">
          <a href="#games" className="back-pill" aria-label="All games"><ArrowLeft size={20} /><span className="back-label">games</span></a>
          <h1 className="display hero">Plot <em>detective</em></h1>
        </div>
        <div className="glass panel">
          <p className="intro-lede">Five cases. Each film is described only by its plot details, one at a time.</p>
          <ol className="rundown">
            <li><span className="num">1</span>Vague to specific<span className="label">The first clue fits thousands of films. Each one narrows it down.</span></li>
            <li><span className="num">2</span>Then the hard facts<span className="label">Genre, year, and finally the star.</span></li>
            <li><span className="num">3</span>Solve it early<span className="label">800 on the first clue, 100 less for each one after.</span></li>
          </ol>
          <p className="label">Best so far: <strong className="ink">{best}</strong></p>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="panel-foot">
            <button className="btn block" type="button" onClick={start} disabled={phase === 'loading'}>
              {phase === 'loading' ? 'Pulling the case files…' : 'Open the first case'}
            </button>
          </div>
        </div>
      </section>
    )
  }

  if (phase === 'done') return <Summary title="plot" results={results} score={score} best={best} onAgain={start} onSave={onSave} savedIds={savedIds} />
  if (!c) return null

  const visible = solved !== null ? c.clues : c.clues.slice(0, shown)

  return (
    <section className="split plot">
      <div className="hero-col">
        <p className="label round-meta">Case {i + 1} of {cases.length} · clue {Math.min(shown, c.clues.length)} of {c.clues.length}</p>
        <h1 className="display hero q">{solved === null ? 'Which film is this?' : c.film.title}</h1>
      </div>
      <div className="glass panel">
        <div className="scorebar">
          <div className="progress" aria-hidden="true"><span style={{ width: `${((i + (solved !== null ? 1 : 0)) / cases.length) * 100}%` }} /></div>
          <p><strong>{score}</strong> pts</p>
        </div>
        <ol className="case-file" aria-live="polite">
          {visible.map((k, n) => (
            <li key={n} className={`clue ${k.kind}${n >= shown ? ' late' : ''}`}><span className="clue-n">{n + 1}</span>{k.text}</li>
          ))}
        </ol>
        {solved === null ? (
          <GuessBox onGuess={guess} onSkip={reveal} wrong={wrong}
            skipLabel={shown >= c.clues.length ? 'Give up' : `Next clue (worth ${PLOT_POINTS(shown + 1)})`} />
        ) : (
          <div className="verdict panel-foot" role="status">
            <p className="v-head">{solved ? `Case closed. +${PLOT_POINTS(shown)}` : 'Case unsolved.'}</p>
            <p className="reveal-title">{c.film.title} <span className="yr">{c.film.year}</span></p>
            <p className="label">Directed by {c.film.director}{c.film.cast[0] ? `, with ${c.film.cast.slice(0, 2).join(' and ')}` : ''}.</p>
            <button className="btn block" type="button" onClick={next}>{i + 1 < cases.length ? 'Next case' : 'See your score'}</button>
          </div>
        )}
      </div>
    </section>
  )
}
