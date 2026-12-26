// L'anniversaire : un gâteau, des bougies. Un doigt passé sur une flamme l'éteint ; l'une d'elles se rallume, évidemment.
import { useEffect, useState, type PointerEvent } from 'react'
import { Rain } from '../../Rain'
import { useTakeover } from './takeover'

const CANDLES = [58, 94, 130, 166, 202], CHEAT = 2 // celle du milieu triche, une fois

export function Cake({ nick, onClose }: { nick: string; onClose: () => void }) {
  const box = useTakeover()
  const [lit, setLit] = useState(() => CANDLES.map(() => true))
  const [cheated, setCheated] = useState(false)
  const dark = lit.every((x) => !x), done = dark && cheated
  useEffect(() => {
    if (!dark || cheated) return
    const t = setTimeout(() => { setCheated(true); setLit(CANDLES.map((_, i) => i === CHEAT)) }, 900)
    return () => clearTimeout(t)
  }, [dark, cheated])
  const blow = (e: PointerEvent) => {
    const i = Number(document.elementsFromPoint(e.clientX, e.clientY).find((el) => el.matches('.flame-zone'))?.getAttribute('data-i') ?? -1)
    if (i >= 0 && lit[i]) setLit(lit.map((x, k) => (k === i ? false : x)))
  }
  return (
    <dialog ref={box} tabIndex={-1} className={`game plays cake${done ? ' done' : ''}`} aria-label="Le gâteau" onClose={onClose} onPointerDown={blow} onPointerMove={blow}>
      <p className="game-top">Joyeux anniversaire {nick}</p>
      <svg viewBox="0 0 260 250" aria-hidden="true">
        <ellipse className="plate" cx="130" cy="228" rx="124" ry="14" />
        <path className="base" d="M22 136v84c0 14 216 14 216 0v-84z" /><path className="cream" d="M22 136c0-22 216-22 216 0v18c-9 16-22 16-27 0-9 22-23 22-27 0-9 14-21 14-27 0-9 24-23 24-27 0-9 14-21 14-27 0-9 22-22 22-27 0-9 14-24 12-27 0-9 14-22 14-27 0z" />
        <ellipse className="top" cx="130" cy="137" rx="108" ry="17" />
        {CANDLES.map((x, i) => (
          <g key={x} className={lit[i] ? '' : 'out'}>
            <path className={`candle c${i % 3}`} d={`M${x - 5} 92h10v48h-10z`} /><path className="wick" d={`M${x} 92v-7`} />
            <path className="flame" style={{ transformOrigin: `${x}px 86px` }} d={`M${x} 52c9 14 12 20 12 25a12 12 0 0 1-24 0c0-5 3-11 12-25z`} />
            <path className="smoke" d={`M${x} 82c-8-10 8-18 0-30s6-18 0-30`} pathLength="1" />
            <rect className="flame-zone" data-i={i} x={x - 18} y="36" width="36" height="66" />
          </g>
        ))}
      </svg>
      <div className="game-msg"><p role="status">{done ? 'Vœu enregistré. Le cadeau, lui, reste obligatoire.' : cheated && !dark ? 'Elle triche.' : dark ? 'Bravo. Attends…' : 'Souffle avec le doigt.'}</p></div>
      <div className="game-acts"><button type="button" className="link" onClick={onClose}>{done ? 'Prendre une part' : 'Garder les bougies'}</button></div>
      {done && <Rain emoji="🎉" />}
    </dialog>
  )
}
