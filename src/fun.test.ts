import { describe, expect, it } from 'vitest'
import { aim, dive, goalsVerdict, makeWish, PITY, SCENES, shoot, SHOTS, withGoals, withWish, nameHash, room140, vipFirst, vipName, ACTIVITIES, activityMotif, konamiStep, KONAMI_LENGTH, requestHeadline, swipe, tease, type Move, raceNote, badge, dateEgg, newAnswers, wordEgg, timeEgg, liveMatch, habit, rollMask, UNICORN, comeback, fanEgg, fmtReaction, marathon, secretCount, SECRET_IDS, SECRET_TOTAL, SECRETS, startVerdict, withReaction } from './fun'

describe('page partagée fun', () => {
  it('code tactile : la bonne séquence gagne, une erreur repart de zéro', () => {
    const run = (ms: Move[]) => ms.reduce(konamiStep, 0)
    const ok: Move[] = ['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right', 'tap', 'tap']
    expect(run(ok)).toBe(KONAMI_LENGTH)
    expect(run(['up', 'up', 'up', 'down', 'down', 'left', 'right', 'left', 'right', 'tap', 'tap'])).toBe(KONAMI_LENGTH)
    expect(run(['up', 'tap'])).toBe(0)
  })
  it('glissements', () => {
    expect(swipe(5, -3)).toBe('tap')
    expect(swipe(0, -80)).toBe('up')
    expect(swipe(90, 10)).toBe('right')
  })
  it('taquineries : seulement sur ce que la personne saisit', () => {
    expect(tease({ name: 'Sam du PSG' })).toMatch(/Paris/)
    expect(tease({ name: 'Sam', start: new Date('2026-12-16T03:00') })).toMatch(/sérieux/)
    expect(tease({ name: 'Sam', start: new Date('2026-12-21T09:30') })).toMatch(/lundi/)
    expect(tease({ name: 'Sam', start: new Date('2026-12-16T19:00') })).toBeNull()
  })
  it('titre côté propriétaire', () => {
    expect(requestHeadline('Sam', activityMotif(ACTIVITIES[0]))).toBe('🍻 Sam veut boire un verre')
    expect(requestHeadline('Sam', 'appel')).toBe('Sam · appel')
  })
})

describe('chaleur', () => {
  it('jour de course : seulement PSG / moto / esport', () => {
    const ev = [{ section: 'foot', title: 'Lens – Lille', start: '2026-12-16T20:00:00Z' }, { section: 'foot', title: 'PSG – OM', start: '2026-12-17T20:00:00Z' }]
    expect(raceNote(ev, '2026-12-16', 'Mololo')).toBeNull()
    expect(raceNote(ev, '2026-12-17', 'Mololo')).toMatch(/PSG/)
  })
  it('badges', () => {
    expect([0, 1, 3, 10].map(badge)).toEqual([null, '🔰 Rookie', '⭐ Habitué', '🏆 Champion du monde'])
  })
  it('dates spéciales', () => {
    expect(dateEgg('2027-04-26', 'Sam', 'Mololo')).toMatch(/anniversaire/)
    expect(dateEgg('2026-12-16', 'mololo', 'Mololo')).toMatch(/qui/)
    expect(dateEgg('2026-12-16', 'Sam', 'Mololo')).toBeNull()
  })
  it('réponses vues une seule fois', () => {
    const mine = [{ id: 'a', status: 'accepted' }, { id: 'b', status: 'pending' }]
    expect(newAnswers(mine, {})).toHaveLength(1)
    expect(newAnswers(mine, { a: 'accepted' })).toHaveLength(0)
  })
})

describe('easter eggs saison 2', () => {
  it('mots magiques', () => {
    expect(wordEgg("Sam, je t'aime", 'Mololo')?.rain).toBe('💖')
    expect(wordEgg('vroum vroum', 'Mololo')?.gp).toBe(true)
    expect(wordEgg('SIUUUU', 'Mololo')?.rain).toBe('⚽')
    expect(wordEgg('Sam', 'Mololo')).toBeNull()
  })
  it('moments', () => {
    expect(timeEgg(new Date('2026-12-16T00:00:30'))?.msg).toMatch(/Minuit/)
    expect(timeEgg(new Date('2026-11-13T12:00'))?.msg).toMatch(/hantée/)
    expect(timeEgg(new Date('2026-12-16T12:00'))).toBeNull()
  })
  it('match en direct', () => {
    const ev = [{ section: 'foot', title: 'PSG – OM', start: '2026-12-16T20:00:00' }]
    expect(liveMatch(ev, new Date('2026-12-16T21:00:00'), 'Mololo')).toMatch(/DIRECT/)
    expect(liveMatch(ev, new Date('2026-12-16T23:00:00'), 'Mololo')).toBeNull()
  })
  it('habitude et licorne', () => {
    expect(habit('2026-12-10T19:00:00', new Date('2026-12-18T19:00:00'))).toMatch(/19h/)
    expect(habit('2026-12-10T19:00:00', new Date('2026-12-18T20:00:00'))).toBeNull()
    expect(rollMask(0, () => 0.01)).toBe(UNICORN)
    expect(rollMask(0, () => 0.5)).toBe('😎')
  })
})

