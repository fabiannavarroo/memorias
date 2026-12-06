# Fase 6 · calidad y estabilidad

Cerrada el **5 de diciembre de 2026**, versión **0.6.0**. Se revisan los flujos principales, persistencia, importación, teclado, copias completas y exportación con documentos largos. El desarrollo se detiene antes de la fase 7.

## Errores reproducidos y corregidos

1. **Guardado al recibir otra edición.** Una edición recibida al notificar «Guardado» podía quedar pendiente sin trabajador. Ahora el trabajador se registra antes de notificar, se relanza si aparece trabajo durante el cierre y `flush()` espera todas las escrituras sucesivas. El estado vuelve a «Guardando» cuando corresponde. Los cambios que llegan antes de iniciar la escritura se agrupan; los que llegan durante una escritura lenta se guardan después. Se mantienen revisión optimista, conflictos entre pestañas y recuperación del último borrador tras errores de cuota.
2. **Cortar y pegar elementos académicos.** Los nodos se serializaban como marcadores de texto y perdían datos. El portapapeles interno versionado conserva fórmulas, tablas, imágenes, gráficas, citas y referencias. Cortar conserva los IDs disponibles; copiar crea IDs y actualiza los destinos copiados. Al pegar entre documentos se incorporan las fichas citadas sin sobrescribir conflictos. Los destinos fuera del fragmento se señalan como ausentes. Se validan datos, tamaño e imágenes antes de modificar contenido y fichas juntos.
3. **Ediciones durante el pegado e historial.** Si cambia el documento, selección o bibliografía mientras se decodifican imágenes, el pegado se cancela con un aviso y conserva la edición posterior. Se puede reintentar. El historial separa el pegado de las pulsaciones anteriores y posteriores; se reprodujo y corrigió un deshacer que agrupaba ambas operaciones. Un fragmento incompatible no cambia el borrador ni bloquea su guardado.
4. **Migración de documentos casi llenos.** Añadir los metadatos de migración podía superar los antiguos 4 MiB. El presupuesto total se amplía a **8 MiB**, anunciado como 8 MB en la interfaz, con 128 bytes de reserva para la copia. Se conservan todos los límites estructurales. Se prueba un registro antiguo de 4 MiB menos 128 bytes, su migración y copia, y un documento actual de 8 MiB menos 128 bytes con recuperación exacta. Un exceso se rechaza antes de guardar.
5. **Cabecera de tabla huérfana.** La revisión ampliada detectó tres casos donde el título y cabecera quedaban al final de una hoja sin la primera fila. Las reglas de fragmentación los mantienen juntos y repiten la cabecera en las hojas sucesivas. La inspección independiente comprueba expresamente estos ocho comienzos de tabla en los dos PDF.

No cambia el esquema 6, el formato de copia 5 ni la versión 3 de IndexedDB. No se añaden ni actualizan dependencias.

## Comprobación de los flujos principales

- **TypeScript estricto y compilación:** correctos, con el aviso conocido del módulo matemático/gráfico de unos 787 kB minificados. No se oculta ni modifica el umbral del aviso.
- **Pruebas unitarias:** **40/40**. Persistencia real con IndexedDB simulado, revisiones y conflictos, colas lentas y reentrantes, cuotas/reintento, migraciones, límites, contenido, estilos, bibliografía y portapapeles entre documentos.
- **Navegador sobre producción compilada:** **48/48**, un trabajador y perfiles aislados en el puerto 4174. Crear, formato, teclado, deshacer/rehacer, guardado, recarga, cierre y reapertura del navegador, búsqueda, renombrado, duplicado, papelera/restauración, copias completas, importaciones inválidas, cuotas, conflictos, plantillas, estilos, herramientas académicas, referencias, vista previa, PDF y ventana de 390 px.
- El caso de escritura lenta sincroniza el comienzo real de la primera escritura antes de producir el siguiente cambio, evitando depender del instante de ejecución de una microtarea.
- Las pruebas del portapapeles usan eventos `ClipboardEvent` con `DataTransfer`; no se lee ni modifica el portapapeles personal del sistema.

## Comprobación de documentos largos

Corpus expresamente ficticio con **100 capítulos adicionales**, **400 párrafos con marcadores únicos**, **cuatro tablas de 180 filas de datos** más cabeceras, diez fórmulas adicionales, imágenes, tres tipos de gráfica, citas, referencias cruzadas y **20 fichas bibliográficas**. La copia completa ocupa **484.636 bytes**.

Se importa, edita y guarda; se cierra completamente el contexto persistente del navegador y se reabre con el mismo perfil temporal; se compara el árbol completo y las fichas; se cambia de plantilla conservando el contenido; se exportan dos PDF; se importa la copia como documento independiente y se vuelve a comparar todo el contenido. No hubo errores de ejecución ni peticiones externas registradas.

