// Un dessin de `src/art/` en SVG, décoratif (le nom est toujours écrit à côté ou dans le bouton).
import { useId } from 'react'
import type { Drawing } from './drawing'

export function Art({ of: { w, h, shapes }, className, style }: { of: Drawing; className?: string; style?: Record<`--${string}`, number> }) {
  const id = useId()
  return (
    <svg className={`art${className ? ` ${className}` : ''}`} viewBox={`0 0 ${w} ${h}`} style={style as React.CSSProperties} aria-hidden="true" focusable="false">
      {shapes.map((s, i) => {
        const clip = s.clip && `${id}${i}`
        return (
          <g key={i} opacity={s.o} clipPath={clip && `url(#${clip})`}>
            {clip && <clipPath id={clip}><path d={s.clip} /></clipPath>}
            {s.t !== undefined ? <text x={s.x} y={s.y} fontSize={s.px} fill={s.fill} textAnchor="middle">{s.t}</text>
              : s.stroke ? <path d={s.d} fill="none" stroke={s.fill} strokeWidth={s.stroke} strokeLinecap="round" strokeLinejoin="round" /> : <path d={s.d} fill={s.fill} />}
          </g>
        )
      })}
    </svg>
  )
}
