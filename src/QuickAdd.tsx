// Rangée d'ajout rapide (tâche, perso, congés, dépense) sur un jour, partagée par l'accueil et le calendrier.
type Kind = 'tache' | 'perso' | 'conges' | 'depense'
export function QuickAdd({ create, date, wide }: { create: (k: Kind, date?: string) => void; date?: string; wide?: boolean }) {
  if (wide) return (
    <>
      <button onClick={() => create('tache', date)}><b>✓</b>Tâche</button>
      <button onClick={() => create('perso', date)}><b>🙋</b>Perso</button>
      <button onClick={() => create('conges', date)}><b>🌴</b>Congé</button>
      <button onClick={() => create('depense', date)}><b>💸</b>Dépense</button>
    </>
  )
  return (
    <>
      <button onClick={() => create('tache', date)}>＋ Tâche</button>
      <button onClick={() => create('perso', date)}>＋ Perso</button>
      <button onClick={() => create('conges', date)} aria-label="Poser des congés">🌴</button>
    </>
  )
}
