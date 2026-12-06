# Fase 3 · personalización de estilos

Estado: implementada y comprobada el **5 de diciembre de 2026**. Versión 0.3.0. El trabajo se detiene antes de la fase 4.

## Resultado

El botón **Personalizar**, junto a Universidad y diseño y Portada, abre un panel contextual de secciones plegables. La interfaz mantiene sus colores y controles; la personalización afecta al documento.

- Once colores independientes: títulos, subtítulos, texto, cabeceras, pies, líneas, bordes y fondos de encabezados de tabla, pies de figura, enlaces y destacados. Seis paletas: azul académico, granate, verde, negro, violeta y tonos neutros. Selector visual y hexadecimal.
- Fuentes del cuerpo, títulos, tablas y pies de figura: Libertinus Serif y Source Sans 3. Ambas están empaquetadas localmente e incrustadas en PDF; no se solicitan fuentes remotas.
- Tamaños de cuerpo y tres niveles de títulos, interlineado, separación de párrafos y apartados, sangría y alineación predeterminada. Se conservan las alineaciones manuales del contenido.
- Papel A4 vertical u horizontal, con cuatro márgenes independientes.
- Cabecera izquierda y derecha y texto de pie, automáticos o personalizados; controles de visibilidad. Numeración a izquierda, centro o derecha, o desactivada; inicio configurable y portada sin número opcional. Las cabeceras se omiten en la portada.
- Estilo de tabla académico, cuadrícula o filas alternas, con muestra que refleja colores y fuentes. La muestra y el pie de figura no se insertan en el contenido: la edición de tablas y figuras pertenece a la fase 4.
- Biblioteca local **Mis estilos**: guardar configuración con nombre, duplicar, renombrar, aplicar a otro documento y eliminar. Restaurar valores de la plantilla elimina únicamente los ajustes personales del documento actual.

La hoja es una vista rápida continua. El PDF sigue siendo la previsualización paginada real. Se comparten los tokens documentales entre hoja, miniaturas, muestras e impresión, sin declarar una coincidencia de paginación con la edición continua.

## Contenido, almacenamiento y compatibilidad

`Presentation.style` almacena ajustes explícitos independientes del contenido. Cambiar plantilla mantiene esos ajustes; restaurar vuelve a los valores predeterminados de la plantilla elegida. Guardar o aplicar un estilo no cambia título, universidad, portada ni contenido. Aplicar copia la configuración, sin mantener una dependencia del registro de biblioteca: renombrarlo o eliminarlo no cambia los documentos que ya lo usan.

El proyecto pasa a **esquema 4** y la copia a **formatVersion 3**. Se aceptan las copias anteriores de fases 1 y 2, con sus respectivas versiones. La importación conserva contenido y diseño y crea otro ID. Los ajustes del documento viajan dentro de su copia; no se exporta la biblioteca entera. Para trasladar un estilo, se puede importar una copia y guardar su configuración en la biblioteca del nuevo navegador.

IndexedDB pasa a versión 3 y añade `customStyles`, sin reescribir los documentos al abrirlos. Antes de la primera escritura de un documento de esquema 3 se conserva su registro original con clave `<id>:3`; los de esquema 2 conservan el respaldo con clave `<id>`. Ambos pueden coexistir. El respaldo y la actualización forman una sola transacción y se mantiene el control de revisiones entre pestañas.

La biblioteca guarda nombre, plantilla base, configuración resuelta, ID y fecha. Límite: 100 configuraciones. Crear y renombrar usan transacciones; duplicar genera un ID nuevo. Los errores se muestran sin simular un guardado. Los estilos son locales al navegador y dirección habituales.

## Validación y PDF

Solo se admiten colores hexadecimales de seis cifras, nombres de fuentes incluidos, opciones enumeradas, textos acotados y números finitos en rangos definidos. No se aceptan CSS, URLs de fuentes, funciones ni medidas arbitrarias. Los textos de cabecera y pie se escapan para CSS y HTML.

