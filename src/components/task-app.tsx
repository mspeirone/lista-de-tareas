"use client";

import { useRef, useState } from "react";
import { DeleteDialog } from "@/components/delete-dialog";
import { NewTaskForm } from "@/components/new-task-form";
import { PAGE_SIZES, Pagination, type PageSize } from "@/components/pagination";
import { SortableTaskList } from "@/components/sortable-task-list";
import { SelectionList, SelectionToolbar } from "@/components/task-selection";
import { useTasks } from "@/components/use-tasks";
import type { Task } from "@/lib/task-schema";

/** Con más tareas que la menor cantidad por página, se muestran los controles de paginación. */
const MIN_PAGE_SIZE = Math.min(...PAGE_SIZES.filter((size) => size !== "all"));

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

  const [requestedPage, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(MIN_PAGE_SIZE);
  const size = pageSize === "all" ? Math.max(tasks.length, 1) : pageSize;
  const pageCount = Math.max(1, Math.ceil(tasks.length / size));
  // Si se borran las últimas tareas, la página pedida puede dejar de existir.
  const page = Math.min(requestedPage, pageCount);
  const pageStart = (page - 1) * size;
  const pageTasks = tasks.slice(pageStart, pageStart + size);
  const allPageSelected = pageTasks.every((task) => selectedIds?.has(task.id));

  async function createTask(title: string) {
    const created = await actions.createTask(title);
    // La tarea nueva queda al final: se muestra la página donde quedó.
    if (created && pageSize !== "all") setPage(Math.ceil((tasks.length + 1) / pageSize));
    return created;
  }

  /** Al cambiar la cantidad, se muestra la página que contiene la primera tarea visible. */
  function changePageSize(next: PageSize) {
    setPageSize(next);
    setPage(next === "all" ? 1 : Math.floor(pageStart / next) + 1);
  }

  /** Reemplaza el orden de la página dentro del orden completo, que es lo que guarda la API. */
  function reorderPage(pageIds: string[]) {
    const ids = tasks.map((task) => task.id);
    ids.splice(pageStart, pageTasks.length, ...pageIds);
    return actions.reorderTasks(ids);
  }

  function toggleSelected(id: string) {
    const next = new Set(selectedIds);
    if (!next.delete(id)) next.add(id);
    setSelectedIds(next);
  }

  /** «Todas» y «Ninguna» actúan solo sobre las tareas de la página mostrada. */
  function togglePage() {
    const next = new Set(selectedIds);
    for (const task of pageTasks) {
      if (allPageSelected) next.delete(task.id);
      else next.add(task.id);
    }
    setSelectedIds(next);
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

      <NewTaskForm disabled={!isReady} onCreate={createTask} />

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
          <SortableTaskList
            key={page}
            tasks={pageTasks}
            offset={pageStart}
            total={tasks.length}
            onReorder={reorderPage}
            onUpdate={actions.updateTask}
            onRequestRemove={(task) => setTasksToDelete([task])}
          />
        </>
      )}

      {isReady && tasks.length > 0 && selectedIds && (
        <>
          <SelectionToolbar
            selectedCount={selected.length}
            allSelected={allPageSelected}
            onToggleAll={togglePage}
            onCancel={cancelSelection}
            onRequestRemove={() => setTasksToDelete(selected)}
          />
          <SelectionList tasks={pageTasks} selectedIds={selectedIds} onToggle={toggleSelected} />
        </>
      )}

      {isReady && tasks.length > MIN_PAGE_SIZE && (
        <Pagination
          page={page}
          pageCount={pageCount}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={changePageSize}
        />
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
