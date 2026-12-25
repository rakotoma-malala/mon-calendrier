import { Component, type ReactNode } from 'react'

/** Évite l'écran noir : si un écran plante, on affiche un message au lieu de tout casser. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error?: Error; copied?: boolean }> {
  state: { error?: Error; copied?: boolean } = {}
  static getDerivedStateFromError(error: Error) { return { error } }
  /** Dernier recours : les données telles quelles, sans passer par le reste de l'app */
  copy = () => navigator.clipboard.writeText(localStorage.getItem('mon-calendrier:v1') ?? '').then(() => this.setState({ copied: true }), () => {})
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="card" style={{ margin: 16 }}>
        <strong>Oups, cet écran a planté.</strong>
        <p className="muted">Tes données sont intactes. Erreur : {this.state.error.message}</p>
        <div className="row">
          <button onClick={() => location.reload()}>Recharger</button>
          {localStorage.getItem('mon-calendrier:v1') && <button onClick={this.copy}>{this.state.copied ? 'Copié ✓' : 'Copier mes données'}</button>}
        </div>
      </div>
    )
  }
}
