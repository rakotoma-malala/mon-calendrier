// Les pages ouvertes par un lien ne doivent jamais charger les données (ni le code) de l'app perso.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expect, it } from 'vitest'

function reach(entry: string) {
  const seen = new Set<string>(), todo = [entry]
  while (todo.length) {
    const file = todo.pop()!
    if (seen.has(file)) continue
    seen.add(file)
    for (const [, from] of readFileSync(file, 'utf8').matchAll(/^(?:import|export)\s(?!type\b)[^'"]*?from ['"](\.[^'"]+)['"]/gm)) {
      const hit = ['.ts', '.tsx'].map((x) => join(dirname(file), from) + x).find(existsSync)
      if (hit) todo.push(hit)
    }
  }
  return [...seen]
}
it.each([['Dispo', 8], ['Defi', 8], ['Sondage', 8], ['Agenda', 3]])('la page %s n’importe pas le store', (page, least) => {
  const files = reach(`src/pages/${page}.tsx`)
  expect(files.length).toBeGreaterThan(least)
  expect(files.filter((f) => /\/(store|storage|data|useAgenda|ItemEditor|ShareProvider)\.tsx?$/.test(f))).toEqual([])
})
