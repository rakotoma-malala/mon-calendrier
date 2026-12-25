import { useState } from 'react'
import { useBudget } from '../budget/budget'
import { uid } from '../store'
import { Empty } from '../components'
import { Icon } from '../icons'
import { dayLabel, keyToDate, monthLabel, today } from '../dates'
import type { Recurring, Transaction, TxKind } from '../types'
import { TxForm, cats, newTx as makeTx } from '../forms/TxForm'
import { parseAmount, dailyLeft, euros, euros0, EXPENSE_CATEGORIES, limitState, monthSummary, monthly, subscriptions, yearly } from '../budget/logic'

type Tab = 'mois' | 'recurrents'
const FREQ = { mensuel: 'Tous les mois', hebdo: 'Toutes les semaines', annuel: 'Tous les ans', dates: 'Dates au choix (jours différents)' } as const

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
          <label className="muted">Première échéance <input type="date" value={r.start} onChange={(e) => e.target.value && set({ start: e.target.value })} /></label>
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
  const [tab, setTab] = useState<Tab>('mois')
  const [month, setMonth] = useState(() => today().slice(0, 7))
  const [tx, setTx] = useState<Transaction | null>(null)
  const [rec, setRec] = useState<Recurring | null>(null)
  const [openCat, setOpenCat] = useState<string | null>(null)
  const [openLabel, setOpenLabel] = useState<string | null>(null)
  const [limit, setLimit] = useState<{ category: string; amount: string } | null>(null)
  const budget = useBudget()
  const txs = budget.transactions
  const recs = budget.recurrings

  const saveTx = (t: Transaction, people: string[]) => { budget.saveTx(t, people); setTx(null) }
  const deleteTx = (t: Transaction) => { budget.deleteTx(t.id); setTx(null) }
  const saveRec = (r: Recurring) => { budget.saveRec(r); setRec(null) }
  const deleteRec = (r: Recurring) => { budget.deleteRec(r.id); setRec(null) }

  if (tx) return <TxForm initial={tx} onSave={saveTx} onCancel={() => setTx(null)} onDelete={txs.some((x) => x.id === tx.id) ? () => deleteTx(tx) : undefined} />
  if (rec) return <RecForm initial={rec} onSave={saveRec} onCancel={() => setRec(null)} onDelete={recs.some((x) => x.id === rec.id) ? () => deleteRec(rec) : undefined} />

  const newTx = (kind: TxKind) => makeTx(kind, month === today().slice(0, 7) ? today() : `${month}-01`)
  const newRec = (kind: TxKind): Recurring => ({ id: uid(), kind, label: '', amount: 0, category: cats(kind)[0], frequency: 'mensuel', start: today() })

  const now = today()
  const { inMonth, upcoming, plannedTx, revenus, depenses, revPrevu, depPrevu, soldeFin, categories, days } = monthSummary(month, txs, recs, now)
  const max = categories[0]?.total ?? 1
  const left = month === now.slice(0, 7) ? dailyLeft({ revenus, revPrevu, soldeFin }, now) : null
  // Une catégorie plafonnée reste affichée, même sans dépense ce mois-ci
  const limits = budget.limits
  const cards = [...categories, ...Object.keys(limits).filter((c) => !categories.some((x) => x.name === c)).map((name) => ({ name, total: 0, groups: [] as typeof categories[number]['groups'] }))]
  const openLimit = (category: string) => setLimit({ category, amount: limits[category] ? String(limits[category]).replace('.', ',') : '' })
  const go = (n: number) => { const [y, m] = month.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`) }

  const recIn = recs.filter((r) => r.kind === 'revenu'), recOut = recs.filter((r) => r.kind === 'depense')
  const mIn = recIn.reduce((n, r) => n + monthly(r), 0), mOut = recOut.reduce((n, r) => n + monthly(r), 0)

  const subs = subscriptions(recs, now), subsYear = subs.reduce((n, x) => n + x.year, 0)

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
            <button className="round" aria-label="Mois précédent" onClick={() => go(-1)}><Icon name="left" /></button>
            <strong className="grow center">{monthLabel(keyToDate(`${month}-01`))}</strong>
            <button className="round" aria-label="Mois suivant" onClick={() => go(1)}><Icon name="right" /></button>
          </div>
          <div className="card budget-hero">
            <span className="muted">Solde</span>
            <strong className={`big${revenus - depenses < 0 ? ' neg' : ''}`}>{euros(revenus - depenses)}</strong>
            {(revenus > 0 || depenses > 0) && <span className="split" aria-hidden="true"><i style={{ width: `${revenus ? Math.min(100, (depenses / revenus) * 100) : depenses ? 100 : 0}%` }} /></span>}
            <div className="budget-sum">
              <div><span className="muted">Revenus</span><b className={revenus > 0 ? 'pos' : ''}>{euros(revenus)}</b>{revPrevu > 0 && <small className="muted">+ {euros(revPrevu)} prévu</small>}</div>
              <div><span className="muted">Dépenses</span><b className={depenses > 0 ? 'neg' : ''}>{euros(depenses)}</b>{depPrevu > 0 && <small className="muted">+ {euros(depPrevu)} prévu</small>}</div>
              {(revPrevu > 0 || depPrevu > 0) && <div><span className="muted">Fin de mois</span><b className={soldeFin >= 0 ? '' : 'neg'}>{euros(soldeFin)}</b></div>}
            </div>
          </div>
          {left && (
            <p className={`card daily${left.left < 0 ? ' over' : ''}`}>
              {left.left >= 0 ? <><b>{euros0(Math.floor(left.perDay))}</b><span>par jour d’ici la fin du mois{left.days > 1 ? ` (${left.days} jours)` : ''}, dépenses prévues déjà déduites</span></>
                : <><b>{euros(-left.left)}</b><span>de trop par rapport à tes revenus du mois, dépenses prévues comprises</span></>}
            </p>
          )}
          <div className="row">
            <button className="add-wide grow" onClick={() => setTx(newTx('depense'))}><span className="neg">−</span> Dépense</button>
            <button className="add-wide grow" onClick={() => setTx(newTx('revenu'))}><span className="pos">+</span> Revenu</button>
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

          {cards.length > 0 && (
            <>
              <h2 className="day">Dépenses par catégorie</h2>
              <ul className="cats">
                {cards.map(({ name: c, total: n, groups }) => { const lim = limits[c], st = lim ? limitState(n, lim) : undefined; return (
                  <li key={c} className="tx" onClick={() => setOpenCat(openCat === c ? null : c)}>
                    <span className="grow">{c} <small className="muted">{openCat === c ? '▾' : '▸'}</small></span><b>{euros(n)}{lim && <small className="muted"> / {euros(lim)}</small>}</b>
                    <span className={`bar${st ? ` ${st.level}` : ''}`}><i style={{ width: `${st ? Math.min(100, st.share * 100) : (n / max) * 100}%` }} /></span>
                    {st && st.level !== 'ok' && <small className={`limit ${st.level}`}>{st.level === 'over' ? `Plafond dépassé de ${euros(st.over)}` : `Plus que ${euros(lim - n)} avant ton plafond`}</small>}
                    {openCat === c && (
                      <ul className="tasks cat-detail" onClick={(e) => e.stopPropagation()}>
                        {groups.map((g) => (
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
                        <li><button type="button" className="link" onClick={() => openLimit(c)}>{lim ? 'Changer le plafond' : 'Fixer un plafond par mois'}</button></li>
                      </ul>
                    )}
                  </li>
                ) })}
              </ul>
            </>
          )}

          {limit ? (
            <form className="card form" onSubmit={(e) => { e.preventDefault(); budget.setLimit(limit.category, parseAmount(limit.amount) || 0); setLimit(null) }}>
              <label className="muted">Catégorie <select value={limit.category} onChange={(e) => openLimit(e.target.value)}>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className="muted">Maximum par mois (€) <input value={limit.amount} inputMode="decimal" placeholder={limits[limit.category] ? 'Vide pour l’enlever' : 'Ex. 150'} autoFocus onChange={(e) => setLimit({ ...limit, amount: e.target.value })} /></label>
              <div className="row"><button className="grow">Enregistrer</button><button type="button" onClick={() => setLimit(null)}>Annuler</button></div>
            </form>
          ) : <button className="add-wide" onClick={() => openLimit(categories[0]?.name ?? EXPENSE_CATEGORIES[3])}>Fixer un plafond par catégorie</button>}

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
          {subs.length > 0 && (
            <section className="card subs">
              <p className="daily"><b>{euros0(subsYear)}</b><span>par an d’abonnements, soit {euros(subsYear / 12)} par mois</span></p>
              <ul className="cats">{subs.map(({ r, year }) => (
                <li key={r.id} className="tx" onClick={() => setRec(r)}><span className="grow">{r.label}</span><b>{euros0(year)}</b><span className="bar"><i style={{ width: `${(year / subs[0].year) * 100}%` }} /></span></li>
              ))}</ul>
            </section>
          )}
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
                      <span className="grow">{r.label}<small className="muted"> · {r.category} · {r.frequency === 'mensuel' && r.rule === 'dernier' ? 'fin de mois' : r.frequency === 'mensuel' && r.rule === 'dernier-ouvre' ? 'dernier jour ouvré' : r.frequency === 'mensuel' ? `le ${Number(r.start.slice(8))} du mois` : r.frequency === 'dates' ? `${r.dates?.length ?? 0} échéance(s)` : FREQ[r.frequency].toLowerCase()}{r.kind === 'depense' && r.frequency !== 'annuel' && ` · ${euros0(yearly(r, now))} par an`}</small></span>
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
