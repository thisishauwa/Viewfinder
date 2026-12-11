import { useEffect, useId, useRef, useState } from 'react'
import { searchFilms, type Lite } from '../lib/tmdb'
import { Search } from './Icons'

type Props = { onGuess: (g: Lite) => void; onSkip: () => void; skipLabel: string; disabled?: boolean; wrong: Lite[] }

// Type a film; pick it from TMDB's suggestions to lock it in.
export function GuessBox({ onGuess, onSkip, skipLabel, disabled, wrong }: Props) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Lite[]>([])
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const id = useId()

  useEffect(() => {
    if (!q.trim()) { setResults([]); return }
    const t = setTimeout(() => searchFilms(q).then((r) => { setResults(r.slice(0, 5)); setActive(0) }).catch(() => setResults([])), 200)
    return () => clearTimeout(t)
  }, [q])

  const pick = (g: Lite) => { onGuess(g); setQ(''); setResults([]); input.current?.focus() }

  return (
    <div className="guess">
      <div className="guess-field">
        <label className="search">
          <Search size={18} />
          <span className="sr-only">Your guess</span>
          <input
            ref={input} value={q} disabled={disabled} placeholder="Type a film title"
            role="combobox" aria-expanded={results.length > 0} aria-controls={id} aria-autocomplete="list"
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)) }
              if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
              if (e.key === 'Enter' && results[active]) { e.preventDefault(); pick(results[active]) }
            }}
          />
        </label>
        {results.length > 0 && (
          <div className="guess-list" id={id} role="listbox">
            {results.map((r, n) => (
              <button key={r.id} type="button" role="option" aria-selected={n === active} className="opt" onClick={() => pick(r)}>
                <span className="opt-name">{r.title}</span> <span className="yr">{r.year || ''}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="guess-row">
        {wrong.length > 0 && (
          <ul className="wrong" aria-label="Wrong guesses">
            {wrong.map((w) => <li key={w.id}>{w.title}</li>)}
          </ul>
        )}
        <button type="button" className="link-btn quiet skip" onClick={onSkip} disabled={disabled}>{skipLabel}</button>
      </div>
    </div>
  )
}
