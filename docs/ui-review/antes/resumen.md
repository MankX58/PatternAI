# Recorrido "antes": medidas por pantalla

## Totales

| Proyecto | Pantallas | Críticas | Serias | Moderadas | Leves | < 24 px | < 44 px | Texto < 14 px | Cuerpo < 16 px | Con desborde |
|---|---|---|---|---|---|---|---|---|---|---|
| escritorio | 43 | 0 | 36 | 0 | 0 | 142 | 1276 | 945 | 256 | 0 |
| escritorio-oscuro | 43 | 0 | 44 | 0 | 0 | 142 | 1266 | 939 | 251 | 0 |
| movil | 43 | 0 | 9 | 0 | 0 | 142 | 690 | 1033 | 240 | 0 |
| movil-oscuro | 43 | 0 | 10 | 0 | 0 | 142 | 690 | 1033 | 240 | 0 |
| zoom200 | 43 | 0 | 12 | 0 | 0 | 143 | 1234 | 939 | 235 | 0 |

## Reglas de axe

| Regla | Impacto | Nodos | Pantallas | Ejemplos |
|---|---|---|---|---|
| `target-size` All touch targets must be 24px large, or leave sufficient space | serious | 57 | 8: escritorio/b07-editor-desde-diseno, escritorio/b15-editor-en-blanco, escritorio/d04-editor-no-guardo, escritorio-oscuro/b07-editor-desde-diseno, escritorio-oscuro/b15-editor-en-blanco… | `button[aria-label="FECHA: 2026-12-07"]`<br>`button[aria-label="RESPONSABLE: Marta"]`<br>`fieldset > .campo:nth-child(6) > input[inputmode="decimal"][value=""]`<br>`fieldset > .campo:nth-child(7) > input[inputmode="decimal"][value=""]`<br>`input[type="checkbox"]` |
| `scrollable-region-focusable` Scrollable region must have keyboard access | serious | 28 | 24: escritorio/a06-molde-propio, escritorio/a07-molde-freesewing, escritorio/a08-tizada, escritorio/a09-proyector, escritorio-oscuro/a06-molde-propio… | `.vista-hojas-fila`<br>`.tabla-desliza:nth-child(2)`<br>`.tabla-desliza:nth-child(5)` |
| `label-content-name-mismatch` Elements must have their visible text as part of their accessible name | serious | 13 | 11: escritorio/b07-editor-desde-diseno, escritorio/b15-editor-en-blanco, escritorio/c03-foto-sugerencias, escritorio/d04-editor-no-guardo, escritorio-oscuro/b07-editor-desde-diseno… | `.hoja-specs`<br>`.hoja-tallas`<br>`.diseno-elegido` |
| `color-contrast` Elements must meet minimum color contrast ratio thresholds | serious | 13 | 5: escritorio-oscuro/b07-editor-desde-diseno, escritorio-oscuro/b08-hoja-materiales, escritorio-oscuro/b10-hoja-costos, movil-oscuro/b10-hoja-costos, zoom200/b14-molde-del-proyecto | `.tabla-desliza:nth-child(2) > table[data-densidad="densa"] > tbody > tr:nth-child(2) > .medida > .falta-precio`<br>`tr:nth-child(1) > .medida > .falta-precio`<br>`.tabla-desliza:nth-child(6) > table[data-densidad="densa"] > tbody > tr:nth-child(2) > .medida > .falta-precio`<br>`.falta-precio`<br>`.volver-catalogo`<br>`h1` |

## escritorio

