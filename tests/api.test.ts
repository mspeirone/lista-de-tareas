import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";
import { DELETE, PATCH } from "@/app/api/tasks/[id]/route";
import { PUT } from "@/app/api/tasks/order/route";
import { GET, POST } from "@/app/api/tasks/route";
import { openApiDocument } from "@/lib/openapi";
import { taskSchema, type Task } from "@/lib/task-schema";
import { taskStore } from "@/lib/task-store";

const URL_BASE = "http://localhost/api/tasks";
const DUE_DATE = "2026-12-31";
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

const request = (method: string, body?: unknown) =>
  new Request(URL_BASE, {
    method,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const context = (id: string) => ({ params: Promise.resolve({ id }) });

async function createTask(title = "Preparar la demo", dueDate = DUE_DATE): Promise<Task> {
  const response = await POST(request("POST", { title, dueDate }));
  return response.json();
}

async function listTasks(): Promise<Task[]> {
  return (await GET()).json();
}

const API_DIR = fileURLToPath(new URL("../src/app/api", import.meta.url));
const HTTP_METHODS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];

/** Lee los métodos que exporta cada route.ts, salvo el que publica el propio documento. */
async function listImplementedOperations(): Promise<string[]> {
  const files = readdirSync(API_DIR, { recursive: true, encoding: "utf8" })
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => file.endsWith("/route.ts") && file !== "openapi.json/route.ts");

  const operations = await Promise.all(
    files.map(async (file) => {
      const handlers: object = await import(`${API_DIR}/${file}`);
      const path = file.replace(/\/route\.ts$/, "").replace(/\[(\w+)\]/g, "{$1}");
      return HTTP_METHODS.filter((method) => method in handlers).map(
        (method) => `${method} /api/${path}`,
      );
    }),
  );
  return operations.flat();
}

beforeEach(async () => {
  await taskStore.clear();
});

describe("GET /api/tasks", () => {
  it("devuelve una lista vacía al iniciar", async () => {
    expect(await listTasks()).toEqual([]);
  });

  it("devuelve las tareas en orden de creación", async () => {
    await createTask("Primera");
    await createTask("Segunda");
    expect((await listTasks()).map((task) => task.title)).toEqual(["Primera", "Segunda"]);
  });
});

describe("POST /api/tasks", () => {
  it("crea una tarea pendiente y quita los espacios sobrantes", async () => {
    const response = await POST(request("POST", { title: "  Revisar la API  ", dueDate: DUE_DATE }));
    const task = await response.json();

    expect(response.status).toBe(201);
    expect(taskSchema.parse(task)).toMatchObject({
      title: "Revisar la API",
      status: "pending",
      dueDate: DUE_DATE,
    });
    expect(await listTasks()).toEqual([task]);
  });

  it.each(["2000-01-01", "2028-02-29"])("admite una fecha pasada o bisiesta: %s", async (dueDate) => {
    const response = await POST(request("POST", { title: "Tarea", dueDate }));
    expect(response.status).toBe(201);
    expect((await response.json()).dueDate).toBe(dueDate);
  });

  it.each([
    ["falta", undefined, "El vencimiento es obligatorio."],
    ["es null", null, "El vencimiento debe ser una fecha real"],
    ["está vacía", "", "El vencimiento debe ser una fecha real"],
    ["no es texto", 20261231, "El vencimiento debe ser una fecha real"],
    ["tiene otro formato", "31/12/2026", "El vencimiento debe ser una fecha real"],
    ["incluye la hora", "2026-12-31T10:00:00Z", "El vencimiento debe ser una fecha real"],
    ["no existe", "2026-02-30", "El vencimiento debe ser una fecha real"],
    ["es 29 de febrero de un año no bisiesto", "2027-02-29", "El vencimiento debe ser una fecha real"],
  ])("rechaza la tarea si la fecha %s", async (_case, dueDate, message) => {
    const response = await POST(request("POST", { title: "Tarea", dueDate }));
    expect(response.status).toBe(400);
    const { error } = await response.json();
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.message).toContain(message);
    expect(await listTasks()).toEqual([]);
  });

  it.each([
    ["sin título", { dueDate: DUE_DATE }],
    ["título vacío", { title: "   ", dueDate: DUE_DATE }],
    ["título que no es texto", { title: 42, dueDate: DUE_DATE }],
    ["título demasiado largo", { title: "a".repeat(201), dueDate: DUE_DATE }],
    ["campo desconocido", { title: "Tarea", dueDate: DUE_DATE, priority: "alta" }],
  ])("rechaza: %s", async (_case, body) => {
    const response = await POST(request("POST", body));
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("VALIDATION_ERROR");
    expect(await listTasks()).toEqual([]);
  });

  it("rechaza un cuerpo que no es JSON", async () => {
    const response = await POST(request("POST", "{título"));
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("INVALID_JSON");
  });
});

