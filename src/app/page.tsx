import Link from "next/link";
import { TaskApp } from "@/components/task-app";

export default function HomePage() {
  return (
    <main className="page">
      <TaskApp />
      <footer className="page-footer">
        <p>Las tareas se guardan en la memoria del servidor y pueden perderse si se reinicia.</p>
        <Link href="/docs">Documentación de la API</Link>
      </footer>
    </main>
  );
}
