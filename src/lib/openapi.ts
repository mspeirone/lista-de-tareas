import { z } from "zod";
import {
  createTaskSchema,
  errorSchema,
  taskSchema,
  updateTaskSchema,
} from "@/lib/task-schema";

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

const json = (schema: object, example: unknown) => ({
  "application/json": { schema, example },
});

const exampleTask = {
  id: "3f2b8c1e-5d47-4a0b-9c36-1e7a52d4f810",
  title: "Preparar la demo",
  status: "pending",
};

const idParameter = {
  name: "id",
  in: "path",
  required: true,
  description: "ID de la tarea, devuelto al crearla o listarla.",
  schema: { type: "string", format: "uuid" },
};

const badRequest = {
  description: "El cuerpo no es JSON o no cumple el contrato.",
  content: json(ref("Error"), {
    error: { code: "VALIDATION_ERROR", message: "El título es obligatorio." },
  }),
};

const notFound = {
  description:
    "La tarea no existe en la instancia que atendió el pedido. También ocurre si la memoria se reinició.",
  content: json(ref("Error"), {
    error: { code: "TASK_NOT_FOUND", message: "La tarea no existe en el servidor." },
  }),
};

export const openApiDocument = {
  openapi: "3.1.0",
  info: {
    title: "API de lista de tareas",
    version: "1.0.0",
    description:
      "Las tareas se guardan en la memoria del servidor: no se comparten entre instancias y se pierden al reiniciarlas.",
  },
  servers: [{ url: "/" }],
  tags: [{ name: "Tareas" }],
  paths: {
    "/api/tasks": {
      get: {
        tags: ["Tareas"],
        operationId: "listTasks",
        summary: "Listar las tareas",
        responses: {
          200: {
            description: "Todas las tareas, en el orden de la lista. Las nuevas se agregan al final.",
            content: json({ type: "array", items: ref("Task") }, [exampleTask]),
          },
        },
      },
      post: {
        tags: ["Tareas"],
        operationId: "createTask",
        summary: "Crear una tarea",
        description: "La tarea se crea siempre en estado pendiente.",
        requestBody: {
          required: true,
          content: json(ref("CreateTask"), { title: "Preparar la demo" }),
        },
        responses: {
          201: { description: "Tarea creada.", content: json(ref("Task"), exampleTask) },
          400: badRequest,
        },
      },
    },
    "/api/tasks/{id}": {
      patch: {
        tags: ["Tareas"],
        operationId: "updateTask",
        summary: "Editar el título, cambiar el estado o mover la tarea",
        description:
          "Se envían solo los campos que cambian; al menos uno es obligatorio. `position` es el lugar en la lista, desde 0; un valor mayor que el último lugar mueve la tarea al final. No se incluye en la respuesta: el orden se obtiene al listar.",
        parameters: [idParameter],
        requestBody: {
          required: true,
          content: json(ref("UpdateTask"), { status: "completed" }),
        },
        responses: {
          200: {
            description: "Tarea actualizada.",
            content: json(ref("Task"), { ...exampleTask, status: "completed" }),
          },
          400: badRequest,
          404: notFound,
        },
      },
      delete: {
        tags: ["Tareas"],
        operationId: "deleteTask",
        summary: "Borrar una tarea",
        parameters: [idParameter],
        responses: {
          204: { description: "Tarea borrada. La respuesta no tiene cuerpo." },
          404: notFound,
        },
      },
    },
  },
  components: {
    schemas: {
      Task: z.toJSONSchema(taskSchema),
      CreateTask: z.toJSONSchema(createTaskSchema),
      UpdateTask: { ...z.toJSONSchema(updateTaskSchema), minProperties: 1 },
      Error: z.toJSONSchema(errorSchema),
    },
  },
};
