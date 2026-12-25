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

/** Les rayons du Garage, dans l'ordre */
export const GROUPS: [Section['group'], string][] = [['quotidien', 'Quotidien'], ['sport', 'Sport'], ['loisirs', 'Loisirs']]

/** Celles que tu n'as pas masquées (Garage) */
export const shownSections = (layout?: Layout) => SECTIONS.filter((s) => !layout?.sections.includes(s.id))

/** Titre pour l'extérieur (calendrier de l'iPhone) : avec un emoji devant, le sien ou celui de sa section. Dans l'app, la section est un point de couleur */
export const titled = (i: { title: string; section: SectionId }) => (/^\p{Extended_Pictographic}/u.test(i.title) ? i.title : `${sectionById(i.section).emoji} ${i.title}`)

/** Sans l'emoji de devant : catégories du budget et anciennes données en gardent un, l'écran ne le montre pas */
export const plain = (s = '') => s.replace(/^\p{Extended_Pictographic}\S*\s+/u, '')

export const sectionById = (id: SectionId) => SECTIONS.find((s) => s.id === id)!
