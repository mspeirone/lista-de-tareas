---
name: verify
description: Levantar la aplicación de lista de tareas y recorrerla en un navegador para verificar un cambio.
---

# Verificar la aplicación

1. En un worktree nuevo, `npm ci` primero: sin `node_modules` propio, `next build` falla con «Could not find the Next.js package».
2. `npm run build`, después `TURSO_DATABASE_URL=":memory:" npx next start -p 3217` en segundo plano (base vacía, puerto propio: 3000 lo usa `npm run dev` y 3100 Playwright).
3. Recorrer la interfaz con un script de Node que importe Playwright por ruta absoluta (`<repo>/node_modules/playwright/index.mjs`) si el script está fuera del proyecto. Tomar capturas con `page.screenshot`.
4. Al empezar, borrar las tareas existentes con `fetch` a `/api/tasks`: la base en memoria dura lo que dura el servidor.

Detalles:
- Playwright no cliquea botones con `aria-disabled="true"` (la paginación los usa en los extremos): usar `click({ force: true })` para probar el borde.
- Después de borrar, el foco vuelve al título en un `requestAnimationFrame`: esperar unos 300 ms antes de leer `document.activeElement`.
- Probar también el tema oscuro (radio «Oscuro») y un ancho de 375 px.
