# Lista de tareas

Aplicación para listar, crear, editar, completar, ordenar y borrar tareas, con vencimiento, aviso de tareas vencidas, paginación, interfaz responsive y API documentada. Usa Next.js, React y TypeScript.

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

## Persistencia

Las tareas se guardan en una base libSQL, compatible con SQLite:

| Entorno | Base | Configuración |
|---|---|---|
| Vercel | Turso, compartida por todas las instancias | `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN` |
| Local y CI | Archivo `tasks.db` en la raíz del proyecto | Ninguna |
| Pruebas | Base en memoria, vacía en cada ejecución | La definen `vitest.config.mts` y `playwright.config.ts` |

### Modelo de datos

```mermaid
erDiagram
    tasks {
        TEXT id PK "UUID v4, lo genera la API"
        TEXT title "NOT NULL, de 1 a 200 caracteres (lo controla Zod)"
        TEXT status "NOT NULL, pending o completed (CHECK)"
        INTEGER position "NOT NULL, orden de la lista, con índice"
        TEXT created_at "NOT NULL, ISO 8601 UTC"
        TEXT updated_at "NOT NULL, ISO 8601 UTC"
        TEXT due_date "YYYY-MM-DD, sin hora (lo controla Zod); NULL en tareas anteriores"
    }
    schema_migrations {
        INTEGER version PK "número de la migración"
        TEXT description "NOT NULL"
        TEXT applied_at "NOT NULL, ISO 8601 UTC"
    }
```

No hay relaciones: la lista es única y no hay usuarios. `schema_migrations` registra el esquema aplicado y no se relaciona con las tareas.

| Columna | Uso |
|---|---|
| `position` | Define el orden. Una tarea nueva toma la última posición más uno; `PUT /api/tasks/order` renumera todas desde 1. No es `UNIQUE`, porque SQLite verifica esa restricción fila por fila y el reordenamiento intercambia posiciones en una sola sentencia |
| `created_at`, `updated_at` | Fechas de alta y de la última edición de `title`, `status` o `due_date`; reordenar no cambia `updated_at`. Solo se guardan en la base: la API no las expone |
| `due_date` | Vencimiento: fecha en la que se debe realizar la tarea; la API la expone como `dueDate`. Es obligatoria al crear, pero la columna admite `NULL` porque las tareas anteriores no la tienen |

### Migraciones

El esquema se define en `src/lib/migrations.ts`, como una lista numerada de migraciones. En el primer pedido de cada instancia se aplican las que falten:

| Versión | Cambio |
|---|---|
| 1 | Crear la tabla `tasks` |
| 2 | Agregar `position`; las tareas existentes conservan su orden de creación |
| 3 | Reconstruir la tabla con `position` obligatoria, `created_at` y `updated_at`. Las tareas existentes reciben como fechas el momento de la migración |
| 4 | Agregar `due_date`; las tareas existentes quedan sin vencimiento (`NULL`) |

Cada migración se aplica en una transacción que empieza registrando su número en `schema_migrations`: o se aplica entera o no se aplica. Si dos instancias arrancan a la vez, la segunda choca con ese registro, su transacción se revierte y continúa con la siguiente. Para cambiar el esquema se agrega una migración al final; las ya aplicadas no se modifican.

Si la apertura de la base falla, por ejemplo por un corte de red, el pedido responde `500` y el siguiente vuelve a intentar.

### Probar en local

```bash
npm ci
npm run build
npm start
```

En otra terminal:

```bash
npm run smoke
```

El script crea, lista, edita, completa y borra una tarea, y verifica tres errores esperados. Al detener y volver a iniciar el servidor, las tareas siguen ahí. Para empezar con la lista vacía, borrar `tasks.db`.

El mismo script sirve contra el despliegue: `npm run smoke -- https://lista-de-tareas-jade.vercel.app`.

## API

| Método y ruta | Cuerpo | Respuestas |
|---|---|---|
| `GET /api/tasks` | — | `200` lista de tareas |
| `POST /api/tasks` | `{ "title": "...", "dueDate": "AAAA-MM-DD" }` | `201` tarea creada · `400` |
| `PATCH /api/tasks/{id}` | `title`, `status` o `dueDate`; al menos uno | `200` tarea actualizada · `400` · `404` |
| `DELETE /api/tasks/{id}` | — | `204` sin cuerpo · `404` |
| `PUT /api/tasks/order` | `{ "ids": ["...", "..."] }` | `200` lista en el orden nuevo · `400` · `409` |

```json
{ "id": "3f2b8c1e-5d47-4a0b-9c36-1e7a52d4f810", "title": "Preparar la demo", "status": "pending", "dueDate": "2026-12-31" }
```

`status` es `pending` o `completed`.

