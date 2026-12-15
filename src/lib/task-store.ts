import type { CreateTask, Task, UpdateTask } from "@/lib/task-schema";

/**
 * Almacenamiento en la memoria del proceso, como pide la consigna.
 *
 * El Map vive en globalThis y no en una variable del módulo para que la lista
 * no se vacíe cada vez que Next.js recarga este archivo en desarrollo.
 *
 * No comparte datos entre instancias de Vercel ni sobrevive a un reinicio.
 */
const globalStore = globalThis as typeof globalThis & {
  __tasks?: Map<string, Task>;
};

const tasks = (globalStore.__tasks ??= new Map<string, Task>());

/** El orden de la lista es el de inserción en el Map: para mover una tarea, se lo vuelve a cargar. */
function moveTo(task: Task, position: number): void {
  const ordered = [...tasks.values()].filter(({ id }) => id !== task.id);
  ordered.splice(position, 0, task);
  tasks.clear();
  for (const item of ordered) tasks.set(item.id, item);
}

export const taskStore = {
  list(): Task[] {
    return [...tasks.values()];
  },

  create({ title }: CreateTask): Task {
    const task: Task = { id: crypto.randomUUID(), title, status: "pending" };
    tasks.set(task.id, task);
    return task;
  },

  update(id: string, changes: UpdateTask): Task | undefined {
    const current = tasks.get(id);
    if (!current) return undefined;

    const updated: Task = {
      ...current,
      title: changes.title ?? current.title,
      status: changes.status ?? current.status,
    };
    tasks.set(id, updated);
    if (changes.position !== undefined) moveTo(updated, changes.position);
    return updated;
  },

  remove(id: string): boolean {
    return tasks.delete(id);
  },

  clear(): void {
    tasks.clear();
  },
};
