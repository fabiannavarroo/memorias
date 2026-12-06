# Fase 4 · herramientas académicas

Estado: implementada y comprobada el **5 de diciembre de 2026**. Aplicación **0.4.0**. El trabajo se detiene antes de la fase 5.

## Resultado

El menú **Insertar**, en la barra del editor, añade fórmulas, tablas, imágenes y gráficas reales. Cada elemento conserva sus datos para volver a editarlo desde la hoja. Los bloques tienen acciones de subir, bajar, eliminar y arrastre; participan en deshacer/rehacer. Los controles no aparecen en la exportación.

### Fórmulas

Constructor visual con fracción, potencia, subíndice, raíz, sumatorio, integral, límite, derivada, vector, paréntesis y matriz 2 × 2. Campos con nombres, botones de símbolos griegos/operadores y previsualización KaTeX. Se puede sustituir la expresión por una estructura o añadir otra al final, elegir fórmula en línea o independiente y, opcionalmente, editar LaTeX.

Se guardan la expresión y, en una estructura visual simple, su tipo y campos para recuperarlos al editar. La estructura y su expresión deben ser consistentes. En expresiones compuestas o introducidas como LaTeX se conserva la expresión completa; no se ofrece un árbol visual de edición de cada subexpresión. Un error desactiva Guardar y no sustituye el elemento anterior. No hay cálculo simbólico.

### Tablas y datos

Cuadrícula visual con edición de celdas, adición/eliminación de filas y columnas, encabezado repetido, anchos porcentuales y alineación por columna, título y nota. Admite hasta 201 filas y doce columnas. Los textos, saltos internos y celdas vacías se conservan; las fórmulas de hoja de cálculo se guardan como texto y nunca se ejecutan.

Pegar celdas tabuladas de Excel/Sheets sobre el documento abre la confirmación de tabla. También se admite HTML de tabla sin celdas combinadas, limpiado en una plantilla DOM inerte. CSV/TSV se carga desde archivo UTF-8 o texto, con separador explícito (coma, punto y coma o tabulador), encabezado configurable y vista previa antes de sustituir la cuadrícula. Se admiten comillas dobles escapadas, campos con separador y saltos internos. Se rechazan comillas mal cerradas y filas irregulares sin reemplazar los datos existentes.

Las tablas mantienen los números como textos originales; la elección decimal y la conversión numérica pertenecen a la gráfica. No se combinan celdas: las tablas pegadas con combinaciones se rechazan con una explicación para descombinarlas antes.

### Imágenes

Carga PNG/JPEG/WebP local, ancho porcentual, alineación, texto alternativo y pie. Puede sustituirse la imagen conservando los otros campos, eliminarse y reordenarse. Se preserva la proporción. Se normaliza a PNG de hasta 1.000 píxeles por lado y 1 MB, a partir de archivos de hasta 5 MB y 25 megapíxeles. La copia del recurso se almacena dentro del documento y su archivo editable.

El proyecto completo se valida antes de insertar, incluido su límite de 4 MB. Todas las imágenes de una copia se decodifican antes de escribir en IndexedDB; un recurso dañado impide importar el documento completo. No se usan URLs remotas ni SVG proporcionado por el usuario.

### Gráficas

Líneas, barras y dispersión, con cuadrícula manual, importación CSV/Excel o copia de datos de una tabla del documento. Configuración de título, nombres/unidades de ejes, leyenda, colores por serie y escalas lineales o logarítmicas. Las escalas logarítmicas exigen datos positivos; X logarítmica solo se admite en dispersión.

Los datos originales se guardan como textos y se interpretan con el separador decimal elegido explícitamente. Los valores incompatibles se rechazan sin convertirlos silenciosamente. Las ausencias siguen siendo `null`: las líneas dejan huecos y las dispersiones omiten pares incompletos. No se inventan ceros ni valores.

Se admiten hasta 200 observaciones y cuatro series. Copiar de una tabla copia sus datos; no crea una relación viva. Los nombres/unidades completos de los ejes se muestran también como texto junto a la gráfica, porque el dibujo puede abreviar etiquetas largas. ECharts produce SVG vectorial local sin animaciones; no se rasteriza la gráfica al exportar.

## Persistencia y compatibilidad

