# Fase 7 · preparación para distribuir

Completada el **5 de diciembre de 2026**, versión **0.7.0**. La aplicación queda preparada como distribución local con instalación, uso, actualización, recuperación, desarrollo y licencias documentados. No se publica ni despliega y no se contratan servicios.

## Distribución e instalación

Se entrega `release/memorias-local-0.7.0.tar.gz` (**1.822.217 bytes**), su checksum `.sha256` y la carpeta de ejecución equivalente. Incluye **236 archivos inventariados**, más `MANIFIESTO.json`, con hashes SHA-256 individuales. Checksum final del archivo:

```text
a9b84f3f255a8949ae4b9d76d02a661f8bef6bf7523861da5efee19074d39d16
```

La lista explícita de inclusión contiene cliente y servidor compilados, dos hojas de estilo de impresión, manifiesto y lockfile de ejecución, diagnóstico, guías, auditorías y avisos de terceros. No incluye `memoria_borrador.pdf`, otros PDF, copias `.memorias`, almacenamiento del navegador, pruebas, resultados, código TypeScript, Node.js, Chromium ni `node_modules`.

No es un instalador autónomo para doble clic. Requiere **Node.js 24 o superior y npm**. La instalación inicial usa Internet para dependencias y Chromium; después el uso esencial es gratuito y local:

```sh
npm ci --omit=dev
npm run setup:browser
npm run doctor
npm start
```

Se ejecutan desde la carpeta extraída. El arranque habitual solo requiere `npm start` y abrir `http://127.0.0.1:4173`. Mantén la terminal abierta y usa Ctrl+C para detenerlo. Los requisitos, actualización y errores habituales están en `docs/instalacion.md`; todas las herramientas y límites de uso en `docs/manual-de-uso.md`. `LEEME.md` del paquete ofrece el inicio rápido.

Para actualizar, se descargan copias de los documentos importantes, se detiene la instancia anterior y se extrae otra carpeta. La biblioteca permanece en IndexedDB: misma dirección, puerto, navegador y perfil. Cambiar de carpeta no migra documentos a otro equipo. La instalación no borra el almacenamiento del navegador.

## Scripts y compilación

- `dev`: conserva tsx y Vite para desarrollo local.
- `check`, `test`, `test:e2e:production`: TypeScript estricto y regresiones.
- `build`: verifica tipos, compila el cliente a `dist` y emite servidor/módulos a `runtime` con `tsconfig.server.json`.
- `start`: ejecuta `node runtime/server/index.js --production`, sin herramientas de desarrollo.
- `setup:browser`: instala Chromium mediante el Playwright fijado.
- `doctor`: comprueba Node, artefactos, recursos locales, Chromium y una exportación PDF mínima; da una acción concreta si falta el navegador.
- `dist:local`: compila, recopila licencias y genera carpeta, archivo y hashes mediante lista de inclusión.
- `test:distribution`: extrae e instala el paquete en una carpeta temporal con espacios y verifica sus flujos.
- `pdf:validate:distribution`: inspecciona independientemente los PDF del paquete instalado.

`server/paths.ts` resuelve la raíz tanto desde TypeScript de desarrollo como desde JavaScript emitido. Se comprobó el arranque de la distribución desde un directorio de trabajo distinto. Las fuentes y hojas CSS de impresión se leen de la instalación, sin rutas del equipo del desarrollador.

No cambia el esquema 6 de contenido, la copia editable 5 ni IndexedDB 3. No se modifica la interfaz ni se elimina funcionalidad. La compilación conserva el aviso conocido del módulo matemático/gráfico de unos 787 kB minificados; no se oculta el umbral.

## Revisión de dependencias y licencias

Se mantienen todas las versiones fijadas y el árbol del lockfile. No se añaden dependencias. Se consultaron las auditorías completa y de producción: **cero avisos conocidos** en ambas, sin interpretarlo como garantía absoluta. Los informes están en `auditoria-dependencias-fase-7.json` y `auditoria-produccion-fase-7.json`.

`versiones-disponibles-fase-7.json` registra las actualizaciones disponibles. Se conserva el conjunto probado; las actualizaciones de Tiptap, Playwright, Vite y herramientas/tipos quedan registradas para un cambio separado. No se ejecutó una actualización forzada. Paged.js y sus dependencias obsoletas siguen limitados al comparador de desarrollo y quedan fuera de la instalación de producción.

El inventario tiene **198 entradas**, con identificación de dependencias de desarrollo y opcionales, ninguna sin licencia declarada: 136 MIT, 28 Apache-2.0, 12 MPL-2.0, 9 ISC, 6 0BSD, 3 BSD-3-Clause, 2 OFL-1.1, 1 CC0-1.0 y 1 MIT AND Zlib. Las doce MPL corresponden a Lightning CSS y variantes de compilación; no se distribuyen sus binarios ni forman parte del código de ejecución. Se conservaron los textos y NOTICE disponibles, incluidos los de las fuentes.

Se detectó que el LICENSE raíz de Pako solo recogía MIT pese a declarar también Zlib. El generador ahora copia además el aviso íntegro de su README interno de zlib a `docs/third-party/node_modules__pako/NOTICE-Zlib.txt`. Se incluye en el paquete final.

Node y Chromium se instalan por separado y conservan sus propios avisos; no se redistribuyen sus binarios en este archivo. No se incluyen logos universitarios. `LICENCIA-PROYECTO.md` deja constancia de que el propietario no ha asignado una licencia pública al código propio. La preparación local no publica el proyecto ni le asigna una licencia abierta. Fuentes consultadas y detalles en `docs/licencias.md`.

