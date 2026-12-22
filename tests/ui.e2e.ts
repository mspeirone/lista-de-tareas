import { expect, test, type Page } from "@playwright/test";

const taskRow = (page: Page, title: string) =>
  page.getByRole("listitem").filter({ hasText: title });

/** Fecha lejana, para que las tareas de las demás pruebas no aparezcan vencidas. */
const FUTURE_DATE = "2099-12-31";

async function createTask(page: Page, title: string, dueDate = FUTURE_DATE) {
  await page.getByLabel("Título de la nueva tarea").fill(title);
  await page.getByLabel("Vencimiento", { exact: true }).fill(dueDate);
  await page.getByRole("button", { name: "Agregar" }).click();
  await expect(taskRow(page, title)).toBeVisible();
}

async function deleteTask(page: Page, title: string) {
  await page.getByRole("button", { name: `Borrar: ${title}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Borrar" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

/** Retiene los pedidos con ese método hasta que se llama a la función devuelta. */
async function holdRequest(page: Page, url: string, method: string) {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(url, async (route) => {
    if (route.request().method() === method) await released;
    await route.continue();
  });
  return release;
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

test.describe("vencimiento", () => {
  // A las 22:30 en Buenos Aires ya es 16 de junio en UTC: un cálculo en UTC falla.
  test.use({ timezoneId: "America/Argentina/Buenos_Aires" });
  const NOW = new Date("2026-06-15T22:30:00-03:00");
  const DANGER = "rgb(163, 38, 59)";
  const title = (page: Page, text: string) => taskRow(page, text).locator(".task-title");

  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await page.reload();
  });

  test.afterEach(async ({ page }) => {
    const tasks: { id: string }[] = await (await page.request.get("/api/tasks")).json();
    for (const { id } of tasks) await page.request.delete(`/api/tasks/${id}`);
  });

  test("propone el día actual, exige la fecha y la muestra en la lista", async ({ page }) => {
    const date = page.getByLabel("Vencimiento", { exact: true });
    await expect(date).toHaveValue("2026-06-15");

    await date.fill("");
    await page.getByLabel("Título de la nueva tarea").fill("Pagar la factura");
    await page.getByRole("button", { name: "Agregar" }).click();
    await expect(date).toBeFocused();
    await expect(taskRow(page, "Pagar la factura")).toHaveCount(0);

    await date.fill("2026-07-09");
    await page.getByRole("button", { name: "Agregar" }).click();
    await expect(taskRow(page, "Pagar la factura")).toContainText("Vencimiento: 09/07/2026");
    // Para la tarea siguiente se propone otra vez el día actual.
    await expect(date).toHaveValue("2026-06-15");

    await page.reload();
    await expect(taskRow(page, "Pagar la factura")).toContainText("Vencimiento: 09/07/2026");
  });

  test("edita la fecha y actualiza el vencimiento", async ({ page }) => {
    await createTask(page, "Pagar la factura", "2026-06-14");
    await expect(taskRow(page, "Pagar la factura")).toContainText("Vencida");

    await page.getByRole("button", { name: "Editar: Pagar la factura" }).click();
    const date = page.getByLabel("Nuevo vencimiento de: Pagar la factura");
    await expect(date).toHaveValue("2026-06-14");

    // La fecha se puede cambiar, pero no quitar.
    await date.fill("");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(date).toBeFocused();

    await date.fill("2026-06-20");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(taskRow(page, "Pagar la factura")).toContainText("Vencimiento: 20/06/2026");
    await expect(taskRow(page, "Pagar la factura")).not.toContainText("Vencida");

    await page.reload();
    await expect(taskRow(page, "Pagar la factura")).toContainText("Vencimiento: 20/06/2026");
  });

  test("muestra en rojo y con texto solo las pendientes vencidas", async ({ page }) => {
    await createTask(page, "De ayer", "2026-06-14");
    await createTask(page, "De hoy", "2026-06-15");
    await createTask(page, "De mañana", "2026-06-16");

    await expect(taskRow(page, "De ayer")).toContainText("Vencida: 14/06/2026");
    await expect(title(page, "De ayer")).toHaveCSS("color", DANGER);
    for (const text of ["De hoy", "De mañana"]) {
      await expect(taskRow(page, text)).not.toContainText("Vencida");
      await expect(title(page, text)).toHaveCSS("color", "rgb(0, 0, 0)");
    }

    // El modo selección muestra lo mismo.
    await page.getByRole("button", { name: "Seleccionar" }).click();
    await expect(page.getByText("Vencida")).toHaveCount(1);
    await expect(title(page, "De ayer")).toHaveCSS("color", DANGER);
    await page.getByRole("button", { name: "Cancelar" }).click();

    // Al completarla deja de estar vencida; al volver a pendiente, vuelve a estarlo.
    const checkbox = page.getByRole("checkbox", { name: "De ayer" });
    await checkbox.click();
    await expect(checkbox).toBeChecked();
    await expect(taskRow(page, "De ayer")).not.toContainText("Vencida");
    await expect(title(page, "De ayer")).not.toHaveCSS("color", DANGER);
    await checkbox.click();
    await expect(taskRow(page, "De ayer")).toContainText("Vencida");
  });

  test("marca la tarea como vencida al cambiar el día, sin recargar", async ({ page }) => {
    await createTask(page, "De hoy", "2026-06-15");
    await expect(taskRow(page, "De hoy")).not.toContainText("Vencida");

    await page.clock.setFixedTime(new Date("2026-06-16T00:01:00-03:00"));
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(taskRow(page, "De hoy")).toContainText("Vencida");
  });

  test("admite tareas anteriores sin fecha: no vencen y se pueden editar", async ({ page }) => {
    // La API no permite crear tareas sin fecha: se simula una guardada antes del cambio.
    const id = "3f2b8c1e-5d47-4a0b-9c36-1e7a52d4f810";
    let task = { id, title: "Antigua", status: "pending", dueDate: null };
    const changes: unknown[] = [];
    await page.route("**/api/tasks", (route) => route.fulfill({ json: [task] }));
    await page.route(`**/api/tasks/${id}`, (route) => {
      const body = route.request().postDataJSON();
      changes.push(body);
      task = { ...task, ...body };
      return route.fulfill({ json: task });
    });
    await page.reload();

    await expect(taskRow(page, "Antigua")).toContainText("Sin vencimiento");
    await expect(taskRow(page, "Antigua")).not.toContainText("Vencida");

    // Se puede cambiar el título sin asignar una fecha.
    await page.getByRole("button", { name: "Editar: Antigua" }).click();
    await page.getByLabel("Nuevo título de: Antigua").fill("Renovada");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(taskRow(page, "Renovada")).toContainText("Sin vencimiento");

    await page.getByRole("button", { name: "Editar: Renovada" }).click();
    await page.getByLabel("Nuevo vencimiento de: Renovada").fill("2026-06-20");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(taskRow(page, "Renovada")).toContainText("Vencimiento: 20/06/2026");
    expect(changes).toEqual([{ title: "Renovada" }, { dueDate: "2026-06-20" }]);
  });

  test("no produce errores en la consola al cargar tareas vencidas", async ({ page }) => {
    await createTask(page, "De ayer", "2026-06-14");
    const errors: string[] = [];
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
    page.on("pageerror", (error) => errors.push(error.message));

    await page.reload();
    await expect(taskRow(page, "De ayer")).toContainText("Vencida");
    expect(errors).toEqual([]);
  });
});

test.describe("orden de la lista", () => {
  const titles = (page: Page) => page.locator(".task-title");
  const sort = (page: Page) => page.getByLabel("Ordenar por");

  test.beforeEach(async ({ page }) => {
    await createTask(page, "Zapatos", "2099-03-01");
    await createTask(page, "Agua", "2099-05-01");
    await createTask(page, "Mesa", "2099-01-01");
  });

  test.afterEach(async ({ page }) => {
    const tasks: { id: string }[] = await (await page.request.get("/api/tasks")).json();
    for (const { id } of tasks) await page.request.delete(`/api/tasks/${id}`);
  });

  test("ordena por tarea o por vencimiento y vuelve al orden manual", async ({ page }) => {
    await expect(titles(page)).toHaveText(["Zapatos", "Agua", "Mesa"]);

    await sort(page).selectOption("Tarea");
    await expect(titles(page)).toHaveText(["Agua", "Mesa", "Zapatos"]);
    // El orden por un campo no se cambia a mano.
    await expect(page.getByRole("button", { name: /^Mover:/ })).toHaveCount(0);

    await sort(page).selectOption("Vencimiento");
    await expect(titles(page)).toHaveText(["Mesa", "Zapatos", "Agua"]);

    await page.getByRole("button", { name: "Editar: Mesa" }).click();
    await page.getByLabel("Nuevo vencimiento de: Mesa").fill("2099-04-01");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(titles(page)).toHaveText(["Zapatos", "Mesa", "Agua"]);
    await expect(page.getByRole("button", { name: "Editar: Mesa" })).toBeFocused();

    await sort(page).selectOption("Orden manual");
    await expect(titles(page)).toHaveText(["Zapatos", "Agua", "Mesa"]);
    await expect(page.getByRole("button", { name: /^Mover:/ })).toHaveCount(3);
  });

  test("ordena la lista completa y sigue a la tarea creada o editada", async ({ page }) => {
    for (const title of ["Banco", "Cama", "Duna"]) await createTask(page, title, "2099-06-01");
    await sort(page).selectOption("Tarea");
    await expect(titles(page)).toHaveText(["Agua", "Banco", "Cama", "Duna", "Mesa"]);

    await createTask(page, "Zorro");
    await expect(titles(page)).toHaveText(["Zapatos", "Zorro"]);
    await createTask(page, "Alfa");
    await expect(titles(page)).toHaveText(["Agua", "Alfa", "Banco", "Cama", "Duna"]);

    await page.getByRole("button", { name: "Editar: Alfa" }).click();
    await page.getByLabel("Nuevo título de: Alfa").fill("Zeta");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(titles(page)).toHaveText(["Zapatos", "Zeta", "Zorro"]);
    await expect(page.getByRole("heading", { name: "Mis tareas" })).toBeFocused();
  });

  test("no descarta otra edición abierta si la tarea guardada cambia de página", async ({ page }) => {
    for (const title of ["Banco", "Cama", "Duna"]) await createTask(page, title);
    await sort(page).selectOption("Tarea");
    await page.getByRole("button", { name: "Editar: Banco" }).click();
    await page.getByLabel("Nuevo título de: Banco").fill("Banco sin guardar");

    await page.getByRole("button", { name: "Editar: Agua" }).click();
    await page.getByLabel("Nuevo título de: Agua").fill("Zeta");
    await page.getByLabel("Nuevo título de: Agua").press("Enter");

    await expect(titles(page)).toHaveText(["Cama", "Duna", "Mesa", "Zapatos"]);
    await expect(page.getByLabel("Nuevo título de: Banco")).toHaveValue("Banco sin guardar");
  });

  test("muestra el orden elegido aunque se esté guardando un arrastre", async ({ page }) => {
    const release = await holdRequest(page, "**/api/tasks/order", "PUT");
    await page.getByRole("button", { name: "Mover: Zapatos" }).press("ArrowDown");
    await expect(titles(page)).toHaveText(["Agua", "Zapatos", "Mesa"]);

    await sort(page).selectOption("Tarea");
    await expect(titles(page)).toHaveText(["Agua", "Mesa", "Zapatos"]);

    const saved = page.waitForResponse("**/api/tasks/order");
    release();
    await saved;
    await sort(page).selectOption("Orden manual");
    await expect(titles(page)).toHaveText(["Agua", "Zapatos", "Mesa"]);
  });

  test("sigue a la tarea creada según el orden elegido mientras se guardaba", async ({ page }) => {
    for (const title of ["Banco", "Cama", "Duna"]) await createTask(page, title);
    await sort(page).selectOption("Tarea");

    const release = await holdRequest(page, "**/api/tasks", "POST");
    await page.getByLabel("Título de la nueva tarea").fill("Abeja");
    await page.getByRole("button", { name: "Agregar" }).click();
    await sort(page).selectOption("Orden manual");
    release();

    // En el orden manual la nueva queda al final; por título estaría en la primera página.
    await expect(titles(page)).toHaveText(["Duna", "Abeja"]);
  });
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
