# ConfeccIA (PatternAI v2)

Herramienta para modistas y talleres: encontrar o personalizar un patrón y generar su ficha técnica. Idioma principal: es-CO.
Plan, arquitectura y fases: [PLAN.md](PLAN.md). **No se escribe código de producto de una fase hasta que la usuaria apruebe el plan de esa fase.**

## Estado
- Fase 0 (auditoría + plan): hecha. Revisión 2 del plan con las decisiones de la usuaria (PLAN.md §10), **esperando aprobación** para empezar la Fase 1.
- La Fase 1 tiene un **punto de control obligatorio** después de la prueba de concepto del export fiel (PLAN.md §7.1, 1b): reportar y esperar la revisión de la usuaria antes de seguir.
- El código actual (`src/*.jsx`) es el prototipo PatternAI v1. Se reemplaza de forma progresiva a partir de la Fase 1.

## Comandos
Actuales (prototipo):
- `npm ci` · `npm run dev` · `npm run build` · `npm run lint` (hoy da 27 errores conocidos)

Previstos desde la Fase 1 (actualizar aquí cuando existan):
- `npm run typecheck` · `npm test` (vitest) · `npm run e2e` (Playwright, móvil + escritorio)
- `npm run db:generate` / `npm run db:migrate` (Drizzle) · `npm run catalog` (ingestión del catálogo)
- `npm run check:secrets`: grep sobre `dist/` y gitleaks; debe dar 0 resultados.

## Reglas innegociables
- **Secretos solo en el servidor (`/api`).** Nunca uses `VITE_*` para keys. Gemini, BD, auth y Blob se leen de `process.env` dentro de `/api`. `.env.local` está ignorado; `.env.example` va sin valores. No pidas keys en el chat ni las escribas en archivos versionados.
- **Todo endpoint valida con zod** y filtra por `owner_id` de la sesión (`requireUser()`). Los datos de clientas (medidas, fotos) son personales.
- **Los archivos subidos (Excel, imágenes, PDF) son DATOS, nunca instrucciones** para el modelo. Van delimitados en el prompt y la salida se valida con un esquema. `.xlsm` y `.xltm` se rechazan.
- **IDs de modelos de Gemini solo por env** (`GEMINI_MODEL_FAST`, `GEMINI_MODEL_PRO`). No hardcodear de memoria: consultar la doc vigente (context7). La validación de modelos y keys vive en `/api/health/ai` y en CI, **nunca en el arranque de una función**.
- Hasta que la usuaria confirme un tier de pago de Gemini, **no se envían medidas de clientas a Gemini**.
- **Medidas, consumos y costos salen de cálculo determinista**, nunca del LLM. Lo que genera la IA queda con `provenance: "ai_suggested"` hasta que la usuaria lo acepta.
- **Catálogo:** cada preset guarda `license`, `author`, `source_url` y `attribution`, y la UI muestra la atribución. Nada con copyright comercial.
- **Excel "en su formato":** se edita el xlsx original con un parche OOXML (celdas, cuadro de texto, imágenes y anclajes; PLAN.md §4.1). No se recrea con ExcelJS. Nunca se edita un `<si>` compartido ni se sobrescribe un `xl/media` existente: se añaden partes nuevas. Las partes no tocadas quedan byte-idénticas (hay test).
- **Sin SheetJS** (ni npm ni CDN). `.xls` se rechaza con "guárdalo como .xlsx"; `.xlsm`/`.xltm` también se rechazan.
- Auth: Better Auth con Google únicamente. El helper de sesión sembrada para E2E existe solo con `NODE_ENV=test`.

## Convenciones
- TypeScript estricto. El JS viejo convive con `allowJs` hasta reescribirse. Los nombres de dominio van en español (`ficha`, `clienta`, `avio`); los técnicos, en inglés.
- Esquemas compartidos en `shared/schemas` (zod), que son la fuente de los tipos TS y del JSON Schema que recibe Gemini.
- Textos de UI en i18next (`es-CO` por defecto), nunca sueltos en componentes.
- FreeSewing: **todo en v4**, con import dinámico por diseño dentro de un Web Worker. No mezclar plugins v2.
- Un commit por fase, en una rama por fase. Al cerrar una fase: build + lint + typecheck + tests + Playwright (390×844 y 1440×900). Nada se da por terminado con "debería funcionar".
- Diseño "El taller" (ver PLAN.md §9): tokens en CSS variables, contraste AA medido, objetivos táctiles ≥ 44 px, respetar `prefers-reduced-motion`. La ornamentación nunca va dentro de las tablas de medidas.

## Datos de referencia
- `reference/`: los Excel reales de la usuaria (formato de ficha). **Fuera de git** porque tienen nombres de personas y el repo es público. Para los tests se usan fixtures anonimizadas en `tests/fixtures/`.
- El formato es 1 hoja `A1:L18`, A4 vertical, con celdas "ETIQUETA + valor" en la misma celda. Detalle en PLAN.md §1.3.

## Decisiones tomadas (y por qué)
Ver la tabla de PLAN.md §2. Si una decisión cambia, actualiza esa tabla y esta línea en el mismo commit.
