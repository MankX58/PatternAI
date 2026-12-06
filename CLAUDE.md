# ConfeccIA (PatternAI v2)

Herramienta para modistas y talleres: encontrar o personalizar un patrón y generar su ficha técnica. Idioma principal: es-CO.
Plan, arquitectura y fases: [PLAN.md](PLAN.md). **No se escribe código de producto de una fase hasta que la usuaria apruebe el plan de esa fase.**

## Estado
- Fase 0 (auditoría + plan): hecha. Plan revisión 2 aprobado.
- **Fase 1** en la rama `fase-1`, publicada en GitHub. Con cada push corren el CI y un preview de Vercel.
  - **1a + 1b: aprobadas por la usuaria.** Export fiel por parche OOXML (`src/lib/xlsx-patch/`); la plantilla de la app es una ficha real anonimizada (`server/templates/formato-taller.xlsx`, ver `scripts/make-fixture.ts`).
  - **1c (backend y datos): aprobada.** El preview de Vercel carga la función: `/api/health` responde `{"ok":false,"db":"error"}` porque aún no hay `DATABASE_URL`.
    - `server/`: esquema Drizzle, Neon (Pool WebSocket), Better Auth con Google, `requireUser()`, `parseJson()` con zod, rate limit en Postgres, `/api/health`, `/api/health/ai` y `/api/brand`.
    - `api/index.ts`: única función de Vercel. Tests de API con PGlite en `tests/server/`.
    - **Falta configuración de la usuaria** (no se piden keys en el chat): base Neon, variables en Vercel (ver `.env.example`), cliente OAuth de Google con su URI de redirección, y aplicar la migración. **Hecho el 2026-12-05:** migraciones 0000 y 0001 aplicadas en la base de `DATABASE_URL` del `.env` local; login local verificado hasta la redirección a Google.
  - CI completo en verde, incluida la comparación con LibreOffice 24.2 (referencias en `tests/visual/`, 0 % de diferencia). Si cambia la plantilla: bajar el artefacto con `gh run download <id> --name capturas-libreoffice`, revisarlo y reemplazar las referencias.
- Decisiones:
  - Vercel ya tiene proyecto.
  - **Gemini en tier gratuito**: no se envían medidas, fotos ni nombres de clientas, y el importador envía solo estructura. Excepción aprobada (PLAN.md §10, fila 12): fotos o bocetos **de la prenda**, con aviso y confirmación de que no sale ninguna clienta.
  - Las cuotas de Gemini son por proyecto, así que rotar keys del mismo proyecto no suma cuota.
  - Las skills de terceros no se versionan.
- Pendientes de la usuaria: H9 (XXXL: ¿error o 4XL?) y si hay otras usuarias en Auth0. Mientras tanto aplica PLAN.md §10.
  - **1d + 1e: aprobadas por la usuaria** (2026-12-05; login con Google probado en local). Fase 1 cerrada.
