// Récupère la vitrine publique d'un compte Genshin via Enka.Network (UID seulement, aucun mot de passe)
// et écrit public/data/genshin.json. Lancé chaque jour par le workflow de déploiement.
// Usage : GENSHIN_UID=730535461 node scripts/fetch-genshin.mjs [fichier-enka-local.json]
import { readFile, writeFile } from 'node:fs/promises'
import { loadPrevious } from './lib/previous.mjs'

const uid = process.env.GENSHIN_UID ?? ''
const out = new URL('../public/data/genshin.json', import.meta.url)
const STORE = 'https://raw.githubusercontent.com/EnkaNetwork/API-docs/master/store'
const UA = { 'User-Agent': 'mon-calendrier (appli perso)' }

const MAIN = {
  FIGHT_PROP_HP_PERCENT: 'PV %', FIGHT_PROP_ATTACK_PERCENT: 'ATQ %', FIGHT_PROP_DEFENSE_PERCENT: 'DÉF %',
  FIGHT_PROP_ELEMENT_MASTERY: 'Maîtrise élémentaire', FIGHT_PROP_CHARGE_EFFICIENCY: 'Recharge d’énergie',
  FIGHT_PROP_CRITICAL: 'Taux CRIT', FIGHT_PROP_CRITICAL_HURT: 'DGT CRIT', FIGHT_PROP_HEAL_ADD: 'Bonus de soins',
  FIGHT_PROP_PHYSICAL_ADD_HURT: 'Bonus DGT physiques', FIGHT_PROP_FIRE_ADD_HURT: 'Bonus DGT Pyro',
  FIGHT_PROP_ELEC_ADD_HURT: 'Bonus DGT Électro', FIGHT_PROP_WATER_ADD_HURT: 'Bonus DGT Hydro',
  FIGHT_PROP_GRASS_ADD_HURT: 'Bonus DGT Dendro', FIGHT_PROP_WIND_ADD_HURT: 'Bonus DGT Anémo',
  FIGHT_PROP_ROCK_ADD_HURT: 'Bonus DGT Géo', FIGHT_PROP_ICE_ADD_HURT: 'Bonus DGT Cryo',
}
const SLOT = { EQUIP_SHOES: 'sablier', EQUIP_RING: 'coupe', EQUIP_DRESS: 'diademe' }
const DMG = { Fire: 40, Electric: 41, Water: 42, Grass: 43, Wind: 44, Rock: 45, Ice: 46 }

async function get(url) {
  const r = await fetch(url, { headers: UA })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

async function main() {
  if (!/^\d{9,10}$/.test(uid)) throw new Error('GENSHIN_UID manquant ou invalide')
  const [chars, loc, enka] = await Promise.all([
    get(`${STORE}/characters.json`),
    get(`${STORE}/loc.json`),
    process.argv[2] ? readFile(process.argv[2], 'utf8').then(JSON.parse) : get(`https://enka.network/api/uid/${uid}`),
  ])
  const name = (hash) => loc.fr?.[hash] ?? loc.en?.[hash] ?? '?'
  const p = enka.playerInfo ?? {}

  const characters = (enka.avatarInfoList ?? []).map((a) => {
    const info = chars[`${a.avatarId}-${a.skillDepotId}`] ?? chars[a.avatarId] ?? {}
    const fp = a.fightPropMap ?? {}
    const weaponItem = a.equipList?.find((e) => e.flat?.itemType === 'ITEM_WEAPON')
    const sets = {}
    const mainStats = {}
    for (const e of a.equipList ?? []) {
      if (e.flat?.itemType !== 'ITEM_RELIQUARY') continue
      const set = name(e.flat.setNameTextMapHash)
      sets[set] = (sets[set] ?? 0) + 1
      const slot = SLOT[e.flat.equipType]
      if (slot) mainStats[slot] = MAIN[e.flat.reliquaryMainstat?.mainPropId] ?? e.flat.reliquaryMainstat?.mainPropId
    }
    return {
      id: a.avatarId,
      name: info.NameTextMapHash ? name(info.NameTextMapHash) : `Perso ${a.avatarId}`,
      element: info.Element ?? '',
      level: Number(a.propMap?.['4001']?.val ?? 0),
      constellation: a.talentIdList?.length ?? 0,
      talents: (info.SkillOrder ?? []).map((id) => a.skillLevelMap?.[id] ?? 1),
      weapon: weaponItem && {
        name: name(weaponItem.flat.nameTextMapHash),
        level: weaponItem.weapon?.level ?? 1,
        refinement: (Object.values(weaponItem.weapon?.affixMap ?? { x: 0 })[0] ?? 0) + 1,
      },
      sets,
      mainStats,
      stats: {
        hp: fp[2000] ?? 0, atk: fp[2001] ?? 0, def: fp[2002] ?? 0, em: fp[28] ?? 0,
        er: fp[23] ?? 0, cr: fp[20] ?? 0, cd: fp[22] ?? 0, dmgBonus: fp[DMG[info.Element]] ?? 0,
      },
    }
  })

  return {
    updatedAt: new Date().toISOString(),
    uid,
    nickname: p.nickname,
    adventureRank: p.level,
    worldLevel: p.worldLevel,
    abyss: p.towerFloorIndex ? `${p.towerFloorIndex}-${p.towerLevelIndex}` : undefined,
    characters,
  }
}

try {
  const data = await main()
  await writeFile(out, JSON.stringify(data, null, 2))
  console.log(`✓ genshin: ${data.characters.length} persos en vitrine`)
} catch (e) {
  // On n'écrase pas les dernières bonnes données : on ajoute juste l'erreur.
  const prev = await loadPrevious('genshin.json', { characters: [] })
  await writeFile(out, JSON.stringify({ ...prev, uid, error: e.message }, null, 2))
  console.warn(`✗ genshin: ${e.message}`)
}
