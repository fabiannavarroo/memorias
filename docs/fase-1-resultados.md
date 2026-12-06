# Fase 1 · aplicación funcional básica

Estado: implementada y comprobada el 17 de noviembre de 2026. Se detiene el desarrollo antes de la fase 2.

## Qué puede hacerse

- Crear documentos con título, autor e institución opcionales y abrirlos directamente en el editor.
- Escribir visualmente con Tiptap OSS: tres niveles de títulos, negrita, cursiva, subrayado, tachado, listas, alineación, enlaces, citas textuales, código y saltos de página.
- Deshacer/rehacer, usar atajos y navegar por los títulos del esquema lateral.
- Modificar datos básicos de portada sin cambiar el contenido.
- Ver el estado real del guardado automático en IndexedDB y recuperar después de recargar, cerrar y volver a abrir el navegador.
- Buscar, ordenar, renombrar, duplicar y mover documentos a una papelera que conserva el contenido; recuperar sin borrado definitivo.
- Descargar una copia editable `.memorias` e importarla siempre como documento nuevo.
- Previsualizar el mismo PDF que se descarga, con portada independiente, texto seleccionable, fuentes incrustadas y numeración desde 1 en el contenido.

No se han incorporado catálogo universitario, logos, selección de plantillas ni personalizadores. Los campos de institución son texto libre; hay un único estilo académico de base.

## Decisiones y archivos

La aplicación utiliza React 19, Vite 8, TypeScript estricto, Tiptap 3 OSS y Dexie. El servicio PDF reutiliza la maquetación validada en fase 0. La carga del editor está separada de la biblioteca para no cargar Tiptap al iniciar.

| Archivos                                                                                    | Cambio y propósito                                                                      |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `index.html`, `public/favicon.svg`, `src/main.tsx`, `vite.config.ts`                        | Entrada y compilación de la aplicación, fuentes locales y manejo de errores de interfaz |
| `src/domain/project.ts`                                                                     | Modelo editable versión 2 y validación de datos no confiables                           |
| `src/persistence/repository.ts`, `session.ts`                                               | IndexedDB transaccional, revisiones, cola y recuperación de errores                     |
| `src/transfer/backup.ts`                                                                    | Copias con envoltorio versionado, límites e importación sin reemplazos                  |
| `src/editor/extensions.ts`, `paste.ts`                                                      | IDs de bloques, salto de página y pegado con lista permitida                            |
| `src/ui/App.tsx`, `Dashboard.tsx`, `DocumentCard.tsx`, `DocumentDialog.tsx`                                                           | Navegación con guardado, biblioteca, búsqueda, orden y papelera                         |
| `src/ui/Workspace.tsx`, `TextEditor.tsx`, `CoverPanel.tsx`                                  | Edición, formatos, esquema, portada, estado y PDF                                       |
| `src/ui/Modal.tsx`, `Icons.tsx`, `pdf-client.ts`, `styles.css`                              | Diálogos accesibles, iconos, peticiones locales y tokens de interfaz                    |
| `src/pdf/project-document.ts`, `rich-text.ts`                                               | Adaptación al motor común y render seguro del formato permitido                         |
| `src/pdf/render.ts`, `document.ts`, `academic.css`                                          | Ampliación del motor existente sin retirar los bloques técnicos del laboratorio         |
| `server/index.ts`, `server/pdf.ts`                                                          | Servidor loopback, API protegida y Chromium sin red/JavaScript del documento            |
| `tests/project.test.ts`, `tests/e2e/app.spec.ts`, `playwright.config.ts`                    | Pruebas de datos, guardado y recorridos completos                                       |
| `scripts/inspect_phase1_pdf.py`, `scripts/test-production.mjs`                              | Comprobación del PDF real y ejecución multiplataforma de pruebas de producción          |
| `package.json`, lockfile, `tsconfig.json`, `.gitignore`                                     | Dependencias exactas, JSX estricto, comandos y exclusión de archivos temporales         |
| `README.md`, `arquitectura.md`, `licencias.md`, inventarios y `.interface-design/system.md` | Instalación, uso, límites, licencias y decisiones visuales                              |

El PDF original no se modifica, mueve ni reorganiza. Su SHA-256 sigue siendo `f20711cf1133179c6b8757c91a0828519440d78db7706f07a010e5b19d77022c`. No se han hecho commits ni despliegues.

## Pruebas y resultados

Entorno: macOS, Node 24.14.0, Playwright/Chromium 1.65.1 / 159.0.8154.6. Las pruebas de navegador usan un servidor separado en 127.0.0.1:4174, sin tocar la biblioteca del usuario en 4173.

| Verificación                                           | Resultado                                                                                               |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `npm run check`                                        | TypeScript estricto, sin errores                                                                        |
| `npm test`                                             | 12/12 pruebas: conserva además las cinco de fase 0                                                      |
| `npm run build`                                        | Compilación Vite correcta; editor en un módulo separado                                                 |
| `npm run test:e2e:production`                          | 15 recorridos de navegador sobre la aplicación compilada                                                |
| Comprobación del PDF descargado                        | 34/34 comprobaciones, cuatro páginas reales                                                             |
| Regresión `npm run pdf:compare` + validación histórica | 124/124 comprobaciones de la prueba técnica; ocho páginas                                               |
| Revisión visual                                        | Biblioteca, editor y pantalla de 390 px; páginas del PDF renderizadas con Poppler                       |
| Auditoría de producción                                | Cero avisos conocidos                                                                                   |
| Auditoría completa                                     | Cinco entradas altas procedentes del mismo aviso de `picomatch` en desarrollo; documentado en licencias |

