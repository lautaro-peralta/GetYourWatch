import { Component, type ReactNode } from 'react';

/** Si una página no se puede mostrar, un aviso en su lugar. Sin esto React borra todo y queda la pantalla negra. */
export default class Rescue extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section role="alert" className="mx-auto grid min-h-[80svh] max-w-md place-content-center justify-items-center gap-3 px-6 text-center">
        <h1 className="font-display text-2xl">No pudimos abrir esta página</h1>
        <p className="text-chrome-400">Puede ser la conexión. Si sigue igual, escribinos por WhatsApp.</p>
        <button type="button" onClick={() => location.reload()} className="btn btn-chrome mt-3">Probar de nuevo</button>
      </section>
    );
  }
}
