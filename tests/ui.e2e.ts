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

test.describe("reordenamiento", () => {
  const titles = ["Orden uno", "Orden dos", "Orden tres"];
  const visibleOrder = async (page: Page) =>
    (await page.locator(".task-title").allTextContents()).filter((title) =>
      titles.includes(title),
    );

  test.beforeEach(async ({ page }) => {
    for (const title of titles) await createTask(page, title);
  });

  test.afterEach(async ({ page }) => {
    for (const title of titles) await deleteTask(page, title);
  });

  test("arrastra una fila y conserva el orden al recargar", async ({ page }) => {
    const source = page.getByRole("button", { name: "Mover: Orden tres" });
    const target = taskRow(page, "Orden uno");
    const from = await source.boundingBox();
    const to = await target.boundingBox();
    if (!from || !to) throw new Error("No se encontraron las filas.");

    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + from.width / 2, to.y + 4, { steps: 12 });
    await page.mouse.up();

    await expect.poll(() => visibleOrder(page)).toEqual(["Orden tres", "Orden uno", "Orden dos"]);
    await expect(page.locator(".task-list")).not.toHaveAttribute("aria-busy", "true");
    await page.reload();
    await expect.poll(() => visibleOrder(page)).toEqual(["Orden tres", "Orden uno", "Orden dos"]);
  });

  test("arrastrar desde el título no completa la tarea", async ({ page }) => {
    const source = taskRow(page, "Orden uno").locator(".task-title");
    const target = taskRow(page, "Orden tres");
    const from = await source.boundingBox();
    const to = await target.boundingBox();
    if (!from || !to) throw new Error("No se encontraron las filas.");

    await page.mouse.move(from.x + 4, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + 4, to.y + to.height - 2, { steps: 12 });
    await page.mouse.up();

    await expect.poll(() => visibleOrder(page)).toEqual(["Orden dos", "Orden tres", "Orden uno"]);
    await expect(page.getByRole("checkbox", { name: "Orden uno" })).not.toBeChecked();
  });

  test("mueve una tarea con las flechas del teclado", async ({ page }) => {
    const handle = page.getByRole("button", { name: "Mover: Orden uno" });
    await handle.focus();
    await page.keyboard.press("ArrowDown");

    await expect.poll(() => visibleOrder(page)).toEqual(["Orden dos", "Orden uno", "Orden tres"]);
    await expect(page.getByText("«Orden uno» quedó en la posición")).toBeAttached();
    await expect(handle).toBeFocused();

    await page.keyboard.press("ArrowUp");
    await expect.poll(() => visibleOrder(page)).toEqual(titles);
  });
});

test.describe("paginación", () => {
  const titles = ["Página 1", "Página 2", "Página 3", "Página 4", "Página 5", "Página 6", "Página 7"];
  const pages = (page: Page) => page.getByRole("navigation", { name: "Páginas de la lista" });
  const pageSelect = (page: Page) => pages(page).getByLabel("Página", { exact: true });
  const visible = (page: Page) => page.locator(".task-title");

  test.beforeEach(async ({ page }) => {
    for (const title of titles.slice(0, 5)) await createTask(page, title);
    await expect(pages(page)).toHaveCount(0);
    for (const title of titles.slice(5)) await createTask(page, title);
  });

  test.afterEach(async ({ page }) => {
    // Se borran por la API: la página mostrada no importa.
    const tasks: { id: string; title: string }[] = await (await page.request.get("/api/tasks")).json();
    for (const task of tasks.filter(({ title }) => titles.includes(title))) {
      await page.request.delete(`/api/tasks/${task.id}`);
    }
  });

  test("divide la lista y navega con los íconos y el selector", async ({ page }) => {
    // Al crear una tarea se muestra la última página, donde quedó.
    await expect(pageSelect(page)).toHaveValue("2");
    await expect(pages(page).getByText("de 2")).toBeVisible();
    await expect(visible(page)).toHaveText(["Página 6", "Página 7"]);

    const next = pages(page).getByRole("button", { name: "Página siguiente" });
    await expect(next).toHaveAttribute("aria-disabled", "true");

    await pages(page).getByRole("button", { name: "Página anterior" }).click();
    await expect(visible(page)).toHaveText(titles.slice(0, 5));

    await pageSelect(page).selectOption("2");
    await expect(visible(page)).toHaveText(["Página 6", "Página 7"]);
  });

  test("cambia la cantidad de tareas por página", async ({ page }) => {
    const size = pages(page).getByLabel("Mostrar");
    await size.selectOption("Todas");
    await expect(visible(page)).toHaveText(titles);
    await expect(pageSelect(page)).toHaveCount(0);

    await size.selectOption("5");
    await expect(visible(page)).toHaveText(titles.slice(0, 5));
  });

  test("«Todas» elige solo las tareas de la página mostrada", async ({ page }) => {
    await pages(page).getByRole("button", { name: "Página anterior" }).click();
    await page.getByRole("button", { name: "Seleccionar" }).click();
    await page.getByRole("button", { name: "Todas" }).click();
    await expect(page.getByText("5 seleccionadas")).toBeVisible();
    await expect(page.getByRole("button", { name: "Ninguna" })).toBeVisible();

    await pageSelect(page).selectOption("2");
    await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Todas" })).toBeVisible();
    await page.getByRole("button", { name: "Cancelar" }).click();
  });
});
