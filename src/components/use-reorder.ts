"use client";

import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { Task } from "@/lib/task-schema";

type Drag = { from: number; to: number; offset: number; height: number };

const SCROLL_EDGE = 64;
const SCROLL_STEP = 8;

/**
 * Reordena las filas con puntero (mouse o dedo) o con las flechas del teclado.
 * Al soltar, la fila queda en su lugar nuevo mientras el servidor confirma;
 * si falla, vuelve al anterior.
 */
export function useReorder(
  tasks: Task[],
  onMove: (id: string, position: number) => Promise<boolean>,
) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const [saving, setSaving] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  async function move(task: Task, position: number) {
    setSaving(true);
    const moved = await onMove(task.id, position);
    setSaving(false);
    if (moved) setAnnouncement(`${task.title}: posición ${position + 1} de ${tasks.length}.`);
  }

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>, task: Task, from: number) {
    const handle: HTMLButtonElement = event.currentTarget;
    const rows = [...(handle.closest("ul")?.children ?? [])].map((row) =>
      row.getBoundingClientRect(),
    );
    const own = rows[from];
    const first = rows[0];
    const last = rows[rows.length - 1];
    if (event.button !== 0 || drag || saving || !own || !first || !last) return;

    const startY = event.clientY;
    const startScroll = window.scrollY;
    const listeners = new AbortController();
    let pointerY = startY;
    let to = from;
    let frame = 0;

    const update = () => {
      const distance = pointerY - startY + window.scrollY - startScroll;
      const offset = Math.min(Math.max(distance, first.top - own.top), last.bottom - own.bottom);
      const isPassed = (row: DOMRect, index: number) => {
        const center = row.top + row.height / 2;
        return index > from ? own.bottom + offset > center : own.top + offset < center;
      };
      const passed = rows.filter((row, index) => index !== from && isPassed(row, index)).length;
      to = offset > 0 ? from + passed : from - passed;
      setDrag({ from, to, offset, height: own.height });
    };

    const finish = async (commit: boolean) => {
      listeners.abort();
      cancelAnimationFrame(frame);
      const target = rows[to];
      if (commit && target && to !== from) {
        const offset = to > from ? target.bottom - own.bottom : target.top - own.top;
        setDrag({ from, to, offset, height: own.height });
        await move(task, to);
      }
      setDrag(null);
    };

    // Un ciclo por cuadro permite seguir desplazando la página con el puntero quieto en el borde.
    const tick = () => {
      if (!handle.isConnected) return void finish(false);
      if (pointerY < SCROLL_EDGE) window.scrollBy(0, -SCROLL_STEP);
      if (pointerY > window.innerHeight - SCROLL_EDGE) window.scrollBy(0, SCROLL_STEP);
      update();
      frame = requestAnimationFrame(tick);
    };

    const { signal } = listeners;
    handle.setPointerCapture(event.pointerId);
    handle.addEventListener("pointermove", (moved) => (pointerY = moved.clientY), { signal });
    handle.addEventListener(
      "pointerup",
      (released) => {
        pointerY = released.clientY;
        update();
        void finish(true);
      },
      { signal },
    );
    handle.addEventListener("pointercancel", () => void finish(false), { signal });
    window.addEventListener("keydown", (key) => key.key === "Escape" && void finish(false), {
      signal,
    });
    frame = requestAnimationFrame(tick);
  }

  async function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, task: Task, from: number) {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!step) return;
    event.preventDefault();

    const to = from + step;
    if (drag || saving || to < 0 || to >= tasks.length) return;
    const handle = event.currentTarget;
    await move(task, to);
    // Al mover la fila en el documento, el navegador puede quitarle el foco.
    requestAnimationFrame(() => handle.focus());
  }

  function rowStyle(index: number): CSSProperties | undefined {
    if (!drag) return undefined;
    const { from, to, offset, height } = drag;
    if (index === from) return { transform: `translateY(${offset}px)` };
    if (index > from && index <= to) return { transform: `translateY(${-height}px)` };
    if (index < from && index >= to) return { transform: `translateY(${height}px)` };
    return undefined;
  }

  return {
    announcement,
    isSorting: drag !== null,
    rowProps: (task: Task, index: number) => ({
      style: rowStyle(index),
      isDragging: drag?.from === index,
      handleProps: {
        onPointerDown: (event: PointerEvent<HTMLButtonElement>) =>
          handlePointerDown(event, task, index),
        onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) =>
          void handleKeyDown(event, task, index),
      },
    }),
  };
}
