// Rangement des flacons par taille.
/** Rangement par taille : « échantillon » écrit → Échantillons ; sinon selon les mL */
export const SIZE_GROUPS = [
  ['grand', '🧴 Grand format (100 mL et +)'],
  ['petit', '🫙 Petit format (30–50 mL)'],
  ['mini', '🔹 Miniatures (moins de 10 mL)'],
  ['echantillon', '🧪 Échantillons'],
  ['inconnu', '❔ Taille non précisée'],
] as const
export function sizeGroup(size?: string): (typeof SIZE_GROUPS)[number][0] {
  const s = (size ?? '').toLowerCase()
  if (/[ée]chantillon|sample/.test(s)) return 'echantillon'
  const ml = Number(s.replace(',', '.').match(/(\d+(?:\.\d+)?)\s*m?l/)?.[1] ?? s.match(/\d+/)?.[0])
  if (!ml) return 'inconnu'
  if (ml < 10) return 'mini'
  if (ml < 100) return 'petit'
  return 'grand'
}
