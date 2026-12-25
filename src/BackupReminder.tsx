// Rappel de sauvegarde sur l'accueil : toutes les données sont sur ce téléphone seulement.
import { exportData, storage, useStore } from './store'
import { addDays, dayKey, daysBetween, today } from './dates'
import { Nudge } from './pages/home/Nudge'

/** `onDone` : sauvegardé ou repoussé, l'accueil peut retirer la ligne */
export function BackupReminder({ onDone }: { onDone: () => void }) {
  const { data } = useStore()
  const days = storage.lastExport && daysBetween(storage.lastExport, today())
  return (
    <Nudge icon="sauvegarde" title={days ? `Dernière sauvegarde il y a ${days} jours` : 'Aucune sauvegarde pour l’instant'} detail="Tout est sur ce téléphone seulement">
      <p className="muted">Garde une copie dans Fichiers, ça prend 5 secondes.</p>
      <div className="row">
        <button type="button" className="grow primary" onClick={async () => { if (await exportData(data)) onDone() }}>Sauvegarder</button>
        <button type="button" onClick={() => { storage.snooze(dayKey(addDays(new Date(), 3))); onDone() }}>Dans 3 jours</button>
      </div>
    </Nudge>
  )
}
