// PROTOTYPE (jetable) : 3 mises en page alternatives de la page partagée, via #/dispo/<id>?v=b|c|d.
// A = la page actuelle. Une fois la mise en page choisie, ce fichier est supprimé.
import type { ReactNode, TouchEvent } from 'react'
import { addDays, keyToDate } from '../dates'
import type { Slot } from '../share'
import type { VisitorRequest } from '../shareClient'
import { daySegments } from './Dispo'

type V = 'a' | 'b' | 'c' | 'd'
export const variant = (): V => (location.hash.match(/[?&]v=([abcd])/)?.[1] as V) ?? 'a'
const setVariant = (v: V) => { location.hash = location.hash.replace(/[?&]v=[abcd]/, '') + (v === 'a' ? '' : `?v=${v}`); location.reload() }

const NAMES: Record<V, string> = { a: 'Actuelle', b: 'Journée', c: 'Semaine', d: 'Discussion' }
export function VariantBar({ current }: { current: V }) {
  return (
    <div className="proto-bar">
      {(Object.keys(NAMES) as V[]).map((v) => <button key={v} className={v === current ? 'on' : ''} onClick={() => setVariant(v)}>{v.toUpperCase()} · {NAMES[v]}</button>)}
    </div>
  )
}

export interface Ctx {
  nick: string; face: string; title: string; greet: string; badge: string | null; note?: string; answer?: string; todayRace: string | null; intro: string
  slots: Slot[]; days: string[]; today: string; last: string; week: number; setWeek: (n: number) => void; monday: Date; date?: string
  pick: (k: string, start?: string, end?: string) => void; legend: Record<'free' | 'maybe' | 'busy' | 'pending', string>
  race: (k: string) => string | null; sent?: string; mine: VisitorRequest[]; status: Record<string, string>
  tapTitle: () => void; rain: ReactNode; gp: boolean; touch: { onTouchStart: (e: TouchEvent) => void; onTouchEnd: (e: TouchEvent) => void }
}

const pad = (n: number) => String(n).padStart(2, '0')
const dow = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' })
const longDay = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
/** Créneaux d'une heure entièrement libres (8h–23h) */
function freeHours(slots: Slot[], k: string) {
  const seg = daySegments(slots, k)
  const now = new Date()
  return Array.from({ length: 16 }, (_, i) => 8 + i).filter((h) => {
    if (new Date(`${k}T${pad(h)}:00`) <= now) return false
    return !seg.some((x) => x.a < (h + 1) * 60 && x.b > h * 60)
  })
}
const stateAt = (slots: Slot[], k: string, h: number) => daySegments(slots, k).find((x) => x.a < (h + 1) * 60 && x.b > h * 60)?.k ?? 'free'
const off = (c: Ctx, k: string) => k < c.today || k > c.last

