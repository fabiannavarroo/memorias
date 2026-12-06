# Desarrollo y preparación de la distribución

Requiere Node 24 o superior y npm. Ejecuta desde la raíz del código fuente:

```sh
npm ci
npm run setup:browser
npm run dev
```

El desarrollo usa `tsx`, Vite y recarga local en `127.0.0.1:4173`. Detén el servidor de producción antes de iniciar otro en ese puerto. Las pruebas usan 4174 y perfiles temporales propios.

```sh
npm run check
npm test
npm run build
npm run test:e2e:production
npm run doctor
npm run dist:local
npm run test:distribution
```

`build` verifica TypeScript estricto, compila el cliente en `dist` y emite el servidor y sus módulos en `runtime`. `start` ejecuta ese servidor con Node sin Vite ni tsx. Los recursos de PDF se resuelven desde la raíz de la aplicación, independientemente del directorio de trabajo. No muevas `runtime`, `dist` ni las dos hojas CSS por separado.

`dist:local` vuelve a compilar, recopila licencias y prepara `release/memorias-local-<versión>/` y su `.tar.gz`, con checksum SHA-256 e inventario de archivos. Requiere `tar` disponible para crear el archivo. Usa una lista de inclusión explícita. No incorpora `memoria_borrador.pdf`, la biblioteca del navegador, `tmp`, `output`, pruebas, código TypeScript, Node, Chromium ni `node_modules`. El manifiesto de ejecución y su lockfile conservan las dependencias exactas. No se ejecuta `npm publish` ni se despliega nada.

`test:distribution` extrae el archivo en una carpeta temporal con espacios, verifica hashes y exclusiones, instala mediante `npm ci --omit=dev`, ejecuta instalación de Chromium y diagnóstico, arranca el paquete, comprueba los flujos de navegador y PDF y limpia sus procesos y perfil. La prueba necesita acceso a npm para la instalación inicial. El uso de la aplicación durante la prueba bloquea conexiones externas. No se utiliza la biblioteca ni el portapapeles personal del usuario.

Los validadores independientes de PDF y los scripts de revisión requieren Python, `pypdf`, `pdfplumber`, Pillow y Poppler; son herramientas de calidad y no forman parte del uso normal. Consulta los informes de cada fase para sus resultados y comandos.

Tras modificar dependencias, revisa `npm audit --json`, `npm audit --omit=dev --json`, las licencias y los flujos completos antes de generar otro paquete. No uses `npm audit fix --force` ni actualices automáticamente a versiones mayores. Las actualizaciones disponibles se revisan por separado del paquete estable.
