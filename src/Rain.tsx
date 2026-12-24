import { useState } from 'react'

/** Pluie d'emojis plein écran (à remonter avec une autre `key` pour la relancer) */
export function Rain({ emoji }: { emoji: string }) {
  const [drops] = useState(() => Array.from({ length: 28 }, (_, i) => ({ i, x: Math.random() * 100, d: Math.random() * 0.8, s: 0.8 + Math.random() * 0.8 })))
  return <div className="rain" aria-hidden>{drops.map((p) => <span key={p.i} style={{ left: `${p.x}%`, animationDelay: `${p.d}s`, fontSize: `${p.s * 24}px` }}>{emoji}</span>)}</div>
}
