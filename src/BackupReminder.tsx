// Rappel de sauvegarde sur l'accueil : toutes les données sont sur ce téléphone seulement.
import { useState } from 'react'
import { exportData, storage, useStore } from './store'
import { addDays, dayKey, keyToDate, today } from './dates'
import { backupDue } from './storage'

export function BackupReminder() {
  const { data } = useStore()
  const [, refresh] = useState(0)
  const used = data.events.length + data.tasks.length + data.transactions.length + data.perfumes.length > 0
  if (!used || !backupDue(storage.lastExport, storage.snoozedUntil, today())) return null
  const days = storage.lastExport && Math.round((keyToDate(today()).getTime() - keyToDate(storage.lastExport).getTime()) / 86400e3)
  const again = () => refresh((n) => n + 1)
  return (
    <section className="card backup">
      <p><b>💾 {days ? `Dernière sauvegarde il y a ${days} jours` : 'Tes données n’ont jamais été sauvegardées'}</b><small className="muted">Tout est sur ce téléphone seulement. Garde une copie dans Fichiers, ça prend 5 secondes.</small></p>
      <div className="row">
        <button type="button" className="grow primary" onClick={async () => { if (await exportData(data)) again() }}>Sauvegarder</button>
        <button type="button" onClick={() => { storage.snooze(dayKey(addDays(new Date(), 3))); again() }}>Dans 3 jours</button>
      </div>
    </section>
  )
}
