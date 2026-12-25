// Les objets du décor : des maillages compressés (`obj/*.mesh`, gzip), lus à la demande et gardés sur le téléphone (vite.config.ts).
const URLS = import.meta.glob<string>('./obj/*.mesh', { query: '?url', import: 'default', eager: true })

/** Un objet en chrome par section, la goutte (rien à l'horizon), et un flacon par forme de maison */
export type ObjectId =
  | 'foot' | 'esport' | 'moto' | 'medias' | 'jeux' | 'style' | 'lego' | 'budget' | 'perso' | 'travail' | 'courses' | 'pense' | 'lieux' | 'goutte'
  | 'fl_mfk' | 'fl_lv' | 'fl_rect' | 'fl_dome' | 'fl_oval' | 'fl_tube'
  | 'ville' | 'voiture' | 'f1' | 'mongol'

export const meshUrl = (name: ObjectId): string | undefined => URLS[`./obj/${name}.mesh`]

export async function loadMesh(name: ObjectId): Promise<ArrayBuffer> {
  const r = await fetch(meshUrl(name)!)
  if (!r.ok || !r.body) throw new Error(`décor : ${name} illisible`)
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

/** Range dans le téléphone ce qui servira plus tard, sans le lire (l'app marche alors hors connexion) */
export const keepAll = async () => { for (const u of Object.values(URLS)) await fetch(u, { priority: 'low' } as RequestInit).then((r) => r.arrayBuffer()) }
