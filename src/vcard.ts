// Anniversaires lus dans un export de contacts iPhone (.vcf), sur le téléphone : seuls le prénom et la date
// sont gardés. Règles pures, testées.
import type { Birth } from './pense'
import { parseBirth } from './pense'

export interface ContactBirthday { who: string; birth: Birth }

const unescape = (s: string) => s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim()

/** « 1998-01-02 », « 19980102 », « --01-02 », et l'année 1604 qu'Apple met quand elle est inconnue */
export function parseBday(value: string, today: string): Birth | undefined {
  const m = /^(\d{4}|--)-?(\d\d)-?(\d\d)/.exec(value.trim())
  if (!m) return undefined
  const known = m[1] !== '--' && Number(m[1]) >= 1900
  return parseBirth(`${m[3]}/${m[2]}${known ? `/${m[1]}` : ''}`, today)
}

export function parseVcards(text: string, today: string): ContactBirthday[] {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)
  const found: { first: string; last: string; birth: Birth }[] = []
  let first = '', last = '', full = '', birth: Birth | undefined
  for (const l of lines) {
    const i = l.indexOf(':'), prop = l.slice(0, i).split(';')[0].replace(/^item\d+\./i, '').toUpperCase(), value = l.slice(i + 1)
    if (prop === 'BEGIN') { first = last = full = ''; birth = undefined }
    else if (prop === 'N') { const n = value.split(/(?<!\\);/).map(unescape); last = n[0] ?? ''; first = n[1] ?? '' }
    else if (prop === 'FN') full = unescape(value)
    else if (prop === 'BDAY') birth = parseBday(value, today)
    else if (prop === 'END' && birth && (first || full)) found.push({ first: first || full, last: first ? last : '', birth })
  }
  // Deux « Léa » : l'initiale du nom les sépare
  const twice = (n: string) => found.filter((x) => x.first.toLowerCase() === n.toLowerCase()).length > 1
  return found.map(({ first: f, last: n, birth: b }) => ({ who: twice(f) && n ? `${f} ${n.charAt(0).toUpperCase()}.` : f, birth: b }))
    .sort((a, b) => a.who.localeCompare(b.who, 'fr'))
}
