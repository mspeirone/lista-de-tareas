"use client";

import { TrashIcon } from "@/components/icons";
import { TaskDetails } from "@/components/task-details";
import type { Task } from "@/lib/task-schema";

type ToolbarProps = {
  selectedCount: number;
  /** Si están elegidas todas las tareas que se ven. */
  allSelected: boolean;
  onToggleAll: () => void;
  onCancel: () => void;
  onRequestRemove: () => void;
};

export function SelectionToolbar({
  selectedCount,
  allSelected,
  onToggleAll,
  onCancel,
  onRequestRemove,
}: ToolbarProps) {
  return (
    <div className="list-toolbar is-selecting">
      <p className="summary" aria-live="polite">
        {selectedCount} {selectedCount === 1 ? "seleccionada" : "seleccionadas"}
      </p>
      <div className="toolbar-actions">
        {/* El botón «Seleccionar» desaparece al entrar en este modo: el foco pasa acá. */}
        <button className="button button-link" type="button" onClick={onToggleAll} autoFocus>
          {allSelected ? "Ninguna" : "Todas"}
        </button>
        <button className="button button-link button-quiet" type="button" onClick={onCancel}>
          Cancelar
        </button>
        <button
          className="button button-link button-danger"
          type="button"
          onClick={onRequestRemove}
          disabled={selectedCount === 0}
        >
          <TrashIcon />
          Borrar
        </button>
      </div>
    </div>
  );
}

type ListProps = {
  tasks: Task[];
  selectedIds: ReadonlySet<string>;
  onToggle: (id: string) => void;
};

export function SelectionList({ tasks, selectedIds, onToggle }: ListProps) {
  return (
    <ul className="task-list">
      {tasks.map((task) => {
        const isCompleted = task.status === "completed";
        const dueDateId = `due-date-${task.id}`;
        return (
          <li key={task.id} className="task">
            <label className="task-label">
              <input
                className="select-control"
                type="checkbox"
                aria-label={`Seleccionar: ${task.title}${isCompleted ? " (completada)" : ""}`}
                aria-describedby={dueDateId}
                checked={selectedIds.has(task.id)}
                onChange={() => onToggle(task.id)}
              />
              <TaskDetails task={task} dueDateId={dueDateId} />
            </label>
          </li>
        );
      })}
    </ul>
  );
}
