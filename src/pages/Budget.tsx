import { useEffect, useState } from 'react'
import { uid, useStore } from '../store'
import { Empty } from '../components'
import { dayLabel, keyToDate, monthLabel, today } from '../dates'
import type { Recurring, Transaction, TxKind } from '../types'
import { EXPENSE_CATEGORIES, INCOME_SOURCES, euros, materialize, monthly, upcomingOccurrences } from '../budget/logic'

type Tab = 'mois' | 'recurrents'
/** Regroupe les dépenses portant le même nom (sans tenir compte des majuscules/accents/espaces) */
function groupByLabel(list: Transaction[]) {
  const groups = new Map<string, { key: string; label: string; total: number; items: Transaction[] }>()
  for (const t of [...list].sort((a, b) => b.date.localeCompare(a.date))) {
    const key = t.label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase()
    const g = groups.get(key) ?? { key, label: t.label, total: 0, items: [] }
    g.total += t.amount
    g.items.push(t)
    groups.set(key, g)
  }
  return [...groups.values()].sort((a, b) => b.total - a.total)
}
const cats = (k: TxKind) => (k === 'depense' ? EXPENSE_CATEGORIES : INCOME_SOURCES)
const FREQ = { mensuel: 'Tous les mois', hebdo: 'Toutes les semaines', annuel: 'Tous les ans', dates: 'Dates au choix (jours différents)' } as const
const parseAmount = (s: string) => Math.abs(Number(s.replace(/\s/g, '').replace(',', '.'))) || 0

function TxForm({ initial, onSave, onCancel, onDelete }: { initial: Transaction; onSave: (t: Transaction) => void; onCancel: () => void; onDelete?: () => void }) {
  const [t, setT] = useState(initial)
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount).replace('.', ',') : '')
  const set = (p: Partial<Transaction>) => setT((x) => ({ ...x, ...p }))
  return (
    <form className="card form" onSubmit={(e) => { e.preventDefault(); const a = parseAmount(amount); if (a && t.label.trim()) onSave({ ...t, amount: a, label: t.label.trim() }) }}>
      <div className="seg">
        {(['depense', 'revenu'] as const).map((k) => (
          <button type="button" key={k} className={t.kind === k ? 'on' : ''} onClick={() => set({ kind: k, category: cats(k)[0] })}>{k === 'depense' ? '➖ Dépense' : '➕ Revenu'}</button>
        ))}
      </div>
      <input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Montant (€)" inputMode="decimal" autoFocus />
      <input value={t.label} onChange={(e) => set({ label: e.target.value })} placeholder={t.kind === 'depense' ? 'À quoi ça correspond (ex. Courses Carrefour)' : 'Ex. Salaire décembre'} />
      <select value={t.category} onChange={(e) => set({ category: e.target.value })}>
        {cats(t.kind).map((c) => <option key={c}>{c}</option>)}
      </select>
      <input type="date" value={t.date} onChange={(e) => set({ date: e.target.value })} />
      <input value={t.note ?? ''} onChange={(e) => set({ note: e.target.value || undefined })} placeholder="Note (facultatif)" />
      {t.recurringId && <p className="muted">🔁 Créée automatiquement par une dépense récurrente.</p>}
      <div className="row">
        <button>Enregistrer</button>
        <button type="button" onClick={onCancel}>Annuler</button>
        {onDelete && <button type="button" className="danger" onClick={() => confirm('Supprimer ?') && onDelete()}>Supprimer</button>}
      </div>
    </form>
  )
}

