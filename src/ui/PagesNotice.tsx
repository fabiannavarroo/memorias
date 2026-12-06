import { downloadUrl, isStaticSite, repositoryUrl } from "./deployment.js";
import { closeMenuOnEscape } from "./menu.js";
export const savedLabel = isStaticSite
  ? "Guardado en este navegador"
  : "Guardado en este ordenador";
/** Botón ⓘ con la información sobre dónde se guardan los documentos. */
export default function StorageInfo({ onPersist }: { onPersist?: () => void }) {
  return (
    <details className="storage-info" onKeyDown={closeMenuOnEscape}>
      <summary
        aria-label="Información sobre el almacenamiento"
        title="Información sobre el almacenamiento"
      >
        <span aria-hidden="true">ⓘ</span>
      </summary>
      <div className="menu-panel storage-info-panel">
        <strong>¿Dónde se guardan tus documentos?</strong>
        {isStaticSite ? (
          <>
            <p>
              Solo en este navegador, en este dispositivo. No se envían a ningún
              servidor y no se sincronizan con otros navegadores ni equipos.
            </p>
            <p>
              Si borras los datos de este sitio o el historial con sus datos,
              los documentos pueden eliminarse sin posibilidad de recuperarlos.
            </p>
          </>
        ) : (
          <p>
            En el almacenamiento del navegador que usa la aplicación local, en
            este ordenador. No se envían a ningún servidor ni se sincronizan con
            otros equipos.
          </p>
        )}
        <p>
          No hay copia de seguridad automática ni cifrado: cualquiera con acceso
          a este {isStaticSite ? "navegador" : "ordenador"} puede abrirlos.
        </p>
        <p>
          La <strong>copia editable</strong> (.memorias) guarda el documento
          completo para importarlo y seguir editando. El <strong>PDF</strong> es
          para leer o entregar y no se puede volver a editar aquí.
        </p>
        {onPersist && typeof navigator.storage?.persist === "function" ? (
          <button type="button" className="text-button" onClick={onPersist}>
            Proteger almacenamiento
          </button>
        ) : null}
        {isStaticSite ? (
          <p className="storage-info-links">
            <a href={downloadUrl} target="_blank" rel="noreferrer">
              Descargar aplicación local
            </a>
            <a href={repositoryUrl} target="_blank" rel="noreferrer">
              Ver repositorio
            </a>
          </p>
        ) : null}
      </div>
    </details>
  );
}
