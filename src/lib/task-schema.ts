import { z } from "zod";

/**
 * Única definición del contrato. De acá salen la validación de la API,
 * los tipos de TypeScript y los esquemas del documento OpenAPI.
 */
export const TITLE_MAX_LENGTH = 200;
/** El formato YYYY-MM-DD no admite años de más de cuatro cifras; el selector del navegador, sí. */
export const MAX_DUE_DATE = "9999-12-31";

const titleSchema = z
  .string("El título es obligatorio.")
  .trim()
  .min(1, "El título es obligatorio.")
  .max(TITLE_MAX_LENGTH, `El título admite hasta ${TITLE_MAX_LENGTH} caracteres.`);

export const statusSchema = z.enum(
  ["pending", "completed"],
  'El estado debe ser "pending" o "completed".',
);

/** Fecha sin hora (YYYY-MM-DD). z.iso.date rechaza los días que no existen, como 2026-02-30. */
const dueDateSchema = z.iso.date({
  error: ({ input }) =>
    input === undefined
      ? "El vencimiento es obligatorio."
      : "El vencimiento debe ser una fecha real y tener el formato AAAA-MM-DD.",
});

export const taskSchema = z.object({
  id: z.uuid(),
  title: titleSchema,
  status: statusSchema,
  /** null en las tareas creadas antes de que existiera el vencimiento. */
  dueDate: dueDateSchema.nullable(),
});

export const createTaskSchema = z.strictObject(
  { title: titleSchema, dueDate: dueDateSchema },
  "El cuerpo debe ser un objeto que solo contenga title y dueDate.",
);

export const updateTaskSchema = z
  .strictObject(
    {
      title: titleSchema.optional(),
      status: statusSchema.optional(),
      dueDate: dueDateSchema.optional(),
    },
    "El cuerpo debe ser un objeto que solo contenga title, status o dueDate.",
  )
  .refine((changes) => Object.values(changes).some((value) => value !== undefined), {
    message: "Se debe enviar al menos un campo: title, status o dueDate.",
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
