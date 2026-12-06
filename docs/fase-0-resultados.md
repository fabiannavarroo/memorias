# Fase 0 · investigación y prueba técnica

Informe histórico de la fase 0. El estado vigente de la aplicación y las dependencias se recoge en `fase-1-resultados.md` y `licencias.md`.

Estado: completada el 17 de noviembre de 2026. No se ha iniciado la fase 1 ni se ha publicado la aplicación.

## Resultado verificable

Se ha construido un laboratorio TypeScript estricto que genera un PDF académico real de **8 páginas A4**, con texto seleccionable, fuentes incrustadas, portada sin número y cuerpo numerado del 1 al 7. Incluye los quince elementos de la prueba solicitada: portada, logo ficticio, tres niveles de títulos, acentos españoles, párrafos justificados, fórmula larga en dos líneas, tabla de varias páginas, tabla ancha, imagen con pie, gráfica, código, salto explícito, encabezados, pies y numeración.

El documento utiliza datos demostrativos nuevos: institución, autor, ilustración y valores ficticios, identificados como tales. No se ha copiado contenido académico ni información personal de la referencia al fixture. El original se mantiene intacto en su carpeta.

## Inspección del entorno

La carpeta inicial solo contenía `memoria_borrador.pdf`. No había código reutilizable, manifiesto npm, aplicación ni repositorio Git. No se ha inicializado Git ni realizado commits. Entorno ejecutado: macOS, Node 24.14.0, npm 11.9.0, Chromium 159.0.8154.6 descargado mediante Playwright 1.65.1. Las herramientas Python y Poppler se usaron para inspección; no son parte del generador.

## Análisis de la referencia

Referencia: 10 páginas, A4 (595,276 × 841,89 pt), producida por ReportLab. Se renderizaron las diez páginas para revisión; se inspeccionaron de cerca portada, cuerpo y una página con gráfica y tabla. Se extrajeron métricas tipográficas sin incluir el texto personal/académico en el informe persistido `reference-metrics.json`.

SHA-256 original, comprobado antes y después:

`f20711cf1133179c6b8757c91a0828519440d78db7706f07a010e5b19d77022c`

| Rasgo | Medición/observación de referencia | Prueba creada |
| --- | --- | --- |
| Página | A4 vertical | A4 vertical |
| Fuente | Libertinus Serif regular, negrita y cursiva | Misma familia empaquetada localmente y embebida |
| Cuerpo | Tamaño dominante 11,3 pt, negro, justificado | 11,3 pt, negro, justificado; interlineado 1,27 |
| Títulos | Azul RGB (0, 0, 128), tamaños 16,8 y 13,2 pt | Mismos color y tamaños principales |
| Márgenes | Cabecera desde x=70 hasta 525,28 pt; cuerpo observado alrededor de x=76 pt | Márgenes laterales 25 mm = 70,87 pt; composición aproximada, no idéntica |
| Cabecera y pie | Líneas discretas alrededor de y=49 y 792,89 pt | Reglas finas en cajas de margen; posición adaptada |
| Portada | Logo centrado arriba; institución, título y autor separados; azul; sin número | Misma organización conceptual; logo e institución ficticios y tamaños ajustados |
| Tablas | Reglas horizontales finas, texto compacto, poca decoración | Cabeceras, reglas y tipografía académica; continuidad real entre páginas |
| Figuras | Gráficas científicas y pies azules en cursiva | SVG ECharts vectorial y pie azul en cursiva |
| Numeración | Portada sin número y nueve páginas de contenido | Portada sin número y siete páginas de contenido |

La referencia tiene secciones y extensión distintas del fixture; no procede comparar píxeles del contenido ni exigir el mismo número de páginas. La comparación es visual y por métricas de estilo. El resultado es una aproximación comprobada al lenguaje visual, **no una reproducción idéntica** ni una plantilla universitaria oficial.