- **Fase 2 reordenada (PLAN.md §7.2): aprobada el 2026-12-05.** Rama `fase-2` (desde `fase-1`), una subfase por sesión con punto de control.
  - **2a (catálogo de presets): aprobada por la usuaria (2026-12-05).**
    - `npm run catalog` (`scripts/catalog.ts`): 73 diseños de FreeSewing (sin `library`) + enriquecimiento en español escrito a mano (`catalog/es.ts`: nombre, tipo, público, tela, sinónimos, `ajustes` de opciones) → `src/catalog/presets.json`, miniaturas `public/catalog/<slug>.svg` dibujadas con el propio diseño y `coverage-report.md`. `--check` corre en CI.
    - Búsqueda sin IA en el navegador (`src/catalog/buscar.ts`): sin tildes, plurales, sinónimos y facetas con conteo. Páginas `#/` (catálogo) y `#/catalogo/:slug`. El prototipo v1 quedó en `#/prototipo`.
    - Licencias en PLAN.md §6: código MIT; fotos e ilustraciones de FreeSewing sin licencia encontrada (no se usan); line drawings pendientes de verificar para la 2b.
    - Hueco principal: FreeSewing no tiene vestido de baño enterizo clásico (el de la ficha de referencia); Onyx es tipo surf.
  - **2b (planos automáticos): aprobada por la usuaria (2026-12-05).** Objetivo de la usuaria: la ficha y el plano salen automáticos desde un preset y luego se editan; no se llenan a mano.
    - Planos de FreeSewing (MIT, `@freesewing/react` 4.10.2): `npm run planos` (`scripts/planos.ts`) lee los `.mjs` de `tmp/freesewing-react/package/components/LineDrawing` **como texto** (no se instala ni se ejecuta código del paquete: se trata como datos) → `public/catalog/planos/<slug>.svg`. 64 de 73. Son fijos. Para regenerar: `npm pack @freesewing/react@4.10.2` y extraer en `tmp/freesewing-react/`. No corre en CI; el catálogo marca `plano` según exista el archivo.
    - Plano paramétrico propio `src/planos/vestido-bano.ts` (preset `vestido-bano-enterizo`, `parametrico: true`, sin patrón): opciones escote/tirante/espalda/pierna, callouts `{n, vista, x, y, titulo, descripcion}`. UI en `src/components/PlanoParametrico.tsx`.
  - **Moldería aprobada (PLAN.md §7.3, 2026-12-05):** subfases 2c–2i (molde, imprimir, paso a paso, molde propio del vestido de baño, y luego las de ficha).
  - **2d (descargar e imprimir): aprobada por la usuaria (2026-12-05).**
    - Impresión = **PDF propio por piezas** (no el diálogo del navegador, que metía márgenes y encabezados y cortaba la escala). `src/molde/impresion.ts` (puro): `planificar()` pone cada pieza entera (varias por hoja si caben, o en hoja acostada); las que no caben se reparten con `mosaico()` en hojas A1, A2… `src/molde/pdfMolde.ts` dibuja cada página en canvas a 200 ppp (portada con cuadro de 5 cm, índice de piezas e instrucciones; en las hojas unibles: línea punteada, medios rombos, "Recorta aquí y pega sobre…") y `src/molde/pdf.ts` escribe el PDF (JPEG por página, MediaBox exacta, sin dependencias). Papel carta, A4 o plotter (una hoja con todo).
    - `Resultado.piezas`: caja de cada stack de FreeSewing (tamaño de `pattern.stacks`, posición del `translate` del grupo en el SVG). Cada pieza se aísla ocultando los demás stacks con CSS.
    - Textos sueltos de FreeSewing (`foldHere`, con relleno `&#160;`) y claves de un diseño base (`simon:` en simone) se traducen con `_piezas.json`; hay test.
    - Pantalla del molde en 4 pasos sobre una cinta métrica (talla → estilo → margen → imprimir), con nota didáctica en cada uno. Tallas, línea, margen y papel son radios con forma de botón (el input invisible va encima, `z-index: 1`). La mesa (`.tapete`) muestra el papel; la "aguja que cose" (`.costura`) corre mientras se dibuja o se arma el PDF. Movimiento del sitio al final de `base.css` (entrada de página, tarjetas del catálogo en cascada con `--i`, etiqueta que se mece desde el ojal); todo se apaga con `prefers-reduced-motion`.
    - Descarga del SVG 1:1 (`<slug>-<talla>.svg`).
    - Escalado: `Ajustes.tallas` usa `sample` de FreeSewing (`type: 'models'`); `colorearTallas()` marca cada grupo `part` repetido con `talla-N` y `COLORES_TALLAS` (la principal en tinta).
    - E2E: `window.print` se reemplaza con `addInitScript` y se revisa el iframe `.impresion`.
  - **2e (paso a paso en español): aprobada por la usuaria (2026-12-05).** Después pidió mostrar la guía en inglés cuando no hay traducción.
    - Pestaña `#/catalogo/:slug/pasos` (`src/components/PasoAPaso.tsx`, lazy): lista de corte para todos los diseños (`Resultado.corte` en `motor.ts`, desde el `cutlist` de FreeSewing: cantidad, tela, al doblez, en espejo, al sesgo, al hilo; con opciones por defecto y talla M) y pasos que se marcan (progreso en `localStorage`, clave `confeccia:pasos:<slug>`). Sin traducción: la guía original en inglés (`catalog/pasos-en/<slug>.md`, copiada tal cual del monorepo, 43 diseños; `idioma: 'en'`, `lang="en"`). Sin guía en FreeSewing (15 diseños): aviso y enlace al diseño.
    - 15 traducciones es-CO hechas en el repo (`catalog/pasos-es/<slug>.md`), marcadas "por revisar" (`revisado: false`); los errores de la fuente van en `<!-- revisar: … -->` y salen como dudas. Fuente: `markdown/org/docs/designs/<slug>/instructions/en.md` del monorepo de FreeSewing (MIT) en el commit `8a8de5a` (`COMMIT` en `scripts/pasos.ts`; no hay tag v4.10.2), clon sparse en `tmp/fs-docs`. Los `es.md` de FreeSewing no se usan (traducción automática pobre).
    - `npm run pasos` (`scripts/pasos.ts`): md → `src/catalog/pasos/<slug>.json` con HTML propio (todo escapado, lista corta de etiquetas; notas `<Note>/<Tip>/<Warning>` → `aside.nota-paso`). `--check` corre en CI. Imágenes: `PYTHONIOENCODING=utf8 python scripts/pasos-imagenes.py` copia solo las usadas a `public/catalog/pasos/<slug>/` (WebP ≤ 1000 px; SVG tal cual).
  - **2f (molde propio del vestido de baño): aprobada por la usuaria (2026-12-05).**
    - `src/molde/propios/vestido-bano-enterizo.ts`: diseño FreeSewing v4 propio (MIT, `export default`). Partes: base oculta (puntos de delantero `f*` y espalda `e*`, cintura en y = 0), delantero y espalda al doblez, forro de entrepierna (fondo del delantero + espalda reflejada) y tirantes (o tiras del halter). Opciones `escote`/`tirante`/`espalda`/`pierna` = `OPCIONES` del plano de la 2b, más `xStretch`, `yStretch`, `crotchWidth`, `strapLength`. Costados y entrepierna miden igual adelante y atrás (hay test).
    - Preset con `molde: true` (campo nuevo de `Preset`); `cargadores()` importa los propios desde `./propios/<slug>.ts` y el worker toma `m.default`. Textos en `catalog/i18n-es/vestido-bano-enterizo.json`.
    - Paso a paso escrito en el repo (`catalog/pasos-es/vestido-bano-enterizo.md`, frontmatter `source: propio` → `propio: true`, aviso y atribución propios).
  - **2g (plantillas por tipo de prenda): aprobada por la usuaria (2026-12-05).**
    - Datos en `catalog/plantillas/<id>.json` (13: una por tipo de prenda; `pantalon` cubre también `short` y `generica` los tipos que no son prenda). Esquema zod en `shared/schemas/plantilla.ts`: puntos de medida (código, cómo medir, tolerancia ±cm), especificaciones (mismos límites que `FichaDoc.specs`), operaciones con máquina, avíos (`cantidad: null` = según molde) y consumo base de referencia en talla M. Todas `revisado: false` (las revisa la modista en la Fase 3).
    - La pestaña Ficha la muestra en solo lectura (`src/components/PlantillaTipo.tsx`, lazy). La 2h la usa para llenar la ficha.
    - Test `tests/catalog/plantillas.test.ts`: cada tipo del catálogo está en exactamente una plantilla.
  - **2h (crear ficha desde el preset): aprobada por la usuaria (2026-12-06).**
    - Pestaña Ficha → "Crear ficha con este diseño" (`src/components/CrearFicha.tsx`, lazy): talla del molde, molde del Worker con las **mismas opciones del plano** (el estado del plano paramétrico vive en `PresetDetalle`), `fichaDesdePreset()` (`src/ficha/desdePreset.ts`, puro, probado en Node) → `POST /api/sheets` con `{ doc }` → plano SVG → PNG (`svgAPng` en `src/lib/imagen.ts`) a la ranura `plano` → editor.
    - Reglas: tipo de prenda = plantilla; línea = `plantilla.linea` + público ("Beachwear - Femenino"); descripción = nombre + descripción del preset + opciones elegidas; especificaciones = callouts del plano + las de la plantilla cuya zona el plano no nombra (máx. 12); tallas y colores de la marca; corte del molde; consumo = área de las cajas de las piezas × cantidad (× 2 al doblez) ÷ ancho de la plantilla ÷ 85 % de aprovechamiento, redondeado a 5 cm (`consumoDesdeMolde`); puntos de medida, operaciones y avíos de la plantilla.
    - `FichaDoc` ganó campos opcionales: `origen` (preset, nombre, talla, opciones), `procedencia` (campo → `preset|regla|marca|molde|plantilla|usuaria`; editar en el editor lo pasa a `usuaria`), `corte`, `consumo`, `puntosMedida`, `operaciones`, `avios`. El editor los muestra (etiquetas de procedencia y "Corte, consumo y confección") pero **aún no van al Excel** (hojas adicionales, Fase 3).
    - Marca: `brand.datos` (jsonb, migración `0002`; esquema `shared/schemas/marca.ts`: responsable, colección, tallas ≤ 7, colores ≤ 3). Se piden una vez, en la primera ficha desde un preset. **Aplicar la migración en Neon:** `npm run db:migrate`.
    - E2E en `e2e/ficha.spec.ts`: buscar → cambiar escote → crear → datos de la marca → ficha llena → editar marca "editado" → xlsx con plano y especificaciones; la segunda ficha ya no pide la marca.
  - **2i (proyecto: molde + ficha, variantes y mis datos): aprobada por la usuaria (2026-12-06).**
    - Proyecto = ficha con `origen` (sin tabla nueva; la tabla `project` con estados queda para la Fase 6). `origen` ganó `linea` y `medidas` (mm, máx. 60): las medidas propias se guardan en la ficha, aisladas por `owner_id`, y nunca van a Gemini.
    - `#/fichas/:id/molde` (`src/pages/ProyectoMolde.tsx`): el `Molde` abre con la talla, medidas y opciones del proyecto (`inicial`) y "Guardar en la ficha" (`guardar`) corre `actualizarFicha()` (`src/ficha/desdePreset.ts`): recalcula descripción, especificaciones, corte y consumo salvo los campos con procedencia `usuaria`, y vuelve a subir el plano paramétrico salvo que la usuaria haya subido el suyo.
    - Editor: panel "Proyecto: molde y ficha", "Duplicar para una variante" (`POST /api/sheets/:id/duplicate`, copia imágenes, número + " (copia)") y "Borrar ficha" (`DELETE /api/sheets/:id`, historial e imágenes en cascada).
    - Mis datos (`#/mis-datos`, `src/pages/MisDatos.tsx`, `server/mis-datos.ts`): `GET /api/me/export` descarga un JSON con cuenta, marca, fichas, versiones e imágenes (base64); `DELETE /api/me` con `{confirmar: 'BORRAR'}` borra la cuenta y todo en cascada. Sin migración nueva.
    - En la página del diseño, las opciones viven en `PresetDetalle` y las comparten el molde (`inicial` + `alCambiar`), el plano paramétrico (`opcionesPlano`) y "Crear ficha": cambiar el escote en una pestaña se ve en las otras.
  - **Paso a paso más cómodo (pedido de la usuaria, 2026-12-05):** un paso abierto a la vez (el primero sin hacer), sobre un "hilo" de puntadas; el botón redondo con el número marca el paso y "Listo, siguiente paso" lo marca y abre el siguiente. Índice lateral fijo en escritorio (≥ 1024 px), progreso fijo arriba, lista de corte y notas plegables. Abrir/cerrar con `grid-template-rows` y `inert` en lo cerrado.
  - **Volver al catálogo:** `src/catalog/memoria.ts` guarda en `sessionStorage` la búsqueda y el último patrón abierto; el botón dice a qué búsqueda vuelve y el catálogo resalta (`data-visto`) el patrón del que se viene.
  - **2c (molde en pantalla): aprobada por la usuaria (2026-12-05).**
    - `src/molde/motor.ts` (puro, probado en Node): dibuja con FreeSewing v4, traduce las claves de texto del SVG (`onyx:front`, `plugin-annotations:cut`), pone estilo propio y devuelve opciones visibles con su grupo y título en español (los `menu` pueden ser funciones).
    - `src/molde/worker.ts` (Web Worker, `worker.format: 'es'` en vite.config para que cada diseño sea un chunk) + `useMolde.ts`. Cargadores generados por `npm run catalog` en `src/molde/disenos.gen.ts`.
    - Traducciones es-CO hechas en el repo (no Gemini): `catalog/i18n-es/<slug>.json` (misma forma que el `en.json` del diseño; hay test), `plugin-annotations.json`, `_piezas.json` (nombres sueltos) y `_opciones.json` (generado: une las opciones de todos, porque muchas se heredan del diseño base).
    - Tallas: `src/molde/tallas.ts` con `@freesewing/models` (ahora dependencia de producción). El número de FreeSewing es el contorno de cuello: la UI rotula por busto/pecho, cintura y cadera. Solo tallas estándar XS–3XL (pedido de la usuaria; los juegos de muestra sueltos repetían medidas y se quitaron): equivalencia aproximada, cada letra usa el juego de muestra más cercano al centro de busto/pecho; otras tallas = medidas propias; la tabla propia de la marca va en la Fase 3. Medidas propias solo en memoria (no se guardan ni se envían).
    - Pestañas `#/catalogo/:slug/molde` y `/ficha` (`src/pages/PresetDetalle.tsx`, `src/components/Molde.tsx`).
    - 1d: `src/styles/tokens.css` (claro/oscuro) y `base.css` (fuentes auto-hospedadas, `.tapete`, `.pieza` kraft con borde dentado, `.btn-etiqueta` con ojal, `.campo`, `.tabla` densa/cómoda). Contraste AA medido en `tests/design/contrast.test.ts`.
    - 1e: shell TS (`src/main.tsx`, `src/Shell.tsx`) con rutas por hash (`#/` catálogo del prototipo, `#/fichas`, `#/fichas/:id`), i18next y Better Auth en el cliente (Auth0 eliminado). Fichas en `server/sheets.ts` (autoguardado con `rev` + `sheet_version`, imágenes en `sheet_image`, export `GET /api/sheets/:id/export`). Esquema en `shared/schemas/ficha.ts`. Migración `0001`.
    - API local: plugin de Vite `server/dev-api.ts` (dev y preview). Sin `DATABASE_URL` usa PGlite en `.pglite/`. Con `NODE_ENV=test` (solo `scripts/e2e-server.ts`): PGlite en memoria y `POST /api/test/session`. Hay test que impide importarlo desde producción.
    - Bundle inicial ≈ 104 KB gzip. E2E `e2e/ficha.spec.ts`: crear → guardar → reabrir → descargar xlsx y verificar celdas, en móvil y escritorio.
    - Pendiente conocido: los avisos de texto que no cabe aún no llegan a la UI; el PDF no existe todavía (el aviso de Google Sheets no lo menciona).
