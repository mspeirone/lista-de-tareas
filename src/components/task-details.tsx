"use client";

import { useToday } from "@/components/use-today";
import { formatDueDate, isOverdue } from "@/lib/due-date";
import type { Task } from "@/lib/task-schema";

type Props = {
  task: Task;
  /** ID del texto del vencimiento, para asociarlo a un control con aria-describedby. */
  dueDateId?: string;
};

/** Título y vencimiento de una tarea. La vencida se muestra en rojo y con el texto «Vencida». */
export function TaskDetails({ task, dueDateId }: Props) {
  const today = useToday();
  const overdue = today !== null && isOverdue(task, today);
  const isCompleted = task.status === "completed";

  return (
    <span className={overdue ? "task-details is-overdue" : "task-details"}>
      <span className={isCompleted ? "task-title is-completed" : "task-title"}>{task.title}</span>{" "}
      <span id={dueDateId} className="task-due-date">
        {task.dueDate === null ? (
          "Sin vencimiento"
        ) : (
          <>
            {overdue ? <strong>Vencida</strong> : "Vencimiento"}:{" "}
            <time dateTime={task.dueDate}>{formatDueDate(task.dueDate)}</time>
          </>
        )}
      </span>
    </span>
  );
}
