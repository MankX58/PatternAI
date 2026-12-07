# ConfeccIA (PatternAI v2) — Plan

> Fase 0: auditoría y plan. Todavía no hay código de producto. Este documento se aprueba antes de empezar la Fase 1.
> Fecha: 2026-12-05 · Repo: `github.com/MankX58/PatternAI` (público) · Carpeta local: `ConfeccIA/`
> **Revisión 2:** incorpora las respuestas a las preguntas (§10) y los cambios a–g que pediste: export de imágenes (§4.1), prueba de concepto en la Fase 1, flujo de punta a punta en la Fase 1, salud de los modelos fuera del cold start, `.xls` rechazado, dirección visual A y revisión con una modista real en la Fase 3.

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
- **Planos técnicos (A6 título, A7:L7 con fila de 408 pt).** Lo que hay es un dibujo DrawingML (`xl/drawings/drawing1.xml`), no celdas:
  - **Cuadro de texto** (`xdr:sp txBox`) en A7:D7 con las **especificaciones por zona**. Son párrafos "**Etiqueta:** texto", con la etiqueta en negrita, 8,5 pt y relleno azul claro. Por ejemplo: "**Pretina:** elástica ancha con multicanales…" o "**Cadenas principales (fijas):** …". openpyxl no lo ve; lo encontré leyendo el XML.
  - **Imagen** (`xdr:pic`, `twoCellAnchor editAs="oneCell"`) en E7:L7. En las fichas llenas es un plano **delantero/espalda con callouts numerados (1–12), una leyenda (título + descripción) y "lupas" A/B/C** (vistas de detalle con texto). El modelo de datos de croquis copia esa estructura.
- **Comentarios de ayuda** (`comments1.xml` + `vmlDrawing1.vml`) en 21 celdas. Explican qué va en cada campo ("(Día, Mes, Año)", "Mencionar código según proveedor textil"…). Se **conservan** al exportar y se reutilizan como ayudas en la UI y como pistas para el importador.
- **Curva de tallas (A8:H10):** S, M, L, XL, XXL, XXXL, **XXXL (repetida en H9)** y fila `CANTIDAD`.
- **Curva de color (I8:L10):** `COLOR` y `CANTIDAD` (J9:L9 combinadas).
- **Variantes de color (A11 título; A12:D15, E12:H15, I12:L15):** 3 espacios para imagen de **paleta** (muestras con nombre, HEX y uso: "base enterizo", "hilos / cordón"). En las fichas llenas solo el primero trae imagen (anclada en A12:D15); los otros dos están vacíos, así que el exportador tiene que **poder crear anclajes nuevos**, no solo reemplazar los que hay. Debajo, una tabla `COLOR | CÓDIGO | HILO` × `TELA BASE | TELA COMP` (filas 16–18).
- Celdas: textos en `sharedStrings` (el mismo "TELA BASE" lo usan 6 celdas). Cada celda lleva su estilo `s=`. No hay fórmulas.
- Ya llenas, contienen **nombres reales de personas** (responsables). El repo es **público**, así que no los subo a git (ver la pregunta 1).

**Qué no trae tu formato:** medidas por talla, avíos detallados, ruta de operaciones, costos. **Decidido:** la página 1 se reproduce fielmente, y las 3 hojas del prototipo (Diseño/Avíos/Procesos, Orden operacional, Costos) van como **hojas adicionales que se activan o desactivan** en cada ficha.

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
| Auth | **Better Auth, solo con Google** al inicio. Tablas en la misma BD vía `drizzleAdapter(db, { provider: "pg" })`. El enlace mágico por correo queda para después. | Hoy la auth es frágil: no hay backend que valide nada. Con Better Auth: sesión en cookie httpOnly del mismo dominio, sin vendor externo ni límites de MAU, `deleteUser` nativo (para el derecho al borrado) y el `user.id` sirve como llave de aislamiento en todas las tablas. Al primer login, los favoritos guardados en el `localStorage` del prototipo se importan a la BD una sola vez. |
| Aislamiento | Cada tabla con datos de usuaria lleva `owner_id`; un helper `requireUser()` filtra **siempre** por él. Tests que intentan leer datos ajenos y deben recibir 404. | Las medidas de clientas son datos personales. Se puede añadir RLS de Postgres más adelante si hay equipos o talleres compartidos. |
| Rate limit | Tabla `rate_limit` en Postgres (ventana deslizante por usuaria y endpoint) | Sin un servicio más. Se pasa a Upstash Redis si la latencia molesta. |
| IA | `@google/genai` (v3.x) **solo en `/api`**. `GEMINI_API_KEY_1..N` con *fallback* ante 401/403/503. **Las cuotas son por proyecto de Google Cloud, no por key** (doc vigente de rate limits y billing): varias keys del mismo proyecto comparten RPM/TPM/RPD, así que rotarlas **no aumenta la cuota**. Ante 429: se respeta `retryDelay`, se reintenta con backoff y, si persiste, se usa la ruta sin IA. La cuota se reparte con un presupuesto diario por usuaria (tabla `rate_limit`). Modelos en `GEMINI_MODEL_FAST` y `GEMINI_MODEL_PRO`. **No se validan en el cold start.** Se validan en: (1) `GET /api/health/ai`, protegido con `HEALTH_TOKEN`, que hace `models.get` de cada modelo configurado y prueba cada key con una llamada mínima; (2) un job de CI programado (semanal y en cada deploy a producción) que llama a ese endpoint y falla si un modelo ya no existe. Salida estructurada con `responseMimeType: "application/json"` + `responseJsonSchema` (generado desde zod) y **re-validada con zod**. | No hay IDs de modelo en el código y el arranque de las funciones no tiene latencia extra. Si una key falla por credencial o caída se pasa a la siguiente; si fallan todas o hay 429 persistente, se usa la ruta sin IA. |
| Motor de patrones | FreeSewing v4 (**todo en v4**; se eliminan los plugins v2). **Import dinámico por diseño** (`@freesewing/aaron`…) dentro de un **Web Worker** | Pasa de un bundle de 3,5 MB a cargar un diseño cuando se abre. El SVG se dibuja fuera del hilo principal. |
| Excel: lectura | **ExcelJS** para `.xlsx` y `.csv`; el XML de dibujos (cuadros de texto, anclajes) se lee con **JSZip**. **`.xls` (Excel 97-2003) se rechaza en la v1** con un mensaje amable: *"Este archivo es de una versión antigua de Excel. Ábrelo y usa Archivo → Guardar como → Libro de Excel (.xlsx)"*. Se detecta por *magic bytes* (OLE2 `D0 CF 11 E0`), no por la extensión. `.xlsm`/`.xltm` (o un zip con `vbaProject.bin`) también se rechazan. **No hay SheetJS en ninguna forma**: se eliminan `xlsx` y `xlsx-js-style`. | ExcelJS lee combinadas, estilos, imágenes y hojas ocultas. Sin SheetJS desaparecen la vulnerabilidad y la dependencia del CDN. |
| Excel: escritura "en su formato" | **Parche quirúrgico OOXML con JSZip.** Se abre el `.xlsx` original y se modifican solo las partes necesarias: celdas, cuadros de texto, imágenes y anclajes del dibujo (detalle en §4.1). Todo lo demás se copia byte a byte. Las hojas adicionales (avíos, operaciones, costos) se **generan** como partes nuevas del mismo paquete. El exportador es un módulo TS puro que corre **en el navegador** (funciona offline y sin el límite de 4,5 MB) y en Node para los tests. | ExcelJS **recrea** el archivo y en un ciclo lectura→escritura pierde formas, cuadros de texto, comentarios con formato y temas (el último release es de dic-2024). El parche cumple "edita el archivo, no lo recrea". |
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

- **sketch**: `views[]` (frente, espalda, detalle: imagen o SVG), `callouts[]` `{n, viewId, x, y, titulo, descripcion}`, `lupas[]` `{letra, imagen, texto}` y `specs[]` `{etiqueta, texto}` (lo que va en tu cuadro de texto). Es lo mismo que hacen tus planos. Se puede subir un plano ya hecho (PNG/JPG) o componerlo en la app.
- **color_variants**: `variants[]` `{nombre, paleta: [{nombre, hex, uso}], filas: [{rol: tela_base|tela_comp|…, color, codigo, hilo}]}`.
- **measurements**: `points[]` `{codigo, nombre, comoMedir, tolerancia}` × `values{talla: número}` + `grading` (regla por punto).
- **operations**: `{secuencia, operacion, maquina, guia, ppp, aguja, hiloSup, hiloInf, tiempoStd}`.
- **costing**: materiales y procesos calculados de forma determinista desde `materials`, `trims` y `operations`, más `cif[]`, `margen` y el precio sugerido.
- **provenance** por campo: `user | pattern | rule | ai_suggested | ai_accepted | import`. Lo que viene de la IA se muestra como **"sugerido"** hasta que la usuaria lo acepta.
- Migraciones `v1→v2` como funciones puras con test.

