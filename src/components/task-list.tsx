"use client";

import { TaskItem } from "@/components/task-item";
import { useReorder } from "@/components/use-reorder";
import type { Task, UpdateTask } from "@/lib/task-schema";

type Props = {
  tasks: Task[];
  onUpdate: (id: string, changes: UpdateTask) => Promise<boolean>;
  onMove: (id: string, position: number) => Promise<boolean>;
  onRequestRemove: (task: Task) => void;
};

export function TaskList({ tasks, onUpdate, onMove, onRequestRemove }: Props) {
  const { announcement, isSorting, rowProps } = useReorder(tasks, onMove);

  return (
    <>
      <p id="reorder-help" hidden>
        Arrastre la fila o use las flechas arriba y abajo para cambiar el orden.
      </p>
      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
      <ul className={isSorting ? "task-list is-sorting" : "task-list"}>
        {tasks.map((task, index) => (
          <TaskItem
            key={task.id}
            task={task}
            onUpdate={onUpdate}
            onRequestRemove={() => onRequestRemove(task)}
            {...rowProps(task, index)}
          />
        ))}
      </ul>
    </>
  );
}