| Pantalla | Título | axe (crít/ser/mod/lev) | Controles | < 24 | < 44 | Texto < 14 | Cuerpo < 16 | Desborde |
|---|---|---|---|---|---|---|---|---|
| a01-catalogo | ConfeccIA | 0/0/0/0 | 108 | 0 | 28 | 227 | 0 |  |
| a02-busqueda | ConfeccIA | 0/0/0/0 | 21 | 0 | 12 | 18 | 0 |  |
| a03-busqueda-sin-resultados | ConfeccIA | 0/0/0/0 | 15 | 0 | 11 | 3 | 0 |  |
| a04-diseno | ConfeccIA | 0/0/0/0 | 55 | 0 | 17 | 35 | 12 |  |
| a05-diseno-ficha-y-plano | ConfeccIA | 0/0/0/0 | 30 | 0 | 2 | 15 | 17 |  |
| a06-molde-propio | ConfeccIA | 0/1/0/0 | 55 | 0 | 17 | 35 | 12 |  |
| a07-molde-freesewing | ConfeccIA | 0/1/0/0 | 51 | 0 | 18 | 27 | 12 |  |
| a08-tizada | ConfeccIA | 0/1/0/0 | 62 | 3 | 25 | 34 | 10 |  |
| a09-proyector | ConfeccIA | 0/1/0/0 | 58 | 0 | 20 | 27 | 13 |  |
| a10-paso-a-paso | ConfeccIA | 0/0/0/0 | 40 | 0 | 8 | 3 | 4 |  |
| a11-paso-a-paso-en-ingles | ConfeccIA | 0/0/0/0 | 18 | 0 | 3 | 3 | 4 |  |
| a12-pide-sesion | ConfeccIA | 0/0/0/0 | 5 | 0 | 1 | 0 | 0 |  |
| a13-revision-modista | ConfeccIA | 0/0/0/0 | 20 | 13 | 16 | 13 | 0 |  |
| a14-ruta-desconocida | ConfeccIA | 0/0/0/0 | 15 | 0 | 11 | 3 | 0 |  |
| b01-mis-fichas-vacia | ConfeccIA | 0/0/0/0 | 8 | 0 | 3 | 0 | 0 |  |
| b02-menu-cuenta | ConfeccIA | 0/0/0/0 | 12 | 0 | 3 | 1 | 0 |  |
| b03-mis-costos | ConfeccIA | 0/0/0/0 | 147 | 11 | 99 | 4 | 3 |  |
| b04-mis-datos | ConfeccIA | 0/0/0/0 | 7 | 0 | 1 | 0 | 1 |  |
| b05-ficha-y-plano-con-sesion | ConfeccIA | 0/0/0/0 | 37 | 0 | 2 | 15 | 16 |  |
| b06-datos-de-la-marca | ConfeccIA | 0/0/0/0 | 35 | 0 | 2 | 15 | 17 |  |
| b07-editor-desde-diseno | ConfeccIA | 0/11/0/0 | 187 | 11 | 134 | 58 | 13 |  |
| b08-hoja-materiales (zona) | ConfeccIA | 0/0/0/0 | 187 | 11 | 134 | 58 | 13 |  |
| b09-hoja-procesos (zona) | ConfeccIA | 0/0/0/0 | 207 | 11 | 154 | 52 | 11 |  |
| b10-hoja-costos (zona) | ConfeccIA | 0/0/0/0 | 147 | 11 | 92 | 55 | 11 |  |
| b11-cotizacion (zona) | ConfeccIA | 0/0/0/0 | 147 | 11 | 92 | 55 | 11 |  |
| b12-compras (zona) | ConfeccIA | 0/0/0/0 | 140 | 10 | 90 | 55 | 12 |  |
| b13-orden-de-corte (zona) | ConfeccIA | 0/0/0/0 | 140 | 10 | 88 | 55 | 12 |  |
| b14-molde-del-proyecto | ConfeccIA | 0/0/0/0 | 28 | 0 | 11 | 6 | 6 |  |
| b15-editor-en-blanco | ConfeccIA | 0/10/0/0 | 98 | 11 | 64 | 32 | 10 |  |
| b16-mis-fichas-con-fichas | ConfeccIA | 0/0/0/0 | 8 | 0 | 2 | 4 | 0 |  |
| c01-foto-vacia | ConfeccIA | 0/0/0/0 | 6 | 0 | 1 | 0 | 2 |  |
| c02-foto-cargada | ConfeccIA | 0/0/0/0 | 10 | 2 | 3 | 0 | 2 |  |
| c03-foto-sugerencias | ConfeccIA | 0/1/0/0 | 15 | 7 | 8 | 2 | 2 |  |
| c04-dialogo-disenos | ConfeccIA | 0/0/0/0 | 22 | 7 | 8 | 3 | 2 |  |
| c05-clientas-vacia | ConfeccIA | 0/0/0/0 | 10 | 0 | 5 | 0 | 4 |  |
| c06-clienta-nueva | ConfeccIA | 0/0/0/0 | 52 | 0 | 6 | 0 | 4 |  |
| c07-clienta-error-medida | ConfeccIA | 0/0/0/0 | 52 | 0 | 6 | 0 | 4 |  |
| c08-clienta-guardada | ConfeccIA | 0/0/0/0 | 55 | 0 | 8 | 2 | 4 |  |
| d01-mis-fichas-cargando | ConfeccIA | 0/0/0/0 | 6 | 0 | 2 | 0 | 0 |  |
| d02-mis-fichas-error | ConfeccIA | 0/0/0/0 | 6 | 0 | 2 | 0 | 0 |  |
| d03-ficha-que-no-existe | ConfeccIA | 0/0/0/0 | 4 | 0 | 1 | 0 | 0 |  |
| d04-editor-no-guardo | ConfeccIA | 0/10/0/0 | 95 | 11 | 63 | 30 | 10 |  |
| d05-foto-ia-no-disponible | ConfeccIA | 0/0/0/0 | 10 | 2 | 3 | 0 | 2 |  |

<details><summary>Ejemplos de objetivos y textos chicos</summary>

**< 44 px:**
- a.marca "ConfeccIA" 123×25
- button.filtro "Todo" 206×34
- button.filtro "Moldes base8" 206×34
- button.filtro "Camisetas y tops7" 206×34
- button.filtro "Accesorios7" 206×34
- button.filtro "Histórico y disfraces6" 206×34
- button.filtro "Vestido de baño5" 206×34
- button.filtro "Mujer2" 74×32
- button.filtro "Hombre1" 89×32
- button.filtro "Unisex2" 82×32
- button.filtro "Mujer0" 74×32
- button.filtro "Hombre0" 89×32
- button.filtro "Unisex0" 82×32
- button.filtro "Bebé0" 71×32

**Texto < 14 px:**
- legend "Para" 12.8px
- span.medida "30" 12.8px
- span.medida "11" 12.8px
- span.medida "33" 12.8px
- legend "Tela" 12.8px
- span.medida "25" 12.8px
- legend "Dificultad" 12.8px
- span.insignia "Molde" 12.8px
- span.insignia "Plano" 12.8px
- small.atribucion "Diseño propio de ConfeccIA (licencia MIT" 12.8px
- p.atribucion "Diseño propio de ConfeccIA (licencia MIT" 12.8px
- a "Ver el código del diseño" 12.8px
- small "Equivalencia aproximada por busto o pech" 12.8px
- span "Redondo" 12.8px

**Cuerpo < 16 px:**
- p.atribucion "Diseño propio de ConfeccIA (licencia MIT" 12.8px
- p.nota.paso-molde-nota "Empieza por una talla estándar; si coses" 14.4px
- p.nota.paso-molde-nota "Cada cambio se ve al instante. Si no sab" 14.4px
- p.nota.paso-molde-nota "El borde extra para coser: 1 cm lo común" 14.4px
- p.nota "Vestido de baño de una pieza, con tirant" 14.4px
- p.nota "Entra con tu cuenta de Google para guard" 14.4px
- li "Contorno de pecho" 14.4px
- p.atribucion "Basado en "Aaron A-shirt" de Joost De Co" 12.8px
- p.nota "Sale del molde, con las opciones del dis" 14.4px
- p.avance "0 de 9 pasos hechos" 14.4px
- p.atribucion "Diseño y paso a paso de ConfeccIA (licen" 12.8px
- p.atribucion "Basado en "Simone button-down shirt" de " 12.8px
- p.avance "0 de 2 pasos hechos" 14.4px
- p.atribucion "Instrucciones e imágenes de FreeSewing (" 12.8px

