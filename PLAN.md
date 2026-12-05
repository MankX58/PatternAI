# ConfeccIA (PatternAI v2) — Plan

> Fase 0: auditoría y plan. Todavía no hay código de producto. Este documento se aprueba antes de empezar la Fase 1.
> Fecha: 2026-12-05 · Repo: `github.com/MankX58/PatternAI` (público) · Carpeta local: `ConfeccIA/`

---

## 1. Auditoría del repo actual

### 1.1 Qué hay

| Área | Estado | Hallazgo |
|---|---|---|
| Stack | React 19 + Vite 8, JS (sin TS), 8 commits | `package.json` todavía se llama `freesewing-api-test`. README es el de la plantilla de Vite. |
| Navegación | `useState('gallery' \| 'studio' \| 'profile')` en `App.jsx` | Sin router: no hay URLs ni botón "atrás", y no se puede compartir un enlace. |
| Auth | Auth0 SPA (`main.jsx`) | Domain y clientId están en el código. **No son secretos** (en un SPA son públicos), pero no hay backend que valide tokens: el login solo sirve para mostrar la foto. |
| Favoritos | `localStorage['patternAI_favs_<sub>']` | No pasan por el servidor: se pierden al cambiar de dispositivo y cualquiera con acceso al navegador los edita. No hay aislamiento real. |
| Catálogo | `@freesewing/collection@4.9` (**73 entradas**, ~70 diseños reales) | En cada render se crea `new Design()` para cada patrón, 3 veces por vista. Las fotos se cargan en caliente desde `cdn.freesewing.eu`. |
| Ilustraciones | `src/svgs.json` (440 KB, 74 SVG) | Sacadas del HTML de freesewing.eu (`fs.html` → `extract.cjs`) y metidas con `dangerouslySetInnerHTML` (riesgo XSS si la fuente cambia). |
| "IA" | `utils/analyzeGarment.js` | Son reglas fijas. **Bug verificado:** en FreeSewing v4 `designConfig.measurements` llega vacío en los 73 diseños, así que **todas** las prendas caen en "Accesorio / Básico". El modo "superior/inferior" nunca se activa. |
| Costeo | `TechPanel.jsx` (27 KB) | Fórmulas fijas: minutos = dificultad×18, $250/min, CIF = 12 rubros proporcionales a los minutos, precio = 2× el punto de equilibrio. La "animación de análisis" es un `setInterval` decorativo. |
| Excel | `xlsx-js-style` + `xlsx@0.18.5` | Genera 3 hojas (Diseño/Avíos/Procesos, Orden operacional, Costos) desde cero. |
| Código muerto | `Catalog.jsx`, `PatternCard.jsx`, `data/patrones.json`, `scripts/fetchPatterns.js`, `public/assets/patterns/*.val`, `public/assets/img/*` | Iteración Seamly2D: los `.val` son **ficticios** (`<!-- Archivo Seamly2D Ficticio -->`) y las imágenes son avatares de GitHub. |
| Raíz | `fs.html` (248 KB), `out.txt` (244 KB, otro volcado HTML), `linedrawings.json` (568 KB), `scrape.cjs` (puppeteer, no está en deps), `extract.cjs`, `parse.cjs`, `getimg.js`, `test.js`, `test-svg.mjs` | Son experimentos de scraping. Ninguno es un test. |
| Dependencias | Plugins FreeSewing mezclados entre **v2.22** y **v4.9** | `.npmrc legacy-peer-deps=true` esconde el conflicto. `axios` solo lo usa el script muerto. |

### 1.2 Estado base (medido)

- `npm run build`: ✅ compila, pero produce **un solo chunk de 3,57 MB (1,01 MB gzip)**.
- `npm run lint`: ❌ **27 errores** (vars sin usar, `catch {}` vacíos, escapes).
- Tests: no hay.
- `npm audit --omit=dev`: **8 vulnerabilidades (7 altas)**: `xlsx` (sin arreglo en npm; SheetJS solo publica versiones corregidas en su CDN), `axios`/`follow-redirects`/`form-data`, y `lodash.set`/`unset` (vienen de plugins v2 de FreeSewing).
- **Secretos:** revisé el historial completo (`git log -p --all`) y los archivos buscando `api_key`, `secret`, `token`, `password` y `AIza…`. **No hay ninguna key.** Lo de Auth0 es configuración pública.
  - ⚠️ Fuera del repo, en `Documentos/Programación/`, hay un archivo `Google OAUTH SECRET.json`. No lo abrí y no está en git. Nunca debe copiarse dentro del proyecto. Si alguna vez estuvo en un repo, hay que rotarlo.

