"use client";

import { useRef, useState } from "react";
import { DeleteDialog } from "@/components/delete-dialog";
import { NewTaskForm } from "@/components/new-task-form";
import { TaskItem } from "@/components/task-item";
import { SelectionList, SelectionToolbar } from "@/components/task-selection";
import { useTasks } from "@/components/use-tasks";
import type { Task } from "@/lib/task-schema";

function summary(tasks: Task[]) {
  const completed = tasks.filter((task) => task.status === "completed").length;
  return `${completed} de ${tasks.length} ${tasks.length === 1 ? "completada" : "completadas"}`;
}

function LoadingList() {
  return (
    <div role="status">
      <span className="visually-hidden">Cargando tareas…</span>
      <div className="skeleton" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

export function TaskApp() {
  const { tasks, loadState, errorMessage, retry, dismissError, ...actions } = useTasks();
  const [tasksToDelete, setTasksToDelete] = useState<Task[]>([]);
  /** Tareas elegidas para borrar, o null fuera del modo selección. */
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string> | null>(null);
  const selectButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const isReady = loadState === "ready";
  const selected = tasks.filter((task) => selectedIds?.has(task.id));

  function toggleSelected(id: string) {
    const next = new Set(selectedIds);
    if (!next.delete(id)) next.add(id);
    setSelectedIds(next);
  }

  function toggleAll() {
    const allSelected = selected.length === tasks.length;
    setSelectedIds(new Set(allSelected ? [] : tasks.map((task) => task.id)));
  }

  function cancelSelection() {
    setSelectedIds(null);
    // El botón vuelve a existir recién después del render.
    requestAnimationFrame(() => selectButton.current?.focus());
  }

  async function confirmDelete() {
    await actions.removeTasks(tasksToDelete.map((task) => task.id));
    setSelectedIds(null);
  }

  function closeDeleteDialog() {
    setTasksToDelete([]);
    // Si el botón que abrió el diálogo desaparece tras el render, el foco no debe perderse.
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) heading.current?.focus();
    });
  }

  return (
    <section className="panel" aria-labelledby="page-title">
      <header className="panel-header">
        <h1 id="page-title" ref={heading} tabIndex={-1}>
          Mis tareas
        </h1>
      </header>

      <NewTaskForm disabled={!isReady} onCreate={actions.createTask} />

      {errorMessage && (
        <div className="notice" role="alert">
          <p>{errorMessage}</p>
          <button className="button button-link" type="button" onClick={dismissError}>
            Cerrar
          </button>
        </div>
      )}

      {loadState === "loading" && <LoadingList />}

      {loadState === "error" && (
        <div className="state" role="alert">
          <h2>No se pudieron cargar las tareas</h2>
          <p>Verifique la conexión e intente nuevamente.</p>
          <button className="button button-primary" type="button" onClick={retry}>
            Reintentar
          </button>
        </div>
      )}

      {isReady && tasks.length === 0 && (
        <div className="state">
          <h2>No hay tareas</h2>
          <p>Las tareas que agregue aparecerán en esta lista.</p>
        </div>
      )}

      {isReady && tasks.length > 0 && !selectedIds && (
        <>
          <div className="list-toolbar">
            <p className="summary" aria-live="polite">
              {summary(tasks)}
            </p>
            <div className="toolbar-actions">
              <button
                ref={selectButton}
                className="button button-link"
                type="button"
                onClick={() => setSelectedIds(new Set())}
              >
                Seleccionar
              </button>
            </div>
          </div>
          <ul className="task-list">
            {tasks.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                onUpdate={actions.updateTask}
                onRequestRemove={() => setTasksToDelete([task])}
              />
            ))}
          </ul>
        </>
      )}

      {isReady && tasks.length > 0 && selectedIds && (
        <>
          <SelectionToolbar
            selectedCount={selected.length}
            total={tasks.length}
            onToggleAll={toggleAll}
            onCancel={cancelSelection}
            onRequestRemove={() => setTasksToDelete(selected)}
          />
          <SelectionList tasks={tasks} selectedIds={selectedIds} onToggle={toggleSelected} />
        </>
      )}

      {tasksToDelete.length > 0 && (
        <DeleteDialog
          tasks={tasksToDelete}
          onConfirm={confirmDelete}
          onClose={closeDeleteDialog}
        />
      )}
    </section>
  );
}
