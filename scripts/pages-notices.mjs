import { cp, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const root = resolve(import.meta.dirname, "..");
const target = resolve(root, "pages-dist/avisos");
await mkdir(target, { recursive: true });
await cp(resolve(root, "docs/third-party"), resolve(target, "third-party"), {
  recursive: true,
});
for (const name of ["LICENCIA-PROYECTO.md", "docs/licencias-instaladas.json"])
  await cp(resolve(root, name), resolve(target, name.split("/").at(-1)));
await writeFile(resolve(root, "pages-dist/.nojekyll"), "");