### 1.3 Tu formato de ficha (`/reference/`)

Copié tus 4 archivos a `reference/`: `plantillas fichas.xlsx` (plantilla), `Ficha_tecnica_vestido_de_bano`, `ficha_tecnica_bustier_corset` y `Ficha_tecnica_panty`. Los cuatro comparten **exactamente la misma estructura**:

- **1 hoja** (`Hoja1`), rango `A1:L18` (12 columnas), A4 vertical, ajustada a 1 página, Calibri 16/20 negrita, rellenos con colores del tema.
- **Encabezado (filas 1–5):** título; `FECHA` (A2:D2); `RESPONSABLE` (E2:J2); `FICHA No. n/N` (K2); `MARCA` (A3:F3); `LÍNEA` (G3:L3, p. ej. "Intimatewear - Femenino"); `COLECCIÓN` (A4:F4); `TIPO PRENDA` (G4:L4); `DESCRIPCIÓN` (A5:L5, texto largo, fila de 124–140 pt).
  - **Detalle clave para el importador y el exportador:** la etiqueta y el valor van **en la misma celda** (`"MARCA    Proyecto 5"`, `"LÍNEA : Beachwear - Femenino"`). Al escribir hay que conservar el prefijo y reemplazar solo el valor.
- **Planos técnicos (A6 título, A7:L7 con fila de 408 pt):** una imagen anclada en E–L de la fila 7. En las fichas llenas es un plano **delantero/espalda con callouts numerados (1–12), una leyenda (título + descripción) y "lupas" A/B/C** (vistas de detalle con texto). El modelo de datos de croquis copia esa estructura.
- **Curva de tallas (A8:H10):** S, M, L, XL, XXL, XXXL, **XXXL (repetida en H9)** y fila `CANTIDAD`.
- **Curva de color (I8:L10):** `COLOR` y `CANTIDAD` (J9:L9 combinadas).
- **Variantes de color (A11 título; A12:D15, E12:H15, I12:L15):** 3 bloques. Cada uno tiene una imagen de **paleta** (muestras con nombre, HEX y uso: "base enterizo", "hilos / cordón") y una tabla `COLOR | CÓDIGO | HILO` × `TELA BASE | TELA COMP` (filas 16–18).
- Ya llenas, contienen **nombres reales de personas** (responsables). El repo es **público**, así que no los subo a git (ver la pregunta 1).

**Qué no trae tu formato:** medidas por talla, avíos detallados, ruta de operaciones, costos. El prototipo sí tenía esas 3 hojas. Mi propuesta: la hoja de diseño es la **página 1, reproducida fielmente**, y las demás secciones van en hojas adicionales con el mismo estilo (ver la pregunta 2).

---

## 2. Decisiones de arquitectura

