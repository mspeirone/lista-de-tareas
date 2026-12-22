import type { Task } from "@/lib/task-schema";

/**
 * Fechas sin hora, como cadenas YYYY-MM-DD: en ese formato el orden alfabético
 * es el cronológico. No se convierten a Date, porque new Date("YYYY-MM-DD") se
 * interpreta en UTC y puede desplazar el día.
 */

/** Día de una fecha en la hora local, como YYYY-MM-DD. */
export function toLocalDay(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Vencida: pendiente y con fecha anterior a hoy. La que vence hoy no está vencida. */
export function isOverdue({ status, dueDate }: Task, today: string): boolean {
  return status === "pending" && dueDate !== null && dueDate < today;
}

/** De YYYY-MM-DD a dd/mm/aaaa. */
export function formatDueDate(dueDate: string): string {
  return dueDate.split("-").reverse().join("/");
}
