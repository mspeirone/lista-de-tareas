"use client";

import { useEffect, useRef, useState, type FormEvent, type PointerEvent, type ReactNode, type Ref } from "react";
import { EditIcon, TrashIcon } from "@/components/icons";
import { TaskDetails } from "@/components/task-details";
import { MAX_DUE_DATE, TITLE_MAX_LENGTH, type Task, type UpdateTask } from "@/lib/task-schema";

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
  /** Avisa que se abrió el editor; devuelve la función que avisa que se cerró. */
  onEditorOpen: (id: string) => () => void;
};

export function TaskItem({ task, sortable, onUpdate, onRequestRemove, onEditorOpen }: Props) {
  const [draft, setDraft] = useState<{ title: string; dueDate: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const isEditing = draft !== null;
  const isCompleted = task.status === "completed";

  useEffect(() => (isEditing ? onEditorOpen(task.id) : undefined), [isEditing, onEditorOpen, task.id]);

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
    const title = draft?.title.trim();
    if (!draft || !title || saving) return;

    // Se envía solo lo que cambió. Una tarea anterior al vencimiento puede seguir sin él.
    const changes: UpdateTask = {};
    if (title !== task.title) changes.title = title;
    if (draft.dueDate && draft.dueDate !== task.dueDate) changes.dueDate = draft.dueDate;

    const unchanged = Object.keys(changes).length === 0;
    if (unchanged || (await save(() => onUpdate(task.id, changes)))) closeEditor();
  }

  if (isEditing) {
    return (
      <li className="task" ref={sortable?.ref}>
        <form className="task-editor" onSubmit={handleEditSubmit}>
          <input
            className="text-input"
            aria-label={`Nuevo título de: ${task.title}`}
            value={draft.title}
            onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            onKeyDown={(event) => event.key === "Escape" && closeEditor()}
            maxLength={TITLE_MAX_LENGTH}
            autoComplete="off"
            enterKeyHint="done"
            autoFocus
          />
          <input
            className="text-input"
            type="date"
            aria-label={`Nuevo vencimiento de: ${task.title}`}
            value={draft.dueDate}
            onChange={(event) => setDraft({ ...draft, dueDate: event.target.value })}
            onKeyDown={(event) => event.key === "Escape" && closeEditor()}
            max={MAX_DUE_DATE}
            required={task.dueDate !== null}
          />
          <div className="task-actions">
            <button className="button button-link" type="submit" disabled={saving || !draft.title.trim()}>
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
        <TaskDetails task={task} />
      </label>
      <div className="task-actions">
        <button
          ref={editButton}
          className="button button-link button-icon"
          type="button"
          title="Editar"
          aria-label={`Editar: ${task.title}`}
          onClick={() => setDraft({ title: task.title, dueDate: task.dueDate ?? "" })}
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