describe("PATCH /api/tasks/{id}", () => {
  it("edita el título sin cambiar el estado", async () => {
    const task = await createTask();
    await PATCH(request("PATCH", { status: "completed" }), context(task.id));
    const response = await PATCH(request("PATCH", { title: "Nuevo título" }), context(task.id));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ...task, title: "Nuevo título", status: "completed" });
  });

  it("edita la fecha sin cambiar el título ni el estado", async () => {
    const task = await createTask();
    const response = await PATCH(request("PATCH", { dueDate: "2027-01-15" }), context(task.id));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ...task, dueDate: "2027-01-15" });
    expect(await listTasks()).toEqual([{ ...task, dueDate: "2027-01-15" }]);
  });

  it("marca como completada y vuelve a pendiente", async () => {
    const task = await createTask();
    for (const status of ["completed", "pending"] as const) {
      const response = await PATCH(request("PATCH", { status }), context(task.id));
      expect(await response.json()).toEqual({ ...task, status });
    }
  });

  it.each([
    ["sin cambios", {}],
    ["título vacío", { title: "" }],
    ["estado inválido", { status: "archivada" }],
    ["intento de cambiar el ID", { title: "Otro título", id: UNKNOWN_ID }],
    ["fecha inexistente", { dueDate: "2026-02-30" }],
    ["fecha con otro formato", { dueDate: "15/01/2027" }],
    ["intento de quitar la fecha", { title: "Otro título", dueDate: null }],
  ])("rechaza: %s", async (_case, body) => {
    const task = await createTask();
    const response = await PATCH(request("PATCH", body), context(task.id));
    expect(response.status).toBe(400);
    expect(await listTasks()).toEqual([task]);
  });

  it("devuelve 404 si la tarea no existe", async () => {
    const response = await PATCH(request("PATCH", { title: "Otra" }), context(UNKNOWN_ID));
    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe("TASK_NOT_FOUND");
  });
});

describe("DELETE /api/tasks/{id}", () => {
  it("borra solo la tarea indicada", async () => {
    const first = await createTask("Primera");
    const second = await createTask("Segunda");
    const response = await DELETE(request("DELETE"), context(first.id));

    expect(response.status).toBe(204);
    expect(await listTasks()).toEqual([second]);
  });

  it("devuelve 404 si la tarea ya fue borrada", async () => {
    const task = await createTask();
    await DELETE(request("DELETE"), context(task.id));
    expect((await DELETE(request("DELETE"), context(task.id))).status).toBe(404);
  });
});

