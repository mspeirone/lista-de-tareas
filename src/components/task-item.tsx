"use client";

import { useRef, useState, type FormEvent, type PointerEvent, type ReactNode, type Ref } from "react";
import { EditIcon, TrashIcon } from "@/components/icons";
import { TITLE_MAX_LENGTH, type Task, type UpdateTask } from "@/lib/task-schema";

/** Lo que necesita la fila para poder arrastrarse; ausente si la lista no se puede ordenar. */
export type SortableRow = {
  ref: Ref<HTMLLIElement>;
  isDragging: boolean;
  onPointerDown: (event: PointerEvent<HTMLLIElement>) => void;
  handle: ReactNode;
};

type Props = {
  task: Task;
  sortable?: SortableRow;
  onUpdate: (id: string, changes: UpdateTask) => Promise<boolean>;
  onRequestRemove: () => void;
};

export function TaskItem({ task, sortable, onUpdate, onRequestRemove }: Props) {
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
      <li className="task" ref={sortable?.ref}>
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
      ref={sortable?.ref}
      className={sortable?.isDragging ? "task task-row is-dragging" : "task task-row"}
      aria-busy={saving}
      onPointerDown={saving ? undefined : sortable?.onPointerDown}
    >
      {sortable?.handle}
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