function RecForm({ initial, onSave, onCancel, onDelete }: { initial: Recurring; onSave: (r: Recurring) => void; onCancel: () => void; onDelete?: () => void }) {
  const [r, setR] = useState(initial)
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount).replace('.', ',') : '')
  const set = (p: Partial<Recurring>) => setR((x) => ({ ...x, ...p }))
  return (
    <form className="card form" onSubmit={(e) => {
      e.preventDefault()
      const a = parseAmount(amount)
      if (!a || !r.label.trim()) return
      const dates = r.frequency === 'dates' ? [...new Set((r.dates ?? []).filter(Boolean))].sort() : undefined
      onSave({ ...r, amount: a, label: r.label.trim(), dates, start: dates?.[0] ?? r.start })
    }}>
      <div className="seg">
        {(['depense', 'revenu'] as const).map((k) => (
          <button type="button" key={k} className={r.kind === k ? 'on' : ''} onClick={() => set({ kind: k, category: cats(k)[0] })}>{k === 'depense' ? '➖ Dépense' : '➕ Revenu'}</button>
        ))}
      </div>
      <input value={r.label} onChange={(e) => set({ label: e.target.value })} placeholder={r.kind === 'depense' ? 'Ex. Loyer, Netflix, Forfait mobile' : 'Ex. Salaire'} autoFocus />
      <input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Montant (€)" inputMode="decimal" />
      <select value={r.category} onChange={(e) => set({ category: e.target.value })}>
        {cats(r.kind).map((c) => <option key={c}>{c}</option>)}
      </select>
      <select value={r.frequency} onChange={(e) => { const f = e.target.value as Recurring['frequency']; set({ frequency: f, dates: f === 'dates' && !r.dates?.length ? [r.start] : r.dates }) }}>
        {Object.entries(FREQ).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
      {r.frequency === 'mensuel' && (
        <select value={r.rule ?? 'jour'} onChange={(e) => set({ rule: e.target.value as Recurring['rule'] })}>
          <option value="jour">Le même jour chaque mois (jour de la 1re échéance)</option>
          <option value="dernier">Le dernier jour du mois</option>
          <option value="dernier-ouvre">Le dernier jour ouvré du mois (ex. salaire)</option>
        </select>
      )}
      {r.frequency === 'dates' ? (
        <>
          <span className="muted">Échéances (une ligne par date)</span>
          {(r.dates ?? []).map((d, i) => (
            <div className="row" key={i}>
              <input className="grow" type="date" value={d} onChange={(e) => set({ dates: (r.dates ?? []).map((x, j) => (j === i ? e.target.value : x)) })} />
              <button type="button" onClick={() => set({ dates: (r.dates ?? []).filter((_, j) => j !== i) })}>✕</button>
            </div>
          ))}
          <button type="button" onClick={() => set({ dates: [...(r.dates ?? []), (r.dates ?? []).at(-1) ?? today()] })}>+ Ajouter une échéance</button>
        </>
      ) : (
        <>
          <label className="muted">Première échéance <input type="date" value={r.start} onChange={(e) => set({ start: e.target.value })} /></label>
          <label className="muted">Jusqu'au (facultatif) <input type="date" value={r.end ?? ''} onChange={(e) => set({ end: e.target.value || undefined })} /></label>
        </>
      )}
      <div className="row">
        <button>Enregistrer</button>
        <button type="button" onClick={onCancel}>Annuler</button>
        {onDelete && <button type="button" className="danger" onClick={() => confirm('Arrêter cette récurrence ? Les montants déjà passés restent dans l’historique.') && onDelete()}>Supprimer</button>}
      </div>
    </form>
  )
}

