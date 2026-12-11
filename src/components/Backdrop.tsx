import { useEffect, useRef, useState } from 'react'
import './backdrop.css'

type Props = { images: (string | undefined)[]; mono?: boolean }
type Layer = { id: number; list: string[]; ready: boolean }

// Full-bleed film stills that never move. When the stills change, the new set
// fades in on top of the old one, and the old one is only removed once the new
// one has loaded, so there's never a flash of empty background.
// One image fills the screen; two split it; three or four make a mosaic.
export function Backdrop({ images, mono }: Props) {
  const list = images.filter((x): x is string => !!x).slice(0, 4)
  const key = list.join('|')
  const seq = useRef(0)
  const [layers, setLayers] = useState<Layer[]>([])

  useEffect(() => {
    // No stills (a guessing game hiding the answer): clear the screen.
    if (!list.length) { setLayers([]); return }
    setLayers((ls) => (ls.length && ls[ls.length - 1].list.join('|') === key ? ls : [...ls.slice(-1), { id: ++seq.current, list, ready: false }]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const onReady = (id: number) =>
    setLayers((ls) => {
      const i = ls.findIndex((l) => l.id === id)
      if (i < 0) return ls
      return ls.slice(i).map((l) => (l.id === id ? { ...l, ready: true } : l))
    })

  return (
    <div className={`backdrop${mono ? ' mono' : ''}`} aria-hidden="true">
      <div className="base" />
      {layers.map((l) => <Stills key={l.id} layer={l} onReady={() => onReady(l.id)} />)}
      <div className="scrim" />
    </div>
  )
}

// TMDB stills come in 1280px and full size. Let the browser pick the size the
// screen actually needs, so they're sharp on big and retina screens without
// downloading huge files on a phone.
function hiRes(src: string) {
  const m = src.match(/^(.*\/t\/p\/)(w1280|original)(\/.*)$/)
  if (!m) return undefined
  return `${m[1]}w780${m[3]} 780w, ${m[1]}w1280${m[3]} 1280w, ${m[1]}original${m[3]} 2400w`
}

function Stills({ layer, onReady }: { layer: Layer; onReady: () => void }) {
  const left = useRef(layer.list.length)
  const done = () => { left.current -= 1; if (left.current <= 0) onReady() }
  const layout = layer.list.length >= 3 ? 'mosaic' : layer.list.length === 2 ? 'split' : 'single'
  return (
    <div className={`layer ${layout}${layer.ready ? ' in' : ''}`}>
      {layer.list.map((src, i) => (
        <img key={`${src}-${i}`} src={src} srcSet={hiRes(src)} sizes={layout === 'single' ? '100vw' : '50vw'} alt="" decoding="async" onLoad={done} onError={done} />
      ))}
    </div>
  )
}
