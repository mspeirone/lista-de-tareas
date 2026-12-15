# Journey: cómo se resolvió el challenge

Registro del razonamiento, las búsquedas, las decisiones y las correcciones. Distingue lo que hizo la IA de lo que decidió una persona.

> **Borrador.** Los textos marcados `[COMPLETAR]` corresponden a Mauri y deben reflejar lo que efectivamente pensó o hizo. Quitar esta nota antes de entregar.

## 1. Punto de partida

Antes de recibir la consigna, Mauri investigó con Claude dos ideas surgidas en la entrevista:

- **Agentes que ejecutan y personas que controlan.** Se buscó el origen de la idea y la evidencia sobre velocidad. Conclusión: la dirección tiene respaldo; el multiplicador depende del contexto y conviene medirlo.
- **Harness.** Mauri lo asociaba con el contexto que da un marco controlado a cada proyecto. La búsqueda amplió esa idea: también incluye herramientas, permisos, verificación, estado y trazabilidad.

De allí surgió un criterio para este trabajo: **una instrucción no es un control**. Las reglas escritas para la IA deben acompañarse de verificaciones que puedan fallar.

El objetivo de Mauri fue armar un ejemplo de punta a punta: una aplicación sencilla, desplegada rápidamente y desarrollada por completo con un modelo de lenguaje (LLM).

## 2. Lectura de la consigna

| Lo que se pide | Lo que implica |
|---|---|
| Memoria del servidor, sin base de datos | Vercel puede usar varias instancias. La pérdida de estado es parte del problema y debe explicarse |
| Estados de carga, lista vacía y error | El error necesita una salida: reintentar o actualizar la lista |
| API documentada | La documentación no debería poder contradecir a la validación |
| Se evalúan flujo, responsive y claridad | Conviene hacer poco y bien. No se agregaron filtros, fechas ni usuarios |

## 3. Búsquedas y qué cambió con ellas