La última ejecución midió aproximadamente **1,2 s** de importación/apertura, **0,8 s** de edición y copia, **1,5 s** de cierre/reapertura y **1,4 s** por exportación. Son medidas de este equipo y corpus, sin garantía para otros documentos o equipos. Los valores exactos están en `output/pdf/fase-6-rendimiento.json`.

## Comprobación independiente de PDF

**4.415/4.415 condiciones** correctas en:

| Plantilla | Páginas | Páginas de índice |
| --- | ---: | ---: |
| Académica clásica | 135 | 4 |
| Técnica minimalista | 147 | 4 |

Se comprueban los 400 marcadores de párrafo y las 720 filas exactamente una vez, los marcadores finales y la edición persistida, las veinte fichas, destinos y números reales del índice, numeración correlativa, portada sin número, cabeceras repetidas, primeros registros junto a sus títulos, A4, glifos dentro del papel y fuentes incrustadas. Se conservan además las regresiones: **801/801** condiciones de referencias de fase 5, **629/629** académicas de fase 4, **153/153** de estilos y **294/294** de plantillas.

Se renderizaron las **282 páginas** de ambos PDF con Poppler, con mosaicos completos y revisión ampliada de portada, índice, fórmulas, gráficas, comienzos y continuaciones de tablas y bibliografía. Tras corregir las cabeceras huérfanas, no se observaron recortes ni solapamientos en los ejemplos revisados. La extracción de texto complementa esa revisión visual.

## Archivos y reproducción

Implementación principal: `src/persistence/session.ts`, `src/editor/clipboard.ts`, `src/ui/TextEditor.tsx`, `src/ui/Workspace.tsx`, `src/domain/project.ts`, `src/transfer/backup.ts`, `src/ui/Dashboard.tsx`, `server/index.ts` y `src/pdf/academic.css`.

Regresiones nuevas: `tests/stability.test.ts`, `tests/clipboard.test.ts`, `tests/stability-fixture.ts`, `tests/e2e/stability.spec.ts`. `tests/project.test.ts` sincroniza la escritura lenta y utiliza el límite actual.

Salidas: `output/pdf/fase-6-largo-academica-clasica.pdf`, `fase-6-largo-tecnica-minimalista.pdf`, `validacion-fase-6.json`, `fase-6-rendimiento.json`, `fase-6-smoke.json` y mosaicos `fase-6-revision-*.png`. Páginas ampliadas y PDF de la comprobación de arranque en `tmp/pdfs/fase-6`.

```sh
npm run build
npm test
npm run test:e2e:production
npm run pdf:validate:stability
npm run pdf:validate:references
npm run pdf:validate:academic
npm run pdf:validate:styles
npm run pdf:validate:templates
python3 scripts/render_stability_review.py
```

La inspección utiliza Python con `pdfplumber`, `pypdf`, Pillow y Poppler; no se requieren para el funcionamiento de la aplicación. En esta sesión se usó el Python del entorno Codex. Las pruebas utilizan perfiles temporales propios y no la biblioteca del usuario.

## Estado final y límites

La aplicación compilada **0.6.0** queda arrancada en `http://127.0.0.1:4173`. Una comprobación adicional con navegador aislado importó el documento completo y descargó un PDF de siete páginas, sin errores ni peticiones externas. Para cargar el código nuevo, recarga las pestañas abiertas manteniendo dirección, navegador y perfil habituales.

El funcionamiento esencial continúa gratuito y local. Se conserva `memoria_borrador.pdf`, sin mover ni modificar, con SHA-256 `f20711cf1133179c6b8757c91a0828519440d78db7706f07a010e5b19d77022c`. No se hicieron commits, despliegues ni empaquetado para distribución.

Se mantienen un millón de caracteres, 30.000 nodos, profundidad 24, 100 elementos académicos, tablas de hasta 201 × 12, 200 referencias y límites propios de imágenes/fórmulas/gráficas. El índice y el servicio PDF mantienen sus controles de desbordamiento y su tiempo máximo. Los resultados no certifican documentos arbitrarios de 500 páginas, Safari, otros sistemas operativos, un móvil físico ni PDF/UA. Las copias editables descargadas siguen siendo necesarias ante borrado del almacenamiento del navegador. La importación de una copia crea otro documento; no sustituye el original. Deshacer un pegado de otro documento puede dejar fichas incorporadas sin citas, disponibles para reutilizar o eliminar manualmente.

**Fase 6 completada. No se ha iniciado la fase 7.**