El contenido conserva su árbol Tiptap. Los nodos `academicBlock` e `inlineFormula` contienen datos tipados, validados, con IDs estables; no almacenan HTML arbitrario. La presentación continúa separada. Cambiar plantilla, guardar, recargar, duplicar/copiar o reimportar conserva los elementos y sus datos.

El proyecto pasa a **esquema 5**, la copia a **formatVersion 4**. Se aceptan los proyectos/copias anteriores de fases 1–3 y se migran en memoria sin reescribirlos al abrir. IndexedDB mantiene su versión 3 y sus almacenes. Antes de la primera escritura de un documento de esquema 4 se respalda su registro crudo bajo `<id>:4`, sin sustituir los respaldos anteriores de esquemas 2 y 3. Se mantiene la transacción conjunta y el control de revisiones entre pestañas.

Los diálogos editan borradores. Al guardar se valida el elemento, el árbol nuevo y el tamaño total del proyecto antes de despachar el cambio. Cancelar o un error deja el contenido anterior intacto. Los cambios confirmados siguen la cola y el guardado automático existentes.

## Comprobación de guardado y funcionamiento

| Comprobación | Resultado |
| --- | --- |
| TypeScript estricto y compilación | Correctos |
| Pruebas unitarias | **29/29** |
| Navegador sobre versión compilada | **36/36**: 27 anteriores y nueve nuevas |
| Fórmulas | Creación visual, campos recuperados, edición, cambio a modo en línea, error y deshacer |
| Tablas | Archivo CSV, vista previa, celdas, filas/columnas, recarga y cambio posterior |
| Excel | Pegado tabulado con confirmación; fórmulas conservadas como texto |
| Imágenes | Carga, sustitución, tamaño/alineación, recuperación, copia y rechazo de recurso corrupto |
| Gráficas | Copia desde tabla, CSV con coma decimal, ausencia, ejes y cambio a dispersión tras recargar |
| Integridad | Comparación de todo el contenido antes/después de copia y cambio de tres plantillas |
| Estructura | Reordenar, eliminar y deshacer sin perder datos |
| Migración | Conservación de originales anteriores y lectura sin reescritura |
| Pantalla estrecha | Uso de tabla a 390 px sin desbordamiento de la página |
| Red | Los recorridos de exportación bloquean las peticiones ajenas a loopback; no hubo peticiones externas |
| Dependencias | Ningún paquete añadido/actualizado; auditorías completa y de producción con cero avisos conocidos |

## Comprobación de exportación PDF

**629/629 comprobaciones** en tres documentos académicos y una tabla ancha adicional. Los principales tienen 6, 7 y 7 páginas, respectivamente, y contienen:

- Fórmula en línea y una integral independiente con fracción.
- Tabla de 85 filas de datos, encabezados repetidos en cada página, una celda vacía y texto `=SUMA(A1:A2)` sin ejecutar.
- Imagen PNG local con pie.
- Gráficas de líneas, barras y dispersión, con dos series y datos ausentes.
- Un marcador final para comprobar que no se pierde el cierre.

La tabla ancha de prueba tiene doce columnas y quince filas de datos: se verifican sus **180 celdas**, orientación A4 horizontal y caracteres dentro del papel. Se guarda como ensayo temporal en `tmp/pdfs/fase-4/tabla-ancha.pdf`.

Las comprobaciones de los ejemplos principales cubren cada fila exactamente una vez, encabezados, pies de figura, tres títulos de gráfica, número de imágenes, curvas vectoriales, A4, numeración, glifos dentro del papel y fuentes incrustadas, incluidas las de KaTeX. Se mantienen además **153/153** comprobaciones de personalización de fase 3 y **294/294** de las nueve combinaciones de fase 2.

Se renderizaron y revisaron las veinte páginas de los ejemplos principales, con revisión ampliada de fórmulas, tablas continuadas, imagen y gráficas. También se revisaron la tabla ancha y las capturas del editor y móvil. No se observaron recortes ni solapamientos en los documentos de prueba. Esto no certifica cualquier combinación posible ni un corpus de cientos de páginas.

El servicio usa CSS/fuentes de KaTeX incrustados y SVG generado con ECharts. Conserva contexto sin red y JavaScript desactivado. Además de ancho y portada, mide el alto de filas (incluido su encabezado) y figuras. Si una fila o figura no cabe, devuelve un error explicativo y conserva el documento; la suite prueba una fila excesiva para verificar ese rechazo.

## Archivos

