// Exécuteur de Sources : chaque Source lit ses données ; si elle échoue, on garde sa dernière version.
// Une Source = { name, read(): Promise<T>, prefixes?: string[] } — avec `prefixes`, chaque événement
// lu doit avoir un id qui commence par l'un d'eux (c'est ce qui permet de retrouver ses anciens événements).
// `morningOnly` : la source n'est lue qu'au déploiement planifié du matin ; sinon sa dernière version est gardée.

/**
 * @param {{ name: string, read: () => Promise<any>, prefixes?: string[], morningOnly?: boolean }[]} sources
 * @param {(source: { name: string, prefixes?: string[] }) => any} keep  version à garder si la source échoue
 * @returns {Promise<Record<string, any>>}
 */
export async function runSources(sources, keep, event = process.env.GITHUB_EVENT_NAME) {
  const out = {}
  for (const s of sources) {
    if (s.morningOnly && event !== 'schedule') {
      out[s.name] = keep(s)
      console.log(`· ${s.name}: seulement au déploiement du matin${Array.isArray(out[s.name]) ? ` (${out[s.name].length} anciens gardés)` : ''}`)
      continue
    }
    try {
      /** @type {any} */
      const value = await s.read()
      if (s.prefixes) {
        const bad = value.find((e) => !s.prefixes.some((p) => e.id.startsWith(p)))
        if (bad) throw new Error(`id « ${bad.id} » hors des préfixes ${s.prefixes.join(', ')}`)
      }
      out[s.name] = value
      console.log(`✓ ${s.name}${Array.isArray(value) ? `: ${value.length}` : ''}`)
    } catch (e) {
      out[s.name] = keep(s)
      const n = Array.isArray(out[s.name]) ? ` (${out[s.name].length} anciens gardés)` : ' (ancienne version gardée)'
      console.warn(`✗ ${s.name}: ${e.message}${n}`)
    }
  }
  return out
}

/** Anciens événements d'une source, retrouvés par préfixe d'id */
export const keepByPrefix = (prev) => (s) => prev.filter((ev) => s.prefixes?.some((p) => ev.id.startsWith(p)))
