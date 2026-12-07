# Revisión de UI/UX y accesibilidad de ConfeccIA

Recorrido "antes" del 2026-12-07 sobre la rama `fase-4` (commit `f9d9fe2`). **Aplicado completo el 2026-12-07 en la rama `revision-ui`** (un commit por paso; resultado en `docs/ui-review/despues/resumen.md`, `docs/ui-review/despues/lighthouse.md` y PLAN.md §7.8). Lo que sigue es el diagnóstico tal como se aprobó.

## 1. Resumen

La base es buena:
- No hay desborde horizontal en 390 px, 1440 px ni con zoom al 200 %.
- El foco visible es claro (3 px, color tiza).
- `prefers-reduced-motion` se respeta.
- El texto normal pasa AA en claro y oscuro (lo mide `tests/design/contrast.test.ts`).
- Lighthouse da 100 en accesibilidad en las 4 rutas medidas.

Ese 100 no significa que la app sea accesible. axe y Lighthouse detectan una parte de los problemas; el resto sale del recorrido a mano.

Lo más importante, en orden:

1. **Un guardado que falla puede perder trabajo** (E-01, crítica). El aviso dice "Se reintentará con el próximo cambio", pero no hay botón para reintentar ni aviso al cerrar la pestaña.
2. **Una usuaria nueva no sabe por dónde empezar** (U-01, F-01):
   - "Mis fichas" vacía dice a la vez "Aún no tienes fichas" y "Ninguna ficha coincide con esa búsqueda", y muestra dos botones principales.
   - Los datos de la marca se piden en mitad de "Crear ficha", en el panel angosto.
   - Mis costos usa palabras de contador: ARL, art. 114-1 ET, depreciación, CIF.
3. **El editor en el celular es una sola página de unas 11 pantallas** con 187 controles (E-02). Descargar Excel o PDF queda al final, debajo de Costos y Compartir. Lo del día a día y lo avanzado están mezclados.
4. **Las tablas de Materiales, Procesos y Costos no caben en el celular** (H-01): selects cortados ("Licr", "Filetea") y notas recortadas.
5. **Accesibilidad WCAG 2.2 AA**:
   - Todas las páginas se llaman "ConfeccIA" (2.4.2).
   - No hay enlace para saltar al contenido: 33 Tab para llegar al primer diseño (2.4.1).
   - Los bordes de los campos tienen 2,1:1 de contraste (1.4.11).
   - La dificultad se muestra solo con color (1.4.1).
   - Hay objetivos táctiles de 16 a 38 px (2.5.8).
   - El proyector deja escapar el foco (2.4.3).
   - Varias cosas solo se pueden arrastrar (2.5.7).
   - El error de una medida no dice cuál campo falló (3.3.1).
6. **Texto chico**:
   - `--t-xs` mide 12,8 px y `--t-s` 14,4 px.
   - En el celular hay 1033 textos de menos de 14 px y 240 párrafos o listas de menos de 16 px.

**Conteo**: 58 hallazgos: 1 crítico, 16 altos, 30 medios y 11 bajos (sección 8).

## 2. Cómo se midió

**Recorrido automático**: `scripts/ui-review/recorrido.spec.ts`, con Playwright y `@axe-core/playwright`.
- Recorre 43 pantallas y estados en 5 configuraciones: móvil 390 × 844, escritorio 1440 × 900, las dos en oscuro, y zoom al 200 % (720 × 450 a doble densidad).
- Usa el servidor de pruebas: PGlite en memoria con sesión sembrada. La base de Neon no se toca.
- Las respuestas de la IA y los errores del servidor están simulados.
- axe corre con las etiquetas `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` y `wcag22aa`.
- Medidas propias en cada pantalla:
  - título del documento y desborde horizontal;
  - número de controles;
  - objetivos de menos de 24 y de 44 px;
  - textos de menos de 14 px, y `p`/`li`/`dd` de menos de 16 px.

**Lighthouse 12, móvil**: catálogo, diseño (Ficha y plano), paso a paso y Mis fichas.

**Contrastes**: calculados con la fórmula de WCAG sobre los tokens de `src/styles/tokens.css`.

**Teclado**: recorrido con Tab y Esc en catálogo, molde, proyector, menú de cuenta y editor.

**Resultados**:
- Capturas en `docs/ui-review/antes/<proyecto>/<pantalla>.jpg`: página completa en claro (móvil y escritorio); solo la ventana en oscuro y con zoom.
- Datos crudos en `datos-*.json`.
- Resumen por pantalla y por regla de axe en [docs/ui-review/antes/resumen.md](docs/ui-review/antes/resumen.md).
- Informes de Lighthouse en `docs/ui-review/antes/lighthouse/`.

Para repetirlo:

```powershell
$env:UI_FASE='antes'; npx playwright test -c scripts/ui-review/playwright.config.ts
```

```powershell
node scripts/ui-review/resumen.ts antes
```

**Notas sobre las capturas**:
- En las capturas de página completa del celular, la cabecera fija aparece en mitad de la página. Es cosa de la captura, no un error.
- La primera pasada del estado d02 (lista con error) salió mal porque la simulación no se aplicó. Se rehízo con la página recargada. La app sí muestra el error.

### Totales "antes"

axe, por nodos:

| Proyecto | Críticas | Serias | < 24 px | < 44 px | Texto < 14 px | Cuerpo < 16 px | Desborde |
|---|---|---|---|---|---|---|---|
| móvil | 0 | 9 | 142 | 690 | 1033 | 240 | 0 |
| móvil oscuro | 0 | 10 | 142 | 690 | 1033 | 240 | 0 |
| escritorio | 0 | 36 | 142 | 1276 | 945 | 256 | 0 |
| escritorio oscuro | 0 | 44 | 142 | 1276 | 945 | 256 | 0 |
| zoom 200 % | 0 | 8 | 143 | 1234 | 939 | 235 | 0 |

Reglas de axe que fallan, todas "serias":

| Regla | Nodos | Dónde |
|---|---|---|
| `target-size` | 57 | Editor: botones de la hoja en miniatura (16 px de alto), casillas de 20 px, campos decimales pegados |
| `scrollable-region-focusable` | 28 | `.vista-hojas-fila` (vista previa de la impresión) y `.tabla-desliza` (tablas) |
| `label-content-name-mismatch` | 13 | `.hoja-specs`, `.hoja-tallas` (hoja en miniatura) y `.diseno-elegido` (foto) |
| `color-contrast` | 9 | `.falta-precio` en oscuro (Materiales y Costos) |

Lighthouse móvil:

| Ruta | Rendimiento | Accesibilidad | Buenas prácticas | LCP | Elemento LCP |
|---|---|---|---|---|---|
| Catálogo | 91 | 100 | 100 | 3,4 s | La primera lámina, cargada con `loading="lazy"` |
| Diseño, Ficha y plano | **89** | 100 | 100 | 3,7 s | El plano, un SVG que arma el JS |
| Paso a paso | 90 | 100 | 100 | 3,1 s | `h1` (FCP 2,5 s), CLS 0,07 |
| Mis fichas | 95 | 100 | 100 | 2,4 s | `h1` |

