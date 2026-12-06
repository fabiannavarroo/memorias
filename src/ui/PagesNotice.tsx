import { downloadUrl, isStaticSite, repositoryUrl } from "./deployment.js";
export default function PagesNotice() {
  if (!isStaticSite) return null;
  return (
    <aside className="pages-notice" aria-label="Información de la versión web">
      <p>
        <strong>Memorias en la web.</strong> Tus documentos se guardan solo en
        este navegador. Para generar el PDF, abre una copia editable en la
        aplicación local.
      </p>
      <div>
        <a href={downloadUrl} target="_blank" rel="noreferrer">
          Descargar aplicación local
        </a>
        <a href={repositoryUrl} target="_blank" rel="noreferrer">
          Ver repositorio
        </a>
      </div>
    </aside>
  );
}