function Mine({ c }: { c: Ctx }) {
  if (!c.mine.length) return null
  return (
    <div className="p-mine">
      <h2 className="day">Mes demandes</h2>
      {c.mine.map((r) => <div key={r.id} className="p-req"><span>{r.motif || 'Rendez-vous'}</span><small className="muted">{new Date(r.start_at).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</small><b>{c.status[r.status]}</b></div>)}
    </div>
  )
}

/** B · Journée : héros + bandeau de jours + créneaux libres en pastilles à toucher */
function VariantB({ c, form }: { c: Ctx; form: ReactNode }) {
  const sel = c.date ?? c.days.find((k) => !off(c, k)) ?? c.today
  const all = Array.from({ length: 29 }, (_, i) => addDays(keyToDate(c.today), i)).map((d) => d.toISOString().slice(0, 10))
  const hours = freeHours(c.slots, sel)
  return (
    <>
      <section className="p-hero" onClick={c.tapTitle}>
        <div className="p-face">{c.face}</div>
        <h1>{c.title}</h1>
        <p>{c.greet}{c.badge && <span className="badge">{c.badge}</span>}</p>
        {c.note && <p className="p-quote">« {c.note} »</p>}
      </section>
      {c.answer && <p className="card">{c.answer}</p>}
      <div className="p-strip">
        {all.map((k) => {
          const d = keyToDate(k)
          return (
            <button key={k} className={k === sel ? 'on' : ''} onClick={() => c.pick(k)}>
              <small>{dow.format(d)}</small><b>{d.getDate()}</b><i className={`p-dot n${Math.min(3, freeHours(c.slots, k).length > 8 ? 3 : freeHours(c.slots, k).length > 3 ? 2 : freeHours(c.slots, k).length ? 1 : 0)}`} />
            </button>
          )
        })}
      </div>
      <h2 className="p-dayname">{longDay.format(keyToDate(sel))}{c.race(sel) && ' 🏁'}</h2>
      {c.race(sel) && <p className="muted">{c.race(sel)}</p>}
      {hours.length ? (
        <div className="p-pills">{hours.map((h) => <button key={h} onClick={() => c.pick(sel, `${pad(h)}:00`, `${pad(h + 1)}:00`)}>{pad(h)}h</button>)}</div>
      ) : <p className="p-empty">😴 Rien de libre ce jour-là</p>}
      {c.date && form}
      {c.sent && <p>{c.sent}</p>}
      <Mine c={c} />
    </>
  )
}

/** C · Semaine : grille 7 jours × heures, on touche une case libre */
function VariantC({ c, form }: { c: Ctx; form: ReactNode }) {
  const hours = Array.from({ length: 16 }, (_, i) => 8 + i)
  return (
    <>
      <header className="p-top">
        <span className="p-face small">{c.face}</span>
        <div><h1 onClick={c.tapTitle}>{c.title}</h1><small className="muted">{c.greet}</small></div>
      </header>
      {c.note && <p className="p-quote">« {c.note} » · {c.nick}</p>}
      {c.answer && <p className="card">{c.answer}</p>}
      <div className="row p-week">
        <button disabled={c.week === 0} onClick={() => c.setWeek(c.week - 1)}>‹</button>
        <strong className="grow center">Semaine du {c.monday.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</strong>
        <button disabled={c.week >= 4} onClick={() => c.setWeek(c.week + 1)}>›</button>
      </div>
      <div className="p-grid">
        <span />
        {c.days.map((k) => <b key={k} className={off(c, k) ? 'off' : ''}>{dow.format(keyToDate(k)).slice(0, 2)}<br />{keyToDate(k).getDate()}{c.race(k) && '🏁'}</b>)}
        {hours.map((h) => [
          <small key={h}>{h}h</small>,
          ...c.days.map((k) => {
            const s = off(c, k) || new Date(`${k}T${pad(h)}:00`) < new Date() ? 'off' : stateAt(c.slots, k, h)
            const on = c.date === k
            return <button key={k + h} className={`p-cell ${s}${on ? ' sel' : ''}`} disabled={s === 'off' || s === 'busy'} onClick={() => c.pick(k, `${pad(h)}:00`, `${pad(h + 1)}:00`)} />
          }),
        ])}
      </div>
      <p className="legend"><i className="free" /> {c.legend.free} <i className="maybe" /> {c.legend.maybe} <i className="busy" /> {c.legend.busy} <i className="pending" /> {c.legend.pending}</p>
      {c.date && form}
      {c.sent && <p>{c.sent}</p>}
      <Mine c={c} />
    </>
  )
}

/** D · Discussion : Mololo parle en bulles, on répond par des boutons */
function VariantD({ c, form }: { c: Ctx; form: ReactNode }) {
  const next = c.days.concat(Array.from({ length: 21 }, (_, i) => addDays(keyToDate(c.days[6]), i + 1).toISOString().slice(0, 10))).filter((k) => !off(c, k))
  const hours = c.date ? freeHours(c.slots, c.date) : []
  return (
    <div className="p-chat">
      <div className="p-head" onClick={c.tapTitle}><span className="p-face small">{c.face}</span><b>{c.nick}</b><small className="muted">{c.badge ?? 'en ligne'}</small></div>
      <div className="bubble them">{c.greet}</div>
      {c.note && <div className="bubble them">{c.note}</div>}
      {c.answer && <div className="bubble them">{c.answer}</div>}
      <div className="bubble them">Tu veux me voir quel jour ?</div>
      <div className="p-replies">
        {next.slice(0, 14).map((k) => {
          const n = freeHours(c.slots, k).length
          return <button key={k} disabled={!n} className={c.date === k ? 'on' : ''} onClick={() => c.pick(k)}>{longDay.format(keyToDate(k)).split(' ').slice(0, 2).join(' ')}{c.race(k) && ' 🏁'}{!n && ' 😴'}</button>
        })}
      </div>
      {c.date && (
        <>
          <div className="bubble me">{longDay.format(keyToDate(c.date))}</div>
          {c.race(c.date) && <div className="bubble them">{c.race(c.date)}</div>}
          <div className="bubble them">{hours.length ? 'Je suis libre à ces heures-là 👇' : 'Aïe, rien de libre ce jour-là 😴'}</div>
          <div className="p-replies">{hours.map((h) => <button key={h} onClick={() => c.pick(c.date!, `${pad(h)}:00`, `${pad(h + 1)}:00`)}>{pad(h)}h</button>)}</div>
          <div className="bubble them">Dis-moi qui tu es et ce qu'on fait 😏</div>
          <div className="bubble me form-bubble">{form}</div>
        </>
      )}
      {c.sent && <div className="bubble them">{c.sent}</div>}
      <Mine c={c} />
    </div>
  )
}

export function PrototypeDispo({ variant: v, ctx, form }: { variant: V; ctx: Ctx; form: ReactNode }) {
  const View = v === 'b' ? VariantB : v === 'c' ? VariantC : VariantD
  return (
    <main className={`dispo proto-${v}${ctx.gp ? ' gp' : ''}`} {...ctx.touch}>
      {ctx.rain}
      <View c={ctx} form={form} />
      <VariantBar current={v} />
    </main>
  )
}