- **Fase 3 reordenada "Ficha casi sola" (PLAN.md §7.4): aprobada el 2026-12-06.** Rama `fase-3` (desde `fase-2`), subfases 3a–3e con punto de control: interfaz general, molde, ficha y plano vivos (lupas), ficha desde una foto con Gemini, menos datos que escribir.
  - **3a (interfaz general): aprobada por la usuaria (2026-12-06).**
    - Cabecera fija y delgada (`--alto-cabecera`, que usan los demás elementos pegajosos). Menú de cuenta con `popover` nativo (`Cuenta` en `src/Shell.tsx`: inicial, nombre, Mis datos, Salir); sin sesión, botón "Entrar". En móvil (< 720 px) la misma `nav` baja a una barra fija con iconos y el cuerpo deja espacio abajo.
    - Catálogo: buscador redondo con lupa (la etiqueta queda oculta y la ayuda pasa al placeholder), tipos de prenda como chips (8 y "+N más"; en móvil, una fila que se desliza), Para/Tela/Dificultad (Fácil, Hasta intermedia) plegables con contador. Tarjetas en 2 columnas en móvil, etiquetas "Molde" y "Plano" prendidas en la lámina y dificultad como puntadas.
    - "Mis fichas" vacía invita a elegir un diseño del catálogo.
  - **3b (molde rediseñado): aprobada por la usuaria (2026-12-06).**
    - `Molde.tsx`: los 4 pasos (Talla, Diseño, Margen de costura, Imprimir) están **siempre a la vista** con su control principal (pedido de la usuaria: "todo desplegable" no era práctico). Lo secundario se abre con un botón, de a uno: "Medidas de una clienta" y "Ver varias tallas (escalado)" (`herramienta`), los grupos de opciones como pestañas (`role="tab"`, por defecto Estilo, punto si hay cambios) y "Cómo armarlo". La cinta métrica va en `.paso::before` para que siga al desplazar. Escritorio: panel de pasos fijo con su propio scroll y visor fijo de alto completo. Móvil: el visor queda fijo arriba (32vh) y la lista de piezas se oculta.
    - Miniaturas de opciones: `miniaturaOpcion()` en `vestido-bano.ts` (plano sin números, recortado al frente o a la espalda con el `viewBox`); las usan el molde y la pestaña Ficha y plano.
    - Ajustes pedidos después (2026-12-06): página de 1440 px con panel `clamp(380px, 34vw, 500px)`; al cambiar de pestaña de opciones el contenido entra desde ese lado (`--dir`, `hoja-entra`); **vista previa de la impresión** (`VistaHojas` en `Molde.tsx`: cada hoja en miniatura con su trozo del SVG recortado por CSS, la portada con el cuadro de prueba y las hojas unibles con su etiqueta). Sin parpadeo al cargar: la mesa se mide en un layout effect antes de pintar, el molde no se dibuja sin medida, "Ajustar" encaja ancho y alto (sin barra de desplazamiento que cambie el ancho) y `scrollbar-gutter: stable`.
    - Pestaña Ficha y plano: "mesa" con el plano y su leyenda (plegable en celular) a la izquierda y, a la derecha, el panel fijo "Configura tu ficha" con las opciones en tarjetas con dibujo (`OpcionesPlano`), la talla en botones y el botón de crear pegado abajo. Debajo, "Lo que pide y trae la ficha": medidas que pide (chips) y la plantilla del tipo de prenda.
    - Opciones: las del vestido de baño (`OPCIONES` del plano) son tarjetas con la miniatura del plano con esa opción (frente o espalda, `planoVestidoBano`); listas de ≤ 4 valores, botones; deslizadores uno por fila con el valor a la derecha.
    - E2E: la primera espera del molde es de 20 s (el diseño se carga en el Worker; con varias pruebas en paralelo pasa de 5 s).
  - **3c (ficha y plano vivos): aprobada por la usuaria (2026-12-06).**
    - Plano compuesto: `FichaDoc.croquis` (`callouts` {n = número de la especificación, x, y = punto en la prenda, lx, ly = número}, `lupas` A–C {x, y, r, texto ≤ 140}; todo de 0 a 1 sobre el dibujo). Ranura nueva **`plano.base`** (`slotGuardado`): el dibujo limpio; no va al Excel (`fichaToFill` sigue con `imageSlot`). El PNG compuesto va a `plano` (E7:L7).
    - `src/ficha/componer.ts`: `disposicion()` (pura, probada) y `componerPlano()` (canvas, 1600 × 1280 ≈ la proporción de E7:L7): dibujo ajustado, números con línea y punto, zona de cada lupa punteada con su letra y, a la derecha, la vista ampliada en círculo con su texto.
    - `src/components/CompositorPlano.tsx` (lazy): números, puntos y lupas son botones que se arrastran (pointer capture) o se mueven con las flechas (Mayús = paso largo); tirador para el tamaño de la lupa. En la lista de especificaciones, el círculo con el número pone o quita ese número del plano; al borrar una especificación los números siguientes bajan.
    - `FichaEditor`: cuando cambian el croquis o el número de especificaciones, a los 1,2 s rearma y sube `plano` (fichas viejas sin `plano.base`: copia el `plano` como base la primera vez). Subir un dibujo propio lo guarda en las dos ranuras y vacía el croquis.
    - Crear ficha y el molde del proyecto suben el plano sin números (`planoVestidoBano(o, { marcas: false })`, `croquisDe()`) como base y el compuesto; los diseños de FreeSewing con plano también. `actualizarFicha` recalcula `croquis` salvo si la usuaria lo movió (conserva las lupas).
    - Medidor "Tu ficha está al N %" (`src/ficha/avance.ts`, puro, probado): 14 puntos; cada uno que falta es un botón que lleva al campo (`id="f-…"`). Vista previa de la hoja (`src/components/HojaA4.tsx`): A1:L18 en pequeño, zonas vacías punteadas, cada zona lleva a su campo. En ≥ 1200 px van en una columna fija a la derecha (la página del editor se ensancha a 1440 px); en las demás, arriba y la hoja plegada.
    - E2E `e2e/plano.spec.ts`: medidor → campo, hoja, mover números (puntero y teclado), quitar uno, lupa con texto, PNG del Excel de 1600 × 1280.
  - **3d (ficha desde una foto con Gemini): hecha, falta aprobación.**
    - `#/fichas/foto` (`src/pages/FichaDesdeFoto.tsx`, lazy; botón "Ficha desde una foto" en Mis fichas): foto o boceto → `reencodar` → colores HEX **sin IA** (`src/ficha/colores.ts`, k-medias puro sin el fondo de los bordes ni lo casi blanco, máx. 3). La IA es opcional: aviso del tier gratuito + casilla "no aparece ninguna clienta ni su cara" (PLAN §10 fila 12); sin marcarla el botón no se activa.
    - `POST /api/ai/foto` (`server/ai-foto.ts`): `requireUser` → cabecera `x-confirmo-prenda: si` (si no, 400 `sin_confirmar`) → `x-colores` (≤ 3 HEX) → imagen cruda ≤ 4 MB olfateada con `imageInfo` (415) → `aiEnv()` (503 `ai_not_configured`) → `consume('ai')` → `generateContent` con `GEMINI_MODEL_PRO`, `responseJsonSchema` y una instrucción de sistema que dice que la imagen es DATO. Rota keys solo ante 429; todas en 429 → 429 `ai_quota`. La respuesta se valida con zod (`ai_invalid` si no). El prompt lleva solo la imagen, el catálogo (`shared/catalogo-ia.gen.ts`, generado por `npm run catalog`: slug, nombre, tipo) y los HEX.
    - Esquema `shared/schemas/analisis.ts` (fuente del JSON Schema para Gemini, `io: 'input'`): tipo y preset (`ninguno` → null) en enum, opciones del vestido de baño, descripción, specs ≤ 10 con `punto` [y, x], lupas ≤ 3 con `box_2d`, `nombresColores` en el orden de los HEX. Textos y listas largas se recortan, no se rechazan.
    - Revisión: cada sugerencia es una casilla y se ve sobre la foto (alfileres numerados y círculos de tiza para las lupas); tipo y diseño parecido en selects (prellenados por la IA). `fichaDesdeFoto()` (`src/ficha/desdeFoto.ts`, puro): con diseño usa `fichaDesdePreset` (proyecto con molde); sin diseño, la plantilla del tipo. La foto va a `plano.base` y el compuesto a `plano`; `croquisDeIa()` pasa coordenadas 0–1000 al croquis. Colores → variantes (`color` = nombre de la IA, `codigo` = HEX).
    - Procedencia nueva **`ia`** ("sugerido por la IA") con botón "Aceptar" en el editor (→ `usuaria`; corregir el campo también). `actualizarFicha` no pisa lo `ia`; la foto queda con `plano: 'usuaria'`, así el molde del proyecto no la reemplaza. En el editor los campos del encabezado son `div.campo` con `label htmlFor` (un botón dentro de un `label` le roba la etiqueta al campo).
    - Tests: `tests/server/api.test.ts` (Gemini simulado: confirmación, tipos, recorte, rotación 429, esquema), `tests/ficha/desde-foto.test.ts`, E2E `e2e/foto.spec.ts` (`page.route` simula `/api/ai/foto`; también el camino sin IA).
