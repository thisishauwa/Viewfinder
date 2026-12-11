import { useState, type ReactNode } from 'react'
import { FilmPicker, Picker } from '../components/Picker'
import { ArrowLeft, ArrowRight, Sliders } from '../components/Icons'
import { COUNTRIES, DECADES, EMPTY_MORE, FEELS, GOOD_FOR, GOTS, LENGTHS, moreCount } from '../lib/mood'
import type { MoodChoice, More } from '../lib/types'

type Props = { mood: MoodChoice; setMood: (m: MoodChoice) => void; onGo: () => void; busy: boolean; error: string | null }

// Split plain text into words so the sentence wraps cleanly around the chips.
const words = (t: string) => t.split(' ').map((w, i) => <span key={i} className="w">{w}</span>)

function summary(m: More) {
  const bits = [
    ...m.genres,
    m.decade !== 'any' ? `${m.decade.slice(2)}s` : '',
    m.length !== 'any' ? LENGTHS[m.length].toLowerCase() : '',
    m.country !== 'any' ? `from ${COUNTRIES[m.country]}` : '',
    m.gems ? 'hidden gems' : '',
  ].filter(Boolean)
  return bits.join(' · ')
}

export function Home({ mood, setMood, onGo, busy, error }: Props) {
  const [view, setView] = useState<'sentence' | 'more'>('sentence')
  const set = (patch: Partial<MoodChoice>) => setMood({ ...mood, ...patch })
  const setMore = (patch: Partial<More>) => set({ more: { ...mood.more, ...patch } })
  const n = moreCount(mood.more)

  return (
    <section className="split home-view">
      <h1 className="display hero">
        What would you like <em>to&nbsp;see?</em>
      </h1>
      <form className={`glass panel mood${view === 'more' ? ' is-more' : ''}`} onSubmit={(e) => { e.preventDefault(); onGo() }}>
        {view === 'sentence' ? (
          <>
            <p className="sentence">
              {words('In the mood for a film that feels')}
              <Picker label="Feels" value={mood.feel} options={FEELS} onChange={(feel) => set({ feel })} />
              {words('Something that’s got')}
              <Picker label="Has" value={mood.got} options={GOTS} onChange={(got) => set({ got, more: { ...mood.more, genres: mood.more.genres.filter((g) => g !== got) } })} />
              {words('and is good for')}
              <Picker label="Good for" value={mood.goodFor} options={GOOD_FOR} onChange={(goodFor) => set({ goodFor })} />
              {words('kind of like')}
              <FilmPicker value={mood.like} onChange={(like) => set({ like })} />
            </p>
            <div className="more-row">
              <button type="button" className="more-toggle" onClick={() => setView('more')}>
                <Sliders size={20} /> Be more specific{n > 0 && <span className="count-badge">{n}</span>}
              </button>
              {n > 0 && <p className="more-summary">{summary(mood.more)}</p>}
            </div>
          </>
        ) : (
          <div className="more" tabIndex={-1}>
            <div className="more-head">
              <button type="button" className="icon-btn small" aria-label="Back to the sentence" onClick={() => setView('sentence')}><ArrowLeft size={20} /></button>
              <h2>Be more specific</h2>
              {n > 0 && <button type="button" className="link-btn quiet" onClick={() => set({ more: EMPTY_MORE })}>Clear all</button>}
            </div>
            <Group label="Also has">
              {GOTS.filter((g) => g !== mood.got).map((g) => (
                <Toggle key={g} on={mood.more.genres.includes(g)}
                  onClick={() => setMore({ genres: mood.more.genres.includes(g) ? mood.more.genres.filter((x) => x !== g) : [...mood.more.genres, g] })}>
                  {g}
                </Toggle>
              ))}
            </Group>
            <Group label="Made in the">
              {DECADES.map((d) => (
                <Toggle key={d} on={mood.more.decade === d} onClick={() => setMore({ decade: d })}>
                  {d === 'any' ? 'any decade' : `${d.slice(2)}s`}
                </Toggle>
              ))}
            </Group>
            <Group label="Length">
              {Object.entries(LENGTHS).map(([k, v]) => (
                <Toggle key={k} on={mood.more.length === k} onClick={() => setMore({ length: k })}>{v}</Toggle>
              ))}
            </Group>
            <div className="more-foot">
              <span className="inline-field">
                <span className="legend">From</span>
                <Picker label="From" value={mood.more.country} options={COUNTRIES} onChange={(country) => setMore({ country })} className="small" />
              </span>
              <label className="switch">
                <input type="checkbox" checked={mood.more.gems} onChange={(e) => setMore({ gems: e.target.checked })} />
                <span className="track" aria-hidden="true" />
                <span>Hidden gems only</span>
              </label>
            </div>
          </div>
        )}

        <div className="panel-foot">
        {error && <p className="error" role="alert">{error}</p>}
        {view === 'more' ? (
          <button key="done" className="btn block" type="button" onClick={() => setView('sentence')}>Done</button>
        ) : (
          <button key="go" className="btn block go" type="submit" disabled={busy}>
            {busy ? 'Finding your film…' : 'show me the money'} {!busy && <ArrowRight />}
          </button>
        )}
        </div>
      </form>
    </section>
  )
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="group">
      <legend>{label}</legend>
      <div className="toggles">{children}</div>
    </fieldset>
  )
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" className="toggle" aria-pressed={on} onClick={onClick}>{children}</button>
}
