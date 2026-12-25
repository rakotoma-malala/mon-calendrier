// Compétitions : ESPN les nomme en anglais ; ici, les noms de tous les jours. Inconnue : le nom d'ESPN reste.
const NAMES: [RegExp, string][] = [
  [/champions league/i, 'Ligue des champions'], [/ligue 1/i, 'Ligue 1'], [/coupe de france/i, 'Coupe de France'], [/troph[ée]e des champions/i, 'Trophée des champions'],
  [/intercontinental/i, 'Coupe intercontinentale'], [/club world cup/i, 'Coupe du monde des clubs'], [/uefa super cup/i, 'Supercoupe d’Europe'], [/friendly/i, 'Amical'],
]
export const compName = (en: string) => NAMES.find(([re]) => re.test(en))?.[1] ?? en
