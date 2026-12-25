// Icônes de l'interface (navigation, actions) : un seul trait, une seule épaisseur.
// Les emojis restent réservés au contenu (sections, activités).
const PATHS = {
  home: 'M4 11.2 12 4l8 7.2V19a1.5 1.5 0 0 1-1.5 1.5h-4V15h-5v5.5h-4A1.5 1.5 0 0 1 4 19z',
  calendar: 'M5.5 5.5h13A1.5 1.5 0 0 1 20 7v11.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5V7a1.5 1.5 0 0 1 1.5-1.5zM4 10h16M8.5 3.5v4M15.5 3.5v4',
  garage: 'M3.500 20V9.600L12 4.500l8.500 5.100V20M7 20v-8h10v8M7 14.700h10M7 17.400h10',
  mirror: 'M5 9.500h14a2 2 0 0 1 2 2.300l-.6 4.200a3 3 0 0 1-3 2.500H6.600a3 3 0 0 1-3-2.500L3 11.800a2 2 0 0 1 2-2.300zM12 9.500V5.500M8.500 5.500h7M7.500 15l2.800-2.800M11 15.500l3-3',
  brush: 'M19.500 4.500c-4 1.500-8 5-10 8.500l2 2c3.500-2 7-6 8.500-10zM8.800 13.800c-2.300-.2-3.800 1.200-4 3.200-.1 1.200-.8 2-1.800 2.500 3.300 1 7.300.2 7.800-3.700',
  camera: 'M5 7.500h2.800l1.500-2.300h5.400l1.500 2.300H19A1.500 1.500 0 0 1 20.500 9v8.500A1.500 1.500 0 0 1 19 19H5a1.500 1.500 0 0 1-1.500-1.500V9A1.500 1.500 0 0 1 5 7.500zM12 9.700a3.400 3.400 0 1 1 0 6.800 3.400 3.400 0 0 1 0-6.800z',
  share: 'M12 14.500V4M8 7.500 12 3.500l4 4M7 11H5.500v9h13v-9H17',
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
