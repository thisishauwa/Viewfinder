import { useState } from 'react'
import { ArrowLeft, Close } from '../components/Icons'
import { hm } from '../lib/game'
import type { WatchItem } from '../lib/types'

type Props = { items: WatchItem[]; onToggle: (id: number) => void; onRemove: (id: number) => void }

export function Watchlist({ items, onToggle, onRemove }: Props) {
  const [tab, setTab] = useState<'yet' | 'watched'>('yet')
  const watched = items.filter((i) => i.watched).length
  const shown = items.filter((i) => (tab === 'watched' ? i.watched : !i.watched)).sort((a, b) => b.addedAt - a.addedAt)

  return (
    <section className="watchlist">
      <header className="wl-head">
        <a href="#home" className="icon-btn" aria-label="Back"><ArrowLeft /></a>
        <h1 className="title">Watchlist</h1>
        <p className="count" aria-label={`${watched} of ${items.length} watched`}>
          <span className="label">{watched}</span>/{items.length}
        </p>
      </header>
      <div className="tabs" role="tablist" aria-label="Filter">
        <button role="tab" type="button" aria-selected={tab === 'yet'} className={`btn small ${tab === 'yet' ? '' : 'ghost'}`} onClick={() => setTab('yet')}>yet to watch</button>
        <button role="tab" type="button" aria-selected={tab === 'watched'} className={`btn small ${tab === 'watched' ? '' : 'ghost'}`} onClick={() => setTab('watched')}>watched</button>
      </div>
      {shown.length === 0 ? (
        <div className="empty-state">
          <p className="title small">{tab === 'yet' ? 'Nothing queued yet.' : 'Nothing watched yet.'}</p>
          <p className="label">{tab === 'yet' ? 'Find a film for your mood and add it here.' : 'Mark films as watched and they’ll land here.'}</p>
          {tab === 'yet' && <a href="#home" className="btn small">Pick a film</a>}
        </div>
      ) : (
        <ul className="wl">
          {shown.map((i) => (
            <li key={i.id}>
              {i.poster ? (
                <img className="poster" src={i.poster} alt="" />
              ) : (
                <span className="poster drawn">{i.title}</span>
              )}
              <div className="meta">
                <p className="wl-title" title={i.title}>{i.title} <span className="yr">{i.year}</span></p>
                <p className="label">{i.genres.slice(0, 2).join(', ')}</p>
                <p className="label small">{hm(i.runtime)}</p>
              </div>
              <button type="button" className="pill-btn" onClick={() => onToggle(i.id)}>
                {i.watched ? 'Move back' : 'Mark as watched'}
              </button>
              <button type="button" className="x" aria-label={`Remove ${i.title}`} onClick={() => onRemove(i.id)}><Close size={18} /></button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
