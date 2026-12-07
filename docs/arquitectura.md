# Arquitectura vigente · fase 7

Actualizada el 5 de diciembre de 2026. La bibliografía, referencias, numeración e índice de fase 5 están implementados; las fases de calidad y distribución local están completadas. No se publica ni despliega la aplicación.

## Aplicación local

React + Vite + TypeScript estricto. Una única dirección estable, `http://127.0.0.1:4173`, sirve interfaz y API de PDF. El proceso Node escucha solo en loopback. En desarrollo utiliza middleware Vite; en funcionamiento normal sirve `dist` sin cargar Vite. Las pruebas de navegador usan el puerto 4174 y perfiles separados.

El editor Tiptap y sus dependencias se cargan cuando se abre un documento; el panel inicial no carga el editor. Las fuentes Libertinus se empaquetan localmente. No hay CDN, analítica, autenticación, servicios alojados ni APIs externas.

## Módulos

| Ruta                                | Responsabilidad                                                                            |
| ----------------------------------- | ------------------------------------------------------------------------------------------ |
| `src/domain/project.ts`             | Contrato de proyecto y validación compartida entre importación, persistencia y API         |
| `src/persistence/repository.ts`     | IndexedDB mediante Dexie; operaciones y control transaccional de revisiones                |
| `src/persistence/session.ts`        | Cola de guardado, último borrador en memoria, estado, espera y reintento                   |
| `src/transfer/backup.ts`            | Copias `.memorias`, importación como documento nuevo y descarga                            |
| `src/editor`                        | IDs de bloques, salto de página y limpieza del pegado HTML                                 |
| `src/ui`                            | Biblioteca, diálogos, editor, portada, vista PDF y navegación protegida                    |
| `src/pdf/project-document.ts`       | Adaptación del proyecto al motor documental validado en fase 0                             |
| `src/pdf/rich-text.ts`              | HTML de texto enriquecido permitido, con escape y enlaces validados                        |
| `src/pdf/render.ts`, `academic.css` | Portada y maquetación académica comunes; modo de laboratorio separado de documentos reales |
| `server/index.ts`                   | Servidor local, archivos compilados, sesión de API, origen, tamaño y concurrencia          |
| `server/pdf.ts`                     | Chromium aislado, fuentes locales, detección de desbordamiento, generación y cierre        |
| `tests`                             | Contratos, persistencia, concurrencia y recorridos reales de navegador                     |

## Modelo editable y evolución

El proyecto de aplicación usa `schemaVersion: 6`, `id` estable, revisión, título, fechas, papelera, portada y contenido estructurado compatible con Tiptap. La presentación guarda dos IDs (plantilla y portada) y un objeto opcional de ajustes validados, independiente de la universidad y el texto. Los presets definidos en código no aceptan CSS del usuario. Los nodos contienen tipos y marcas permitidos; no se almacena solo HTML ni el PDF.

La prueba de laboratorio mantiene el contrato `AcademicDocument` de fase 0. Se añadió un bloque `richText` para reutilizar el motor, sin retirar tablas, fórmulas, figuras o gráficas del fixture. El modelo editable incorpora ahora nodos académicos propios; los bloques históricos del laboratorio permanecen separados. La adaptación `asAcademicDocument()` evita duplicar la lógica de portada y estilo.

La copia tiene identificador de formato `memorias-project` y `formatVersion: 5`, distinto de la versión del esquema interno. El importador admite copias de fase 1 (`formatVersion: 1`, esquema 2) las de fase 2 (`formatVersion: 2`, esquema 3) las de fase 3 (`formatVersion: 3`, esquema 4) las de fase 4 (`formatVersion: 4`, esquema 5) y las actuales. Las migra en memoria sin destruir el archivo original. El JSON técnico de fase 0 nunca se anunció como formato estable de la aplicación y se rechaza como copia incompatible.

## Guardado y recuperación

