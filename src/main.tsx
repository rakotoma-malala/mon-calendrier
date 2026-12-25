import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { ErrorBoundary } from './ErrorBoundary'
import { reloadWhenIdle } from './pwaUpdate'
import { registerSW } from 'virtual:pwa-register'

// Mise à jour : cherchée à l'ouverture, au retour sur l'app et toutes les 30 min ; appliquée toute seule.
const update = registerSW({
  immediate: true,
  onNeedRefresh: reloadWhenIdle(() => void update(true)),
  onRegisteredSW(_url, reg) {
    if (!reg) return
    const check = () => reg.update().catch(() => {})
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
    setInterval(check, 30 * 60 * 1000)
  },
})

const root = createRoot(document.getElementById('root')!)
const show = (el: ReactNode) => root.render(<StrictMode>{el}</StrictMode>)
const failed = () => show(
  <div className="card" style={{ margin: 16 }}>
    <strong>Paddock n’a pas pu se charger.</strong>
    <p className="muted">Vérifie ta connexion. Tes données sont intactes.</p>
    <button onClick={() => location.reload()}>Réessayer</button>
  </div>,
)

// Liens partagés : pages publiques, sans les données (ni le code) de Paddock
const PAGES = {
  dispo: () => import('./pages/Dispo'), // #/dispo/<id du partage> : occupé / libre et rendez-vous
  defi: () => import('./pages/Defi'), // #/defi/<id du partage> : pronos contre Mololo
  sondage: () => import('./pages/Sondage'), // #/sondage/<id du sondage> : on se voit quand ?
  agenda: () => import('./pages/Agenda'), // #/agenda/<événement> : ouvert dans Safari depuis Paddock, pour le Calendrier de l'iPhone
}
function route() {
  const [, page, id] = location.hash.match(/^#\/(dispo|defi|sondage|agenda)\/([\w-]+)/) ?? []
  if (page) PAGES[page as keyof typeof PAGES]().then(({ default: Page }) => show(<ErrorBoundary key={page + id}><Page id={id} /></ErrorBoundary>), failed)
  else import('./Paddock').then(({ default: Paddock }) => show(<Paddock />), failed)
}
route()
// D'une page publique à l'autre (agenda → défi), sans recharger
addEventListener('hashchange', () => { if (/^#\/(dispo|defi|sondage|agenda)\//.test(location.hash)) { scrollTo(0, 0); route() } })
