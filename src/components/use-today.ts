"use client";

import { useSyncExternalStore } from "react";
import { toLocalDay } from "@/lib/due-date";

const CHECK_INTERVAL_MS = 60_000;

/** Revisa la fecha cada minuto y al volver a la pestaña, por si cambió el día. */
function subscribe(onChange: () => void) {
  const interval = setInterval(onChange, CHECK_INTERVAL_MS);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(interval);
    document.removeEventListener("visibilitychange", onChange);
  };
}

/**
 * Día actual en la hora local del navegador, como YYYY-MM-DD. En el servidor y
 * al hidratar es null: el servidor no conoce la zona horaria del usuario.
 */
export function useToday(): string | null {
  return useSyncExternalStore(subscribe, () => toLocalDay(new Date()), () => null);
}