IndexedDB contiene `documents`, con documentos completos, y `legacyBackups`, que preserva el registro original de fase 1 en la primera escritura posterior a su migración. La versión 2 añadió ese almacén y la versión 3 añade `customStyles`, sin reescribir documentos al abrir. Los registros de esquemas 3, 4 y 5 también se preservan antes de su primera modificación, con clave `<id>:<esquema>`; los de esquema 2 conservan la clave `<id>` para mantener ambos respaldos. La conservación del respaldo y la escritura actual ocurren en la misma transacción. Crear usa `add`: no sobrescribe un identificador existente. Guardar se ejecuta en una transacción de lectura/escritura que compara la revisión actual antes de incrementar y sustituir el registro.

`DocumentSession` mantiene el borrador más reciente y serializa transacciones. Mientras una escritura está en curso, las ediciones se agrupan en el siguiente estado pendiente. Una confirmación antigua solo avanza la revisión y no reemplaza los cambios más nuevos en memoria. Si falla el almacenamiento, se conserva el borrador, se señala el error y se ofrece reintento o copia editable.

La salida por la navegación propia espera a confirmar el guardado. También se protege la navegación por hash y se solicita aviso del navegador al cerrar con cambios pendientes o errores. `visibilitychange` intenta completar la cola. No se promete persistencia de una pulsación aún no confirmada frente a un cierre forzado del sistema.

Varias pestañas pueden abrir un documento; una revisión antigua nunca sustituye la de otra pestaña. El conflicto requiere conservar la copia pendiente y recargar, sin fusión automática. La biblioteca se actualiza al abrirla o cambiar su vista; no hay sincronización colaborativa en tiempo real.

Papelera: `deletedAt` conserva el registro íntegro. Recuperar elimina esa marca en otra transacción. No hay borrado definitivo. La duplicación y la importación asignan nuevos IDs de proyecto; los IDs de bloques siguen siendo estables dentro de cada documento.

## Validación y copias

Solo se aceptan nodos, marcas y atributos de una lista permitida. Se valida la jerarquía, IDs, fechas, campos y protocolos de enlace (`http`, `https`, `mailto`). Se rechazan claves inesperadas, IDs duplicados, instituciones o estilos desconocidos, imágenes remotas y datos incompatibles. Los logos tienen límite propio y validación de firma PNG, dimensiones y decodificación antes de importar o imprimir. Límites: 8 MB por copia/petición, un millón de caracteres de texto, 30.000 nodos y profundidad 24; los textos individuales y campos tienen límites adicionales.

El límite del proyecto deja espacio al envoltorio de la copia. La copia se serializa sin sangrado para que el formateo no la haga superar el tamaño importable. Validar e importar no escribe hasta que el proyecto entero es compatible. Se crea siempre otro documento: una entrada maliciosa no puede usar un ID para reemplazar un trabajo.

El pegado usa una plantilla HTML inerte, descarta scripts, estilos, iframes, imágenes, SVG y atributos ajenos al formato básico, y conserva solo estructuras permitidas. Se impide que recursos externos se carguen mientras se limpia. El esquema Tiptap aplica después su propio filtrado. Código y referencias de texto nunca se ejecutan.

## Servicio PDF

La interfaz pide un token de sesión al servidor y envía el proyecto validado a `/api/pdf`. Se verifica host, origen, token, método y tipo de contenido. No se acepta HTML, CSS, JavaScript ni rutas arbitrarias del usuario. No hay CORS para otros orígenes.

Se admite una exportación a la vez; otras reciben una respuesta clara para reintentar. Se limitan entrada, espera y duración. Chromium se lanza localmente, con JavaScript desactivado y contexto sin red. Solo se emplean datos de texto escapados y fuentes incrustadas. Siempre se intenta cerrar el navegador al terminar o fallar.

Se comprueba el ancho de contenido y que los datos de portada caben antes de imprimir. Un desbordamiento detectado se convierte en error visible. El PDF conserva texto, fuentes, enlaces y estilos básicos; de forma predeterminada la portada no lleva número y el cuerpo empieza en 1. La posición, el inicio y la numeración de portada son configurables. El mismo blob se muestra en el visor y se puede descargar: no hay un segundo cálculo aproximado de paginación.

El servidor no persiste documentos. IndexedDB está en el navegador; los PDF se generan en memoria. No se registran textos académicos en terminal ni se envían a terceros. La política de seguridad del contenido bloquea recursos externos. En desarrollo se usa un nonce para el preámbulo de React/Vite; la versión compilada solo necesita scripts propios.

