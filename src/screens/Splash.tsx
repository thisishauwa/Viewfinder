import { Logo } from '../components/Shell'
const ROWS = [
  ['Grant', 'Gable', 'Grant', 'Gable'],
  ['Hepburn', 'Bergman', 'Hepburn', 'Bergman'],
  ['Cooper', 'Stewart', 'Cooper', 'Stewart'],
  ['Bogart', 'Bacall', 'Bogart', 'Bacall'],
  ['Mitchum', 'Peck', 'Mitchum', 'Peck'],
]

export function Splash() {
  return (
    <div className="splash" role="status" aria-label="viewfinder is loading">
      <p className="splash-logo"><Logo /></p>
      <div className="names" aria-hidden="true">
        {ROWS.map((row, i) => (
          <div key={i} className={`row ${i % 2 ? 'rev' : ''}`} style={{ animationDelay: `${-i * 3}s` }}>
            {[...row, ...row].map((n, j) => <span key={j}>{n}</span>)}
          </div>
        ))}
      </div>
    </div>
  )
}