`dueDate` es el vencimiento: la fecha en la que se debe realizar la tarea, sin hora. Es obligatoria al crear y debe existir en el calendario (`2026-02-30` se rechaza); después se puede cambiar, pero no quitar. Se admiten fechas pasadas, porque la API no conoce la zona horaria del usuario. En las tareas anteriores a este campo es `null` hasta que se les asigna una fecha, y la interfaz muestra «Sin vencimiento».

La lista se devuelve en el orden elegido y las tareas nuevas se agregan al final. Para cambiar el orden se envían los IDs de todas las tareas, cada uno una vez; si no coinciden con las del servidor, la respuesta es `409` y el orden no cambia. Los errores tienen siempre la misma forma:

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
    api/tasks/order/      PUT: orden de la lista
    api/openapi.json/     Documento OpenAPI
  components/
    task-app.tsx          Pantalla principal: reúne los componentes
    theme-toggle.tsx      Selector de tema
    use-tasks.ts          Estado de la lista y operaciones
    new-task-form.tsx     Alta de tareas
    sortable-task-list.tsx  Lista que se ordena arrastrando o con el teclado
    use-drag-reorder.ts   Arrastre con mouse y pantallas táctiles
    task-item.tsx         Tarea: completar, editar y borrar
    task-details.tsx      Título, vencimiento y aviso de vencida
    use-today.ts          Día actual en la hora local del navegador
    task-selection.tsx    Selección de varias tareas
    pagination.tsx        Navegación entre páginas de la lista
    delete-dialog.tsx     Confirmación de borrado
  lib/
    task-schema.ts        Contrato: reglas, tipos y esquemas
    task-store.ts         Almacenamiento en libSQL (Turso)
    due-date.ts           Formato de la fecha y regla de vencimiento
    sort-tasks.ts         Orden de la lista por tarea o vencimiento
    migrations.ts         Esquema de la base y migraciones
    http.ts               Validación del cuerpo y respuestas de error
    openapi.ts            Descripción de las rutas
    api-client.ts         Acceso a la API desde la interfaz
tests/api.test.ts         Pruebas de la API
tests/migrations.test.ts  Pruebas de las migraciones
tests/sort-tasks.test.ts  Pruebas del orden por tarea o vencimiento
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

Las pruebas de interfaz cubren el flujo completo de una tarea, el vencimiento, el orden por tarea o vencimiento, el foco del teclado después de borrar, el aviso ante un `404`, el cambio de tema, el reordenamiento con mouse y con teclado, y la paginación. Para ejecutarlas en local, la primera vez hay que instalar el navegador con `npx playwright install chromium` y generar la versión de producción con `npm run build`.

## Decisiones técnicas

