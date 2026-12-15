"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, tasksApi } from "@/lib/api-client";
import type { Task, UpdateTask } from "@/lib/task-schema";

type LoadState = "loading" | "ready" | "error";

const messageFrom = (error: unknown) =>
  error instanceof ApiError ? error.message : "Ocurrió un error inesperado.";

/**
 * Estado de la lista y operaciones contra la API.
 * La interfaz cambia después de que el servidor confirma, nunca antes.
 * Cada operación devuelve true si se completó.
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
        // La memoria se reinició, respondió otra instancia o alguien borró la tarea.
        await load();
        setErrorMessage("Esa tarea ya no está en el servidor. La lista se actualizó.");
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

    createTask: (title: string) =>
      run(async () => {
        const created = await tasksApi.create({ title });
        setTasks((current) => [...current, created]);
      }),

    updateTask: (id: string, changes: UpdateTask) =>
      run(async () => {
        const updated = await tasksApi.update(id, changes);
        setTasks((current) => current.map((task) => (task.id === id ? updated : task)));
      }),

    removeTask: (id: string) =>
      run(async () => {
        await tasksApi.remove(id);
        setTasks((current) => current.filter((task) => task.id !== id));
      }),
  };
}
