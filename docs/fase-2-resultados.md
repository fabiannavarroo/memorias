# Fase 2 · universidades, portadas y plantillas

Estado: implementada el 17 de noviembre de 2026 y cierre revalidado el **5 de diciembre de 2026**. El trabajo se detiene antes de la fase 3.

## Resultado

La aplicación permite elegir UC3M, UPM, UCM, UAM, URJC o UAH, además de introducir cualquier institución mediante nombre propio. Universidad, plantilla y portada son elecciones independientes. No se impone NIA ni ningún campo administrativo específico.

| Plantilla           | Presentación del contenido                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| Académica clásica   | Libertinus Serif, azul marino, texto justificado y márgenes amplios, siguiendo la referencia de fase 0 |
| Técnica minimalista | Source Sans 3, títulos grafito, cuerpo sans serif y alineación izquierda predeterminada                |
| Académica moderna   | Cuerpo serif, títulos Source Sans 3 verdes y separadores discretos                                     |

Las portadas **Clásica centrada**, **Minimalista** y **Moderna** se combinan con cualquiera de las plantillas e instituciones. Los presets incluyen medidas y estilos predeterminados; no se han añadido los personalizadores libres de color, fuente o márgenes de fase 3.

La creación ofrece los selectores dentro de «Universidad, plantilla y portada». Los documentos existentes usan el panel «Universidad y diseño». La hoja de escritura y las miniaturas reflejan la plantilla. La vista PDF conserva su papel de previsualización paginada real.

Se añaden campos opcionales de titulación, asignatura, identificador de estudiante, grupo y curso académico. Se permite cargar, sustituir o quitar un logotipo local autorizado; se conserva en IndexedDB, copias y PDF. No se incluyen escudos descargados ni se atribuye aprobación oficial a los diseños.

## Conservación del contenido

El cambio de plantilla modifica únicamente `presentation.templateId`. El cambio de portada modifica solo `presentation.coverId`. La elección de universidad modifica su ID y nombre; no cambia autores, logo, presentación ni texto.

El contenido enriquecido no se regenera y el editor no se desmonta al cambiar diseño. Se conservan encabezados, IDs, texto, negrita, cursiva, subrayado, enlaces, listas, citas, código y saltos. La alineación explícita que el usuario aplicó al texto tiene prioridad frente a la alineación por defecto del preset.

Se verificaron las **54 combinaciones** (6 × 3 × 3) en pruebas de datos, comparando todo el árbol de contenido y las copias reimportadas. En el navegador se cambiaron las tres plantillas y portadas, las seis universidades, se comprobó el registro guardado, se recargó y se continuó editando.

## Migración y protección de trabajos anteriores

El modelo pasa de esquema 2 a **esquema 3**. Los documentos antiguos se validan y migran en memoria con estilo clásico, portada centrada, institución de nombre propio, campos nuevos vacíos y logo nulo. Conservan ID, revisión, fechas, datos anteriores y contenido. No se reescriben registros simplemente por abrir la aplicación.

La base IndexedDB pasa a versión 2 para añadir `legacyBackups`. En la primera modificación de un registro antiguo, una transacción conserva el registro crudo anterior antes de escribir el nuevo esquema. El respaldo se hace una sola vez y comparte la transacción con el documento: un error no deja una migración a medias. El control de revisiones entre pestañas se mantiene.

Las copias nuevas usan `formatVersion: 2`; también se aceptan las copias antiguas de versión 1/esquema 2. La importación siempre crea otro documento. El respaldo interno es técnico: no se ha implementado una interfaz de historial de versiones.

## Logos y privacidad

Se aceptan archivos locales PNG, JPEG o WebP de hasta 5 MB y 25 megapíxeles. Se decodifican y normalizan a PNG de hasta 1.000 píxeles por lado y 1 MB, manteniendo proporciones. Antes de modificar el borrador se valida también el tamaño total del proyecto.

El formato almacenado permite solo PNG local con firma y dimensiones válidas. Una copia con logo se decodifica completamente antes de escribir en IndexedDB. El servicio PDF vuelve a comprobar que la imagen se carga correctamente. Se rechazan SVG, URLs, archivos manipulados y copias con un logo ilegible; esos errores no sustituyen documentos existentes.