describe('note des matchs du jour', () => {
  it('plusieurs matchs le même jour : tous, dans l’ordre', () => {
    const ev = [
      { section: 'foot', title: 'Saint-Pierre Milizac – Paris Saint-Germain', start: new Date('2026-12-19T21:00').toISOString() },
      { section: 'esport', title: 'Gentle Mates – Team Liquid', tag: 'Valorant', start: new Date('2026-12-19T17:00').toISOString() },
    ] as never
    expect(raceNote(ev, '2026-12-19', 'Mololo')).toBe("🎮 Valorant à 17:00, puis ⚽ PSG à 21:00 : grosse journée d’écran pour Mololo, prévois l’ambiance")
  })
})

describe('easter eggs saison 3', () => {
  it('« OM » en majuscules ou « Marseille », jamais « Omar » en cours de frappe', () => {
    expect(wordEgg('Allez OM', 'Mololo')?.id).toBe('om')
    expect(wordEgg('je viens de marseille', 'Mololo')?.id).toBe('om')
    expect(wordEgg('Om', 'Mololo')).toBeNull()
    expect(wordEgg('Omar', 'Mololo')).toBeNull()
  })
  it('box box, GTA', () => {
    expect(wordEgg('Box, box', 'Mololo')?.id).toBe('boxbox')
    expect(wordEgg('box', 'Mololo')).toBeNull()
    expect(wordEgg('on joue à gta ?', 'Mololo')?.msg).toMatch(/Mololo se planque/)
  })
  it('départ : faux départ, verdicts, temps à la française', () => {
    expect(startVerdict(null)).toMatch(/Pénalité/)
    expect(startVerdict(180)).toMatch(/Leclerc/)
    expect(startVerdict(1200)).toMatch(/virage 3/)
    expect(fmtReaction(243.4)).toBe('0,243 s')
  })
  it('record dans le petit mot : une seule ligne, le texte de la personne gardé, limite respectée', () => {
    const a = withReaction('On se voit ?', 243)
    expect(a).toBe('On se voit ?\n🚦 Mon départ : 0,243 s')
    expect(withReaction(a, 201)).toBe('On se voit ?\n🚦 Mon départ : 0,201 s')
    expect(withReaction('', 201)).toBe('🚦 Mon départ : 0,201 s')
    expect(withReaction('x'.repeat(500), 201)).toHaveLength(500)
  })
  it('marathon au-delà de 8 h ; revenant après 30 jours', () => {
    expect(marathon('10:00', '18:00')).toBeNull()
    expect(marathon('10:00', '18:30')).toMatch(/CDI/)
    expect(marathon('', '')).toBeNull()
    expect(comeback(29)).toBeNull()
    expect(comeback(41)).toMatch(/41 jours/)
  })
  it('les indices ne donnent pas la réponse', () => {
    for (const id of SECRET_IDS) expect([id, wordEgg(SECRETS[id].hint, 'Mololo'), fanEgg(SECRETS[id].hint)]).toEqual([id, null, null])
  })
  it('« venez » n’est pas une histoire de nez ; GTA6 compte comme GTA', () => {
    expect(fanEgg('venez à 20h')).toBeNull()
    expect(fanEgg('un nez')).toMatch(/Ça sent/)
    expect(wordEgg('GTA6 ce soir', 'Mololo')?.id).toBe('gta')
  })
  it('carnet : les rares ne comptent pas, chaque secret à trouver a un indice', () => {
    expect(secretCount(['feux', 'licorne'])).toBe(1)
    expect(SECRET_IDS.filter((id) => !SECRETS[id].rare && !SECRETS[id].hint)).toEqual([])
    expect(SECRET_TOTAL).toBe(32)
  })
  it('PLK : son nom éteint les lumières, un titre a son propre effet, le dernier tapé l’emporte', () => {
    expect(wordEgg('on écoute PLK ?', 'Mololo')?.show?.title).toBe('PLK')
    expect(wordEgg('Petrouchka', 'Mololo')?.dance).toBe(true)
    expect(wordEgg('petrouchka de plk', 'Mololo')?.id).toBe('plk')
    expect(wordEgg('plk petrouchka', 'Mololo')?.id).toBe('petrouchka')
    expect(wordEgg('Pilote', 'Mololo')?.gp).toBe(true)
    expect(wordEgg('Grand garçon', 'Mololo')?.id).toBe('disque')
    expect(wordEgg('je copilote, c’est mental', 'Mololo')).toBeNull()
  })
  it('chambre 140 : 1 h 40 pile, pas une minute de plus', () => {
    expect(room140('12:00', '13:40')).toMatch(/140/)
    expect(room140('12:00', '13:41')).toBeNull()
    expect(room140('', '')).toBeNull()
  })
  it('VIP : le prénom suffit, quelles que soient les majuscules et les accents ; jamais un morceau de prénom', () => {
    const list = [nameHash('zélie')]
    expect(vipName(' zelie ', list)).toBe('zelie')
    expect(vipName('C’est ZÉLIE B.', list)).toBe('ZÉLIE')
    expect(vipName('Zélien', list)).toBeNull()
    expect(vipName('', list)).toBeNull()
    expect(vipFirst([{ name: 'Sam' }, { name: 'Léa' }, { name: 'Zélie' }], list).map((r) => r.name)).toEqual(['Zélie', 'Sam', 'Léa'])
  })
})

