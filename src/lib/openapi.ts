import { z } from "zod";
import {
  createTaskSchema,
  errorSchema,
  reorderTasksSchema,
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
  dueDate: "2026-12-31",
};

const otherExampleTask = {
  id: "8a61d0f4-2c9e-4b7a-a3d5-6f0e1b2c3d4e",
  title: "Enviar el informe",
  status: "completed",
  dueDate: null,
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
    "La tarea no existe: el identificador es incorrecto o la tarea ya fue borrada.",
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
      "Las tareas se guardan en una base de datos compartida: persisten entre reinicios y todas las instancias ven la misma lista.",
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
            description:
              "Todas las tareas, en el orden de la lista. Las nuevas se agregan al final. dueDate es null en las tareas creadas antes de que existiera el vencimiento, hasta que se les asigna uno.",
            content: json({ type: "array", items: ref("Task") }, [exampleTask]),
          },
        },
      },
      post: {
        tags: ["Tareas"],
        operationId: "createTask",
        summary: "Crear una tarea",
        description:
          "La tarea se crea siempre en estado pendiente. dueDate es el vencimiento: la fecha en la que se debe realizar, sin hora (YYYY-MM-DD); se admiten fechas pasadas.",
        requestBody: {
          required: true,
          content: json(ref("CreateTask"), {
            title: exampleTask.title,
            dueDate: exampleTask.dueDate,
          }),
        },
        responses: {
          201: { description: "Tarea creada.", content: json(ref("Task"), exampleTask) },
          400: badRequest,
        },
      },
    },
    "/api/tasks/order": {
      put: {
        tags: ["Tareas"],
        operationId: "reorderTasks",
        summary: "Cambiar el orden de la lista",
        description:
          "Se envían los IDs de todas las tareas en el orden nuevo, cada uno una sola vez.",
        requestBody: {
          required: true,
          content: json(ref("ReorderTasks"), { ids: [otherExampleTask.id, exampleTask.id] }),
        },
        responses: {
          200: {
            description: "Orden aplicado. Devuelve la lista en el orden nuevo.",
            content: json({ type: "array", items: ref("Task") }, [otherExampleTask, exampleTask]),
          },
          400: badRequest,
          409: {
            description:
              "Los IDs no coinciden con las tareas actuales: otra pantalla agregó o borró alguna. El orden no cambia.",
            content: json(ref("Error"), {
              error: {
                code: "ORDER_CONFLICT",
                message:
                  "La lista cambió en el servidor: el orden debe incluir exactamente las tareas actuales.",
              },
            }),
          },
        },
      },
    },
    "/api/tasks/{id}": {
      patch: {
        tags: ["Tareas"],
        operationId: "updateTask",
        summary: "Editar el título o el vencimiento, o cambiar el estado",
        description: "Se envían solo los campos que cambian; al menos uno es obligatorio. El vencimiento se puede cambiar, pero no quitar.",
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
      ReorderTasks: z.toJSONSchema(reorderTasksSchema),
      Error: z.toJSONSchema(errorSchema),
    },
  },
};