## Límites y fases siguientes

Se han implementado selección institucional, tres presets, tres portadas y logo local. Se han implementado estilos personalizados, tablas editables, fórmulas visuales, imágenes de cuerpo y gráficas con formularios de datos/configuración. Se han implementado bibliografía numérica, referencias cruzadas e índice con páginas reales. Permanecen en sus fases previstas. Tampoco hay colaboración, historial de versiones, sincronización entre dispositivos, PDF/UA certificado, instalador de escritorio ni servidor accesible desde un teléfono en la red local.

La prueba actual valida las nueve combinaciones de plantilla y portada, con cuatro páginas por PDF, y mantiene la regresión del fixture técnico de ocho páginas. Un corpus de documentos extensos y herramientas académicas avanzadas exige nuevas pruebas en las fases correspondientes. Consultar el informe de resultados para riesgos reales de dependencias y validación realizada.

## Universidad, plantilla y portada · fase 2

`src/institutions/catalog.ts` es un catálogo nominal extensible con IDs estables, nombres y fuentes institucionales. No contiene logos ni duplica componentes por universidad. Elegir un centro solo actualiza su ID y nombre; no cambia estilos, portada, logo ni contenido.

`src/templates/catalog.ts` define los presets y portadas. `selection.ts` cambia únicamente los metadatos correspondientes y conserva la referencia del contenido. El editor no se desmonta ni recibe un `setContent` al elegir plantilla; así se mantiene su historial de deshacer y su estructura.

`src/templates/document.css` contiene las reglas documentales compartidas por edición, miniaturas y PDF. Los controles de la aplicación conservan sus propios tokens. Los presets aplican fuentes locales, color y medidas predeterminadas, ampliados por los ajustes del personalizador de fase 3. Una alineación explícita guardada en el texto tiene prioridad frente a la alineación predeterminada de la plantilla.

`src/pdf/cover.ts` compone los datos opcionales en una estructura común y tres distribuciones CSS. `asAcademicDocument()` aplica el preset elegido al motor ya validado. Se incluyen campos académicos opcionales, sin imponer NIA ni una estructura administrativa específica. La portada y el contenido del laboratorio histórico siguen separados de los documentos de usuario.

Los logos se cargan mediante `src/transfer/logo.ts`: PNG/JPEG/WebP local, máximo 5 MB de entrada y 25 megapíxeles; se normalizan a PNG de hasta 1.000 × 1.000 y 1 MB. El documento almacena ese recurso con sus datos. La importación completa su decodificación antes de escribir, y Chromium vuelve a comprobar dimensiones/carga antes de exportar. Añadir un logo valida también el límite total del proyecto antes de modificar el borrador. No se aceptan SVG ni URLs de recursos externos.

Las copias antiguas se leen como esquema 2 y reciben valores predeterminados, campos nuevos vacíos y logo nulo. Se conserva el texto y cada dato anterior. `LocalRepository.save()` conserva el registro crudo antiguo una única vez en una transacción conjunta antes de escribir el esquema actual; la revisión mantiene el control de conflictos. Ese respaldo es técnico, sin interfaz de historial ni sustitución de las copias descargables.


## Personalización y biblioteca local · fase 3

`src/templates/style.ts` define `DocumentStyle`, valores predeterminados por plantilla, seis paletas, dos familias de fuente empaquetadas, límites y validación de cada campo. `Presentation.style` contiene solo ajustes explícitos. `resolveStyle()` combina preset y ajustes; `styleVariables()` produce tokens seguros comunes a hoja, miniatura, muestra y PDF. Cambiar plantilla mantiene ajustes; restaurar elimina solo ese objeto. Ninguna de estas operaciones regenera contenido ni desmonta Tiptap.

`StylePanel` agrupa colores, tipografía/espaciado, página, cabeceras/pies/numeración, muestras de tabla/figura y biblioteca de estilos. Los campos mantienen un borrador local: los valores incompletos no entran en la sesión. Las tablas de muestra no son contenido editable ni activan herramientas de fase 4.

