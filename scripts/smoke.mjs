// Recorre el flujo completo de la API contra un servidor en ejecución.
// Uso: npm run smoke -- [URL]   (por defecto, http://localhost:3000)

const baseUrl = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
let failures = 0;

async function step(name, method, path, body, expectedStatus, isValid = () => true) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  const passed = response.status === expectedStatus && isValid(data);
  if (!passed) failures += 1;

  console.log(`${passed ? "OK   " : "FALLA"} ${name}: ${method} ${path} -> ${response.status}`);
  return data;
}

console.log(`Probando ${baseUrl}\n`);

try {
  const task = await step("crear", "POST", "/api/tasks", { title: "Prueba de flujo" }, 201,
    (data) => data?.status === "pending");
  const path = `/api/tasks/${task?.id}`;

  await step("listar", "GET", "/api/tasks", undefined, 200,
    (data) => Array.isArray(data) && data.some(({ id }) => id === task?.id));
  await step("editar", "PATCH", path, { title: "Título editado" }, 200,
    (data) => data?.title === "Título editado");
  await step("completar", "PATCH", path, { status: "completed" }, 200,
    (data) => data?.status === "completed" && data?.title === "Título editado");

  // Con dos tareas propias, el orden se comprueba aunque la lista estuviera vacía o tenga otras.
  const other = await step("crear otra", "POST", "/api/tasks", { title: "Prueba de orden" }, 201);
  const otherPath = `/api/tasks/${other?.id}`;
  await step("mover al principio", "PATCH", otherPath, { position: 0 }, 200,
    (data) => data?.id === other?.id);
  await step("confirmar orden", "GET", "/api/tasks", undefined, 200, (data) => {
    const ids = Array.isArray(data) ? data.map(({ id }) => id) : [];
    return ids.includes(other?.id) && ids.indexOf(other?.id) < ids.indexOf(task?.id);
  });
  await step("borrar la otra", "DELETE", otherPath, undefined, 204);

  await step("rechazar título vacío", "POST", "/api/tasks", { title: " " }, 400);
  await step("borrar", "DELETE", path, undefined, 204);
  await step("confirmar borrado", "DELETE", path, undefined, 404);
} catch (error) {
  failures += 1;
  console.error(`No se pudo completar la prueba: ${error.message}`);
}

if (failures > 0) {
  console.error(
    `\n${failures} paso(s) con falla. En Vercel, un 404 sobre una tarea recién creada indica que respondió otra instancia.`,
  );
  process.exit(1);
}
console.log("\nFlujo completo correcto.");
