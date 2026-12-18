import { parseBody } from "@/lib/http";
import { createTaskSchema } from "@/lib/task-schema";
import { taskStore } from "@/lib/task-store";

// La lista cambia en cada pedido: no debe generarse durante el build.
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(await taskStore.list());
}

export async function POST(request: Request) {
  const body = await parseBody(request, createTaskSchema);
  if (!body.ok) return body.response;

  return Response.json(await taskStore.create(body.data), { status: 201 });
}
