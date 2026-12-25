// L'ingénieur radio : une phrase par jour à l'accueil, d'après la journée. Tout est décidé ici (règles testées).
import type { SpecialDay } from './special'

export interface RadioContext {
  day: string // AAAA-MM-JJ
  hour: number
  /** Choses à venir aujourd'hui (perso et travail), et combien au total */
  left: { title: string; time: string }[]
  total: number
  tasks: { todo: number; done: number }
  /** Jour sans travail, télétravail ou bureau */
  work: 'bureau' | 'tt' | 'conge' | 'repos'
  special?: SpecialDay | null
  /** Anniversaires du jour (événements annuels) */
  birthdays: string[]
  tomorrow: number
  /** Météo du jour, si une ville est choisie : heure de la prochaine pluie, température la plus haute */
  weather?: { rain?: { at: number; snow: boolean }; max?: number }
}

const hm = (d?: Date) => (d ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '')
const seed = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7)

/** Phrases possibles, les plus importantes d'abord */
export function radioLines(c: RadioContext): string[] {
  const top: string[] = [], rest: string[] = []
  const dow = new Date(`${c.day}T12:00`).getDay(), n = c.left.length, again = n < c.total ? 'encore ' : ''
  for (const b of c.birthdays) top.push(`« ${b} », c'est aujourd'hui. Envoie le message maintenant, pas demain.`)
  if (c.special?.kind === 'fete') top.push('Joyeux anniversaire ! Aujourd’hui, drapeaux bleus pour tout le monde : on te laisse passer.')
  if (c.special?.kind === 'psg') top.push(c.special.at && c.special.at.getHours() <= c.hour ? `${c.special.title} : on ne parle plus à personne avant le coup de sifflet final.` : `${c.special.title} à ${hm(c.special.at)}. Objectif : tout finir avant le coup d'envoi.`)
  if (c.special?.kind === 'gp') top.push(`Jour de course : ${c.special.title}${c.special.at ? ` à ${hm(c.special.at)}` : ''}. Aucun rendez-vous pendant, c'est le règlement.`)

  const rain = c.weather?.rain, max = c.weather?.max
  if (rain) top.push(rain.snow ? `Neige annoncée vers ${rain.at} h. Pneus pluie obligatoires, et de vraies chaussures.` : `Pluie annoncée vers ${rain.at} h. On prépare les intermédiaires et le parapluie.`)

  if (c.hour < 5) rest.push('Il est tard. Voiture de sécurité, tout le monde au lit.')
  if (n >= 4) rest.push(`Box, box. ${again ? 'Encore ' : ''}${n} trucs aujourd'hui, on gère les pneus.`)
  else if (n >= 2) rest.push(`${again ? 'Encore ' : ''}${n} trucs au programme. Rythme de course, sans attaquer.`)
  else if (n === 1) rest.push(`${again ? 'Plus qu’un truc' : 'Un seul truc'} aujourd'hui : ${c.left[0].title}, ${c.left[0].time}. Stratégie à un arrêt.`)
  else if (c.total) rest.push('Programme du jour terminé. Tour de rentrée, on souffle.')
  else rest.push(c.work === 'bureau' ? 'Rien après le boulot. La fenêtre d’arrêt est grande ouverte ce soir.' : 'Piste vide, aucune consigne. Profite.')
  if (c.tasks.todo >= 3) rest.push(`${c.tasks.todo} tâches à faire. Push, push, push.`)
  else if (!c.tasks.todo && c.tasks.done) rest.push('Toutes les tâches sont faites. P1, ramène la voiture.')
  if (c.work === 'conge') rest.push('Jour de congé. Moteur coupé, interdiction de le rallumer.')
  if (c.work === 'tt') rest.push('Télétravail : essais libres en pantoufles.')
  if (dow === 1 && c.work !== 'conge') rest.push('Lundi. Tour de formation, on chauffe les pneus et le café.')
  if (dow === 5 && c.work !== 'conge') rest.push('Vendredi. Dernier relais avant le week-end.')
  if (+c.day.slice(8) <= 3) rest.push('Le bilan du mois dernier est prêt, dans Rétro.')
  if (max !== undefined && max <= 3) rest.push(`${Math.round(max)}° au mieux. Couvertures chauffantes sur les pneus, et sur toi.`)
  if (max !== undefined && max >= 30) rest.push(`${Math.round(max)}° aujourd'hui. Gestion des températures : bois de l’eau.`)
  if (c.tomorrow >= 4) rest.push(`Économise les pneus : ${c.tomorrow} trucs demain.`)
  rest.push('On est bien. On garde ce rythme.')
  return [...top, ...rest]
}

/** La phrase du jour : la même toute la journée (selon le contexte), une autre à chaque appui */
export function radioLine(c: RadioContext, taps = 0): string {
  const all = radioLines(c)
  // Match, course, anniversaire, pluie : toujours dit en premier. Sinon ça change d'un jour à l'autre.
  const lead = c.birthdays.length || c.special || c.weather?.rain ? 0 : seed(c.day) % Math.max(1, all.length - 1)
  return all[(lead + taps) % all.length]
}
