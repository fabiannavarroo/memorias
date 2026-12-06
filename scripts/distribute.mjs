import { cp, mkdir, readFile, writeFile, rm, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve, relative } from "node:path";
import { spawnSync } from "node:child_process";
const root = resolve(import.meta.dirname, "..");
const pkg = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));
if (!/^\d+\.\d+\.\d+$/.test(pkg.version))
  throw Error("Versión no válida para distribuir.");
const name = `memorias-local-${pkg.version}`,
  release = resolve(root, "release"),
  destination = resolve(release, name);
await mkdir(release, { recursive: true });
await rm(destination, { recursive: true, force: true });
await mkdir(destination);
// Allowlist: never copy a workspace wholesale or include user documents / browser data.
const included = [
  "runtime",
  "dist",
  "src/pdf/academic.css",
  "src/templates/document.css",
  "scripts/doctor.mjs",
  "docs/instalacion.md",
  "docs/manual-de-uso.md",
  "docs/desarrollo.md",
  "docs/licencias.md",
  "docs/pdf-en-navegador.md",
  "docs/auditoria-pdf-web.json",
  "docs/auditoria-produccion-pdf-web.json",
  "docs/auditoria-dependencias-fase-7.json",
  "docs/auditoria-produccion-fase-7.json",
  "docs/licencias-instaladas.json",
  "docs/third-party",
  "LICENCIA-PROYECTO.md",
];
for (const path of included) {
  await mkdir(resolve(destination, path, ".."), { recursive: true });
  await cp(resolve(root, path), resolve(destination, path), {
    recursive: true,
  });
}
const manifest = {
  name: pkg.name,
  version: pkg.version,
  private: true,
  type: "module",
  description: pkg.description,
  engines: pkg.engines,
  scripts: {
    start: "node runtime/server/index.js --production",
    "setup:browser": "playwright install chromium",
    doctor: "node scripts/doctor.mjs",
  },
  dependencies: pkg.dependencies,
};
await writeFile(
  resolve(destination, "package.json"),
  JSON.stringify(manifest, null, 2) + "\n",
);
const lock = JSON.parse(
  await readFile(resolve(root, "package-lock.json"), "utf8"),
);
delete lock.packages[""].devDependencies;
await writeFile(
  resolve(destination, "package-lock.json"),
  JSON.stringify(lock, null, 2) + "\n",
);
await writeFile(
  resolve(destination, "LEEME.md"),
  `# Memorias ${pkg.version} · distribución local\n\nRequiere Node.js 24 o superior y npm. Extrae toda la carpeta en una ubicación propia. Desde esa carpeta:\n\n\x60\x60\x60sh\nnpm ci --omit=dev\nnpm run setup:browser\nnpm run doctor\nnpm start\n\x60\x60\x60\n\nAbre http://127.0.0.1:4173 y mantén la terminal abierta. Ctrl+C detiene el servidor. La instalación inicial usa Internet; después el uso es local. No incluye Node.js, Chromium ni documentos personales.\n\nConsulta [Instalación y actualización](docs/instalacion.md), [Manual de uso](docs/manual-de-uso.md) y [Licencias](docs/licencias.md). Mantén todos los archivos de avisos. Usa siempre la misma dirección, navegador y perfil para recuperar tu biblioteca. Descarga copias editables antes de cambiar de equipo, perfil o borrar almacenamiento.\n`,
);
async function files(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const list = [];
  for (const entry of entries) {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) list.push(...(await files(path)));
    else if (entry.isFile()) list.push(path);
    else throw Error("La distribución no debe contener enlaces simbólicos.");
  }
  return list;
}
const rows = [];
for (const path of (await files(destination)).sort()) {
  const bytes = await readFile(path);
  rows.push({
    path: relative(destination, path).replaceAll("\\", "/"),
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  });
}
await writeFile(
  resolve(destination, "MANIFIESTO.json"),
  JSON.stringify({ name, version: pkg.version, files: rows }, null, 2) + "\n",
);
const archive = resolve(release, name + ".tar.gz");
const result = spawnSync("tar", ["-czf", archive, "-C", release, name], {
  stdio: "inherit",
  env: { ...process.env, COPYFILE_DISABLE: "1" },
});
if (result.error) throw result.error;
if (result.status !== 0)
  throw Error(
    "No se pudo crear el archivo tar.gz. Comprueba que tar está instalado.",
  );
const hash = createHash("sha256")
  .update(await readFile(archive))
  .digest("hex");
await writeFile(archive + ".sha256", `${hash}  ${name}.tar.gz\n`);
console.log(
  `Preparado ${archive}\nSHA-256 ${hash}\n${rows.length} archivos; sin Node.js, node_modules, Chromium ni documentos de usuario.`,
);