describe("PUT /api/tasks/order", () => {
  const reorder = (body: unknown) => PUT(request("PUT", body));
  const titles = async () => (await listTasks()).map((task) => task.title);

  it("aplica el orden nuevo y lo devuelve", async () => {
    const [first, second, third] = [
      await createTask("Primera"),
      await createTask("Segunda"),
      await createTask("Tercera"),
    ];
    const response = await reorder({ ids: [third.id, first.id, second.id] });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([third, first, second]);
    expect(await titles()).toEqual(["Tercera", "Primera", "Segunda"]);
  });

  it("conserva la fecha de cada tarea", async () => {
    const first = await createTask("Primera", "2026-01-10");
    const second = await createTask("Segunda", "2027-02-20");
    const response = await reorder({ ids: [second.id, first.id] });

    expect((await response.json()).map((task: Task) => task.dueDate)).toEqual(["2027-02-20", "2026-01-10"]);
  });

  it("agrega las tareas nuevas al final del orden elegido", async () => {
    const first = await createTask("Primera");
    const second = await createTask("Segunda");
    await reorder({ ids: [second.id, first.id] });
    await createTask("Tercera");

    expect(await titles()).toEqual(["Segunda", "Primera", "Tercera"]);
  });

  it("conserva el orden al editar o completar una tarea", async () => {
    const first = await createTask("Primera");
    const second = await createTask("Segunda");
    await reorder({ ids: [second.id, first.id] });
    await PATCH(request("PATCH", { title: "Primera editada" }), context(first.id));
    await PATCH(request("PATCH", { status: "completed" }), context(second.id));

    expect(await listTasks()).toEqual([
      { ...second, status: "completed" },
      { ...first, title: "Primera editada" },
    ]);
  });

  it.each([
    ["sin ids", () => ({})],
    ["ids que no es una lista", () => ({ ids: "uno" })],
    ["un ID con formato inválido", () => ({ ids: ["uno"] })],
    ["un ID repetido", (id: string) => ({ ids: [id, id] })],
    ["campo desconocido", (id: string) => ({ ids: [id], order: "asc" })],
  ])("rechaza: %s", async (_case, body) => {
    const task = await createTask();
    const response = await reorder(body(task.id));

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("rechaza un cuerpo que no es JSON", async () => {
    const response = await PUT(request("PUT", "[orden"));
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("INVALID_JSON");
  });

  it.each([
    ["falta una tarea", (ids: string[]) => ids.slice(1)],
    ["incluye una tarea inexistente", (ids: string[]) => [...ids, UNKNOWN_ID]],
    ["reemplaza una tarea por otra inexistente", (ids: string[]) => [UNKNOWN_ID, ...ids.slice(1)]],
  ])("devuelve 409 y no cambia nada si %s", async (_case, change) => {
    const tasks = [await createTask("Primera"), await createTask("Segunda")];
    const response = await reorder({ ids: change(tasks.map((task) => task.id).reverse()) });

    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe("ORDER_CONFLICT");
    expect(await listTasks()).toEqual(tasks);
  });
});

describe("OpenAPI", () => {
  it("documenta exactamente las rutas y métodos implementados", async () => {
    const documented = Object.entries(openApiDocument.paths).flatMap(([path, methods]) =>
      Object.keys(methods).map((method) => `${method.toUpperCase()} ${path}`),
    );
    const implemented = await listImplementedOperations();

    expect(implemented).toContain("GET /api/tasks");
    expect(documented.sort()).toEqual(implemented.sort());
  });

  it("publica las mismas reglas que valida la API", () => {
    const { Task, CreateTask, UpdateTask, ReorderTasks } = openApiDocument.components.schemas;
    expect(Task).toMatchObject({
      required: ["id", "title", "status", "dueDate"],
      properties: { dueDate: { anyOf: [{ type: "string", format: "date" }, { type: "null" }] } },
    });
    expect(CreateTask).toMatchObject({
      required: ["title", "dueDate"],
      additionalProperties: false,
      properties: {
        title: { minLength: 1, maxLength: 200 },
        dueDate: { type: "string", format: "date" },
      },
    });
    expect(UpdateTask).toMatchObject({
      minProperties: 1,
      properties: {
        status: { enum: ["pending", "completed"] },
        dueDate: { type: "string", format: "date" },
      },
    });
    expect(ReorderTasks).toMatchObject({
      required: ["ids"],
      additionalProperties: false,
      properties: { ids: { type: "array", uniqueItems: true, items: { format: "uuid" } } },
    });
  });
});