| Tema | Decisión | Por qué |
|---|---|---|
| Front | React 19 + Vite + **TypeScript (strict)**, migración progresiva (`allowJs`) | Es lo que pediste. Los `.jsx` viejos conviven hasta que se reescriben. |
| Router | **React Router** (data mode) con `lazy()` por ruta | URLs compartibles (`/ficha/:id`, `/s/:token`), carga diferida y botón atrás. |
| Estado servidor | **TanStack Query** | Caché, reintentos y estado offline ya resueltos. No hace falta Redux. |
| Backend | **Vercel Functions** en `/api` (runtime Node) | Mismo dominio que el front, sin CORS. Node porque ExcelJS, JSZip y Gemini necesitan APIs de Node. |
| Validación | **zod** compartido front/back (`/shared/schemas`) | Un solo esquema para formularios, API, salida de Gemini y fichas. |
| Base de datos | **Neon Postgres + Drizzle ORM** (+ `pg_trgm`, `unaccent`, `pgvector`) | Neon se conecta desde el Marketplace de Vercel, tiene ramas por preview y su driver funciona serverless. Drizzle está tipado y sus migraciones son SQL. **pgvector** cubre los embeddings sin otro servicio, y `pg_trgm` + `unaccent` la búsqueda tolerante a errores en español. |
| Archivos | **Vercel Blob** con *client uploads* (token firmado por el backend) | Las funciones de Vercel aceptan cuerpos de máximo ~4,5 MB; con el token, los Excel e imágenes suben directo a Blob. Validación de tipo y tamaño en el token y otra vez al procesar. Blobs **privados** por usuaria. |
| Auth | **Migrar de Auth0 a Better Auth** (Google + enlace mágico por correo), tablas en la misma BD vía `drizzleAdapter(db, { provider: "pg" })` | Hoy la auth es frágil: no hay backend que valide nada. Con Better Auth: sesión en cookie httpOnly del mismo dominio, sin vendor externo ni límites de MAU, `deleteUser` nativo (para el derecho al borrado) y el `user.id` sirve como llave de aislamiento en todas las tablas. Alternativa si prefieres quedarte en Auth0: validar el JWT con `jose` en cada función (pregunta 4). |
| Aislamiento | Cada tabla con datos de usuaria lleva `owner_id`; un helper `requireUser()` filtra **siempre** por él. Tests que intentan leer datos ajenos y deben recibir 404. | Las medidas de clientas son datos personales. Se puede añadir RLS de Postgres más adelante si hay equipos o talleres compartidos. |
| Rate limit | Tabla `rate_limit` en Postgres (ventana deslizante por usuaria y endpoint) | Sin un servicio más. Se pasa a Upstash Redis si la latencia molesta. |
| IA | `@google/genai` (v3.x) **solo en `/api`**. `GEMINI_API_KEY_1..N` con rotación ante 429/503. Modelos en `GEMINI_MODEL_FAST` y `GEMINI_MODEL_PRO`, validados al arrancar con `models.list()`. Salida estructurada con `responseMimeType: "application/json"` + `responseJsonSchema` (generado desde zod) y **re-validada con zod**. | No hay IDs de modelo en el código. Si una key está en cuota se pasa a la siguiente, y si fallan todas se usa la ruta sin IA. |
| Motor de patrones | FreeSewing v4 (**todo en v4**; se eliminan los plugins v2). **Import dinámico por diseño** (`@freesewing/aaron`…) dentro de un **Web Worker** | Pasa de un bundle de 3,5 MB a cargar un diseño cuando se abre. El SVG se dibuja fuera del hilo principal. |
| Excel: lectura | **ExcelJS** (`.xlsx`, `.csv`). `.xls` antiguo: SheetJS **fijado desde su CDN oficial** (la versión de npm es vulnerable), solo en el servidor. `.xlsm` → rechazado. | ExcelJS lee combinadas, estilos, imágenes y hojas ocultas. |
| Excel: escritura "en su formato" | **Parche quirúrgico OOXML con JSZip**: abrir el `.xlsx` original y modificar solo los `<c>` de `sheetN.xml` (más `sharedStrings`) de las celdas mapeadas; el resto del zip se copia byte a byte. | ExcelJS **recrea** el archivo y en un ciclo lectura→escritura pierde formas, gráficos, temas y validaciones (el último release es de dic-2024). Editar solo las celdas cumple "edita el archivo, no lo recrea" y conserva estilos, imágenes, fórmulas y combinadas. Las fórmulas que dependan de esas celdas se recalculan al abrir (`fullCalcOnLoad`). |
| PDF de ficha | **@react-pdf/renderer** con carga diferida en el cliente, A4 y carta | Determinista y funciona offline, sin Chromium en el servidor. |
| PDF de patrón a escala | Exportar el SVG de FreeSewing a escala 1:1 + teselado A4/carta con marcas de unión (enfoque del "lab" de FreeSewing: `pdfkit` + `svg-to-pdfkit` en un Worker). Formato grande (plotter): PDF de 1 página. | Se verifica en la Fase 3 con la doc vigente antes de fijarlo. |
| Offline / PWA | `vite-plugin-pwa` + **IndexedDB (Dexie)** para fichas y clientas. Cola de cambios; **último cambio gana por sección**, con aviso si chocan versiones. | Cubre "editar en el celular sin señal" sin montar un CRDT. Ponytail: CRDT solo si hay edición simultánea real. |
| Errores | `window.onerror` + `/api/log` → tabla `error_log` (muestreada) | Reporte básico sin Sentry. Se pasa a Sentry si el volumen lo pide. |
| Tests | **Vitest** (unit/integración, incluidas las fixtures de Excel) + **Playwright** (móvil 390×844 y escritorio 1440×900) + `@axe-core/playwright` | Lo que pediste. Lighthouse CI en GitHub Actions. |
| i18n | `i18next` con `es-CO` por defecto y estructura para `en` | Textos fuera de los componentes desde la Fase 1. |