| Pregunta | Hallazgo | Efecto |
|---|---|---|
| ¿Vercel separa `/api/tasks` y `/api/tasks/{id}` en funciones con memorias distintas? | [La documentación](https://vercel.com/docs/functions/configuring-functions/advanced-configuration) indica que en Next.js agrupa las rutas compatibles en funciones compartidas | Se descartó unir todo en una sola ruta genérica y se conservaron dos archivos, más claros |
| ¿Las solicitudes comparten memoria? | [Fluid compute](https://vercel.com/docs/fluid-compute) permite que varias solicitudes usen una misma instancia, pero la plataforma puede crear otras | El flujo debería funcionar con poco tráfico, sin garantía. Se documentó el límite y la prueba local |

## 4. Decisiones

| Tema | Alternativas | Elección propuesta | Motivo |
|---|---|---|---|
| Contrato | Tipos, validación y OpenAPI por separado / una definición común | Definición común con Zod | Evita que la documentación y el código se contradigan |
| Documentación | Solo README / Swagger UI desde un servidor externo / Swagger UI incluido | Swagger UI incluido | Permite probar la API sin depender de terceros |
| Actualización de la pantalla | Anticipar el resultado / esperar al servidor | Esperar al servidor | Con memoria volátil, anticipar puede mostrar datos falsos |
| Tarea inexistente (404) | Mensaje genérico / aviso y recarga | Aviso y recarga | Explica lo ocurrido y deja la lista correcta |
| Diseño | Copiar la referencia / propuesta propia | Propuesta propia con la misma disposición | La consigna lo permite |

La IA propuso estas opciones. Mauri aprobó Swagger UI: ya lo había usado en Briefmatic y lo considera simple y acorde a la necesidad.

`[COMPLETAR: las otras cuatro decisiones siguen en revisión. Indicar cuáles aprobó, cuáles cambió y por qué.]`

## 5. Qué se delegó y cómo se controló

| Actividad | Ejecutó | Control |
|---|---|---|
| Código, pruebas y documentación | Claude | Lint, tipos, 20 pruebas y build (`npm run check`) |
| Flujo de la API | Claude | `npm run smoke` contra la versión de producción en local |
| Interfaz | Claude | Recorrido automatizado en navegador a 1280, 375 y 320 px, más revisión de capturas |
| Revisión del código | Mauri | En curso. `[COMPLETAR al terminar: qué archivos revisó y qué observó]` |
| Prueba manual en computadora y celular | Mauri | Funciona bien en ambos, incluido el diseño responsive. Quedan por ajustar algunos detalles visuales |
| Publicación y despliegue | Mauri | El 15/12/2026, Claude ejecutó `npm run smoke` tres veces contra <https://lista-de-tareas-jade.vercel.app>: los siete pasos pasaron en todas. Es una muestra con poco tráfico; no garantiza que el estado se conserve |

Ejemplo de una ejecución hecha por Mauri:

```bash
npm run smoke -- https://lista-de-tareas-jade.vercel.app
```

```text
Probando https://lista-de-tareas-jade.vercel.app

OK    crear: POST /api/tasks -> 201
OK    listar: GET /api/tasks -> 200
OK    editar: PATCH /api/tasks/fe3ff703-f26b-4e43-aea8-95e5de50ddc1 -> 200
OK    completar: PATCH /api/tasks/fe3ff703-f26b-4e43-aea8-95e5de50ddc1 -> 200
OK    rechazar título vacío: POST /api/tasks -> 400
OK    borrar: DELETE /api/tasks/fe3ff703-f26b-4e43-aea8-95e5de50ddc1 -> 204
OK    confirmar borrado: DELETE /api/tasks/fe3ff703-f26b-4e43-aea8-95e5de50ddc1 -> 404

Flujo completo correcto.
```

El harness del repositorio tiene tres partes: reglas en `AGENTS.md`, verificación en `npm run check` y repetición automática en GitHub Actions. Para que la última sea un bloqueo real, hay que exigirla en la configuración de la rama `main`.

## 6. Lo que falló y se corrigió

1. **Una justificación incorrecta.** La IA fundamentó el uso de `globalThis` en que cada ruta tendría su propia copia de la lista. Se probó la alternativa simple, en desarrollo y en producción, y funcionó igual: el motivo era falso en esta versión. Una segunda prueba mostró el motivo real: sin `globalThis`, la lista se vacía al recargarse ese archivo en desarrollo. Se mantuvo la decisión y se corrigió la explicación.
2. **Carga inicial.** El lint rechazó la primera versión por actualizar el estado dentro de un efecto. Se reescribió sin desactivar la regla.
3. **Mensajes en inglés.** Los errores por campos desconocidos usaban el texto de la biblioteca. Se definieron mensajes en español.

4. **Acciones de CI desactualizadas.** GitHub Actions advirtió que `actions/checkout@v4` y `actions/setup-node@v4` usaban Node.js 20, ya obsoleto. Mauri trasladó la advertencia; Claude revisó los cambios incompatibles y actualizó ambas a v7.

## 7. Límites y próximos pasos

- El estado puede perderse en Vercel, como anticipa la consigna.
- La lista es compartida y pública, sin autenticación.
- El recorrido en navegador se hizo durante el desarrollo y no forma parte del repositorio. Sería la próxima prueba a incorporar.
- En un producto real, primero se agregaría una base de datos y después usuarios y permisos.

## 8. Aprendizajes

**Tiempo.** Llegar al sistema desplegado y funcionando llevó 2 horas. Incluye conversar el challenge con el agente, configurar el proyecto y los accesos en VS Code, crear el repositorio en GitHub, crear la cuenta de Vercel, conectarla y desplegar.

Después de ese punto, Mauri estima una hora más para revisar el código y la documentación, además de los ajustes de diseño. `[COMPLETAR al terminar: tiempo real.]`

`[COMPLETAR: qué haría distinto y qué le resultó más difícil de delegar.]`
