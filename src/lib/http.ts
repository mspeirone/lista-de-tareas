import type { z } from "zod";
import type { ErrorBody } from "@/lib/task-schema";

type ErrorCode = ErrorBody["error"]["code"];

export function errorResponse(status: number, code: ErrorCode, message: string) {
  const body: ErrorBody = { error: { code, message } };
  return Response.json(body, { status });
}

export function taskNotFound() {
  return errorResponse(404, "TASK_NOT_FOUND", "La tarea no existe en el servidor.");
}

export function orderConflict() {
  return errorResponse(
    409,
    "ORDER_CONFLICT",
    "La lista cambió en el servidor: el orden debe incluir exactamente las tareas actuales.",
  );
}

type ParsedBody<T> = { ok: true; data: T } | { ok: false; response: Response };

/** Lee el cuerpo JSON y lo valida. Si falla, devuelve la respuesta 400 ya armada. */
export async function parseBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<ParsedBody<T>> {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return {
      ok: false,
      response: errorResponse(400, "INVALID_JSON", "El cuerpo debe ser un JSON válido."),
    };
  }

  const result = schema.safeParse(json);
  if (!result.success) {
    const message = result.error.issues[0]?.message ?? "Los datos enviados no son válidos.";
    return { ok: false, response: errorResponse(400, "VALIDATION_ERROR", message) };
  }
  return { ok: true, data: result.data };
}
