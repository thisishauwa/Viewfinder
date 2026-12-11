import { useEffect, useId, useRef, useState } from 'react'
import { searchFilms, type Lite } from '../lib/tmdb'
import { Search } from './Icons'

function usePopover() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])
  return { open, setOpen, ref }
}

type Props = { label: string; value: string; options: string[]; onChange: (v: string) => void }

export function Picker({ label, value, options, onChange }: Props) {
  const { open, setOpen, ref } = usePopover()
  const id = useId()
  return (
    <span className="picker" ref={ref}>
      <button type="button" className="chip" aria-expanded={open} aria-controls={id} aria-label={`${label}: ${value}`} onClick={() => setOpen(!open)}>
        {value}
      </button>
      {open && (
        <span className="pop" id={id} role="listbox" aria-label={label}>
          {options.map((o) => (
            <button key={o} type="button" role="option" aria-selected={o === value} className="opt"
              onClick={() => { onChange(o); setOpen(false) }}>
              {o}
            </button>
          ))}
        </span>
      )}
    </span>
  )
}

type FilmProps = { value: Lite | null; onChange: (v: Lite | null) => void }

export function FilmPicker({ value, onChange }: FilmProps) {
  const { open, setOpen, ref } = usePopover()
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Lite[]>([])
  const id = useId()
  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => { searchFilms(q).then(setResults).catch(() => setResults([])) }, 220)
    return () => clearTimeout(t)
  }, [q, open])
  return (
    <span className="picker" ref={ref}>
      <button type="button" className="chip" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {value ? `${value.title} (${value.year})` : 'any film'}
      </button>
      {open && (
        <span className="pop wide" id={id}>
          <label className="search">
            <Search size={18} />
            <span className="sr-only">Search for a film</span>
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a film you love" />
          </label>
          <span role="listbox" aria-label="Films">
            {results.map((r) => (
              <button key={r.id} type="button" role="option" aria-selected={value?.id === r.id} className="opt"
                onClick={() => { onChange(r); setOpen(false); setQ('') }}>
                {r.title} <span className="yr">{r.year || ''}</span>
              </button>
            ))}
            {q && !results.length && <span className="empty">No matches yet</span>}
            <button type="button" className="opt subtle" onClick={() => { onChange(null); setOpen(false) }}>
              No particular film
            </button>
          </span>
        </span>
      )}
    </span>
  )
}