**Eliminado o no hecho:** Redux, GraphQL, microservicios, CRDT, Sentry, Upstash, un motor de patrones propio. Cada uno entra solo cuando aparezca un problema real que lo pida.

---

## 3. Modelo de datos

### 3.1 Tablas (Drizzle / Postgres)

```
user, session, account, verification   ← Better Auth
brand            (id, owner_id, nombre, logo_blob, colores jsonb, moneda, unidades)
preset           (id, kind: pattern|sheet_template|material|operation|size_chart,
                  slug, nombre_es, data jsonb, taxonomy jsonb, tags text[],
                  license, author, source_url, attribution, version,
                  embedding vector, search tsvector)            ← catálogo, público
collection       (id, owner_id, nombre, temporada)
favorite         (owner_id, preset_id)                          ← reemplaza localStorage
client           (id, owner_id, nombre, contacto, notas)        ← datos personales
measurement_set  (id, owner_id, client_id, fecha, sistema, valores jsonb, notas)
client_photo     (id, owner_id, client_id, blob_key)
project          (id, owner_id, nombre, estado: idea|muestra|correccion|aprobada|produccion,
                  modo: a_medida|produccion, collection_id, client_id, preset_id)
sheet            (id, owner_id, project_id, template_id, schema_version,
                  doc jsonb, status, updated_at, rev int)       ← la ficha
sheet_version    (id, sheet_id, rev, doc jsonb, autor, nota, created_at)  ← historial y diff
sheet_template   (id, owner_id | null, nombre, origen: builtin|import,
                  sections jsonb, xlsx_blob, mapping jsonb)     ← "tu formato" y los importados
import_job       (id, owner_id, blob_key, estado, zonas jsonb, confianza, errores)
share_link       (token, sheet_id, owner_id, expires_at, revoked)
ai_cache         (hash, modelo, salida jsonb, created_at)
rate_limit       (owner_id, bucket, window_start, count)
error_log        (…)
```

Todas las tablas con `owner_id` tienen `ON DELETE CASCADE` desde `user`. "Borrar mis datos" = `deleteUser` + borrado de los blobs con el prefijo `u/<id>/`. "Exportar mis datos" = un ZIP con el JSON de cada tabla y los blobs.

### 3.2 Esquema de ficha (JSON versionado, no atado a un formato)

```ts
Sheet = {
  schemaVersion: 1,
  meta: { referencia, nombre, marca, cliente?, coleccion, linea, tipoPrenda,
          version, fecha, responsable, estado, descripcion, fichaN?, fichaTotal? },
  units: { length: "cm"|"in"|"mm", currency: "COP"|… },
  sizes: { system: "CO"|"US"|"EU"|"custom", list: ["S","M",…], base: "M" },
  sections: Section[]      // orden = orden en la UI y en la exportación
}
Section = { id, type, title, enabled, data, provenance? }
type ∈ header | sketch | size_curve | color_curve | color_variants | measurements
     | materials | trims | consumption | operations | costing | labeling
     | packaging | notes | changelog | custom_table
```

