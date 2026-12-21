import { z } from "zod";

/**
 * Única definición del contrato. De acá salen la validación de la API,
 * los tipos de TypeScript y los esquemas del documento OpenAPI.
 */
export const TITLE_MAX_LENGTH = 200;

const titleSchema = z
  .string("El título es obligatorio.")
  .trim()
  .min(1, "El título es obligatorio.")
  .max(TITLE_MAX_LENGTH, `El título admite hasta ${TITLE_MAX_LENGTH} caracteres.`);

export const statusSchema = z.enum(
  ["pending", "completed"],
  'El estado debe ser "pending" o "completed".',
);

export const taskSchema = z.object({
  id: z.uuid(),
  title: titleSchema,
  status: statusSchema,
});

export const createTaskSchema = z.strictObject(
  { title: titleSchema },
  "El cuerpo debe ser un objeto que solo contenga title.",
);

export const updateTaskSchema = z
  .strictObject(
    { title: titleSchema.optional(), status: statusSchema.optional() },
    "El cuerpo debe ser un objeto que solo contenga title, status o ambos.",
  )
  .refine((changes) => changes.title !== undefined || changes.status !== undefined, {
    message: "Se debe enviar al menos un campo: title o status.",
  });

export const reorderTasksSchema = z.strictObject(
  {
    ids: z
      .array(z.uuid("Cada elemento de ids debe ser el ID de una tarea."), "ids debe ser una lista de IDs.")
      .refine((ids) => new Set(ids).size === ids.length, "ids no puede repetir tareas.")
      // JSON Schema no expresa el refine: OpenAPI publica la misma regla como uniqueItems.
      .meta({ uniqueItems: true }),
  },
  "El cuerpo debe ser un objeto que solo contenga ids.",
);

export const errorSchema = z.object({
  error: z.object({
    code: z.enum(["INVALID_JSON", "VALIDATION_ERROR", "TASK_NOT_FOUND", "ORDER_CONFLICT"]),
    message: z.string(),
  }),
});

export type Task = z.infer<typeof taskSchema>;
export type CreateTask = z.infer<typeof createTaskSchema>;
export type UpdateTask = z.infer<typeof updateTaskSchema>;
export type ReorderTasks = z.infer<typeof reorderTasksSchema>;
export type ErrorBody = z.infer<typeof errorSchema>;