- **Falta configuración de la usuaria para probar el login real en el preview**: además de lo de 1c, `BETTER_AUTH_URL` = URL del preview o del dominio, y esa URL + `/api/auth/callback/google` en el cliente OAuth de Google.
- El prototipo v1 (`src/*.jsx`) sigue en pie y se reemplaza por partes.

## Comandos
- `npm ci` · `npm run dev` (con la API local) · `npm run build` · `npm run lint` · `npm run typecheck` · `npm test` (vitest) · `npm run e2e` (Playwright, 390×844 y 1440×900)
- `npm run check:secrets`: busca keys en `dist/` y en los archivos versionados; debe dar 0.
- `node scripts/make-fixture.ts`: regenera `server/templates/formato-taller.xlsx` (la plantilla de la app) desde `reference/Ficha_tecnica_vestido_de_bano.xlsx`: anonimiza datos, no estructura, y tiene chequeo de fugas.
- `node scripts/overflow-report.ts <xlsx…>`: tabla de celdas del mapping donde el texto no cabe (mismo criterio que el aviso del exportador).
- `python scripts/verify-xlsx.py <xlsx…>`: relectura con openpyxl.
- `node scripts/render-compare.mjs tmp/export/*.xlsx`: LibreOffice → PDF → PNG comparado con `tests/visual/` (tolerancia 1 %). `UPDATE_BASELINE=1` regenera las referencias. Solo corre en CI (LibreOffice 24.2 fijado por la imagen ubuntu-24.04). Las referencias se crean con la primera captura aprobada del artefacto `capturas-libreoffice`.
- `npm run catalog`: regenera el catálogo (presets, miniaturas, plano propio y reporte de cobertura). Con `-- --check` solo verifica que lo versionado esté al día.
- `npm run pasos`: regenera el paso a paso desde `catalog/pasos-es/` (y `catalog/pasos-en/` para lo no traducido) (con `-- --check` solo verifica). Las imágenes, con `scripts/pasos-imagenes.py` (necesita `tmp/fs-docs`).
- `npm run planos`: regenera los planos de FreeSewing (necesita `tmp/freesewing-react/`, ver arriba). Después, `npm run catalog`.
- `npm run db:generate`: crea la migración SQL desde `server/db/schema.ts`, sin conexión. `npm run db:migrate` la aplica en la base de `DATABASE_URL`, que lee de `.env` y `.env.local` (este último gana).

