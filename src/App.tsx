import { useCallback, useEffect, useState } from 'react'
import { Backdrop } from './components/Backdrop'
import { Shell, type Route } from './components/Shell'
import { EMPTY_MORE, recommend } from './lib/mood'
import { addShown, getShown, getWatchlist, saveWatchlist } from './lib/store'
import { getFilm } from './lib/tmdb'
import type { Film, MoodChoice, WatchItem } from './lib/types'
import { Home } from './screens/Home'
import { Pick } from './screens/Pick'
import { Frames } from './screens/Frames'
import { Games } from './screens/Games'
import { Plot } from './screens/Plot'
import { Show } from './screens/Show'
import { Splash } from './screens/Splash'
import { Watchlist } from './screens/Watchlist'
import './screens/screens.css'

const ROUTES: Route[] = ['home', 'pick', 'games', 'show', 'frames', 'plot', 'watchlist']
const readHash = (): Route => {
  const h = location.hash.slice(1) as Route
  return ROUTES.includes(h) ? h : 'home'
}
const go = (r: Route) => { if (location.hash !== `#${r}`) location.hash = r }

const DEFAULT_MOOD: MoodChoice = {
  feel: 'nostalgic', got: 'romance', goodFor: 'a night alone',
  like: { id: 303, title: 'Notorious', year: 1946 },
  more: EMPTY_MORE,
}

export default function App() {
  const [splash, setSplash] = useState(() => {
    try { return !sessionStorage.getItem('vf.splashed') } catch { return true }
  })
  const [route, setRoute] = useState<Route>(readHash)
  const [mood, setMood] = useState<MoodChoice>(DEFAULT_MOOD)
  const [film, setFilm] = useState<Film | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [list, setList] = useState<WatchItem[]>(getWatchlist)
  const [gameStills, setGameStills] = useState<(string | undefined)[]>([])
  const [likeStill, setLikeStill] = useState<string | undefined>()
  const likeId = mood.like?.id ?? 303

  useEffect(() => { getFilm(likeId).then((f) => setLikeStill(f.backdrop)).catch(() => setLikeStill(undefined)) }, [likeId])
  useEffect(() => {
    const onHash = () => setRoute(readHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => {
    if (!splash) return
    const t = setTimeout(() => {
      setSplash(false)
      try { sessionStorage.setItem('vf.splashed', '1') } catch { /* ignore */ }
    }, 2600)
    return () => clearTimeout(t)
  }, [splash])
  useEffect(() => { if (route === 'pick' && !film) go('home') }, [route, film])
  useEffect(() => { window.scrollTo(0, 0); setError(null) }, [route])

  // Every film shown this session is remembered and never picked again,
  // whether you hit "another pick" or start over with a new sentence.
  const find = useCallback(async () => {
    setBusy(true); setError(null)
    try {
      const shown = getShown()
      let f = await recommend(mood, shown)
      // Run out of fresh films for this exact sentence? Allow older ones back,
      // but still never the film that's on screen right now.
      if (!f && shown.length) f = await recommend(mood, film ? [film.id] : [])
      if (!f) { setError('Nothing fits all of that. Try loosening one choice.'); return }
      addShown(f.id)
      setFilm(f); go('pick')
    } catch {
      setError('Couldn’t reach the film library just now. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }, [mood, film])

  const updateList = (next: WatchItem[]) => { setList(next); saveWatchlist(next) }
  const save = (f: Film) => {
    if (list.some((i) => i.id === f.id)) return
    updateList([...list, { id: f.id, title: f.title, year: f.year, genres: f.genres, runtime: f.runtime, poster: f.poster, watched: false, addedAt: Date.now() }])
  }
  const onBackdrop = useCallback((imgs: (string | undefined)[]) => setGameStills(imgs), [])

  if (splash) return <Splash />

  const gameRoute = route === 'games' || route === 'show' || route === 'frames' || route === 'plot'
  const stills = route === 'pick' ? [film?.backdrop] : gameRoute ? gameStills : [likeStill]

  return (
    <>
      {route !== 'watchlist' && <Backdrop images={stills} mono={route === 'home'} />}
      <Shell route={route}>
        {route === 'home' && <Home mood={mood} setMood={setMood} onGo={find} busy={busy} error={error} />}
        {route === 'pick' && film && (
          <Pick film={film} mood={mood} busy={busy} error={error} saved={list.some((i) => i.id === film.id)} onAnother={find} onSave={() => save(film)} />
        )}
        {route === 'games' && <Games onBackdrop={onBackdrop} />}
        {route === 'show' && <Show onBackdrop={onBackdrop} onSave={save} savedIds={list.map((i) => i.id)} />}
        {route === 'frames' && <Frames onBackdrop={onBackdrop} onSave={save} savedIds={list.map((i) => i.id)} />}
        {route === 'plot' && <Plot onBackdrop={onBackdrop} onSave={save} savedIds={list.map((i) => i.id)} />}
        {route === 'watchlist' && (
          <Watchlist
            items={list}
            onToggle={(id) => updateList(list.map((i) => (i.id === id ? { ...i, watched: !i.watched } : i)))}
            onRemove={(id) => updateList(list.filter((i) => i.id !== id))}
          />
        )}
      </Shell>
    </>
  )
}
