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

const statusSchema = z.enum(
  ["pending", "completed"],
  'El estado debe ser "pending" o "completed".',
);

/** Lugar en la lista, desde 0. Un valor mayor que el último lugar mueve la tarea al final. */
const positionMessage = "La posición debe ser un número entero mayor o igual que 0.";
const positionSchema = z.int(positionMessage).min(0, positionMessage);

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
    {
      title: titleSchema.optional(),
      status: statusSchema.optional(),
      position: positionSchema.optional(),
    },
    "El cuerpo debe ser un objeto que solo contenga title, status o position.",
  )
  .refine((changes) => Object.values(changes).some((value) => value !== undefined), {
    message: "Se debe enviar al menos un campo: title, status o position.",
  });

export const errorSchema = z.object({
  error: z.object({
    code: z.enum(["INVALID_JSON", "VALIDATION_ERROR", "TASK_NOT_FOUND"]),
    message: z.string(),
  }),
});

export type Task = z.infer<typeof taskSchema>;
export type CreateTask = z.infer<typeof createTaskSchema>;
export type UpdateTask = z.infer<typeof updateTaskSchema>;
export type ErrorBody = z.infer<typeof errorSchema>;
