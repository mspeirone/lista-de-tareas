import { describe, expect, it } from "vitest";
import { sortTasks } from "@/lib/sort-tasks";
import type { Task } from "@/lib/task-schema";

const task = (title: string, dueDate: string | null): Task => ({
  id: title,
  title,
  status: "pending",
  dueDate,
});

const tasks = [
  task("Zócalo", null),
  task("tarea 10", "2026-12-31"),
  task("Árbol", "2026-02-01"),
  task("Tarea 2", "2026-02-01"),
  task("banco", "2025-06-15"),
];
const titles = (sorted: Task[]) => sorted.map(({ title }) => title);

describe("sortTasks", () => {
  it("ordena por tarea sin distinguir mayúsculas ni tildes", () => {
    expect(titles(sortTasks(tasks, "title"))).toEqual(["Árbol", "banco", "Tarea 2", "tarea 10", "Zócalo"]);
  });

  it("ordena por vencimiento, con los empates en el orden manual y las que no tienen al final", () => {
    expect(titles(sortTasks(tasks, "dueDate"))).toEqual(["banco", "Árbol", "Tarea 2", "tarea 10", "Zócalo"]);
  });

  it("conserva el orden manual y no modifica la lista recibida", () => {
    const before = [...tasks];
    sortTasks(tasks, "title");
    expect(tasks).toEqual(before);
    expect(sortTasks(tasks, "manual")).toEqual(before);
  });
});
