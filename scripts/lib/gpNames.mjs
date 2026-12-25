// Nom d'un Grand Prix en français. Les sources l'écrivent chacune à leur façon : « Australian Grand Prix » (Jolpica),
// « Qatar Airways Australian Grand Prix » (ESPN, avec le sponsor), « GRAND PRIX OF AUSTRALIA » (MotoGP).
/** Du nom anglais (adjectif, pays ou ville) au nom français, avec sa préposition */
const NAMES = {
  'bahrain grand prix in malaysia': 'de Bahreïn (en Malaisie)',
  'abu dhabi': 'd’Abou Dhabi', americas: 'des Amériques', aragon: 'd’Aragon', argentina: 'd’Argentine', australia: 'd’Australie', australian: 'd’Australie',
  austria: 'd’Autriche', austrian: 'd’Autriche', azerbaijan: 'd’Azerbaïdjan', bahrain: 'de Bahreïn', barcelona: 'de Barcelone', 'barcelona-catalunya': 'de Barcelone', belgian: 'de Belgique',
  brazil: 'du Brésil', brazilian: 'du Brésil', british: 'de Grande-Bretagne', canadian: 'du Canada', catalonia: 'de Catalogne', catalunya: 'de Catalogne', chinese: 'de Chine',
  'czech republic': 'de Tchéquie', czechia: 'de Tchéquie', dutch: 'des Pays-Bas', 'emilia romagna': 'd’Émilie-Romagne', france: 'de France', french: 'de France',
  german: 'd’Allemagne', germany: 'd’Allemagne', 'great britain': 'de Grande-Bretagne', hungarian: 'de Hongrie', hungary: 'de Hongrie', india: 'd’Inde', indonesia: 'd’Indonésie',
  italian: 'd’Italie', italy: 'd’Italie', japan: 'du Japon', japanese: 'du Japon', kazakhstan: 'du Kazakhstan', 'las vegas': 'de Las Vegas', malaysia: 'de Malaisie', 'mexico city': 'de Mexico',
  miami: 'de Miami', monaco: 'de Monaco', netherlands: 'des Pays-Bas', portugal: 'du Portugal', portuguese: 'du Portugal', qatar: 'du Qatar', 'san marino': 'de Saint-Marin',
  'sao paulo': 'du Brésil', 'saudi arabian': 'd’Arabie saoudite', singapore: 'de Singapour', 'south african': 'd’Afrique du Sud', spain: 'd’Espagne', spanish: 'd’Espagne',
  thailand: 'de Thaïlande', thai: 'de Thaïlande', turkish: 'de Turquie', 'united states': 'des États-Unis', valencia: 'de Valence',
}
const KEYS = Object.keys(NAMES).sort((a, b) => b.length - a.length)
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

/** « GP d'Australie » ; undefined si le nom est inconnu (à la source de se débrouiller) */
export function gpTitle(name) {
  const all = plain(name), of = all.match(/grand prix of (?:the )?(.+)$/)?.[1], before = all.split(' grand prix')[0]
  // Le lieu est juste avant « Grand Prix » (le sponsor vient avant lui) ou juste après « Grand Prix of »
  const key = KEYS.find((k) => (of ? of === k || of.startsWith(`${k} `) : all === k || all.endsWith(` ${k}`) || before === k || before.endsWith(` ${k}`)))
  return key && `GP ${NAMES[key]}`
}
