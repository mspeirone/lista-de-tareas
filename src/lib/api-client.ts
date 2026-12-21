import type { CreateTask, ErrorBody, ReorderTasks, Task, UpdateTask } from "@/lib/task-schema";

export class ApiError extends Error {
  constructor(
    message: string,
    /** Código HTTP, o undefined si no hubo respuesta del servidor. */
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(path, { cache: "no-store", ...init });
  } catch {
    throw new ApiError("No se pudo conectar con el servidor.");
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ErrorBody | null;
    throw new ApiError(
      body?.error?.message ?? "El servidor no pudo completar la operación.",
      response.status,
    );
  }
  return response;
}

const withJson = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const tasksApi = {
  async list(): Promise<Task[]> {
    return (await request("/api/tasks")).json();
  },
  async create(task: CreateTask): Promise<Task> {
    return (await request("/api/tasks", withJson("POST", task))).json();
  },
  async update(id: string, changes: UpdateTask): Promise<Task> {
    return (await request(`/api/tasks/${id}`, withJson("PATCH", changes))).json();
  },
  async reorder(order: ReorderTasks): Promise<Task[]> {
    return (await request("/api/tasks/order", withJson("PUT", order))).json();
  },
  async remove(id: string): Promise<void> {
    await request(`/api/tasks/${id}`, { method: "DELETE" });
  },
};
