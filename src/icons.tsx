// Icônes de l'interface (navigation, actions) : un seul trait, une seule épaisseur.
// Les emojis restent réservés au contenu (sections, activités).
const PATHS = {
  home: 'M4 11.2 12 4l8 7.2V19a1.5 1.5 0 0 1-1.5 1.5h-4V15h-5v5.5h-4A1.5 1.5 0 0 1 4 19z',
  calendar: 'M5.5 5.5h13A1.5 1.5 0 0 1 20 7v11.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5V7a1.5 1.5 0 0 1 1.5-1.5zM4 10h16M8.5 3.5v4M15.5 3.5v4',
  grid: 'M5 4h4.5a1 1 0 0 1 1 1v4.500a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM14.500 4H19a1 1 0 0 1 1 1v4.500a1 1 0 0 1-1 1h-4.500a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM5 13.500h4.500a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-4.500a1 1 0 0 1 1-1zM14.500 13.500H19a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1h-4.500a1 1 0 0 1-1-1v-4.500a1 1 0 0 1 1-1z',
  flag: 'M5.500 21V4M5.500 4.800c4.500-2.300 8 2.200 13.500 0v9.400c-5.500 2.200-9-2.300-13.500 0',
  left: 'M14.500 5.500 8 12l6.500 6.500',
  right: 'M9.500 5.500 16 12l-6.500 6.500',
  link: 'M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1',
  pencil: 'M4.500 19.500l1-4L16 5a2.100 2.100 0 0 1 3 3L8.500 18.500zM14 7l3 3',
  plus: 'M12 5v14M5 12h14',
  clock: 'M12 3.8a8.2 8.2 0 1 1 0 16.4 8.2 8.2 0 0 1 0-16.4zM12 7.5V12l3 2',
  close: 'M6.500 6.500l11 11M17.500 6.500l-11 11',
  check: 'M6 12.500l4 4 8-9',
  gear: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 5.800a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400zM9 13.800a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400z',
} as const

export type IconName = keyof typeof PATHS
export const Icon = ({ name, size = 22 }: { name: IconName; size?: number }) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
)