`StyleRepository` usa el almacén `customStyles` de IndexedDB versión 3. Guarda ID, nombre, fecha, plantilla base y configuración resuelta; no guarda contenido ni portada. Crear y renombrar son transaccionales. Duplicar crea otro ID. Aplicar copia los valores al documento destino: los cambios o el borrado posteriores en la biblioteca no cambian ese documento. Límite: 100 configuraciones; sin sincronización entre pestañas ni edición concurrente de una misma configuración. La copia de proyecto incluye su configuración, no la biblioteca entera.

`asAcademicDocument()` resuelve los ajustes y entrega márgenes y fuentes al motor. `renderDocument()` utiliza CSS `@page` para orientación, textos y números. Para conservar un inicio distinto de 1 se usa `counter-increment` en la primera página y se anula el `counter-reset` del laboratorio: en Chromium, reiniciar el contador en la primera página solo cambiaba esa página. El ensayo PDF valida la secuencia completa.

El servicio usa medios de impresión también al medir desbordamientos. La portada ajusta su altura al área disponible, con distribución compacta en horizontal. Antes de imprimir, se miden los textos de cabecera/pie con su fuente incrustada para rechazar los que invaden su zona. Esto evita entregar recortes conocidos; no constituye una certificación universal de todas las combinaciones posibles.

Al cerrar la fase 3, la suite contenía 22 pruebas unitarias y 27 recorridos de navegador, 153 comprobaciones PDF personalizadas y 294 de regresión de las nueve combinaciones de fase 2. El informe de fase 3 detalla revisión visual y límites.


## Herramientas académicas · fase 4

`src/academic/data.ts` define y valida una unión discriminada `AcademicData`: fórmula, tabla, imagen o gráfica. Los nodos Tiptap `academicBlock` e `inlineFormula` guardan los datos en `attrs.data`, no HTML arbitrario. Conservan IDs de bloque y participan en historial, guardado, copias, validación y cambios de estilo. El contenido principal sigue siendo un árbol estructurado. Los elementos pueden reordenarse sin regenerar sus datos.

Las fórmulas guardan LaTeX y, para una estructura visual simple, su tipo y campos. `formulas.ts` comparte los constructores visuales y su validación de consistencia. KaTeX produce la misma representación en editor y PDF, con `trust:false`, errores visibles y límites de expansión/tamaño. No se comparten macros entre fórmulas y se rechazan comandos de recursos/HTML y definiciones de macros. El modo en línea se integra en párrafos y admite las marcas textuales permitidas.

Las tablas guardan una matriz rectangular de textos, encabezado, anchos porcentuales y alineaciones por columna, título y nota. `delimited.ts` analiza CSV/TSV sin evaluación ni deducción numérica. El pegado HTML de Excel se examina en un template inerte, retira recursos/scripts y rechaza celdas combinadas. El pegado tabulado abre una confirmación visual antes de insertar. El diálogo edita un borrador: guardar valida el contenido y el proyecto completo antes de despachar una transacción del editor.

Las imágenes emplean la normalización PNG local ya utilizada en portadas y guardan sus datos, descripción, pie, ancho y alineación dentro del nodo. Antes de importar una copia se decodifican todos sus recursos de imagen, no solo el logo. No hay URLs remotas ni dependencia de archivos temporales.

Las gráficas guardan las celdas originales como texto, separador decimal y configuración. `chartNumbers()` deriva números finitos o `null`, rechaza formatos ambiguos y escalas inválidas; no sustituye ausencias por cero. Líneas/barras comparten categorías y dispersión usa pares numéricos. ECharts modular genera SVG local sin animación, con una a cuatro series. Los datos copiados de tablas no crean referencias vivas; no crean enlaces vivos entre los datos de tablas y gráficas.

`academicHtml()` es un generador compartido para NodeViews, vista previa e impresión. Escapa textos y solo utiliza recursos/valores validados. El HTML/SVG generado se deriva de datos propios; no se acepta SVG del usuario. La configuración de estilo sigue separada y aplica sus tokens a tablas y pies. Los botones de los NodeViews no se serializan en PDF.

El servicio incrusta también CSS y fuentes de KaTeX, con todas sus URLs de fuente convertidas en datos locales. Conserva el aislamiento sin red. Además de los límites de ancho/portada, comprueba el alto de filas con encabezado y de figuras antes de imprimir: un elemento que no cabe se rechaza, conservando el borrador.