No se descargan logos institucionales ni fuentes al trabajar. Source Sans 3 y Libertinus están empaquetadas con sus licencias. El logo de los PDF de prueba es una «M / LOGO DE PRUEBA» creada para el ensayo, ajena a las universidades. Los datos personales y académicos son ficticios; no se ha copiado contenido de `memoria_borrador.pdf`.

## Archivos principales

| Archivos                                                                                                                                        | Función                                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `src/institutions/catalog.ts`                                                                                                                   | Seis universidades, IDs estables y fuentes nominales, extensibles sin duplicar componentes     |
| `src/templates/catalog.ts`, `selection.ts`                                                                                                      | Tres presets, tres portadas y transformaciones que conservan el contenido                      |
| `src/templates/document.css`                                                                                                                    | Reglas documentales compartidas por edición, miniaturas e impresión                            |
| `src/domain/project.ts`, `logo.ts`                                                                                                              | Esquema 3, compatibilidad anterior y validación de presentación y recursos                     |
| `src/persistence/repository.ts`                                                                                                                 | Actualización de IndexedDB y respaldo transaccional del registro anterior                      |
| `src/transfer/backup.ts`, `logo.ts`                                                                                                             | Copias de dos versiones, normalización y decodificación de logos                               |
| `src/ui/AppearancePicker.tsx`, `InstitutionField.tsx`, `DesignPanel.tsx`                                                                        | Selección accesible y panel contextual                                                         |
| `src/ui/DocumentDialog.tsx`, `Dashboard.tsx`, `Workspace.tsx`, `CoverPanel.tsx`, `DocumentCard.tsx`, `TextEditor.tsx`, `styles.css`, `main.tsx` | Integración en creación, edición, miniaturas, datos y fuentes                                  |
| `src/pdf/cover.ts`, `project-document.ts`, `render.ts`, `src/domain/document.ts`, `server/pdf.ts`                                               | Composición de portada, presets, fuentes incrustadas y verificación de imagen y desbordamiento |
| `tests/templates.test.ts`, `tests/phase2-fixture.ts`, `tests/e2e/templates.spec.ts`                                                             | Combinaciones, conservación, migración, recursos y pruebas PDF                                 |
| `scripts/inspect_phase2_pdf.py`                                                                                                                 | Comprobación de nueve combinaciones de impresión                                               |
| `README.md`, `docs/arquitectura.md`, `licencias.md`, auditorías, inventario y sistema visual                                                    | Uso, decisiones, límites y licencias actualizados                                              |

No se han hecho commits, despliegues ni contrataciones. El original de referencia sigue en su ubicación y conserva el SHA-256 `f20711cf1133179c6b8757c91a0828519440d78db7706f07a010e5b19d77022c`.

## Verificación

| Prueba                                     | Resultado                                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| TypeScript estricto                        | Sin errores                                                                                      |
| Pruebas unitarias                          | **16/16**; mantienen las de fases anteriores y añaden combinaciones, migración y recursos        |
| Compilación Vite                           | Correcta; editor y biblioteca continúan separados                                                |
| Navegador sobre la versión compilada       | **21/21** recorridos: 15 de regresión y 6 de fase 2                                              |
| PDFs plantilla/portada                     | **294/294** comprobaciones en **9 combinaciones**                                                |
| Regresión de maquetación técnica de fase 0 | **124/124**, ocho páginas                                                                        |
| Revisión visual                            | Tres portadas, páginas de contenido y cierre, panel, editor y pantalla estrecha                  |
| Dependencias de producción                 | Cero avisos conocidos en la auditoría guardada                                                   |
| Auditoría completa                         | Cero avisos conocidos el 5 de diciembre; revisión histórica de noviembre en licencias |

Los seis recorridos nuevos verifican creación con selectores; conservación y continuidad de edición; logo, copias, exportación y ausencia de peticiones externas; importación de copias de fase 1; rechazo de logos/copias dañados; y uso a 390 px de ancho sin desbordamiento horizontal.

Las tres exportaciones principales se descargaron desde la interfaz. Se generaron otras seis combinaciones mediante el mismo servicio local. Cada PDF tiene cuatro páginas: portada, dos páginas de contenido y una página de cierre provocada por el salto explícito. La página final corta es intencionada.

La validación comprueba datos de portada, diez párrafos exactamente una vez, estructura y caracteres, saltos, marcador final, logo en portada, enlace, A4, numeración desde 1, fuentes incrustadas, familias correspondientes y glifos dentro del papel. Se mantienen texto seleccionable y recursos vectoriales de texto; las páginas no se rasterizan.

