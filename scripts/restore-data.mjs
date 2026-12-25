// Lors d'un push (modification de l'app), on reprend les données déjà en ligne au lieu de tout
// re-télécharger : déploiement rapide et pas de requêtes inutiles vers les sources (Liquipedia…).
// Les données sont rafraîchies chaque matin par le déploiement planifié.
import { writeFile } from 'node:fs/promises'
import { loadPreviousText } from './lib/previous.mjs'

export const FILES = ['sports.json', 'genshin.json', 'lego-sets.json', 'medias.json', 'episodes.json', 'stats.json']
for (const name of FILES) {
  const t = await loadPreviousText(name)
  if (t) await writeFile(new URL(`../public/data/${name}`, import.meta.url), t)
  console.log(`${t ? '✓' : '✗'} ${name}${t ? ` (${Math.round(t.length / 1024)} Ko)` : ' : gardé tel quel'}`)
}