</details>

## escritorio-oscuro

| Pantalla | Título | axe (crít/ser/mod/lev) | Controles | < 24 | < 44 | Texto < 14 | Cuerpo < 16 | Desborde |
|---|---|---|---|---|---|---|---|---|
| a01-catalogo | ConfeccIA | 0/0/0/0 | 108 | 0 | 28 | 227 | 0 |  |
| a02-busqueda | ConfeccIA | 0/0/0/0 | 21 | 0 | 12 | 18 | 0 |  |
| a03-busqueda-sin-resultados | ConfeccIA | 0/0/0/0 | 15 | 0 | 11 | 3 | 0 |  |
| a04-diseno | ConfeccIA | 0/0/0/0 | 55 | 0 | 17 | 35 | 12 |  |
| a05-diseno-ficha-y-plano | ConfeccIA | 0/0/0/0 | 30 | 0 | 2 | 15 | 17 |  |
| a06-molde-propio | ConfeccIA | 0/1/0/0 | 55 | 0 | 17 | 35 | 12 |  |
| a07-molde-freesewing | ConfeccIA | 0/1/0/0 | 51 | 0 | 18 | 27 | 12 |  |
| a08-tizada | ConfeccIA | 0/1/0/0 | 62 | 3 | 25 | 34 | 10 |  |
| a09-proyector | ConfeccIA | 0/1/0/0 | 58 | 0 | 20 | 27 | 13 |  |
| a10-paso-a-paso | ConfeccIA | 0/0/0/0 | 40 | 0 | 8 | 3 | 4 |  |
| a11-paso-a-paso-en-ingles | ConfeccIA | 0/0/0/0 | 18 | 0 | 3 | 3 | 4 |  |
| a12-pide-sesion | ConfeccIA | 0/0/0/0 | 5 | 0 | 1 | 0 | 0 |  |
| a13-revision-modista | ConfeccIA | 0/0/0/0 | 20 | 13 | 16 | 13 | 0 |  |
| a14-ruta-desconocida | ConfeccIA | 0/0/0/0 | 15 | 0 | 11 | 3 | 0 |  |
| b01-mis-fichas-vacia | ConfeccIA | 0/0/0/0 | 8 | 0 | 3 | 0 | 0 |  |
| b02-menu-cuenta | ConfeccIA | 0/0/0/0 | 12 | 0 | 3 | 1 | 0 |  |
| b03-mis-costos | ConfeccIA | 0/0/0/0 | 147 | 11 | 99 | 4 | 3 |  |
| b04-mis-datos | ConfeccIA | 0/0/0/0 | 7 | 0 | 1 | 0 | 1 |  |
| b05-ficha-y-plano-con-sesion | ConfeccIA | 0/0/0/0 | 37 | 0 | 2 | 15 | 16 |  |
| b06-datos-de-la-marca | ConfeccIA | 0/0/0/0 | 35 | 0 | 2 | 15 | 17 |  |
| b07-editor-desde-diseno | ConfeccIA | 0/15/0/0 | 187 | 11 | 134 | 58 | 13 |  |
| b08-hoja-materiales (zona) | ConfeccIA | 0/3/0/0 | 187 | 11 | 134 | 58 | 13 |  |
| b09-hoja-procesos (zona) | ConfeccIA | 0/0/0/0 | 207 | 11 | 154 | 52 | 11 |  |
| b10-hoja-costos (zona) | ConfeccIA | 0/1/0/0 | 147 | 11 | 92 | 55 | 11 |  |
| b11-cotizacion (zona) | ConfeccIA | 0/0/0/0 | 147 | 11 | 92 | 55 | 11 |  |
| b12-compras (zona) | ConfeccIA | 0/0/0/0 | 140 | 10 | 90 | 55 | 12 |  |
| b13-orden-de-corte (zona) | ConfeccIA | 0/0/0/0 | 140 | 10 | 88 | 55 | 12 |  |
| b14-molde-del-proyecto | ConfeccIA | 0/0/0/0 | 5 | 0 | 1 | 0 | 1 |  |
| b15-editor-en-blanco | ConfeccIA | 0/10/0/0 | 98 | 11 | 64 | 32 | 10 |  |
| b16-mis-fichas-con-fichas | ConfeccIA | 0/0/0/0 | 8 | 0 | 2 | 4 | 0 |  |
| c01-foto-vacia | ConfeccIA | 0/0/0/0 | 6 | 0 | 1 | 0 | 2 |  |
| c02-foto-cargada | ConfeccIA | 0/0/0/0 | 10 | 2 | 3 | 0 | 2 |  |
| c03-foto-sugerencias | ConfeccIA | 0/1/0/0 | 15 | 7 | 8 | 2 | 2 |  |
| c04-dialogo-disenos | ConfeccIA | 0/0/0/0 | 22 | 7 | 8 | 3 | 2 |  |
| c05-clientas-vacia | ConfeccIA | 0/0/0/0 | 10 | 0 | 5 | 0 | 4 |  |
| c06-clienta-nueva | ConfeccIA | 0/0/0/0 | 52 | 0 | 6 | 0 | 4 |  |
| c07-clienta-error-medida | ConfeccIA | 0/0/0/0 | 52 | 0 | 6 | 0 | 4 |  |
| c08-clienta-guardada | ConfeccIA | 0/0/0/0 | 55 | 0 | 8 | 2 | 4 |  |
| d01-mis-fichas-cargando | ConfeccIA | 0/0/0/0 | 6 | 0 | 2 | 0 | 0 |  |
| d02-mis-fichas-error | ConfeccIA | 0/0/0/0 | 6 | 0 | 2 | 0 | 0 |  |
| d03-ficha-que-no-existe | ConfeccIA | 0/0/0/0 | 4 | 0 | 1 | 0 | 0 |  |
| d04-editor-no-guardo | ConfeccIA | 0/10/0/0 | 95 | 11 | 63 | 30 | 10 |  |
| d05-foto-ia-no-disponible | ConfeccIA | 0/0/0/0 | 10 | 2 | 3 | 0 | 2 |  |