El esquema editable actual es 5 y la copia, versión 4. Se admiten los anteriores 2/3/4 y sus respectivos envoltorios; no se reescriben al leer. El almacén y la versión 3 de IndexedDB permanecen válidos; solo evoluciona el contrato de documento. En la primera escritura se conserva el original de esquema 4 bajo `<id>:4`, sin sustituir respaldos anteriores.

Límites: 100 nodos académicos; tablas hasta 201 × 12 y 2.000 caracteres por celda; CSV/TSV UTF-8 hasta 400 kB; gráficas de hasta 200 observaciones y cuatro series; fórmulas hasta 3.000 caracteres; imágenes hasta 1.000 px/1 MB normalizadas y 8 MB por proyecto completo. Al cerrar la fase 4, las suites contenían 29 pruebas unitarias y 36 recorridos de navegador, 629 comprobaciones de PDF académico y las regresiones de fases anteriores. La compilación avisa de un módulo matemático/gráfico de aproximadamente 787 kB minificado, cargado al usar editor o importar elementos académicos; la biblioteca inicial sigue separada. No se cambia el límite de aviso para ocultarlo.


## Referencias y paginación · fase 5

`src/scholarly/model.ts` define fichas bibliográficas y `ScholarlySettings`, y valida datos, identificadores, URLs y DOI. `referenceContext()` recorre el árbol para producir mapas derivados de citas, figuras/tablas, apartados y destinos. Los números nunca se escriben sobre títulos, pies o texto del usuario. Imágenes y gráficas comparten secuencia de figura; las tablas tienen otra. La posición de una ficha en su lista determina el número de cita. Los destinos usan IDs estables, por lo que cambiar número o posición no cambia el enlace.

Los nodos Tiptap en línea `citation` y `crossReference` guardan ID de ficha/destino y localizador opcional. React Context actualiza sus etiquetas y las de figuras/tablas en los NodeViews. Una decoración de ProseMirror muestra los prefijos de apartados en edición sin modificar contenido. Abrir la herramienta de referencias asigna IDs a bloques que no los tenían; el respaldo previo y la cola de guardado mantienen las garantías existentes.

`ScholarlyPanel` gestiona fichas, orden y opciones de bibliografía, numeración e índice. No elimina una ficha que aún tiene citas. La eliminación de otro destino deja una referencia marcada, guardable pero no exportable hasta repararla o quitarla. El estilo bibliográfico es numérico propio: no se anuncian APA, IEEE ni importación BibTeX/RIS.

`scholarly/render.ts` genera citas y enlaces internos, bibliografía al final e índice tras portada, con una columna reservada para números. `renderRichText()` usa los mismos mapas para encabezados y pies numerados. Las URLs bibliográficas solo son enlaces de salida; no se consultan al renderizar ni al generar PDF.

`server/pdf-pages.ts` usa **pdf-lib 1.17.1 (MIT)** únicamente para leer las páginas y los destinos nombrados del PDF generado por Chromium. No modifica ni vuelve a guardar el PDF: conserva texto, vectores, etiquetas y enlaces producidos por el motor. La dependencia es del servicio, no del cliente.

El servicio imprime una primera versión con huecos de ancho reservado en el índice, lee los destinos reales, inserta sus números según la configuración de numeración y vuelve a imprimir. Lee otra vez el resultado y solo lo entrega si los números y destinos se han estabilizado. Hay un máximo de seis pasadas; un destino ausente o una paginación inestable produce un error explicativo. No se estiman páginas a partir del alto de pantalla. Se incluyen enlaces y esquema PDF mediante `outline:true`.

Se mide también el alto de entradas de índice y bibliografía para rechazar las que no caben. La API devuelve `X-Memorias-Pages`, con el total real. La interfaz muestra ese recuento y un aviso cuando supera el límite orientativo elegido; el límite no bloquea la exportación. La vista previa muestra el mismo PDF final y sus páginas. Al editar, se retira el recuento anterior. El tiempo máximo de Chromium se amplía a 60 segundos y la espera del cliente a 80.

