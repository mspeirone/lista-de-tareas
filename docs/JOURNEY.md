# Journey: cómo se resolvió el challenge

Registro del razonamiento, las búsquedas, las decisiones y las correcciones. Distingue lo que hizo la IA de lo que decidió una persona.

> **Borrador.** Los textos marcados `[COMPLETAR]` corresponden a Mauri y deben reflejar lo que efectivamente pensó o hizo. Quitar esta nota antes de entregar.

## 1. Punto de partida

Antes de recibir la consigna, Mauri investigó con Claude dos ideas surgidas en la entrevista:

- **Agentes que ejecutan y personas que controlan.** Se buscó el origen de la idea y la evidencia sobre velocidad. Conclusión: la dirección tiene respaldo; el multiplicador depende del contexto y conviene medirlo.
- **Harness.** Mauri lo asociaba con el contexto que da un marco controlado a cada proyecto. La búsqueda amplió esa idea: también incluye herramientas, permisos, verificación, estado y trazabilidad.

De allí surgió un criterio para este trabajo: **una instrucción no es un control**. Las reglas escritas para la IA deben acompañarse de verificaciones que puedan fallar.

`[COMPLETAR: qué le interesaba demostrar con este challenge, en dos o tres frases.]`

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

La IA propuso estas opciones. `[COMPLETAR: cuáles aprobó, cuáles cambió y por qué.]`

## 5. Qué se delegó y cómo se controló

| Actividad | Ejecutó | Control |
|---|---|---|
| Código, pruebas y documentación | Claude | Lint, tipos, 20 pruebas y build (`npm run check`) |
| Flujo de la API | Claude | `npm run smoke` contra la versión de producción en local |
| Interfaz | Claude | Recorrido automatizado en navegador a 1280, 375 y 320 px, más revisión de capturas |
| Revisión del código | `[COMPLETAR]` | `[COMPLETAR: qué archivos revisó y qué observó]` |
| Prueba manual en computadora y celular | `[COMPLETAR]` | `[COMPLETAR: resultado]` |
| Publicación y despliegue | Mauri | `[COMPLETAR: resultado de smoke contra Vercel]` |

El harness del repositorio tiene tres partes: reglas en `AGENTS.md`, verificación en `npm run check` y repetición automática en GitHub Actions. Para que la última sea un bloqueo real, hay que exigirla en la configuración de la rama `main`.

## 6. Lo que falló y se corrigió

1. **Una justificación incorrecta.** La IA fundamentó el uso de `globalThis` en que cada ruta tendría su propia copia de la lista. Se probó la alternativa simple, en desarrollo y en producción, y funcionó igual: el motivo era falso en esta versión. Una segunda prueba mostró el motivo real: sin `globalThis`, la lista se vacía al recargarse ese archivo en desarrollo. Se mantuvo la decisión y se corrigió la explicación.
2. **Carga inicial.** El lint rechazó la primera versión por actualizar el estado dentro de un efecto. Se reescribió sin desactivar la regla.
3. **Mensajes en inglés.** Los errores por campos desconocidos usaban el texto de la biblioteca. Se definieron mensajes en español.

`[COMPLETAR: otros problemas encontrados en la revisión o el despliegue.]`

## 7. Límites y próximos pasos

- El estado puede perderse en Vercel, como anticipa la consigna.
- La lista es compartida y pública, sin autenticación.
- El recorrido en navegador se hizo durante el desarrollo y no forma parte del repositorio. Sería la próxima prueba a incorporar.
- En un producto real, primero se agregaría una base de datos y después usuarios y permisos.

## 8. Aprendizajes

`[COMPLETAR: qué haría distinto, qué le resultó más difícil de delegar y cuánto tiempo le llevó.]`