<details><summary>Ejemplos de objetivos y textos chicos</summary>

**< 44 px:**
- a.marca "ConfeccIA" 123×25
- button.filtro "Todo" 206×34
- button.filtro "Moldes base8" 206×34
- button.filtro "Camisetas y tops7" 206×34
- button.filtro "Accesorios7" 206×34
- button.filtro "Histórico y disfraces6" 206×34
- button.filtro "Vestido de baño5" 206×34
- button.filtro "Mujer2" 74×32
- button.filtro "Hombre1" 89×32
- button.filtro "Unisex2" 82×32
- button.filtro "Mujer0" 74×32
- button.filtro "Hombre0" 89×32
- button.filtro "Unisex0" 82×32
- button.filtro "Bebé0" 71×32

**Texto < 14 px:**
- legend "Para" 12.8px
- span.medida "30" 12.8px
- span.medida "11" 12.8px
- span.medida "33" 12.8px
- legend "Tela" 12.8px
- span.medida "25" 12.8px
- legend "Dificultad" 12.8px
- span.insignia "Molde" 12.8px
- span.insignia "Plano" 12.8px
- small.atribucion "Diseño propio de ConfeccIA (licencia MIT" 12.8px
- p.atribucion "Diseño propio de ConfeccIA (licencia MIT" 12.8px
- a "Ver el código del diseño" 12.8px
- small "Equivalencia aproximada por busto o pech" 12.8px
- span "Redondo" 12.8px

**Cuerpo < 16 px:**
- p.atribucion "Diseño propio de ConfeccIA (licencia MIT" 12.8px
- p.nota.paso-molde-nota "Empieza por una talla estándar; si coses" 14.4px
- p.nota.paso-molde-nota "Cada cambio se ve al instante. Si no sab" 14.4px
- p.nota.paso-molde-nota "El borde extra para coser: 1 cm lo común" 14.4px
- p.nota "Vestido de baño de una pieza, con tirant" 14.4px
- p.nota "Entra con tu cuenta de Google para guard" 14.4px
- li "Contorno de pecho" 14.4px
- p.atribucion "Basado en "Aaron A-shirt" de Joost De Co" 12.8px
- p.nota "Sale del molde, con las opciones del dis" 14.4px
- p.avance "0 de 9 pasos hechos" 14.4px
- p.atribucion "Diseño y paso a paso de ConfeccIA (licen" 12.8px
- p.atribucion "Basado en "Simone button-down shirt" de " 12.8px
- p.avance "0 de 2 pasos hechos" 14.4px
- p.atribucion "Instrucciones e imágenes de FreeSewing (" 12.8px

</details>

## movil

