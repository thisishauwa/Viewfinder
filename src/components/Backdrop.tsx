import { useState } from 'react'
import './backdrop.css'

type Props = { images: (string | undefined)[]; mono?: boolean }

// Full-bleed film stills. One image fills the screen; two split it;
// three or four make a mosaic (used by the game show before you answer).
export function Backdrop({ images, mono }: Props) {
  const list = images.filter((x): x is string => !!x).slice(0, 4)
  const layout = list.length >= 3 ? 'mosaic' : list.length === 2 ? 'split' : 'single'
  return (
    <div className={`backdrop ${layout}${mono ? ' mono' : ''}`} aria-hidden="true">
      <div className="base" />
      {list.map((src, i) => <Still key={`${src}-${i}`} src={src} />)}
      <div className="grain" />
      <div className="scrim" />
    </div>
  )
}

function Still({ src }: { src: string }) {
  const [loaded, setLoaded] = useState(false)
  return <img src={src} alt="" className={loaded ? 'in' : ''} onLoad={() => setLoaded(true)} />
}