| Decisión | Motivo | Costo |
|---|---|---|
| **Frontend y API en un solo proyecto Next.js** | Un despliegue y un origen, sin configurar CORS | Se publican y escalan juntos |
| **Contrato único con Zod** (`task-schema.ts`) | TypeScript no controla los datos que llegan a la API; Zod los valida en cada pedido. De la misma definición salen la validación, los tipos y los esquemas de OpenAPI, para que no se contradigan | Una dependencia más. Solo para validar tres campos, alcanzaba con código propio |
| **Base libSQL: Turso en Vercel, archivo local en desarrollo** (`task-store.ts`) | Un archivo SQLite no sirve en Vercel: el disco es de solo lectura, salvo `/tmp`, que es propio de cada instancia y se borra. Turso es un servicio compatible con SQLite que comparten todas las instancias, y el mismo cliente usa un archivo o la memoria sin red | Una dependencia y un servicio externo con credenciales. Cada pedido consulta la base por la red |
| **Migraciones propias, numeradas** (`migrations.ts`) | Con `CREATE TABLE IF NOT EXISTS`, una base existente nunca recibía los cambios de esquema. Cada migración queda registrada y se aplica una sola vez, también si varias instancias arrancan a la vez. No requiere herramientas nuevas | Sin vuelta atrás automática: deshacer un cambio es otra migración. El primer pedido de cada instancia consulta qué migraciones faltan |
| **La pantalla cambia cuando el servidor confirma** (`use-tasks.ts`) | Si el cambio se mostrara de inmediato, una tarea podría verse completada aunque ya no existiera en el servidor, y habría que revertirlo. Al esperar la respuesta, solo se muestran operaciones realizadas | Con una conexión lenta, el cambio tarda más en verse |
| **Reordenamiento con Pointer Events, sin biblioteca** (`use-drag-reorder.ts`) | El arrastre nativo de HTML no funciona bien en pantallas táctiles; Pointer Events cubren mouse y táctil con el mismo código. Con el mouse se arrastra la fila entera; en celular, desde el asa, para no impedir el desplazamiento de la página. Con el teclado, las flechas sobre el asa mueven la tarea y un lector de pantalla anuncia la posición nueva | Más código propio que con una biblioteca. No hay animación al acomodarse las filas |
| **Al soltar, el orden nuevo se ve mientras se guarda** (`use-drag-reorder.ts`) | Es la excepción a esperar la confirmación: volver al orden anterior y saltar al nuevo al confirmar desorienta. La lista queda ocupada hasta que responde el servidor; si falla, vuelve al orden anterior y se avisa | Si el guardado falla, la fila se ve un instante en un lugar donde no quedó |
| **El orden se envía completo** (`PUT /api/tasks/order`) | Un solo pedido, atómico, y el servidor verifica que la lista sea la misma. Si otra pantalla agregó o borró tareas, responde `409`, se avisa y se recarga la lista | El cuerpo crece con la cantidad de tareas; con listas muy largas convendría enviar solo el cambio |
| **Paginación en la interfaz** (`task-app.tsx`, `pagination.tsx`) | Con más de cinco tareas, la lista se divide en páginas. Se elige cuántas mostrar (de 5 a 30, o todas) y a qué página ir. La API sigue devolviendo la lista completa: el reordenamiento ya necesita todas las tareas y el contrato no cambia. Al crear una tarea se muestra la página donde quedó, según el orden elegido; si se borran las tareas de la última página, se muestra la anterior. En el modo selección, «Todas» elige solo las tareas de la página mostrada | El arrastre y las flechas mueven una tarea solo dentro de su página; para llevarla a otra hay que hacerlo en pasos o mostrar todas. La cantidad por página no se guarda al recargar. Con muchas tareas, conviene paginar en el servidor |
| **El vencimiento se calcula en el navegador** (`due-date.ts`, `use-today.ts`) | Una tarea pendiente está vencida si su fecha es anterior al día actual en la hora local del usuario, que el servidor no conoce. La que vence hoy no está vencida y la completada no se marca. Se muestra en rojo y con el texto «Vencida», para no depender solo del color. El día se revisa cada minuto, por si cambia con la página abierta | La API no informa si una tarea está vencida: otro cliente tendría que calcularlo |
| **El vencimiento propuesto es el día actual** (`new-task-form.tsx`) | Es el valor más frecuente y se puede cambiar antes de agregar la tarea. Lo propone la interfaz; en la API sigue siendo obligatorio, porque el servidor no conoce el día local del usuario | Una tarea agregada sin revisar el campo vence hoy |
| **El orden por tarea o vencimiento es solo de la vista** (`sort-tasks.ts`) | No cambia el orden manual que guarda la API: al volver a «Orden manual», la lista queda como estaba. Es ascendente y abarca todas las páginas; las tareas sin vencimiento van al final. Mientras está activo no se puede arrastrar, porque la tarea volvería a su lugar | La elección no se guarda al recargar |
| **Ante un `404`, se avisa y se recarga la lista** | Si otra persona borró la tarea, lo hace visible y sincroniza la pantalla | Un pedido adicional |
| **Campos desconocidos rechazados con `400`** | Un error de tipeo no pasa inadvertido | El cliente debe enviar solo lo documentado |
| **CSS propio, sin framework** (`globals.css`) | Son pocas pantallas; un framework agregaba configuración sin simplificar mucho | Las clases son globales. Si el proyecto creciera, convendría CSS Modules, Tailwind o una biblioteca de componentes |
| **Tema claro y oscuro con `light-dark()`** (`globals.css`, `theme-toggle.tsx`) | El tema claro es el predeterminado; la elección del oscuro se guarda en el navegador. Cada color se define una sola vez con sus dos versiones, y un script en `<head>` aplica el oscuro antes de pintar, para que no aparezca primero el claro | Un script en línea; una política CSP estricta tendría que permitirlo. La documentación queda en tema claro, porque Swagger UI no tiene versión oscura |

## Límites

- La lista es única y pública: quien tenga la URL puede verla y modificarla.
- No hay autenticación ni límite de pedidos. La paginación es solo de la interfaz: la API devuelve siempre la lista completa.
- Si dos personas editan la misma tarea, queda el último cambio. Lo mismo pasa si dos personas reordenan la misma lista.

Para un uso real, el paso siguiente sería agregar autenticación de usuarios. Al pasar a una base de datos el contrato de la API no cambió.

## Desplegar en Vercel

1. Subir el repositorio a GitHub.
2. En Vercel, elegir **Add New > Project** e importar el repositorio.
3. En **Storage** (Marketplace), crear una base de Turso y conectarla al proyecto. La integración define `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN`. Sin esas variables, la API responde `500`.
4. Volver a desplegar para que la versión tome las variables.
5. Abrir la URL de producción en una ventana de incógnito y verificar `/` y `/docs`.
6. Ejecutar `npm run smoke -- URL`.
7. Para que la verificación bloquee los cambios, exigir pull request y el control `check` en un ruleset de GitHub para `main`, y agregar `check` en **Deployment Checks** de Vercel.

## Uso de IA

El proyecto se desarrolló con asistencia de IA. Las reglas para agentes están en [AGENTS.md](AGENTS.md).
