"use client";

import { useState, type FormEvent } from "react";
import { TITLE_MAX_LENGTH } from "@/lib/task-schema";

type Props = {
  disabled: boolean;
  onCreate: (title: string) => Promise<boolean>;
};

export function NewTaskForm({ disabled, onCreate }: Props) {
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || saving) return;

    setSaving(true);
    const created = await onCreate(title);
    if (created) setTitle("");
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
