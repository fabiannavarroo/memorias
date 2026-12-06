# Publicación en GitHub · 6 de diciembre de 2026

Repositorio público: https://github.com/fabiannavarroo/memorias

Web: https://fabiannavarroo.github.io/memorias/

Descargas: https://github.com/fabiannavarroo/memorias/releases/latest

El usuario autorizó expresamente crear este repositorio público y GitHub Pages después de completar las siete fases locales. La publicación no asigna una licencia abierta al código propio; se mantienen los avisos de terceros y `LICENCIA-PROYECTO.md`.

## Qué permite la web

Crear y editar documentos, elegir universidad/portada/plantilla, personalizar estilos, usar elementos académicos y bibliografía, guardar en IndexedDB, recuperar y transferir copias `.memorias`. El contenido se mantiene en ese navegador; no se envía al repositorio ni se sincroniza con GitHub o entre equipos.

La vista previa paginada y el PDF necesitan el servicio Node/Chromium de la aplicación local. La web lo indica tanto en biblioteca como en editor. Ambos botones ofrecen instrucciones, descarga de copia editable y enlace a la aplicación local, sin hacer peticiones a `/api`. No se añade un servicio externo ni se relajan los controles del servidor local.

Para pasar un documento de la web a la aplicación local, descarga su copia `.memorias`, abre http://127.0.0.1:4173 e impórtala. Las bibliotecas pertenecen a orígenes diferentes y son independientes. Importar crea un documento nuevo con su contenido completo.

## Compilación y despliegue

`npm run build:pages` compila en `pages-dist` con el modo `pages` y base relativa. Mantiene el enrutado por hash y copia los avisos de terceros junto a la web. `npm run build` sigue preparando la aplicación local completa en `dist` y `runtime`.

`.github/workflows/pages.yml` verifica tipos/compilación, 40 pruebas unitarias, los 48 flujos locales y el recorrido estático. Solo tras pasar esas comprobaciones publica Pages desde `main`. Las PR ejecutan las pruebas y no despliegan. Las acciones se fijan a SHA. No se necesitan secretos propios: el despliegue utiliza el token temporal de GitHub con permisos de Pages/OIDC en el trabajo de publicación.

`npm run test:pages` sirve los archivos estáticos bajo `/memorias/` y prueba creación, recarga, importación de un documento académico completo, copias, instrucciones PDF, enlace de descarga, ausencia de errores/API externas y una ventana de 390 px. `MEMORIAS_PAGES_URL=https://fabiannavarroo.github.io/memorias/ npm run test:pages` repite ese recorrido en la web publicada con un perfil temporal aislado.

La distribución local 0.7.1 se adjunta a la Release con su checksum SHA-256. No contiene Node.js, Chromium ni documentos personales; sigue requiriendo la instalación inicial descrita en la guía. Se comprueba también extrayéndola e instalando sin dependencias de desarrollo.

Se excluyen expresamente `memoria_borrador.pdf`, copias editables, resultados y carpetas generadas de Git y del paquete. Los informes antiguos conservan su contexto histórico y no afirman que ya se hubiera publicado en esas fechas. El documento original permanece intacto.

Fuentes: [despliegue estático de Vite](https://vite.dev/guide/static-deploy) y [publicación de Pages mediante Actions](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site).
