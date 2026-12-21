import { orderConflict, parseBody } from "@/lib/http";
import { reorderTasksSchema } from "@/lib/task-schema";
import { taskStore } from "@/lib/task-store";

export async function PUT(request: Request) {
  const body = await parseBody(request, reorderTasksSchema);
  if (!body.ok) return body.response;

  const result = await taskStore.reorder(body.data.ids);
  return result.ok ? Response.json(result.tasks) : orderConflict();
}