- **sketch**: `views[]` (frente, espalda, detalle: imagen o SVG), `callouts[]` `{n, viewId, x, y, titulo, descripcion}` y `lupas[]` `{letra, imagen, texto}`. Es lo mismo que hacen tus planos.
- **color_variants**: `variants[]` `{nombre, paleta: [{nombre, hex, uso}], filas: [{rol: tela_base|tela_comp|…, color, codigo, hilo}]}`.
- **measurements**: `points[]` `{codigo, nombre, comoMedir, tolerancia}` × `values{talla: número}` + `grading` (regla por punto).
- **operations**: `{secuencia, operacion, maquina, guia, ppp, aguja, hiloSup, hiloInf, tiempoStd}`.
- **costing**: materiales y procesos calculados de forma determinista desde `materials`, `trims` y `operations`, más `cif[]`, `margen` y el precio sugerido.
- **provenance** por campo: `user | pattern | rule | ai_suggested | ai_accepted | import`. Lo que viene de la IA se muestra como **"sugerido"** hasta que la usuaria lo acepta.
- Migraciones `v1→v2` como funciones puras con test.

**Plantilla por defecto "Formato Taller (página 1)"** = `sheet_template` builtin con tu `plantillas fichas.xlsx` y su `mapping` (celda → campo, incluidas las celdas "etiqueta + valor").

---

## 4. Flujos clave

1. **Brief → preset:** texto, foto o link + chips → `/api/brief` (rápido) → `Brief` validado con zod → ranking: **filtros deterministas primero** (público, tela elástica sí/no, categoría), **después embeddings** → top 3 con su razón y advertencias.
   - Sin IA: la misma UI de chips alimenta la búsqueda por filtros.
   - **Máximo 3 preguntas**, y solo si falta prenda, público o elasticidad.
2. **Preset → medidas → ficha:** se elige clienta o curva → mapeo de medidas a FreeSewing (avisa cuáles faltan) → vista SVG en vivo (Worker) → "Crear ficha" con la plantilla → autocompletado (puntos de medida del patrón, consumo estimado por área de las piezas + ancho de tela + % de desperdicio, operaciones desde la plantilla de la prenda) → validaciones.
3. **Importar Excel ajeno:** subida a Blob → `/api/import`:
   1. Parse con ExcelJS: grid normalizado con combinadas, ocultas, imágenes y estilos.
   2. **Heurísticas** (diccionario es/en de etiquetas, patrones "ETIQUETA: valor", detección de tablas con tallas en filas o columnas, unidades).
   3. Gemini PRO **solo para zonas dudosas**. El contenido de la celda va como **dato** delimitado, nunca como instrucción.
   4. Zonas con confianza.
   5. Pantalla de revisión: grid del Excel con overlays por zona, y debajo de 0,75 se pregunta en vez de adivinar.
   6. Se guarda como `sheet_template`.
4. **Exportar en su formato:** `mapping` + `sheet.doc` → parche OOXML sobre el xlsx original → descarga. Test de ida y vuelta: exportar, reimportar y comparar.

**Medidas, consumos y costos son siempre cálculo determinista.** La IA solo sugiere el texto y la estructura (operaciones, descripción, glosario, traducción, revisión).

---

## 5. Seguridad (checklist que se verifica en CI)

- [ ] Ninguna variable `VITE_*` contiene secretos. `GEMINI_*`, `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BLOB_READ_WRITE_TOKEN` y `GOOGLE_CLIENT_SECRET` solo existen en `/api`.
- [ ] `.env.local` en `.gitignore` (ya cubierto por `*.local`). `.env.example` sin valores.
- [ ] El job `secrets-scan` de CI corre `gitleaks` sobre el repo y `grep -rE "AIza|GEMINI|sk-" dist/` sobre el build (debe dar 0).
- [ ] zod en cada endpoint. Límites: xlsx/csv ≤ 10 MB, imagen ≤ 8 MB, PDF ≤ 15 MB. MIME + *magic bytes*. `.xlsm`/`.xltm` rechazados. Imágenes re-codificadas (sin EXIF/GPS).
- [ ] Prompt injection: el contenido del usuario va dentro de bloques delimitados y declarados como datos, y el system prompt lo dice. La salida pasa por un esquema estricto. La IA **no tiene herramientas** ni hace acciones: solo devuelve JSON.
- [ ] SVG de terceros sanitizados (DOMPurify) o generados localmente por FreeSewing.
- [ ] CSP estricta en `vercel.json`, cookies `httpOnly; Secure; SameSite=Lax`, CSRF cubierto por Better Auth.
- [ ] Datos de clientas: aislamiento por `owner_id`, export y borrado total, y **no se envían medidas a Gemini** salvo en la función que las necesita, previo aviso. ⚠️ En el **tier gratuito** de Gemini, Google puede usar las entradas para mejorar sus productos. Para datos de clientas conviene el tier de pago (pregunta 7).
- [ ] Rate limit por usuaria: IA 30 req/10 min, importación 10/h (configurable).

