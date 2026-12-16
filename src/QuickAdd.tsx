// Rangée d'ajout rapide (tâche, perso, congés, dépense) sur un jour, partagée par l'accueil et le calendrier.
type Kind = 'tache' | 'perso' | 'conges' | 'depense'
export function QuickAdd({ create, date, wide }: { create: (k: Kind, date?: string) => void; date?: string; wide?: boolean }) {
  const cls = wide ? 'add-wide grow' : undefined
  return (
    <>
      <button className={cls} onClick={() => create('tache', date)}>＋ Tâche</button>
      <button className={cls} onClick={() => create('perso', date)}>＋ {wide ? 'Événement perso' : 'Perso'}</button>
      <button className={wide ? 'add-wide' : undefined} onClick={() => create('conges', date)} aria-label="Poser des congés">🌴</button>
      {wide && <button className="add-wide" onClick={() => create('depense', date)} aria-label="Ajouter une dépense">💸</button>}
    </>
  )
}