**Plantilla por defecto "Formato Taller (página 1)"** = `sheet_template` builtin con tu `plantillas fichas.xlsx` y su `mapping`. El `mapping` tiene 4 tipos de destino:

```ts
Mapping = {
  cells:     [{ ref: "A3", field: "meta.marca", mode: "prefix", prefix: "MARCA    " }  // etiqueta + valor
              | { ref: "B10", field: "sizes.qty.S", mode: "value", type: "number" }],
  textboxes: [{ drawing: "drawing1.xml", shapeName: "TextBox 1", field: "sketch.specs" }],
  images:    [{ slot: "sketch",    range: "E7:L7",   fit: "contain" },
              { slot: "palette.0", range: "A12:D15", fit: "contain" },
              { slot: "palette.1", range: "E12:H15", fit: "contain" },
              { slot: "palette.2", range: "I12:L15", fit: "contain" }],
  extraSheets: ["avios_procesos", "orden_operacional", "costos"]   // cada una se puede apagar
}
```

**Costeo:** COP y cm por defecto. Las tarifas (valor del minuto, rubros CIF, margen, desperdicio) se piden en un **asistente de primer uso** y luego se editan en la configuración de la marca. Las fórmulas del prototipo **no** se usan como valores reales: solo sirven de ejemplo dentro del asistente, marcadas como tal.

---

## 4. Flujos clave

1. **Brief → preset:** texto, foto o link + chips → `/api/brief` (rápido) → `Brief` validado con zod → ranking: **filtros deterministas primero** (público, tela elástica sí/no, categoría), **después embeddings** → top 3 con su razón y advertencias.
   - Sin IA: la misma UI de chips alimenta la búsqueda por filtros.
   - **Máximo 3 preguntas**, y solo si falta prenda, público o elasticidad.
2. **Preset → medidas → ficha:** se elige clienta o curva → mapeo de medidas a FreeSewing (avisa cuáles faltan) → vista SVG en vivo (Worker) → "Crear ficha" con la plantilla → autocompletado (puntos de medida del patrón, consumo estimado por área de las piezas + ancho de tela + % de desperdicio, operaciones desde la plantilla de la prenda) → validaciones.
3. **Importar Excel ajeno:** subida a Blob → `/api/import`:
   1. Parse con ExcelJS: grid normalizado con combinadas, ocultas, imágenes y estilos.
   2. **Heurísticas** (diccionario es/en de etiquetas, patrones "ETIQUETA: valor", detección de tablas con tallas en filas o columnas, unidades).
   3. Gemini PRO **solo para zonas dudosas**, y **solo con la estructura**: etiquetas, posiciones (ref, combinadas, estilos) y el tipo de cada valor (`[texto]`, `[número]`, `[fecha]`), nunca los valores. Si una etiqueta parece un nombre propio o un dato personal, se reemplaza por `[dato]` antes de enviar. Todo va como **dato** delimitado, nunca como instrucción. No se envían imágenes ni comentarios del archivo.
   4. Zonas con confianza.
   5. Pantalla de revisión: grid del Excel con overlays por zona, y debajo de 0,75 se pregunta en vez de adivinar.
   6. Se guarda como `sheet_template`.
4. **Exportar en su formato:** `mapping` + `sheet.doc` → parche OOXML sobre el xlsx original → descarga. Test de ida y vuelta: exportar, reimportar y comparar.

### 4.1 Export fiel al formato: qué se toca y cómo

Entrada: el xlsx de la plantilla (bytes originales), el `mapping` y la ficha. Salida: un xlsx nuevo. **Cualquier parte del zip que no aparezca abajo se copia byte a byte** (styles, theme, comments, vmlDrawing, docProps, sheets no mapeadas).

**Celdas** (`xl/worksheets/sheetN.xml` + `xl/sharedStrings.xml`)
1. Se busca el `<c r="…">`. Si no existe (celda vacía sin estilo), se crea dentro de su `<row>` en orden de columna, y si la fila no existe se crea en orden.
2. **Siempre se conserva `s=`** (el estilo). Nunca se tocan celdas con `<f>` (fórmula): si el mapping apunta a una, el export avisa y no la pisa.
3. Texto: se **añade** un `<si>` nuevo al final de `sharedStrings` y la celda apunta a ese índice (`t="s"`). **Nunca se edita un `<si>` existente**, porque otras celdas lo comparten ("TELA BASE" ×6). Se actualizan `count` y `uniqueCount`. Si el `<si>` original tenía rich text (`<r>`), se conservan los runs de la etiqueta y solo se cambia el del valor.
4. Etiqueta + valor (`mode: "prefix"`): se escribe `prefix + valor`. El prefijo se toma literal de la plantilla al crear el mapping (`"MARCA    "`, `"LÍNEA : "`…), así se respeta su espaciado.
5. Números: `<v>` sin `t`. Fechas: texto con el formato de la plantilla (`"FECHA: 18/10/2026"`).
6. Combinadas: solo se escribe la celda superior izquierda del rango; `<mergeCells>` no se toca.
7. Desborde: si el texto estimado no cabe en la celda (ancho de columnas × alto de fila, Calibri 16), se avisa en la pantalla de export. **No se cambia el alto de fila sin permiso**; la usuaria puede elegir "ajustar alto" y entonces se modifica el `ht` de esa fila.

**Cuadro de texto** (`xl/drawings/drawingN.xml`, `xdr:sp` con `txBody`)
- Se ubica por `cNvPr/@name` (o por `@id`). Se toma como molde el primer `<a:p>`, con su run de etiqueta (`b="1"`) y su run de texto, y se generan tantos párrafos como `specs[]`, con los mismos `rPr`. Se respetan `bodyPr`, relleno y anclaje del cuadro.

**Imágenes: reemplazar las que hay** (plano y paleta 1)
1. Se resuelve la cadena `sheetN.xml <drawing r:id>` → `sheetN.xml.rels` → `drawingN.xml` → `<xdr:pic>` → `r:embed` → `drawingN.xml.rels` → `xl/media/imageK.ext`.
2. La imagen nueva se escribe como **parte nueva** `xl/media/imageN.png` con el primer N libre (ExcelJS no reconoce nombres con `_`). **No se sobrescribe `imageK.png`**, por si otro dibujo la usa. El `Target` de ese `rId` pasa a la parte nueva.
3. Si ninguna relación del paquete apunta ya a `imageK.png`, se borra del zip para no dejar huérfanos.
4. `[Content_Types].xml`: se asegura un `<Default Extension="png|jpeg">`.
5. **Anclaje:** el anclaje pasa a `<xdr:oneCellAnchor>` con `from` (col, colOff, row, rowOff en EMU) y un `<xdr:ext cx cy>` absoluto, para que la imagen quepa **sin deformarse** (modo `contain`, centrada) dentro del rango del slot. Con `ext` absoluto la proporción no depende de cómo cada programa mida las columnas. El `from` se calcula con los anchos reales de columna (`<cols>` o el ancho por defecto, carácter → px → ×9525 EMU) y los altos de fila (`ht` en pt × 12700 EMU). También se actualiza `<a:xfrm>`. La imagen se mueve con las celdas y no cambia de tamaño.

**Imágenes: añadir las que faltan** (paletas 2 y 3, o un plano en una plantilla vacía)
1. Se agrega un `<xdr:oneCellAnchor>` con `<xdr:pic>`, un `cNvPr id` único (máximo existente + 1) y un `rId` nuevo en `drawingN.xml.rels`.
2. Si la hoja no tiene dibujo: se crea `xl/drawings/drawingN.xml` + su `.rels`, una relación en `sheetN.xml.rels`, el `<Override>` en `[Content_Types].xml` y el elemento `<drawing r:id>` en `sheetN.xml` **en la posición que exige el esquema** (después de `pageSetup`/`headerFooter`/`rowBreaks`…, antes de `legacyDrawing`). Esto importa: tus fichas tienen `legacyDrawing` (comentarios), y un orden incorrecto hace que Excel pida "reparar" el archivo.

**Qué imágenes se generan**
- **Plano:** si la ficha trae un plano subido (PNG/JPG), se usa tal cual. Si se compuso en la app (vistas SVG + callouts + leyenda + lupas), se rasteriza en el navegador (canvas) a PNG a **300 ppp del tamaño del slot** (~2200×1650 px para E7:L7). WebP/HEIC/SVG se convierten a PNG, porque Excel solo garantiza PNG/JPEG.
- **Paleta por variante:** se dibuja desde `variants[i].paleta` con el mismo estilo de tus paletas (muestras, nombre, HEX, uso).

