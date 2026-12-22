"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";

/** Distancia que debe recorrer el mouse sobre la fila para que empiece el arrastre. */
const DRAG_THRESHOLD = 4;
/** Franja del borde de la ventana en la que la página se desplaza sola. */
const SCROLL_EDGE = 48;
const SCROLL_STEP = 12;

/** Elementos de la fila que conservan su propio comportamiento con el mouse. */
const INTERACTIVE = "button, input, textarea, select, a";

type Drag = {
  id: string;
  order: string[];
  /** Distancia entre el puntero y el borde superior de la fila al tomarla. */
  grabOffset: number;
  pointerY: number;
};

type Options = {
  ids: string[];
  disabled: boolean;
  /** Guarda el orden nuevo. Mientras no termina, la lista muestra ese orden. */
  onCommit: (ids: string[], movedId: string) => Promise<boolean>;
};

const sameOrder = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id, index) => id === b[index]);

/** Mantiene el orden pendiente, pero sin tareas borradas y con las nuevas al final. */
function reconcile(pending: string[], ids: string[]) {
  const present = pending.filter((id) => ids.includes(id));
  return [...present, ...ids.filter((id) => !present.includes(id))];
}

/**
 * Reordenamiento por arrastre con Pointer Events, que cubren mouse y pantallas
 * táctiles por igual. La fila arrastrada sigue al puntero y las demás se
 * acomodan en vivo; al soltar se guarda el orden.
 */
export function useDragReorder({ ids, disabled, onCommit }: Options) {
  const rows = useRef(new Map<string, HTMLElement>());
  const [drag, setDrag] = useState<Drag | null>(null);
  const [pending, setPending] = useState<string[] | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const stopListening = useRef<(() => void) | null>(null);

  // Si la lista pasó a verse ordenada por un campo, no se muestra el orden pendiente.
  const order = drag?.order ?? (pending && !disabled ? reconcile(pending, ids) : ids);
  const busy = disabled || pending !== null;

  const registerRow = useCallback(
    (id: string) => (element: HTMLElement | null) => {
      if (element) rows.current.set(id, element);
      else rows.current.delete(id);
    },
    [],
  );

  /** Ubica la fila arrastrada bajo el puntero, desde su lugar en la lista. */
  const followPointer = useCallback(() => {
    const current = dragRef.current;
    const row = current && rows.current.get(current.id);
    if (!current || !row) return;
    row.style.transform = "";
    const top = row.getBoundingClientRect().top;
    row.style.transform = `translateY(${current.pointerY - current.grabOffset - top}px)`;
  }, []);

  // Al cambiar el orden, la fila arrastrada cambia de lugar: se vuelve a ubicar.
  useLayoutEffect(followPointer, [drag?.order, followPointer]);

  useEffect(() => () => stopListening.current?.(), []);

  const commit = useCallback(
    async (next: string[], movedId: string) => {
      setPending(next);
      const saved = await onCommit(next, movedId);
      setPending(null);
      return saved;
    },
    [onCommit],
  );

  function update(next: Drag | null) {
    dragRef.current = next;
    setDrag(next);
  }

  function startDrag(event: PointerEvent<HTMLElement>, id: string, fromHandle: boolean) {
    if (busy || event.button !== 0 || dragRef.current) return;
    if (!fromHandle) {
      // En pantallas táctiles, tocar la fila desplaza la página: se arrastra desde el asa.
      if (event.pointerType !== "mouse") return;
      if ((event.target as Element).closest(INTERACTIVE)) return;
    }
    const row = rows.current.get(id);
    if (!row) return;
    // Evita que se seleccione texto mientras se arrastra.
    event.preventDefault();

    const startY = event.clientY;
    const grabOffset = startY - row.getBoundingClientRect().top;
    const startOrder = order;
    let started = false;

    function begin(pointerY: number) {
      started = true;
      document.documentElement.classList.add("is-reordering");
      update({ id, order: startOrder, grabOffset, pointerY });
    }

    function handleMove(moveEvent: globalThis.PointerEvent) {
      if (!started) {
        if (Math.abs(moveEvent.clientY - startY) < DRAG_THRESHOLD) return;
        begin(moveEvent.clientY);
      }
      const current = dragRef.current;
      if (!current) return;

      if (moveEvent.clientY < SCROLL_EDGE) window.scrollBy(0, -SCROLL_STEP);
      else if (moveEvent.clientY > window.innerHeight - SCROLL_EDGE) window.scrollBy(0, SCROLL_STEP);

      // La fila va antes de la primera cuya mitad queda debajo del puntero.
      const others = current.order.filter((other) => other !== id);
      let index = others.findIndex((other) => {
        const rect = rows.current.get(other)?.getBoundingClientRect();
        return rect !== undefined && moveEvent.clientY < rect.top + rect.height / 2;
      });
      if (index === -1) index = others.length;
      const next = [...others.slice(0, index), id, ...others.slice(index)];

      if (sameOrder(next, current.order)) {
        dragRef.current = { ...current, pointerY: moveEvent.clientY };
        followPointer();
      } else {
        update({ ...current, order: next, pointerY: moveEvent.clientY });
      }
    }

    function finish(save: boolean) {
      stop();
      if (!started) return;
      const final = dragRef.current?.order ?? startOrder;
      const row = rows.current.get(id);
      if (row) row.style.transform = "";
      document.documentElement.classList.remove("is-reordering");
      // Al soltar sobre el título, el navegador lo tomaría como un clic en la casilla.
      window.addEventListener("click", suppressClick, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", suppressClick, { capture: true }));
      update(null);
      if (save && !sameOrder(final, ids)) void commit(final, id);
    }

    const handleUp = () => finish(true);
    const handleCancel = () => finish(false);
    const handleKey = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key === "Escape") finish(false);
    };

    function stop() {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleCancel);
      window.removeEventListener("keydown", handleKey);
      stopListening.current = null;
    }

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleCancel);
    window.addEventListener("keydown", handleKey);
    stopListening.current = () => {
      stop();
      document.documentElement.classList.remove("is-reordering");
    };
    if (fromHandle) begin(startY);
  }

  /** Mueve una tarea una posición, para quien usa el teclado. */
  function moveBy(id: string, delta: -1 | 1) {
    const index = order.indexOf(id);
    const target = index + delta;
    if (busy || index === -1 || target < 0 || target >= order.length) return null;
    const next = [...order];
    next.splice(index, 1);
    next.splice(target, 0, id);
    return commit(next, id);
  }

  return { order, draggingId: drag?.id ?? null, busy, registerRow, startDrag, moveBy };
}

function suppressClick(event: MouseEvent) {
  event.preventDefault();
  event.stopPropagation();
}
