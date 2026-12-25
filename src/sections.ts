import type { Layout, Section, SectionId } from './types'

// Pour ajouter une section plus tard (ex. « Mes hobbies ») : l'ajouter ici et dans SectionId.
export const SECTIONS: Section[] = [
  { id: 'foot', label: 'Foot', emoji: '⚽', color: '#3e63dd' },
  { id: 'esport', label: 'Esport', emoji: '🎮', color: '#8e4ec6' },
  { id: 'moto', label: 'Sport auto/moto', emoji: '🏎️', color: '#e5484d' },
  { id: 'medias', label: 'Séries / Films / Livres', emoji: '📺', color: '#f76b15' },
  { id: 'jeux', label: 'Jeux vidéo', emoji: '🕹️', color: '#12a594' },
  { id: 'parfum', label: 'Parfums', emoji: '🌸', color: '#d6409f' },
  { id: 'style', label: 'Sneakers et tenues', emoji: '👟', color: '#6a5cf0' },
  { id: 'lego', label: 'Lego', emoji: '🧱', color: '#ffc53d' },
  { id: 'budget', label: 'Budget', emoji: '💶', color: '#0090ff' },
  { id: 'sorties', label: 'Perso', emoji: '🙋', color: '#30a46c' },
  { id: 'travail', label: 'Travail', emoji: '💼', color: '#8d8d86' },
  { id: 'courses', label: 'Courses', emoji: '🛒', color: '#7cb518' },
  { id: 'pense', label: 'Pense-bête', emoji: '🗒️', color: '#46a2b8' },
  { id: 'lieux', label: 'Restos et lieux', emoji: '🍽️', color: '#ad7f58' },
]

/** Celles que tu n'as pas masquées (accueil, calendrier, onglet Sections) */
export const shownSections = (layout?: Layout) => SECTIONS.filter((s) => !layout?.sections.includes(s.id))

/** Titre d'une ligne avec un emoji devant : le sien, sinon celui de sa section */
export const titled = (i: { title: string; section: SectionId }) => (/^\p{Extended_Pictographic}/u.test(i.title) ? i.title : `${sectionById(i.section).emoji} ${i.title}`)

export const sectionById = (id: SectionId) => SECTIONS.find((s) => s.id === id)!