**Metadatos y paquete** (la plantilla puede traer datos de quien la editó)
- `docProps/core.xml`: creador y último modificador = marca de la usuaria (`fill.author`), fecha de modificación = ahora. `docProps/app.xml`: empresa y responsable vacíos; `HeadingPairs`/`TitlesOfParts` con las hojas reales.
- Autores de comentarios = marca de la usuaria. Se quita `x15ac:absPath` (ruta local) de `workbook.xml`.
- Los `<si>` que ninguna celda usa tras el export se vacían (el texto reemplazado no queda escondido en el archivo). Los índices no cambian y los `<si>` en uso no se tocan.
- Sin entradas de carpeta en el zip.

**Hojas adicionales** (avíos y procesos, orden operacional, costos; cada una se activa o desactiva)
- Son nuestras, no de tu formato, así que **se generan**: partes nuevas `sheetM.xml`, entrada en `workbook.xml` + `workbook.xml.rels` + `[Content_Types].xml`, y sus estilos **se agregan al final** de `styles.xml` (fonts, fills, borders, `cellXfs`) con índices desplazados. Así no se altera ningún estilo existente. Usan Calibri y los mismos colores de tema que la página 1. Los totales son **fórmulas** (`SUM` de la columna; columnas con fórmula por fila, p. ej. `B{r}*C{r}`) con el valor calculado como caché.

**Verificación (automática en cada test de export)**
1. Diff del zip: todas las partes no listadas arriba son **byte-idénticas** al original.
2. Diff de celdas: solo cambiaron las celdas del mapping; `s=`, merges, comentarios y `pageSetup` siguen iguales.
3. Re-lectura con ExcelJS + openpyxl sin errores; imágenes presentes con la relación de aspecto correcta (±1 %).
4. **Sin "reparar":** LibreOffice headless convierte el archivo a PDF en CI (falla si no abre), y se compara una captura del PDF de la página 1 contra una de referencia. La prueba manual en Excel la haces tú una vez por cada cambio del exportador.

**Medidas, consumos y costos son siempre cálculo determinista.** La IA solo sugiere el texto y la estructura (operaciones, descripción, glosario, traducción, revisión).

---

## 5. Seguridad (checklist que se verifica en CI)

- [ ] Ninguna variable `VITE_*` contiene secretos. `GEMINI_*`, `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BLOB_READ_WRITE_TOKEN` y `GOOGLE_CLIENT_SECRET` solo existen en `/api`.
- [ ] `.env.local` en `.gitignore` (ya cubierto por `*.local`). `.env.example` sin valores.
- [ ] El job `secrets-scan` de CI corre `gitleaks` sobre el repo y `grep -rE "AIza|GEMINI|sk-" dist/` sobre el build (debe dar 0).
- [ ] zod en cada endpoint. Límites: xlsx/csv ≤ 10 MB, imagen ≤ 8 MB, PDF ≤ 15 MB. MIME + *magic bytes*. `.xls` (OLE2) rechazado con el mensaje "guárdalo como .xlsx"; `.xlsm`/`.xltm`/zip con `vbaProject.bin` rechazados. Zip-bomb: tope de tamaño descomprimido (100 MB) y de número de partes. Imágenes re-codificadas (sin EXIF/GPS).
- [ ] Prompt injection: el contenido del usuario va dentro de bloques delimitados y declarados como datos, y el system prompt lo dice. La salida pasa por un esquema estricto. La IA **no tiene herramientas** ni hace acciones: solo devuelve JSON.
- [ ] SVG de terceros sanitizados (DOMPurify) o generados localmente por FreeSewing.
- [ ] CSP estricta en `vercel.json`, cookies `httpOnly; Secure; SameSite=Lax`, CSRF cubierto por Better Auth.
- [ ] Datos de clientas: aislamiento por `owner_id`, export y borrado total. **Las keys son del tier gratuito**, donde Google usa las entradas para mejorar sus productos (doc de precios), así que **no se envían a Gemini medidas, fotos ni nombres de clientas**, en ninguna función. Hay un test que revisa los payloads de `/api/ai/*` y falla si aparecen campos de clienta.
- [ ] Rate limit por usuaria: IA 30 req/10 min, importación 10/h (configurable).

---

## 6. Catálogo

- **FreeSewing v4.10 (MIT):** ~70 diseños con `tags`, `techniques` y `difficulty` ya en `designConfig.data`. Los metadatos, ilustraciones y fotos se toman **de los paquetes oficiales y del monorepo de FreeSewing, no del HTML de su web**. La licencia de las **fotos e ilustraciones** del CDN se confirma en la Fase 2: si no es abierta, se generan las vistas desde el propio diseño.
- **Cobertura esperada** según los tags reales:
  - **Fuerte:** tops/camisas, pantalones, abrigos, ropa interior, vestido de baño, faldas, accesorios.
  - **Débil o vacía:** **vestidos** (ningún diseño dedicado), **infantil** (solo `bob`), **uniformes**, **deportiva** (lumina/lumira/shin), **maternidad**, **hogar**, **tallas extendidas** (el motor es paramétrico, así que cubre por medidas, pero no hay presets curados).
  - Esos huecos se cubren con **plantillas de ficha por tipo de prenda** (puntos de medida, operaciones, avíos y consumo base) y con composición cuerpo + falda/manga/cuello. El reporte de cobertura lo dirá con números.
