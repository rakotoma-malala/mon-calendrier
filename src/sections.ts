import type { ItemKind } from './agenda'
import type { Layout, Section, SectionId } from './types'

// Pour ajouter une section plus tard (ex. « Mes hobbies ») : l'ajouter ici et dans SectionId.
export const SECTIONS: Section[] = [
  { id: 'foot', group: 'sport', label: 'Foot', emoji: '⚽', color: '#3e63dd' },
  { id: 'esport', group: 'sport', label: 'Esport', emoji: '🎮', color: '#8e4ec6' },
  { id: 'moto', group: 'sport', label: 'Sport auto/moto', emoji: '🏎️', color: '#e5484d' },
  { id: 'medias', group: 'loisirs', label: 'Séries / Films / Livres', emoji: '📺', color: '#f76b15' },
  { id: 'jeux', group: 'loisirs', label: 'Jeux vidéo', emoji: '🕹️', color: '#12a594' },
  { id: 'parfum', group: 'loisirs', label: 'Parfums', emoji: '🌸', color: '#d6409f' },
  { id: 'style', group: 'loisirs', label: 'Sneakers et tenues', emoji: '👟', color: '#6a5cf0' },
  { id: 'lego', group: 'loisirs', label: 'Lego', emoji: '🧱', color: '#ffc53d' },
  { id: 'budget', group: 'quotidien', label: 'Budget', emoji: '💶', color: '#0090ff' },
  { id: 'sorties', group: 'quotidien', label: 'Perso', emoji: '🙋', color: '#30a46c' },
  { id: 'travail', group: 'quotidien', label: 'Travail', emoji: '💼', color: '#8d8d86' },
  { id: 'courses', group: 'quotidien', label: 'Courses', emoji: '🛒', color: '#7cb518' },
  { id: 'pense', group: 'quotidien', label: 'Pense-bête', emoji: '🗒️', color: '#46a2b8' },
  { id: 'lieux', group: 'quotidien', label: 'Restos et lieux', emoji: '🍽️', color: '#ad7f58' },
]

/** Celles que tu n'as pas masquées (Garage) */
export const shownSections = (layout?: Layout) => SECTIONS.filter((s) => !layout?.sections.includes(s.id))

/** Sans l'emoji écrit devant */
export const bare = (title: string) => title.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\p{Emoji_Modifier}]+\s*/u, '') || title
/** Titre à l'écran : sans l'emoji que l'app met devant (travail, réunion, papier) ; celui que tu as tapé reste */
export const shownTitle = (i: { title: string; kind: ItemKind }) => (i.kind === 'perso' || i.kind === 'tache' ? i.title : bare(i.title))

/** Titre d'une ligne avec un emoji devant : le sien, sinon celui de sa section */
export const titled = (i: { title: string; section: SectionId }) => (/^\p{Extended_Pictographic}/u.test(i.title) ? i.title : `${sectionById(i.section).emoji} ${i.title}`)

export const sectionById = (id: SectionId) => SECTIONS.find((s) => s.id === id)!
