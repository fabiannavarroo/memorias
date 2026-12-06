import {
  readFile,
  writeFile,
  mkdir,
  readdir,
  copyFile,
} from "node:fs/promises";
import { resolve } from "node:path";
const root = resolve(import.meta.dirname, "..");
const lock = JSON.parse(
  await readFile(resolve(root, "package-lock.json"), "utf8"),
) as {
  packages: Record<
    string,
    {
      version?: string;
      license?: string;
      dev?: boolean;
      optional?: boolean;
      deprecated?: string;
    }
  >;
};
const rows = Object.entries(lock.packages)
  .filter(([name]) => name)
  .map(([name, p]) => ({
    name: name.replace("node_modules/", ""),
    version: p.version,
    developmentOnly: p.dev === true,
    optional: p.optional === true,
    license: p.license ?? "REVISAR",
    ...(p.deprecated ? { deprecated: p.deprecated } : {}),
  }));
await mkdir(resolve(root, "docs"), { recursive: true });
await writeFile(
  resolve(root, "docs/licencias-instaladas.json"),
  JSON.stringify(rows, null, 2),
);
for (const [path] of Object.entries(lock.packages).filter(([name]) => name)) {
  const dir = resolve(root, path);
  const files = await readdir(dir).catch(() => []); // Optional packages for other platforms may be absent.
  for (const file of files.filter((name) =>
    /^(license|licence|copying|notice|copyright)(\.|$)/i.test(name),
  )) {
    const destination = resolve(
      root,
      "docs/third-party",
      path.replaceAll("/", "__"),
    );
    await mkdir(destination, { recursive: true });
    await copyFile(resolve(dir, file), resolve(destination, file));
  }
}
console.log(
  `${rows.length} paquetes en el lockfile; ${rows.filter((r) => r.license === "REVISAR").length} sin licencia declarada. Avisos de paquetes instalados copiados a docs/third-party.`,
);

// Pako declares MIT AND Zlib; its zlib notice lives below the package root.
await mkdir(resolve(root, "docs/third-party/node_modules__pako"), {
  recursive: true,
});
await copyFile(
  resolve(root, "node_modules/pako/lib/zlib/README"),
  resolve(root, "docs/third-party/node_modules__pako/NOTICE-Zlib.txt"),
);