- **Otras fuentes abiertas** a investigar en la Fase 2, con la licencia verificada una por una: patrones Seamly2D/Valentina publicados con licencia CC/GPL, y libros de patronaje en dominio público (Wikimedia Commons / Internet Archive, anteriores a 1930). **Excluidos:** los patrones "gratis" de marcas comerciales (Mood, etc.), que tienen copyright.
- **Licencias verificadas en la 2a (2026-12-05):**
  - Código y diseños: **MIT**. Fuente: `LICENSE` en la raíz del monorepo (https://codeberg.org/freesewing/freesewing/raw/branch/develop/LICENSE), sin excepciones por carpeta; los paquetes npm declaran `"license": "MIT"`. MIT exige conservar el aviso de copyright: cada preset guarda autor, fuente y atribución, y la UI la muestra.
  - Fotos e ilustraciones de la web y del CDN de FreeSewing: **no encontramos licencia** (revisados freesewing.eu, /showcase, /docs/about, /docs/about/faq/commercial-use, /docs/about/rights). **No se usan.** Las miniaturas se generan dibujando cada diseño con su propio código (MIT) y medidas de muestra de `@freesewing/models` (MIT).
  - Dibujos planos (line drawings), **verificado en la 2b (2026-12-05): MIT.** Viven en `@freesewing/react` 4.10.2, `components/LineDrawing/<diseño>.mjs` (el paquete declara `"license": "MIT"` y trae el mismo `LICENSE` del monorepo). Son componentes JSX: `scripts/planos.ts` los lee **como texto** y los convierte a SVG estático (`public/catalog/planos/`), sin instalar ni ejecutar el paquete. 64 de 73 diseños tienen dibujo; los otros 9 (tamiko, jaeger, paco, lily, sunny, sasha, opal, walburga, tiberius) muestran solo las piezas. Estos dibujos son fijos: las opciones no los cambian.
  - Plano paramétrico propio (MIT, `src/planos/vestido-bano.ts`): vestido de baño enterizo clásico, con escote, tirantes, espalda y pierna que cambian el dibujo, y especificaciones numeradas. Es el preset `vestido-bano-enterizo` (sin patrón por medidas todavía).
  - `src/svgs.json` del prototipo (origen sin verificar) sigue solo en el prototipo (`#/prototipo`) y se borra cuando la 2e reemplace el estudio.
- **Pipeline** `/scripts/catalog`: `fetch → normalize → enrich (tags ES + sinónimos CO/LatAm) → embed → upsert` (idempotente por `slug` y `hash`) → `coverage-report.md`.

---

## 7. Fases (un commit por fase; cada una cierra con build + lint + tests + Playwright móvil/escritorio)

| # | Fase | Entregable verificable |
|---|---|---|
| 0 | **Auditoría + plan** | Este PLAN.md, CLAUDE.md y `reference/` (fuera de git). |
| 1 | **Cimientos + export fiel + flujo mínimo** | Ver el detalle abajo. Termina con login → guardar ficha → exportar xlsx, probado en el navegador. |
| 2 | **Catálogo** | Pipeline de ingestión, presets con licencia y atribución, búsqueda por trigram y facetas (sin IA), embeddings, vista SVG paramétrica en Worker, colecciones, reporte de cobertura con conteo. |
| 3 | **Motor de fichas** | Esquema completo + editor (tablas con teclado, deshacer/rehacer, autoguardado, duplicar), compositor de plano (vistas + callouts + lupas + specs) y de paletas, hojas adicionales activables, autocompletado desde el patrón, **plantillas de ficha por tipo de prenda**, costeo determinista con asistente de tarifas de primer uso (hoja COSTOS con fórmulas: 1. materiales textiles = consumo × precio/m; 2. insumos y avíos; 3. procesos externos (estampado, bordado, lavandería, corte tercerizado); 4. mano de obra = minutos de la orden operacional × costo del minuto; 5. CIF = % sobre mano de obra o costo/minuto de planta; 6. costo unitario = 1–5 (+ % de desperdicio); 7. margen %; 8. precio de venta = costo / (1 − margen), con precio mayorista y detal, y IVA aparte), PDF A4/carta, respaldo JSON. **Hito con una modista real:** antes de cerrar la fase, una modista o patronista revisa las plantillas por tipo de prenda (puntos de medida, operaciones y secuencia, avíos, consumos base) y el resultado exportado en tu formato. Sus correcciones entran en la fase, y la fase no cierra sin esa revisión. Tú consigues a la persona; yo preparo un documento de revisión corto (qué mirar, dónde anotar). |
| 4 | **Importador universal** | Heurísticas + Gemini por zonas (incluidos cuadros de texto y comentarios del Excel como pistas), revisión visual, plantillas reutilizables, conversión de unidades, **inserción de filas** en tablas variables (desplaza celdas, merges, anclajes y área de impresión). Tests con tu archivo y **5 xlsx sintéticos** (horizontal, vertical, tallas en filas, inglés, pulgadas + fórmulas + combinadas). |
| 5 | **Gemini** | Brief inteligente, foto → borrador, operaciones sugeridas, revisión, traducción ES/EN, chat contextual con streaming, caché, rotación de keys y degradación sin IA. |
| 6 | **Clientas y taller** | Clientas + medidas + guía visual, a medida / producción, proyectos con tablero de estados, versiones con diff, enlace de solo lectura con expiración, búsqueda global, export y borrado de datos. |
| 7 | **Pulido** | PWA offline + sync, patrón a escala con teselado, accesibilidad AA, Lighthouse móvil ≥ 90, README y guía "añadir preset o fuente", skill `ficha-tecnica-modista`. |

El flujo completo de aceptación (brief → preset → medidas → ficha → PDF + Excel en tu formato, y lo mismo con un Excel ajeno) queda como test E2E de Playwright desde la Fase 5.

### 7.1 Detalle de la Fase 1 (en este orden)

**1a. Limpieza y TypeScript**
- Raíz limpia: se borran `fs.html`, `out.txt`, `extract.cjs`, `parse.cjs`, `getimg.js`, `test.js`, `test-svg.mjs`, `scrape.cjs`, `linedrawings.json`, `scripts/fetchPatterns.js`, el código Seamly2D muerto y `public/assets/{patterns,img}`. `svgs.json` se queda hasta la Fase 2.
- Fuera `axios`, `xlsx`, `xlsx-js-style` y los plugins FreeSewing v2.
- `package.json` → `confeccia`; título "ConfeccIA".
- TS estricto, lint en verde, Vitest, Playwright y CI de GitHub Actions (lint, typecheck, test, e2e, secrets-scan).

**1b. Prueba de concepto del export fiel** (módulo `src/lib/xlsx-patch`, sin UI)
- Fixture: copia **anonimizada** de `plantillas fichas.xlsx` en `server/templates/formato-taller.xlsx`, con los nombres reemplazados, la imagen del plano cambiada por un dibujo neutro y el cuadro de texto con texto de ejemplo. Los originales siguen solo en `reference/`.
- Casos que tiene que pasar:
  1. Celdas etiqueta + valor (MARCA, LÍNEA, COLECCIÓN, TIPO PRENDA, RESPONSABLE, FECHA, FICHA No., DESCRIPCIÓN).
  2. Celdas combinadas (escribir solo la superior izquierda).
  3. Shared strings compartidos ("TELA BASE") sin afectar a las otras celdas.
  4. Curva de tallas y color con números.
  5. Cuadro de texto con 5 specs en formato **etiqueta en negrita:** texto.
  6. **Reemplazo** del plano por una imagen de otra proporción (que no se deforme).
  7. **Alta** de las paletas 2 y 3 en slots vacíos.
  8. Comentarios y `pageSetup` intactos.
  9. Hojas adicionales generadas y desactivables.
- Además se corre sobre tus 4 archivos reales en local (no en CI) para confirmar que todos abren.
- **⏸ Punto de control:** te entrego un reporte (qué pasó, qué no, capturas de LibreOffice, diff de partes) y **3 archivos exportados para que los abras en tu Excel**. **No sigo con 1c hasta que lo revises.**

**1c. Backend y datos**
- Neon + Drizzle (tablas `user/session/account/verification`, `brand`, `sheet`, `sheet_version`, `sheet_template`, `favorite`, `rate_limit`).
  - ✅ Hecho. Driver de Neon por WebSocket (`Pool`, `drizzle-orm/neon-serverless`) porque el driver HTTP no tiene transacciones y Better Auth las usa. Tests con PGlite y las mismas migraciones (`drizzle/`). `favorite.preset_id` y `sheet` todavía sin FK a `preset`/`project` (llegan en sus fases).
  - API en **una sola función** (`api/index.ts` + router en `server/app.ts`, rewrite `/api/:path*` en `vercel.json`), como recomienda Vercel. El rate limit es de ventana fija por ahora.
- Better Auth con Google.
- `requireUser()`, zod y rate limit.
- `/api/health` y `/api/health/ai`.
- `.env.example`.

**1d. Sistema de diseño base** (dirección A): tokens claro/oscuro, tipografías auto-hospedadas, tarjeta kraft con borde dentado, botón etiqueta, inputs, tabla densa/cómoda, chequeo de contraste en un test.

**1e. Flujo mínimo de punta a punta**
1. Login con Google.
2. "Nueva ficha" con plantilla Formato Taller: formulario de encabezado, curva de tallas/color, tabla de variantes y subida de plano.
3. Guardar en la BD (autoguardado + `sheet_version`).
4. Reabrir.
5. Exportar xlsx en tu formato.

- **Prueba E2E** (Playwright, móvil y escritorio): con Google real no se puede automatizar, así que en CI la sesión se **siembra** con un helper que crea una usuaria y su cookie en la BD de pruebas. **Ese helper solo existe cuando `NODE_ENV=test` y nunca se despliega.** El test descarga el xlsx y verifica sus valores.
- El login real con Google lo verificas tú en el preview de Vercel.

**Criterio de cierre:** build, lint, typecheck, tests y E2E en verde; bundle inicial < 250 KB gzip; `dist/` sin secretos.

---

### 7.2 Fase 2 reordenada: "ficha automática desde un preset" (aprobada el 2026-12-05)

Pedido de la usuaria al aprobar 1d + 1e (2026-12-05): la modista no debe llenar la ficha a mano. Debe elegir un preset (patrón prehecho), recibir la ficha **y el plano** ya llenos y luego ajustarlos. El editor de 1e queda como pantalla de ajuste, no como punto de partida.

Esto adelanta a la Fase 2 partes de la Fase 3 (plantillas por tipo de prenda, autocompletado, compositor de plano) y deja para la Fase 3 el costeo, las hojas adicionales, el PDF y el hito con la modista real.

| Sub | Entregable verificable |
|---|---|
| 2a | **Catálogo de presets.** Ingesta de los ~70 diseños de FreeSewing con licencia, autor y atribución; tags en español con sinónimos CO; búsqueda por facetas y texto (sin IA). Un preset = diseño + opciones por defecto + tipo de prenda + plano. Reporte de cobertura por tipo de prenda. |
| 2b | **Planos automáticos.** Plano técnico frente y espalda por preset, en SVG y en línea, generado o tomado de una fuente con licencia verificada (a revisar: los dibujos planos del monorepo de FreeSewing). Las opciones del preset que cambian la silueta (largo, cuello, manga, cierre) cambian el plano. Las especificaciones salen numeradas sobre el plano. |
| 2c | **Plantillas por tipo de prenda.** Para cada tipo (vestido de baño, blusa, pantalón, falda, vestido…): puntos de medida, especificaciones base, operaciones, avíos y consumo base, en datos versionados (no en código). Se revisan con la modista real en la Fase 3. |
| 2d | **"Crear ficha desde este preset".** Un clic llena encabezado (tipo de prenda, descripción armada con reglas, colección y línea), curva de tallas, plano, especificaciones y variantes. Los valores fijos de la marca (marca, responsable, curva de tallas usual, colores frecuentes) se piden una vez y se prellenan siempre. Cada campo guarda su origen (`preset`, `regla`, `marca`, `usuaria`) y se puede editar. |
| 2e | **Personalizar.** Cambiar opciones del preset en la ficha y ver el patrón (SVG en un Worker) y el plano actualizados. Duplicar una ficha para hacer variantes. Guardar una ficha propia como preset de la marca. |

**Hecho en la 2a:** el catálogo integrado es un JSON versionado (`src/catalog/presets.json`, generado por `npm run catalog`) y la búsqueda corre en el navegador: con ~70 presets no hace falta Postgres ni trigram. Los presets propios de cada marca (2e) sí irán a la BD, y ahí la búsqueda pasa al servidor. Embeddings: con la búsqueda por IA (Fase 5).

E2E de cierre: buscar "vestido de baño" → elegir preset → crear ficha → cambiar una opción → descargar el xlsx con plano y especificaciones llenos, sin escribir nada a mano.

La IA (Fase 5) se apoya en esto: el brief o una foto de referencia eligen y ajustan el preset; no reemplazan el cálculo determinista.

### 7.3 Moldería dentro de la Fase 2 (aprobada el 2026-12-05)

Pedido de la usuaria al cerrar la 2b (2026-12-05): la app tiene dos funciones igual de importantes y bien integradas. Además de la ficha técnica, la modista busca, ve, ajusta, descarga e imprime el **molde** para coser (con selector de tallas, como en FreeSewing) y sigue un **paso a paso** detallado. Desde un mismo preset salen el molde y la ficha.

Esto adelanta a la Fase 2 la vista paramétrica en Worker (Fase 2 original), el patrón a escala con teselado (Fase 7) y una parte de las medidas (Fase 6).

**Lo verificado (2026-12-05):**
- **Tallas.** `@freesewing/models` (MIT) trae 10 juegos de medidas de muestra de dama y 10 de caballero. Su número es el **contorno de cuello en cm**, no una talla EU: la UI los muestra por busto o pecho, cintura y cadera (p. ej. "busto 103 · cintura 83 · cadera 108 cm"). No hay tallas de niño.
- **Varias tallas en un solo molde.** El núcleo sabe superponerlas (`sample` con `models`), que es lo que usa un taller para el escalado.
- **Paso a paso.** Las instrucciones de costura existen para cada diseño, con imágenes por paso, en el monorepo: `sites/org/docs/docs/designs/<diseño>/instructions/readme.mdx`.
  - Están solo en inglés.
  - Las cubre el `LICENSE` MIT de la raíz ("software and associated documentation files"), sin excepciones por carpeta.
  - Las fotos de la web pública siguen descartadas (2a). Las imágenes del monorepo sí se usarían, con atribución.
- **Textos del molde.** Nombres de piezas, opciones y notas de corte están solo en inglés en v4 (`<diseño>/i18n/en.json`). Hay que traducirlos.

**Subfases propuestas.** Las de ficha (2c a 2e originales) pasan a 2g a 2i, porque la ficha se alimenta del molde: piezas a cortar y consumo.

| Sub | Entregable verificable |
|---|---|
| 2c | **Molde en pantalla.** Pestañas "Molde" y "Ficha" en cada preset. El molde se dibuja en un Web Worker (FreeSewing v4, import dinámico por diseño) con: selector de talla de muestra (dama/caballero, rotulada por medidas), **medidas propias** (cm), opciones del diseño en español agrupadas (largo, cuello, manga…), margen de costura sí/no con su ancho, zoom y vista de piezas. Lo que no se puede (tallas de niño) se dice en la UI. |
| 2d | **Descargar e imprimir.** Impresión **a escala real en mosaico A4 o carta**: cuadro de prueba de 5 cm, números y mapa de hojas, marcas para unir y solape. "Guardar como PDF" desde el diálogo de impresión. También: SVG 1:1 para plóter o copistería, y **varias tallas superpuestas** (escalado) para talleres. Test: la medida impresa del cuadro de prueba coincide (se mide en el SVG/PDF generado). |
| 2e | **Paso a paso en español.** Instrucciones de cada diseño traducidas a es-CO, con sus imágenes y atribución, más lista de piezas a cortar (cantidad, tela, al hilo, en doblez) sacada del propio molde. Se traducen una vez en el repo (no con Gemini en vivo) y se marcan "por revisar" hasta que las revise la modista. Primero los diseños más útiles (~15: camisetas, buzo, leggings, faldas, pantalones, vestido de baño, ropa interior); los demás muestran el enlace a la fuente original. |
| 2f | **Molde propio del vestido de baño enterizo clásico.** Diseño FreeSewing v4 propio (MIT), con las mismas opciones del plano de la 2b (escote, tirantes, espalda, pierna) y su paso a paso. Lo revisa la modista. |
| 2g | Plantillas por tipo de prenda (era la 2c). |
| 2h | "Crear ficha desde este preset" (era la 2d). Ahora también llena las piezas a cortar y el consumo base desde el molde. |
| 2i | Personalizar y guardar (era la 2e): un **proyecto** = molde (diseño, talla o medidas, opciones) + ficha. Se guarda por usuaria, aislado por `owner_id`. Las medidas propias son datos personales: no van a Gemini y se pueden exportar y borrar. Duplicar para variantes. |

**E2E de cierre de la Fase 2:**
1. Buscar "vestido de baño", elegir el preset y una talla de muestra.
2. Cambiar el escote.
3. Imprimir el molde en carta y verificar el cuadro de prueba.
4. Abrir el paso a paso.
5. Crear la ficha y descargar el xlsx, sin escribir nada a mano.

**Fuera de esta fase:**
- tallas de niño, porque no hay medidas de muestra con licencia;
- tabla de tallas propia de la marca (S/M/L o 6–16 mapeadas a medidas): Fase 3, con la modista;
- PDF de plóter en un solo pliego: si el SVG 1:1 no basta en la copistería;
- clientas guardadas con su historial: Fase 6.

### 7.4 Fase 3 reordenada: "Ficha casi sola" (aprobada el 2026-12-06)

Pedido de la usuaria al cerrar la 2i: mejor interfaz en todo el sitio, molde mejor organizado, ficha y plano más vivos y cómodos, y que la ficha se llene **lo más posible sola**, con la IA aportando desde una imagen (incluidas las lupas), pidiendo el mínimo de datos. Una subfase por sesión con punto de control. Rama `fase-3`.

| Sub | Qué |
|---|---|
| 3a | **Interfaz general.** Cabecera clara; en móvil, barra de navegación con iconos (Catálogo, Mis fichas, Cuenta); nombre y "Mis datos" dentro de un menú de cuenta. Catálogo con buscador protagonista, filtros como chips y tarjetas que dicen qué trae cada diseño (molde, plano, paso a paso, dificultad). Ritmo común de páginas (márgenes, títulos, espaciado). |
| 3b | **Molde rediseñado.** Escritorio: molde grande y ajustes en un panel fijo (talla → medidas → estilo → margen → imprimir). Móvil: ajustes en una hoja inferior. Opciones con dibujos donde existan (escote, tirantes…). Resumen de piezas, tamaño y papel. Menos texto suelto. |
| 3c | **Ficha y plano vivos.** Vista previa A4 igual al formato del taller y edición encima. Medidor "tu ficha está al N %" que lleva a lo que falta. Compositor de plano: callouts arrastrables y **lupas A/B/C** marcando una zona; las lupas van al PNG del plano (y al Excel). |
| 3d | **Ficha desde una foto (IA).** Foto o boceto de la prenda → Gemini propone tipo, preset más parecido y sus opciones, descripción, especificaciones por zona, callouts con coordenadas y **lupas** (zona `box_2d` → recorte ampliado + texto). Colores HEX sacados de la imagen sin IA; la IA solo los nombra. Todo con `provenance: ai_suggested` y aceptar/corregir con un clic. Sin IA (cuota agotada o sin confirmar la foto) la ficha se arma igual desde el catálogo. |
| 3e | **Menos datos que escribir.** Número de ficha automático por tipo (VB-001…), fecha/marca/línea/colección prellenadas, tallas y cantidades sugeridas desde la última ficha. |

Lo que la modista siempre llena: cantidades por talla y color, códigos de tela y proveedor, y revisar lo sugerido por la IA. Lo que queda de la Fase 3 original (costeo, hojas adicionales en el Excel, PDF de ficha, revisión con la modista real) sigue después de la 3e.

**Modelos (verificados en la doc oficial el 2026-12-06, tier gratuito, estables y sin fecha de retiro):** `GEMINI_MODEL_PRO=gemini-3.8-flash` (visión, zonas y especificaciones) y `GEMINI_MODEL_FAST=gemini-3.5-flash-lite` (textos cortos); `gemini-3.6-flash` como alternativa. Los IDs van solo por env y los valida `/api/health/ai`. Los límites gratuitos por día solo se ven en AI Studio y pueden cambiar sin aviso.

### 7.5 Fase 3, segunda parte: "Materiales, procesos y costos" (aprobada el 2026-12-06)

Pedido de la usuaria: la ficha trae tres hojas más, como el panel del prototipo (Materiales, Procesos, Costos/Escandallo), pero **reales** para cada prenda, tanto desde el catálogo como desde una foto. Los costos salen del mercado de Medellín **antes** de gastar cuota de IA, la IA responde más rápido sin perder calidad y se adivina lo menos posible. El panel del prototipo usaba fórmulas fijas ($250/min, precio = 2×) que no se reutilizan (§1.1); se conserva su estructura con el diseño "El taller".

**Regla que no cambia:** cantidades, minutos, precios y costos salen de cálculo determinista con datos versionados y su fuente; nunca del LLM. Lo que no tiene fuente queda **vacío y marcado "falta precio"** (no se inventa), y la usuaria lo llena una vez en "Mis costos".

| Sub | Qué |
|---|---|
| 3f | **Datos de mercado y plantillas verificadas.** `catalog/costos/medellin.json`: cada precio con fuente, fecha, confianza, presentación y precio por unidad o metro (mediana por defecto; mínimo y máximo a la vista). Nómina 2026: salario mínimo 1.750.905, auxilio 249.095, 42 h/semana desde el 15-jul-2026 (12.600 min/mes), carga prestacional +58 % (empleador exonerado) o +71 % (no exonerado). Energía EPM industrial nivel 1: 1.275 $/kWh. Arriendo de bodega en Medellín: mediana 39.200 $/m²/mes. Telas, hilos, hilaza, elásticos, entretela, botones, cremalleras, marquillas, bolsas, cordón y ojaletes de tiendas con precio publicado (Telas de Colombia, Textti, Pumotex) y Mercado Libre (mín./mediana/máx.); máquinas de Homecenter y Mercado Libre para la depreciación. Plantillas: cada material y avío apunta a un precio; cada operación lleva máquina, **tipo de puntada** (301, 504, 514, 406, 304) y **minutos estándar** con fuente (INTI, tablas de tiempos de la industria, tesis U. América para vestido de baño); donde no hay fuente para la prenda entera se suma por operación con tiempos publicados y se marca "derivado". Se revisan las operaciones y su orden por tipo de prenda. Test: nada sin precio ni minutos salvo lo marcado "lo pone la marca". |
| 3g | **Escandallo determinista y "Mis costos".** `src/costos/` (puro, probado): telas = consumo del molde × precio/m × (1 + merma 3–5 %); avíos = cantidad × precio; **elásticos** = largo de las aberturas medido en el molde × tensión de la plantilla; **hilo** = largo de cada costura del molde × factor de su puntada (Coats: 301 = 2,5; 504 = 14; 406 = 18; 514 ≈ 17,5) × (1 + 15 % de desperdicio) ÷ metros del cono × precio; mano de obra = minutos ÷ eficiencia (80 %) × costo del minuto (≈ 219–238 $/min con el mínimo 2026), o precio de satélite por prenda que pone la marca (no hay tarifa publicada); CIF = CIF del mes ÷ minutos producidos al mes (o % sobre confección); costo unitario y punto de equilibrio por prenda; precio mayorista (×2) y detal (×3), con IVA aparte. "Mis costos" (asistente de primer uso en la marca, `brand.datos`, sin migración): tipo de empleador, clase de ARL, eficiencia, producción del mes, arriendo, servicios, margen y precios propios por insumo con su proveedor. La ficha guarda una **foto de los precios del día** (`costeo`), para que el Excel cuadre con lo que vio aunque el mercado cambie. |
| 3h | **Las tres hojas en el editor y en el Excel.** Editor: pestañas **Materiales** (textiles y proveedores, insumos), **Procesos** (operaciones en orden con máquina y minutos, acabados) y **Costos** (escandallo, punto de equilibrio y precio sugerido), cada dato con su procedencia y editable. Excel: 3 hojas nuevas con fórmulas vivas (cantidad × precio, sumas, precio = costo × factor) usando el generador de hojas adicionales que ya existe (`extra-sheets.ts`); la hoja del formato del taller no se toca. Se actualizan las referencias de LibreOffice. |
| 3i | **IA más rápida y con aporte a las hojas.** Medición antes y después con 3 fotos (unas 6 llamadas): `thinkingLevel` bajo (hoy usa el alto por defecto), imagen de 1024 px solo para la IA (la ficha guarda la de 2000 px) y catálogo compacto en el prompt. Si las lupas o las especificaciones empeoran, nivel medio. La IA solo **elige de listas cerradas** lo que ve: tela (de la tabla de precios), avíos visibles (cremallera, botones, copas, argollas, cordón…) y procesos externos (estampado, bordado); nunca precios ni minutos. Lo elegido entra con procedencia `ia`. Las fichas del catálogo llenan las tres hojas sin IA (plantilla + molde). |

**Medición de la 3i (2026-12-06, `scripts/medir-ia.ts`, 3 bocetos de planos de FreeSewing: vestido de baño, pantalón chino y buzo con capota; modelo PRO = `gemini-3.8-flash`, tier gratuito):**

| | Antes (2000 px, razonamiento por defecto, catálogo largo) | Después (1024 px, razonamiento bajo, catálogo compacto) |
|---|---|---|
| Tokens de entrada / razonamiento / salida | 2.434–2.452 / 427–1.157 / 680–785 | 2.246–2.267 / 0 / 444–603 |
| Imagen enviada | 112–196 KB | 45–74 KB |
| Tiempo | 81 s y 107 s (el buzo: 503) | 82 s y 103 s (buzo: 503); otra corrida: 87 s, 22 s y 17 s |
| Calidad | 7 especificaciones y 2–3 lupas | 6–7 especificaciones y 2–3 lupas, mismos puntos; además avíos vistos (botones y cremallera en el pantalón, cordón y ojaletes en el buzo) y tela "ninguna" en los bocetos (no adivina) |

El tiempo no depende del prompt: un "hola" al mismo modelo tardó 104 s y 156 s, y `gemini-3.5-flash`, `3.6-flash` y `3.5-flash-lite` daban 503 a la misma hora. El FAST (`gemini-3.5-flash-lite`) respondió en 3,8 s pero con menos detalle y un carácter basura en la descripción, así que sigue de respaldo. Ahora el 503 también pasa a la siguiente key y luego al FAST. Para bajar de verdad el tiempo: probar a otra hora, otro modelo PRO en `GEMINI_MODEL_PRO`, o el tier de pago.

**Lo que no tiene fuente hoy** (queda "falta precio" o "lo pone la marca"):
- tarifas de maquila o satélite por prenda en Medellín, y precio de corte;
- minutos de falda, vestido, leggings y ropa interior completos (se derivan por operación);
- elástico de baño resistente al cloro, marquilla de talla, argollas y reguladores, copas de baño a precio de proveedor;
- clase de ARL de la confección (I, II o III según la fuente);
- salario mínimo 2027 (se decreta en diciembre: la tabla tiene vigencia y se actualiza en un commit).

### 7.6 Fase 3, cierre: lo que quedaba de la Fase 3 original (pedido de la usuaria: "continúa con lo que falta", 2026-12-06)

| Sub | Qué |
|---|---|
| 3j | **Corte y medidas en el Excel, y avisos.** Cuarta hoja adicional "Corte y medidas": lista de corte del molde y tabla de puntos de medida (código, punto, cómo medir, tolerancia ±cm) con una columna vacía por talla de la ficha, para que la modista anote la medida de la prenda terminada (no se inventan valores: el molde aún no mide la prenda por punto). Los avisos de texto que no cabe llegan a la UI: el Excel se descarga con `fetch` y el editor dice qué campo revisar y lleva a él. |
| 3k | **PDF de la ficha.** Botón "Descargar PDF" en el editor: la hoja del taller (encabezado, descripción, especificaciones, plano compuesto, curva de tallas y color, variantes) y las hojas adicionales como tablas, en A4 o carta, dibujado en canvas con el PDF propio de la 2d (`src/molde/pdf.ts`, sin dependencias). Mismos datos y números que el Excel. |
| 3l | **Revisión con la modista.** Página `#/revision` (y su PDF, con el mismo dibujante de tablas): por cada tipo de prenda, puntos de medida, operaciones en orden con máquina, puntada y minutos, avíos y consumo base, con una columna "Corrección" en blanco y una guía corta de qué mirar. La usuaria consigue a la modista; sus correcciones entran a las plantillas y se marcan `revisado: true`. |

### 7.7 Fase 4: "El taller completo" (aprobada completa el 2026-12-06)

Pedido de la usuaria (2026-12-06): funcionalidades nuevas que hagan que la app se destaque y que de verdad le ahorren trabajo a una modista o a un taller. Por ejemplo: ampliar el catálogo, o un editor o creador de moldes. Todo debe integrarse con lo que ya existe: el molde, la ficha, los costos y el diseño "El taller".

Propuesta: seis funciones, cada una una subfase con punto de control.

- **Orden recomendado:** 4a → 4b → 4c → 4d → 4e → 4f.
- **Las fases que siguen:** el importador universal (Fase 4 original) y el chat con Gemini (Fase 5) pasan después.
- **La Fase 6 se adelanta en parte:** las clientas y sus medidas entran en la 4c.
- **Las reglas no cambian:**
  - medidas, consumos y costos salen de cálculo determinista;
  - las medidas de clientas no van a Gemini;
  - todo dato queda aislado por `owner_id`.

| Sub | Qué | Por qué importa |
|---|---|---|
| 4a | **Tizada automática** (ver el detalle abajo). | La tela es el costo más grande de una prenda. Hoy el consumo sale de un 85 % supuesto. Con la tizada, el consumo es el real de la producción y el taller sabe cuánta tela comprar. |
| 4b | **Modo proyector** (ver el detalle abajo). | Cortar sin imprimir ni pegar hojas, que es lo que más tiempo quita con un molde en PDF. Pocas herramientas lo traen integrado. |
| 4c | **Clientas y tallas de la marca** (ver el detalle abajo). | Cubre la costura a medida (modistas) y la producción con tallas propias (talleres). |
| 4d | **Creador de faldas y vestidos** (ver el detalle abajo). | "Vestido" es el hueco más grande del catálogo: hoy hay 2 diseños y uno no tiene plano. La falda es la prenda que más se pide a medida. |
| 4e | **Editor de ajustes del molde** (ver el detalle abajo). | Son los ajustes que una modista hace después de la prueba, sin redibujar el molde a mano. |
| 4f | **Cotizar y compartir** (ver el detalle abajo). | Cierra el ciclo con la clienta, el proveedor y el satélite, por el canal que ya usan (WhatsApp, PDF). |

**4a. Tizada automática.** En el molde (paso "Imprimir") y en la ficha (pestaña Materiales).
- **Entradas:**
  - el ancho de la tela, que sale de la ficha o de la tabla de precios;
  - la curva de tallas con cantidades, que sale de la ficha;
  - tela abierta o doblada.
- **Acomodo:**
  - Las piezas se acomodan solas sobre la tela con su contorno real, no con su caja.
  - Respetan el hilo: se giran 0° o 180°.
  - Las piezas al doblez se despliegan en la tela abierta.
- **Resultado:**
  - largo de la tizada, aprovechamiento (%) y consumo por prenda;
  - ese consumo pasa a la ficha con procedencia `tizada` y cambia el costo de la tela.
- **Editor:** se puede arrastrar y girar piezas a mano para mejorar el acomodo. El largo se recalcula.
- **Salidas:** SVG o PDF 1:1 de la tizada para plóter, y la lista para el cortador.

**4b. Modo proyector.** Botón "Proyectar" en el molde y en la tizada.
- **Pantalla:** completa, fondo negro y líneas gruesas de alto contraste.
- **Calibración:** se proyecta un cuadro de 10 cm, se mide con la regla sobre la mesa y se ajusta. La medida se guarda por proyector en el navegador.
- **Controles:**
  - mover la vista con el dedo o las flechas;
  - girar 90°;
  - ver una pieza a la vez;
  - espejo, para la proyección trasera;
  - grosor de línea.
- **Sin servidor.** Funciona con el molde y con la tizada.

**4c. Clientas y tallas de la marca.**
- **Clientas:** tabla `clienta` con nombre, notas y medidas en mm con su fecha de toma, más el historial.
  - **Guía visual para tomar cada medida:** una figura propia con cada medida numerada. Solo se piden las medidas que usa el diseño.
  - "Molde para: Ana" dibuja cualquier diseño a su medida. El proyecto queda ligado a la clienta.
  - Las clientas entran en el export y en el borrado de Mis datos.
- **Tabla de tallas de la marca:** su S–XL o su 6–16, cada talla con sus medidas.
  - Los botones de talla del molde y el escalado usan esa tabla en lugar de las muestras de FreeSewing.
  - Así se cumple lo que quedó pendiente en la Fase 2.

**4d. Creador de faldas y vestidos.** Diseños propios FreeSewing v4 (MIT), como el vestido de baño de la 2f. Cada uno trae plano paramétrico, paso a paso propio y plantilla de ficha.
- **Falda:**
  - estilos: recta o lápiz, línea A, evasé, semicircular, circular, con prenses y con godets;
  - largo;
  - remate de cintura: pretina, elástico o vista;
  - cierre y bolsillos.
- **Vestido:**
  - un cuerpo base (bloque Bella o Breanna, ya en el catálogo) con escote y manga;
  - la falda del creador, unida en la cintura o en corte imperio.

**4e. Editor de ajustes del molde.**
- **Ajustes por pieza**, sobre las líneas del propio molde:
  - alargar o acortar a una altura (cortar y separar);
  - ensanchar o entallar por el costado;
  - subir o bajar escote y sisa.
- **Marcas:** agregar piquetes, textos y la línea de hilo.
- **Cómo se guardan:** los ajustes van con el proyecto y se pueden deshacer.
- **Dónde se ven:** en la impresión, la tizada y el proyector.

**4f. Cotizar y compartir.**
- **Cotización para la clienta:** PDF de una página con el plano, el precio desde el escandallo, el abono y la fecha de entrega.
- **Lista de compras:** agrupada por proveedor.
- **Orden de corte para el satélite:** la tizada, la lista de corte y las cantidades por talla.
- **Envío:** botón "Enviar por WhatsApp" con un enlace `wa.me`. Abre WhatsApp con el texto listo y lo envía ella; la app no manda nada.

**Lo verificado (2026-12-06):**
- **Para la tizada:** el molde ya entrega la caja y la posición de cada pieza (`Resultado.piezas`) y la lista de corte (`Resultado.corte`: cantidad, al doblez, en espejo, al hilo).
- **Para el vestido:** Bella, Breanna, Sandy (circular) y Penelope (lápiz) ya están en el catálogo como bloques base y faldas. El vestido de baño propio confirma que se pueden escribir diseños propios.

**Lo que falta verificar:**
- Si un diseño propio puede heredar las piezas de Bella con `from` en FreeSewing v4. Se verifica en la doc vigente antes de la 4d. Si no se puede, el cuerpo base se escribe propio.
- Si la tizada con el contorno real cabe en el tiempo de un Web Worker con cuentas grandes (por ejemplo, 5 tallas × 20 prendas). Si no cabe, se acomoda un juego y se repite.

**Cómo se verifica cada una:**
- **4a:** tests en Node de que ninguna pieza se pisa, que todo cabe en el ancho, que están todas las cantidades y que el consumo es mayor o igual que el área de las piezas. E2E: ficha → tizada → consumo nuevo en Materiales.
- **4b:** E2E de calibración, donde el cuadro mide lo calibrado.
- **4c:** aislamiento por usuaria en la API, y export y borrado de clientas.
- **4d:** igual que la 2f: costados que cuadran, plano, paso a paso y ficha.
- **4e:** el largo del molde cambia en lo pedido y nada más.
- **4f:** PDF de cotización y texto de WhatsApp sin datos de otra clienta.

### 7.8 Revisión de UI y accesibilidad (aplicada el 2026-12-07)

Pedido de la usuaria: revisar la interfaz completa (UI/UX y WCAG 2.2 AA) y, tras aprobar el diagnóstico, "aplica todas las correcciones de corrido". El diagnóstico, con 58 hallazgos y su propuesta, está en `UI_AUDIT.md`. Rama `revision-ui`, un commit por paso:

| Paso | Qué cambió |
|---|---|
| 1 | Tokens y base: bordes de campos a 3:1, texto de 14 px como mínimo, cifras tabulares y objetivos táctiles de 44 px. |
| 2 | Shell: título por página y foco al `h1`, saltar al contenido, avisos con Deshacer, confirmación propia, tema claro/oscuro, Clientas en la barra y página no encontrada. |
| 3 | Componentes: pestañas con flechas, regiones que se deslizan con Tab, nombres accesibles, cruceta táctil en el plano y la tizada, proyector con la página inerte. |
| 4–5 | Catálogo y primer uso: asistente "Arma tu taller" (3 pasos que se saltan), Mi taller, Mis fichas con un solo botón principal, error con Reintentar. |
| 6 | Editor: tres partes en pestañas, barra fija con Descargar y Más, guardado con su hora y reintentos. |
| 7 | Hojas y compartir: tarjetas en el celular, primera columna fija, Deshacer, términos con "?". |
| 8 | Foto (la IA es opcional), clientas (errores junto al campo), Mis costos (tres pasos y lo del contador plegado) y el molde del proyecto (barra de guardar). |
| Cierre | Recorrido "después", Lighthouse, protocolo de la prueba con 3 personas (`docs/ui-review/usuarias.md`) y este plan. |

**Lo que no cambió:** el Excel y el PDF exportados con sus hojas adicionales, las rutas del API y los esquemas, salvo los campos opcionales de `brand.datos` (sin migración).

**Cómo se verificó:** el mismo recorrido del "antes" (48 pantallas en celular, escritorio, los dos en oscuro y escritorio con zoom al 200 %; `docs/ui-review/despues/resumen.md`), Lighthouse móvil (`docs/ui-review/despues/lighthouse.md`), 259 pruebas unitarias y 58 E2E.

| Proyecto | axe serias (nodos) | < 24 px | < 44 px | Texto < 14 px |
|---|---|---|---|---|
| Escritorio | 36 → 0 | 142 → 38 | 1276 → 708 | 945 → 10 |
| Escritorio oscuro | 44 → 0 | 142 → 38 | 1266 → 708 | 939 → 10 |
| Celular | 9 → 2 | 142 → 27 | 690 → 154 | 1033 → 10 |
| Celular oscuro | 10 → 1 | 142 → 27 | 690 → 154 | 1033 → 10 |
| Zoom al 200 % | 12 → 0 | 143 → 39 | 1234 → 732 | 939 → 10 |

- Críticas: 0 antes y después. Desbordes horizontales: 0.
- Lo que queda en el celular es `target-size`: botones que la cabecera o una barra fija tapan a medias en la posición de la captura (al desplazarse quedan libres).
- Lo que queda por debajo de 44 px: en el celular, casillas de 24 px con su etiqueta clicable, enlaces dentro de un texto, radios ocultos bajo su botón y los puntos del plano (que también se mueven con la cruceta); en escritorio, controles de 34 a 40 px (WCAG 2.2 AA pide 24).
- El texto de menos de 14 px que queda es un texto oculto para lectores de pantalla.
- Quedan en 14–15 px algunas notas secundarias del celular (atribución, avance del paso a paso, estado del guardado, error del campo).
- Lighthouse móvil (mediana de varias corridas): accesibilidad 100 en las 4 rutas. Rendimiento: catálogo 95, diseño 93 (10 corridas entre 92 y 96; el "antes" daba 87–90), paso a paso 91 y Mis fichas 96. Para llegar ahí, Fraunces quedó solo con el eje de peso (aprobado por la usuaria), "Crear ficha" se monta en el cuadro siguiente al del plano y Mis fichas espera a la marca antes de mostrar la lista (sin CLS).
- Pendiente de la usuaria: la prueba con 3 personas (`docs/ui-review/usuarias.md`, solo el protocolo).

## 8. Riesgos

| Riesgo | Mitigación |
|---|---|
| Que el export a Excel no sea fiel a tu formato (celdas, cuadro de texto, imágenes) | Parche OOXML (§4.1) + **prueba de concepto con punto de control en la Fase 1** + diff de partes y celdas + apertura en LibreOffice en CI + tu revisión en Excel. |
| Que Excel pida "reparar" el archivo por un XML mal ordenado | Orden de elementos según el esquema OOXML, con test; validación con LibreOffice en CI y revisión manual tuya en el punto de control. |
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

> **Decidido: dirección A**, con el kraft de B **solo para las tarjetas o "piezas"**. La B queda como referencia.

### A — "Tapete de corte" ✅ elegida
- **Concepto:** la app es el tapete verde de corte. La cuadrícula sutil (1 cm = 8 px de grid) es el fondo de las áreas de trabajo; las fichas y tarjetas son **papel kraft** encima con borde de tijera dentada y costura punteada; las anotaciones son **tiza azul**; el acento es el **alfiler rojo**.
- **Paleta (luz de taller):** tinta `#1E1B18` · crudo `#F4EFE6` (fondo) · kraft `#E6D5B8` (tarjetas) · verde tapete `#2F5D50` · azul tiza `#3C6A8C` · rojo alfiler `#B8312A` (acento). Contrastes medidos: alfiler/crudo 5,22 ✓, tiza/crudo 5,05 ✓, tapete/crudo 6,54 ✓, tinta/kraft 11,9 ✓. Alfiler sobre kraft da 4,15: solo vale para texto grande o íconos, nunca para texto normal.
- **Taller de noche:** fondo `#121B18`, superficie `#1B2925`, texto `#ECE5D8`, tiza `#A7C3D8`, alfiler `#E3584F`.
- **Tipos (OFL, auto-hospedados):** *Fraunces* (display; solo el eje de peso desde el 2026-12-07: el de tamaño óptico pesaba 30 KB más y dejaba la página del diseño bajo 90 en Lighthouse) · *Atkinson Hyperlegible Next* (UI, hecha para baja visión, ideal en celular) · *IBM Plex Mono* con cifras tabulares (medidas).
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

## 10. Decisiones de la usuaria (revisión 2)

| # | Tema | Decisión |
|---|---|---|
| 1 | Archivos de referencia | `reference/` fuera de git; los tests y la app usan una copia **anonimizada** de una ficha real llena (`server/templates/formato-taller.xlsx`, generada con `scripts/make-fixture.ts`). |
| 2 | Alcance del formato | Página 1 fiel + las 3 hojas del prototipo como **hojas adicionales activables**. |
| 3 | `XXXL` repetida en H9 | ⏳ **Sigue pendiente** (se mantiene el valor por defecto). Mientras tanto no bloquea: el exportador escribe los encabezados de talla desde la ficha (B9:H9), así que el duplicado no se arrastra. La lista por defecto es S, M, L, XL, XXL, XXXL y H9 queda vacía. Si es `4XL`, se agrega a la lista por defecto. |
| 4 | Auth | Better Auth, **solo Google**. ⏳ **Pendiente:** si hay otras usuarias en Auth0. No bloquea: la cuenta se identifica por el correo de Google, y los favoritos del `localStorage` viejo se importan al primer login. |
| 5 | Correo | Sin enlace mágico al inicio; queda para después. |
| 6 | Nombre y repo | **ConfeccIA** en este mismo repo, conservando el historial. El dominio actual de Vercel se mantiene o se redirige: al renombrar el proyecto en Vercel, el dominio viejo `*.vercel.app` se deja asignado con **redirección 308** al nuevo. Eso lo haces tú en Vercel → Settings → Domains; dejo los pasos en el README. |
| 7 | Cuentas | **Vercel:** ya hay proyecto desplegado (se reutiliza). **Gemini: tier gratuito.** No se envían medidas, fotos ni nombres de clientas; el importador manda solo estructura (§3, paso 3). Las cuotas son por proyecto, así que rotar keys del mismo proyecto no suma cuota (§2, fila IA). |
| 9 | Plantilla de la app (1b) | Se crea desde una ficha real anonimizada (datos, no estructura): A4 vertical ajustada a 1 página, 18 combinadas, altos reales, cuadro de texto a 8,5 pt. Arreglo: ajustar texto en las variantes 2 y 3. El aviso de "FICHA No." era una falsa alarma y se descarta. |
| 10 | Google Sheets | Al exportar, si la ficha lleva especificaciones en el cuadro de texto, se avisa de que Sheets no lo muestra y se ofrece descargar el PDF. |
| 11 | Skills | `.claude/skills/` no se versiona (instalación en el README). Solo se versionará la nuestra, `ficha-tecnica-modista` (Fase 7). |
| 12 | Fotos a Gemini (2026-12-06) | Cambia la regla de la fila 7 solo para **fotos o bocetos de la prenda** (plana, en maniquí o dibujo), en la 3d: antes de enviarla, la app avisa que en el tier gratuito Google puede usarla y revisarla, y pide confirmar que no aparece ninguna clienta ni su cara. Sin confirmación no se envía. Medidas y nombres de clientas siguen sin ir nunca a Gemini. |
| 8 | Costeo | COP y cm; tarifas editables con un **asistente de primer uso**. Las fórmulas del prototipo son solo marcadores de posición. |

Cambios pedidos e incorporados: **a)** imágenes y anclajes en el export (§4.1) · **b)** prueba de concepto con punto de control (§7.1, 1b) · **c)** flujo de punta a punta al final de la Fase 1 (§7.1, 1e) · **d)** salud de los modelos fuera del cold start (§2, fila IA) · **e)** `.xls` rechazado y sin SheetJS (§2, §5) · **f)** dirección A + kraft en tarjetas (§9) · **g)** hito con una modista real en la Fase 3 (§7).
