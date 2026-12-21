import { expect, test, type Page } from "@playwright/test";

const taskRow = (page: Page, title: string) =>
  page.getByRole("listitem").filter({ hasText: title });

async function createTask(page: Page, title: string) {
  await page.getByLabel("Título de la nueva tarea").fill(title);
  await page.getByRole("button", { name: "Agregar" }).click();
  await expect(taskRow(page, title)).toBeVisible();
}

async function deleteTask(page: Page, title: string) {
  await page.getByRole("button", { name: `Borrar: ${title}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Borrar" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

test.beforeEach(({ page }) => page.goto("/"));

test("crea, edita, completa y borra una tarea", async ({ page }) => {
  await createTask(page, "Preparar la demo");

  await page.getByRole("button", { name: "Editar: Preparar la demo" }).click();
  await page.getByLabel("Nuevo título de: Preparar la demo").fill("Presentar la demo");
  await page.getByRole("button", { name: "Guardar" }).click();

  const checkbox = page.getByRole("checkbox", { name: "Presentar la demo" });
  await checkbox.click();
  await expect(checkbox).toBeChecked();

  // Al recargar se comprueba que los cambios llegaron al servidor.
  await page.reload();
  await expect(checkbox).toBeChecked();

  await deleteTask(page, "Presentar la demo");
  await expect(taskRow(page, "Presentar la demo")).toHaveCount(0);
});

test("conserva el foco del teclado después de borrar", async ({ page }) => {
  await createTask(page, "Probar el foco");
  await deleteTask(page, "Probar el foco");
  await expect(page.getByRole("heading", { name: "Mis tareas" })).toBeFocused();
});

test("avisa y recarga la lista si la tarea ya no está en el servidor", async ({ page }) => {
  await createTask(page, "Tarea perdida");

  // Se borra por fuera de la pantalla, como si otra persona la hubiera borrado.
  const tasks: { id: string; title: string }[] = await (await page.request.get("/api/tasks")).json();
  const lost = tasks.find(({ title }) => title === "Tarea perdida");
  expect((await page.request.delete(`/api/tasks/${lost?.id}`)).status()).toBe(204);

  await page.getByRole("checkbox", { name: "Tarea perdida" }).click();
  await expect(page.getByText("Una tarea ya no estaba en el servidor.")).toBeVisible();
  await expect(taskRow(page, "Tarea perdida")).toHaveCount(0);
});

test("aplica el tema elegido y lo conserva al recargar", async ({ page }) => {
  const html = page.locator("html");
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  // El claro es el predeterminado, aunque el sistema use el oscuro.
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.getByRole("radio", { name: "Claro" })).toBeChecked();
  await expect(html).not.toHaveAttribute("data-theme");
  expect(await background()).toBe("rgb(237, 241, 240)");

  await page.getByRole("radio", { name: "Oscuro" }).check();
  await expect(html).toHaveAttribute("data-theme", "dark");
  expect(await background()).toBe("rgb(18, 24, 22)");

  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("radio", { name: "Oscuro" })).toBeChecked();

  // La documentación queda clara aunque el tema sea oscuro.
  await page.getByRole("link", { name: "Documentación de la API" }).click();
  await expect(page.locator(".docs")).toHaveCSS("background-color", "rgb(255, 255, 255)");

  await page.goBack();
  await page.getByRole("radio", { name: "Claro" }).check();
  await expect(html).not.toHaveAttribute("data-theme");
  await page.reload();
  await expect(page.getByRole("radio", { name: "Claro" })).toBeChecked();
});