En las cuatro rutas, el CSS bloquea la primera pintura unos 310 ms. La meta del brief es rendimiento ≥ 90 y accesibilidad ≥ 95: falta el diseño (89).

## 3. Inventario de pantallas

"Controles" es la cantidad de elementos interactivos en el móvil. Ayuda a ver la sobrecarga.

| ID | Pantalla y estado | Ruta | Sesión | Controles |
|---|---|---|---|---|
| a01 | Catálogo | `#/` | no | 109 |
| a02 | Catálogo con búsqueda | `#/` | no | 22 |
| a03 | Búsqueda sin resultados | `#/` | no | 16 |
| a04 | Diseño (abre en Molde) | `#/catalogo/vestido-bano-enterizo` | no | 55 |
| a05 | Ficha y plano | `…/ficha` | no | 30 |
| a06 | Molde de un diseño propio | `…/molde` | no | 55 |
| a07 | Molde de FreeSewing (Aaron) | `#/catalogo/aaron/molde` | no | 51 |
| a08 | Tizada | pestaña Tizada del molde | no | 62 |
| a09 | Proyector | "Proyectar en la mesa" | no | 58 |
| a10 | Paso a paso en español | `…/pasos` | no | 31 |
| a11 | Paso a paso en inglés (Simone) | `#/catalogo/simone/pasos` | no | 16 |
| a12 | Mis fichas sin sesión: pide entrar | `#/fichas` | no | 5 |
| a13 | Revisión con la modista | `#/revision` | no | 20 |
| a14 | Ruta que no existe | `#/no-existe` | no | 16 |
| b01 | Mis fichas vacía (primer uso) | `#/fichas` | sí | 8 |
| b02 | Menú de cuenta abierto | cabecera | sí | 12 |
| b03 | Mis costos | `#/mis-costos` | sí | 147 |
| b04 | Mis datos | `#/mis-datos` | sí | 7 |
| b05 | Ficha y plano con sesión | `…/ficha` | sí | 37 |
| b06 | Datos de la marca (primera ficha) | `…/ficha`, "Crear ficha" | sí | 35 |
| b07 | Editor de una ficha creada desde un diseño | `#/fichas/:id` | sí | 187 |
| b08 | Editor, hoja Materiales | `#/fichas/:id` | sí | 187 |
| b09 | Editor, hoja Procesos | `#/fichas/:id` | sí | 207 |
| b10 | Editor, hoja Costos | `#/fichas/:id` | sí | 147 |
| b11 | Editor, Cotización | `#/fichas/:id` | sí | 147 |
| b12 | Editor, Compras | `#/fichas/:id` | sí | 140 |
| b13 | Editor, Orden de corte | `#/fichas/:id` | sí | 140 |
| b14 | Molde del proyecto | `#/fichas/:id/molde` | sí | 28 |
| b15 | Editor de una ficha en blanco | `#/fichas/:id` | sí | 98 |
| b16 | Mis fichas con fichas | `#/fichas` | sí | 8 |
| c01 | Ficha desde una foto, vacía | `#/fichas/foto` | sí | 6 |
| c02 | Foto cargada, con colores | `#/fichas/foto` | sí | 10 |
| c03 | Sugerencias de la IA | `#/fichas/foto` | sí | 15 |
| c04 | Diálogo "elegir diseño parecido" | `#/fichas/foto` | sí | 22 |
| c05 | Clientas vacía | `#/clientas` | sí | 10 |
| c06 | Nueva clienta | `#/clientas` | sí | 52 |
| c07 | Clienta con una medida inválida | `#/clientas` | sí | 52 |
| c08 | Clienta guardada | `#/clientas` | sí | 55 |
| d01 | Mis fichas cargando | `#/fichas` | sí | 6 |
| d02 | Mis fichas con error del servidor | `#/fichas` | sí | 8 |
| d03 | Ficha que no existe | `#/fichas/no-existe` | sí | 4 |
| d04 | Editor: el guardado falla | `#/fichas/:id` | sí | 95 |
| d05 | Foto: la IA no está disponible | `#/fichas/foto` | sí | 10 |

En b08 a b13 la captura es de la sección. El conteo de controles es de toda la página del editor con esa pestaña abierta.

### Lo que pedía el brief y no existe en la app nueva

- **Páginas "brief", "importador", "workspace", "ajustes" y una página propia de inicio de sesión.**
  - El importador de Excel solo existe en el prototipo v1 (`#/prototipo`, sin enlace).
  - "Entrar" va directo a Google y vuelve a la misma página (`callbackURL`).
  - Los ajustes están repartidos: Mis costos, Clientas y tallas, Mis datos, y la marca dentro de "Crear ficha".
  - La propuesta U-01 los junta en un asistente y en una página "Mi taller".
- **Prueba con 3 personas.** No la puedo hacer yo. En la sección 9 dejo el protocolo para que la hagas tú, y `docs/ui-review/usuarias.md` se llena con lo que salga. No voy a inventar resultados.

## 4. Sistema de diseño

La dirección "tapete de corte" (PLAN.md §9) se mantiene: mesa verde, papel crudo, tinta, alfiler rojo y tiza azul. Lo que sigue son ajustes de los tokens, no un cambio de estilo.

### S-01 · Alta · Los bordes de los campos no se ven lo suficiente (WCAG 1.4.11)