Los archivos principales son:

- `output/pdf/fase-2-academica-clasica.pdf`.
- `output/pdf/fase-2-tecnica-minimalista.pdf`.
- `output/pdf/fase-2-academica-moderna.pdf`.
- `output/pdf/validacion-fase-2.json`: resultados mecánicos de las nueve combinaciones.
- `output/pdf/fase-2-revision.png`: mosaico de las doce páginas de los tres ejemplos principales.
- Capturas del editor y panel de cada estilo y de pantalla estrecha junto a los PDF.

Las otras seis combinaciones son pruebas temporales en `tmp/pdfs/fase-2-matrix`, regeneradas por la suite. No sustituyen a documentos del usuario.

## Revalidación de cierre · 5 de diciembre de 2026

Se restauraron las dependencias ausentes con `npm ci`, manteniendo las versiones fijadas. Se repitieron la compilación con TypeScript estricto, las 16 pruebas unitarias, los 21 recorridos de navegador y las 294 comprobaciones de PDF, todos correctos. Las tres exportaciones y el mosaico de sus doce páginas se regeneraron y revisaron visualmente, sin recortes ni solapamientos.

La aplicación compilada quedó arrancada en `http://127.0.0.1:4173`. Una comprobación adicional con un contexto de navegador aislado confirmó el diálogo de creación y las seis universidades, sin errores de ejecución ni peticiones externas. El SHA-256 del documento original permanece intacto. Las auditorías completa y de producción regeneradas devuelven cero avisos conocidos. No se ha iniciado la fase 3.

## Ajustes encontrados durante la prueba

- La alineación de plantilla se expresa como valor predeterminado; se conservan las alineaciones manuales existentes para evitar alterar formato del contenido.
- Se impide que los grupos flexibles de portada encojan y se solapen cuando sus datos son extensos. Si no caben, la exportación devuelve un error en lugar de recortar.
- La copia con un PNG de firma correcta pero imagen corrupta se decodifica antes de escribir, por lo que no deja documentos importados a medias.
- La carga de un logo toma el último borrador tras decodificar y no aplica resultados de un panel cerrado, evitando reemplazar cambios recientes durante la operación.
- Las pruebas esperan la confirmación de guardado antes de recargar. Para comparar muchas elecciones seguidas leen los registros confirmados, evitando el límite del navegador a descargas automáticas rápidas; las copias se prueban además mediante descargas e importaciones reales.

## Cómo probarlo

```sh
npm run build
npm start
```

Abre [Memorias local](http://127.0.0.1:4173), crea un documento, despliega el selector de diseño y elige universidad, plantilla y portada. Escribe, abre «Universidad y diseño», cambia varias veces la plantilla y espera «Guardado en este dispositivo». Recarga, descarga/importa una copia y comprueba el PDF. Para un documento existente, accede directamente a ese panel.

Para reproducir comprobaciones sin tocar la biblioteca del puerto 4173:

```sh
npm test
npm run build
npm run test:e2e:production
npm run pdf:validate:templates
```

La última orden necesita el entorno Python de calidad explicado en el README. La aplicación y la generación PDF no necesitan Python.

## Límites y siguiente fase

Los logos institucionales no están incluidos ni se declara aprobación oficial de los diseños. Se pueden cargar recursos propios autorizados. La universidad no impone colores, fuentes ni identificadores administrativos.

No se han añadido editores libres de colores, fuentes, tamaños, interlineados, márgenes, cabeceras o numeración, ni guardado de estilos personalizados: corresponden a la **fase 3**. Tampoco se anticipan tablas, fórmulas visuales, imágenes en el cuerpo, gráficas, bibliografía ni índice, previstos para fases posteriores.

Se mantiene el límite de 4 MB por proyecto/copia y los límites de nodos y texto. Un logo añade tamaño al archivo. Los presets y portadas se han probado con los documentos descritos, no con cualquier longitud posible de datos. Las portadas demasiado extensas se rechazan con explicación. El respaldo de migración no ofrece historial en interfaz; las copias descargadas siguen siendo necesarias para protegerse frente al borrado de datos del navegador.

Entorno comprobado: macOS, Node 24 y Chromium de Playwright, incluyendo una ventana estrecha. No se certifican otros sistemas operativos, un dispositivo móvil físico ni PDF/UA. La siguiente fase solo se iniciará tras una nueva confirmación del usuario.
