// Importer les anniversaires depuis un export de contacts iPhone. Le fichier est lu ici, sur le téléphone :
// rien n'est envoyé, et seuls les prénoms et les dates cochés sont gardés.
import { useState } from 'react'
import { uid, useStore } from '../store'
import { keyToDate, today } from '../dates'
import { birthdayEvent, birthdays, isFor } from '../pense'
import { parseVcards, type ContactBirthday } from '../vcard'

const dayMonth = (k: string) => keyToDate(k).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })

export function ContactImport({ onDone }: { onDone: () => void }) {
  const { data, update } = useStore()
  const [read, setRead] = useState<{ total: number; list: ContactBirthday[] }>()
  const [off, setOff] = useState<number[]>([])
  const [error, setError] = useState(false)
  const known = birthdays(data.events, today())
  const already = (c: ContactBirthday) => known.find((b) => isFor(c.who, b.title))
  const load = async (f?: File) => {
    if (!f) return
    const text = await f.text().catch(() => '')
    const total = text.match(/BEGIN:VCARD/gi)?.length ?? 0, list = parseVcards(text, today())
    setError(!total)
    if (!total) return
    setRead({ total, list })
    // Déjà connus : décochés d'avance
    setOff(list.flatMap((c, i) => (already(c) ? [i] : [])))
  }
  const chosen = read?.list.filter((_, i) => !off.includes(i)) ?? []
  const save = () => {
    const add = chosen.map((c) => birthdayEvent(uid(), c.who, c.birth))
    update((d) => ({ ...d, events: [...d.events, ...add] }))
    onDone()
  }
  if (!read?.list.length) return (
    <>
      <h2>📇 Anniversaires de tes contacts</h2>
      <ol className="steps">
        <li>Ouvre <b>Contacts</b>, puis touche <b>Listes</b> en haut à gauche.</li>
        <li>Garde le doigt appuyé sur <b>Tous les contacts</b> (ou une liste), puis <b>Exporter</b>.</li>
        <li>Laisse la date d’anniversaire cochée, touche <b>OK</b>, puis <b>Enregistrer dans Fichiers</b>.</li>
        <li>Reviens ici et choisis ce fichier.</li>
      </ol>
      <label className="add-wide file">Choisir le fichier<input type="file" accept=".vcf,text/vcard,text/x-vcard" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = '' }} /></label>
      {error && <p className="danger">Ce fichier n’est pas un export de contacts (.vcf).</p>}
      {read && <p className="danger">{read.total} contact{read.total > 1 ? 's' : ''} lu{read.total > 1 ? 's' : ''}, mais aucun n’a de date d’anniversaire.</p>}
      <p className="muted">Le fichier reste sur ton téléphone. Paddock n’y lit que les prénoms et les dates.</p>
    </>
  )
  return (
    <form className="form" onSubmit={(e) => (e.preventDefault(), save())}>
      <h2>📇 {read.list.length} anniversaire{read.list.length > 1 ? 's' : ''} trouvé{read.list.length > 1 ? 's' : ''}</h2>
      <ul className="tasks pick-list">{read.list.map((c, i) => {
        const old = already(c)
        return (
          <li key={i}><label className="check"><input type="checkbox" checked={!off.includes(i)} onChange={() => setOff(off.includes(i) ? off.filter((x) => x !== i) : [...off, i])} />
            <span className="grow">{c.who} <small className="muted">{dayMonth(c.birth.day)}{c.birth.born ? ` ${c.birth.born}` : ''}{old ? ` · déjà un anniversaire le ${dayMonth(old.day)}` : ''}</small></span></label></li>
        )
      })}</ul>
      <button disabled={!chosen.length}>{chosen.length ? `Ajouter ${chosen.length} anniversaire${chosen.length > 1 ? 's' : ''}` : 'Coche qui ajouter'}</button>
      <button type="button" onClick={onDone}>Annuler</button>
    </form>
  )
}
