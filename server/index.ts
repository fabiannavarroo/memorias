import { appRoot } from "./paths.js";
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import {
  MAX_PROJECT_BYTES,
  validateProject,
  ValidationError,
} from "../src/domain/project.js";
import { generatePdf } from "./pdf.js";
const port = Number(process.env.MEMORIAS_PORT ?? 4173);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw new Error("Puerto local inválido.");
const origin = `http://127.0.0.1:${port}`;
const token = randomBytes(32).toString("hex");
const nonce = randomBytes(18).toString("base64");
const production = process.argv.includes("--production");
let exporting = false;
let vite: import("vite").ViteDevServer | undefined;
const dist = resolve(appRoot, "dist");
const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};
function json(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}
async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string);
    size += bytes.length;
    if (size > MAX_PROJECT_BYTES)
      throw new ValidationError("El documento supera el límite de 8 MB.");
    chunks.push(bytes);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new ValidationError("No se ha podido leer el documento.");
  }
}
async function handle(req: IncomingMessage, res: ServerResponse) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Security-Policy",
    `default-src 'self'; script-src 'self' 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self' ws://127.0.0.1:${port}; frame-src 'self' blob:; object-src 'self' blob:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`,
  );
  if (req.headers.host !== `127.0.0.1:${port}`)
    return json(res, 403, {
      error: "Abre la aplicación desde su dirección local 127.0.0.1.",
    });
  if (
    (req.headers.origin && req.headers.origin !== origin) ||
    req.headers["sec-fetch-site"] === "cross-site"
  )
    return json(res, 403, { error: "Origen no autorizado." });
  const path = new URL(req.url ?? "/", origin).pathname;
  if (path === "/api/session" && req.method === "GET")
    return json(res, 200, { token });
  if (path === "/api/pdf" && req.method === "POST") {
    const supplied = req.headers["x-memorias-token"];
    if (
      req.headers.origin !== origin ||
      typeof supplied !== "string" ||
      supplied.length !== token.length ||
      !timingSafeEqual(Buffer.from(supplied), Buffer.from(token))
    )
      return json(res, 403, {
        error:
          "La sesión local no es válida. Recarga la aplicación e inténtalo de nuevo.",
      });
    if (!req.headers["content-type"]?.startsWith("application/json"))
      return json(res, 415, { error: "Formato de documento no compatible." });
    if (exporting)
      return json(res, 429, {
        error:
          "Ya se está preparando otro PDF. Espera unos segundos y vuelve a intentarlo.",
      });
    exporting = true;
    try {
      const project = validateProject(await readBody(req));
      const { buffer: bytes, pages } = await generatePdf(project);
      res.writeHead(200, {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="documento.pdf"',
        "Content-Length": bytes.length,
        "X-Memorias-Pages": String(pages),
      });
      res.end(bytes);
    } catch (error) {
      const validation = error instanceof ValidationError;
      const message = validation
        ? error.message
        : error instanceof Error && error.message.startsWith("Hay contenido")
          ? error.message
          : "No se ha podido generar el PDF. Comprueba que Chromium está instalado y vuelve a intentarlo; tu documento sigue guardado.";
      json(res, validation ? 400 : 500, { error: message });
    } finally {
      exporting = false;
    }
    return;
  }
  if (path.startsWith("/api/"))
    return json(res, 404, { error: "Esta operación no está disponible." });
  if (!["GET", "HEAD"].includes(req.method ?? ""))
    return json(res, 405, { error: "Método no permitido." });
  if (vite) {
    vite.middlewares(req, res);
    return;
  }
  let file: string;
  try {
    file = resolve(dist, `.${decodeURIComponent(path)}`);
  } catch {
    return json(res, 400, { error: "Ruta no válida." });
  }
  if (file !== dist && !file.startsWith(dist + sep))
    return json(res, 403, { error: "Ruta no permitida." });
  try {
    if (!(await stat(file)).isFile()) file = resolve(dist, "index.html");
  } catch {
    if (extname(file))
      return json(res, 404, { error: "Archivo no encontrado." });
    file = resolve(dist, "index.html");
  }
  const bytes = await readFile(file);
  res.writeHead(200, {
    "Content-Type": mime[extname(file)] ?? "application/octet-stream",
  });
  res.end(req.method === "HEAD" ? undefined : bytes);
}
const server = createServer((req, res) => {
  void handle(req, res).catch(() => {
    if (!res.headersSent)
      json(res, 500, {
        error:
          "No se ha podido abrir la aplicación. Comprueba que has ejecutado npm run build.",
      });
    else res.end();
  });
});
if (!production) {
  const { createServer: createViteServer } = await import("vite");
  vite = await createViteServer({
    html: { cspNonce: nonce },
    server: { middlewareMode: true, ws: { server } },
    appType: "spa",
  });
} else await stat(resolve(dist, "index.html"));
server.requestTimeout = 60_000;
server.headersTimeout = 10_000;
server.listen(port, "127.0.0.1", () =>
  console.log(
    `Memorias · ${origin} · ${production ? "aplicación local" : "desarrollo"}`,
  ),
);
server.on("error", (error) => {
  console.error("No se pudo abrir el servidor local:", error.message);
  process.exitCode = 1;
  void vite?.close();
});
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => {
    server.close();
    void vite?.close().finally(() => process.exit(0));
    if (!vite) process.exit(0);
  });
