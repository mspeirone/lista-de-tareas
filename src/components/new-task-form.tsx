"use client";

import { useState, type FormEvent } from "react";
import { useToday } from "@/components/use-today";
import { MAX_DUE_DATE, TITLE_MAX_LENGTH, type CreateTask } from "@/lib/task-schema";

type Props = {
  disabled: boolean;
  onCreate: (task: CreateTask) => Promise<boolean>;
};

export function NewTaskForm({ disabled, onCreate }: Props) {
  const [title, setTitle] = useState("");
  /** Vencimiento elegido, o null si no se tocó el campo: en ese caso se propone el día actual. */
  const [chosenDueDate, setChosenDueDate] = useState<string | null>(null);
  const today = useToday();
  const dueDate = chosenDueDate ?? today ?? "";
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !dueDate || saving) return;

    setSaving(true);
    const created = await onCreate({ title, dueDate });
    if (created) {
      setTitle("");
      setChosenDueDate(null);
    }
    setSaving(false);
  }

  return (
    <form className="new-task" onSubmit={handleSubmit}>
      <label className="visually-hidden" htmlFor="new-task-title">
        Título de la nueva tarea
      </label>
      <input
        id="new-task-title"
        className="text-input"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Nueva tarea"
        maxLength={TITLE_MAX_LENGTH}
        autoComplete="off"
        enterKeyHint="done"
        disabled={disabled}
      />
      <div className="new-task-date">
        <label htmlFor="new-task-due-date">Vencimiento</label>
        {/* Si se borra la fecha o queda incompleta, el navegador lo indica al enviar. */}
        <input
          id="new-task-due-date"
          className="text-input"
          type="date"
          value={dueDate}
          onChange={(event) => setChosenDueDate(event.target.value)}
          max={MAX_DUE_DATE}
          required
          disabled={disabled}
        />
      </div>
      <button
        className="button button-primary"
        type="submit"
        disabled={disabled || saving || !title.trim()}
      >
        {saving ? "Agregando…" : "Agregar"}
      </button>
    </form>
  );
}
