# Lista de tareas

Aplicación para listar, crear, editar, completar y borrar tareas, con interfaz responsive y API documentada. Usa Next.js, React y TypeScript.

| Recurso | Enlace |
|---|---|
| Aplicación | <https://lista-de-tareas-jade.vercel.app> |
| Documentación de la API | <https://lista-de-tareas-jade.vercel.app/docs> |
| Documento OpenAPI | <https://lista-de-tareas-jade.vercel.app/api/openapi.json> |

## Ejecutar en local

Requiere Node.js 20.9 o superior (probado con la versión 22).

```bash
npm ci
npm run dev
```

La aplicación queda en <http://localhost:3000> y la documentación en <http://localhost:3000/docs>.

| Comando | Función |
|---|---|
| `npm run check` | Ejecuta lint, tipos, pruebas y build |
| `npm test` | Ejecuta las pruebas de la API |
| `npm run test:ui` | Prueba la interfaz en un navegador, sobre el último build |
| `npm run smoke` | Recorre el flujo completo contra un servidor en ejecución |
| `npm run build` y `npm start` | Genera y ejecuta la versión de producción |

## Probar el flujo si Vercel pierde el estado

Las tareas viven en la memoria de una instancia. Vercel puede crear otra instancia o reiniciarla, y entonces la lista aparece vacía o una tarea existente responde 404. Es la consecuencia esperada de no usar una base de datos.

En local hay un solo proceso, por lo que el flujo es estable:

```bash
npm ci
npm run build
npm start
```

En otra terminal:

```bash
npm run smoke
```

El script crea, lista, edita, completa y borra una tarea, y verifica dos errores esperados. Para probar a mano, abrir <http://localhost:3000>, crear algunas tareas y recargar la página: deben seguir allí. Al detener y volver a iniciar el servidor, la lista queda vacía.

El mismo script sirve contra el despliegue: `npm run smoke -- https://lista-de-tareas-jade.vercel.app`.

## API

| Método y ruta | Cuerpo | Respuestas |
|---|---|---|
| `GET /api/tasks` | — | `200` lista de tareas |
| `POST /api/tasks` | `{ "title": "..." }` | `201` tarea creada · `400` |
| `PATCH /api/tasks/{id}` | `title`, `status` o ambos | `200` tarea actualizada · `400` · `404` |
| `DELETE /api/tasks/{id}` | — | `204` sin cuerpo · `404` |

```json
{ "id": "3f2b8c1e-5d47-4a0b-9c36-1e7a52d4f810", "title": "Preparar la demo", "status": "pending" }
```

`status` es `pending` o `completed`. Los errores tienen siempre la misma forma:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "El título es obligatorio." } }
```

## Estructura

```text
src/
  app/
    page.tsx              Página principal
    globals.css           Estilos de la interfaz
    docs/                 Documentación con Swagger UI
    api/tasks/            GET y POST
    api/tasks/[id]/       PATCH y DELETE
    api/openapi.json/     Documento OpenAPI
  components/
    task-app.tsx          Pantalla principal: reúne los componentes
    use-tasks.ts          Estado de la lista y operaciones
    new-task-form.tsx     Alta de tareas
    task-item.tsx         Tarea: completar, editar y borrar
    task-selection.tsx    Selección de varias tareas
    delete-dialog.tsx     Confirmación de borrado
  lib/
    task-schema.ts        Contrato: reglas, tipos y esquemas
    task-store.ts         Almacenamiento en memoria
    http.ts               Validación del cuerpo y respuestas de error
    openapi.ts            Descripción de las rutas
    api-client.ts         Acceso a la API desde la interfaz
tests/api.test.ts         Pruebas de la API
tests/ui.e2e.ts           Pruebas de la interfaz
scripts/smoke.mjs         Prueba del flujo completo
.github/workflows/        Verificación automática
```

## Verificación y publicación

Todo cambio llega a `main` mediante un pull request:

| Momento | Control | Si falla |
|---|---|---|
| Pull request | GitHub Actions ejecuta `npm run check` y después, contra la versión de producción, `npm run smoke` y `npm run test:ui` | No se puede integrar |
| Integración en `main` | La misma verificación, sobre el commit integrado | Vercel no asigna el dominio de producción a la versión nueva |

Además de la API, `npm run check` controla dos reglas del proyecto:

- La interfaz accede a la API solo mediante `api-client.ts` (lint).
- Las rutas y los métodos documentados en OpenAPI coinciden con los implementados (pruebas).

Las pruebas de interfaz cubren el flujo completo de una tarea, el foco del teclado después de borrar y el aviso ante un `404`. Para ejecutarlas en local, la primera vez hay que instalar el navegador con `npx playwright install chromium` y generar la versión de producción con `npm run build`.

## Decisiones técnicas

| Decisión | Motivo | Costo |
|---|---|---|
| **Frontend y API en un solo proyecto Next.js** | Un despliegue y un origen, sin configurar CORS | Se publican y escalan juntos |
| **Contrato único con Zod** (`task-schema.ts`) | TypeScript no controla los datos que llegan a la API; Zod los valida en cada pedido. De la misma definición salen la validación, los tipos y los esquemas de OpenAPI, para que no se contradigan | Una dependencia más. Solo para validar dos campos, alcanzaba con código propio |
| **Lista en memoria, guardada en `globalThis`** (`task-store.ts`) | Es un objeto global del proceso. Con una variable común, la lista se vaciaría cada vez que Next.js recarga ese archivo en desarrollo | Es estado global, por lo que solo ese archivo accede a él. No es persistencia: se pierde al reiniciar y no se comparte entre instancias |
| **La pantalla cambia cuando el servidor confirma** (`use-tasks.ts`) | Si el cambio se mostrara de inmediato, una tarea podría verse completada aunque ya no existiera en el servidor, y habría que revertirlo. Al esperar la respuesta, solo se muestran operaciones realizadas | Con una conexión lenta, el cambio tarda más en verse |
| **Ante un `404`, se avisa y se recarga la lista** | Hace visible la pérdida de estado y sincroniza la pantalla | Un pedido adicional |
| **Campos desconocidos rechazados con `400`** | Un error de tipeo no pasa inadvertido | El cliente debe enviar solo lo documentado |
| **CSS propio, sin framework** (`globals.css`) | Son pocas pantallas; un framework agregaba configuración sin simplificar mucho | Las clases son globales. Si el proyecto creciera, convendría CSS Modules, Tailwind o una biblioteca de componentes |

## Límites

- La lista es única y pública: quien tenga la URL puede verla y modificarla.
- No hay autenticación, límite de pedidos ni paginación.
- Si dos personas editan la misma tarea, queda el último cambio.

Para un uso real, el primer paso sería reemplazar `task-store.ts` por una base de datos y después agregar autenticación de usuarios. El contrato de la API no debería cambiar.

## Desplegar en Vercel

1. Subir el repositorio a GitHub.
2. En Vercel, elegir **Add New > Project** e importar el repositorio. No requiere variables de entorno ni cambios de configuración.
3. Abrir la URL de producción en una ventana de incógnito y verificar `/` y `/docs`.
4. Ejecutar `npm run smoke -- URL`.
5. Para que la verificación bloquee los cambios, exigir pull request y el control `check` en un ruleset de GitHub para `main`, y agregar `check` en **Deployment Checks** de Vercel.

## Uso de IA

El proyecto se desarrolló con asistencia de IA. Las reglas para agentes están en [AGENTS.md](AGENTS.md).
