import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, Close, Play, Shuffle, Undo } from '../components/Icons'
import { hm } from '../lib/game'
import { whyLine } from '../lib/mood'
import type { Film, MoodChoice } from '../lib/types'

type Props = {
  film: Film
  mood: MoodChoice
  saved: boolean
  busy: boolean
  error: string | null
  onAnother: () => void
  onSave: () => void
}

export function Pick({ film, mood, saved, busy, error, onAnother, onSave }: Props) {
  const [playing, setPlaying] = useState(false)
  const search = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${film.title} ${film.year} trailer`)}`

  return (
    <section className="split pick-view">
      <div className="hero-col">
        <a href="#home" className="back-pill" aria-label="Start over"><ArrowLeft size={20} /><span className="back-label">start over</span></a>
        <h1 className="display hero">You <em>might</em> like</h1>
      </div>
      <article className="glass panel pick" aria-live="polite" aria-busy={busy}>
        <p className="eyebrow">You might like</p>
        <header>
          <h2 className="film-title" title={`${film.title}, ${film.year}`}>{film.title}, <span className="yr">{film.year}</span></h2>
          <p className="label">Dir. <strong className="ink">{film.director}</strong> · {hm(film.runtime)} · {film.genres.slice(0, 2).join(', ')}</p>
        </header>
        {film.trailer ? (
          <button type="button" className="trailer" onClick={() => setPlaying(true)}><Play /> Watch trailer</button>
        ) : (
          <a className="trailer" href={search} target="_blank" rel="noreferrer"><Play /> Find the trailer on YouTube</a>
        )}
        {film.tagline && <p className="tagline">{film.tagline}</p>}
        <div className="overview">
          <h3>Overview</h3>
          <p className="label">{film.overview}</p>
        </div>
        <p className="why">{whyLine(mood, film)}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="panel-foot pick-actions">
          <button type="button" className="btn save" onClick={onSave} disabled={saved}>
            {saved ? <><Check /> saved</> : 'add to watchlist'}
          </button>
          <button type="button" className="btn ghost another" onClick={onAnother} disabled={busy}>
            <Shuffle size={20} /> {busy ? 'finding…' : 'another pick'}
          </button>
          <a href="#home" className="btn ghost restart"><Undo size={20} /> start over</a>
        </div>
      </article>
      {playing && film.trailer && <Trailer id={film.trailer} title={film.title} onClose={() => setPlaying(false)} />}
    </section>
  )
}

function Trailer({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])
  return (
    <dialog ref={ref} className="player" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close() }}>
      <div className="frame">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`}
          title={`${title} trailer`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      </div>
      <button type="button" className="icon-btn close" aria-label="Close trailer" onClick={() => ref.current?.close()}><Close /></button>
    </dialog>
  )
}
