// L'app perso (chargée seulement quand on n'est pas sur un lien partagé).
import App from './App'
import { ErrorBoundary } from './ErrorBoundary'
import { StoreProvider } from './store'
import { NavProvider } from './nav'
import { ItemEditorProvider } from './ItemEditor'
import { ShareProvider } from './ShareProvider'
import { BudgetUpkeep } from './budget/budget'
import { PredictionUpkeep } from './predictions'

export default function Paddock() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <BudgetUpkeep />
        <PredictionUpkeep />
        <ShareProvider>
          <NavProvider>
            <ItemEditorProvider>
              <App />
            </ItemEditorProvider>
          </NavProvider>
        </ShareProvider>
      </StoreProvider>
    </ErrorBoundary>
  )
}
