# Instalación, actualización y recuperación

## Usar la web sin instalar

Abre [Memorias](https://fabiannavarroo.github.io/memorias/). Puedes editar, guardar, previsualizar y descargar PDF directamente. No necesitas Node, Chromium instalado por separado, cuentas ni servicios de pago. El navegador descarga los recursos del sitio; el documento se procesa en tu equipo. Esta guía describe la alternativa local.

## Requisitos de la alternativa local

Node.js **24 o superior**, npm incluido con Node y un sistema compatible con Chromium de Playwright. Probado en macOS con Node 24; Windows y Linux no están certificados en este proyecto. La descarga inicial de dependencias y Chromium necesita Internet y espacio libre para ambos. No se requieren Python, cuentas ni claves de API para usar Memorias.

La distribución contiene cliente y servidor compilados. No incluye Node, `node_modules`, Chromium ni documentos personales. No es un instalador autónomo ni una aplicación firmada para doble clic.

## Instalar el paquete local

1. Extrae **toda** la carpeta `memorias-local-0.8.0` del archivo `.tar.gz`. Puedes usar un descompresor o `tar -xzf memorias-local-0.8.0.tar.gz` desde una terminal. El archivo `.sha256` permite comprobar que la copia coincide con el paquete entregado; no es una firma digital.
2. Abre Terminal en macOS/Linux o PowerShell en Windows y entra en la carpeta extraída. Por ejemplo: `cd "ruta/a/memorias-local-0.8.0"`.
3. Ejecuta los comandos siguientes, uno por uno, y comprueba que no terminan con error:

```sh
npm ci --omit=dev
npm run setup:browser
npm run doctor
npm start
```

La primera orden instala el árbol fijado en `package-lock.json` sin herramientas de desarrollo. La segunda instala Chromium mediante la versión incluida de Playwright. En Linux pueden faltar bibliotecas del sistema: consulta la documentación de Playwright y, si corresponde, ejecuta `npx playwright install --with-deps chromium` con los permisos requeridos por tu equipo. No instala ni sustituye tu navegador habitual.

Abre **http://127.0.0.1:4173** en tu navegador. Mantén la terminal abierta; **Ctrl+C** detiene el servidor. Para próximos usos solo necesitas entrar en la carpeta y ejecutar `npm start`. Tras completar la instalación, la edición, las copias y el PDF funcionan sin conexión a Internet, manteniendo el servidor local en marcha.

El servidor escucha en la dirección local `127.0.0.1`. No hay que abrir puertos del router ni publicar el proyecto. El puerto ocupado produce un error; no se cambia automáticamente.

## Instalar desde el código fuente

```sh
npm ci
npm run setup:browser
npm run build
npm run doctor
npm start
```

Desde el código fuente se instalan también las herramientas de compilación. Tras compilar, `npm start` ejecuta JavaScript con Node, sin `tsx` ni Vite. El paquete ya compilado no requiere ejecutar `npm run build`.

## Actualizar sin perder la biblioteca

Antes de actualizar, descarga copias `.memorias` de tus documentos importantes. Detén el servidor anterior con Ctrl+C. Extrae la nueva versión en una carpeta separada, instala sus dependencias y Chromium y ejecuta el diagnóstico. Arranca una sola instancia en **el mismo puerto 4173** y recarga las pestañas abiertas.

La biblioteca vive en IndexedDB del navegador, no en la carpeta de la aplicación. Mantén **la misma dirección completa, navegador y perfil**. Cambiar a `localhost`, usar otro puerto, un perfil privado o un navegador distinto puede mostrar otra biblioteca. Mover la carpeta del programa no traslada los documentos a otro equipo.

No se borra ni sustituye automáticamente la biblioteca durante la instalación. Una copia importada siempre crea otro documento; no reemplaza el original. Para cambiar de equipo, exporta copias y luego impórtalas en la biblioteca del equipo nuevo.

## Problemas habituales

| Situación | Acción |
| --- | --- |
| `node` o `npm` no se reconoce | Instala Node compatible y vuelve a abrir la terminal. |
| Falla `npm ci` | Comprueba conexión, permisos de la carpeta y que `package.json` y `package-lock.json` proceden del mismo paquete. No borres el lockfile para resolverlo. |
| Falta Chromium o falla el PDF | Ejecuta `npm run setup:browser` y `npm run doctor`; revisa las bibliotecas del sistema en Linux. |
| Falta `runtime` o `dist` | Vuelve a extraer todo el paquete; desde código fuente, ejecuta `npm run build`. |
| Puerto ocupado / `EADDRINUSE` | Detén la instancia anterior de Memorias. No cambies de puerto si quieres conservar el acceso a la misma biblioteca. |
| Biblioteca vacía | Verifica dirección, navegador y perfil. Importa una copia si cambiaste de equipo. |
| Aviso de cuota | Descarga una copia del borrador; libera espacio y reintenta guardar sin cerrar la pestaña. |
| El PDF señala desbordamiento o referencia ausente | Corrige el contenido indicado; el documento guardado se conserva. |

## Desinstalar

Descarga primero las copias que necesites. Detén el servidor y elimina la carpeta extraída. Esto no borra IndexedDB del navegador. Borrar los datos del sitio en el navegador sí elimina su biblioteca. Chromium descargado por Playwright ocupa una caché separada que puede compartir con otros proyectos; no se elimina automáticamente.

## Fuentes de los comandos

La instalación usa las opciones documentadas de [npm ci](https://docs.npmjs.com/cli/commands/npm-ci/) y la instalación de [navegadores de Playwright](https://playwright.dev/docs/browsers). Sus requisitos actuales figuran en [la documentación de Playwright](https://playwright.dev/docs/intro#system-requirements). Se mantienen las versiones fijadas del paquete, sin instalar versiones nuevas mediante `npx` durante el uso habitual.
