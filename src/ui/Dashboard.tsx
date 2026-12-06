import StorageInfo from "./PagesNotice.js";
import { assertLogoDecodes } from "../transfer/logo.js";
import {
  DEFAULT_PRESENTATION,
  type Presentation,
} from "../templates/catalog.js";
import {
  institutionName,
  UNIVERSITIES,
  type InstitutionId,
} from "../institutions/catalog.js";
import { catalogLogo } from "../institutions/logos.js";
import { withInstitution } from "../templates/selection.js";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  createProject,
  MAX_PROJECT_BYTES,
  type Project,
} from "../domain/project.js";
import { repository } from "../persistence/repository.js";
import { importBackup } from "../transfer/backup.js";
import { Icon } from "./Icons.js";
import DocumentDialog, { type LibraryDialog } from "./DocumentDialog.js";
import DocumentCard from "./DocumentCard.js";
import { normalizeSearch as normalize } from "./menu.js";
export default function Dashboard({
  trash,
  onOpen,
  onView,
}: {
  trash: boolean;
  onOpen: (id: string) => Promise<void>;
  onView: (trash: boolean) => Promise<void>;
}) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"date" | "name">("date");
  const [dialog, setDialog] = useState<LibraryDialog | null>(null);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [institution, setInstitution] = useState("");
  const [setup, setSetup] = useState<{
    institutionId: InstitutionId;
    presentation: Presentation;
  }>(() => ({
    institutionId: "custom",
    presentation: { ...DEFAULT_PRESENTATION },
  }));
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let active = true;
    setLoading(true);
    void repository
      .list()
      .then((data) => {
        if (active) {
          setProjects(data);
          setError("");
        }
      })
      .catch(() => {
        if (active)
          setError(
            "No se ha podido abrir el archivo local. Comprueba que este navegador permite guardar datos y vuelve a cargar.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [trash]);
  async function action(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "No se ha podido completar la operación.",
      );
    } finally {
      setBusy(false);
    }
  }
  const refresh = async () => setProjects(await repository.list());
  function create() {
    setSetup({
      institutionId: "custom",
      presentation: { ...DEFAULT_PRESENTATION },
    });
    setTitle("");
    setAuthor("");
    setInstitution("");
    setError("");
    setDialog({ type: "create" });
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    await action(async () => {
      if (dialog?.type === "create") {
        const base = withInstitution(
          createProject(title, author, institution),
          setup.institutionId,
        );
        const university = UNIVERSITIES.find(
          (u) => u.id === setup.institutionId,
        );
        // El logotipo incluido es opcional: si falla, se crea sin él.
        const logo = university
          ? await catalogLogo(university.id, university.shortName).catch(
              () => null,
            )
          : null;
        const doc = await repository.create({
          ...base,
          cover: { ...base.cover, logo },
          presentation: { ...setup.presentation },
        });
        setDialog(null);
        await onOpen(doc.id);
      } else if (dialog?.type === "rename") {
        await repository.save(
          {
            ...dialog.project,
            title: title.trim(),
            updatedAt: new Date().toISOString(),
          },
          dialog.project.revision,
        );
        setDialog(null);
        await refresh();
      }
    });
  }
  async function importFile(file: File | undefined) {
    if (!file) return;
    await action(async () => {
      if (file.size > MAX_PROJECT_BYTES)
        throw new Error("La copia supera el máximo de 8 MB.");
      const project = importBackup(await file.text());
      await assertLogoDecodes(project.cover.logo);
      const academic: import("../academic/data.js").AcademicData[] = [];
      const visit = (node: import("../domain/project.js").RichNode) => {
        if (node.attrs?.data) academic.push(node.attrs.data);
        node.content?.forEach(visit);
      };
      visit(project.content);
      if (academic.length) {
        const { academicHtml } = await import("../academic/render.js");
        for (const data of academic) {
          if (data.kind === "image") await assertLogoDecodes(data.image);
          academicHtml(data);
        }
      }
      await repository.create(project);
      setMessage(
        "Copia importada como un documento nuevo. El original permanece intacto.",
      );
      await refresh();
      if (trash) await onView(false);
    });
  }
  const active = projects.filter((p) => !p.deletedAt);
  const deleted = projects.filter((p) => p.deletedAt);
  const needle = normalize(query);
  const visible = (trash ? deleted : active)
    .filter((p) =>
      normalize(`${p.title} ${p.cover.institution} ${p.cover.author}`).includes(
        needle,
      ),
    )
    .sort((a, b) =>
      sort === "name"
        ? a.title.localeCompare(b.title, "es")
        : b.updatedAt.localeCompare(a.updatedAt),
    );
  return (
    <div className="dashboard">
      <aside className="library-sidebar">
        <a
          className="brand"
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            void onView(false);
          }}
        >
          <span className="brand-mark">
            <Icon name="book" size={23} />
          </span>
          <span>
            Memorias<small>Tu espacio académico</small>
          </span>
        </a>
        <span className="eyebrow sidebar-label">BIBLIOTECA</span>
        <nav aria-label="Biblioteca">
          <button
            className={`nav-item ${!trash ? "selected" : ""}`}
            onClick={() => void onView(false)}
          >
            <Icon name="documents" />
            <span>Mis documentos</span>
            <span className="count">{active.length}</span>
          </button>
          <button
            className={`nav-item ${trash ? "selected" : ""}`}
            onClick={() => void onView(true)}
          >
            <Icon name="trash" />
            <span>Papelera</span>
            <span className="count">{deleted.length}</span>
          </button>
        </nav>
        <div className="sidebar-foot">Hecho para concentrarte.</div>
      </aside>
      <main className="library-main">
        <header className="library-top">
          <span className="breadcrumb">
            Mi espacio <span>/</span> {trash ? "Papelera" : "Documentos"}
          </span>
          <div className="library-top-info">
            <span className="local-badge">
              <span />
              Almacenamiento local
            </span>
            <StorageInfo
              onPersist={() =>
                void action(async () => {
                  const persisted = await navigator.storage.persist();
                  setMessage(
                    persisted
                      ? "El navegador ha concedido almacenamiento persistente. Conserva también copias de seguridad."
                      : "El navegador no ha concedido almacenamiento persistente. Puedes seguir trabajando y descargar copias.",
                  );
                })
              }
            />
          </div>
        </header>
        <div className="library-content">
          <div className="library-title">
            <div>
              <span className="eyebrow">TU BIBLIOTECA PERSONAL</span>
              <h1>{trash ? "Papelera" : "Mis documentos"}</h1>
              <p>
                {trash
                  ? "Tus documentos siguen aquí. Puedes recuperarlos cuando quieras."
                  : "Da forma a tus ideas. Retoma tu trabajo donde lo dejaste."}
              </p>
            </div>
            <div className="library-actions">
              {!trash ? (
                <>
                  <button
                    className="button secondary"
                    onClick={() => input.current?.click()}
                    disabled={busy}
                  >
                    <Icon name="upload" />
                    Importar copia
                  </button>
                  <button
                    className="button primary"
                    onClick={create}
                    disabled={busy}
                  >
                    <Icon name="plus" />
                    Crear documento
                  </button>
                </>
              ) : null}
            </div>
          </div>
          <input
            ref={input}
            type="file"
            accept=".memorias,application/json"
            hidden
            aria-label="Importar copia editable"
            onChange={(e) => {
              void importFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {error ? (
            <div role="alert" className="notice error">
              {error}
            </div>
          ) : null}
          {message ? (
            <div role="status" className="notice">
              {message}
            </div>
          ) : null}
          <div className="library-tools">
            <label className="search-field">
              <Icon name="search" />
              <input
                aria-label="Buscar documentos"
                placeholder="Buscar en tus documentos…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label className="sort-field">
              Ordenar por{" "}
              <select
                aria-label="Ordenar documentos"
                value={sort}
                onChange={(e) => setSort(e.target.value as "date" | "name")}
              >
                <option value="date">Última modificación</option>
                <option value="name">Nombre</option>
              </select>
            </label>
          </div>
          <div className="collection-label">
            <h2>
              {query
                ? "Resultados"
                : trash
                  ? "Documentos eliminados"
                  : "Todos los documentos"}
            </h2>
            <span>
              {visible.length}{" "}
              {visible.length === 1 ? "documento" : "documentos"}
            </span>
          </div>
          {loading ? (
            <div className="empty-state" role="status">
              Abriendo tu biblioteca…
            </div>
          ) : visible.length === 0 ? (
            <div className="empty-state">
              <div className="empty-paper">
                <Icon name={trash ? "trash" : "documents"} size={38} />
                <i />
                <i />
                <i />
              </div>
              <h2>
                {query
                  ? "No hay coincidencias"
                  : trash
                    ? "La papelera está vacía"
                    : "Tu primera página está por escribir"}
              </h2>
              <p>
                {query
                  ? "Prueba con otro título, autor o institución."
                  : trash
                    ? "Los documentos que elimines aparecerán aquí para que puedas recuperarlos."
                    : "Crea un documento y empieza a escribir. Guardaremos tus cambios mientras avanzas."}
              </p>
              {query ? (
                <button
                  className="button secondary"
                  onClick={() => setQuery("")}
                >
                  Limpiar búsqueda
                </button>
              ) : null}
              {!query && !trash ? (
                <button className="button primary" onClick={create}>
                  <Icon name="plus" />
                  Crear mi primer documento
                </button>
              ) : null}
            </div>
          ) : (
            <div className="document-grid">
              {visible.map((project) => (
                <DocumentCard
                  key={project.id}
                  project={project}
                  busy={busy}
                  onOpen={() => void action(() => onOpen(project.id))}
                  onRename={() => {
                    setTitle(project.title);
                    setError("");
                    setDialog({ type: "rename", project });
                  }}
                  onTrash={() => {
                    setError("");
                    setDialog({ type: "trash", project });
                  }}
                  onDuplicate={() =>
                    void action(async () => {
                      const now = new Date().toISOString();
                      await repository.create({
                        ...project,
                        id: crypto.randomUUID(),
                        revision: 0,
                        title: `${project.title.slice(0, 170)} (copia)`,
                        createdAt: now,
                        updatedAt: now,
                      });
                      await refresh();
                    })
                  }
                  onRestore={() =>
                    void action(async () => {
                      await repository.save(
                        {
                          ...project,
                          deletedAt: null,
                          updatedAt: new Date().toISOString(),
                        },
                        project.revision,
                      );
                      await refresh();
                      setMessage(
                        "Documento recuperado. Lo encontrarás en Mis documentos.",
                      );
                    })
                  }
                />
              ))}
            </div>
          )}
          <footer className="library-footer">
            <Icon name="shield" size={15} />
            <span>
              Sin cuentas ni conexión a servicios externos. Tus ideas permanecen
              contigo.
            </span>
          </footer>
        </div>
      </main>
      {dialog ? (
        <DocumentDialog
          dialog={dialog}
          title={title}
          author={author}
          institution={institution}
          error={error}
          busy={busy}
          onClose={() => setDialog(null)}
          onTitle={setTitle}
          onAuthor={setAuthor}
          onInstitution={(value) => {
            setInstitution(value);
            setSetup((previous) => ({ ...previous, institutionId: "custom" }));
          }}
          setup={setup}
          onSetup={(value) => {
            setSetup(value);
            if (
              value.institutionId !== setup.institutionId &&
              value.institutionId !== "custom"
            )
              setInstitution(institutionName(value.institutionId));
          }}
          onSubmit={submit}
          onConfirmTrash={() =>
            void action(async () => {
              if (dialog.type !== "trash") return;
              await repository.save(
                {
                  ...dialog.project,
                  deletedAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                },
                dialog.project.revision,
              );
              setDialog(null);
              await refresh();
            })
          }
        />
      ) : null}
    </div>
  );
}
