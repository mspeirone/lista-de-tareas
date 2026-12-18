import { parseBody, taskNotFound } from "@/lib/http";
import { updateTaskSchema } from "@/lib/task-schema";
import { taskStore } from "@/lib/task-store";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  const body = await parseBody(request, updateTaskSchema);
  if (!body.ok) return body.response;

  const task = await taskStore.update(id, body.data);
  return task ? Response.json(task) : taskNotFound();
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;
  return (await taskStore.remove(id)) ? new Response(null, { status: 204 }) : taskNotFound();
}