---

## 6. Catálogo

- **FreeSewing v4.10 (MIT):** ~70 diseños con `tags`, `techniques` y `difficulty` ya en `designConfig.data`. Los metadatos, ilustraciones y fotos se toman **de los paquetes oficiales y del monorepo de FreeSewing, no del HTML de su web**. La licencia de las **fotos e ilustraciones** del CDN se confirma en la Fase 2: si no es abierta, se generan las vistas desde el propio diseño.
- **Cobertura esperada** según los tags reales:
  - **Fuerte:** tops/camisas, pantalones, abrigos, ropa interior, vestido de baño, faldas, accesorios.
  - **Débil o vacía:** **vestidos** (ningún diseño dedicado), **infantil** (solo `bob`), **uniformes**, **deportiva** (lumina/lumira/shin), **maternidad**, **hogar**, **tallas extendidas** (el motor es paramétrico, así que cubre por medidas, pero no hay presets curados).
  - Esos huecos se cubren con **plantillas de ficha por tipo de prenda** (puntos de medida, operaciones, avíos y consumo base) y con composición cuerpo + falda/manga/cuello. El reporte de cobertura lo dirá con números.
- **Otras fuentes abiertas** a investigar en la Fase 2, con la licencia verificada una por una: patrones Seamly2D/Valentina publicados con licencia CC/GPL, y libros de patronaje en dominio público (Wikimedia Commons / Internet Archive, anteriores a 1930). **Excluidos:** los patrones "gratis" de marcas comerciales (Mood, etc.), que tienen copyright.
- **Pipeline** `/scripts/catalog`: `fetch → normalize → enrich (tags ES + sinónimos CO/LatAm) → embed → upsert` (idempotente por `slug` y `hash`) → `coverage-report.md`.

---

## 7. Fases (un commit por fase; cada una cierra con build + lint + tests + Playwright móvil/escritorio)

| # | Fase | Entregable verificable |
|---|---|---|
| 0 | **Auditoría + plan** | Este PLAN.md, CLAUDE.md y `reference/` (fuera de git). |
| 1 | **Cimientos** | Limpieza de la raíz, TS estricto, router, i18n, Neon + Drizzle + migraciones, Better Auth, `/api` con zod y rate limit, favoritos en la BD (y migración desde localStorage), tokens de diseño y componentes base ("El taller"), CI (lint, typecheck, vitest, playwright, secrets-scan), `.env.example`. Lint en verde y bundle inicial < 250 KB gzip. |
| 2 | **Catálogo** | Pipeline de ingestión, presets con licencia y atribución, búsqueda por trigram y facetas (sin IA), embeddings, vista SVG paramétrica en Worker, colecciones, reporte de cobertura con conteo. |
| 3 | **Motor de fichas** | Esquema v1 + editor (tablas con teclado, deshacer/rehacer, autoguardado, duplicar), plantilla "tu formato" fiel, autocompletado desde el patrón, costeo determinista, PDF A4/carta, export xlsx con parche OOXML, respaldo JSON. **Test:** exportar tu plantilla y compararla celda a celda con el original. |
| 4 | **Importador universal** | Heurísticas + Gemini por zonas, revisión visual, plantillas reutilizables, conversión de unidades. Tests con tu archivo y **5 xlsx sintéticos** (horizontal, vertical, tallas en filas, inglés, pulgadas + fórmulas + combinadas). |
| 5 | **Gemini** | Brief inteligente, foto → borrador, operaciones sugeridas, revisión, traducción ES/EN, chat contextual con streaming, caché, rotación de keys y degradación sin IA. |
| 6 | **Clientas y taller** | Clientas + medidas + guía visual, a medida / producción, proyectos con tablero de estados, versiones con diff, enlace de solo lectura con expiración, búsqueda global, export y borrado de datos. |
| 7 | **Pulido** | PWA offline + sync, patrón a escala con teselado, accesibilidad AA, Lighthouse móvil ≥ 90, README y guía "añadir preset o fuente", skill `ficha-tecnica-modista`. |