| Pantalla | Título | axe (crít/ser/mod/lev) | Controles | < 24 | < 44 | Texto < 14 | Cuerpo < 16 | Desborde |
|---|---|---|---|---|---|---|---|---|
| a01-catalogo | ConfeccIA | 0/0/0/0 | 109 | 0 | 9 | 229 | 0 |  |
| a02-busqueda | ConfeccIA | 0/0/0/0 | 22 | 0 | 9 | 20 | 0 |  |
| a03-busqueda-sin-resultados | ConfeccIA | 0/0/0/0 | 16 | 0 | 9 | 5 | 0 |  |
| a04-diseno | ConfeccIA | 0/0/0/0 | 55 | 0 | 20 | 37 | 8 |  |
| a05-diseno-ficha-y-plano | ConfeccIA | 0/0/0/0 | 30 | 0 | 1 | 17 | 17 |  |
| a06-molde-propio | ConfeccIA | 0/1/0/0 | 55 | 0 | 20 | 37 | 8 |  |
| a07-molde-freesewing | ConfeccIA | 0/1/0/0 | 51 | 0 | 21 | 29 | 8 |  |
| a08-tizada | ConfeccIA | 0/1/0/0 | 62 | 3 | 26 | 36 | 10 |  |
| a09-proyector | ConfeccIA | 0/1/0/0 | 58 | 0 | 23 | 29 | 9 |  |
| a10-paso-a-paso | ConfeccIA | 0/0/0/0 | 31 | 0 | 1 | 5 | 4 |  |
| a11-paso-a-paso-en-ingles | ConfeccIA | 0/0/0/0 | 16 | 0 | 1 | 5 | 4 |  |
| a12-pide-sesion | ConfeccIA | 0/0/0/0 | 5 | 0 | 1 | 2 | 0 |  |
| a13-revision-modista | ConfeccIA | 0/0/0/0 | 20 | 13 | 16 | 15 | 0 |  |
| a14-ruta-desconocida | ConfeccIA | 0/0/0/0 | 16 | 0 | 9 | 5 | 0 |  |
| b01-mis-fichas-vacia | ConfeccIA | 0/0/0/0 | 8 | 0 | 1 | 2 | 0 |  |
| b02-menu-cuenta | ConfeccIA | 0/0/0/0 | 12 | 0 | 1 | 3 | 0 |  |
| b03-mis-costos | ConfeccIA | 0/0/0/0 | 147 | 11 | 14 | 6 | 3 |  |
| b04-mis-datos | ConfeccIA | 0/0/0/0 | 7 | 0 | 1 | 2 | 1 |  |
| b05-ficha-y-plano-con-sesion | ConfeccIA | 0/0/0/0 | 37 | 0 | 8 | 17 | 16 |  |
| b06-datos-de-la-marca | ConfeccIA | 0/0/0/0 | 35 | 0 | 1 | 17 | 17 |  |
| b07-editor-desde-diseno | ConfeccIA | 0/0/0/0 | 187 | 11 | 55 | 60 | 13 |  |
| b08-hoja-materiales (zona) | ConfeccIA | 0/0/0/0 | 187 | 11 | 55 | 60 | 13 |  |
| b09-hoja-procesos (zona) | ConfeccIA | 0/0/0/0 | 207 | 11 | 69 | 54 | 11 |  |
| b10-hoja-costos (zona) | ConfeccIA | 0/0/0/0 | 147 | 11 | 51 | 57 | 11 |  |
| b11-cotizacion (zona) | ConfeccIA | 0/0/0/0 | 147 | 11 | 51 | 57 | 11 |  |
| b12-compras (zona) | ConfeccIA | 0/0/0/0 | 140 | 10 | 47 | 57 | 12 |  |
| b13-orden-de-corte (zona) | ConfeccIA | 0/0/0/0 | 140 | 10 | 47 | 57 | 12 |  |
| b14-molde-del-proyecto | ConfeccIA | 0/0/0/0 | 28 | 0 | 16 | 8 | 6 |  |
| b15-editor-en-blanco | ConfeccIA | 0/2/0/0 | 98 | 11 | 32 | 34 | 10 |  |
| b16-mis-fichas-con-fichas | ConfeccIA | 0/0/0/0 | 8 | 0 | 1 | 8 | 0 |  |
| c01-foto-vacia | ConfeccIA | 0/0/0/0 | 6 | 0 | 1 | 2 | 2 |  |
| c02-foto-cargada | ConfeccIA | 0/0/0/0 | 10 | 2 | 3 | 2 | 2 |  |
| c03-foto-sugerencias | ConfeccIA | 0/1/0/0 | 15 | 7 | 8 | 4 | 2 |  |
| c04-dialogo-disenos | ConfeccIA | 0/0/0/0 | 22 | 7 | 9 | 5 | 2 |  |
| c05-clientas-vacia | ConfeccIA | 0/0/0/0 | 10 | 0 | 3 | 2 | 4 |  |
| c06-clienta-nueva | ConfeccIA | 0/0/0/0 | 52 | 0 | 4 | 2 | 4 |  |
| c07-clienta-error-medida | ConfeccIA | 0/0/0/0 | 52 | 0 | 4 | 2 | 4 |  |
| c08-clienta-guardada | ConfeccIA | 0/0/0/0 | 55 | 0 | 4 | 4 | 4 |  |
| d01-mis-fichas-cargando | ConfeccIA | 0/0/0/0 | 6 | 0 | 1 | 2 | 0 |  |
| d02-mis-fichas-error | ConfeccIA | 0/0/0/0 | 6 | 0 | 1 | 2 | 0 |  |
| d03-ficha-que-no-existe | ConfeccIA | 0/0/0/0 | 4 | 0 | 1 | 2 | 0 |  |
| d04-editor-no-guardo | ConfeccIA | 0/2/0/0 | 95 | 11 | 32 | 32 | 10 |  |
| d05-foto-ia-no-disponible | ConfeccIA | 0/0/0/0 | 10 | 2 | 3 | 2 | 2 |  |

<details><summary>Ejemplos de objetivos y textos chicos</summary>

**< 44 px:**
- a.marca "ConfeccIA" 123×25
- button.filtro "Mujer30" 82×36
- button.filtro "Hombre11" 97×36
- button.filtro "Unisex33" 89×36
- button.filtro "Bebé2" 71×36
- button.filtro "Punto o elástica25" 150×36
- button.filtro "Mujer2" 74×36
- button.filtro "Hombre1" 89×36
- button.filtro "Unisex2" 82×36
- button.filtro "Bebé0" 71×36
- button.filtro "Punto o elástica4" 142×36
- button.filtro "Mujer0" 74×36
- button.filtro "Hombre0" 89×36
- button.filtro "Unisex0" 82×36

**Texto < 14 px:**
- span "Catálogo" 12.8px
- span "Mis fichas" 12.8px
- legend "Para" 12.8px
- span.medida "30" 12.8px
- span.medida "11" 12.8px
- span.medida "33" 12.8px
- legend "Tela" 12.8px
- legend "Dificultad" 12.8px
- span.insignia "Molde" 12.8px
- p.atribucion "Diseño propio de ConfeccIA (licencia MIT" 12.8px
- a "Ver el código del diseño" 12.8px
- small "Equivalencia aproximada por busto o pech" 12.8px
- span "Redondo" 12.8px
- span "Corazón" 12.8px

**Cuerpo < 16 px:**
- p.atribucion "Diseño propio de ConfeccIA (licencia MIT" 12.8px
- p.nota.paso-molde-nota "Empieza por una talla estándar; si coses" 14.4px
- p.nota.paso-molde-nota "Cada cambio se ve al instante. Si no sab" 14.4px
- p.nota.paso-molde-nota "El borde extra para coser: 1 cm lo común" 14.4px
- p.nota "Vestido de baño de una pieza, con tirant" 14.4px
- p.nota "Entra con tu cuenta de Google para guard" 14.4px
- li "Contorno de pecho" 14.4px
- p.atribucion "Basado en "Aaron A-shirt" de Joost De Co" 12.8px
- p.nota "Sale del molde, con las opciones del dis" 14.4px
- p.avance "0 de 9 pasos hechos" 14.4px
- p.atribucion "Diseño y paso a paso de ConfeccIA (licen" 12.8px
- p.atribucion "Basado en "Simone button-down shirt" de " 12.8px
- p.avance "0 de 2 pasos hechos" 14.4px
- p.atribucion "Instrucciones e imágenes de FreeSewing (" 12.8px