El proyecto pasa a esquema 6 y la copia a formato 5. Las fichas y opciones son parte del documento, no una biblioteca global. Se migran esquemas 2–5 sin escritura al leer; en la primera modificación se preserva el registro de esquema 5 bajo `<id>:5`. IndexedDB continúa en versión 3 y con sus almacenes anteriores. Las copias crean un nuevo ID de documento, manteniendo las relaciones internas entre bloques y fichas.

Se admiten 200 fichas y un límite orientativo de 1–500 páginas. El máximo total pasa a 8 MB en la fase 6 y siguen vigentes los límites de nodos, imágenes y texto. El índice usa los niveles 1–3 y numeración general del documento, incluida la propia página de índice. No hay numeración romana separada ni estilos bibliográficos externos. La verificación histórica de fase 5 contiene 34 pruebas unitarias, 44 recorridos de navegador y 801 comprobaciones PDF, incluidos un documento de 21 páginas y su versión horizontal de 27.


## Fase 6 · estabilidad

Versión 0.6.0; se mantienen esquema 6, copia editable 5 e IndexedDB 3. No se añaden dependencias. El presupuesto total se amplía de 4 a 8 MiB conservando 128 bytes de reserva para el envoltorio de copia; siguen vigentes todos los límites de nodos, texto, imágenes y tablas. Se comprueba la recuperación de una copia justo en el límite y la migración de un registro antiguo casi lleno.

`DocumentSession` instala el trabajador antes de avisar a los suscriptores, agrupa cambios pendientes y vuelve a arrancar si llega una edición durante la notificación de fin. `flush` espera también los trabajadores sucesivos. Las pruebas sincronizan el comienzo real de una escritura lenta antes de simular la siguiente edición. Un error conserva el último borrador y el reintento lo confirma.

`src/editor/clipboard.ts` define un fragmento local versionado con el slice ProseMirror y las fichas utilizadas. Cortar conserva los IDs disponibles; copiar crea IDs y remapea referencias internas. Entre documentos las fichas se fusionan por contenido sin sobrescribir las incompatibles y los destinos externos quedan marcados como ausentes. El editor valida esquema, tamaño y recursos antes de la transacción y actualiza contenido y fichas juntos. Si cambian el documento, selección o fichas mientras se decodifica una imagen, se cancela el pegado. El historial aísla el pegado de la escritura anterior y posterior. HTML y texto ordinarios siguen su ruta de saneamiento, con una representación legible de los elementos copiados.

La impresión mantiene juntos el título, la cabecera y la primera fila de la tabla mediante reglas de fragmentación; conserva la repetición de cabeceras en las páginas sucesivas. El corpus de fase 6 contiene 100 capítulos adicionales, 400 párrafos con marcadores, 720 filas de tablas extensas, fórmulas, imágenes, gráficas, citas y veinte fichas. Se generan dos variantes, se comprueban los destinos y números del índice, el contenido y las fuentes con un lector independiente y se renderizan todas las páginas para revisión visual. Resultados y límites en `fase-6-resultados.md`.


## Fase 7 · compilación y distribución local

Versión 0.7.0. El contenido y sus formatos permanecen iguales. `npm run build` verifica TypeScript, compila el cliente con Vite y emite servidor y módulos necesarios mediante `tsconfig.server.json` en `runtime`. `npm start` ejecuta `node runtime/server/index.js --production`; el desarrollo conserva `tsx` y Vite. `server/paths.ts` resuelve la raíz del código fuente o del servidor emitido, sin depender del directorio de trabajo. Los recursos de PDF siguen cargándose localmente desde las dos hojas CSS y los paquetes de fuentes/KaTeX instalados.

`dist:local` construye un `.tar.gz` y una carpeta de ejecución mediante lista de inclusión explícita. Incluye cliente, servidor, hojas de impresión, manifiesto/lockfile de producción, diagnóstico, guías, inventario y avisos. Excluye código TS, documentos del usuario, pruebas, resultados, Node, Chromium y node_modules. El inventario contiene hashes SHA-256 de cada archivo y se acompaña de un checksum del archivo completo. No es una firma digital. El paquete se instala con `npm ci --omit=dev` y su Chromium mediante `setup:browser`; el uso posterior es local. No requiere Vite, tsx ni TypeScript durante el uso.