export default function Budget() {
  const { data, update } = useStore()
  const [tab, setTab] = useState<Tab>('mois')
  const [month, setMonth] = useState(() => today().slice(0, 7))
  const [tx, setTx] = useState<Transaction | null>(null)
  const [rec, setRec] = useState<Recurring | null>(null)
  const [openCat, setOpenCat] = useState<string | null>(null)
  const [openLabel, setOpenLabel] = useState<string | null>(null)
  const txs = data.transactions ?? []
  const recs = data.recurrings ?? []

  // Les récurrences arrivées à échéance deviennent de vraies lignes (une fois chacune).
  useEffect(() => {
    const added = materialize(recs, txs, today(), uid)
    if (added.length) update((d) => ({ ...d, transactions: [...d.transactions, ...added] }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recs])

  const saveTx = (t: Transaction) => { update((d) => ({ ...d, transactions: d.transactions.some((x) => x.id === t.id) ? d.transactions.map((x) => (x.id === t.id ? t : x)) : [...d.transactions, t] })); setTx(null) }
  const deleteTx = (t: Transaction) => {
    // Une échéance récurrente supprimée est gardée « ignorée » pour ne pas revenir.
    update((d) => ({ ...d, transactions: t.recurringId ? d.transactions.map((x) => (x.id === t.id ? { ...x, ignored: true } : x)) : d.transactions.filter((x) => x.id !== t.id) }))
    setTx(null)
  }
  const saveRec = (r: Recurring) => { update((d) => ({ ...d, recurrings: d.recurrings.some((x) => x.id === r.id) ? d.recurrings.map((x) => (x.id === r.id ? r : x)) : [...d.recurrings, r] })); setRec(null) }
  const deleteRec = (r: Recurring) => {
    // On arrête la récurrence à aujourd'hui : l'historique passé reste.
    update((d) => ({ ...d, recurrings: d.recurrings.filter((x) => x.id !== r.id), transactions: d.transactions.map((x) => (x.recurringId === r.id ? { ...x, recurringId: undefined } : x)) }))
    setRec(null)
  }

  if (tx) return <TxForm initial={tx} onSave={saveTx} onCancel={() => setTx(null)} onDelete={txs.some((x) => x.id === tx.id) ? () => deleteTx(tx) : undefined} />
  if (rec) return <RecForm initial={rec} onSave={saveRec} onCancel={() => setRec(null)} onDelete={recs.some((x) => x.id === rec.id) ? () => deleteRec(rec) : undefined} />

  const newTx = (kind: TxKind): Transaction => ({ id: uid(), date: month === today().slice(0, 7) ? today() : `${month}-01`, kind, amount: 0, label: '', category: cats(kind)[0] })
  const newRec = (kind: TxKind): Recurring => ({ id: uid(), kind, label: '', amount: 0, category: cats(kind)[0], frequency: 'mensuel', start: today() })

  const inMonth = txs.filter((t) => !t.ignored && t.date.startsWith(month))
  const now = today()
  // Réel = déjà passé ; prévu = dépenses datées dans le futur + échéances récurrentes à venir
  const sum = (k: TxKind) => inMonth.filter((t) => t.kind === k && t.date <= now).reduce((n, t) => n + t.amount, 0)
  const revenus = sum('revenu'), depenses = sum('depense')
  const lastDay = `${month}-31`
  const upcoming = upcomingOccurrences(recs, txs, today(), lastDay).filter(({ date }) => date.startsWith(month) && date > today())
  const planned = (k: TxKind) =>
    inMonth.filter((t) => t.kind === k && t.date > now).reduce((n, t) => n + t.amount, 0) +
    upcoming.filter(({ r }) => r.kind === k).reduce((n, { r }) => n + r.amount, 0)
  const revPrevu = planned('revenu'), depPrevu = planned('depense')
  const soldeFin = revenus + revPrevu - depenses - depPrevu
  const plannedTx = inMonth.filter((t) => t.date > now)
  const byCat = Object.entries(inMonth.filter((t) => t.kind === 'depense' && t.date <= now).reduce<Record<string, number>>((m, t) => ({ ...m, [t.category]: (m[t.category] ?? 0) + t.amount }), {})).sort((a, b) => b[1] - a[1])
  const max = byCat[0]?.[1] ?? 1
  const days = [...new Set(inMonth.filter((t) => t.date <= now).map((t) => t.date))].sort().reverse()
  const go = (n: number) => { const [y, m] = month.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`) }

  const recIn = recs.filter((r) => r.kind === 'revenu'), recOut = recs.filter((r) => r.kind === 'depense')
  const mIn = recIn.reduce((n, r) => n + monthly(r), 0), mOut = recOut.reduce((n, r) => n + monthly(r), 0)

  return (
    <>
      <div className="chips">
        {([['mois', 'Mon mois'], ['recurrents', `Récurrents (${recs.length})`]] as const).map(([k, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === 'mois' && (
        <>
          <div className="row month-nav">
            <button onClick={() => go(-1)}>‹</button>
            <strong className="grow" style={{ textAlign: 'center', textTransform: 'capitalize' }}>{monthLabel(keyToDate(`${month}-01`))}</strong>
            <button onClick={() => go(1)}>›</button>
          </div>
          <div className="card budget-sum">
            <div><span className="muted">Revenus</span><b className="pos">{euros(revenus)}</b></div>
            <div><span className="muted">Dépenses</span><b className="neg">{euros(depenses)}</b></div>
            <div><span className="muted">Solde</span><b className={revenus - depenses >= 0 ? 'pos' : 'neg'}>{euros(revenus - depenses)}</b></div>
            {(revPrevu > 0 || depPrevu > 0) && (
              <>
                <div className="prevu"><span className="muted">+ prévu</span><span className="pos">{euros(revPrevu)}</span></div>
                <div className="prevu"><span className="muted">+ prévu</span><span className="neg">{euros(depPrevu)}</span></div>
                <div className="prevu"><span className="muted">Fin de mois</span><b className={soldeFin >= 0 ? 'pos' : 'neg'}>{euros(soldeFin)}</b></div>
              </>
            )}
          </div>
          <div className="row">
            <button className="add-wide grow" onClick={() => setTx(newTx('depense'))}>➖ Dépense</button>
            <button className="add-wide grow" onClick={() => setTx(newTx('revenu'))}>➕ Revenu</button>
          </div>

          {(upcoming.length > 0 || plannedTx.length > 0) && (
            <>
              <h2 className="day">Prévu ce mois</h2>
              <ul className="tasks">
                {[...upcoming.map(({ r, date }) => ({ id: r.id + date, date, label: `🔁 ${r.label}`, kind: r.kind, amount: r.amount, t: undefined as Transaction | undefined })),
                  ...plannedTx.map((t) => ({ id: t.id, date: t.date, label: `🗓️ ${t.label}`, kind: t.kind, amount: t.amount, t }))]
                  .sort((a, b) => a.date.localeCompare(b.date)).map((x) => (
                  <li key={x.id} className={x.t ? 'tx' : ''} onClick={() => x.t && setTx(x.t)}><span className="grow">{x.label} <span className="muted">· {dayLabel(keyToDate(x.date))}</span></span><span className={x.kind === 'revenu' ? 'pos' : 'neg'}>{x.kind === 'revenu' ? '+' : '−'}{euros(x.amount)}</span></li>
                ))}
              </ul>
            </>
          )}

          {byCat.length > 0 && (
            <>
              <h2 className="day">Dépenses par catégorie</h2>
              <ul className="cats">
                {byCat.map(([c, n]) => (
                  <li key={c} className="tx" onClick={() => setOpenCat(openCat === c ? null : c)}>
                    <span className="grow">{c} <small className="muted">{openCat === c ? '▾' : '▸'}</small></span><b>{euros(n)}</b>
                    <span className="bar"><i style={{ width: `${(n / max) * 100}%` }} /></span>
                    {openCat === c && (
                      <ul className="tasks cat-detail" onClick={(e) => e.stopPropagation()}>
                        {groupByLabel(inMonth.filter((t) => t.kind === 'depense' && t.date <= now && t.category === c)).map((g) => (
                          <li key={g.key} className="tx group" onClick={() => (g.items.length > 1 ? setOpenLabel(openLabel === g.key ? null : g.key) : setTx(g.items[0]))}>
                            <span className="grow">{g.items.some((t) => t.recurringId) ? '🔁 ' : ''}{g.label}
                              <small className="muted"> · {g.items.length > 1 ? `${g.items.length} fois ${openLabel === g.key ? '▾' : '▸'}` : dayLabel(keyToDate(g.items[0].date))}</small>
                            </span>
                            <span className="neg">−{euros(g.total)}</span>
                            {openLabel === g.key && (
                              <ul className="tasks cat-detail" onClick={(e) => e.stopPropagation()}>
                                {g.items.map((t) => (
                                  <li key={t.id} className="tx" onClick={() => setTx(t)}>
                                    <span className="grow muted">{dayLabel(keyToDate(t.date))}{t.note ? ` · ${t.note}` : ''}</span>
                                    <span className="neg">−{euros(t.amount)}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}

          <h2 className="day">Détail</h2>
          {days.length ? days.map((d) => (
            <div key={d}>
              <p className="muted tx-day">{dayLabel(keyToDate(d))}</p>
              <ul className="tasks">
                {inMonth.filter((t) => t.date === d).map((t) => (
                  <li key={t.id} onClick={() => setTx(t)} className="tx">
                    <span className="grow">{t.recurringId ? '🔁 ' : ''}{t.label}<small className="muted"> · {t.category}</small></span>
                    <span className={t.kind === 'revenu' ? 'pos' : 'neg'}>{t.kind === 'revenu' ? '+' : '−'}{euros(t.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )) : <Empty>{month > now.slice(0, 7) ? 'Mois à venir : regarde « Prévu ce mois ».' : 'Rien ce mois‑ci.'}</Empty>}
        </>
      )}

      {tab === 'recurrents' && (
        <>
          <div className="card budget-sum">
            <div><span className="muted">Revenus / mois</span><b className="pos">{euros(mIn)}</b></div>
            <div><span className="muted">Fixes / mois</span><b className="neg">{euros(mOut)}</b></div>
            <div><span className="muted">Reste à vivre</span><b className={mIn - mOut >= 0 ? 'pos' : 'neg'}>{euros(mIn - mOut)}</b></div>
          </div>
          <div className="row">
            <button className="add-wide grow" onClick={() => setRec(newRec('depense'))}>+ Dépense récurrente</button>
            <button className="add-wide grow" onClick={() => setRec(newRec('revenu'))}>+ Revenu</button>
          </div>
          {([['Mes revenus', recIn], ['Mes dépenses fixes', recOut]] as const).map(([title, list]) => (
            <div key={title}>
              <h2 className="day">{title}</h2>
              {list.length ? (
                <ul className="tasks">
                  {list.map((r) => (
                    <li key={r.id} onClick={() => setRec(r)} className="tx">
                      <span className="grow">{r.label}<small className="muted"> · {r.category} · {r.frequency === 'mensuel' && r.rule === 'dernier' ? 'fin de mois' : r.frequency === 'mensuel' && r.rule === 'dernier-ouvre' ? 'dernier jour ouvré' : r.frequency === 'mensuel' ? `le ${Number(r.start.slice(8))} du mois` : r.frequency === 'dates' ? `${r.dates?.length ?? 0} échéance(s)` : FREQ[r.frequency].toLowerCase()}</small></span>
                      <span className={r.kind === 'revenu' ? 'pos' : 'neg'}>{euros(r.amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : <Empty>{title === 'Mes revenus' ? 'Ajoute ta source de revenus (salaire…).' : 'Loyer, abonnements, forfait… ajoute‑les ici : ils s’inscriront tout seuls chaque mois.'}</Empty>}
            </div>
          ))}
        </>
      )}
    </>
  )
}
