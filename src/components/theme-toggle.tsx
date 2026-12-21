"use client";

import { useLayoutEffect, useSyncExternalStore, type ReactNode } from "react";
import { MoonIcon, SunIcon } from "@/components/icons";

type Theme = "light" | "dark";

// Deben coincidir con el script de layout.tsx, que aplica el tema antes de pintar.
const THEME_STORAGE_KEY = "theme";
const CHANGE_EVENT = "themechange";

const options: { value: Theme; label: string; icon: ReactNode }[] = [
  { value: "light", label: "Claro", icon: <SunIcon /> },
  { value: "dark", label: "Oscuro", icon: <MoonIcon /> },
];

/** El tema claro es el predeterminado: solo se guarda la elección del oscuro. */
function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function applyTheme(theme: Theme) {
  if (theme === "dark") document.documentElement.setAttribute("data-theme", "dark");
  else document.documentElement.removeAttribute("data-theme");
}

function saveTheme(theme: Theme) {
  try {
    if (theme === "dark") localStorage.setItem(THEME_STORAGE_KEY, "dark");
    else localStorage.removeItem(THEME_STORAGE_KEY);
  } catch {
    // Sin almacenamiento, el tema se aplica solo hasta recargar.
  }
  applyTheme(theme);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Avisa los cambios de esta pestaña y los de otras (evento storage). */
function subscribe(onChange: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
    applyTheme(readTheme());
    onChange();
  }
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function ThemeToggle() {
  // En el servidor y al hidratar vale «light»; después, lo guardado.
  const theme = useSyncExternalStore(subscribe, readTheme, () => "light" as const);

  // En desarrollo, Strict Mode vuelve a montar <html> y borra el atributo que
  // puso el script de layout.tsx. En producción no cambia nada.
  useLayoutEffect(() => applyTheme(readTheme()), []);

  return (
    <fieldset className="theme-toggle">
      <legend className="visually-hidden">Tema</legend>
      <div className="segmented">
        {options.map((option) => (
          <label key={option.value} title={option.label}>
            <input
              type="radio"
              name="theme"
              value={option.value}
              checked={theme === option.value}
              onChange={() => saveTheme(option.value)}
            />
            {option.icon}
            <span className="visually-hidden">{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
