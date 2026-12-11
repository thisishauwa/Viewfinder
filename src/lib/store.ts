import type { WatchItem } from './types'

// Watchlist and best score live in this browser (localStorage). No accounts.

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage unavailable: the app still works for this visit */
  }
}

export const getWatchlist = () => read<WatchItem[]>('vf.watchlist', [])
export const saveWatchlist = (items: WatchItem[]) => write('vf.watchlist', items)

export const getBest = () => read<number>('vf.best', 0)
export const setBest = (n: number) => write('vf.best', n)

// Films already recommended this session (newest last), so they aren't repeated.
// Kept in memory, and mirrored to sessionStorage so a refresh remembers them too.
const SHOWN = 'vf.shown'
let shown: number[] = (() => {
  try { return JSON.parse(sessionStorage.getItem(SHOWN) ?? '[]') as number[] } catch { return [] }
})()
export const getShown = () => [...shown]
export const addShown = (id: number) => {
  shown = [...shown.filter((x) => x !== id), id].slice(-300)
  try { sessionStorage.setItem(SHOWN, JSON.stringify(shown)) } catch { /* ignore */ }
}
