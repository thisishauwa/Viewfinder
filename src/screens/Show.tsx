import { useEffect, useState } from 'react'
import { Check, Close, Ticket } from '../components/Icons'
import { buildEpisode, factFor, ROUND_NAMES, VERSUS_Q, versusValue, type Round } from '../lib/game'
import { getBest, setBest } from '../lib/store'
import { backdropUrl, discover } from '../lib/tmdb'
import type { Film } from '../lib/types'

type Props = {
  onBackdrop: (images: (string | undefined)[]) => void
  onSave: (f: Film) => void
  savedIds: number[]
}
type Result = { right: boolean; points: number; film: Film }

const answerFilm = (r: Round): Film => (r.type === 'versus' ? r.films[r.answer] : r.film)

export function Show({ onBackdrop, onSave, savedIds }: Props) {
  const [phase, setPhase] = useState<'intro' | 'loading' | 'play' | 'done'>('intro')
  const [rounds, setRounds] = useState<Round[]>([])
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [clues, setClues] = useState(1)
  const [results, setResults] = useState<Result[]>([])
  const [best, setBestState] = useState(getBest())
  const [error, setError] = useState<string | null>(null)

  const round = rounds[i]
  const score = results.reduce((s, r) => s + r.points, 0)
  let streak = 0
  for (let k = results.length - 1; k >= 0 && results[k].right; k--) streak++

  // Intro: four well-loved stills. Before answering: the films in play
  // (split for versus, a mosaic of the options otherwise), so nothing is given
  // away. After answering: the answer's still, full screen.
  useEffect(() => {
    if (phase !== 'intro') return
    discover({ sort_by: 'vote_count.desc', 'vote_count.gte': 5000 }, 5)
      .then((rs) => onBackdrop(rs.filter((r) => r.backdrop_path).sort(() => Math.random() - 0.5).slice(0, 4).map((r) => backdropUrl(r.backdrop_path))))
      .catch(() => onBackdrop([]))
  }, [phase, onBackdrop])
  useEffect(() => {
    if (phase === 'done') { onBackdrop(results.slice(0, 4).map((r) => r.film.backdropSm)); return }
    if (phase !== 'play' || !round) return
    if (picked !== null) onBackdrop([answerFilm(round).backdrop])
    else onBackdrop(round.type === 'versus' ? round.films.map((f) => f.backdropSm) : round.options.map((f) => f.backdropSm))
  }, [phase, round, picked, results, onBackdrop])

  async function start() {
    setPhase('loading')
    setError(null)
    try {
      const eps = await buildEpisode()
      if (eps.length < 3) throw new Error('short')
      setRounds(eps); setI(0); setPicked(null); setClues(1); setResults([]); setPhase('play')
    } catch {
      setError('Couldn’t set up the stage. Try again in a moment.')
      setPhase('intro')
    }
  }

  function answer(choice: number) {
    if (picked !== null || !round) return
    setPicked(choice)
    const correct = round.type === 'versus' ? round.answer : round.options.findIndex((o) => o.id === round.film.id)
    const right = choice === correct
    const baseP = round.type === 'versus' ? 200 : round.type === 'ladder' ? 500 - clues * 100 : 300
    const bonus = right && streak > 0 ? 50 * streak : 0
    setResults((r) => [...r, { right, points: right ? baseP + bonus : 0, film: answerFilm(round) }])
  }

  function next() {
    if (i + 1 < rounds.length) { setI(i + 1); setPicked(null); setClues(1); return }
    if (score > best) { setBest(score); setBestState(score) }
    setPhase('done')
  }

  if (phase === 'intro' || phase === 'loading') {
    return (
      <section className="split">
        <h1 className="display hero">Tonight on <em>the show</em></h1>
        <div className="glass panel show-intro">
          <ol className="rundown">
            {(['versus', 'ladder', 'cast', 'line'] as const).map((t, n) => (
              <li key={t}><span className="num">{n + 1}</span>{ROUND_NAMES[t]}<span className="label">{BLURB[t]}</span></li>
            ))}
          </ol>
          <p className="label">Five rounds. Right answers in a row stack a streak bonus. Best so far: <strong className="ink">{best}</strong></p>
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

  if (phase === 'done') {
    const right = results.filter((r) => r.right).length
    return (
      <section className="split">
        <h1 className="display hero">{score} <em>points</em></h1>
        <div className="glass panel">
          <p className="label">{right} of {results.length} right{score >= best && score > 0 ? ', and that’s your best yet.' : `. Your best is ${best}.`}</p>
          <ul className="recap">
            {results.map((r, n) => (
              <li key={n}>
                <span className={`mark ${r.right ? 'ok' : ''}`}>{r.right ? <Check size={18} /> : <Close size={18} />}</span>
                <span className="grow" title={r.film.title}>{r.film.title} <span className="yr">{r.film.year}</span></span>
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
  const opts = round.type === 'versus' ? round.films : round.options
  const correctIdx = round.type === 'versus' ? round.answer : round.options.findIndex((o) => o.id === round.film.id)
  const last = results[results.length - 1]

  return (
    <section className="split show">
      <div className="hero-col">
        <p className="label round-meta">Round {i + 1} of {rounds.length} · {ROUND_NAMES[round.type]}</p>
        <h1 className="display hero q">{prompt(round)}</h1>
      </div>
      <div className="glass panel">
        <div className="scorebar">
          <div className="progress" aria-hidden="true"><span style={{ width: `${((i + (picked !== null ? 1 : 0)) / rounds.length) * 100}%` }} /></div>
          <p><strong>{score}</strong> pts{streak > 1 && <span className="label"> · {streak} in a row</span>}</p>
        </div>

        {round.type === 'ladder' && (
          <ol className="clues">
            {round.clues.slice(0, clues).map((c, n) => <li key={n}>{c}</li>)}
          </ol>
        )}
        {round.type === 'cast' && <p className="cast-names">{round.names.join(' · ')}</p>}
        {round.type === 'line' && <blockquote className="quote">“{round.line}”</blockquote>}

        <div className={round.type === 'versus' ? 'versus' : 'options'}>
          {opts.map((f, n) => {
            const state = picked === null ? '' : n === correctIdx ? 'right' : n === picked ? 'wrong' : 'dim'
            return (
              <button key={f.id} type="button" className={`opt-card ${state}`} onClick={() => answer(n)} aria-disabled={picked !== null}>
                {round.type === 'versus' && (
                  <span className="mini" style={{ background: f.poster ? `center/cover url(${f.poster})` : '#333' }} />
                )}
                <span className="opt-title" title={f.title}>{f.title}</span>
                {round.type === 'versus' && picked !== null && <span className="val">{versusValue(round.kind, f)}</span>}
                {(round.type === 'cast' || round.type === 'line') && <span className="yr">{f.year}</span>}
              </button>
            )
          })}
        </div>

        {round.type === 'ladder' && picked === null && clues < round.clues.length && (
          <button type="button" className="link-btn ink" onClick={() => setClues(clues + 1)}>Another clue (worth 100 less)</button>
        )}

        {picked !== null && last && (
          <div className="verdict panel-foot" role="status">
            <p className="v-head">{last.right ? `Right. +${last.points}` : 'Not this time.'}</p>
            <p className="label">{factFor(last.film)}</p>
            <button className="btn block" type="button" onClick={next}>{i + 1 < rounds.length ? 'Next round' : 'See your score'}</button>
          </div>
        )}
      </div>
    </section>
  )
}

const BLURB: Record<Round['type'], string> = {
  versus: 'Two films. Which came first, runs longer, rates higher?',
  ladder: 'Guess early for more points.',
  cast: 'Three names, one film.',
  line: 'A tagline or plot with the title blacked out.',
}

function prompt(r: Round) {
  if (r.type === 'versus') return VERSUS_Q[r.kind]
  if (r.type === 'ladder') return 'Which film is this?'
  if (r.type === 'cast') return 'What do these three share?'
  return r.isTagline ? 'Name the film from its tagline' : 'Name the film from its plot'
}