Los campos incompletos mantienen un borrador local: no cambian el documento hasta ser válidos y vuelven al último valor válido al perder el foco. El cuerpo admite 8–24 pt; títulos con límites propios; interlineado 1–2,5; márgenes 10–45 mm; inicio de numeración 1–999; textos de cabecera/pie hasta 60 caracteres. Los límites completos están en `NUMBER_RULES` y en los controles.

El servicio usa medios de impresión al medir el contenido. La portada ajusta su altura al área disponible y tiene disposición compacta en horizontal. Una portada desbordada, un texto demasiado ancho o una cabecera/pie que invada su área provocan un error explicativo, conservando el documento. La medida de los textos continuos usa la fuente de impresión antes de exportar.

Se detectó y corrigió un comportamiento de Chromium: `counter-reset` en `@page :first` solo cambiaba el número de la portada y el cuerpo volvía a 1. La solución usa el incremento inicial del contador y anula el reinicio histórico. Las pruebas sobre el texto del PDF verifican la secuencia completa: cuerpo desde 7 sin número en portada y portada desde 3 seguida de 4, 5…

También se hicieron explícitas las etiquetas de los selectores y se separaron los botones de texto automático de las etiquetas de los campos, después de detectar la ambigüedad durante la automatización.

## Comprobación de contenido y funcionamiento

| Comprobación | Resultado |
| --- | --- |
| TypeScript estricto y compilación | Correctos |
| Pruebas unitarias | **22/22** |
| Navegador sobre versión compilada | **27/27**, incluyendo las 21 anteriores y 6 nuevas |
| Conservación | Cambios de estilo/plantilla, guardado, recarga, copia e importación; comparación del árbol completo |
| Biblioteca | Guardar, duplicar, renombrar, aplicar en otro documento, eliminar y restaurar sin perder texto |
| Valores inválidos | No sustituyen el último estilo válido; esquema rechaza medidas y recursos no permitidos |
| Compatibilidad | Esquemas 2 y 3; migración sin escritura al leer y respaldo original antes de editar |
| Pantalla estrecha | Uso de personalización a 390 px sin desbordamiento horizontal |
| Red | Los recorridos de exportación bloquean cualquier petición externa; no se observaron peticiones externas |

## Comprobación de exportaciones PDF

**153/153** comprobaciones en tres exportaciones personalizadas: contenido y párrafos sin duplicados, marcador final, A4 y orientación, caracteres dentro del papel, márgenes laterales de 30/20 mm, cuerpo Source Sans a 12 pt, color granate, cabeceras/pies, posición y secuencia de números o su ausencia.

Se verificó además que las seis fuentes utilizadas por cada ejemplo tienen su archivo de fuente incrustado en el PDF.

Se mantienen **294/294** comprobaciones de las nueve combinaciones de plantilla/portada de fase 2. La prueba histórica de fase 0 conserva su modo de laboratorio y sus archivos independientes.

Se renderizaron y revisaron visualmente las catorce páginas de los ejemplos personalizados, con inspección ampliada de portada y contenido en ambas orientaciones; se comprobaron cabeceras, pies, numeración y ausencia de recortes y solapamientos. Se revisaron las capturas del editor y del panel a 390 px. Las páginas finales breves proceden del salto explícito del fixture y son intencionadas.

Archivos de salida:

- `output/pdf/fase-3-personalizada-vertical.pdf`: cuatro páginas, cuerpo desde 7 y portada sin número.
- `output/pdf/fase-3-personalizada-horizontal.pdf`: cinco páginas, portada desde 3 y número a izquierda.
- `output/pdf/fase-3-sin-cabeceras.pdf`: cinco páginas, sin cabeceras, pies ni números.
- `output/pdf/validacion-fase-3.json`: comprobaciones mecánicas.
- `output/pdf/fase-3-revision.png`: mosaico de catorce páginas.
- `output/pdf/fase-3-editor.png` y `fase-3-movil.png`: capturas de interfaz.

