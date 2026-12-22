"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, tasksApi } from "@/lib/api-client";
import type { CreateTask, Task, UpdateTask } from "@/lib/task-schema";

type LoadState = "loading" | "ready" | "error";

const messageFrom = (error: unknown) =>
  error instanceof ApiError ? error.message : "Ocurrió un error inesperado.";

/**
 * Estado de la lista y operaciones contra la API.
 * La interfaz cambia después de que el servidor confirma, nunca antes.
 * Salvo createTask, cada operación devuelve true si se completó.
 */
export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(
    () =>
      tasksApi.list().then(
        (loaded) => {
          setTasks(loaded);
          setLoadState("ready");
        },
        () => setLoadState("error"),
      ),
    [],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const retry = () => {
    setLoadState("loading");
    setErrorMessage(null);
    void load();
  };

  async function run(operation: () => Promise<void>): Promise<boolean> {
    setErrorMessage(null);
    try {
      await operation();
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        // Alguien borró la tarea desde otra pantalla.
        await load();
        setErrorMessage("Una tarea ya no estaba en el servidor. La lista se actualizó.");
      } else if (error instanceof ApiError && error.status === 409) {
        // Alguien agregó o borró tareas mientras se cambiaba el orden.
        await load();
        setErrorMessage(
          "La lista cambió en el servidor y el orden no se guardó. La lista se actualizó.",
        );
      } else {
        setErrorMessage(messageFrom(error));
      }
      return false;
    }
  }

  return {
    tasks,
    loadState,
    errorMessage,
    retry,
    dismissError: () => setErrorMessage(null),

    /** Devuelve la tarea creada, o null si no se pudo crear. */
    createTask: async (task: CreateTask): Promise<Task | null> => {
      let created: Task | null = null;
      await run(async () => {
        const saved = await tasksApi.create(task);
        setTasks((current) => [...current, saved]);
        created = saved;
      });
      return created;
    },

    updateTask: (id: string, changes: UpdateTask) =>
      run(async () => {
        const updated = await tasksApi.update(id, changes);
        setTasks((current) => current.map((task) => (task.id === id ? updated : task)));
      }),

    /** Guarda el orden completo de la lista. */
    reorderTasks: (ids: string[]) =>
      run(async () => {
        setTasks(await tasksApi.reorder({ ids }));
      }),

    /** Borra una o varias tareas. Si alguna falla, las demás igual se borran. */
    removeTasks: (ids: string[]) =>
      run(async () => {
        const results = await Promise.allSettled(ids.map((id) => tasksApi.remove(id)));
        const removed = ids.filter((_, index) => results[index]?.status === "fulfilled");
        setTasks((current) => current.filter((task) => !removed.includes(task.id)));

        const errors = results.flatMap((result) =>
          result.status === "rejected" ? [result.reason] : [],
        );
        // Un 404 solo indica que la tarea ya no existía; se informa primero cualquier otra falla.
        const isNotFound = (error: unknown) => error instanceof ApiError && error.status === 404;
        if (errors.length > 0) throw errors.find((error) => !isNotFound(error)) ?? errors[0];
      }),
  };
}
