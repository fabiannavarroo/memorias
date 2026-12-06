# Fase 5 · bibliografía, referencias e índice paginado

Estado: implementada y comprobada el **5 de diciembre de 2026**. Aplicación **0.5.0**. El trabajo se detiene antes de la fase 6.

## Resultado

El panel **Bibliografía e índice** permite reunir fuentes manuales, decidir su orden, activar numeración de figuras/tablas y apartados, incluir bibliografía al final e índice tras portada y establecer un límite orientativo de páginas. El menú Insertar añade citas bibliográficas y referencias cruzadas al texto.

### Bibliografía y citas

Fichas con autor, título, año, editorial/publicación, URL y DOI; solo el título es obligatorio. Se pueden crear, editar, reorganizar y eliminar. Se utiliza un estilo numérico propio de Memorias, sin afirmar compatibilidad APA o IEEE. Los enlaces no se consultan automáticamente ni se inventan metadatos de fuentes.

Las citas muestran `[1]`, `[2]`… y admiten localizador, por ejemplo `[1, p. 12]`. Guardan el ID de la ficha y el localizador, no el número visible. Al reordenar la lista se actualizan las citas y la bibliografía. No se elimina una ficha que aún esté citada: primero hay que quitar o cambiar esas citas. La bibliografía final enlaza URL y DOI y las citas enlazan su entrada cuando la sección está incluida.

### Referencias cruzadas y numeración

Las referencias enlazan títulos, tablas, imágenes y gráficas por su ID estable. Los números de tablas forman una secuencia y las imágenes/gráficas comparten la secuencia Figura. Se recalculan según el orden del documento, sin sustituir el texto de títulos o pies. Al mover una figura se conserva el destino de sus referencias y cambia la etiqueta mostrada.

Los documentos nuevos activan la numeración de figuras/tablas. Los de fases anteriores conservan su formato hasta activar esa opción. La numeración jerárquica de apartados es opcional; usa títulos de niveles 1–3 y también se deriva, sin borrar números manuales que el usuario hubiera escrito.

Una referencia cuyo destino se elimina queda identificada en la hoja. Se puede guardar el documento en ese estado, pero no exportar un PDF con un enlace roto o un número antiguo. Seleccionar el token permite editarlo y escoger otro destino, eliminarlo o deshacer el borrado original. Las pruebas verifican también esa reparación y la exportación posterior.

### Índice y vista previa

El índice se genera con los títulos estructurados y su jerarquía, con profundidad configurable de uno a tres niveles. Incluye la bibliografía cuando se muestra. La lista rápida de edición no contiene números estimados.

El PDF se compone primero con una columna reservada para sus páginas. El servicio lee los destinos nombrados del propio PDF, obtiene sus páginas reales y calcula la etiqueta según la numeración elegida. Inserta esas etiquetas, vuelve a imprimir y lee de nuevo los destinos. Solo entrega el resultado cuando los números coinciden; si no se estabilizan tras seis pasadas, devuelve un error explicativo. Los enlaces internos y el esquema PDF se conservan. No se calcula la página a partir del alto de pantalla ni del número de palabras.

El índice cuenta dentro de la numeración del documento. Los ejemplos comienzan en 7 para comprobar que no se usa el número físico de hoja por error: en el ejemplo breve, el índice está en la página impresa 7 y la primera sección en la 8; en el largo, el índice ocupa las páginas impresas 7–9 y el cuerpo comienza en la 10.

La vista previa muestra el PDF final y su número real de páginas. El límite orientativo (1–500) genera un aviso si se supera, sin impedir la descarga. El recuento anterior se retira al editar. Se comprueba también que las entradas individuales del índice y la bibliografía caben en el alto disponible; las demasiado extensas se rechazan con explicación.

## Persistencia y compatibilidad

El proyecto pasa a **esquema 6** y la copia a **formatVersion 5**. Las fichas y opciones son parte del documento. Se incorporan los nodos en línea `citation` y `crossReference`, con identificadores y localizador. Los números, el índice y la bibliografía renderizada se regeneran a partir de esos datos; no se guardan etiquetas obsoletas ni páginas estimadas.