La referencia incluye bibliografía numérica y enlaces pequeños. El prototipo de PDF verifica un enlace externo; el gestor de bibliografía y referencias internas queda para fases posteriores. No se usaron las expresiones o datos científicos del original para las pruebas matemáticas.

## Comparación de motores tras generar PDFs

| Alternativa | Prueba/evidencia | Decisión |
| --- | --- | --- |
| HTML/CSS de impresión | Mismo render estructurado, A4, `@page`, reglas de saltos, fuentes incrustadas | Base común elegida |
| Chromium mediante Playwright | PDF real de 8 páginas; cabeceras de tabla repetidas, filas íntegras, fórmula nítida y SVG con hueco correcto | Motor elegido para empezar |
| Paged.js + Chromium | PDF comparativo real de 9 páginas; no repite cabeceras de la tabla larga en continuaciones y su contador empieza en 2 | No elegido; requiere trabajo adicional antes de poder usarse |
| ReportLab | Documentación revisada; la referencia fue generada con esta biblioteca. No se desarrolló un tercer motor | Reserva: control explícito útil, pero duplicaría render, tipografía y fórmulas e introduciría Python en producción |

Playwright automatiza Chromium; no es un motor tipográfico alternativo. Paged.js transforma el DOM antes de que Chromium imprima. La versión de Chromium importa para las cajas de margen y el reinicio del contador; por ello la reproducibilidad usa el navegador de Playwright, no cualquier Chrome del sistema. [Documentación oficial de `page.pdf`](https://playwright.dev/docs/api/class-page#page-pdf) y [funcionamiento de Paged.js](https://pagedjs.org/en/documentation/4-how-paged.js-works/).

La vista final usa directamente el PDF elegido en un visor local. No se anuncian páginas calculadas a partir de alturas aproximadas ni un índice paginado sin verificar destinos reales.

## Problemas encontrados y tratamiento

1. **Bloqueo de la vista local durante el ensayo sin red.** La interceptación de todas las rutas incluía el propio archivo `file://`. Se restringió a HTTP/HTTPS manteniendo `offline: true`. El archivo local ya abre y las solicitudes externas observadas son cero.
2. **Cabeceras no repetidas en Paged.js.** Se detectaron en las páginas renderizadas y métricas DOM. Se conserva su PDF únicamente como evidencia comparativa. Se evita este problema en la solución seleccionada usando la impresión nativa de Chromium, comprobada con las 90 filas.
3. **Numeración inicial incorrecta.** La primera impresión sin reiniciar contador mostraba 2 en la primera página de contenido. Se creó una prueba mínima separada y se verificó que `@page :first { counter-reset: page 0; }` resuelve el caso en Chromium. El PDF final se verifica página por página: portada sin número; cuerpo 1–7.
4. **Cabecera aislada de una tabla corta.** Al ampliar el texto, la tabla ancha dejaba su cabecera al final de una página. Se aplicó `break-inside: avoid` a esa tabla corta y se conserva su título con el contenido. Se añadió una comprobación que exige título y cinco filas en la misma página. La tabla larga sigue siendo divisible.
5. **Falso positivo de desbordamiento matemático.** La capa MathML accesible de KaTeX está deliberadamente recortada y tiene cajas que no representan la tinta impresa. Se excluye esa capa oculta del detector visual DOM, conservando la comprobación de la fórmula visible y de todos los glifos del PDF.
6. **Prueba inicial de vista HTML Paged.js autocontenida.** Incrustar el bundle como script produjo un error de sintaxis y no ofrecía una vista fiable. Se descartó esa vía; la vista entregada abre el PDF final. No se entrega ese experimento roto.
7. **Dependencias obsoletas en Paged.js.** Se documentan avisos de `@babel/polyfill` y `core-js@2`; no se selecciona como dependencia del futuro motor de producción. La auditoría npm actual no registra vulnerabilidades conocidas.

No quedan defectos críticos observados en el fixture del motor seleccionado. Eso no equivale a validar cualquier documento arbitrario.

## Pruebas ejecutadas

| Comprobación | Resultado |
| --- | --- |
| `npm run check` | TypeScript estricto sin errores |
| `npm test` | 5/5 pruebas correctas: copia estructurada, independencia de estilos, escape de texto/atributos, rechazo de imágenes remotas/estilos inválidos, fórmula errónea sin mutar contenido |
| `npm run pdf:compare` | PDFs generados sin red, fuentes listas, sin desbordamiento horizontal visible, hash original conservado |
| `scripts/inspect_pdf.py` | 124/124 comprobaciones correctas |
| Lectura de texto y recursos PDF | Los 90 registros aparecen exactamente una vez; valores alineados con su registro; doce columnas; acentos; enlace; fuentes incrustadas |
| Figuras y gráfica | Un mapa de bits para la ilustración; gráfica y páginas sin rasterizar; cada pie junto a su figura; `null` mantiene el hueco |
| Paginación | Ocho páginas no vacías; portada aislada; cuerpo 1–7; salto final explícito; tabla ancha completa; cabeceras largas repetidas |
| Inspección visual | Ocho páginas renderizadas con Poppler y revisadas, incluyendo continuación de párrafo, tabla, fórmula, portada, figura, gráfica y pie |
| `npm run licenses` | 79 entradas del lockfile inventariadas, ninguna sin licencia declarada; avisos instalados conservados |
| `npm audit` | Cero vulnerabilidades conocidas en la consulta guardada |

Los informes mecánicos están en `output/pdf/validacion-dom.json` y `output/pdf/validacion-pdf.json`; el mosaico revisado está en `output/pdf/revision-paginas.png`. La revisión visual final no encontró texto recortado, figuras separadas de sus pies, tablas fuera de página ni páginas en blanco accidentales. La página final es deliberadamente corta por el salto explícito.

## Archivos creados

- `package.json`, `package-lock.json`, `tsconfig.json`, `.gitignore`, `AGENTS.md`: entorno reproducible e instrucciones.
- `src/domain/document.ts`: modelo inicial estructurado.
- `src/fixtures/pagination.ts`: documento de prueba ficticio.
- `src/pdf/render.ts`, `src/pdf/academic.css`: render y plantilla clásica de prueba.
- `scripts/compare-pdf.ts`, `scripts/inspect_pdf.py`, `scripts/analyze_reference.py`, `scripts/render_review.py`, `scripts/licenses.ts`: generación, inspección e inventario.
- `tests/document.test.ts`: pruebas del contrato inicial y barreras del renderizador.
- `README.md`, `requirements-quality.txt`, `docs/arquitectura.md`, `docs/licencias.md`, este informe y los inventarios: instalación, alcance y decisiones.
- `output/pdf/`: dos PDFs, HTML continuo y vista del PDF, fixture editable, informes y mosaico.

## Límites y siguiente fase

No hay todavía aplicación de edición, persistencia IndexedDB, importador, asistente de universidades, personalización visual ni herramientas académicas interactivas. La fórmula y la gráfica se generan desde datos estructurados de prueba, no desde editores visuales. No hay índice, numeración automática de figuras al reordenar, PDF/UA certificado ni referencias cruzadas. No se han probado otros sistemas operativos ni contenido malicioso arbitrario.

Se necesita una política explícita para filas más altas que una página, tablas con texto muy ancho, imágenes gigantes y ecuaciones que no caben. Se han comprobado casos representativos, no todo el espacio de documentos. El formato de proyecto y su validación completa se implementarán antes de importar archivos del usuario. Tampoco se ha revisado la autorización particular de todos los logos: ninguno se incluye.

El siguiente paso, cuando el usuario lo confirme, es la **fase 1**: React/Vite/Tiptap, panel documental, editor básico, guardado transaccional local, recuperación, copias y conexión al motor PDF local. La arquitectura y los criterios del MVP están en `arquitectura.md`. Se mantiene el alcance detenido en fase 0.
