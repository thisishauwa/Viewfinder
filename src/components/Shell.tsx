import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Close, Menu } from './Icons'
import './shell.css'

export type Route = 'home' | 'pick' | 'games' | 'show' | 'frames' | 'plot' | 'watchlist'

const NAV: { route: Route; label: string }[] = [
  { route: 'home', label: 'Pick a film' },
  { route: 'games', label: 'Games' },
  { route: 'watchlist', label: 'Watchlist' },
]

export function Logo() {
  return (
    <span className="logo" aria-label="viewfinder">
      viewfinder <span className="heart" aria-hidden="true">&lt;3</span>
    </span>
  )
}

export function Shell({ route, children }: { route: Route; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const GAME_ROUTES: Route[] = ['games', 'show', 'frames', 'plot']
  const current = (r: Route) => route === r || (route === 'pick' && r === 'home') || (r === 'games' && GAME_ROUTES.includes(route))

  // Close the phone menu on navigation, Escape, or a tap outside it.
  useEffect(() => setOpen(false), [route])
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => { if (!menu.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  return (
    <div className="shell">
      <header className="topbar">
        <a href="#home" className="brand"><Logo /></a>
        <nav aria-label="Main" className="nav-wide">
          {NAV.map((n) => (
            <a key={n.route} href={`#${n.route}`} aria-current={current(n.route) ? 'page' : undefined}>{n.label}</a>
          ))}
        </nav>
        <div className="nav-menu" ref={menu}>
          <button type="button" className="icon-btn menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="main-menu" onClick={() => setOpen(!open)}>
            {open ? <Close /> : <Menu />}
          </button>
          {open && (
            <nav id="main-menu" aria-label="Main" className="menu-sheet">
              {NAV.map((n) => (
                <a key={n.route} href={`#${n.route}`} aria-current={current(n.route) ? 'page' : undefined} onClick={() => setOpen(false)}>{n.label}</a>
              ))}
            </nav>
          )}
        </div>
      </header>
      <main className="stage">{children}</main>
    </div>
  )
}
