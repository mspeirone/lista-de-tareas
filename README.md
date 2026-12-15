# Lista de tareas

Aplicación para listar, crear, editar, completar, reordenar y borrar tareas, con interfaz responsive y API documentada. Usa Next.js, React y TypeScript.

| Recurso | Enlace |
|---|---|
| Aplicación | <https://lista-de-tareas-jade.vercel.app> |
| Documentación de la API | <https://lista-de-tareas-jade.vercel.app/docs> |
| Documento OpenAPI | <https://lista-de-tareas-jade.vercel.app/api/openapi.json> |
| Registro del proceso | [docs/JOURNEY.md](docs/JOURNEY.md) |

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

El script crea, lista, edita, completa, mueve y borra tareas de prueba, y verifica dos errores esperados. Para probar a mano, abrir <http://localhost:3000>, crear algunas tareas y recargar la página: deben seguir allí. Al detener y volver a iniciar el servidor, la lista queda vacía.

El mismo script sirve contra el despliegue: `npm run smoke -- https://lista-de-tareas-jade.vercel.app`.

## API

| Método y ruta | Cuerpo | Respuestas |
|---|---|---|
| `GET /api/tasks` | — | `200` lista de tareas |
| `POST /api/tasks` | `{ "title": "..." }` | `201` tarea creada · `400` |
| `PATCH /api/tasks/{id}` | `title`, `status` o `position` (al menos uno) | `200` tarea actualizada · `400` · `404` |
| `DELETE /api/tasks/{id}` | — | `204` sin cuerpo · `404` |

```json
{ "id": "3f2b8c1e-5d47-4a0b-9c36-1e7a52d4f810", "title": "Preparar la demo", "status": "pending" }
```

`status` es `pending` o `completed`. `position` es el lugar en la lista, desde 0. Los errores tienen siempre la misma forma:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "El título es obligatorio." } }
```

## Estructura

```text
src/
  app/
    api/tasks/            Rutas de la API
    api/openapi.json/     Documento OpenAPI
    docs/                 Swagger UI
    page.tsx              Página principal
  components/             Interfaz y estado de la lista
  lib/
    task-schema.ts        Contrato: reglas, tipos y esquemas
    task-store.ts         Almacenamiento en memoria
    openapi.ts            Descripción de las rutas
    api-client.ts         Acceso a la API desde la interfaz
tests/api.test.ts         Pruebas de la API
scripts/smoke.mjs         Prueba del flujo completo
```

## Decisiones técnicas

| Decisión | Motivo | Costo |
|---|---|---|
| Frontend y API en un solo proyecto Next.js | Un despliegue y un origen, sin configurar CORS | Escalan y se publican juntos |
| Contrato único con Zod | La validación, los tipos y los esquemas de OpenAPI salen de la misma definición | Una dependencia más |
| Lista guardada en `globalThis` | Sobrevive a la recarga del código en desarrollo | Es estado global; queda aislado en `task-store.ts` |
| La interfaz cambia cuando el servidor confirma | Con memoria volátil, anticipar el resultado mostraría cambios que quizá no existen | La respuesta visual depende de la red |
| Borrar pide confirmación; un modo selección permite borrar varias tareas juntas, completadas o no | Evita pérdidas por error y no confunde «seleccionar» con «completar» | Un toque más para empezar. Se envía un `DELETE` por tarea: si uno falla, los demás igual se aplican |
| El orden se guarda en el servidor con `position` en el `PATCH` existente | Se conserva al recargar, sin una ruta nueva | El campo no aparece en la tarea: el orden es el de la lista |
| Arrastre propio desde un asa, también con las flechas del teclado | Funciona con mouse y dedo sin agregar una dependencia ni impedir el desplazamiento en celular | Más código propio, aislado en `use-reorder.ts` |
| Ante un 404, se avisa y se recarga la lista | Hace visible la pérdida de estado y deja la pantalla sincronizada | Un pedido adicional |
| Campos desconocidos rechazados con `400` | Un error de tipeo no pasa inadvertido | El cliente debe enviar solo lo documentado |
| CSS sin biblioteca de componentes | Son pocas pantallas y el código queda a la vista | No hay componentes listos para crecer |

## Límites

- La lista es única y pública: quien tenga la URL puede verla y modificarla. No conviene cargar datos reales.
- No hay autenticación, límite de pedidos ni paginación.
- Si dos personas editan la misma tarea, queda el último cambio.

Para un uso real, el primer paso sería reemplazar `task-store.ts` por una base de datos y después agregar usuarios. El contrato de la API no tendría que cambiar por lo primero.

## Desplegar en Vercel

1. Subir el repositorio a GitHub.
2. En Vercel, elegir **Add New > Project** e importar el repositorio. No requiere variables de entorno ni cambios de configuración.
3. Abrir la URL de producción en una ventana de incógnito y verificar `/` y `/docs`.
4. Ejecutar `npm run smoke -- URL`.

## Uso de IA

El proyecto se desarrolló con asistencia de IA. Las reglas para agentes están en [AGENTS.md](AGENTS.md), y el [registro del proceso](docs/JOURNEY.md) detalla qué se delegó, qué se verificó y qué se corrigió.