`test:distribution` extrae el paquete en una carpeta temporal con espacios, verifica integridad/exclusiones e instalación limpia, comprueba la ausencia de herramientas de desarrollo y ejecuta diagnóstico positivo y fallo por Chromium ausente. Arranca Node desde otro directorio de trabajo en 4175 y verifica creación, edición, guardado/recuperación, copia completa, cambio de plantilla, vista previa y dos exportaciones, incluida una de 100 capítulos, con conexiones externas bloqueadas. El diagnóstico no toca IndexedDB. La documentación de instalación/uso está en `instalacion.md` y `manual-de-uso.md`; resultados en `fase-7-resultados.md`.


## PDF en navegador · 0.8.0

El modo Pages deriva `requestPdf` a `src/browser-pdf/client.ts` y un Web Worker ES aislado, cancelable y cargado al solicitar PDF. No utiliza el servidor Node ni una API remota. `definition.ts` transforma contenido y presentación en elementos nativos de pdfmake: texto seleccionable, tablas con cabecera repetida, imágenes y gráficas SVG. MathJax convierte fórmulas a SVG vectorial sin recursos externos; fontkit mide las fórmulas en línea junto al texto. Las fuentes y sus módulos dinámicos se sirven desde la propia compilación.

Cada pasada construye una definición nueva. El lector pdf-lib inspecciona los destinos del PDF y repite la composición hasta estabilizar los números del índice, con un máximo de seis pasadas. La numeración inicial y la portada sin número se aplican también al índice. Se rechazan referencias rotas y elementos que no caben. Un límite de tiempo termina el worker y conserva el documento. El motor Chromium local sigue independiente; no se promete idéntica paginación entre ambos.

## Figuras, historial y avisos de guardado · 0.8.x

**Colocación de figuras.** Imágenes y gráficas comparten la vista de la hoja (`src/editor/image-view.tsx`): ancho con asas (10–100 %), alineación y pie editable. `flowLayout` decide, para el documento entero, qué figuras flotan: las de hasta el 60 % alineadas a un lado lo hacen solas; las centradas, solo si tienen al lado otra figura estrecha (así quedan juntas); «Texto al lado» (`wrap`) lo fuerza con `true` y lo impide con `false`; a todo el ancho nunca flota. El tamaño al arrastrar parte del ancho guardado (medirlo encogía la figura con un simple clic). En el editor la colocación llega como decoración de nodo (plugin `FigureFlow`), porque depende de los bloques vecinos; en el PDF de Chromium flota el contenedor del bloque (`data-wrap`, con la separación dentro del ancho para que dos figuras al 50 % quepan juntas). Solo los párrafos rodean una figura; títulos, listas, tablas y demás bloques empiezan debajo. `flowLayout` añade un despeje cuando una fila de figuras deja menos del 30 % para el texto. pdfmake no rodea texto: `flow` coloca la fila en columnas con los párrafos que caben a su altura, estimados con las métricas reales, y parte el último para que siga a todo el ancho. Las gráficas reducidas se dibujan en un lienzo menor (`chartCanvas`) para conservar textos legibles. Las etiquetas del quesito no llevan contorno: pdfmake lo pintaba encima de las cifras.

**Historial.** La versión 4 de IndexedDB añade `versions`. Tras un guardado, si han pasado 10 minutos desde la última copia y hay cambios, se guarda el estado anterior a ese cambio; así un borrado accidental queda en la copia. Se conservan las 12 más recientes y la última de cada día durante 30 días (máximo 40). Restaurar guarda antes la versión actual («antes de restaurar»), sustituye el contenido con la revisión vigente y vuelve a montar el editor. La copia nunca bloquea ni hace fallar el guardado.

**Avisos.** `validateContent` explica la causa de cada rechazo (fórmula con una orden no admitida, enlace inseguro, más de 100 elementos académicos, tamaño…), y el editor la muestra en lugar de un aviso genérico. Las fórmulas pegadas o editadas con MathLive pasan por `sanitizeLatex`, que quita color, enlaces e instrucciones HTML y conserva el contenido; lo escrito a mano en LaTeX no se modifica y se valida. Las marcas de un salto de línea se descartan en lugar de rechazar el documento.
