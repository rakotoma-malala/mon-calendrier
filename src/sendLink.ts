// Envoyer un lien, un message, une image ou un fichier : feuille de partage de l'iPhone, sinon copie ou téléchargement.

/** Ce qui s'est passé, à afficher (« Lien copié ») ; undefined si la feuille de partage a été refermée */
export async function sendLink(url: string, title: string): Promise<string | undefined> {
  try {
    if (navigator.share) { await navigator.share({ url, title }); return 'Lien envoyé' }
    await navigator.clipboard.writeText(url)
    return 'Lien copié'
  } catch (e) {
    if ((e as Error).name === 'AbortError') return undefined
    throw e
  }
}

/** Un message à coller dans une conversation */
export async function sendText(text: string): Promise<string | undefined> {
  try {
    if (navigator.share) { await navigator.share({ text }); return 'Message envoyé' }
    await navigator.clipboard.writeText(text)
    return 'Message copié'
  } catch (e) {
    if ((e as Error).name === 'AbortError') return undefined
    throw e
  }
}

/** Un fichier : feuille de partage, sinon téléchargement. false = feuille refermée */
export async function sendFile(file: File): Promise<'envoye' | 'telecharge' | false> {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'envoye' } catch (e) { if ((e as Error).name === 'AbortError') return false }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
  return 'telecharge'
}

/** Dans Safari seulement : ouvre la fiche « Ajouter au calendrier ». Adresse `blob:` sans `download`, car Safari refuse `data:` */
export function openIcs(ics: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
}

export async function sendImage(canvas: HTMLCanvasElement, name: string): Promise<string | undefined> {
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'))
  if (!blob) throw new Error('image impossible à créer')
  const sent = await sendFile(new File([blob], name, { type: 'image/png' }))
  return sent ? { envoye: 'Affiche envoyée', telecharge: 'Affiche enregistrée' }[sent] : undefined
}
