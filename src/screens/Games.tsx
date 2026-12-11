import { useEffect } from 'react'
import { ArrowRight } from '../components/Icons'
import { getBest } from '../lib/store'
import { backdropUrl, popularAcrossEras } from '../lib/tmdb'

const GAMES = [
  { href: '#show', key: 'show', name: 'The game show', blurb: 'Six rounds, six kinds of question: timelines, odd one out, guess the year and more.' },
  { href: '#frames', key: 'frames', name: 'Frame by frame', blurb: 'Name the film from one zoomed-in detail of a still. Each miss shows you more.' },
  { href: '#plot', key: 'plot', name: 'Plot detective', blurb: 'Name the film from its plot details, revealed from vague to specific.' },
]

export function Games({ onBackdrop }: { onBackdrop: (images: (string | undefined)[]) => void }) {
  useEffect(() => {
    popularAcrossEras(2)
      .then((rs) => onBackdrop([...rs].sort(() => Math.random() - 0.5).slice(0, 4).map((r) => backdropUrl(r.backdrop_path))))
      .catch(() => onBackdrop([]))
  }, [onBackdrop])

  return (
    <section className="split">
      <h1 className="display hero">Pick a <em>game</em></h1>
      <nav className="glass panel game-list" aria-label="Games">
        {GAMES.map((g) => (
          <a key={g.key} href={g.href} className="game-card">
            <span className="game-text">
              <span className="game-name">{g.name}</span>
              <span className="label">{g.blurb}</span>
              {getBest(g.key) > 0 && <span className="game-best">Best: {getBest(g.key)}</span>}
            </span>
            <ArrowRight />
          </a>
        ))}
      </nav>
    </section>
  )
}
