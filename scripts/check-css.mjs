// Vérifie qu'aucun sélecteur n'est défini deux fois dans src/index.css ou dans src/mirage.css (hors @media / @keyframes) :
// une seconde définition plus bas écrase silencieusement la première, sur tous les écrans qui l'utilisent.
import { readFileSync } from 'node:fs'

export function duplicateSelectors(css) {
  const seen = new Map()
  const dups = []
  let depth = 0, buf = ''
  for (const ch of css.replace(/\/\*[\s\S]*?\*\//g, '')) {
    if (ch === '{') {
      const sel = buf.trim()
      if (depth === 0 && sel.startsWith('@')) { /* @media, @keyframes : non vérifiés */ }
      else if (depth === 0 && !sel.includes(',')) {
        // Une règle à sélecteur unique ne doit exister qu'une fois (les listes « a, b » servent de base commune)
        const one = sel.replace(/\s+/g, ' ')
        if (seen.has(one)) dups.push(one)
        seen.set(one, true)
      }
      depth++
      buf = ''
    } else if (ch === '}') {
      depth--
      buf = ''
    } else if (ch === ';' && depth === 0) buf = ''
    else buf += ch
  }
  return dups
}

if (process.argv[1]?.endsWith('check-css.mjs')) {
  for (const file of ['index.css', 'mirage.css']) {
    const dups = duplicateSelectors(readFileSync(`src/${file}`, 'utf8'))
    if (dups.length) {
      console.error(`✗ ${file} : sélecteurs définis deux fois (fusionner en une seule règle) :\n  ${dups.join('\n  ')}`)
      process.exitCode = 1
    } else console.log(`✓ ${file} : aucun sélecteur en double`)
  }
}