</details>

## movil-oscuro

| Pantalla | Título | axe (crít/ser/mod/lev) | Controles | < 24 | < 44 | Texto < 14 | Cuerpo < 16 | Desborde |
|---|---|---|---|---|---|---|---|---|
| a01-catalogo | ConfeccIA | 0/0/0/0 | 109 | 0 | 9 | 229 | 0 |  |
| a02-busqueda | ConfeccIA | 0/0/0/0 | 22 | 0 | 9 | 20 | 0 |  |
| a03-busqueda-sin-resultados | ConfeccIA | 0/0/0/0 | 16 | 0 | 9 | 5 | 0 |  |
| a04-diseno | ConfeccIA | 0/0/0/0 | 55 | 0 | 20 | 37 | 8 |  |
| a05-diseno-ficha-y-plano | ConfeccIA | 0/0/0/0 | 30 | 0 | 1 | 17 | 17 |  |
| a06-molde-propio | ConfeccIA | 0/1/0/0 | 55 | 0 | 20 | 37 | 8 |  |
| a07-molde-freesewing | ConfeccIA | 0/1/0/0 | 51 | 0 | 21 | 29 | 8 |  |
| a08-tizada | ConfeccIA | 0/1/0/0 | 62 | 3 | 26 | 36 | 10 |  |
| a09-proyector | ConfeccIA | 0/1/0/0 | 58 | 0 | 23 | 29 | 9 |  |
| a10-paso-a-paso | ConfeccIA | 0/0/0/0 | 31 | 0 | 1 | 5 | 4 |  |
| a11-paso-a-paso-en-ingles | ConfeccIA | 0/0/0/0 | 16 | 0 | 1 | 5 | 4 |  |
| a12-pide-sesion | ConfeccIA | 0/0/0/0 | 5 | 0 | 1 | 2 | 0 |  |
| a13-revision-modista | ConfeccIA | 0/0/0/0 | 20 | 13 | 16 | 15 | 0 |  |
| a14-ruta-desconocida | ConfeccIA | 0/0/0/0 | 16 | 0 | 9 | 5 | 0 |  |
| b01-mis-fichas-vacia | ConfeccIA | 0/0/0/0 | 8 | 0 | 1 | 2 | 0 |  |
| b02-menu-cuenta | ConfeccIA | 0/0/0/0 | 12 | 0 | 1 | 3 | 0 |  |
| b03-mis-costos | ConfeccIA | 0/0/0/0 | 147 | 11 | 14 | 6 | 3 |  |
| b04-mis-datos | ConfeccIA | 0/0/0/0 | 7 | 0 | 1 | 2 | 1 |  |
| b05-ficha-y-plano-con-sesion | ConfeccIA | 0/0/0/0 | 37 | 0 | 8 | 17 | 16 |  |
| b06-datos-de-la-marca | ConfeccIA | 0/0/0/0 | 35 | 0 | 1 | 17 | 17 |  |
| b07-editor-desde-diseno | ConfeccIA | 0/0/0/0 | 187 | 11 | 55 | 60 | 13 |  |
| b08-hoja-materiales (zona) | ConfeccIA | 0/0/0/0 | 187 | 11 | 55 | 60 | 13 |  |
| b09-hoja-procesos (zona) | ConfeccIA | 0/0/0/0 | 207 | 11 | 69 | 54 | 11 |  |
| b10-hoja-costos (zona) | ConfeccIA | 0/1/0/0 | 147 | 11 | 51 | 57 | 11 |  |
| b11-cotizacion (zona) | ConfeccIA | 0/0/0/0 | 147 | 11 | 51 | 57 | 11 |  |
| b12-compras (zona) | ConfeccIA | 0/0/0/0 | 140 | 10 | 47 | 57 | 12 |  |
| b13-orden-de-corte (zona) | ConfeccIA | 0/0/0/0 | 140 | 10 | 47 | 57 | 12 |  |
| b14-molde-del-proyecto | ConfeccIA | 0/0/0/0 | 28 | 0 | 16 | 8 | 6 |  |
| b15-editor-en-blanco | ConfeccIA | 0/2/0/0 | 98 | 11 | 32 | 34 | 10 |  |
| b16-mis-fichas-con-fichas | ConfeccIA | 0/0/0/0 | 8 | 0 | 1 | 8 | 0 |  |
| c01-foto-vacia | ConfeccIA | 0/0/0/0 | 6 | 0 | 1 | 2 | 2 |  |
| c02-foto-cargada | ConfeccIA | 0/0/0/0 | 10 | 2 | 3 | 2 | 2 |  |
| c03-foto-sugerencias | ConfeccIA | 0/1/0/0 | 15 | 7 | 8 | 4 | 2 |  |
| c04-dialogo-disenos | ConfeccIA | 0/0/0/0 | 22 | 7 | 9 | 5 | 2 |  |
| c05-clientas-vacia | ConfeccIA | 0/0/0/0 | 10 | 0 | 3 | 2 | 4 |  |
| c06-clienta-nueva | ConfeccIA | 0/0/0/0 | 52 | 0 | 4 | 2 | 4 |  |
| c07-clienta-error-medida | ConfeccIA | 0/0/0/0 | 52 | 0 | 4 | 2 | 4 |  |
| c08-clienta-guardada | ConfeccIA | 0/0/0/0 | 55 | 0 | 4 | 4 | 4 |  |
| d01-mis-fichas-cargando | ConfeccIA | 0/0/0/0 | 6 | 0 | 1 | 2 | 0 |  |
| d02-mis-fichas-error | ConfeccIA | 0/0/0/0 | 6 | 0 | 1 | 2 | 0 |  |
| d03-ficha-que-no-existe | ConfeccIA | 0/0/0/0 | 4 | 0 | 1 | 2 | 0 |  |
| d04-editor-no-guardo | ConfeccIA | 0/2/0/0 | 95 | 11 | 32 | 32 | 10 |  |
| d05-foto-ia-no-disponible | ConfeccIA | 0/0/0/0 | 10 | 2 | 3 | 2 | 2 |  |

