import type { Task } from "@/lib/task-schema";

/** Orden en que se ve la lista. «manual» es el que guarda la API. */
export type SortBy = "manual" | "title" | "dueDate";

const collator = new Intl.Collator("es", { sensitivity: "base", numeric: true });

const comparators: Record<Exclude<SortBy, "manual">, (a: Task, b: Task) => number> = {
  title: (a, b) => collator.compare(a.title, b.title),
  dueDate: (a, b) => {
    if (a.dueDate === b.dueDate) return 0;
    // Las que no tienen vencimiento quedan al final.
    if (a.dueDate === null) return 1;
    if (b.dueDate === null) return -1;
    return a.dueDate < b.dueDate ? -1 : 1;
  },
};

/** Devuelve las tareas ordenadas, sin modificar la lista. Los empates conservan el orden manual. */
export function sortTasks(tasks: Task[], sortBy: SortBy): Task[] {
  return sortBy === "manual" ? tasks : [...tasks].sort(comparators[sortBy]);
}