## Comprobación de los flujos principales

**40/40 pruebas unitarias**, **48/48 recorridos de navegador sobre producción compilada** y TypeScript/compilación correctos. Cubren creación, selección institucional, portada, formato, estilos, teclado, guardado, recuperación tras cerrar, cuotas, conflictos, copias, papelera, herramientas académicas, bibliografía, referencias, vista previa, PDF y pantalla de 390 px.

Se comprobaron además el servidor de desarrollo en 4176 y su respuesta HTTP 200; se detuvo después de la prueba. El servidor de producción conserva escucha exclusiva en `127.0.0.1` y sus controles de sesión/origen.

## Comprobación de una instalación limpia

**19/19 comprobaciones** correctas del paquete final, registradas en `verificacion-distribucion-fase-7.json`:

- Checksum del archivo y todos los hashes individuales; exclusión de documentos personales y resultados.
- Extracción en carpeta temporal con espacios, fuera del proyecto; `npm ci --omit=dev` real con `node_modules` nuevo.
- Ausencia de tsx, Vite, TypeScript, Playwright Test, Paged.js y Lightning CSS.
- Instalación de Chromium, diagnóstico correcto y diagnóstico fallido con instrucciones cuando se simula su ausencia.
- Arranque del JavaScript emitido desde otra carpeta de trabajo, en 4175.
- Crear con UC3M, editar, guardar y recuperar tras recarga.
- Importar y descargar copia completa sin pérdida, cambiar de plantilla conservando el contenido.
- Vista previa y PDF con fórmulas, tablas, imágenes, gráficas y referencias.
- Exportación del documento de 100 capítulos y ausencia de errores de navegador y peticiones externas.

La prueba usó perfiles aislados y bloqueó conexiones externas durante el uso de la aplicación. La instalación inicial sí accedió a npm; el comando de instalación de Chromium pudo reutilizar la caché existente de este equipo. No se certifica una instalación en un sistema operativo recién instalado ni en Windows/Linux. Se limpiaron procesos, carpeta y perfil temporales. No se accedió a la biblioteca ni al portapapeles personal.

| Recorrido verificado | Evidencia |
| --- | --- |
| Interfaz → guardado → recuperación | Texto confirmado tras recarga del paquete instalado. |
| Copia → importación → documento independiente | Comparación del árbol completo descargado y sus datos. |
| Diseño → contenido | Comparación exacta antes y después de cambiar plantilla. |
| Interfaz → API local → Chromium → PDF | Descargas reales de 7 y 135 páginas desde la instalación extraída. |
| Recursos de instalación → impresión | Fuentes incrustadas, imágenes, matemáticas y tablas verificadas en los PDF. |

## Comprobación de las exportaciones PDF

**2.247/2.247 condiciones** correctas en `fase-7-distribucion.pdf` (**7 páginas**) y `fase-7-distribucion-largo.pdf` (**135 páginas**, índice de cuatro páginas). Se comprueban texto seleccionable, portada sin número, referencias, figuras, índice frente a sus destinos reales, numeración, glifos dentro del papel y fuentes incrustadas. En el documento largo se conservan exactamente una vez los **400 párrafos con marcadores** y las **720 filas de tablas extensas**, las veinte fichas y el marcador final; cabeceras repetidas y títulos junto a primeras filas.

Se renderizaron y revisaron las **142 páginas** mediante mosaicos, además de ampliar páginas de fórmulas, tablas y bibliografía. No se observaron recortes ni solapamientos en los ejemplos revisados. Resultados en `output/pdf/validacion-fase-7.json`; revisión en `fase-7-revision-*.png` y `tmp/pdfs/fase-7`.

Las regresiones independientes también pasan: **4.415/4.415** condiciones de estabilidad de fase 6, **801/801** de referencias, **629/629** académicas, **153/153** de estilos y **294/294** de plantillas.

## Reproducir

```sh
npm run check
npm test
npm run build
npm run test:e2e:production
npm run dist:local
npm run test:distribution
npm run pdf:validate:distribution
python3 scripts/render_distribution_review.py
```

Los validadores y mosaicos necesitan las herramientas Python/Poppler de calidad; la aplicación y su distribución no. En esta sesión se utilizó el Python del entorno Codex. El archivo comprimido se genera con `tar`; la instalación de ejecución no necesita compilar.

## Entrega y límites

La versión **0.7.0** queda arrancada con Node en `http://127.0.0.1:4173`. Recarga las pestañas abiertas para cargar el cliente actual. El funcionamiento esencial sigue siendo gratuito y local, sin cuentas, APIs ni servicios de pago.

Se conserva `memoria_borrador.pdf`, sin mover ni modificar, con SHA-256 `f20711cf1133179c6b8757c91a0828519440d78db7706f07a010e5b19d77022c`. El paquete no contiene ese documento ni sus datos. No se realizaron commits, publicaciones, despliegues ni contrataciones.

El paquete de ejecución se ha probado en este Mac con Chromium. No se certifican otros sistemas, Safari, firma de instaladores, un móvil físico, PDF/UA ni cualquier documento de 500 páginas. Continúan los límites de fase 6 y la necesidad de descargar copias editables ante borrado del almacenamiento del navegador. La distribución y la licencia pública del código propio son decisiones distintas: esta entrega prepara el uso local sin publicar el proyecto.