- `src/academic/data.ts`, `formulas.ts`, `delimited.ts`, `render.ts`: contratos, estructuras, CSV/TSV y representación compartida.
- `src/ui/AcademicDialog.tsx`, `DataGrid.tsx`: edición visual, importación y previsualización.
- `src/editor/academic.tsx`, `extensions.ts`, `src/ui/TextEditor.tsx`: nodos, acciones e integración de pegado.
- `src/domain/project.ts`, `src/transfer/backup.ts`, `src/persistence/repository.ts`: esquema y respaldo de migración.
- `src/ui/Dashboard.tsx`, `src/transfer/logo.ts`: verificación de recursos antes de importar.
- `src/pdf/rich-text.ts`, `server/pdf.ts`, `src/main.tsx`, CSS documental/interfaz: render, fuentes y controles de maquetación.
- `tests/academic.test.ts`, `academic-fixture.ts`, `tests/e2e/academic.spec.ts` y dos PNG de ensayo: pruebas propias. Se adaptan las expectativas de esquema y mensajes de las pruebas anteriores.
- `scripts/inspect_phase4_pdf.py`, `render_academic_review.py`: validación y revisión reproducibles.

Salidas finales:

- `output/pdf/fase-4-academica-clasica.pdf`.
- `output/pdf/fase-4-tecnica-minimalista.pdf`.
- `output/pdf/fase-4-academica-moderna.pdf`.
- `output/pdf/validacion-fase-4.json` y `fase-4-revision.png`.
- `output/pdf/fase-4-editor.png`, `fase-4-movil.png`.

Los datos e imágenes son ficticios, creados expresamente para probar. El original `memoria_borrador.pdf` no se modifica ni mueve; conserva SHA-256 `f20711cf1133179c6b8757c91a0828519440d78db7706f07a010e5b19d77022c`. No se hicieron commits, despliegues ni contrataciones.

## Cómo probarlo

```sh
npm run build
npm start
```

Abre `http://127.0.0.1:4173`, crea o recupera un documento y usa Insertar. Guarda una fórmula, una tabla, una imagen y una gráfica; recarga y abre sus botones Editar. Guarda una copia, impórtala y comprueba su PDF. Tras actualizar, reinicia el servidor y recarga las pestañas en la dirección habitual.

```sh
npm test
npm run build
npm run test:e2e:production
npm run pdf:validate:academic
npm run pdf:validate:styles
npm run pdf:validate:templates
python3 scripts/render_academic_review.py
```

Las validaciones y el mosaico necesitan el entorno Python/Poppler de calidad descrito en README. La aplicación y la generación PDF siguen siendo TypeScript/Node locales y no necesitan Python. Las pruebas usan el puerto 4174 y perfiles aislados.

La versión compilada 0.4.0 quedó arrancada en `http://127.0.0.1:4173`. Una comprobación final con un contexto aislado del navegador confirmó la importación, los siete elementos académicos y una exportación PDF real, sin errores de ejecución ni peticiones externas, sin acceder a la biblioteca del perfil del usuario. La revisión de interfaz situó las acciones antes de cada bloque para poder editar tablas largas sin desplazarse hasta su final; los nueve recorridos académicos se repitieron correctamente tras ese ajuste visual.

## Límites y parada

No se combinan celdas ni se evalúan fórmulas de hoja de cálculo. La edición de tablas e imágenes se realiza en su diálogo contextual. El constructor de fórmulas cubre las estructuras enumeradas; no es un sistema algebraico ni un editor visual completo de árboles matemáticos compuestos. Las imágenes se normalizan a 1.000 px: conserva aparte tus originales si necesitas resoluciones mayores.

Las gráficas usan las familias locales y los tipos descritos, hasta cuatro series; no hay vinculación viva con tablas ni cálculo estadístico. Se mantiene el límite total de 4 MB y los límites estructurales. La compilación informa de un módulo matemático/gráfico de aproximadamente 787 kB minificado, separado del panel inicial; no se ocultó ese aviso.

No se ha iniciado la **fase 5**: no hay bibliografía, referencias cruzadas, numeración automática de figuras/tablas, índice con páginas ni las funciones avanzadas correspondientes. No se certifican otros sistemas operativos, Safari, móvil físico ni PDF/UA. Las copias descargadas siguen siendo necesarias frente al borrado del almacenamiento del navegador.
