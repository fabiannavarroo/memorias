# PDF desde la web · 0.8.0 · 6 de diciembre de 2026

En [Memorias](https://fabiannavarroo.github.io/memorias/), **Exportar PDF** descarga el documento y **Vista previa** abre su versión paginada. No requiere instalar Node, otro navegador ni aplicaciones; tampoco cuentas, claves o servicios de pago. El contenido se procesa en el dispositivo. El sitio descarga el motor y las fuentes al necesitarlos, sin enviar documentos a servidores. No se promete funcionamiento sin conexión tras cerrar el sitio: no hay caché offline administrada por un service worker.

## Funcionamiento

Un Web Worker mantiene libre el editor mientras pdfmake compone texto seleccionable, tablas paginadas, imágenes y gráficas vectoriales. MathJax genera fórmulas SVG locales, también en línea. Las fuentes tipográficas se incrustan. El lector pdf-lib obtiene los destinos reales y se recompone el índice hasta estabilizar sus números. Los enlaces internos, referencias y bibliografía se conservan. Cerrar el diálogo cancela la generación y conserva el contenido.

El motor se carga al solicitar PDF; el worker minificado ocupa aproximadamente 3,85 MB más las fuentes y módulos matemáticos utilizados. La primera exportación puede tardar más según la conexión y el dispositivo. No se consulta una CDN ni una API. Se conservan el servidor y Chromium locales como alternativa; los motores pueden distribuir el texto en páginas distintas y cada uno calcula el índice de su propio PDF.

Se validan referencias ausentes, fórmulas incompatibles y filas, imágenes o bloques que exceden el espacio disponible. Se limita la generación a tres minutos y seis pasadas. Los límites de tamaño y contenido del manual siguen aplicándose. No se certifican PDF/UA ni documentos arbitrarios de 500 páginas. La validación se ha realizado con Chromium; otros navegadores modernos pueden presentar diferencias de rendimiento o del visor PDF.

## Comprobaciones

El recorrido estático de Playwright comprueba creación, recarga, importación, conservación de contenido/copia, descarga real, vista previa, cancelación, móvil de 390 px, errores de exportación y ausencia de peticiones a API o servicios externos. Solo permite recursos del mismo sitio. La compilación publicada se prueba además con `MEMORIAS_PAGES_URL`.

Se generaron seis PDF ficticios: clásica (6 páginas), técnica minimalista (7), moderna (7), horizontal (9), estilos con logotipo y fórmulas mixtas (7) y documento largo (137). Son **173 páginas**, renderizadas y revisadas visualmente. El documento largo contiene 100 capítulos de ensayo, 400 párrafos marcados, 720 filas y 20 fichas bibliográficas; la generación medida en este equipo fue de unos 2,5 segundos, sin prometer ese tiempo en otros dispositivos.

El validador independiente (`scripts/inspect_browser_pdf.py`) supera **3.604 de 3.604** comprobaciones: conservación de todos los marcadores y filas, límites de página, fuentes incrustadas, destinos/números reales del índice, numeración, texto seleccionable, vectores y recuento de imágenes genuinas. Los PDF y mosaicos de revisión quedan en `output/pdf`, excluido de Git. Se añaden tres regresiones unitarias para fórmulas completas, fuentes matemáticas dinámicas, aislamiento de macros y lectura de destinos PDF.

Para repetir: `npm run build:pages`, `npm run test:pages` y `npm run pdf:validate:web` (este último requiere las herramientas Python indicadas en la guía de desarrollo). Las pruebas locales existentes verifican el otro motor por separado.

Fuentes de implementación: [pdfmake en cliente](https://pdfmake.github.io/docs/0.3/getting-started/client-side/), [conversión de MathJax](https://docs.mathjax.org/en/latest/web/convert.html) y [salida SVG](https://docs.mathjax.org/en/latest/options/output/svg.html). Versiones y avisos en [licencias](licencias.md).
