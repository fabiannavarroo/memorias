import { resolve } from "node:path";
/** Source runs through tsx; emitted files live under runtime/server. */
export const appRoot = resolve(
  import.meta.dirname,
  import.meta.url.endsWith(".ts") ? ".." : "../..",
);