**Problema**: `--borde` (#b9ab96) mide 2,12:1 sobre la superficie y 1,97:1 sobre el fondo. En oscuro, #4a5a54 mide 2,07:1. Es el borde de campos, selects, casillas, segmentos y botones de texto: una persona con baja visión no ve dónde escribir.

**Propuesta**: separar dos tokens.
- `--borde-campo`, para controles, con al menos 3:1:
  - claro #8a7356 (el mismo de `--pieza-costura`): 4,24:1 sobre la superficie y 3,93:1 sobre el fondo;
  - oscuro #738a80: 4,08:1 y 4,75:1.
- `--borde`, para divisores decorativos: queda como está.

Agregar los pares a `tests/design/contrast.test.ts` con la meta de 3:1.

### S-02 · Alta · Texto demasiado chico (brief: cuerpo ≥ 16 px en el celular, secundario ≥ 14 px)

**Problema**:
- `--t-xs` es 0,8 rem (12,8 px) y lo usan 17 reglas: notas, etiquetas de procedencia, conteos, fechas, pies de tabla.
- `--t-s` es 0,9 rem (14,4 px) y lo usan 22.
- En el celular quedan 1033 elementos de menos de 14 px y 240 párrafos o ítems de lista de menos de 16 px.
- El caso peor es el texto de ayuda de Mis costos, del molde y de la foto, que se lee en frases largas.

**Propuesta**:
- La escala queda en 1,25, pero el piso sube:
  - `--t-xs` pasa a 0,875 rem (14 px): solo cifras de apoyo y etiquetas de una o dos palabras;
  - `--t-s` pasa a 0,9375 rem (15 px): notas cortas en escritorio;
  - todo texto corrido (`p`, `li`, `dd`, `.nota` de más de una línea) usa `--t-m` (16 px) en el celular.
- Las tablas densas de escritorio pueden quedar en 15 px.
- Los textos de 5,5 px dentro de la hoja A4 en miniatura son dibujo, no lectura: van con `aria-hidden` y la zona lleva su nombre accesible.

### S-03 · Alta · La dificultad se muestra solo con color (WCAG 1.4.1, 1.4.11)

**Problema**: las "puntadas" de dificultad de las tarjetas del catálogo son rayitas. Las hechas van en rojo y las que faltan en `--borde`: unas y otras solo se distinguen por el color, con 1,5:1 entre ellas. El texto que dice la dificultad está oculto, solo para lectores de pantalla.

**Propuesta**:
- Mostrar la palabra ("Fácil", "Intermedia", "Avanzada") al lado de las puntadas.
- Las que faltan, punteadas (forma distinta), no solo de otro color.

### S-04 · Alta · "Falta precio" sin contraste en oscuro (WCAG 1.4.3)

**Problema**: `.falta-precio`, en Materiales y Costos, no llega a 4,5:1 en oscuro (9 nodos).

**Propuesta**:
- Usar `--error` del tema oscuro (#f08a80) sobre la superficie, o el texto normal con un ícono.
- Agregar el par al test de contraste.

### S-05 · Media · Las cifras van en IBM Plex Mono con el cero tachado

**Problema**: medidas, fechas, precios y números de ficha usan Plex Mono. El cero tachado ("2026", "VB-001") se lee raro y algunas personas mayores lo confunden con un 8 o una Ø. El brief pide cifras tabulares, no monoespaciadas.

**Propuesta**:
- Cifras con `font-variant-numeric: tabular-nums` en la fuente de la interfaz. Hay que verificar que Atkinson Hyperlegible Next traiga la función `tnum`; si no, se deja Plex solo para tablas de medidas.
- Plex Mono solo para códigos (HEX y número de ficha), con `font-feature-settings: 'zero' 0`.

### S-06 · Media · El kraft se usa fuera de las tarjetas

**Problema**: PLAN §9 deja el kraft solo para las piezas (tarjetas y láminas), pero también aparece en:
- `btn-etiqueta[data-variante='kraft']`: "Ajustar el molde", "Descargar mis datos", "Cambiar boceto", "Ajustar";
- las insignias;
- el bloque `.cinta-medidas`.

Un botón kraft se confunde con una pieza del molde.

**Propuesta**:
- Los botones secundarios van en superficie con `--borde-campo` (como `.btn-texto`).
- Las insignias, en superficie con borde.
- El kraft queda en `.pieza`, las láminas del catálogo y las de Mis fichas.

### S-07 · Media · Radios y sombras sueltos

**Problema**: hay 15 radios distintos en `base.css` (2, 3, 4, 6, 8, 10, 12, 14 px, 50 % y 999 px) y 9 sombras escritas a mano. Nada dice cuándo usar cuál.

**Propuesta**: cuatro radios y dos sombras.

| Token | Valor | Uso |
|---|---|---|
| `--radio-s` | 4 px | Chips dentro de tablas, muestras de color |
| `--radio` | 8 px | Campos, tarjetas, paneles |
| `--radio-cinta` | 999 px | Botones de texto y segmentos |
| (círculo) | 50 % | Números y alfileres |
| `--sombra-pieza` | — | Una pieza sobre la mesa |
| `--sombra-flota` | — | Menú, diálogo, proyector |

El espaciado ya sigue 4/8 (`--sp-1` a `--sp-5` = 4, 8, 16, 24 y 40 px): se deja.

### S-08 · Media · Estados incompletos: desactivado y error

**Problema**:
- Desactivado es `opacity: 0.5` y nunca dice por qué. Ejemplos: "Crear ficha sin IA" hasta elegir el tipo, "Descargar" mientras se sube la paleta, "Duplicar" mientras guarda.
- No hay estilo de campo con error: `aria-invalid` no se usa en ningún lado.

**Propuesta**:
- Un botón desactivado lleva al lado una línea que dice qué falta, conectada con `aria-describedby`. Ejemplos: "Elige el tipo de prenda", "Guardando… espera un momento".
- El campo con error lleva borde `--error` de 2 px, un ícono (no solo color) y el mensaje debajo, conectado con `aria-describedby`, y `aria-invalid="true"`.

### S-09 · Media · No se puede elegir el tema

**Problema**: el tema sigue al sistema. PLAN §9 dibujaba un ◐ en la cabecera, y `data-theme` existe en `tokens.css` pero nada lo usa.

**Propuesta**:
- "Tema: Como el teléfono / Claro / Oscuro" en el menú de cuenta, y en la cabecera cuando no hay sesión.
- Se guarda en `localStorage` y se aplica antes de pintar, con un script de una línea en `index.html` para que no parpadee.

### S-10 · Baja · No se respeta `prefers-reduced-transparency`

**Problema**: el fondo del diálogo de diseños es negro al 55 %.

**Propuesta**: con `prefers-reduced-transparency: reduce`, fondo opaco (`--fondo`) en los fondos de diálogos y popovers.

## 5. Hallazgos por pantalla

Formato de cada hallazgo: severidad, evidencia (ID de captura), problema, criterio WCAG si aplica y propuesta.

### Global: cabecera, navegación y rutas

**G-01 · Alta · Todas las páginas se llaman "ConfeccIA"** (2.4.2). Evidencia: las 43 pantallas.
- **Problema**: con varias pestañas abiertas o con lector de pantalla no se sabe dónde se está. Al cambiar de ruta no se anuncia nada.
- **Propuesta**:
  - Un `useTitulo()` por página: "Mis fichas – ConfeccIA", "Ficha VB-001 – ConfeccIA", "Vestido de baño enterizo: molde – ConfeccIA".
  - Al cambiar de ruta, el foco pasa al `h1` (con `tabindex="-1"`) para que el lector lo anuncie.

**G-02 · Alta · No hay "Saltar al contenido"** (2.4.1). Evidencia: a01 en escritorio necesita 33 Tab para llegar al primer diseño.
- **Propuesta**:
  - Primer elemento de la página: enlace "Saltar al contenido", visible al recibir el foco, que lleva al `main`.
  - En el catálogo, además, "Ir a los resultados" antes de la lista de tipos de prenda.

**G-03 · Alta · Objetivos táctiles chicos** (2.5.8 pide 24 px; el brief, 44 px en el celular). En el celular hay 690 objetivos de menos de 44 px, y en el editor, revisión y foto, 142 de menos de 24 px.

| Objetivo | Tamaño |
|---|---|
| Botones de zona de la hoja en miniatura (`.hoja-zona`) | 16 px de alto |
| Casillas | 20 × 20 |
| "Otras medidas" (`summary`) | 24 px |
| Logo `a.marca` | 25 px de alto |
| Segmentos de filtro y chips "Te falta" | 36 px |
| Campos | 38 px |
| Campos decimales pegados entre sí | sin el espacio que pide 2.5.8 |

- **Propuesta**:
  - Con `@media (pointer: coarse)`, alto mínimo de 44 px para campos, selects, `summary`, segmentos, chips y botones de ícono.
  - Casillas de 24 px dentro de una etiqueta de 44 px de alto.
  - En escritorio (puntero fino), las tablas densas pueden quedar en 36 px: cumplen 2.5.8.
  - La hoja en miniatura deja de tener botones diminutos: la hoja entera es un botón que abre la vista grande, y ahí cada zona mide 44 px.

**G-04 · Alta · El proyector deja escapar el foco** (2.4.3; también "sin trampas de foco" del brief). Evidencia: a09. Con Tab, el foco sale a la página de atrás (que no se ve) 5 de cada 40 veces.
- **Propuesta**:
  - Usar `<dialog>` nativo con `showModal()`: contiene el foco, Esc cierra y devuelve el foco al botón que lo abrió.
  - Si no, poner `inert` en el resto de la página mientras está abierto.

**G-05 · Alta · Lo que se arrastra no tiene alternativa táctil** (2.5.7). Evidencia: el compositor del plano (b07), la tizada (a08) y el ajuste del molde.
- **Problema**: los números, las lupas y las piezas se mueven arrastrando o con las flechas del teclado. En un celular sin teclado solo queda arrastrar, que es difícil con temblor o con una mano.
- **Propuesta**: al tocar un número, una lupa o una pieza aparece una cruceta flotante (↑ ↓ ← →, girar, listo) de 44 px. Usa el mismo código de las flechas.

**G-06 · Media · Regiones que se deslizan sin acceso por teclado** (2.1.1). Evidencia: `.vista-hojas-fila` en a06–a09 y `.tabla-desliza` en b08–b10 (28 nodos).
- **Propuesta**: `tabindex="0"`, `role="region"` y un `aria-label` que diga qué es ("Hojas de la impresión, desliza para ver más"), con foco visible.

**G-07 · Media · El nombre accesible no coincide con lo que se ve** (2.5.3). Evidencia: `.hoja-specs` y `.hoja-tallas` (b07), `.diseno-elegido` (c03). Son 13 nodos.
- **Problema**: quien usa control por voz dice lo que ve ("Especificaciones") y no funciona.
- **Propuesta**: que el nombre empiece con el texto visible ("Especificaciones: 3 de 12, ir al campo"), o quitar el `aria-label` y dejar el texto.

**G-08 · Media · Sin avisos flotantes ni "deshacer"; la confirmación es la del navegador.**
- **Problema**:
  - Quitar una talla, una especificación, una variante, un color del degradado o un ajuste del molde es inmediato y no se puede deshacer.
  - Borrar una ficha o una clienta usa `window.confirm`: no tiene el estilo de la app, en el celular sale con el nombre del sitio y no dice qué se borra.
- **Propuesta**:
  - Una sola región de avisos (`role="status"`, `aria-live="polite"`) abajo de la pantalla: "Talla M quitada · Deshacer", 8 s, sin robar el foco.
  - Un diálogo propio (`<dialog>`) para borrar ficha o clienta: título con el nombre ("¿Borrar la ficha VB-003?"), qué se pierde, "Cancelar" con el foco y "Borrar" en rojo.
  - "Borrar todos mis datos" ya pide escribir BORRAR: se deja.

**G-09 · Media · Una ruta que no existe muestra el catálogo sin decir nada.** Evidencia: a14.
- **Propuesta**: página "No encontramos esa página" con botones a Catálogo y Mis fichas. Mismo trato para d03.

**G-10 · Media · Pestañas sin flechas y pestañas dentro de pestañas iguales.** Evidencia: a04–a09, b08–b13.
- **Problema**:
  - Las pestañas (`role="tab"`) no responden a ← →, Inicio ni Fin (patrón de pestañas de ARIA).
  - Hay pestañas dentro de pestañas que se ven igual:
    - el diseño tiene Molde / Paso a paso / Ficha y plano, y dentro Molde / Tizada;
    - el editor tiene Materiales / Procesos / Costos y Cotización / Compras / Orden de corte.
- **Propuesta**:
  - Foco que recorre las pestañas con las flechas (un solo Tab entra al grupo).
  - Primer nivel como pestañas de carpeta, apoyadas en el borde.
  - Segundo nivel como selector segmentado (`.segmentos`, que ya existe en el catálogo).

**G-11 · Media · La animación de entrada se repite en cada página y atrasa la primera pintura.** Evidencia: Lighthouse.
- **Problema**: en el paso a paso, el LCP es el `h1` (3,1 s, FCP 2,5 s). En Ficha y plano, el plano (3,7 s, rendimiento 89).
- **Propuesta**:
  - La entrada animada (`subir`) solo en la primera carga del sitio.
  - El `h1` y la imagen principal nunca empiezan con opacidad 0.
  - Medir otra vez. Esto es una hipótesis: hay que confirmarlo con el informe nuevo.

**G-12 · Media · Clientas solo está en el menú de cuenta.** Evidencia: b02.
- **Problema**: para un taller a la medida, las clientas son tan diarias como las fichas. En el celular, la barra de abajo solo tiene Catálogo y Mis fichas.
- **Propuesta**: tercera pestaña "Clientas" en la barra de abajo y en la cabecera. El menú de cuenta queda para Mi taller, Mis costos, Mis datos, Tema y Salir.

### Catálogo (a01–a03)

El catálogo está bien resuelto:
- lista lateral de tipos en escritorio;
- pestañas que se deslizan en el celular;
- segmentos para Para, Tela y Dificultad;
- búsqueda sin tildes.

Ajustes:

**C-01 · Media · La primera lámina carga tarde** (rendimiento). Evidencia: Lighthouse catálogo, LCP 3,4 s.
- **Problema**: el elemento LCP es la primera `img.lamina`, y tiene `loading="lazy"`.
- **Propuesta**: las primeras 4 tarjetas con `loading="eager"`, y la primera con `fetchpriority="high"`.

**C-02 · Baja · "Quitar filtros" aparece con solo una búsqueda.** Evidencia: a02.
- **Propuesta**: "Borrar búsqueda" si solo hay texto; "Quitar filtros" si hay facetas.

**C-03 · Baja · Sin resultados no ofrece salida.** Evidencia: a03.
- **Propuesta**: "No encontramos «…». Prueba con otra palabra (por ejemplo, «blusa» o «pantalón»), mira todos los diseños o crea la ficha desde una foto", con los dos botones.

### Diseño: molde, tizada, proyector, paso a paso y ficha y plano (a04–a11, b05, b06)

**D-01 · Media · Los controles del proyector son diminutos y se cortan.** Evidencia: a09.
- **Problema**: la barra tiene botones de menos de 44 px y el nombre del proyector se corta ("Mi proyec"). Se usa de pie, a distancia y con las manos ocupadas.
- **Propuesta**:
  - Barra de 56 px de alto con íconos y texto.
  - El nombre del proyector en su propia línea.
  - Las teclas R, E y H se explican en una ayuda que se abre.

**D-02 · Baja · "Volver al catálogo a «zzzz qqqq»" recuerda una búsqueda vieja sin resultados.** Evidencia: a04 después de a03.
- **Propuesta**: si la búsqueda guardada no tenía resultados, el botón dice solo "Volver al catálogo".

**D-03 · Baja · En la lista de corte de Simone hay filas sin nombre de pieza** (las de continuación). Evidencia: a11.
- **Propuesta**: repetir el nombre de la pieza o agrupar las filas con `rowspan` y un borde.

**D-04 · Media · La marca se pide en mitad de "Crear ficha".** Evidencia: b06.
- **Problema**: el formulario aparece en el panel angosto de la derecha en escritorio y debajo del pliegue en el celular. La usuaria quería crear una ficha y de pronto le piden responsable, colección, tallas y colores.
- **Propuesta**: ver U-01 (asistente). Si se saltó el asistente, "Crear ficha" crea la ficha igual, con la marca vacía y un aviso "Completa los datos de tu taller" que lleva al asistente.

### Entrar (a12)

Cumple: explica por qué hay que entrar, ofrece "Entrar con Google" y vuelve a la misma página. No hace falta una página de inicio de sesión aparte. Un ajuste de texto va en U-02.

### Mis fichas (b01, b16, d01, d02)

**F-01 · Alta · El primer uso se contradice y tiene dos botones principales.** Evidencia: b01.
- **Problema**:
  - Con 0 fichas sale "Aún no tienes fichas…" y debajo "Ninguna ficha coincide con esa búsqueda" sin que haya búsqueda. En `Fichas.tsx`, `visibles` es `[]` cuando `fichas` es `[]`.
  - Hay 4 llamados a la acción y dos se ven principales: "Ficha desde una foto" arriba y "Elegir un diseño" en el cuerpo.
- **Propuesta**:
  - "Sin coincidencias" solo cuando hay texto en el buscador.
  - En el estado vacío, un solo botón principal ("Elegir un diseño del catálogo") y dos caminos secundarios en cinta: "Desde una foto" y "En blanco".
  - Arriba, "Nueva ficha" como único botón principal cuando ya hay fichas.

**F-02 · Media · El error del servidor no ofrece "Reintentar" y culpa a la conexión.** Evidencia: d02.
- **Problema**: "No se pudo conectar con el servidor. Revisa tu conexión…" sale también cuando el servidor responde 500, y la conexión de la usuaria está bien. "Nueva ficha" queda activo y fallaría igual.
- **Propuesta**:
  - Distinguir sin red ("No hay internet. Tus fichas siguen guardadas; vuelve a intentar cuando tengas señal") de error del servidor ("ConfeccIA no respondió. Tus fichas están guardadas; intenta en un momento").
  - Botón "Reintentar".
  - Las acciones que dependen del servidor, desactivadas con su porqué (S-08).

**F-03 · Baja · Cargando es solo texto.** Evidencia: d01.
- **Propuesta**: tres láminas vacías con el borde punteado (sin animación si hay movimiento reducido) y el texto "Cargando tus fichas…".

### Editor de la ficha (b07–b15, d03, d04)

**E-01 · Crítica · Un guardado que falla puede perder trabajo.** Evidencia: d04.
- **Problema**: "No se pudo guardar. Se reintentará con el próximo cambio." Si la usuaria no cambia nada más y cierra la pestaña, lo último se pierde sin aviso. No hay botón para reintentar ya, ni advertencia al salir (`beforeunload`).
- **Propuesta**:
  - Reintento automático con espera creciente (2, 5, 15 s).
  - Botón "Guardar ahora".
  - `beforeunload` mientras haya cambios sin guardar.
  - El aviso dice qué pasa y qué hacer: "No se guardaron los últimos cambios. Reintentando… No cierres esta página."

**E-02 · Alta · El editor es una página de unas 11 pantallas en el celular** (187 controles, 207 con Procesos abierta). Evidencia: b07–b13 en el celular.
- **Problema**:
  - Orden actual: avance → hoja en miniatura → proyecto → encabezado → tallas → curva de color → variantes con degradados → boceto y especificaciones → corte y medidas → Materiales, Procesos y Costos → Cotizar y compartir → Duplicar y Borrar → Descargar Excel y PDF.
  - Lo que se hace a diario (llenar la ficha y descargarla) queda mezclado con lo avanzado (costos, tizada, cotización), y la descarga queda al final.
- **Propuesta**: tres partes, con un índice fijo.
  1. **La ficha**: encabezado, tallas, colores y variantes, boceto con especificaciones. Es lo que va en la hoja del taller.
  2. **Corte y costos**: corte y medidas, Materiales, Procesos, Costos y tizada. Plegada por defecto, con su resumen a la vista; por ejemplo, "Costo $ 38.420 por prenda, faltan 2 precios".
  3. **Compartir**: cotización, compras y orden de corte.
  - Cómo se ven las partes:
    - En el celular, una barra de pestañas fija arriba (La ficha · Corte y costos · Compartir).
    - En escritorio, el índice va en la columna derecha, donde hoy está el avance.
  - **Barra de acciones fija abajo**, con un solo botón principal y como máximo 5 acciones a la vista:
    - "Descargar" (abre: Excel, PDF A4, PDF carta);
    - el estado del guardado;
    - "Más" (Duplicar para una variante, Molde del proyecto, Borrar ficha).
  - "Borrar ficha" sale de la fila de Duplicar y Descargar (E-05).

**E-03 · Media · El guardado no dice cuándo.** Evidencia: b07.
- **Problema**: el estado dice "Guardado" sin hora y sin que se sepa si se refiere al último cambio.
- **Propuesta**:
  - "Guardado hace un momento", y luego "hace 2 min" y "a las 3:40 p. m.", con un `<time>`.
  - Mientras guarda: "Guardando…".
  - El anuncio por `aria-live` solo cuando pasa de error a guardado o al revés, para no hablar en cada tecla.

**E-04 · Media · "sugerido por la IA" en rojo parece un error.** Evidencia: c03 y el editor después de la foto.
- **Propuesta**: la etiqueta de la IA en tiza (azul) con un ícono de chispa y el texto "Lo sugirió la IA, revísalo", más el botón "Aceptar". El rojo queda solo para errores y para borrar.

**E-05 · Media · "Borrar ficha" está al lado de "Duplicar" y justo encima de "Descargar".**
- **Propuesta**: moverlo al menú "Más" (E-02), con el diálogo de G-08.

**E-06 · Media · "Ficha que no existe" no ofrece salida.** Evidencia: d03.
- **Propuesta**: el mensaje que ya existe ("No encontramos esa ficha…") más el botón "Ir a Mis fichas", en una página con su `h1` y su título.

**E-07 · Media · El avance y la hoja en miniatura duplican la información en el celular.** Evidencia: b07 en el celular.
- **Problema**: "Tu ficha está al N %" con sus chips y la hoja en miniatura plegada ocupan la primera pantalla antes del primer campo.
- **Propuesta**:
  - En el celular, el avance pasa a una línea dentro del índice fijo ("78 %, faltan 3"); al tocarla se abre la lista de lo que falta.
  - La hoja en miniatura se abre desde "Ver cómo queda la hoja" (botón, no plegable).

### Hojas: Materiales, Procesos y Costos (b08–b10)

**H-01 · Alta · Las tablas no caben en el celular.** Evidencia: b08 y b09 en el celular.
- **Problema**:
  - Selects cortados ("Licr", "Filetea"), columnas de 40 px con campos de 38 px de alto.
  - En Costos, la nota y la etiqueta "Lo pone la marca" se recortan a lo ancho.
  - No hay vista de tarjetas.
- **Propuesta**:
  - Por debajo de 720 px, cada fila es una tarjeta. Por ejemplo: "Licra brillante", 1,20 m × $ 18.000 = $ 21.600, con proveedor y procedencia, y "Editar" que abre los campos en una columna.
  - En escritorio:
    - encabezado de la tabla pegajoso (`position: sticky`);
    - primera columna fija (nombre de la tela, operación o concepto);
    - totales alineados a la derecha con cifras tabulares.

**H-02 · Media · Palabras de contador sin explicación.** Evidencia: b10.
- **Problema**: "CIF", "gastos generales", "depreciación", "punto de equilibrio", "eficiencia", "minutos pagados".
- **Propuesta**:
  - Cambios de nombre:
    - "CIF" pasa a "Gastos del taller por prenda";
    - "Depreciación de máquinas" pasa a "Desgaste de las máquinas";
    - "Punto de equilibrio" pasa a "Prendas al mes para no perder".
  - Cada término que se queda lleva un botón "?" de 44 px con una línea de explicación (popover nativo). Ejemplo: "Eficiencia: de cada hora pagada, cuánto se cose de verdad. 80 % es lo normal en un taller pequeño."

### Cotizar y compartir (b11–b13)

**P-01 · Baja · El abono sale como "52000".** Evidencia: b11.
- **Propuesta**: campo de dinero con separador de miles al salir del campo ("$ 52.000") y `inputmode="numeric"`.

**P-02 · Media · Tres pestañas más al final de una página ya larga.**
- **Propuesta**: con E-02 pasan a la parte "Compartir". Cada pestaña tiene un solo botón principal ("Descargar cotización", "Copiar lista de compras", "Descargar orden de corte") y WhatsApp como secundario.

### Molde del proyecto (b14)

**M-01 · Baja · El molde del proyecto funciona, pero "Guardar en la ficha" se pierde entre los pasos.**
- **Propuesta**: barra fija abajo con "Guardar en la ficha" (el único principal) y "Volver a la ficha", y el estado guardado con hora (E-03).

### Ficha desde una foto (c01–c04, d05)

**FO-01 · Media · Dos botones principales y uno desactivado sin explicación.** Evidencia: c02 y d05.
- **Problema**: "Analizar con IA" y "Crear ficha sin IA" son los dos botones etiqueta. El segundo queda desteñido hasta elegir el tipo de prenda, sin decir por qué.
- **Propuesta**:
  - El principal es "Crear ficha"; "Analizar con IA" pasa a opción ("¿Quieres que la IA proponga la descripción y las especificaciones?").
  - Bajo el botón desactivado: "Primero elige el tipo de prenda".

**FO-02 · Media · Cuando la IA no está, el error queda lejos y en palabras técnicas.** Evidencia: d05.
- **Problema**: "La IA no está configurada todavía. Crea la ficha sin IA." sale arriba de la página, lejos del botón, y "Analizar con IA" sigue activo.
- **Propuesta**:
  - El mensaje va al lado del botón: "El análisis con IA no está disponible ahora. Puedes crear la ficha sin IA: elige el tipo de prenda abajo."
  - El botón "Analizar" queda desactivado con ese porqué.

**FO-03 · Media · Los colores salen "Sin nombre".** Evidencia: c02 y d05 (#1F5F6B y #FE7F51).
- **Problema**: la app ya sabe nombrar un HEX (`nombreDeHex`, del cambio de colores por código), pero la foto no lo usa.
- **Propuesta**: "Azul petróleo (aprox.)" y "Coral (aprox.)", editables.

**FO-04 · Baja · Los alfileres y las lupas se tapan entre sí sobre la foto.** Evidencia: c03.
- **Propuesta**: separar los números que caen a menos de 24 px (como ya se hace en el plano, `lx`/`ly`) y dibujar la lupa debajo de los alfileres.

### Clientas y tallas (c05–c08)

**CL-01 · Alta · El error de una medida no dice cuál está mal** (3.3.1, 3.3.3). Evidencia: c07, con la cintura en 900.
- **Problema**: el mensaje general "Revisa el nombre y que cada medida esté entre 1 y 300 cm." sale debajo del botón Guardar. El campo no se marca y el foco no va a él.
- **Propuesta**:
  - Validar al salir de cada campo.
  - El mensaje va debajo del campo ("Contorno de cintura: 900 cm es demasiado. ¿Querías decir 90?"), con `aria-invalid` y `aria-describedby`.
  - Al guardar, el foco va al primer campo con error y arriba sale un resumen con enlaces a cada campo.

**CL-02 · Media · La tabla de tallas de la marca está en la página de clientas.** Evidencia: c05–c08.
- **Problema**: son dos tareas distintas (una persona contra la marca entera) y el formulario de la clienta queda encima de la tabla de tallas.
- **Propuesta**: la tabla de tallas pasa a "Mi taller" (U-01). Clientas queda solo con clientas.

**CL-03 · Baja · El ejemplo del campo Notas se corta** ("Por ejemplo: pre…"). Evidencia: c06.
- **Propuesta**: Notas en un `textarea` de ancho completo, con la ayuda debajo y no como placeholder.

### Mis costos (b03)

**CO-01 · Alta · Palabras de contador y referencias legales en la primera pantalla.** Evidencia: b03, con 147 controles.
- **Problema**: "Clase de riesgo ARL", "Exonerado (art. 114-1 ET)", "Eficiencia del taller (%)", "Máquinas (para la depreciación)", "Confianza media", fuentes como "tesis, tablas 45–49". Para una modista con taller pequeño es un formulario de contador.
- **Propuesta**:
  - Tres pasos visibles, iguales a los del asistente (U-01):
    1. "Quién cose": tú sola, con operarias o con satélite;
    2. "Lo que pagas al mes": salario, arriendo, luz;
    3. "Cómo vendes": por mayor ×2, al detal ×3.
  - Un bloque "Opciones del contador", plegado, con:
    - la clase de ARL;
    - si es exonerado, con la ayuda "Si tu contador no te ha dicho, déjalo así";
    - la depreciación;
    - las fuentes.
  - La tabla de 40 precios con proveedor queda plegada por categoría (Telas, Hilos, Avíos…), con un contador de precios propios.
  - Las fuentes y la confianza pasan a un ícono "?" por fila, no a una columna.

### Mis datos (b04)

**MD-01 · Alta · El texto de privacidad dice algo que no es del todo cierto.** Evidencia: b04.
- **Problema**: dice "Las medidas y las fotos no se envían a ningún servicio de inteligencia artificial". Pero una foto de prenda **sí** se envía a Gemini si la usuaria la analiza en "Ficha desde una foto", con su aviso y su casilla.
- **Propuesta**: "Las medidas de tus clientas nunca se envían a la IA. Una foto de prenda solo se envía si tú la analizas en «Ficha desde una foto»."

**MD-02 · Baja · "Un archivo JSON".**
- **Propuesta**: "Un archivo con todo lo de arriba, imágenes incluidas. Sirve de copia de seguridad o para llevar tus datos a otro programa."

### Revisión con la modista (a13)

**R-01 · Media · 13 casillas de menos de 24 px** (2.5.8). Evidencia: a13.
- **Propuesta**: cada prenda como fila de 44 px, toda tocable, con la casilla de 24 px (G-03).

## 6. Usuarias nuevas: primer uso

### U-01 · Alta · No hay asistente de primer uso

**Problema**: después de entrar con Google, la usuaria cae en "Mis fichas" vacía (F-01). La configuración está repartida en cuatro lugares, sin orden:
- la marca, que se pide en mitad de "Crear ficha";
- Mis costos;
- Clientas y tallas;
- Mis datos.

Nada responde "¿qué hago ahora?".

**Propuesta**: un asistente "Arma tu taller" de 3 pasos. Aparece una sola vez, la primera vez que entra y no tiene marca. Se puede saltar en cada paso, y cada valor ya trae su respuesta por defecto.

| Paso | Qué pregunta | Por defecto | Dónde se guarda |
|---|---|---|---|
| 1. Tu marca | Nombre de la marca, responsable, colección actual | Vacío; la colección, "Colección" y el año | `brand` y `brand.datos` (ya existe) |
| 2. Tallas y colores | Curva de tallas que más usas (XS a 3XL o la tuya), hasta 3 colores frecuentes, línea (Dama/Caballero) | S, M, L, Dama | `brand.datos.tallas`, `colores` y `tablaTallas.linea` |
| 3. Tarifas | Quién cose (tú, operarias o satélite), salario o costo por minuto, cómo vendes (×2 / ×3) | Valores de Medellín 2026 que ya están en `misCostos` | `brand.datos.costos` (ya existe) |

- Al final: "Listo. ¿Qué quieres hacer primero?", con tres tarjetas: "Elegir un diseño del catálogo" (principal), "Ficha desde una foto" y "Registrar una clienta".
- "Saltar por ahora" en cada paso. Lo que falte se pide después en un aviso en Mis fichas ("Completa tu taller: faltan las tarifas"), no en mitad de otra tarea.
- **Mi taller** (menú de cuenta) reúne después lo mismo en una página: marca, tallas, tabla de tallas de la marca (sale de Clientas, CL-02) y un enlace a Mis costos.
- **Sin migración nueva**: todo cabe en `brand.datos`.

### U-02 · Media · Falta el "¿qué hago ahora?" en cada paso

Cada pantalla del primer recorrido termina con un siguiente paso claro:

| Pantalla | Siguiente paso propuesto |
|---|---|
| Catálogo, sin sesión | "Elige un diseño para ver su molde y su ficha. No necesitas cuenta para mirar." |
| Diseño, molde | Al imprimir o descargar: "¿Quieres la ficha técnica de este diseño?", que lleva a Ficha y plano |
| Ficha y plano, sin sesión | "Entra con Google para guardar la ficha. Es gratis y tus datos solo los ves tú." |
| Ficha creada | Aviso con "Tu ficha está lista. Revisa lo marcado y descárgala", que lleva a "Descargar" |
| Clienta guardada | "Elegir un diseño para Rosa" (ya existe; que sea el botón principal) |

### U-03 · Media · Lenguaje

Además de H-02, CO-01 y MD-02, hay que revisar `app.json` buscando:
- palabras técnicas: "configurada", "JSON", "SVG 1:1", "plotter" sin explicación, "CIF", "SAM", "procedencia";
- inglés suelto.

Regla: el nombre de una acción es el mismo en el botón, en el aviso y en la ayuda ("Descargar" → "Descargada").

## 7. Sobrecarga de información

| Pantalla | Controles en móvil | Problema | Propuesta |
|---|---|---|---|
| Editor (b07–b13) | 187 (207 con Procesos) | Todo en una página; acciones al final | E-02: tres partes, índice fijo, barra con un principal y "Más" |
| Mis costos (b03) | 147 | Nómina, gastos, factores y 40 precios a la vista | CO-01: tres pasos y "Opciones del contador" plegadas; precios por categoría |
| Catálogo (a01) | 109 | Bien: la mayoría son tarjetas | — |
| Tizada (a08) | 62 | Cifras, opciones y controles de las piezas juntos | Opciones (ancho, abierta/doblada, prendas) en un panel plegable; cifras arriba |
| Molde (a06) | 55 | Bien desde la 3b: 4 pasos visibles y lo secundario detrás de un botón | Solo S-06 (botones kraft) y G-10 (pestañas) |
| Clientas (c06) | 52 | Clienta y tabla de tallas en la misma página | CL-02 |

Reglas para todas las pantallas:
- Un solo botón principal (etiqueta verde) por pantalla o por panel fijo.
- Como máximo 5 a 7 acciones visibles por barra; el resto en "Más".
- Lo avanzado, plegado, con un resumen de una línea que diga qué hay adentro.

## 8. Tabla WCAG 2.2 AA

| Criterio | Nivel | Estado | Hallazgos |
|---|---|---|---|
| 1.3.1 Información y relaciones | A | Cumple en general (encabezados, `fieldset`/`legend`, etiquetas) | — |
| 1.4.1 Uso del color | A | **Falla** | S-03 (dificultad); E-04 (rojo para la IA, riesgo) |
| 1.4.3 Contraste mínimo | AA | **Falla en oscuro** | S-04 |
| 1.4.4 Cambio de tamaño del texto | AA | Cumple (200 % sin desborde) | — |
| 1.4.10 Reajuste | AA | Sin desborde a 390 px ni con zoom al 200 % (720 px); falta probar 320 px | H-01 (tablas que se deslizan) |
| 1.4.11 Contraste de componentes | AA | **Falla** | S-01, S-03 |
| 1.4.12 Espaciado del texto | AA | Sin probar con el marcador de espaciado | Probar en la fase "después" |
| 2.1.1 Teclado | A | **Falla parcial** | G-06 (regiones), G-10 (pestañas, patrón ARIA) |
| 2.1.2 Sin trampa de teclado | A | Cumple | — |
| 2.4.1 Evitar bloques | A | **Falla** | G-02 |
| 2.4.2 Título de página | A | **Falla** | G-01 |
| 2.4.3 Orden del foco | A | **Falla** | G-04 (proyector) |
| 2.4.7 Foco visible | AA | Cumple (3 px tiza) | — |
| 2.4.11 Foco no tapado | AA | Cumple (`scroll-padding` 64/84 px bajo la cabecera y la barra) | Revisar con la barra fija de E-02 |
| 2.5.3 Etiqueta en el nombre | A | **Falla** | G-07 |
| 2.5.7 Movimientos de arrastre | AA | **Falla** | G-05 |
| 2.5.8 Tamaño del objetivo (mínimo) | AA | **Falla** | G-03, R-01 |
| 3.2.6 Ayuda consistente | A | Mejorable | U-03 ("?" en el mismo lugar) |
| 3.3.1 Identificación de errores | A | **Falla** | CL-01, FO-02 |
| 3.3.2 Etiquetas o instrucciones | A | Cumple en general | CL-03 (ayuda como placeholder) |
| 3.3.3 Sugerencia ante errores | AA | **Falla** | CL-01, F-02 |
| 3.3.4 Prevención de errores | AA | Mejorable | G-08 (deshacer y confirmar) |
| 3.3.7 Entrada redundante | A | Cumple tras la 3e (prellenado) | U-01 lo mejora |
| 3.3.8 Autenticación accesible | AA | Cumple (Google, sin contraseña propia) | — |
| 4.1.2 Nombre, función, valor | A | Cumple según axe | — |
| 4.1.3 Mensajes de estado | AA | Cumple en general (`role="status"`/`alert`) | E-03, G-08 (región de avisos) |

**Conteo de hallazgos:**

| Severidad | Cantidad | IDs |
|---|---|---|
| Crítica | 1 | E-01 |
| Alta | 16 | S-01, S-02, S-03, S-04, G-01, G-02, G-03, G-04, G-05, F-01, E-02, H-01, CL-01, CO-01, MD-01, U-01 |
| Media | 30 | S-05–S-09, G-06–G-12, C-01, D-01, D-04, F-02, E-03–E-07, H-02, P-02, FO-01–FO-03, CL-02, R-01, U-02, U-03 |
| Baja | 11 | S-10, C-02, C-03, D-02, D-03, F-03, P-01, M-01, FO-04, CL-03, MD-02 |

## 9. Cómo se implementaría (después de tu aprobación)

Un commit pequeño por paso. Antes y después de cada uno se repite la captura de las pantallas que toca (`UI_FASE=despues`) y se corre axe.

1. **Tokens y base**: S-01, S-02, S-05, S-06, S-07, S-08, S-09, S-10 y G-03 (objetivos con puntero táctil). Cambia `tokens.css` y `base.css`; el test de contraste gana los pares nuevos.
2. **Shell**: G-01 (títulos y foco al `h1`), G-02 (saltar), G-08 (región de avisos y diálogo de confirmar), G-09 (no encontrado), G-12 (Clientas en la barra) y el selector de tema.
3. **Componentes compartidos**: pestañas con flechas y dos niveles (G-10), regiones que se deslizan (G-06), nombres accesibles (G-07), cruceta táctil (G-05) y proyector en `<dialog>` (G-04, D-01).
4. **Catálogo y diseño**: C-01 a C-03, D-02, D-03 y G-11 (animación y LCP).
5. **Primer uso**: U-01 (asistente y Mi taller), F-01, F-02, F-03, U-02 y D-04.
6. **Editor**: E-01 (guardado), E-02 (tres partes, índice y barra), E-03 a E-07.
7. **Hojas y compartir**: H-01 (tarjetas en el celular y encabezados fijos), H-02, P-01 y P-02.
8. **Foto, clientas, costos y datos**: FO-01 a FO-04, CL-01 a CL-03, CO-01, MD-01, MD-02, R-01 y M-01.
9. **Cierre**:
   - recorrido completo "después" con totales comparados;
   - Lighthouse en móvil (meta: rendimiento ≥ 90 y accesibilidad ≥ 95);
   - axe sin violaciones críticas ni serias;
   - build, lint, tests unitarios y E2E;
   - capturas antes y después en `docs/ui-review/`;
   - CLAUDE.md y PLAN.md al día.

**Lo que no cambia**:
- El contenido y la lógica del Excel exportado (aprobado en la 1b) y de su PDF.
- Las hojas adicionales del Excel y lo que calculan.
- Las rutas del API y los esquemas de datos, salvo campos opcionales nuevos en `brand.datos` si el asistente los necesita (sin migración).

**Capturas**: se versionan las de claro (celular y escritorio, a escala CSS), los `datos-*.json`, `resumen.md` y `lighthouse.md`. Las de oscuro, las del zoom y los informes completos de Lighthouse quedan fuera de git (`.gitignore`): se regeneran con el recorrido.

### Protocolo de la prueba con 3 personas

Para `docs/ui-review/usuarias.md`. Se hace con la versión "después", en el celular de cada persona, sin ayuda durante las tareas.

**Perfiles**:
1. Modista independiente de más de 50 años, que usa WhatsApp pero no Excel.
2. Dueña de un taller pequeño con 2 a 5 operarias, que hoy hace las fichas en Excel.
3. Estudiante o diseñadora joven que usa el celular para todo.

**Tareas**, en orden, con tiempo y si la logró sola:
1. Entrar y dejar listo el taller (asistente).
2. Encontrar un vestido de baño y crear su ficha.
3. Cambiar el color de la variante 1 por "#F54927" y agregar una talla.
4. Descargar la ficha en PDF.
5. Registrar una clienta con 3 medidas, una de ellas mal escrita.
6. Imprimir el molde en carta para esa clienta.
7. Encontrar cuánto cuesta hacer la prenda.

**Al final**, tres preguntas:
- ¿Qué fue lo más difícil?
- ¿Hubo alguna palabra que no entendiste?
- ¿La usarías? ¿Para qué?

**Se anota**: dónde dudó, qué tocó por error y qué dijo en voz alta. Nada de datos personales de las participantes, solo el perfil.
