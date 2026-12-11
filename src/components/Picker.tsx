import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { searchFilms, type Lite } from '../lib/tmdb'
import { Search } from './Icons'

// A chip that opens a floating list. The list is rendered at the top of the
// page (a portal), so no panel or button can clip it, and it opens upwards
// when there isn't room below.
function useFloating(open: boolean, close: () => void) {
  const anchor = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const [style, setStyle] = useState<CSSProperties>({ visibility: 'hidden' })

  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const a = anchor.current?.getBoundingClientRect()
      if (!a) return
      const gap = 8
      const below = window.innerHeight - a.bottom - gap - 12
      const above = a.top - gap - 12
      const up = below < 260 && above > below
      const maxHeight = Math.max(160, Math.min(360, up ? above : below))
      const width = Math.min(360, window.innerWidth - 24)
      const left = Math.min(Math.max(12, a.left), window.innerWidth - width - 12)
      setStyle(up
        ? { position: 'fixed', left, bottom: window.innerHeight - a.top + gap, maxHeight, minWidth: Math.min(240, width), maxWidth: width }
        : { position: 'fixed', left, top: a.bottom + gap, maxHeight, minWidth: Math.min(240, width), maxWidth: width })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!anchor.current?.contains(t) && !pop.current?.contains(t)) close()
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { close(); anchor.current?.focus() } }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open, close])

  return { anchor, pop, style }
}

function Floating({ open, popRef, style, id, className, children, label }: {
  open: boolean; popRef: RefObject<HTMLDivElement | null>; style: CSSProperties; id: string; className?: string; children: ReactNode; label?: string
}) {
  if (!open) return null
  return createPortal(
    <div ref={popRef} id={id} className={`pop ${className ?? ''}`} style={style} role={label ? 'listbox' : undefined} aria-label={label}>
      {children}
    </div>,
    document.body,
  )
}

type Props = { label: string; value: string; options: string[] | Record<string, string>; onChange: (v: string) => void; className?: string }

export function Picker({ label, value, options, onChange, className }: Props) {
  const [open, setOpen] = useState(false)
  const { anchor, pop, style } = useFloating(open, () => setOpen(false))
  const id = useId()
  const entries = Array.isArray(options) ? options.map((o) => [o, o] as const) : Object.entries(options)
  const shown = entries.find(([k]) => k === value)?.[1] ?? value
  return (
    <>
      <button ref={anchor} type="button" className={`chip ${className ?? ''}`} aria-expanded={open} aria-controls={id} aria-label={`${label}: ${shown}`} title={shown} onClick={() => setOpen(!open)}>
        <span className="chip-text">{shown}</span>
      </button>
      <Floating open={open} popRef={pop} style={style} id={id} label={label}>
        {entries.map(([k, v]) => (
          <button key={k} type="button" role="option" aria-selected={k === value} className="opt"
            onClick={() => { onChange(k); setOpen(false) }}>
            {v}
          </button>
        ))}
      </Floating>
    </>
  )
}

type FilmProps = { value: Lite | null; onChange: (v: Lite | null) => void }

export function FilmPicker({ value, onChange }: FilmProps) {
  const [open, setOpen] = useState(false)
  const { anchor, pop, style } = useFloating(open, () => setOpen(false))
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Lite[]>([])
  const id = useId()
  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => { searchFilms(q).then(setResults).catch(() => setResults([])) }, 220)
    return () => clearTimeout(t)
  }, [q, open])
  return (
    <>
      <button ref={anchor} type="button" className="chip" aria-expanded={open} aria-controls={id} title={value ? `${value.title} (${value.year})` : undefined} onClick={() => setOpen(!open)}>
        <span className="chip-text">{value ? `${value.title} (${value.year})` : 'any film'}</span>
      </button>
      <Floating open={open} popRef={pop} style={{ ...style, width: style.maxWidth }} id={id} className="wide">
        <label className="search">
          <Search size={18} />
          <span className="sr-only">Search for a film</span>
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a film you love" />
        </label>
        <div role="listbox" aria-label="Films" className="results">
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
        </div>
      </Floating>
    </>
  )
}
