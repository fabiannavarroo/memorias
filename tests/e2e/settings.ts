import type { Page } from "@playwright/test";
/** Abre el panel único de ajustes en la pestaña indicada. */
export async function openSettings(
  page: Page,
  tab: "Universidad" | "Estilo" | "Referencias",
) {
  const button = page.getByRole("button", { name: "Ajustes", exact: true });
  if ((await button.getAttribute("aria-expanded")) !== "true")
    await button.click();
  await page.getByRole("tab", { name: tab, exact: true }).click();
}
export async function closeSettings(page: Page) {
  await page.getByRole("button", { name: "Cerrar ajustes", exact: true }).click();
}