<details><summary>Ejemplos de objetivos y textos chicos</summary>

**< 44 px:**
- a.marca "ConfeccIA" 123×25
- button.filtro "Mujer30" 82×36
- button.filtro "Hombre11" 97×36
- button.filtro "Unisex33" 89×36
- button.filtro "Bebé2" 71×36
- button.filtro "Punto o elástica25" 150×36
- button.filtro "Mujer2" 74×36
- button.filtro "Hombre1" 89×36
- button.filtro "Unisex2" 82×36
- button.filtro "Bebé0" 71×36
- button.filtro "Punto o elástica4" 142×36
- button.filtro "Mujer0" 74×36
- button.filtro "Hombre0" 89×36
- button.filtro "Unisex0" 82×36

**Texto < 14 px:**
- span "Catálogo" 12.8px
- span "Mis fichas" 12.8px
- legend "Para" 12.8px
- span.medida "30" 12.8px
- span.medida "11" 12.8px
- span.medida "33" 12.8px
- legend "Tela" 12.8px
- legend "Dificultad" 12.8px
- span.insignia "Molde" 12.8px
- p.atribucion "Diseño propio de ConfeccIA (licencia MIT" 12.8px
- a "Ver el código del diseño" 12.8px
- small "Equivalencia aproximada por busto o pech" 12.8px
- span "Redondo" 12.8px
- span "Corazón" 12.8px

**Cuerpo < 16 px:**
- p.atribucion "Diseño propio de ConfeccIA (licencia MIT" 12.8px
- p.nota.paso-molde-nota "Empieza por una talla estándar; si coses" 14.4px
- p.nota.paso-molde-nota "Cada cambio se ve al instante. Si no sab" 14.4px
- p.nota.paso-molde-nota "El borde extra para coser: 1 cm lo común" 14.4px
- p.nota "Vestido de baño de una pieza, con tirant" 14.4px
- p.nota "Entra con tu cuenta de Google para guard" 14.4px
- li "Contorno de pecho" 14.4px
- p.atribucion "Basado en "Aaron A-shirt" de Joost De Co" 12.8px
- p.nota "Sale del molde, con las opciones del dis" 14.4px
- p.avance "0 de 9 pasos hechos" 14.4px
- p.atribucion "Diseño y paso a paso de ConfeccIA (licen" 12.8px
- p.atribucion "Basado en "Simone button-down shirt" de " 12.8px
- p.avance "0 de 2 pasos hechos" 14.4px
- p.atribucion "Instrucciones e imágenes de FreeSewing (" 12.8px

</details>

## zoom200

