# Licencias y dependencias · fase 7

Revisión inicial: 17 de noviembre de 2026; ampliada hasta fase 7 el 5 de diciembre de 2026. Se consultaron documentación oficial, compatibilidad y metadatos del registro npm. Las dependencias directas se fijan a versiones exactas y el árbol completo se conserva en `package-lock.json`. No se utilizan cuentas, API de pago, versiones de prueba ni funciones comerciales de Tiptap.

## Dependencias principales

| Paquete                                     | Versión | Licencia declarada | Uso                                                              |
| ------------------------------------------- | ------- | ------------------ | ---------------------------------------------------------------- |
| React / React DOM                           | 19.3.1  | MIT                | Interfaz                                                         |
| Tiptap Core, React, ProseMirror, StarterKit | 3.34.0  | MIT                | Editor y extensiones abiertas                                    |
| Tiptap TextAlign / Placeholder              | 3.34.0  | MIT                | Alineación e indicación de escritura                             |
| Dexie                                       | 4.4.7   | Apache-2.0         | IndexedDB local; sin Dexie Cloud                                 |
| Playwright                                  | 1.65.1  | Apache-2.0         | Chromium y PDF local                                             |
| Libertinus Serif vía Fontsource             | 5.3.0   | OFL-1.1            | Fuentes empaquetadas e incrustadas                               |
| KaTeX                                       | 0.19.1  | MIT                | Fórmulas del editor y PDF                      |
| Apache ECharts                              | 6.1.0   | Apache-2.0         | Gráficas del editor y SVG en PDF                      |
| Vite                                        | 8.3.8   | MIT                | Desarrollo y compilación, no servidor de la aplicación compilada |
| Plugin React de Vite                        | 6.3.0   | MIT                | Desarrollo/compilación                                           |
| TypeScript                                  | 7.0.2   | Apache-2.0         | Comprobación estricta                                            |
| tsx                                         | 4.23.15 | MIT                | Arranque y pruebas TypeScript locales                            |
| Playwright Test                             | 1.65.1  | Apache-2.0         | Pruebas de navegador                                             |
| fake-indexeddb                              | 6.2.8   | Apache-2.0         | Pruebas transaccionales sin tocar datos del usuario              |
| Prettier                                    | 3.10.1  | MIT                | Formato mantenible del código                                    |
| Paged.js                                    | 0.4.3   | MIT                | Solo comparador técnico, movido a dependencias de desarrollo     |

Los tipos auxiliares y paquetes transitivos figuran en `licencias-instaladas.json`. El inventario actual contiene 198 entradas del lockfile, incluidas opciones para distintas plataformas; no es el número de paquetes instalados en este Mac. `npm run licenses` copia los avisos disponibles de los paquetes instalados a `docs/third-party/`. Conservarlos al redistribuir código o HTML que incruste fuentes.

Chromium tiene avisos propios que deben conservarse si se empaqueta en una futura distribución. Esta fase lo instala mediante Playwright; no redistribuye un instalador propio. El proyecto permanece privado y no se ha asignado una licencia nueva a todo el código del usuario.

## Auditoría histórica de noviembre de 2026

