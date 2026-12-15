"use client";

import { useRef, useState, type ComponentProps, type CSSProperties, type FormEvent } from "react";
import { EditIcon, GripIcon, TrashIcon } from "@/components/icons";
import { TITLE_MAX_LENGTH, type Task, type UpdateTask } from "@/lib/task-schema";

type Props = {
  task: Task;
  onUpdate: (id: string, changes: UpdateTask) => Promise<boolean>;
  onRequestRemove: () => void;
  /** Desplazamiento de la fila mientras se reordena la lista. */
  style?: CSSProperties;
  isDragging: boolean;
  handleProps: ComponentProps<"button">;
};

export function TaskItem({
  task,
  onUpdate,
  onRequestRemove,
  style,
  isDragging,
  handleProps,
}: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const isEditing = draft !== null;
  const isCompleted = task.status === "completed";

  async function save(operation: () => Promise<boolean>) {
    setSaving(true);
    const saved = await operation();
    setSaving(false);
    return saved;
  }

  function closeEditor() {
    setDraft(null);
    // El botón vuelve a existir recién después del render.
    requestAnimationFrame(() => editButton.current?.focus());
  }

  async function handleEditSubmit(event: FormEvent) {
    event.preventDefault();
    const title = draft?.trim();
    if (!title || saving) return;

    const unchanged = title === task.title;
    if (unchanged || (await save(() => onUpdate(task.id, { title })))) closeEditor();
  }

  if (isEditing) {
    return (
      <li className="task" style={style}>
        <form className="task-editor" onSubmit={handleEditSubmit}>
          <input
            className="text-input"
            aria-label={`Nuevo título de: ${task.title}`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => event.key === "Escape" && closeEditor()}
            maxLength={TITLE_MAX_LENGTH}
            autoComplete="off"
            enterKeyHint="done"
            autoFocus
          />
          <div className="task-actions">
            <button className="button button-link" type="submit" disabled={saving || !draft.trim()}>
              {saving ? "Guardando…" : "Guardar"}
            </button>
            <button
              className="button button-link button-quiet"
              type="button"
              onClick={closeEditor}
              disabled={saving}
            >
              Cancelar
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li
      className={isDragging ? "task task-row is-dragging" : "task task-row"}
      style={style}
      aria-busy={saving}
    >
      <button
        className="drag-handle"
        type="button"
        title="Mover"
        aria-label={`Mover: ${task.title}`}
        aria-describedby="reorder-help"
        {...handleProps}
      >
        <GripIcon />
      </button>
      <label className="task-label">
        <input
          type="checkbox"
          checked={isCompleted}
          disabled={saving}
          onChange={() =>
            save(() => onUpdate(task.id, { status: isCompleted ? "pending" : "completed" }))
          }
        />
        <span className={isCompleted ? "task-title is-completed" : "task-title"}>{task.title}</span>
      </label>
      <div className="task-actions">
        <button
          ref={editButton}
          className="button button-link button-icon"
          type="button"
          title="Editar"
          aria-label={`Editar: ${task.title}`}
          onClick={() => setDraft(task.title)}
          disabled={saving}
        >
          <EditIcon />
        </button>
        <button
          className="button button-link button-icon button-danger"
          type="button"
          title="Borrar"
          aria-label={`Borrar: ${task.title}`}
          onClick={onRequestRemove}
          disabled={saving}
        >
          <TrashIcon />
        </button>
      </div>
    </li>
  );
}