Los ejemplos contienen datos ficticios. El original `memoria_borrador.pdf` no se modificó ni movió y conserva SHA-256 `f20711cf1133179c6b8757c91a0828519440d78db7706f07a010e5b19d77022c`. No se añadieron dependencias, servicios externos, cuentas ni costes. No se hicieron commits ni despliegues.

## Archivos principales

- `src/templates/style.ts`, `catalog.ts`, `document.css`: contrato, resolución, validación y reglas compartidas.
- `src/ui/StylePanel.tsx`, `Workspace.tsx`, `DocumentCard.tsx`, `styles.css`: controles, integración y miniaturas.
- `src/persistence/styles.ts`, `repository.ts`: biblioteca local y migración transaccional.
- `src/domain/project.ts`, `document.ts`, `src/transfer/backup.ts`: versión de datos y compatibilidad.
- `src/pdf/project-document.ts`, `render.ts`, `server/pdf.ts`: adaptación y maquetación de ajustes.
- `tests/styles.test.ts`, `tests/e2e/styles.spec.ts`, `scripts/inspect_phase3_pdf.py` y `scripts/render_styles_review.py`: pruebas nuevas y revisión reproducible. Se actualizaron las expectativas de esquema de las pruebas anteriores.
- README, arquitectura, licencias, sistema visual, AGENTS y versión 0.3.0: estado vigente y uso.

## Cómo probarlo

```sh
npm run build
npm start
```

Abre `http://127.0.0.1:4173`, crea o abre un documento, pulsa Personalizar y cambia paleta, fuentes y márgenes. En Mis estilos guarda una configuración y aplícala a otro documento. Recarga para comprobar el guardado y usa Vista previa o Exportar PDF para revisar cabeceras y numeración. Tras actualizar, reinicia el servidor y recarga las pestañas en la misma dirección.

```sh
npm test
npm run build
npm run test:e2e:production
npm run pdf:validate:styles
npm run pdf:validate:templates
```

Para regenerar el mosaico: `python3 scripts/render_styles_review.py` (requiere Poppler y Pillow).

Las dos últimas órdenes necesitan el entorno Python de calidad descrito en README; la aplicación y su PDF no lo necesitan. Las pruebas usan el puerto 4174 y perfiles aislados.

La aplicación compilada quedó arrancada en el puerto habitual 4173. Una comprobación final con un contexto de navegador aislado confirmó el panel Personalizar y una respuesta PDF válida del servicio actualizado, sin errores de ejecución y sin tocar la biblioteca del perfil del usuario.

## Límites y parada

Solo se ofrecen las dos familias empaquetadas. El personalizador cambia los estilos generales, sin tamaños o colores arbitrarios por fragmento de texto. La portada conserva su composición y tamaños propios para mantener su maquetación; sus fuentes, colores y área disponible sí reflejan los ajustes. Las cabeceras y pies son textos simples, sin imágenes ni campos complejos.

Los estilos de tabla/figura pueden configurarse y verse en la muestra; no hay inserción o edición de tablas, figuras, fórmulas, CSV, Excel ni gráficas. Esas herramientas pertenecen a la **fase 4, que no se ha iniciado**. Tampoco se incorporan bibliografía o índice paginado de fases posteriores.

Las pruebas cubren los documentos y recorridos descritos, no todas las combinaciones posibles ni documentos de cientos de páginas. Se mantienen los límites de 4 MB por copia/documento y estructura acotada. Las combinaciones con portada demasiado larga se rechazan. No se certifican otros sistemas operativos, Safari, un teléfono físico ni PDF/UA. Las copias descargadas siguen siendo necesarias ante borrado del almacenamiento del navegador. La biblioteca de estilos no se sincroniza entre dispositivos ni actualiza en tiempo real una pestaña ya abierta.
