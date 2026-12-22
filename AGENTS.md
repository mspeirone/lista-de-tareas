# Reglas para agentes de código

Estas reglas orientan; los controles que bloquean un cambio son `npm run check` y la integración continua.

- Alcance: solo lo que pide el README. No agregar otra base de datos, autenticación ni dependencias sin aprobación de una persona.
- El contrato se define únicamente en `src/lib/task-schema.ts`. No duplicar tipos ni validaciones.
- Todo cambio en una ruta se refleja en `src/lib/openapi.ts` y en `tests/api.test.ts`.
- Las migraciones ya aplicadas de `src/lib/migrations.ts` no se modifican: todo cambio del esquema se agrega como una migración nueva al final.
- La interfaz accede a la API solo mediante `src/lib/api-client.ts`.
- Textos visibles en español formal; código e identificadores en inglés.
- Ramas, mensajes de commit y pull requests en español, en infinitivo («Agregar el modo oscuro»).
- Los colores se definen solo como variables en `src/app/globals.css`, con `light-dark()` para el tema claro y el oscuro. Contraste mínimo en ambos: 4,5:1 para texto y 3:1 para bordes de controles.
- Antes de dar una tarea por terminada, ejecutar `npm run check`. Si cambia la interfaz, ejecutar después `npm run test:ui`, que usa el último build. No desactivar reglas ni pruebas para que pase.
- Antes de publicar, comparar `README.md` y `AGENTS.md` con el cambio completo de la rama y actualizarlos si corresponde, en el mismo pull request. Al pedir la publicación, informar el resultado: qué se actualizó o por qué no hizo falta.
- Publicar, desplegar y hacer commits requiere la aprobación de una persona.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
