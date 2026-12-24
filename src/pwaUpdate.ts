// Mise à jour de l'app : dès qu'une version est prête, on recharge, sauf si une saisie est en cours
// (feuille ouverte, champ actif, frappe récente) : dans ce cas on attend la fin.
const TYPING = 60_000

export const canReload = (s: { sheet: boolean; field: boolean; sinceInput: number }) => !s.sheet && !s.field && s.sinceInput > TYPING

export function reloadWhenIdle(apply: () => void) {
  let lastInput = -Infinity
  let ready = false
  document.addEventListener('input', () => { lastInput = Date.now() }, true)
  const tryNow = () => {
    if (!ready) return
    const a = document.activeElement
    if (!canReload({ sheet: !!document.querySelector('.sheet'), field: !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName), sinceInput: Date.now() - lastInput })) return
    ready = false
    apply()
  }
  setInterval(tryNow, 10_000)
  document.addEventListener('visibilitychange', tryNow)
  return () => { ready = true; tryNow() }
}