- `docs/auditoria-dependencias-fase-1.json`: cinco entradas de gravedad alta, originadas por el mismo aviso de `picomatch` y su propagación a `fdir`, `tinyglobby`, Vite y el plugin React.
- `docs/auditoria-produccion-fase-1.json`: cero vulnerabilidades conocidas en dependencias de producción.
- La revisión oficial consultada en noviembre identificaba [GHSA-fc5q-39xc-vjpf / CVE-2026-112366](https://github.com/advisories/GHSA-fc5q-39xc-vjpf): denegación de servicio con patrones extglob manipulados; afecta a `picomatch <=4.0.7` y no indica versión corregida. La versión publicada consultada es 4.0.7.

No se ha aplicado `npm audit fix --force`: proponía retroceder arbitrariamente Vite/plugin a versiones mayores anteriores y no resolvía de forma demostrada el componente vulnerable. La aplicación no recibe patrones glob del usuario ni los utiliza para procesar documentos importados. El servidor escucha solo en `127.0.0.1`. La versión compilada, arrancada con `npm start`, sirve archivos con Node y no carga Vite. Esta separación reduce la exposición; no se declara que una auditoría sin avisos pruebe ausencia de vulnerabilidades. Las afirmaciones sobre el aviso corresponden a aquella revisión; la comprobación actual se recoge al final de este documento.

Paged.js conserva avisos de obsolescencia de `@babel/polyfill` y `core-js@2`. No es el motor seleccionado ni se incluye en el cliente compilado. La auditoría de fase 0 se conserva como informe histórico independiente.

## Fuentes oficiales consultadas

- [Integración React/Tiptap](https://tiptap.dev/docs/editor/getting-started/install/react), [StarterKit y extensiones incluidas](https://tiptap.dev/docs/editor/extensions/functionality/starterkit), [licencia y separación OSS/Pro](https://tiptap.dev/docs/editor/getting-started/overview).
- [Dexie y React](https://dexie.org/docs/Tutorial/React).
- [Requisitos y compilación con Vite](https://vite.dev/guide/) y [nonce de seguridad HTML](https://vite.dev/config/shared-options.html#html-cspnonce).
- [API PDF de Playwright](https://playwright.dev/docs/api/class-page#page-pdf) y [licencia](https://github.com/microsoft/playwright/blob/main/LICENSE).
- [Paged.js](https://pagedjs.org/en/documentation/) y [licencia MIT](https://github.com/pagedjs/pagedjs/blob/main/LICENSE.md).
- [KaTeX local](https://katex.org/docs/node.html) y [licencia MIT](https://github.com/KaTeX/KaTeX/blob/main/LICENSE).
- [Apache ECharts y licencia](https://echarts.apache.org/en/download.html), [OFL de Libertinus](https://github.com/alerque/libertinus/blob/master/OFL.txt).

Python se usa solo para calidad: pypdf 6.21.4 (BSD-3-Clause), pdfplumber 0.11.9 (MIT) y Pillow 13.0.0 (MIT-CMU/HPND según componentes). Fuentes: [pypdf](https://github.com/py-pdf/pypdf), [pdfplumber](https://github.com/jsvine/pdfplumber/blob/stable/LICENSE.txt), [Pillow](https://pillow.readthedocs.io/en/stable/about.html#license). La aplicación exporta PDF sin Python ni ReportLab.

## Recursos institucionales

Ningún logo institucional está incluido. La fase 2 ofrece el catálogo nominal de UC3M, UPM, UCM, UAM, URJC y UAH, verificado en sus webs oficiales; mantiene independientes institución, portada y presentación. Ningún diseño se presenta como formato oficial. El usuario puede aportar un logo autorizado y almacenarlo localmente.

Las fuentes institucionales localizadas en fase 0 siguen siendo referencias para una revisión posterior de cada recurso. Su disponibilidad pública no se interpreta como permiso de redistribución:

| Universidad | Fuente                                                                                                                                                                                                                                              | Estado                                                      |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| UC3M        | [Instrucción de uso de marca de 2021](https://e-archivo.uc3m.es/bitstream/handle/10016/37840/Instruccion_imagen_corporativa_uc3m_2021.pdf?sequence=1)                                                                                               | Uso sujeto a condiciones y autorización; no se redistribuye |
| UPM         | [Identidad gráfica](https://www.upm.es/UPM/SalaPrensa/IdentidadGrafica)                                                                                                                                                                             | Manual localizado; permisos para empaquetar pendientes      |
| UCM         | [Logos de Biblioteca Complutense](https://biblioteca.ucm.es/logos/)                                                                                                                                                                                 | Recursos localizados; permisos para empaquetar pendientes   |
| UAM         | [Imagen corporativa](https://www.uam.es/uam/en/gabinete-comunicacion/imagen-corporativa)                                                                                                                                                            | Manual localizado; permisos para empaquetar pendientes      |
| URJC        | [Manual de identidad visual](https://www.urjc.es/images/Comunicacion/Manual_URJC.pdf)                                                                                                                                                               | Normas localizadas; permisos para empaquetar pendientes     |
| UAH         | [Reglamento de identidad corporativa](https://nueva.uah.es/export/shared/es/conoce-la-uah/organizacion-y-gobierno/.galleries/Galeria-Secretaria-General/Reglamento-para-la-Supervision-de-la-Identidad-Corporativa-de-la-Universidad-de-Alcala.pdf) | Reglamento localizado; permisos para empaquetar pendientes  |

La aplicación no incorpora el logo ficticio del laboratorio a documentos reales. Los PDF de prueba usan nombres y valores demostrativos; no se reutiliza contenido personal/académico de la referencia.

## Incorporación de fase 2

Se añade `@fontsource/source-sans-3` **5.3.1**, licencia **OFL-1.1**, para los presets técnico y moderno. Se consultaron [Fontsource](https://fontsource.org/fonts/source-sans-3) y la [licencia del proyecto Adobe Source Sans](https://github.com/adobe-fonts/source-sans/blob/release/LICENSE.md) antes de instalar. Sus archivos de fuente se empaquetan con la aplicación y se incrustan en PDF sin conexión. Los avisos de licencia se conservan en `docs/third-party`.

Los nombres se verificaron en [UC3M](https://www.uc3m.es/inicio), [UPM](https://www.upm.es/), [UCM](https://www.ucm.es/), [UAM](https://www.uam.es/), [URJC](https://www.urjc.es/) y [UAH](https://www.uah.es/). Estas consultas de desarrollo no se realizan al utilizar la aplicación. No se descargaron ni redistribuyeron escudos.

Las auditorías actuales están en `auditoria-dependencias-fase-2.json` y `auditoria-produccion-fase-2.json`, regeneradas el **5 de diciembre de 2026**: ambas devuelven **cero avisos conocidos**. Se restauró `node_modules` mediante `npm ci`, sin actualizar las versiones del lockfile. Esta respuesta del registro no demuestra por sí sola una corrección ni explica la diferencia con noviembre. Los informes de fase 1 se mantienen como históricos. No se cambió Vite ni se añadió un servicio externo.


## Fase 3 · personalización · 5 de diciembre de 2026

No se añadieron ni actualizaron dependencias. Se reutilizan las familias locales Libertinus Serif y Source Sans 3 ya revisadas y sus avisos OFL conservados en el proyecto. El personalizador no acepta fuentes remotas, CSS ni URLs. La versión de la aplicación pasa a 0.3.0; las versiones de paquetes del lockfile permanecen iguales. La muestra de tabla y los documentos de prueba contienen datos ficticios propios.


## Fase 4 · herramientas académicas · 5 de diciembre de 2026

No se añadieron ni actualizaron paquetes. KaTeX 0.19.1 (MIT) y ECharts 6.1.0 (Apache-2.0), ya instalados y revisados para el laboratorio, pasan a utilizarse también en el editor. Sus avisos están conservados en `docs/third-party`. KaTeX aporta CSS y fuentes empaquetadas, incrustadas localmente al imprimir; no se llama a CDN. ECharts utiliza módulos de líneas, barras, dispersión, ejes, título y leyenda, con representación SVG local.

Se revisaron las opciones oficiales de [KaTeX](https://katex.org/docs/options.html), su [guía de seguridad](https://katex.org/docs/security) y la [representación SVG de ECharts](https://echarts.apache.org/handbook/en/how-to/cross-platform/server/). Se desactivan confianza y macros compartidas, se limitan expansiones y tamaños, y no se aceptan instrucciones de recursos remotos. Las extensiones de nodos se implementan con Tiptap Open Source; no se añaden módulos comerciales. Los parsers CSV/TSV y la cuadrícula son código del proyecto, sin evaluación de fórmulas.

La aplicación pasa a 0.4.0. Las dos imágenes de ensayo se generaron expresamente con rótulos ficticios y no derivan del documento de referencia. Se mantienen los requisitos de conservar los avisos al redistribuir.


## Fase 5 · lectura local de destinos PDF · 5 de diciembre de 2026

Se añade **pdf-lib 1.17.1**, la versión publicada consultada en npm, con licencia MIT. Se revisaron su [repositorio y licencia](https://github.com/Hopding/pdf-lib) y la [API de carga de PDF](https://pdf-lib.js.org/docs/api/classes/pdfdocument) antes de instalar. Se utiliza solo en Node para leer los destinos y las páginas del PDF generado; no reemplaza el motor ni reescribe el documento. No requiere cuentas, claves, red ni servicios externos durante el uso.

La instalación añadió cinco entradas al lockfile, incluida la dependencia y sus transitivas. El inventario actualizado contiene **198** entradas, ninguna sin licencia declarada; sus avisos instalados se copiaron a `docs/third-party`. Las versiones anteriores del resto de paquetes no se actualizaron. Las auditorías guardadas de fase 5, completa y de producción, devuelven cero avisos conocidos. No se interpreta ese resultado como garantía de ausencia de vulnerabilidades.


## Fase 6 · calidad y estabilidad · 5 de diciembre de 2026

No se añaden ni actualizan dependencias. La versión de la aplicación pasa a 0.6.0; las versiones de los paquetes y sus avisos se conservan. Se utilizan los módulos de modelo, vista e historial de ProseMirror ya incluidos en Tiptap. Los documentos extensos contienen datos ficticios propios. El funcionamiento esencial y las pruebas de exportación siguen siendo locales, sin servicios adicionales. No se realiza el empaquetado de distribución de la fase 7.

## Fase 7 · distribución local · 5 de diciembre de 2026

La versión de la aplicación pasa a **0.7.0**. Se revisó el árbol fijado y se regeneraron el inventario de **198 entradas** y sus avisos instalados: ninguna entrada queda sin licencia declarada. No se añadieron ni actualizaron versiones de paquetes. Se revisaron las licencias y avisos que acompañan a los paquetes instalados, incluidas las fuentes OFL, los NOTICE de Apache y los textos MIT/BSD/ISC/0BSD que figuran en el inventario. Los textos completos se conservan en `third-party` y se incluyen en el paquete local, también para los componentes incorporados al cliente compilado.

Las auditorías completa y de producción (`auditoria-dependencias-fase-7.json`, `auditoria-produccion-fase-7.json`) devuelven **cero avisos conocidos** en la consulta del 5 de diciembre de 2026. Esto no es una garantía de ausencia de vulnerabilidades. `versiones-disponibles-fase-7.json` registra versiones más recientes de Tiptap, Playwright, Vite y algunas herramientas/tipos. Se conserva el conjunto exacto probado y se pospone su actualización a un cambio separado, con nueva regresión. Persisten los avisos históricos de obsolescencia del comparador Paged.js; está fuera de la instalación de producción.

La distribución contiene el cliente y servidor compilados, dos hojas de estilo de impresión, la documentación y los avisos de terceros. La instalación con `npm ci --omit=dev` excluye Vite, tsx, TypeScript, Playwright Test y Paged.js. Se mantiene el árbol de dependencias de producción existente, incluidos los paquetes incorporados al cliente; no se ha hecho una poda manual de dependencias que altere la resolución del lockfile.

No se incluyen Node.js ni Chromium en el archivo. Chromium se instala mediante el comando local de Playwright y conserva los avisos de su propia distribución; no se modifican sus binarios ni se redistribuye una copia propia. La instalación inicial usa Internet para descargar estos componentes; el editor, la persistencia, las copias y el PDF funcionan localmente después.

`LICENCIA-PROYECTO.md` deja constancia de que el propietario no ha elegido una licencia pública para el código propio. La preparación de la distribución local no publica el proyecto ni asigna una licencia abierta a ese código. No se incluyen documentos personales ni logos institucionales. Se conservan todos los avisos al copiar el paquete.

Fuentes operativas consultadas: [npm ci y omisión de dependencias de desarrollo](https://docs.npmjs.com/cli/commands/npm-ci/), [npm audit](https://docs.npmjs.com/cli/commands/npm-audit/) y [descarga de Chromium mediante Playwright](https://playwright.dev/docs/browsers). El inventario refleja las versiones instaladas del lockfile, no las últimas versiones disponibles.

La revisión de fase 7 también identifica **12 entradas MPL-2.0** de Lightning CSS y variantes opcionales: son herramientas de compilación, excluidas de `npm ci --omit=dev` y del código ejecutable del paquete entregado. Sus textos se conservan en los avisos generales. `mdn-data` declara CC0-1.0; `pako`, usado por el lector PDF, declara **MIT AND Zlib**: se añade expresamente `third-party/node_modules__pako/NOTICE-Zlib.txt`, copiado de su README interno de zlib, además de su LICENSE raíz. El generador de avisos ya conserva ambos en cada preparación. Las obligaciones de MPL y fuentes se contrastaron con la [FAQ oficial de Mozilla](https://www.mozilla.org/en-US/MPL/2.0/FAQ/) y la [FAQ oficial de OFL](https://openfontlicense.org/ofl-faq/); no se incluyen ni modifican binarios de Lightning CSS en la distribución de ejecución.


## Publicación autorizada · 6 de diciembre de 2026

El usuario autorizó publicar el código en `fabiannavarroo/memorias`, desplegar la edición web en GitHub Pages y distribuir el paquete local mediante GitHub Releases. La versión 0.7.1 añade esa diferenciación de modos y los avisos correspondientes, sin actualizar dependencias. Se conservan los textos de terceros tanto en el paquete local como en la compilación web bajo `avisos/`. El código propio no recibe una licencia abierta por esta publicación. Los apartados históricos que describen el estado privado se refieren al cierre de sus fases.

La corrección 0.7.2 del guardado de enlaces no añade dependencias ni modifica sus versiones o licencias. Su regresión y publicación se documentan en `publicacion.md`.

## PDF en navegador · 0.8.0 · 6 de diciembre de 2026

Se incorporan pdfmake **0.3.16** (MIT), fontkit **3.0.0** (MIT), @mathjax/src **4.1.3** y @mathjax/mathjax-newcm-font **4.1.3** (ambos declaran Apache-2.0), y los tipos de pdfmake **0.3.5** para desarrollo. pdf-lib 1.17.1, ya presente, también lee destinos en el navegador. El resto de versiones fijadas se conserva. El inventario incluye **234 entradas**, ninguna sin licencia declarada; sus textos instalados se incluyen en el paquete y bajo `avisos/` en Pages. Las auditorías completa y de producción (`auditoria-pdf-web.json`, `auditoria-produccion-pdf-web.json`) no registran vulnerabilidades conocidas en esta consulta; no supone garantía de ausencia.

El paquete npm de NewCM declara Apache-2.0 pero omite LICENSE en su raíz. En su carpeta de avisos se conserva esa circunstancia y atribución en NOTICE, el texto Apache distribuido por MathJax y, como documentación adicional de origen, los textos de New Computer Modern y las licencias GUST/LPPL correspondientes. No se incluyen los archivos OTF/TTF originales de CTAN: se distribuyen los datos SVG de la versión npm sin modificarlos. Se conservan también los avisos de PDFKit, svg-to-pdfkit y dependencias transitivas. No se añade una licencia abierta al código propio.

Fuentes: [fuentes de MathJax](https://docs.mathjax.org/en/latest/output/fonts.html), [New Computer Modern en CTAN](https://ctan.org/pkg/newcomputermodern), [licencia GUST](https://www.gust.org.pl/projects/e-foundry/licenses/GUST-FONT-LICENSE.txt) y [LPPL](https://www.latex-project.org/lppl/lppl-1-3c/). La generación utiliza recursos empaquetados del mismo sitio, sin servicios de pago.

## Editor visual de fórmulas · 6 de diciembre de 2026

Con autorización del usuario se incorpora MathLive **0.111.4** (MIT, sin dependencias de ejecución) para el campo visual de fórmulas. Se carga solo al abrir el diálogo de fórmula. No usa CDN ni servicios remotos: reutiliza las fuentes KaTeX ya empaquetadas y tiene los sonidos desactivados. Las fórmulas se siguen guardando como LaTeX y se representan con KaTeX en el editor y el PDF. El inventario pasa a **235 entradas**, ninguna sin licencia declarada, y su aviso se conserva en `third-party/node_modules__mathlive`. Fuente: [documentación y licencia de MathLive](https://github.com/arnog/mathlive/blob/master/LICENSE.txt).

## Logotipos de universidades incluidos · 6 de diciembre de 2026

A petición expresa del usuario, la aplicación incluye los logotipos de las seis universidades del catálogo para que no haya que buscarlos. Al elegir una universidad se añade su logotipo a la portada; se puede quitar o sustituir por uno propio. Los archivos están en `src/institutions/logos/` y se sirven desde el propio sitio, sin peticiones externas. Son renderizados PNG de 960 px generados por Wikimedia Commons a partir de los SVG indicados:

| Universidad | Archivo de origen | Licencia en Commons | Autoría indicada |
|---|---|---|---|
| UC3M | [File:Logo UC3M.svg](https://commons.wikimedia.org/wiki/File:Logo_UC3M.svg) | Dominio público · marca registrada | Manolin160 |
| UPM | [File:Logo Universidad Politécnica de Madrid.svg](https://commons.wikimedia.org/wiki/File:Logo_Universidad_Polit%C3%A9cnica_de_Madrid.svg) | CC BY-SA 4.0 | Marion Moseby |
| UCM | [File:Escudo de la Universidad Complutense de Madrid.svg](https://commons.wikimedia.org/wiki/File:Escudo_de_la_Universidad_Complutense_de_Madrid.svg) | CC BY-SA 3.0 · marca registrada | Comedi |
| UAM | [File:MarcaUAM AhorizontalColor imp.svg](https://commons.wikimedia.org/wiki/File:MarcaUAM_AhorizontalColor_imp.svg) | Dominio público · marca registrada | Universidad Autónoma de Madrid |
| URJC | [File:URJC logo.svg](https://commons.wikimedia.org/wiki/File:URJC_logo.svg) | Dominio público · marca registrada | URJC; SVG de CMetalCore |
| UAH | [File:Universidad de Alcalá (2021) logotipo (cropped).svg](https://commons.wikimedia.org/wiki/File:Universidad_de_Alcal%C3%A1_(2021)_logotipo_(cropped).svg) | Dominio público | Universidad de Alcalá |

La licencia de derechos de autor no autoriza el uso de la marca: los logotipos siguen siendo marcas de cada universidad, que puede regular su uso. Se incluyen solo para que el estudiante identifique su propia universidad en la portada de su trabajo. La aplicación no declara afiliación ni aprobación oficial. Los archivos con CC BY-SA conservan esa licencia y su atribución en esta tabla.

## Color, resaltado y tamaño de letra · 6 de diciembre de 2026

Con autorización del usuario se incorpora @tiptap/extension-text-style **3.34.0** (MIT, misma versión que el resto de Tiptap y sin dependencias de ejecución propias). De ese paquete se usan TextStyle, Color, BackgroundColor y FontSize; el resaltado se guarda como color de fondo, por lo que no hace falta @tiptap/extension-highlight. Los valores se normalizan antes de guardar: colores como `#rrggbb` y tamaños en puntos enteros de 8 a 36; cualquier otro valor, por ejemplo de un pegado, se descarta. El inventario pasa a **236 entradas**, ninguna sin licencia declarada, y su aviso se conserva en `third-party/node_modules__@tiptap__extension-text-style`.
