import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Mis tareas", template: "%s | Mis tareas" },
  description: "Lista de tareas con una API documentada.",
};

export const viewport: Viewport = { themeColor: "#e9eef0" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-AR">
      <body>{children}</body>
    </html>
  );
}
