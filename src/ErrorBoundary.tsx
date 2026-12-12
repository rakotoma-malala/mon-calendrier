import { Component, type ReactNode } from 'react'

/** Évite l'écran noir : si une page plante, on affiche un message au lieu de tout casser. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) { return { error } }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="card" style={{ margin: 16 }}>
        <strong>Oups, cette page a planté.</strong>
        <p className="muted">Tes données sont intactes. Erreur : {this.state.error.message}</p>
        <button onClick={() => location.reload()}>Recharger</button>
      </div>
    )
  }
}