El flujo completo de aceptación (brief → preset → medidas → ficha → PDF + Excel en tu formato, y lo mismo con un Excel ajeno) queda como test E2E de Playwright desde la Fase 5.

---

## 8. Riesgos

| Riesgo | Mitigación |
|---|---|
| Que el export a Excel no sea fiel a tu formato | Parche OOXML (no se recrea el archivo) + test de diff celda a celda y de estilos contra el original. |
| Errores del importador con formatos raros | Confianza por zona; debajo del umbral se pregunta; corpus de fixtures que crece con cada caso real. |
| Cuota o precio de Gemini | Varias keys, caché por hash, modelo rápido por defecto, PRO solo para imágenes/Excel, toda la app usable sin IA. |
| Privacidad (medidas de clientas en un LLM) | No se envían salvo cuando hace falta y con aviso; tier de pago recomendado; borrado total. |
| Tamaño del bundle de FreeSewing | Import dinámico por diseño + Worker. El presupuesto de bundle se revisa en CI. |
| Licencias del catálogo | Licencia, autor, URL y atribución obligatorias en el esquema `preset`; el pipeline falla si faltan. |
| Pocos vestidos/infantil/uniformes en FreeSewing | Plantillas de ficha + composición + reporte honesto de huecos. |
| Límites de Vercel (4,5 MB de cuerpo, timeouts) | Subidas directas a Blob, streaming y `maxDuration` en las funciones de IA. |
| Offline + sync | Último cambio gana por sección con aviso de conflicto; ámbito limitado a fichas y clientas. |

---

## 9. Dirección visual "El taller" (2 propuestas)

### A — "Tapete de corte" ⭐ recomendada
- **Concepto:** la app es el tapete verde de corte. La cuadrícula sutil (1 cm = 8 px de grid) es el fondo de las áreas de trabajo; las fichas y tarjetas son **papel kraft** encima con borde de tijera dentada y costura punteada; las anotaciones son **tiza azul**; el acento es el **alfiler rojo**.
- **Paleta (luz de taller):** tinta `#1E1B18` · crudo `#F4EFE6` (fondo) · kraft `#E6D5B8` (tarjetas) · verde tapete `#2F5D50` · azul tiza `#3C6A8C` · rojo alfiler `#B8312A` (acento). Contrastes medidos: alfiler/crudo 5,22 ✓, tiza/crudo 5,05 ✓, tapete/crudo 6,54 ✓, tinta/kraft 11,9 ✓. Alfiler sobre kraft da 4,15: solo vale para texto grande o íconos, nunca para texto normal.
- **Taller de noche:** fondo `#121B18`, superficie `#1B2925`, texto `#ECE5D8`, tiza `#A7C3D8`, alfiler `#E3584F`.
- **Tipos (OFL, auto-hospedados):** *Fraunces* (display, títulos con "costura" óptica) · *Atkinson Hyperlegible Next* (UI, hecha para baja visión, ideal en celular) · *IBM Plex Mono* con cifras tabulares (medidas).
- **Firmas visuales:** stepper del brief como **cinta métrica** que avanza; barra de progreso con **aguja que cose** (sin movimiento si `prefers-reduced-motion`); estados de proyecto como **etiquetas colgantes**; botones de acción principal con forma de **etiqueta de ropa con ojal**.
- **Por qué:** el tapete verde es un fondo de contraste para tablas largas, y el kraft queda reservado a las "piezas" (tarjetas). La ornamentación vive en los bordes, nunca dentro de las celdas de medidas.

