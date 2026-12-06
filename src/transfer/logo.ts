import { MAX_LOGO_BYTES, type LocalLogo } from "../domain/logo.js";
export async function readLogo(file: File): Promise<LocalLogo> {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 5_000_000
  )
    throw new Error("Elige una imagen PNG, JPEG o WebP de menos de 5 MB.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("No se ha podido leer esta imagen. Elige otro archivo.");
  }
  try {
    if (
      !bitmap.width ||
      !bitmap.height ||
      bitmap.width * bitmap.height > 25_000_000
    )
      throw new Error(
        "La imagen es demasiado grande. Usa un logotipo de menos de 25 megapíxeles.",
      );
    const scale = Math.min(1, 1000 / bitmap.width, 1000 / bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas
      .getContext("2d")!
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/png");
    if (dataUrl.length > (MAX_LOGO_BYTES * 4) / 3)
      throw new Error(
        "El logotipo ocupa demasiado espacio. Usa una imagen más sencilla.",
      );
    return { name: file.name.slice(0, 180), dataUrl };
  } finally {
    bitmap.close();
  }
}

/** Resource decoding is completed before an imported document is written. */
export async function assertLogoDecodes(logo: LocalLogo | null): Promise<void> {
  if (!logo) return;
  const payload = logo.dataUrl.split(",")[1];
  if (!payload)
    throw new Error("No se puede leer un recurso de imagen de la copia.");
  const bytes = Uint8Array.from(atob(payload), (c) => c.charCodeAt(0));
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  } catch {
    throw new Error(
      "Una imagen de la copia está dañada. No se ha importado ningún documento.",
    );
  }
  try {
    if (
      !image.width ||
      !image.height ||
      image.width > 1000 ||
      image.height > 1000
    )
      throw new Error("Una imagen de la copia tiene un tamaño no compatible.");
  } finally {
    image.close();
  }
}
