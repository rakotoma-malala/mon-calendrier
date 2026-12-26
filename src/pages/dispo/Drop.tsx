// « Sneakers » : la file d'attente virtuelle d'une paire que personne n'aura.
import { useEffect, useId, useState } from 'react'
import { pick } from '../../fun'
import { QUEUE, queueAt, queueLine, SOLD_OUT } from '../../games'
import { calm, useTakeover } from './takeover'

const LONG = 11000 // ms
const fmt = new Intl.NumberFormat('fr-FR')

function Shoe() {
  const id = useId()
  const upper = 'M8 52V27C8 17 9 11 14 8C19 5 23 9 27 13C32 18 39 17 44 11C47 7 51 7 54 10L77 28C85 33 94 33 103 36C111 39 115 45 115 52Z'
  return (
    <svg className="shoe" viewBox="0 0 122 76" aria-hidden="true">
      <clipPath id={id}><path d={upper} /></clipPath>
      <ellipse className="ground" cx="61" cy="71" rx="58" ry="4" />
      <path className="a" d={upper} />
      <g className="b" clipPath={`url(#${id})`}><path d="M84 56C85 44 92 34 104 34L118 40V56Z" /><path d="M4 56V4L24 12C19 26 21 42 30 56Z" /><path d="M36 56C41 43 50 35 62 33L75 40C66 42 60 48 58 56Z" /></g>
      <path className="lace" d="M54 17l-7 7M61 22.5l-7 7M68 28l-7 7M75 32.5l-6 7" />
      <path className="sole" d="M5 50H116.5V56C116.5 63 112 66 105 66H15C8 66 5 63 5 57Z" />
      <path className="tread" d="M5.5 60H116" />
    </svg>
  )
}

export function Drop({ nick, onClose }: { nick: string; onClose: () => void }) {
  const box = useTakeover()
  const [place, setPlace] = useState(QUEUE)
  const [gone, setGone] = useState<string>()
  const [run, setRun] = useState(0)
  useEffect(() => {
    let raf = 0, t0 = 0, last = 0
    const frame = (now: number) => {
      t0 ||= now
      const t = (now - t0) / LONG
      if (now - last > (calm() ? 900 : 60)) { last = now; setPlace(queueAt(t)) }
      if (t < 1) raf = requestAnimationFrame(frame)
      else { setPlace(1); setGone(pick(SOLD_OUT)) }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [run])
  const again = () => { setGone(undefined); setPlace(QUEUE); setRun((n) => n + 1) }
  return (
    <dialog ref={box} tabIndex={-1} className="game drop" aria-label="File d’attente" onClose={onClose}>
      <div className="drop-name"><b>{nick} 1 « Flemme »</b><small>Édition limitée à une paire</small></div>
      <div className={`drop-shoe${gone ? ' gone' : ''}`}><Shoe />{gone && <em>Sold out</em>}</div>
      <div className="game-msg">
        <p>{gone ? 'Tu étais' : 'Tu es'}</p>
        <b>{fmt.format(place)}<sup>{place === 1 ? 'er' : 'e'}</sup></b>
        <div className="drop-bar" aria-hidden="true"><i style={{ transform: `scaleX(${1 - Math.log(place) / Math.log(QUEUE)})` }} /></div>
        <p role="status">{gone ?? queueLine(place)}</p>
      </div>
      <div className="game-acts">
        {gone && <button type="button" className="primary" onClick={again}>Refaire la queue</button>}
        <button type="button" className="link" onClick={onClose}>{gone ? 'Rentrer en chaussettes' : 'Quitter la file'}</button>
      </div>
    </dialog>
  )
}
