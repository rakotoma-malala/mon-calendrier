// L'app perso (chargée seulement quand on n'est pas sur un lien partagé).
import './mirage.css'
import App from './App'
import { ErrorBoundary } from './ErrorBoundary'
import { StoreProvider } from './store'
import { NavProvider } from './nav'
import { ItemEditorProvider } from './ItemEditor'
import { ShareProvider } from './ShareProvider'
import { BudgetUpkeep } from './budget/budget'
import { PredictionUpkeep } from './predictions'
import { TrophyUpkeep } from './trophies'
import { SequelUpkeep } from './useSeries'
import { LiveryUpkeep } from './useLivery'
import { DecorProvider } from './decor/Decor'

export default function Paddock() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <BudgetUpkeep />
        <PredictionUpkeep />
        <TrophyUpkeep />
        <SequelUpkeep />
        <LiveryUpkeep />
        <ShareProvider>
          <NavProvider>
            <DecorProvider>
              <ItemEditorProvider>
                <App />
              </ItemEditorProvider>
            </DecorProvider>
          </NavProvider>
        </ShareProvider>
      </StoreProvider>
    </ErrorBoundary>
  )
}
