"use client";

import { NewTaskForm } from "@/components/new-task-form";
import { TaskItem } from "@/components/task-item";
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
  const isReady = loadState === "ready";

  return (
    <section className="panel" aria-labelledby="page-title">
      <header className="panel-header">
        <h1 id="page-title">Mis tareas</h1>
        <p className="summary" aria-live="polite">
          {isReady && tasks.length > 0 ? summary(tasks) : ""}
        </p>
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

      {isReady && tasks.length > 0 && (
        <ul className="task-list">
          {tasks.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              onUpdate={actions.updateTask}
              onRemove={actions.removeTask}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