Se leen las copias/proyectos de esquemas 2–5 sin reescribir los registros al abrir. En la primera escritura de un documento de esquema 5, su versión original se conserva bajo `<id>:5`, en la misma transacción que el nuevo registro y sin sustituir respaldos anteriores. IndexedDB continúa en versión 3 y con los mismos almacenes. Se mantiene la cola de guardado y la protección frente a revisiones concurrentes.

La copia editable incluye fichas, opciones, referencias y todos los datos académicos previos. Importar crea otro ID de documento, conservando las relaciones internas de sus bloques y fichas. Se comprueba que la copia importada es realmente otro registro y no solo que se vuelva a abrir el original.

## Comprobación de guardado y funcionamiento

| Comprobación | Resultado |
| --- | --- |
| TypeScript estricto y compilación | Correctos |
| Pruebas unitarias | **34/34** |
| Navegador sobre versión compilada | **44/44**, incluidas las 36 anteriores y ocho nuevas |
| Bibliografía | Crear fichas, citar, reorganizar, recuperar y bloquear el borrado de una ficha citada |
| Numeración | Actualización de figuras, tablas, apartados y referencias por ID |
| Integridad | Comparación de contenido y configuración tras guardar, recargar, copiar e importar |
| Referencias rotas | Señalización, rechazo de PDF, deshacer y reparación antes de exportar |
| Edición de citas | Cambio de ficha y localizador con actualización inmediata |
| Validación | URLs, DOI, IDs duplicados, límites y opciones no compatibles |
| Pantalla estrecha | Uso del panel a 390 px sin desbordamiento de la página |
| Sin servicios externos | Exportación con peticiones externas bloqueadas, sin intentos de carga remota |
| Dependencias | Auditorías completa y de producción con cero avisos conocidos |

## Comprobación de PDF

**801/801 comprobaciones independientes** con Python de calidad, sobre tres plantillas, un documento largo y su variante horizontal. Se verifican:

- Cada etiqueta del índice contra la página de su destino real dentro del PDF, incluidas entradas partidas en varias líneas y un índice que ocupa varias páginas.
- Existencia de destinos y enlaces internos de citas, referencias e índice.
- Bibliografía, localizador de cita, enlace URL y DOI.
- Cinco figuras y dos tablas numeradas, sin cambiar sus datos.
- Marcador final íntegro, A4 y orientación, numeración correlativa y portada sin número.
- Glifos dentro del papel y fuentes incrustadas.

Los tres ejemplos principales tienen **siete páginas cada uno**. El documento largo tiene **21 páginas**, con 75 apartados adicionales y un índice de tres páginas. La variante A4 horizontal tiene **27 páginas** y se guarda como prueba temporal; el servicio recalcula su índice en lugar de reutilizar las páginas verticales.

Se mantienen además **629/629** comprobaciones académicas de fase 4, **153/153** de personalización de fase 3 y **294/294** de plantillas de fase 2. La comprobación de pies de imagen de la regresión se adapta a saltos de línea: añadir un prefijo automático puede envolver el mismo texto sin perderlo.

Se renderizaron y revisaron las 42 páginas de los cuatro ejemplos principales mediante mosaicos, con revisión ampliada de índice y bibliografía, además de capturas del editor y móvil. La comprobación horizontal valida sus 27 páginas y todos los destinos del índice. No se observaron recortes ni solapamientos en los ejemplos revisados. No se certifica cualquier combinación posible ni documentos arbitrariamente extensos.

## Implementación y archivos

- `src/scholarly/model.ts`: contrato, validación, destinos, numeración, usos y diagnósticos.
- `src/scholarly/render.ts`: citas, enlaces, bibliografía e índice.
- `src/editor/references.tsx`: nodos en línea, edición y decoración de numeración de apartados.
- `src/ui/ScholarlyContext.ts`, `ScholarlyPanel.tsx`, `ReferenceDialog.tsx`: estado derivado y controles.
- `src/ui/Workspace.tsx`, `TextEditor.tsx`, `src/editor/academic.tsx`, `src/academic/render.ts`: integración y actualización de etiquetas.
- `src/domain/project.ts`, `document.ts`, `src/transfer/backup.ts`, `src/persistence/repository.ts`: evolución compatible y respaldo.
- `src/pdf/project-document.ts`, `render.ts`, `rich-text.ts`, `server/pdf-pages.ts`, `server/pdf.ts`, `server/index.ts`: composición, lectura real de destinos, estabilización y recuento.
- `src/ui/pdf-client.ts`, CSS de documento/interfaz: vista previa, avisos y maquetación.
- `tests/scholarly.test.ts`, `scholarly-fixture.ts`, `tests/e2e/scholarly.spec.ts`: pruebas nuevas. Las pruebas de migración anteriores se adaptan al esquema actual, sin introducir campos nuevos en sus registros históricos.
- `scripts/inspect_phase5_pdf.py`, `render_scholarly_review.py`: validación y revisión reproducibles.