describe('scènes plein écran', () => {
  it('les mots, au pluriel et avec accent ; jamais un mot qui leur ressemble', () => {
    const id = (t: string) => wordEgg(t, 'Mololo')?.id
    expect(['on monte un Lego ?', 'des légos', 'Genshin ce soir', 'un pénalty', 'penalties', 'ton parfum'].map(id)).toEqual(['lego', 'lego', 'voeu', 'penalty', 'penalty', 'brume'])
    expect(['Legolas', 'allegro', 'une pénalité', 'un nez'].map(id)).toEqual([undefined, undefined, undefined, undefined])
  })
  it('plusieurs mots magiques : le dernier tapé l’emporte, dans les deux sens', () => {
    expect(wordEgg('vroum, puis un lego', 'Mololo')?.id).toBe('lego')
    expect(wordEgg('un lego, puis vroum', 'Mololo')?.id).toBe('vroum')
  })
  it('les lignes ajoutées au petit mot ne déclenchent rien et se remplacent chacune la leur', () => {
    const lots = [0.01, 0.1, 0.9].flatMap((r) => Array.from({ length: 40 }, () => makeWish(0, 'Mololo', () => r)))
    for (const w of lots) expect([w.lot, wordEgg(withWish(withGoals('', 5), w), 'Mololo'), fanEgg(w.lot)]).toEqual([w.lot, null, null])
    const a = withGoals(withReaction('Salut', 196), 3)
    expect(a).toBe('Salut\n🚦 Mon départ : 0,196 s\n🥅 Mes tirs au but : 3 sur 5')
    expect(withGoals(a, 5)).toBe('Salut\n🚦 Mon départ : 0,196 s\n🥅 Mes tirs au but : 5 sur 5')
    expect(withGoals('x'.repeat(500), 2)).toHaveLength(500)
    expect(SCENES.every((id) => SECRETS[id].word)).toBe(true)
  })
  it('tir : le ballon suit le doigt, la vitesse le lève ; un geste vers le bas ne tire pas', () => {
    expect(aim(0, 200, 200, 2)).toMatchObject({ x: 0 })
    expect(aim(-60, 200, 200, 2)!.x).toBeCloseTo(-0.6)
    expect(aim(0, 200, 100, 2)!.y).toBeGreaterThan(aim(0, 200, 300, 2)!.y)
    expect(aim(0, 300, 40, 2)!.y).toBeGreaterThan(1)
    expect(aim(80, -50, 200, 2)).toBeNull()
  })
  it('gardien : arrête de son côté, jamais la lucarne ; dehors et poteau ne sont pas des buts', () => {
    expect(shoot({ x: -0.5, y: 0.4 }, -1)).toBe('saved')
    expect(shoot({ x: -0.5, y: 0.4 }, 1)).toBe('goal')
    expect(shoot({ x: 0.9, y: 0.9 }, 1)).toBe('goal')
    expect(shoot({ x: 0, y: 0.4 }, 0)).toBe('saved')
    expect(shoot({ x: 0, y: 0.4 }, 1)).toBe('goal')
    expect(shoot({ x: 1, y: 0.4 }, 0)).toBe('post')
    expect(shoot({ x: 0, y: 1.4 }, 1)).toBe('out')
    expect([dive({ x: 0.7, y: 0 }, () => 0.1), dive({ x: 0.7, y: 0 }, () => 0.5), dive(undefined, () => 0.99)]).toEqual([1, 0, 1])
    expect(Array.from({ length: SHOTS + 1 }, (_, n) => !!goalsVerdict(n)).every(Boolean)).toBe(true)
  })
  it('vœu : trois raretés, et un 5 étoiles garanti au 40e', () => {
    expect([0.01, 0.1, 0.9].map((r) => makeWish(0, 'Mololo', () => r).stars)).toEqual([5, 4, 3])
    expect(makeWish(PITY - 2, 'Mololo', () => 0.9).stars).toBe(3)
    expect(makeWish(PITY - 1, 'Mololo', () => 0.9).stars).toBe(5)
  })
})