Los recorridos de navegador comprueban:

1. Crear, escribir, aplicar título y negrita, recargar conservando estructura/formato y buscar.
2. Renombrar, duplicar, cancelar y confirmar papelera y recuperar el texto.
3. Descargar copia, importarla sin reemplazar y rechazar copia inválida o manipulada.
4. Cerrar realmente un navegador con perfil persistente y recuperar al volver a abrirlo.
5. Simular un error de cuota, impedir salida silenciosa, descargar el borrador y reintentar el guardado.
6. Abrir dos pestañas y evitar que la revisión antigua sobrescriba la nueva.
7. Listas, enlaces seguros, deshacer/rehacer y salto explícito conservado tras recarga.
8. Pegar HTML con scripts, imagen remota y estilos peligrosos, verificando que se descartan sin solicitudes externas.
9. Introducir portada y 18 párrafos, descargar un PDF, abrir vista previa y recuperar el texto con conexiones externas bloqueadas.
10. Crear, editar, guardar y recargar a 390 × 844 sin desbordamiento horizontal.
11. Rechazar API con origen ajeno, token inválido o modelo manipulado.
12. Crear y escribir con teclado, con foco inicial correcto en el formulario.
13. Mostrar error si el navegador bloquea IndexedDB, sin simular un guardado.
14. Mostrar un fallo de PDF conservando texto y permitiendo descargar copia.
15. Rechazar una portada que exceda la página en lugar de entregar contenido recortado.

La prueba PDF verifica título estructurado, portada, numeración 1–3, los 18 párrafos exactamente una vez, marcador final, acentos, fuentes, ausencia de rasterización y límites físicos. El archivo final y el informe están en `output/pdf/fase-1-flujo.pdf` y `output/pdf/validacion-fase-1.json`. Usa únicamente institución y persona ficticias.

## Incidencias resueltas

- La política de scripts inicial bloqueaba el preámbulo de React en desarrollo. Se usa el mecanismo nonce de Vite, manteniendo bloqueados scripts externos y contenido importado.
- La inicialización del editor notificaba a React antes del montaje. Se trasladó la comunicación de editor/esquema al efecto de montaje y se comprobó el recorrido sin ese aviso.
- Los menús de tarjeta permanecían abiertos tras iniciar acciones. Ahora se cierran al elegir una operación.
- Al mover el cursor tras seleccionar todo, el navegador podía cambiar la selección visible sin actualizar la selección completa de ProseMirror antes del siguiente comando. Se colapsa explícitamente la selección del modelo con las flechas izquierda/derecha y se verifica que el título sigue presente antes y después de recargar.
- El diálogo nativo enfocaba primero el botón de cierre. Tras abrir se enfoca explícitamente el primer campo; la prueba de teclado comprueba el recorrido.
- Se comprobó que el guardado anterior no sustituyera ediciones recientes ni dejara campos controlados sin actualizar mientras una transacción seguía pendiente.
- El renderer del laboratorio mostraba datos de demostración y su logo en todas las portadas. Se separó ese modo del documento real, que solo incluye los campos introducidos por el usuario.
- Se añadió el control de portada desbordada y la comprobación de ancho del cuerpo antes de imprimir.

## Cómo probarlo

Desde la carpeta del proyecto, después de instalar dependencias y Chromium:

```sh
npm run build
npm start
```

Abre [Memorias local](http://127.0.0.1:4173), crea un documento, escribe, espera «Guardado en este dispositivo», recarga y exporta. Para ejecutar los recorridos automatizados sin tocar tus documentos: `npm run test:e2e:production`.

El [README](../README.md) contiene los comandos de instalación, recuperación, copias y pruebas para macOS y las variantes razonables para Windows/Linux.

## Límites pendientes

La persistencia depende de conservar el mismo origen, navegador y perfil. Un borrado de datos del navegador puede eliminar IndexedDB, por lo que se ofrecen copias independientes. No se promete guardar la última pulsación ante un cierre forzado antes de confirmarla. Los conflictos entre pestañas se protegen, pero no se fusionan.

El límite de copia/documento es 4 MB, con topes de texto, nodos y profundidad. No hay editor de tablas, matemáticas visuales, imágenes, gráficas, bibliografía, índice paginado, cambio de estilos ni reordenación por arrastre. La biblioteca no es colaborativa ni se sincroniza entre dispositivos. El visor PDF depende del navegador, con enlace de apertura/descarga alternativo. No se ha certificado PDF/UA ni otros sistemas operativos.

El aviso de desarrollo `picomatch` no tiene corrección publicada en la revisión; no se oculta ni se elimina mediante una bajada arbitraria de Vite. Detalles y medidas de exposición en `licencias.md`.

La fase siguiente es la **fase 2: universidades y plantillas**. No se ha iniciado y requiere confirmación del usuario.