| Pantalla | Título | axe (crít/ser/mod/lev) | Controles | < 24 | < 44 | Texto < 14 | Cuerpo < 16 | Desborde |
|---|---|---|---|---|---|---|---|---|
| a01-catalogo | ConfeccIA | 0/0/0/0 | 109 | 0 | 9 | 227 | 0 |  |
| a02-busqueda | ConfeccIA | 0/0/0/0 | 22 | 0 | 10 | 18 | 0 |  |
| a03-busqueda-sin-resultados | ConfeccIA | 0/0/0/0 | 16 | 0 | 10 | 3 | 0 |  |
| a04-diseno | ConfeccIA | 0/0/0/0 | 55 | 0 | 17 | 35 | 8 |  |
| a05-diseno-ficha-y-plano | ConfeccIA | 0/0/0/0 | 30 | 0 | 2 | 15 | 17 |  |
| a06-molde-propio | ConfeccIA | 0/1/0/0 | 55 | 0 | 17 | 35 | 8 |  |
| a07-molde-freesewing | ConfeccIA | 0/1/0/0 | 51 | 0 | 18 | 27 | 8 |  |
| a08-tizada | ConfeccIA | 0/1/0/0 | 62 | 4 | 25 | 34 | 10 |  |
| a09-proyector | ConfeccIA | 0/1/0/0 | 58 | 0 | 20 | 27 | 9 |  |
| a10-paso-a-paso | ConfeccIA | 0/0/0/0 | 31 | 0 | 1 | 3 | 4 |  |
| a11-paso-a-paso-en-ingles | ConfeccIA | 0/0/0/0 | 16 | 0 | 1 | 3 | 4 |  |
| a12-pide-sesion | ConfeccIA | 0/0/0/0 | 5 | 0 | 1 | 0 | 0 |  |
| a13-revision-modista | ConfeccIA | 0/0/0/0 | 20 | 13 | 16 | 13 | 0 |  |
| a14-ruta-desconocida | ConfeccIA | 0/0/0/0 | 16 | 0 | 10 | 3 | 0 |  |
| b01-mis-fichas-vacia | ConfeccIA | 0/0/0/0 | 8 | 0 | 3 | 0 | 0 |  |
| b02-menu-cuenta | ConfeccIA | 0/0/0/0 | 12 | 0 | 3 | 1 | 0 |  |
| b03-mis-costos | ConfeccIA | 0/0/0/0 | 147 | 11 | 99 | 4 | 3 |  |
| b04-mis-datos | ConfeccIA | 0/0/0/0 | 7 | 0 | 1 | 0 | 1 |  |
| b05-ficha-y-plano-con-sesion | ConfeccIA | 0/0/0/0 | 37 | 0 | 2 | 15 | 16 |  |
| b06-datos-de-la-marca | ConfeccIA | 0/0/0/0 | 35 | 0 | 2 | 15 | 17 |  |
| b07-editor-desde-diseno | ConfeccIA | 0/0/0/0 | 187 | 11 | 134 | 58 | 13 |  |
| b08-hoja-materiales (zona) | ConfeccIA | 0/0/0/0 | 187 | 11 | 134 | 58 | 13 |  |
| b09-hoja-procesos (zona) | ConfeccIA | 0/0/0/0 | 207 | 11 | 154 | 52 | 11 |  |
| b10-hoja-costos (zona) | ConfeccIA | 0/0/0/0 | 147 | 11 | 92 | 55 | 11 |  |
| b11-cotizacion (zona) | ConfeccIA | 0/0/0/0 | 147 | 11 | 92 | 55 | 11 |  |
| b12-compras (zona) | ConfeccIA | 0/0/0/0 | 140 | 10 | 90 | 55 | 12 |  |
| b13-orden-de-corte (zona) | ConfeccIA | 0/0/0/0 | 140 | 10 | 88 | 55 | 12 |  |
| b14-molde-del-proyecto | ConfeccIA | 0/4/0/0 | 5 | 0 | 1 | 0 | 1 |  |
| b15-editor-en-blanco | ConfeccIA | 0/0/0/0 | 98 | 11 | 64 | 32 | 10 |  |
| b16-mis-fichas-con-fichas | ConfeccIA | 0/0/0/0 | 8 | 0 | 2 | 4 | 0 |  |
| c01-foto-vacia | ConfeccIA | 0/0/0/0 | 6 | 0 | 1 | 0 | 2 |  |
| c02-foto-cargada | ConfeccIA | 0/0/0/0 | 10 | 2 | 3 | 0 | 2 |  |
| c03-foto-sugerencias | ConfeccIA | 0/1/0/0 | 15 | 7 | 8 | 2 | 2 |  |
| c04-dialogo-disenos | ConfeccIA | 0/0/0/0 | 22 | 7 | 8 | 3 | 2 |  |
| c05-clientas-vacia | ConfeccIA | 0/0/0/0 | 10 | 0 | 5 | 0 | 4 |  |
| c06-clienta-nueva | ConfeccIA | 0/0/0/0 | 52 | 0 | 6 | 0 | 4 |  |
| c07-clienta-error-medida | ConfeccIA | 0/2/0/0 | 52 | 0 | 6 | 0 | 4 |  |
| c08-clienta-guardada | ConfeccIA | 0/0/0/0 | 55 | 0 | 8 | 2 | 4 |  |
| d01-mis-fichas-cargando | ConfeccIA | 0/0/0/0 | 6 | 0 | 2 | 0 | 0 |  |
| d02-mis-fichas-error | ConfeccIA | 0/0/0/0 | 6 | 0 | 2 | 0 | 0 |  |
| d03-ficha-que-no-existe | ConfeccIA | 0/0/0/0 | 4 | 0 | 1 | 0 | 0 |  |
| d04-editor-no-guardo | ConfeccIA | 0/0/0/0 | 95 | 11 | 63 | 30 | 10 |  |
| d05-foto-ia-no-disponible | ConfeccIA | 0/1/0/0 | 10 | 2 | 3 | 0 | 2 |  |

<details><summary>Ejemplos de objetivos y textos chicos</summary>

**< 44 px:**
- a.marca "ConfeccIA" 123×25
- button.filtro "Mujer30" 82×36
- button.filtro "Hombre11" 97×36
- button.filtro "Unisex33" 89×36
- button.filtro "Bebé2" 71×36
- button.filtro "Punto o elástica25" 150×36
- button.filtro "Mujer2" 74×36
- button.filtro "Hombre1" 89×36
- button.filtro "Unisex2" 82×36
- button.filtro "Bebé0" 71×36
- button.filtro "Punto o elástica4" 142×36
- button.filtro "Mujer0" 74×36
- button.filtro "Hombre0" 89×36
- button.filtro "Unisex0" 82×36

**Texto < 14 px:**
- legend "Para" 12.8px
- span.medida "30" 12.8px
- span.medida "11" 12.8px
- span.medida "33" 12.8px
- legend "Tela" 12.8px
- span.medida "25" 12.8px
- legend "Dificultad" 12.8px
- span.insignia "Molde" 12.8px
- span.insignia "Plano" 12.8px
- small.atribucion "Diseño propio de ConfeccIA (licencia MIT" 12.8px
- p.atribucion "Diseño propio de ConfeccIA (licencia MIT" 12.8px
- a "Ver el código del diseño" 12.8px
- small "Equivalencia aproximada por busto o pech" 12.8px
- span "Redondo" 12.8px

**Cuerpo < 16 px:**
- p.atribucion "Diseño propio de ConfeccIA (licencia MIT" 12.8px
- p.nota.paso-molde-nota "Empieza por una talla estándar; si coses" 14.4px
- p.nota.paso-molde-nota "Cada cambio se ve al instante. Si no sab" 14.4px
- p.nota.paso-molde-nota "El borde extra para coser: 1 cm lo común" 14.4px
- p.nota "Vestido de baño de una pieza, con tirant" 14.4px
- p.nota "Entra con tu cuenta de Google para guard" 14.4px
- li "Contorno de pecho" 14.4px
- p.atribucion "Basado en "Aaron A-shirt" de Joost De Co" 12.8px
- p.nota "Sale del molde, con las opciones del dis" 14.4px
- p.avance "0 de 9 pasos hechos" 14.4px
- p.atribucion "Diseño y paso a paso de ConfeccIA (licen" 12.8px
- p.atribucion "Basado en "Simone button-down shirt" de " 12.8px
- p.avance "0 de 2 pasos hechos" 14.4px
- p.atribucion "Instrucciones e imágenes de FreeSewing (" 12.8px

</details>

