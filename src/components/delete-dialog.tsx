"use client";

import { useEffect, useRef, useState } from "react";
import type { Task } from "@/lib/task-schema";

type Props = {
  tasks: Task[];
  onConfirm: () => Promise<void>;
  onClose: () => void;
};

export function DeleteDialog({ tasks, onConfirm, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [deleting, setDeleting] = useState(false);
  const isSingle = tasks.length === 1;

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  async function handleConfirm() {
    setDeleting(true);
    await onConfirm();
    dialog.current?.close();
  }

  return (
    <dialog
      ref={dialog}
      className="dialog"
      aria-labelledby="delete-dialog-title"
      aria-describedby="delete-dialog-description"
      onCancel={(event) => deleting && event.preventDefault()}
      onClose={onClose}
    >
      <h2 id="delete-dialog-title">
        {isSingle ? "¿Borrar esta tarea?" : `¿Borrar ${tasks.length} tareas?`}
      </h2>
      <div id="delete-dialog-description">
        <ul className="dialog-tasks">
          {tasks.map((task) => (
            <li key={task.id}>{task.title}</li>
          ))}
        </ul>
        <p>Esta acción no se puede deshacer.</p>
      </div>
      <div className="dialog-actions">
        <button
          className="button button-link button-quiet"
          type="button"
          onClick={() => dialog.current?.close()}
          disabled={deleting}
          autoFocus
        >
          Cancelar
        </button>
        <button
          className="button button-danger-solid"
          type="button"
          onClick={handleConfirm}
          disabled={deleting}
        >
          {deleting ? "Borrando…" : "Borrar"}
        </button>
      </div>
    </dialog>
  );
}
