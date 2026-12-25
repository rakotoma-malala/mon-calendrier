// Le plan de la ville et la pose de chaque objet. Quartier : [x, y, début, fin] dans le maillage `ville` ; son nom est aussi celui de son objet en chrome.
import type { ObjectId } from './meshes'

export const LOTS: Record<string, [number, number, number, number]> = {
  perso: [0, 0, 0, 14106], travail: [0, -5, 14106, 28494], budget: [5, 0, 28494, 45432], pense: [5, -5, 45432, 58680], courses: [5, -10, 58680, 73374],
  lieux: [10, -5, 73374, 89310], foot: [10, -10, 89310, 102075], moto: [10, -15, 102075, 114108], esport: [15, -10, 114108, 132471], medias: [15, -15, 132471, 146973],
  parfum: [15, -20, 146973, 157323], jeux: [20, -15, 157323, 169839], style: [20, -20, 169839, 188391], lego: [20, -25, 188391, 215118], chantier: [25, -20, 215118, 222795],
}

/** Taille `s`, angle `a`, inclinaison `p`, hauteur `y`, rayon de l'ombre `r` ; `v` : taille en vignette */
export const SHOWS: Partial<Record<ObjectId, { s?: number; a?: number; p?: number; y?: number; r?: number; v?: number }>> = {
  esport: { s: .92, a: -.35, p: .12, y: .06, r: .8 }, foot: { v: .8, s: .74, a: .4, y: 0, r: .56 }, moto: { v: 1.14, s: 1.04, a: -.78, r: .9 }, goutte: { s: .6, y: .32, r: .5 },
  budget: { s: .8, a: -.3, r: .6 }, perso: { s: .74, a: -.2, r: .55 }, travail: { s: .85, a: .4, r: .6 }, courses: { s: .85, a: -.4, r: .6 }, pense: { s: .85, a: -.35, r: .6 },
  lieux: { s: .85, a: -.4, r: .6 }, medias: { s: .85, a: .35, r: .6 }, jeux: { s: .85, a: -.4, r: .6 }, style: { s: 1, a: -.5, r: .8 }, lego: { s: .8, a: .5, r: .6 },
  fl_rect: { s: .84, a: .32, r: .5 }, fl_dome: { s: .84, r: .5 }, fl_oval: { s: .82, a: .25, r: .5 }, fl_lv: { s: .86, r: .45 }, fl_mfk: { s: .84, a: .5, r: .5 }, fl_tube: { s: .86, r: .3 },
}
