# Memorias · editor académico local

**Versión 0.8.0: PDF también desde la web.** Aplicación gratuita en español para crear, editar, guardar, recuperar y exportar documentos académicos desde este ordenador. No utiliza cuentas, servicios de IA, almacenamiento en la nube ni claves de API.

Incluye una biblioteca de documentos, editor visual React/Tiptap, guardado automático en IndexedDB, papelera recuperable, copias editables y PDF A4 generado en el navegador o con Chromium local. Incluye las seis universidades públicas de Madrid, tres portadas, tres plantillas académicas y personalización visual de estilos independiente del contenido. Añade fórmulas visuales, tablas, CSV/Excel, imágenes locales, gráficas editables, bibliografía, referencias cruzadas e índice paginado.

## Web y descargas

- **[Abrir Memorias en GitHub Pages](https://fabiannavarroo.github.io/memorias/)**: edición, guardado, vista previa y descarga PDF en tu navegador, sin instalar nada.
- **[Descargar la aplicación local](https://github.com/fabiannavarroo/memorias/releases/latest)**: incluye el servicio de exportación PDF con Chromium.

En la web, pulsa **Vista previa** o **Exportar PDF**. El PDF se genera en tu dispositivo, sin cuentas, APIs ni servicios de pago. La primera generación descarga el motor y las fuentes desde el mismo sitio. El contenido no se envía a GitHub. La aplicación local sigue disponible como alternativa; ambas bibliotecas son independientes. Los motores pueden repartir el contenido en páginas distintas y cada uno calcula su propio índice real. [Detalles y pruebas del PDF web](docs/pdf-en-navegador.md).

[Publicación y comprobaciones](docs/publicacion.md).

## Abrir la aplicación

Con el servidor arrancado, abre **[Memorias en este ordenador](http://127.0.0.1:4173)**.

Usa siempre la misma dirección, navegador y perfil. Los documentos pertenecen al almacenamiento de ese navegador: cambiar de puerto, usar otro perfil o abrir una ventana privada puede mostrar una biblioteca diferente. La aplicación no borra documentos automáticamente ni vacía la papelera.

## Instalar y arrancar

Descarga o copia el paquete local `release/memorias-local-0.8.0.tar.gz`, extrae **toda la carpeta** y abre una terminal dentro. Requiere Node.js 24 o superior y npm:

```sh
npm ci --omit=dev
npm run setup:browser
npm run doctor
npm start
```

La instalación inicial descarga dependencias y Chromium. Después el uso es local y no requiere Internet. Abre [http://127.0.0.1:4173](http://127.0.0.1:4173) y mantén la terminal abierta. Ctrl+C detiene el servidor; para volver a usarlo basta `npm start` desde esa carpeta.

El paquete ya incluye cliente y servidor compilados y no requiere herramientas de desarrollo. No incluye Node.js, Chromium, `node_modules` ni documentos personales. No es un instalador autónomo para doble clic. Conserva todas las carpetas y los avisos de terceros.

[Instalación, actualización y problemas habituales](docs/instalacion.md) · [Manual de uso](docs/manual-de-uso.md) · [Desarrollo y distribución](docs/desarrollo.md) · [Licencias](docs/licencias.md).

Para trabajar desde el código fuente:

```sh
npm ci
npm run setup:browser
npm run build
npm run doctor
npm start
```

`npm run dev` inicia el entorno de desarrollo; `npm run dist:local` crea el paquete y su checksum; `npm run test:distribution` comprueba una instalación limpia extraída. Los detalles están en las guías enlazadas. Las pruebas de esta fase se documentan en [fase-7-resultados.md](docs/fase-7-resultados.md).

## Crear y escribir

1. Pulsa **Crear documento** e introduce un título. Autor e institución son opcionales.
2. Escribe directamente en la hoja central. No necesitas Markdown ni código.
3. Usa la barra para títulos, negrita, cursiva, subrayado, listas, alineación y enlaces. **Más herramientas** incluye cita textual, código, tachado y salto de página.
4. Los títulos aparecen en el esquema lateral. Pulsa un apartado para situarte en él o **Añadir apartado** para crear otro.
5. **Portada** permite cambiar institución, facultad, autores, tutor, subtítulo y fecha. El nombre de documento se edita en la barra superior y también es su título de portada.

Los datos de institución pueden elegirse del catálogo o introducirse como nombre propio. Las portadas son diseños personalizables de Memorias y no se presentan como formatos oficiales.

## Universidad, portada y plantilla

Al crear un documento, despliega **Universidad, plantilla y portada** para elegir el diseño inicial. También puedes hacerlo después desde **Universidad y diseño**, en la barra sobre el editor.

- **Universidades:** UC3M, UPM, UCM, UAM, URJC y UAH. La opción «Otra institución / nombre propio» conserva el uso con cualquier centro.
- **Plantillas:** Académica clásica (serif y azul), Técnica minimalista (sans serif y grafito) y Académica moderna (cuerpo serif, títulos sans serif y verde).
- **Portadas:** Clásica centrada, Minimalista y Moderna. Puedes combinar cualquiera con cualquier plantilla y universidad.

Cambiar estas elecciones conserva el texto, sus formatos, títulos, listas, enlaces, citas, código y saltos de página. La alineación aplicada manualmente al texto también se conserva. Los cambios se guardan automáticamente y se incluyen en las copias editables. Las miniaturas y la hoja de escritura reflejan el estilo; pulsa **Vista previa** para comprobar las páginas reales.

**Portada** permite introducir también titulación, asignatura, identificador de estudiante, grupo y curso académico. Ningún campo administrativo se impone como obligatorio. Si editas manualmente el nombre de la institución, pasa a la opción de nombre propio.

## Personalizar el documento

Pulsa **Personalizar** sobre la hoja. Las secciones plegables permiten ajustar:

- **Colores:** once destinos independientes, seis paletas, selector visual y código hexadecimal.
- **Tipografía y espaciado:** fuentes del cuerpo, títulos, tablas y pies de figura; tamaños, interlineado, separación de párrafos/apartados, sangría y alineación predeterminada.
- **Página y márgenes:** A4 vertical u horizontal y cuatro márgenes independientes.
- **Cabeceras, pies y numeración:** textos propios o automáticos, visibilidad, posición del número, número inicial y portada sin número.
- **Estilo de tablas y figuras:** muestra académica, cuadrícula o filas alternas, con colores y fuentes configurables. La muestra no se añade al contenido. Usa Insertar para crear tablas, imágenes y gráficas reales.

La hoja muestra los cambios de estilo rápidamente; es una vista de escritura continua. **Vista previa** genera el PDF paginado real, incluidas cabeceras, pies y números. Algunos ajustes pueden cambiar el número de páginas. Una portada o cabecera demasiado extensa se rechaza con explicación antes de entregar un PDF recortado.

**Mis estilos** permite guardar la configuración actual con un nombre, duplicarla, renombrarla, eliminarla y aplicarla a otro documento. Se guarda en IndexedDB, en este navegador y dirección. No guarda el texto ni sustituye la portada o universidad del documento destino. Eliminar un estilo de la biblioteca no cambia los documentos que ya lo usan. Hay un máximo de 100 estilos.

Los ajustes del documento se conservan al cambiar de plantilla y se incluyen en su copia `.memorias`. **Restaurar valores de la plantilla** quita los ajustes personales y recupera los predeterminados de la plantilla elegida, sin alterar el contenido. Para trasladar un estilo a otro navegador, importa una copia del documento y guarda su estilo en la biblioteca de ese navegador. No hay sincronización remota.

Se incluyen **Libertinus Serif** y **Source Sans 3**, disponibles sin conexión e incrustadas en PDF. Las medidas tienen límites visibles: texto de 8 a 24 pt, interlineado de 1 a 2,5 y márgenes de 10 a 45 mm. Un campo incompleto o fuera de rango no modifica el documento y vuelve al último valor válido al salir de él. Las alineaciones manuales de párrafo tienen prioridad.

## Herramientas académicas

En la barra del editor, abre **Insertar** y elige Fórmula, Tabla, Imagen o Gráfica. Cada elemento muestra **Editar**, **Eliminar** y, si es un bloque, flechas para subirlo o bajarlo; también puede arrastrarse. Deshacer y rehacer incluyen estas operaciones. Las fórmulas en línea muestran sus acciones al seleccionarlas. Los controles del editor no aparecen en el PDF.

### Fórmulas

Elige una estructura: fracción, potencia, subíndice, raíz, sumatorio, integral, límite, derivada, vector, paréntesis o matriz 2 × 2. Rellena sus campos y pulsa **Usar estructura**. Puedes añadir estructuras al final y símbolos mediante botones. La previsualización se actualiza al cambiar la expresión; se admite fórmula independiente o en línea. El modo LaTeX es opcional. Al reabrir una fórmula creada con una sola estructura se recuperan también sus campos visuales. Una expresión inválida desactiva Guardar y conserva el elemento anterior; Cancelar descarta el borrador.

### Tablas, Excel y CSV

La cuadrícula permite editar celdas, añadir/quitar filas y columnas, marcar la primera fila como encabezado repetido, definir anchos porcentuales y alineación de cada columna y añadir título y nota. Los anchos deben sumar 100 %; al cambiar el número de columnas se reparten por igual.

Para **Excel o Google Sheets**, copia un rango y pégalo sobre la hoja: se abre una tabla de confirmación. También puedes pegar las celdas en **Importar CSV o pegar desde Excel**, elegir **Tabulador (Excel)** y preparar la vista previa. Se conserva el contenido como texto: `=SUMA(A1:A2)` no se ejecuta.

Para **CSV/TSV**, selecciona un archivo UTF-8 o pega su contenido. Elige coma, punto y coma o tabulador y si la primera fila es encabezado. Pulsa **Preparar vista previa**, revisa filas y columnas y después **Usar estos datos**. Se admiten campos entre comillas, comillas duplicadas y saltos dentro de una celda. Una fila con distinto número de columnas o comillas mal cerradas se rechaza; no sustituye la cuadrícula existente. Las tablas conservan los números tal como se escribieron, incluidas coma decimal y celdas vacías. La conversión numérica solo se hace en gráficas, con separador explícito.

Límites: 201 filas y 12 columnas, 2.000 caracteres por celda y 400 kB por CSV/TSV. No se combinan celdas; descombínalas antes de pegar para preservar la estructura. El PDF repite encabezados y permite tablas de varias páginas. Una fila que no cabe en una página se rechaza con explicación; reduce su texto o tamaño, o ajusta los márgenes. Para tablas anchas, considera A4 horizontal.

### Imágenes

Carga PNG, JPEG o WebP local, añade texto alternativo y pie, elige ancho (10–100 %) y alineación. Al reabrir puedes sustituir la imagen manteniendo sus datos. Se guarda con el documento y sus copias; no depende de enlaces temporales. Se conserva la proporción. Se aceptan archivos de hasta 5 MB y 25 megapíxeles y se normalizan a PNG de hasta 1.000 px por lado y 1 MB. El límite total del proyecto continúa siendo 8 MB; la inserción valida el tamaño antes de modificar el contenido.

### Gráficas

Elige líneas, barras o dispersión. Introduce los datos en la cuadrícula, impórtalos desde CSV/Excel o copia una tabla del documento. Esta última opción copia valores; no establece una vinculación automática.

La primera fila contiene nombres de series; la primera columna es X y las otras, valores Y. Para líneas y barras X es una etiqueta; para dispersión debe ser numérica. Elige separador decimal **Punto** o **Coma**: un número incompatible se rechaza sin adivinar su valor. Las celdas vacías siguen siendo ausentes: una línea deja un hueco y la dispersión omite el par incompleto. Nunca se convierten en cero.

Configura título, nombres/unidades de ejes, leyenda, colores de series y escala lineal o logarítmica (solo con valores positivos; X logarítmica solo en dispersión). Se admiten hasta 200 observaciones y cuatro series. Los datos originales y la configuración se conservan para editar después. Los ejes pueden abreviar etiquetas largas en la gráfica; sus nombres/unidades completos se muestran también como texto. La exportación usa SVG vectorial para las gráficas y texto/fuentes para las fórmulas.

## Bibliografía, referencias e índice

Abre **Bibliografía e índice** sobre la hoja. Con **Añadir referencia**, introduce autor, título, año, editorial/publicación, URL y DOI. Solo el título es obligatorio. Son fichas manuales: no se buscan datos ni se consultan enlaces automáticamente. Puedes editar y reordenar las fichas; **Incluir bibliografía al final** añade su lista al PDF. Se utiliza un estilo numérico propio de Memorias, sin declarar compatibilidad APA o IEEE.

Para citar, pulsa **Citar** junto a una ficha o usa **Insertar → Cita bibliográfica**. La segunda opción permite un localizador opcional, por ejemplo `p. 20`. Se muestran citas como `[1]` o `[1, p. 20]`, que cambian de número al reorganizar la bibliografía. Una ficha utilizada en citas debe desvincularse de ellas antes de eliminarla.

**Insertar → Referencia cruzada** enlaza con un apartado, tabla, imagen o gráfica del documento. Los enlaces siguen al destino mediante su identificador, no por el texto de su número. Selecciona una cita o referencia en la hoja para editarla, eliminarla o ir a su destino. Si borras el destino, aparece **Destino eliminado** y el PDF se bloquea hasta cambiar el enlace, quitarlo o deshacer el borrado. El documento puede seguir guardándose mientras lo corriges.

**Numerar figuras y tablas** añade prefijos automáticos sin modificar tus títulos o pies. Las imágenes y gráficas comparten la secuencia Figura 1, Figura 2…; las tablas usan Tabla 1, Tabla 2… Los números se actualizan al reordenar o eliminar elementos. La opción está activa en documentos nuevos; en los antiguos se conserva el formato anterior hasta activarla.

**Numerar apartados automáticamente** añade una jerarquía 1, 1.1, 1.1.1… a los títulos. Si ya escribiste números manualmente, puedes retirarlos del texto para evitar duplicarlos. No se eliminan prefijos escritos por ti.

**Incluir índice paginado** coloca el índice tras la portada. Elige hasta qué nivel de títulos debe incluirse. La hoja muestra una lista rápida sin números estimados; **Vista previa** y **Exportar PDF** calculan los números con el documento realmente maquetado y verifican que coincidan con los destinos. El índice cuenta dentro de la numeración de páginas y la bibliografía aparece como entrada cuando está incluida. Sus enlaces internos funcionan en el PDF.

Puedes activar un **límite orientativo de páginas** (1–500): tras generar el PDF se indica el total real y se avisa si supera ese límite, sin impedir la descarga. El número inicial y la portada sin número siguen configurándose en Personalizar. Cambiar estilos o contenido requiere generar de nuevo el PDF; el aviso anterior se retira para no mostrar un recuento desactualizado.

Las fichas, opciones, citas y referencias se guardan automáticamente y viajan en la copia `.memorias`. Se admiten hasta 200 referencias por documento. No se incluyen todavía BibTeX, RIS, estilos bibliográficos externos, enlaces entre documentos ni numeración por capítulo de figuras y tablas.

### Logotipo local

Desde **Universidad y diseño**, pulsa **Cargar logotipo** y elige un PNG, JPEG o WebP de hasta 5 MB cuyo uso tengas autorizado. Se normaliza a un PNG de hasta 1.000 píxeles por lado y 1 MB, manteniendo su proporción, y se conserva en el proyecto, la copia y el PDF. Puedes sustituirlo o quitarlo. No se descargan logos universitarios ni se carga ninguna imagen remota.

### Documentos anteriores

Los documentos y copias de fases 1, 2, 3 y 4 siguen siendo compatibles. Al abrirlos se les asigna la plantilla clásica y la portada centrada, sin reescribir su contenido ni sus datos anteriores. La primera modificación conserva además el registro anterior en un respaldo técnico interno. Ese respaldo no es un historial de versiones accesible desde la interfaz: sigue descargando tus copias `.memorias`.

Después de actualizar la aplicación, reinicia el servidor local y recarga las pestañas antes de continuar. El almacenamiento permanece en el mismo puerto 4173.

Puedes deshacer y rehacer. Funcionan los atajos habituales y **⌘ + S** en macOS o **Ctrl + S** en Windows/Linux. La hoja de escritura es continua; sus cortes en pantalla no pretenden representar las páginas finales.

## Guardar y recuperar

Cada cambio inicia un guardado local; una cola evita que un guardado antiguo sustituya a uno reciente. El estado superior indica **Guardando cambios…**, **Guardado en este dispositivo** o un error.

Espera a ver **Guardado en este dispositivo** antes de cerrar. Los documentos confirmados se recuperan al recargar, reiniciar el navegador o volver a arrancar Memorias. La aplicación avisa al intentar cerrar con cambios pendientes y espera a guardar antes de volver a la biblioteca. Un cierre forzado del proceso o del sistema puede perder cambios que aún no se habían confirmado.

Si falta espacio o el navegador bloquea el almacenamiento, la aplicación lo indica y conserva la edición abierta. Mantén la ventana abierta, descarga una copia editable y usa **Reintentar guardado**. Si otra pestaña ha modificado el documento, se impide sobrescribirla silenciosamente; descarga tu versión pendiente antes de recargar. No hay colaboración simultánea ni mezcla automática de versiones.

**Proteger almacenamiento**, en la biblioteca, solicita permiso al navegador para reducir la limpieza automática. El navegador puede denegarlo. Esto no sustituye las copias de seguridad: borrar los datos del navegador o eliminar el perfil puede borrar IndexedDB.

## Organizar documentos

En **Mis documentos** puedes buscar por título, autor o institución y ordenar por nombre o modificación. El menú de cada tarjeta permite renombrar, duplicar, guardar una copia y mover a la papelera.

Mover a la papelera pide confirmación. Para recuperar: entra en **Papelera**, abre el menú del documento y pulsa **Recuperar documento**. El contenido y formato se conservan. No se incorpora borrado definitivo en esta fase.

## Copias editables

**Guardar copia** descarga un archivo `.memorias` que contiene portada y texto estructurado con formato. Es un contenedor JSON validado y versionado; no necesitas abrirlo ni modificarlo manualmente.

Para restaurarlo, pulsa **Importar copia** en la biblioteca. Siempre se crea un documento nuevo con otro identificador, incluso si ya existe el original. No se reemplazan documentos. Se rechazan versiones incompatibles, estructuras peligrosas y archivos mayores de 8 MB antes de escribir en IndexedDB.

Las copias de esta fase incluyen universidad, plantilla, portada, logo, estilos, texto y todos los datos de fórmulas, tablas, imágenes y gráficas. El archivo técnico `output/pdf/documento-prueba.json` de fase 0 no es una copia de la aplicación y no debe importarse como tal.

## Exportar PDF

Pulsa **Vista previa** para abrir las páginas reales en el visor PDF del navegador, o **Exportar PDF** para descargarlo directamente. Desde la vista previa también puedes abrir el archivo en otro lector y descargarlo si el visor integrado no es compatible.

La exportación incluye portada independiente sin número, cuerpo desde la página 1, encabezados y pies discretos, tipografía Libertinus Serif incrustada y texto seleccionable. Se usa el motor CSS/Chromium validado en fase 0. El navegador generador no tiene acceso a Internet ni ejecuta JavaScript del documento.

Si una portada resulta demasiado extensa, la exportación se detiene y pide acortar sus datos en lugar de entregar texto recortado. Los errores de PDF mantienen intacto el documento guardado. El PDF no sustituye a la copia editable.

## Comprobar el proyecto

```sh
npm run check
npm test
npm run build
npm run test:e2e:production
```

La última orden prueba la versión compilada en **127.0.0.1:4174**, con perfiles de navegador de prueba independientes. No modifica tus documentos del puerto 4173. Para probar el entorno de desarrollo, utiliza `npm run test:e2e`. Para trabajar sobre el código: `npm run dev` (mismo puerto habitual 4173; detén antes `npm start`). Para formatearlo: `npm run format`.

Se verificaron 41 pruebas unitarias y 48 recorridos de navegador: creación, formato, guardado, recuperación tras cerrar, papelera, copias, cuotas, conflictos entre pestañas, pegado seguro, teclado, pantalla estrecha y exportación real sin conexiones externas. Incluyen las herramientas académicas, edición posterior, recuperación, importación de datos y PDF. Incluyen fichas, citas, referencias cruzadas, numeración e índice con enlaces y páginas reales. Los detalles están en [el informe de fase 6](docs/fase-6-resultados.md).

Los tres PDF obtenidos mediante la interfaz están en `output/pdf/fase-2-academica-clasica.pdf`, `output/pdf/fase-2-tecnica-minimalista.pdf` y `output/pdf/fase-2-academica-moderna.pdf`. Utilizan datos y logo demostrativos, no información del documento original. Se validaron las nueve combinaciones de plantilla/portada con 294 comprobaciones. Las capturas y el mosaico de revisión están en la misma carpeta.

Para reproducir esa validación después de ejecutar la suite de navegador: `npm run pdf:validate:templates` (requiere las herramientas Python de calidad). Las seis combinaciones adicionales se guardan como pruebas temporales en `tmp/pdfs/fase-2-matrix` y se regeneran con la suite.

Las exportaciones personalizadas están en `output/pdf/fase-3-personalizada-vertical.pdf`, `fase-3-personalizada-horizontal.pdf` y `fase-3-sin-cabeceras.pdf`. Se verifican con `npm run pdf:validate:styles`: 153 comprobaciones de contenido, orientación, numeración, posición, márgenes y fuentes. El mosaico `output/pdf/fase-3-revision.png` recoge sus catorce páginas y se regenera con `python3 scripts/render_styles_review.py` (requiere Poppler y Pillow).

Los PDF académicos de prueba están en `output/pdf/fase-4-academica-clasica.pdf`, `fase-4-tecnica-minimalista.pdf` y `fase-4-academica-moderna.pdf`. Se comprueban con `npm run pdf:validate:academic`: 629 verificaciones, incluyendo la tabla de 85 filas, fórmulas, imagen, tres gráficas y una tabla adicional de doce columnas. El mosaico `output/pdf/fase-4-revision.png` se regenera con `python3 scripts/render_academic_review.py`.

Los ejemplos completos de fase 5 están en `output/pdf/fase-5-academica-clasica.pdf`, `fase-5-tecnica-minimalista.pdf` y `fase-5-academica-moderna.pdf` (siete páginas cada uno), más `fase-5-indice-largo.pdf` (21 páginas). `npm run pdf:validate:references` verifica 801 condiciones, incluidos números del índice frente a destinos reales del PDF y enlaces internos. `python3 scripts/render_scholarly_review.py` regenera sus mosaicos.

La fase 6 añade `fase-6-largo-academica-clasica.pdf` (135 páginas) y `fase-6-largo-tecnica-minimalista.pdf` (147 páginas), con 100 capítulos de ensayo y tablas de 180 filas. `npm run pdf:validate:stability` comprueba su integridad y paginación; `python3 scripts/render_stability_review.py` renderiza todas sus páginas.

### Validación adicional del PDF

La aplicación y el generador no necesitan Python. Para ejecutar las comprobaciones de calidad del PDF descargado:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-quality.txt
npm run pdf:validate:app
```

En Windows, usa `.venv\Scripts\python.exe -m pip install -r requirements-quality.txt` y `.venv\Scripts\python.exe scripts\inspect_phase1_pdf.py`.

Los scripts históricos `npm run pdf:compare`, `npm run pdf:validate` y `npm run pdf:render` mantienen la prueba de maquetación de fase 0. La referencia `memoria_borrador.pdf` no se modifica. Para renderizar el PDF de la aplicación con Poppler:

```sh
mkdir -p tmp/pdfs/fase-1
pdftoppm -scale-to 1200 -png output/pdf/fase-1-flujo.pdf tmp/pdfs/fase-1/page
```

## Arquitectura, privacidad y límites

[Arquitectura vigente](docs/arquitectura.md) · [Licencias y dependencias](docs/licencias.md) · [Informe histórico de fase 0](docs/fase-0-resultados.md)

El servicio Node escucha exclusivamente en `127.0.0.1`; no se expone a la red local. Recibe el documento solo para generar el PDF, no lo guarda en archivos del servidor ni lo envía fuera del ordenador. No hay telemetría ni cuentas. Los archivos de copias y PDFs se descargan donde indique el navegador.

Esta fase está probada en macOS con Chromium y en una ventana de 390 px de ancho. No se ha certificado Windows/Linux, Safari, un teléfono real ni accesibilidad PDF/UA. No se incorporan todavía celdas combinadas, importación bibliográfica BibTeX/RIS ni estilos bibliográficos externos. Los bloques académicos se pueden reordenar; el arrastre general de apartados permanece pendiente. El límite es de 8 MB por documento/copia, con límites adicionales de estructura y texto. La exportación tarda como máximo alrededor de un minuto antes de mostrar un error; se han validado dos PDF de ensayo de 135 y 147 páginas; esto no certifica cualquier documento de hasta 500 páginas.

Las auditorías completa y de producción de fase 7, del 5 de diciembre de 2026, devuelven cero avisos conocidos. La lectura local de destinos PDF añade pdf-lib; los detalles y avisos están en `docs/licencias.md`. Los informes anteriores se mantienen como históricos. La versión compilada servida con `npm start` no utiliza Vite.

**Fase 7 completada.** La distribución local está preparada. La publicación posterior en GitHub y Pages está documentada en `docs/publicacion.md`.

Resultados y comandos reproducibles: [informe de calidad y estabilidad](docs/fase-6-resultados.md). Se corrigieron la cola de guardado, el cortado/pegado de elementos académicos, la migración cerca del límite y la separación de cabeceras de tablas. El portapapeles interno conserva los datos y las referencias; al copiar genera nuevos identificadores y actualiza los destinos copiados. Al pegar entre documentos incorpora las fichas citadas sin sobrescribir conflictos. Un destino externo al fragmento queda pendiente de reparación. El pegado inválido conserva el borrador y muestra un aviso.
