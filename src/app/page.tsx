import Link from "next/link";
import { TaskApp } from "@/components/task-app";
import { ThemeToggle } from "@/components/theme-toggle";

export default function HomePage() {
  return (
    <main className="page">
      <div className="page-toolbar">
        <ThemeToggle />
      </div>
      <TaskApp />
      <footer className="page-footer">
        <p>Las tareas se guardan en una base de datos y se conservan entre visitas.</p>
        <Link href="/docs">Documentación de la API</Link>
      </footer>
    </main>
  );
}