## Notas técnicas del backend (1c)
- Toda ruta nueva va en `server/app.ts` (no crear más archivos en `api/`). Con datos: `requireUser()` → `consume()` (si escribe) → `parseJson(req, esquemaZod)` → consulta con `eq(tabla.ownerId, user.id)`.
- Las variables de entorno se validan por grupo y bajo demanda (`server/env.ts`). Los errores dan los nombres de las variables, nunca sus valores.
- Neon usa `Pool` (WebSocket) porque Better Auth necesita transacciones y el driver HTTP no las tiene.
- Una sola marca por usuaria (índice único en `brand.owner_id`, con upsert).

## Notas técnicas del export (1b)
- Imágenes con `oneCellAnchor` + `xdr:ext` absoluto (la proporción no depende de las columnas). Los medios nuevos se llaman `imageN.ext`, porque ExcelJS ignora nombres con `_`.
- JSZip siempre con `createFolders: false` (sin entradas de carpeta).
- Node corre `.ts` con strip-only: nada de parameter properties ni enums (`erasableSyntaxOnly`).
- FreeSewing 4 importa `@freesewing/i18n`, `config` y `plugin-transform` sin declararlos: están instalados explícitamente.
- Plantilla de la app = ficha real anonimizada, con A4 ajustada a 1 página, ajuste de texto en las variantes 2 y 3 y fila 18 a 69,95 pt. La `plantillas fichas.xlsx` original (sin pageSetup) ya no se usa.
- El export vacía los `<si>` sin referencias y reescribe `docProps`/autores de comentarios: esas partes ya no son byte-idénticas (el test lo refleja).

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