Se añade **pdf-lib 1.17.1, MIT**, exclusivamente al servicio Node, tras consultar la versión publicada, documentación oficial y licencia. Se utiliza para leer, no para modificar ni volver a guardar el PDF de Chromium. Se conservan sus avisos y los de las dependencias transitivas. El inventario actualizado tiene 198 entradas, sin paquetes de licencia desconocida. No se actualizaron las versiones anteriores de otros paquetes.

## Salidas

- `output/pdf/fase-5-academica-clasica.pdf`.
- `output/pdf/fase-5-tecnica-minimalista.pdf`.
- `output/pdf/fase-5-academica-moderna.pdf`.
- `output/pdf/fase-5-indice-largo.pdf`.
- `output/pdf/validacion-fase-5.json`.
- Mosaicos `output/pdf/fase-5-revision-*.png` y capturas `fase-5-editor.png`, `fase-5-movil.png`.

Las variantes horizontal y de referencias reparadas son pruebas temporales en `tmp/pdfs/fase-5`. Los ejemplos contienen fuentes, personas, DOI, imágenes y datos expresamente ficticios. El original `memoria_borrador.pdf` no se mueve ni modifica y conserva el SHA-256 `f20711cf1133179c6b8757c91a0828519440d78db7706f07a010e5b19d77022c`. No se hicieron commits, despliegues ni contrataciones.

## Cómo probarlo

```sh
npm run build
npm start
```

Abre o recarga `http://127.0.0.1:4173`. Añade fichas en Bibliografía e índice; inserta citas y referencias desde Insertar; activa numeración e índice, cambia el orden de las fichas y de una figura y recarga para comprobar su recuperación. Genera Vista previa y comprueba sus páginas y enlaces. Tras actualizar, reinicia el servidor y recarga las pestañas en la misma dirección.

```sh
npm test
npm run build
npm run test:e2e:production
npm run pdf:validate:references
npm run pdf:validate:academic
npm run pdf:validate:styles
npm run pdf:validate:templates
python3 scripts/render_scholarly_review.py
```

La aplicación, la lectura de destinos y la exportación son Node/TypeScript locales. Python, Pillow y Poppler se utilizan solo en la inspección de calidad. Las pruebas usan el puerto 4174 y perfiles aislados.

La versión compilada 0.5.0 quedó arrancada en `http://127.0.0.1:4173`. Una comprobación final con un contexto aislado del navegador confirmó la importación completa y la descarga de un PDF de siete páginas, con el primer apartado en la hoja física 3 y su etiqueta impresa 8. No hubo errores de ejecución ni peticiones externas y no se accedió a la biblioteca del perfil del usuario.

## Límites y parada

Bibliografía numérica propia, hasta 200 fichas manuales; sin APA/IEEE, BibTeX/RIS, búsqueda DOI ni referencias entre documentos. Las figuras y tablas se numeran en una secuencia global, no por capítulos. El índice incluye títulos de niveles 1–3 y bibliografía, sin índices separados de figuras/tablas ni numeración romana para preliminares. La hoja es continua y no representa páginas estimadas.

Se mantienen 4 MB por proyecto/copia y los límites estructurales. El límite de páginas es un aviso orientativo, no una certificación de extensiones de 500 páginas. La estabilización está acotada y un fallo no entrega un índice incorrecto. Se mantienen los controles de desbordamiento anteriores. La compilación conserva un aviso de tamaño del módulo matemático/gráfico, independiente del nuevo lector de PDF del servidor.

No se ha iniciado la **fase 6**. No se certifican otros sistemas operativos, Safari, un móvil físico ni PDF/UA. Las copias descargadas siguen siendo necesarias ante borrado del almacenamiento del navegador.
