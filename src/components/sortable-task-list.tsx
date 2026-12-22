"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { GripIcon } from "@/components/icons";
import { TaskItem } from "@/components/task-item";
import { useDragReorder } from "@/components/use-drag-reorder";
import type { Task, UpdateTask } from "@/lib/task-schema";

type Props = {
  /** Tareas que se muestran: la lista entera o una página. */
  tasks: Task[];
  /** Posición de la primera tarea mostrada dentro de la lista entera, desde 0. */
  offset: number;
  /** Cantidad de tareas de la lista entera. */
  total: number;
  /** Si se puede cambiar el orden; no, cuando la lista se ve ordenada por un campo. */
  canReorder: boolean;
  onReorder: (ids: string[]) => Promise<boolean>;
  onUpdate: (id: string, changes: UpdateTask) => Promise<boolean>;
  onRequestRemove: (task: Task) => void;
  onEditorOpen: (id: string) => () => void;
};

const MOVE_KEYS: Record<string, -1 | 1> = { ArrowUp: -1, ArrowDown: 1 };

/**
 * Lista de tareas que se ordena arrastrando las filas o con las flechas sobre el asa.
 * Con paginación, el orden cambia solo dentro de la página mostrada.
 */
export function SortableTaskList({
  tasks,
  offset,
  total,
  canReorder,
  onReorder,
  onUpdate,
  onRequestRemove,
  onEditorOpen,
}: Props) {
  const helpId = useId();
  const handles = useRef(new Map<string, HTMLButtonElement>());
  const [announcement, setAnnouncement] = useState("");
  const isSortable = canReorder && tasks.length > 1;

  async function commit(ids: string[], movedId: string) {
    const saved = await onReorder(ids);
    const moved = tasks.find((task) => task.id === movedId);
    if (saved && moved) {
      setAnnouncement(
        `«${moved.title}» quedó en la posición ${offset + ids.indexOf(movedId) + 1} de ${total}.`,
      );
    }
    return saved;
  }

  const { order, draggingId, busy, registerRow, startDrag, moveBy } = useDragReorder({
    ids: tasks.map((task) => task.id),
    disabled: !isSortable,
    onCommit: commit,
  });

  const byId = new Map(tasks.map((task) => [task.id, task]));
  const ordered = order.flatMap((id) => byId.get(id) ?? []);

  async function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, id: string) {
    const delta = MOVE_KEYS[event.key];
    if (!delta) return;
    event.preventDefault();
    const saved = moveBy(id, delta);
    if (!saved) return;
    // Al moverse la fila, el navegador puede quitarle el foco al asa.
    const refocus = () => requestAnimationFrame(() => handles.current.get(id)?.focus());
    refocus();
    await saved;
    refocus();
  }

  return (
    <>
      {isSortable && (
        <p id={helpId} className="visually-hidden">
          Arrastre la fila para cambiar el orden, o use las flechas arriba y abajo.
        </p>
      )}
      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
      <ul className="task-list" aria-busy={busy && isSortable}>
        {ordered.map((task) => (
          <TaskItem
            key={task.id}
            task={task}
            onUpdate={onUpdate}
            onRequestRemove={() => onRequestRemove(task)}
            onEditorOpen={onEditorOpen}
            sortable={
              isSortable
                ? {
                    ref: registerRow(task.id),
                    isDragging: draggingId === task.id,
                    onPointerDown: (event) => startDrag(event, task.id, false),
                    handle: (
                      <button
                        ref={(element) => {
                          if (element) handles.current.set(task.id, element);
                          else handles.current.delete(task.id);
                        }}
                        className="button button-link button-icon drag-handle"
                        type="button"
                        title="Mover"
                        aria-label={`Mover: ${task.title}`}
                        aria-describedby={helpId}
                        aria-disabled={busy}
                        onPointerDown={(event) => startDrag(event, task.id, true)}
                        onKeyDown={(event) => void handleKeyDown(event, task.id)}
                      >
                        <GripIcon />
                      </button>
                    ),
                  }
                : undefined
            }
          />
        ))}
      </ul>
    </>
  );
}
