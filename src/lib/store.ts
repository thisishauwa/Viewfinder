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
