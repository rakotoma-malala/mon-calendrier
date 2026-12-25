// Icônes de l'interface (navigation, actions) : un seul trait, une seule épaisseur.
// Les emojis restent réservés au contenu (sections, activités).
const PATHS = {
  calendar: 'M5.5 5.5h13A1.5 1.5 0 0 1 20 7v11.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5V7a1.5 1.5 0 0 1 1.5-1.5zM4 10h16M8.5 3.5v4M15.5 3.5v4',
  brush: 'M19.500 4.500c-4 1.500-8 5-10 8.500l2 2c3.500-2 7-6 8.500-10zM8.800 13.800c-2.300-.2-3.800 1.200-4 3.200-.1 1.200-.8 2-1.800 2.500 3.300 1 7.300.2 7.800-3.700',
  camera: 'M5 7.500h2.800l1.500-2.300h5.400l1.500 2.300H19A1.500 1.500 0 0 1 20.500 9v8.500A1.500 1.500 0 0 1 19 19H5a1.500 1.500 0 0 1-1.500-1.500V9A1.500 1.500 0 0 1 5 7.500zM12 9.700a3.400 3.400 0 1 1 0 6.800 3.400 3.400 0 0 1 0-6.800z',
  share: 'M12 14.500V4M8 7.500 12 3.500l4 4M7 11H5.500v9h13v-9H17',
  left: 'M14.500 5.500 8 12l6.500 6.500',
  right: 'M9.500 5.500 16 12l-6.500 6.500',
  link: 'M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1',
  plus: 'M12 5v14M5 12h14',
  close: 'M6.500 6.500l11 11M17.500 6.500l-11 11',
  check: 'M6 12.500l4 4 8-9',
  gear: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 5.800a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400zM9 13.800a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400z',
} as const

export type IconName = keyof typeof PATHS
export const Icon = ({ name, size = 22 }: { name: IconName; size?: number }) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
)
