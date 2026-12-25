// Envoyer un lien ou une image : feuille de partage de l'iPhone, sinon copie ou téléchargement.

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

export async function sendImage(canvas: HTMLCanvasElement, name: string): Promise<string | undefined> {
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'))
  if (!blob) throw new Error('image impossible à créer')
  const file = new File([blob], name, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'Affiche envoyée' } catch (e) { if ((e as Error).name === 'AbortError') return undefined }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
  return 'Affiche enregistrée'
}
