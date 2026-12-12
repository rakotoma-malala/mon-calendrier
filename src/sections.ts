import type { Section, SectionId } from './types'

// Pour ajouter une section plus tard (ex. « Mes hobbies ») : l'ajouter ici et dans SectionId.
export const SECTIONS: Section[] = [
  { id: 'foot', label: 'Foot', emoji: '⚽', color: '#3e63dd' },
  { id: 'esport', label: 'Esport', emoji: '🎮', color: '#8e4ec6' },
  { id: 'moto', label: 'Sport auto/moto', emoji: '🏎️', color: '#e5484d' },
  { id: 'medias', label: 'Séries / Films / Livres', emoji: '📺', color: '#f76b15' },
  { id: 'jeux', label: 'Jeux vidéo', emoji: '🕹️', color: '#12a594' },
  { id: 'parfum', label: 'Parfums', emoji: '🌸', color: '#d6409f' },
  { id: 'lego', label: 'Lego', emoji: '🧱', color: '#ffc53d' },
  { id: 'budget', label: 'Budget', emoji: '💶', color: '#0090ff' },
  { id: 'sorties', label: 'Perso', emoji: '🙋', color: '#30a46c' },
  { id: 'travail', label: 'Travail', emoji: '💼', color: '#8d8d86' },
]

export const sectionById = (id: SectionId) => SECTIONS.find((s) => s.id === id)!
