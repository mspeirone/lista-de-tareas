import type { Metadata, Viewport } from "next";
import { Urbanist } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

// Tipografía de cortassa.com.ar. next/font la descarga en el build y la sirve
// desde el propio sitio, sin pedidos a Google desde el navegador.
const urbanist = Urbanist({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-urbanist",
});

export const metadata: Metadata = {
  title: { default: "Mis tareas", template: "%s | Mis tareas" },
  description: "Lista de tareas con una API documentada.",
};

export const viewport: Viewport = { themeColor: "#edf1f0" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-AR" className={urbanist.variable}>
      <body>{children}</body>
    </html>
  );
}
