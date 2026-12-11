import type { ReactNode } from 'react'
import './shell.css'

export type Route = 'home' | 'pick' | 'show' | 'watchlist'

const NAV: { route: Route; label: string }[] = [
  { route: 'home', label: 'Pick a film' },
  { route: 'show', label: 'Game show' },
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
  return (
    <div className="shell">
      <header className="topbar">
        <a href="#home" className="brand"><Logo /></a>
        <nav aria-label="Main">
          {NAV.map((n) => (
            <a key={n.route} href={`#${n.route}`} aria-current={route === n.route || (route === 'pick' && n.route === 'home') ? 'page' : undefined}>
              {n.label}
            </a>
          ))}
        </nav>
      </header>
      <main className="stage">{children}</main>
    </div>
  )
}
