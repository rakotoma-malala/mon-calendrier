// Deux règles pour src/index.css :
// - aucun sélecteur défini deux fois (hors @media / @keyframes) : une seconde définition plus bas écrase
//   silencieusement la première, sur tous les écrans qui l'utilisent ;
// - tailles de texte, espacements et arrondis pris dans une échelle : c'est ce qui tient les écrans ensemble.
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

const TEXT = [12, 14, 16, 18, 20, 24, 30, 36, 48]
const SPACE = [0, 2, 4, 8, 12, 16, 24, 32, 48, 64]
const RADIUS = [4, 8, 12, 16, 999]
/** Dessins, pas de la mise en page : terrain de foot, ticket à gratter, mascotte */
const DRAWN = /pitch|scratched|dispo-face/
/** Valeurs en px hors échelle. Une valeur calculée (`calc`, `clamp`) dit d'où elle vient : elle n'est pas contrôlée */
export function offScale(css) {
  const out = []
  for (const [, sel, body] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (DRAWN.test(sel)) continue
    for (const line of body.split(';')) {
      const [, prop, value] = line.match(/^\s*([a-z-]+)\s*:\s*(.+)$/s) ?? []
      if (!prop || /calc|clamp|min\(|max\(/.test(value)) continue
      const scale = /^font(-size)?$/.test(prop) ? TEXT : prop === 'border-radius' ? RADIUS : /^(padding|margin|gap|row-gap|column-gap)/.test(prop) ? SPACE : undefined
      const px = [...value.matchAll(/(\d*\.?\d+)px/g)].map((m) => +m[1])
      for (const n of prop === 'font' ? px.slice(0, 1) : px) if (scale && !scale.includes(n)) out.push(`${sel.trim()} : ${prop} ${n}px`)
    }
  }
  return out
}

if (process.argv[1]?.endsWith('check-css.mjs')) {
  const css = readFileSync('src/index.css', 'utf8'), off = offScale(css)
  if (off.length) {
    console.error(`✗ index.css : valeurs hors échelle (échelles en haut du fichier) :\n  ${off.join('\n  ')}`)
    process.exit(1)
  }
  const dups = duplicateSelectors(css)
  if (dups.length) {
    console.error(`✗ index.css : sélecteurs définis deux fois (fusionner en une seule règle) :\n  ${dups.join('\n  ')}`)
    process.exit(1)
  }
  console.log('✓ index.css : aucun sélecteur en double, tout est dans l’échelle')
}