```
┌─ ConfeccIA ───────────────────────── 🔍 Buscar ·  ◐  ● ─┐
│ ░░░░░░░░░ tapete verde con cuadrícula ░░░░░░░░░░░░░░░░░ │
│  ¿Qué necesitas?                                        │
│  ├─┬─┬─┬─┬─┬─┬─┬─┬─┤  1 Prenda ▸ 2 Tela ▸ 3 Tallas      │  ← cinta métrica
│  ┌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌┐                │
│  ┆ "vestido de baño enterizo, licra…" 📷 ┆                │  ← papel kraft, costura
│  └╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌┘                │
│  [Licra] [Mujer] [S–XXL] [Playa] [+ detalle]  ← chips    │
│  ╭─◯ Recomendados ──────────────────────────╮           │
│  │ ▚▚ Onyx   ▚▚ Bee    ▚▚ Shelly            │ ← dentado  │
│  │ "elástica ✓"  "copa ✓"  "manga raglán"   │           │
│  ╰───────────────────────────────────────────╯          │
│  Proyectos   ⌐idea⌐  ⌐muestra⌐  ⌐aprobada⌐  ← etiquetas │
└──────────────────────────────────────────────────────────┘
```

### B — "Mesa de patronaje en kraft"
- **Concepto:** todo es papel de patronaje. El fondo kraft lleva marcas de piquete y líneas de hilo, los títulos van como rotulado a mano de patronista, y las secciones se separan con líneas de corte (✂ - - -).
- **Paleta:** kraft `#D8C3A0` (fondo) · papel manila `#F1E6CF` · grafito `#2B2A28` · azul tiza `#41698A` · rojo alfiler `#A9322B` · verde tapete `#3A5F4F` (secundario). Noche: "papel bajo lámpara", fondo `#1F1A14`, texto `#EEE3CF`.
- **Tipos:** *Gloock* (display editorial de alto contraste) · *Instrument Sans* (UI) · *Martian Mono* (medidas).
- **Riesgo (medido):** sobre el kraft, tiza da 3,39 y alfiler 3,85, ambos **por debajo de AA**. Un fondo kraft saturado complica el contraste en tablas largas, porque obliga a meter "hojas" blancas encima, y en modo compacto se ve recargado.

**Recomendación: A**, tomando de B el kraft solo para las tarjetas o "piezas". Las dos se implementan como tokens (CSS variables), y cada modista sobrescribe `--brand-*` con los colores de su marca.

---

## 10. Preguntas (máx. 8)

1. **Archivos de referencia:** tienen nombres reales (responsables) y el repo es **público**. ¿Los dejo fuera de git (`reference/` en `.gitignore`) y subo solo una **copia anonimizada** de la plantilla para los tests? *(Por defecto: sí.)*
2. **Alcance de "tu formato":** ¿es solo la hoja de diseño de 1 página, o también las 3 hojas del prototipo (Diseño/Avíos/Procesos, Orden operacional, Costos con los 12 rubros CIF)? *(Por defecto: página 1 fiel + las otras como hojas adicionales con el mismo estilo.)*
3. **Tallas:** la plantilla repite `XXXL` en H9. ¿La octava talla es `4XL`, o la quito?
4. **Auth:** ¿apruebas migrar de Auth0 a **Better Auth** (Google + enlace mágico)? ¿Hay usuarias reales en Auth0 que conservar?
5. **Correo:** para el enlace mágico hace falta un proveedor de envío (propongo **Resend**, que tiene tier gratis). ¿Lo uso, o arranco solo con Google?
6. **Nombre y repo:** ¿renombro a **ConfeccIA** (package, título y proyecto en Vercel) y sigo en este mismo repo (`MankX58/PatternAI`, con su historial) o prefieres un repo nuevo?
7. **Cuentas:** ¿ya tienes proyecto en Vercel? Neon y Blob se conectan desde el Marketplace de Vercel **con tu cuenta**: los creas tú y yo dejo las variables documentadas. Para Gemini, ¿tus keys son del tier gratuito o de pago? (afecta la privacidad de las medidas, sección 5)
8. **Costeo por defecto:** ¿moneda COP, centímetros y la estructura de costeo del prototipo (minuto a $250, CIF por rubros, margen ×2) como valores **editables** iniciales, o tienes tus propias tarifas?
