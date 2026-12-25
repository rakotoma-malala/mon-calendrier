// Matchs et courses pas lus, et rien gardé sur le téléphone : le dire, au lieu d'un « rien de prévu » qui serait faux.
import { useState } from 'react'
import { useStore } from './store'

export function SportsDown() {
  const { sportsDown, readSports } = useStore()
  const [busy, setBusy] = useState(false)
  if (!sportsDown) return null
  return (
    <p className="down" role="status">
      <span>Les matchs et les courses n’ont pas pu être chargés.</span>
      <button type="button" disabled={busy} onClick={() => { setBusy(true); void readSports().finally(() => setBusy(false)) }}>{busy ? 'Un instant…' : 'Réessayer'}</button>
    </p>
  )
}
