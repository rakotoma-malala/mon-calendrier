import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { DAILY, MONTHLY, RESIN_MAX, WEEKLY, currentResin, daysUntil, periodKeys, type Chore } from '../genshin/routine'
import { critValue, type GenshinAccount, type GenshinChar } from '../genshin/account'
import { BUILDS } from '../genshin/builds'
import { dayLabel } from '../dates'

const ELEMENTS: Record<string, string> = { Fire: '🔥', Water: '💧', Wind: '🌪️', Electric: '⚡', Grass: '🌿', Ice: '❄️', Rock: '🪨' }
const pct = (n: number) => `${(n * 100).toFixed(1)} %`

/** Conseils concrets : compare le perso à son build recommandé */
function advice(c: GenshinChar): string[] {
  const b = BUILDS[c.name]
  if (!b) return []
  const out: string[] = []
  const four = Object.entries(c.sets).find(([, n]) => n >= 4)?.[0]
  if (!four || !b.sets.some((s) => four.includes(s))) out.push(`Set conseillé : ${b.sets[0]} (4 pièces).`)
  const check = (slot: string, wanted: string[], label: string) => {
    const got = c.mainStats[slot]
    if (got && !wanted.some((w) => got.includes(w))) out.push(`${label} : ${wanted.join(' ou ')} plutôt que ${got}.`)
  }
  check('sablier', b.sands, 'Sablier')
  check('coupe', b.goblet, 'Coupe')
  check('diademe', b.circlet, 'Diadème')
  if (b.erTarget && c.stats.er * 100 < b.erTarget - 5) out.push(`Recharge d’énergie trop basse : ${pct(c.stats.er)}, vise ${b.erTarget} %.`)
  if (c.stats.cr < 0.5 && c.stats.cd > 1.6) out.push('Trop de dégâts CRIT pour ton taux CRIT : vise un ratio d’environ 1:2.')
  if (Math.max(...c.talents) < 6 && c.level >= 80) out.push('Monte les talents principaux au niveau 8 avant de farmer plus d’artefacts.')
  return out.length ? out : ['Build cohérent avec la recommandation 👍']
}

export default function Genshin({ back }: { back: () => void }) {
  const { data, update } = useStore()
  const g = data.genshin
  const [acc, setAcc] = useState<GenshinAccount>()
  const [resinInput, setResinInput] = useState('')
  const keys = periodKeys()

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/genshin.json`).then((r) => r.json()).then(setAcc).catch(() => {})
  }, [])

  const setG = (p: Partial<typeof g>) => update((d) => ({ ...d, genshin: { ...d.genshin, ...p } }))
  const isDone = (key: string, id: string) => g.checks[key]?.includes(id)
  const toggle = (key: string, id: string) => {
    const cur = g.checks[key] ?? []
    // On ne garde que les périodes en cours pour ne pas accumuler de vieilles cases.
    const live = [keys.day, keys.week, ...MONTHLY.map((m) => keys.month(m.resetDay))]
    const checks = Object.fromEntries(Object.entries(g.checks).filter(([k]) => live.includes(k)))
    checks[key] = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
    setG({ checks })
  }
  const resin = currentResin(g.resin)

  const List = ({ title, items, keyOf, extra }: { title: string; items: Chore[]; keyOf: (c: Chore) => string; extra?: (c: Chore) => string }) => (
    <section className="card">
      <h2>{title}</h2>
      <ul className="chores">
        {items.map((c) => {
          const done = isDone(keyOf(c), c.id)
          return (
            <li key={c.id} className={done ? 'done' : ''}>
              <button className="link" onClick={() => toggle(keyOf(c), c.id)} aria-pressed={done}>{done ? '✅' : '⬜'}</button>
              <span className="grow">
                {c.label}{extra && <span className="muted"> · {extra(c)}</span>}
                {c.hint && !done && <small className="muted block">{c.hint}</small>}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )

  return (
    <>
      <button className="link" onClick={back}>‹ Jeux vidéo</button>
      <h2 className="genshin-title">✨ Genshin Impact</h2>

      <section className="card">
        <div className="row">
          <label className="grow">UID <input inputMode="numeric" value={g.uid ?? ''} placeholder="9 chiffres" onChange={(e) => setG({ uid: e.target.value.replace(/\D/g, '').slice(0, 10) })} /></label>
        </div>
        {acc && !acc.error && acc.uid === g.uid ? (
          <p className="muted">
            {acc.nickname} · Rang d’aventure {acc.adventureRank} · Niveau du monde {acc.worldLevel}
            {acc.abyss && <> · Abysses {acc.abyss}</>}<br />Mis à jour : {dayLabel(new Date(acc.updatedAt))}
          </p>
        ) : (
          <p className="muted">
            {acc?.error ? `Erreur Enka : ${acc.error}` : 'Les données du compte arrivent après la prochaine mise à jour automatique (une fois par jour).'}
          </p>
        )}
      </section>

      <section className="card">
        <h2>🌙 Résine</h2>
        {resin ? (
          <p>
            <strong className="resin">{resin.value}/{RESIN_MAX}</strong>{' '}
            <span className="muted">
              {resin.value >= RESIN_MAX ? 'Pleine ! Dépense‑la.' : `pleine ${dayLabel(resin.fullAt)} à ${resin.fullAt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`}
            </span>
          </p>
        ) : (
          <p className="muted">Indique ta résine actuelle : l’appli calcule quand elle sera pleine.</p>
        )}
        <form className="row" onSubmit={(e) => {
          e.preventDefault()
          const v = parseInt(resinInput, 10)
          if (v >= 0 && v <= RESIN_MAX) { setG({ resin: { value: v, at: new Date().toISOString() } }); setResinInput('') }
        }}>
          <input inputMode="numeric" value={resinInput} onChange={(e) => setResinInput(e.target.value)} placeholder="Résine actuelle" />
          <button>Mettre à jour</button>
        </form>
      </section>

      <List title="📅 Aujourd’hui" items={DAILY} keyOf={() => keys.day} />
      <List title="🗓️ Cette semaine" items={WEEKLY} keyOf={() => keys.week} />
      <List title="🌀 Ce mois‑ci" items={MONTHLY} keyOf={(c) => keys.month((c as (typeof MONTHLY)[number]).resetDay)}
        extra={(c) => `encore ${daysUntil((c as (typeof MONTHLY)[number]).resetDay)} j`} />

      <h2 className="day">Mes personnages (vitrine)</h2>
      {acc?.characters?.length && acc.uid === g.uid ? (
        <ul className="list">
          {acc.characters.map((c) => (
            <li key={c.id} className="card media">
              <strong>{ELEMENTS[c.element] ?? ''} {c.name} <span className="muted">· niv. {c.level} · C{c.constellation} · talents {c.talents.join('/')}</span></strong>
              {c.weapon && <span className="muted">{c.weapon.name} · niv. {c.weapon.level} · R{c.weapon.refinement}</span>}
              <span className="stats">
                <span>CRIT {pct(c.stats.cr)} / {pct(c.stats.cd)}</span>
                <span>Valeur CRIT {critValue(c)}</span>
                <span>Recharge {pct(c.stats.er)}</span>
                <span>Maîtrise {Math.round(c.stats.em)}</span>
              </span>
              {BUILDS[c.name] ? (
                <ul className="advice">{advice(c).map((a) => <li key={a}>{a}</li>)}</ul>
              ) : (
                <span className="muted">Build pas encore rédigé : demande‑le dans le chat.</span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">Mets tes personnages en vitrine dans le jeu (profil → vitrine des personnages) et coche « Afficher les détails ».</p>
      )}
    </>
  )
}
