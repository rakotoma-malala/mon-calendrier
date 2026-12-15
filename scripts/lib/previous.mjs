// Dernière version publiée d'un fichier de données (public/data/<name>), pour ne jamais écraser
// de bonnes données par du vide quand une source échoue. Ordre : site en ligne, puis fichier local.
import { readFile } from 'node:fs/promises'

const local = (name) => new URL(`../../public/data/${name}`, import.meta.url)

/** Texte brut de la dernière version (ou null) */
export async function loadPreviousText(name) {
  const owner = process.env.GITHUB_REPOSITORY_OWNER, repo = process.env.GITHUB_REPOSITORY?.split('/')[1]
  if (owner && repo) {
    try {
      const r = await fetch(`https://${owner}.github.io/${repo}/data/${name}`, { cache: 'no-store' })
      if (r.ok) return await r.text()
    } catch {}
  }
  return readFile(local(name), 'utf8').catch(() => null)
}

/** JSON de la dernière version, ou `fallback` */
export async function loadPrevious(name, fallback = null) {
  const t = await loadPreviousText(name)
  try { return t ? JSON.parse(t) : fallback } catch { return fallback }
}
