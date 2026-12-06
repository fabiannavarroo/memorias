import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { repository } from "../persistence/repository.js";
import type { Project } from "../domain/project.js";
import Dashboard from "./Dashboard.js";
const Workspace = lazy(() => import("./Workspace.js"));
type Route = { kind: "home" | "trash" } | { kind: "document"; id: string };
function readRoute(): Route {
  const match = /^#\/document\/([a-zA-Z0-9_-]{1,80})$/.exec(location.hash);
  return match?.[1]
    ? { kind: "document", id: match[1] }
    : location.hash === "#/trash"
      ? { kind: "trash" }
      : { kind: "home" };
}
const hashFor = (route: Route) =>
  route.kind === "document"
    ? `#/document/${route.id}`
    : route.kind === "trash"
      ? "#/trash"
      : "#/";
export default function App() {
  const [route, setRoute] = useState<Route>(readRoute);
  const routeRef = useRef(route);
  const guard = useRef<(() => Promise<void>) | null>(null);
  const navigating = useRef(false);
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const registerGuard = useCallback((value: (() => Promise<void>) | null) => {
    guard.current = value;
  }, []);
  const navigate = useCallback(async (next: Route, pop = false) => {
    if (navigating.current) return;
    navigating.current = true;
    try {
      await guard.current?.();
      if (!pop) history.pushState(null, "", hashFor(next));
      routeRef.current = next;
      setRoute(next);
      setError("");
    } catch (e) {
      history.replaceState(null, "", hashFor(routeRef.current));
      setError(
        e instanceof Error ? e.message : "Guarda los cambios antes de salir.",
      );
      throw e;
    } finally {
      navigating.current = false;
    }
  }, []);
  useEffect(() => {
    const change = () => {
      void navigate(readRoute(), true).catch(() => {});
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, [navigate]);
  const id = route.kind === "document" ? route.id : null;
  useEffect(() => {
    let active = true;
    if (!id) {
      setProject(null);
      return;
    }
    setLoading(true);
    setError("");
    void repository
      .get(id)
      .then((data) => {
        if (active) {
          if (data.deletedAt)
            throw new Error(
              "Este documento está en la papelera. Recupéralo antes de abrirlo.",
            );
          setProject(data);
        }
      })
      .catch((e) => {
        if (active) {
          setProject(null);
          setError(
            e instanceof Error
              ? e.message
              : "No se ha podido recuperar el documento.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);
  return (
    <>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          const main = document.querySelector<HTMLElement>("main");
          main?.setAttribute("tabindex", "-1");
          main?.focus();
        }}
      >
        Ir al contenido
      </a>
      {error && project ? (
        <div role="alert" className="app-error">
          {error}
        </div>
      ) : null}
      {route.kind !== "document" ? (
        <Dashboard
          trash={route.kind === "trash"}
          onOpen={(id) => navigate({ kind: "document", id })}
          onView={(trash) => navigate({ kind: trash ? "trash" : "home" })}
        />
      ) : loading ? (
        <div className="app-loading" role="status">
          <span className="spinner" />
          Recuperando tu documento…
        </div>
      ) : project ? (
        <Suspense
          fallback={
            <div className="app-loading" role="status">
              Abriendo el editor…
            </div>
          }
        >
          <Workspace
            key={project.id}
            initial={project}
            registerGuard={registerGuard}
            onHome={() => navigate({ kind: "home" })}
          />
        </Suspense>
      ) : (
        <main className="recovery-screen">
          <h1>No se ha podido abrir el documento</h1>
          <p role="alert">{error || "El documento no está disponible."}</p>
          <button
            className="button primary"
            onClick={() => void navigate({ kind: "home" })}
          >
            Volver a mis documentos
          </button>
        </main>
      )}
    </>
  );
}
