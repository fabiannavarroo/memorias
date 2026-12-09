import { Component, type ErrorInfo, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/libertinus-serif/latin-400.css";
import "@fontsource/libertinus-serif/latin-400-italic.css";
import "@fontsource/libertinus-serif/latin-700.css";
import "@fontsource/source-sans-3/latin-400.css";
import "@fontsource/source-sans-3/latin-400-italic.css";
import "@fontsource/source-sans-3/latin-500.css";
import "@fontsource/source-sans-3/latin-600.css";
import "@fontsource/source-sans-3/latin-700.css";
import "katex/dist/katex.min.css";
import "./templates/document.css";
import App from "./ui/App.js";
import "./ui/styles.css";
class AppBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(_error: Error, _info: ErrorInfo) {
    /* No telemetry or document content logging. */
  }
  render() {
    return this.state.failed ? (
      <main className="recovery-screen">
        <h1>No se ha podido mostrar la aplicación</h1>
        <p>
          Tus documentos guardados siguen en este navegador. Recarga para volver
          a abrirlos.
        </p>
        <button className="button primary" onClick={() => location.reload()}>
          Volver a abrir Memorias
        </button>
      </main>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById("root")!).render(
  <AppBoundary>
    <App />
  </AppBoundary>,
);
