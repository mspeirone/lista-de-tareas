import type { Metadata } from "next";
import Link from "next/link";
import { ApiReference } from "@/components/api-reference";

export const metadata: Metadata = { title: "Documentación de la API" };

export default function DocsPage() {
  return (
    <main className="docs">
      <Link className="docs-back" href="/">
        Volver a las tareas
      </Link>
      <ApiReference specUrl="/api/openapi.json" />
    </main>
  );
}
