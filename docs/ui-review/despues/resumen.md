# Recorrido "despues": medidas por pantalla

## Totales

| Proyecto | Pantallas | Críticas | Serias | Moderadas | Leves | < 24 px | < 44 px | Texto < 14 px | Cuerpo < 16 px | Con desborde |
|---|---|---|---|---|---|---|---|---|---|---|
| escritorio | 48 | 0 | 0 | 0 | 0 | 38 | 708 | 10 | 203 | 0 |
| escritorio-oscuro | 48 | 0 | 0 | 0 | 0 | 38 | 708 | 10 | 203 | 0 |
| movil | 48 | 0 | 2 | 0 | 0 | 27 | 154 | 10 | 43 | 0 |
| movil-oscuro | 48 | 0 | 1 | 0 | 0 | 27 | 154 | 10 | 43 | 0 |
| zoom200 | 48 | 0 | 0 | 0 | 0 | 39 | 732 | 10 | 187 | 0 |

## Reglas de axe

| Regla | Impacto | Nodos | Pantallas | Ejemplos |
|---|---|---|---|---|
| `target-size` All touch targets must be 24px large, or leave sufficient space | serious | 3 | 3: movil/b10-hoja-costos, movil/c03-foto-sugerencias, movil-oscuro/b10-hoja-costos | `.btn-texto[href$="#/mis-costos"]`<br>`.casilla:nth-child(4) > input[type="checkbox"]` |

## escritorio

| Pantalla | Título | axe (crít/ser/mod/lev) | Controles | < 24 | < 44 | Texto < 14 | Cuerpo < 16 | Desborde |
|---|---|---|---|---|---|---|---|---|
| a01-catalogo | Catálogo de patrones – ConfeccIA | 0/0/0/0 | 112 | 1 | 28 | 0 | 0 |  |
| a02-busqueda | Catálogo de patrones – ConfeccIA | 0/0/0/0 | 25 | 1 | 12 | 0 | 0 |  |
| a03-busqueda-sin-resultados | Catálogo de patrones – ConfeccIA | 0/0/0/0 | 21 | 1 | 12 | 0 | 0 |  |
| a04-diseno | Vestido de baño enterizo clásico: Molde – ConfeccIA | 0/0/0/0 | 61 | 0 | 16 | 0 | 13 |  |
| a05-diseno-ficha-y-plano | Vestido de baño enterizo clásico: Ficha y plano – ConfeccIA | 0/0/0/0 | 33 | 0 | 1 | 0 | 17 |  |
| a06-molde-propio | Vestido de baño enterizo clásico: Molde – ConfeccIA | 0/0/0/0 | 61 | 0 | 16 | 0 | 13 |  |
| a07-molde-freesewing | Camiseta esqueleto Aaron: Molde – ConfeccIA | 0/0/0/0 | 57 | 0 | 17 | 0 | 13 |  |
| a08-tizada | Camiseta esqueleto Aaron: Molde – ConfeccIA | 0/0/0/0 | 67 | 3 | 24 | 0 | 11 |  |
| a09-proyector | Camiseta esqueleto Aaron: Molde – ConfeccIA | 0/0/0/0 | 7 | 0 | 0 | 0 | 0 |  |
| a10-paso-a-paso | Vestido de baño enterizo clásico: Paso a paso – ConfeccIA | 0/0/0/0 | 43 | 0 | 6 | 0 | 4 |  |
| a11-paso-a-paso-en-ingles | Camisa Simone: Paso a paso – ConfeccIA | 0/0/0/0 | 21 | 0 | 2 | 0 | 4 |  |
| a12-pide-sesion | Tus fichas, guardadas en un solo lugar – ConfeccIA | 0/0/0/0 | 8 | 0 | 0 | 0 | 0 |  |
| a13-revision-modista | Revisión de plantillas con una modista – ConfeccIA | 0/0/0/0 | 23 | 0 | 15 | 0 | 0 |  |
| a14-ruta-desconocida | No encontramos esta página – ConfeccIA | 0/0/0/0 | 9 | 0 | 1 | 0 | 0 |  |
| b01-mis-fichas-vacia | Mis fichas – ConfeccIA | 0/0/0/0 | 12 | 0 | 4 | 0 | 0 |  |
| b02-menu-cuenta | Mis fichas – ConfeccIA | 0/0/0/0 | 16 | 0 | 4 | 0 | 0 |  |
| b03-mis-costos | Mis costos – ConfeccIA | 0/0/0/0 | 160 | 12 | 100 | 0 | 16 |  |
| b03b-mis-costos-contador | Mis costos – ConfeccIA | 0/0/0/0 | 160 | 12 | 100 | 0 | 16 |  |
| b04-mis-datos | Mis datos – ConfeccIA | 0/0/0/0 | 10 | 0 | 1 | 0 | 1 |  |
| b05-ficha-y-plano-con-sesion | Vestido de baño enterizo clásico: Ficha y plano – ConfeccIA | 0/0/0/0 | 40 | 0 | 1 | 0 | 16 |  |
| b06-arma-tu-taller | Arma tu taller – ConfeccIA | 0/0/0/0 | 12 | 0 | 1 | 0 | 1 |  |
| b06b-arma-tu-taller-tallas | Arma tu taller – ConfeccIA | 0/0/0/0 | 21 | 0 | 2 | 0 | 2 |  |
| b06c-arma-tu-taller-tarifas | Arma tu taller – ConfeccIA | 0/0/0/0 | 16 | 0 | 5 | 0 | 2 |  |
| b06d-arma-tu-taller-listo | Arma tu taller – ConfeccIA | 0/0/0/0 | 10 | 0 | 2 | 0 | 1 |  |
| b06e-mi-taller | Mi taller – ConfeccIA | 0/0/0/0 | 28 | 0 | 5 | 0 | 4 |  |
| b07-editor-desde-diseno | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 110 | 1 | 63 | 1 | 6 |  |
| b08-hoja-materiales (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 69 | 0 | 50 | 1 | 6 |  |
| b09-hoja-procesos (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 89 | 0 | 70 | 1 | 4 |  |
| b10-hoja-costos (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 29 | 0 | 8 | 1 | 4 |  |
| b11-cotizacion (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 30 | 1 | 11 | 1 | 2 |  |
| b12-compras (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 24 | 0 | 9 | 1 | 3 |  |
| b13-orden-de-corte (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 22 | 0 | 6 | 1 | 3 |  |
| b14-molde-del-proyecto | Molde de la ficha: Vestido de baño enterizo clásico – ConfeccIA | 0/0/0/0 | 58 | 0 | 18 | 0 | 12 |  |
| b15-editor-en-blanco | Ficha FT-001 – ConfeccIA | 0/0/0/0 | 64 | 1 | 34 | 1 | 2 |  |
| b16-mis-fichas-con-fichas | Mis fichas – ConfeccIA | 0/0/0/0 | 11 | 0 | 1 | 0 | 0 |  |
| c01-foto-vacia | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 9 | 0 | 0 | 0 | 2 |  |
| c02-foto-cargada | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 13 | 1 | 3 | 0 | 2 |  |
| c03-foto-sugerencias | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 18 | 1 | 7 | 0 | 2 |  |
| c04-dialogo-disenos | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 25 | 1 | 7 | 0 | 2 |  |
| c05-clientas-vacia | Clientas – ConfeccIA | 0/0/0/0 | 9 | 0 | 0 | 0 | 3 |  |
| c06-clienta-nueva | Clientas – ConfeccIA | 0/0/0/0 | 51 | 0 | 1 | 0 | 3 |  |
| c07-clienta-error-medida | Clientas – ConfeccIA | 0/0/0/0 | 52 | 0 | 2 | 0 | 4 |  |
| c08-clienta-guardada | Clientas – ConfeccIA | 0/0/0/0 | 54 | 0 | 3 | 1 | 3 |  |
| d01-mis-fichas-cargando | Mis fichas – ConfeccIA | 0/0/0/0 | 8 | 0 | 0 | 0 | 1 |  |
| d02-mis-fichas-error | Mis fichas – ConfeccIA | 0/0/0/0 | 9 | 0 | 1 | 0 | 1 |  |
| d03-ficha-que-no-existe | No encontramos esta página – ConfeccIA | 0/0/0/0 | 9 | 0 | 1 | 0 | 0 |  |
| d04-editor-no-guardo | Ficha FT-001 – ConfeccIA | 0/0/0/0 | 65 | 1 | 35 | 1 | 2 |  |
| d05-foto-ia-no-disponible | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 13 | 1 | 3 | 0 | 2 |  |

<details><summary>Ejemplos de objetivos y textos chicos</summary>

**< 44 px:**
- a.saltar.saltar-local "Ir a los resultados" 1×1
- button.filtro "Todo" 206×34
- button.filtro "Moldes base8" 206×34
- button.filtro "Camisetas y tops7" 206×34
- button.filtro "Accesorios7" 206×34
- button.filtro "Histórico y disfraces6" 206×34
- button.filtro "Vestido de baño5" 206×34
- button.filtro "Mujer2" 77×32
- button.filtro "Hombre1" 93×32
- button.filtro "Unisex2" 85×32
- button.filtro "Mujer0" 77×32
- button.filtro "Hombre0" 93×32
- button.filtro "Unisex0" 85×32
- button.filtro "Bebé0" 74×32

**Texto < 14 px:**
- span.visualmente-oculto "Ver la hoja en grande" 13.3333px
- strong "Rosa Pérez" 13.3333px

**Cuerpo < 16 px:**
- p.atribucion "Diseño propio de ConfeccIA (licencia MIT" 14px
- p.nota.paso-molde-nota "Empieza por una talla estándar; si coses" 15px
- p.nota.paso-molde-nota "Cada cambio se ve al instante. Si no sab" 15px
- p.nota.paso-molde-nota "El borde extra para coser: 1 cm lo común" 15px
- p.nota "Vestido de baño de una pieza, con tirant" 15px
- p.nota "Entra con Google para guardar la ficha. " 15px
- li "Contorno de pecho" 15px
- p.atribucion "Basado en "Aaron A-shirt" de Joost De Co" 14px
- p.nota "Sale del molde, con las opciones del dis" 15px
- p.avance "0 de 9 pasos hechos" 15px
- p.atribucion "Diseño y paso a paso de ConfeccIA (licen" 14px
- p.atribucion "Basado en "Simone button-down shirt" de " 14px
- p.avance "0 de 2 pasos hechos" 15px
- p.atribucion "Instrucciones e imágenes de FreeSewing (" 14px

</details>

## escritorio-oscuro

| Pantalla | Título | axe (crít/ser/mod/lev) | Controles | < 24 | < 44 | Texto < 14 | Cuerpo < 16 | Desborde |
|---|---|---|---|---|---|---|---|---|
| a01-catalogo | Catálogo de patrones – ConfeccIA | 0/0/0/0 | 112 | 1 | 28 | 0 | 0 |  |
| a02-busqueda | Catálogo de patrones – ConfeccIA | 0/0/0/0 | 25 | 1 | 12 | 0 | 0 |  |
| a03-busqueda-sin-resultados | Catálogo de patrones – ConfeccIA | 0/0/0/0 | 21 | 1 | 12 | 0 | 0 |  |
| a04-diseno | Vestido de baño enterizo clásico: Molde – ConfeccIA | 0/0/0/0 | 61 | 0 | 16 | 0 | 13 |  |
| a05-diseno-ficha-y-plano | Vestido de baño enterizo clásico: Ficha y plano – ConfeccIA | 0/0/0/0 | 33 | 0 | 1 | 0 | 17 |  |
| a06-molde-propio | Vestido de baño enterizo clásico: Molde – ConfeccIA | 0/0/0/0 | 61 | 0 | 16 | 0 | 13 |  |
| a07-molde-freesewing | Camiseta esqueleto Aaron: Molde – ConfeccIA | 0/0/0/0 | 57 | 0 | 17 | 0 | 13 |  |
| a08-tizada | Camiseta esqueleto Aaron: Molde – ConfeccIA | 0/0/0/0 | 67 | 3 | 24 | 0 | 11 |  |
| a09-proyector | Camiseta esqueleto Aaron: Molde – ConfeccIA | 0/0/0/0 | 7 | 0 | 0 | 0 | 0 |  |
| a10-paso-a-paso | Vestido de baño enterizo clásico: Paso a paso – ConfeccIA | 0/0/0/0 | 43 | 0 | 6 | 0 | 4 |  |
| a11-paso-a-paso-en-ingles | Camisa Simone: Paso a paso – ConfeccIA | 0/0/0/0 | 21 | 0 | 2 | 0 | 4 |  |
| a12-pide-sesion | Tus fichas, guardadas en un solo lugar – ConfeccIA | 0/0/0/0 | 8 | 0 | 0 | 0 | 0 |  |
| a13-revision-modista | Revisión de plantillas con una modista – ConfeccIA | 0/0/0/0 | 23 | 0 | 15 | 0 | 0 |  |
| a14-ruta-desconocida | No encontramos esta página – ConfeccIA | 0/0/0/0 | 9 | 0 | 1 | 0 | 0 |  |
| b01-mis-fichas-vacia | Mis fichas – ConfeccIA | 0/0/0/0 | 12 | 0 | 4 | 0 | 0 |  |
| b02-menu-cuenta | Mis fichas – ConfeccIA | 0/0/0/0 | 16 | 0 | 4 | 0 | 0 |  |
| b03-mis-costos | Mis costos – ConfeccIA | 0/0/0/0 | 160 | 12 | 100 | 0 | 16 |  |
| b03b-mis-costos-contador | Mis costos – ConfeccIA | 0/0/0/0 | 160 | 12 | 100 | 0 | 16 |  |
| b04-mis-datos | Mis datos – ConfeccIA | 0/0/0/0 | 10 | 0 | 1 | 0 | 1 |  |
| b05-ficha-y-plano-con-sesion | Vestido de baño enterizo clásico: Ficha y plano – ConfeccIA | 0/0/0/0 | 40 | 0 | 1 | 0 | 16 |  |
| b06-arma-tu-taller | Arma tu taller – ConfeccIA | 0/0/0/0 | 12 | 0 | 1 | 0 | 1 |  |
| b06b-arma-tu-taller-tallas | Arma tu taller – ConfeccIA | 0/0/0/0 | 21 | 0 | 2 | 0 | 2 |  |
| b06c-arma-tu-taller-tarifas | Arma tu taller – ConfeccIA | 0/0/0/0 | 16 | 0 | 5 | 0 | 2 |  |
| b06d-arma-tu-taller-listo | Arma tu taller – ConfeccIA | 0/0/0/0 | 10 | 0 | 2 | 0 | 1 |  |
| b06e-mi-taller | Mi taller – ConfeccIA | 0/0/0/0 | 28 | 0 | 5 | 0 | 4 |  |
| b07-editor-desde-diseno | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 110 | 1 | 63 | 1 | 6 |  |
| b08-hoja-materiales (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 69 | 0 | 50 | 1 | 6 |  |
| b09-hoja-procesos (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 89 | 0 | 70 | 1 | 4 |  |
| b10-hoja-costos (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 29 | 0 | 8 | 1 | 4 |  |
| b11-cotizacion (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 30 | 1 | 11 | 1 | 2 |  |
| b12-compras (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 24 | 0 | 9 | 1 | 3 |  |
| b13-orden-de-corte (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 22 | 0 | 6 | 1 | 3 |  |
| b14-molde-del-proyecto | Molde de la ficha: Vestido de baño enterizo clásico – ConfeccIA | 0/0/0/0 | 58 | 0 | 18 | 0 | 12 |  |
| b15-editor-en-blanco | Ficha FT-001 – ConfeccIA | 0/0/0/0 | 64 | 1 | 34 | 1 | 2 |  |
| b16-mis-fichas-con-fichas | Mis fichas – ConfeccIA | 0/0/0/0 | 11 | 0 | 1 | 0 | 0 |  |
| c01-foto-vacia | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 9 | 0 | 0 | 0 | 2 |  |
| c02-foto-cargada | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 13 | 1 | 3 | 0 | 2 |  |
| c03-foto-sugerencias | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 18 | 1 | 7 | 0 | 2 |  |
| c04-dialogo-disenos | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 25 | 1 | 7 | 0 | 2 |  |
| c05-clientas-vacia | Clientas – ConfeccIA | 0/0/0/0 | 9 | 0 | 0 | 0 | 3 |  |
| c06-clienta-nueva | Clientas – ConfeccIA | 0/0/0/0 | 51 | 0 | 1 | 0 | 3 |  |
| c07-clienta-error-medida | Clientas – ConfeccIA | 0/0/0/0 | 52 | 0 | 2 | 0 | 4 |  |
| c08-clienta-guardada | Clientas – ConfeccIA | 0/0/0/0 | 54 | 0 | 3 | 1 | 3 |  |
| d01-mis-fichas-cargando | Mis fichas – ConfeccIA | 0/0/0/0 | 8 | 0 | 0 | 0 | 1 |  |
| d02-mis-fichas-error | Mis fichas – ConfeccIA | 0/0/0/0 | 9 | 0 | 1 | 0 | 1 |  |
| d03-ficha-que-no-existe | No encontramos esta página – ConfeccIA | 0/0/0/0 | 9 | 0 | 1 | 0 | 0 |  |
| d04-editor-no-guardo | Ficha FT-001 – ConfeccIA | 0/0/0/0 | 65 | 1 | 35 | 1 | 2 |  |
| d05-foto-ia-no-disponible | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 13 | 1 | 3 | 0 | 2 |  |

<details><summary>Ejemplos de objetivos y textos chicos</summary>

**< 44 px:**
- a.saltar.saltar-local "Ir a los resultados" 1×1
- button.filtro "Todo" 206×34
- button.filtro "Moldes base8" 206×34
- button.filtro "Camisetas y tops7" 206×34
- button.filtro "Accesorios7" 206×34
- button.filtro "Histórico y disfraces6" 206×34
- button.filtro "Vestido de baño5" 206×34
- button.filtro "Mujer2" 77×32
- button.filtro "Hombre1" 93×32
- button.filtro "Unisex2" 85×32
- button.filtro "Mujer0" 77×32
- button.filtro "Hombre0" 93×32
- button.filtro "Unisex0" 85×32
- button.filtro "Bebé0" 74×32

**Texto < 14 px:**
- span.visualmente-oculto "Ver la hoja en grande" 13.3333px
- strong "Rosa Pérez" 13.3333px

**Cuerpo < 16 px:**
- p.atribucion "Diseño propio de ConfeccIA (licencia MIT" 14px
- p.nota.paso-molde-nota "Empieza por una talla estándar; si coses" 15px
- p.nota.paso-molde-nota "Cada cambio se ve al instante. Si no sab" 15px
- p.nota.paso-molde-nota "El borde extra para coser: 1 cm lo común" 15px
- p.nota "Vestido de baño de una pieza, con tirant" 15px
- p.nota "Entra con Google para guardar la ficha. " 15px
- li "Contorno de pecho" 15px
- p.atribucion "Basado en "Aaron A-shirt" de Joost De Co" 14px
- p.nota "Sale del molde, con las opciones del dis" 15px
- p.avance "0 de 9 pasos hechos" 15px
- p.atribucion "Diseño y paso a paso de ConfeccIA (licen" 14px
- p.atribucion "Basado en "Simone button-down shirt" de " 14px
- p.avance "0 de 2 pasos hechos" 15px
- p.atribucion "Instrucciones e imágenes de FreeSewing (" 14px

</details>

## movil

| Pantalla | Título | axe (crít/ser/mod/lev) | Controles | < 24 | < 44 | Texto < 14 | Cuerpo < 16 | Desborde |
|---|---|---|---|---|---|---|---|---|
| a01-catalogo | Catálogo de patrones – ConfeccIA | 0/0/0/0 | 113 | 1 | 1 | 0 | 0 |  |
| a02-busqueda | Catálogo de patrones – ConfeccIA | 0/0/0/0 | 26 | 1 | 1 | 0 | 0 |  |
| a03-busqueda-sin-resultados | Catálogo de patrones – ConfeccIA | 0/0/0/0 | 22 | 1 | 1 | 0 | 0 |  |
| a04-diseno | Vestido de baño enterizo clásico: Molde – ConfeccIA | 0/0/0/0 | 61 | 0 | 9 | 0 | 1 |  |
| a05-diseno-ficha-y-plano | Vestido de baño enterizo clásico: Ficha y plano – ConfeccIA | 0/0/0/0 | 33 | 0 | 0 | 0 | 12 |  |
| a06-molde-propio | Vestido de baño enterizo clásico: Molde – ConfeccIA | 0/0/0/0 | 61 | 0 | 9 | 0 | 1 |  |
| a07-molde-freesewing | Camiseta esqueleto Aaron: Molde – ConfeccIA | 0/0/0/0 | 57 | 0 | 9 | 0 | 1 |  |
| a08-tizada | Camiseta esqueleto Aaron: Molde – ConfeccIA | 0/0/0/0 | 67 | 3 | 11 | 0 | 1 |  |
| a09-proyector | Camiseta esqueleto Aaron: Molde – ConfeccIA | 0/0/0/0 | 7 | 0 | 0 | 0 | 0 |  |
| a10-paso-a-paso | Vestido de baño enterizo clásico: Paso a paso – ConfeccIA | 0/0/0/0 | 34 | 0 | 9 | 0 | 3 |  |
| a11-paso-a-paso-en-ingles | Camisa Simone: Paso a paso – ConfeccIA | 0/0/0/0 | 19 | 0 | 2 | 0 | 3 |  |
| a12-pide-sesion | Tus fichas, guardadas en un solo lugar – ConfeccIA | 0/0/0/0 | 8 | 0 | 0 | 0 | 0 |  |
| a13-revision-modista | Revisión de plantillas con una modista – ConfeccIA | 0/0/0/0 | 23 | 0 | 13 | 0 | 0 |  |
| a14-ruta-desconocida | No encontramos esta página – ConfeccIA | 0/0/0/0 | 9 | 0 | 0 | 0 | 0 |  |
| b01-mis-fichas-vacia | Mis fichas – ConfeccIA | 0/0/0/0 | 12 | 0 | 0 | 0 | 0 |  |
| b02-menu-cuenta | Mis fichas – ConfeccIA | 0/0/0/0 | 16 | 0 | 0 | 0 | 0 |  |
| b03-mis-costos | Mis costos – ConfeccIA | 0/0/0/0 | 160 | 7 | 7 | 0 | 0 |  |
| b03b-mis-costos-contador | Mis costos – ConfeccIA | 0/0/0/0 | 160 | 7 | 7 | 0 | 0 |  |
| b04-mis-datos | Mis datos – ConfeccIA | 0/0/0/0 | 10 | 0 | 0 | 0 | 0 |  |
| b05-ficha-y-plano-con-sesion | Vestido de baño enterizo clásico: Ficha y plano – ConfeccIA | 0/0/0/0 | 40 | 0 | 7 | 0 | 12 |  |
| b06-arma-tu-taller | Arma tu taller – ConfeccIA | 0/0/0/0 | 12 | 0 | 0 | 0 | 0 |  |
| b06b-arma-tu-taller-tallas | Arma tu taller – ConfeccIA | 0/0/0/0 | 21 | 0 | 7 | 0 | 0 |  |
| b06c-arma-tu-taller-tarifas | Arma tu taller – ConfeccIA | 0/0/0/0 | 16 | 0 | 0 | 0 | 0 |  |
| b06d-arma-tu-taller-listo | Arma tu taller – ConfeccIA | 0/0/0/0 | 10 | 0 | 0 | 0 | 0 |  |
| b06e-mi-taller | Mi taller – ConfeccIA | 0/0/0/0 | 28 | 0 | 7 | 0 | 0 |  |
| b07-editor-desde-diseno | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 110 | 1 | 23 | 1 | 1 |  |
| b08-hoja-materiales (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 69 | 0 | 0 | 1 | 1 |  |
| b09-hoja-procesos (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 89 | 0 | 0 | 1 | 1 |  |
| b10-hoja-costos (zona) | Ficha VB-001 – ConfeccIA | 0/1/0/0 | 29 | 0 | 0 | 1 | 1 |  |
| b11-cotizacion (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 30 | 0 | 1 | 1 | 1 |  |
| b12-compras (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 24 | 0 | 0 | 1 | 1 |  |
| b13-orden-de-corte (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 22 | 0 | 0 | 1 | 1 |  |
| b14-molde-del-proyecto | Molde de la ficha: Vestido de baño enterizo clásico – ConfeccIA | 0/0/0/0 | 58 | 0 | 9 | 0 | 0 |  |
| b15-editor-en-blanco | Ficha FT-001 – ConfeccIA | 0/0/0/0 | 64 | 1 | 1 | 1 | 1 |  |
| b16-mis-fichas-con-fichas | Mis fichas – ConfeccIA | 0/0/0/0 | 11 | 0 | 0 | 0 | 0 |  |
| c01-foto-vacia | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 9 | 0 | 0 | 0 | 0 |  |
| c02-foto-cargada | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 13 | 1 | 2 | 0 | 0 |  |
| c03-foto-sugerencias | Ficha desde una foto – ConfeccIA | 0/1/0/0 | 18 | 1 | 7 | 0 | 0 |  |
| c04-dialogo-disenos | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 25 | 1 | 8 | 0 | 0 |  |
| c05-clientas-vacia | Clientas – ConfeccIA | 0/0/0/0 | 9 | 0 | 0 | 0 | 0 |  |
| c06-clienta-nueva | Clientas – ConfeccIA | 0/0/0/0 | 51 | 0 | 0 | 0 | 0 |  |
| c07-clienta-error-medida | Clientas – ConfeccIA | 0/0/0/0 | 52 | 0 | 0 | 0 | 1 |  |
| c08-clienta-guardada | Clientas – ConfeccIA | 0/0/0/0 | 54 | 0 | 0 | 1 | 0 |  |
| d01-mis-fichas-cargando | Mis fichas – ConfeccIA | 0/0/0/0 | 8 | 0 | 0 | 0 | 0 |  |
| d02-mis-fichas-error | Mis fichas – ConfeccIA | 0/0/0/0 | 9 | 0 | 0 | 0 | 0 |  |
| d03-ficha-que-no-existe | No encontramos esta página – ConfeccIA | 0/0/0/0 | 9 | 0 | 0 | 0 | 0 |  |
| d04-editor-no-guardo | Ficha FT-001 – ConfeccIA | 0/0/0/0 | 65 | 1 | 1 | 1 | 0 |  |
| d05-foto-ia-no-disponible | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 13 | 1 | 2 | 0 | 0 |  |

<details><summary>Ejemplos de objetivos y textos chicos</summary>

**< 44 px:**
- a.saltar.saltar-local "Ir a los resultados" 1×1
- input "" 41×44
- input "Marcar «Paso 1: Corta las piezas» como h" 24×24
- input "Marcar «Paso 2: Une el forro al delanter" 24×24
- input "Marcar «Paso 3: Cose la entrepierna» com" 24×24
- input "Marcar «Paso 4: Cose los costados» como " 24×24
- input "Marcar «Paso 5: Arma los tirantes» como " 24×24
- input "Marcar «Paso 6: Pega los tirantes al del" 24×24
- input "Marcar «Step 1: Bust Darts» como hecho" 24×24
- input "Marcar «Step 2: Follow Simon's Instructi" 24×24
- input "" 24×24
- a "La República" 95×21
- a "Alegra" 48×21
- a "Coltebienes" 87×21

**Texto < 14 px:**
- span.visualmente-oculto "Ver la hoja en grande" 13.3333px
- strong "Rosa Pérez" 13.3333px

**Cuerpo < 16 px:**
- p.atribucion "Diseño propio de ConfeccIA (licencia MIT" 14px
- li "Contorno de pecho" 15px
- li "Contorno de cintura" 15px
- li "Contorno de glúteo" 15px
- p.atribucion "Basado en "Aaron A-shirt" de Joost De Co" 14px
- p.avance "0 de 9 pasos hechos" 15px
- p.atribucion "Diseño y paso a paso de ConfeccIA (licen" 14px
- p.atribucion "Basado en "Simone button-down shirt" de " 14px
- p.avance "0 de 2 pasos hechos" 15px
- p.atribucion "Instrucciones e imágenes de FreeSewing (" 14px
- p.estado "Guardado hace un momento" 15px
- p.estado "Guardado" 15px
- p.error-campo "900 cm es demasiado. ¿Querías decir 90?" 15px

</details>

## movil-oscuro

| Pantalla | Título | axe (crít/ser/mod/lev) | Controles | < 24 | < 44 | Texto < 14 | Cuerpo < 16 | Desborde |
|---|---|---|---|---|---|---|---|---|
| a01-catalogo | Catálogo de patrones – ConfeccIA | 0/0/0/0 | 113 | 1 | 1 | 0 | 0 |  |
| a02-busqueda | Catálogo de patrones – ConfeccIA | 0/0/0/0 | 26 | 1 | 1 | 0 | 0 |  |
| a03-busqueda-sin-resultados | Catálogo de patrones – ConfeccIA | 0/0/0/0 | 22 | 1 | 1 | 0 | 0 |  |
| a04-diseno | Vestido de baño enterizo clásico: Molde – ConfeccIA | 0/0/0/0 | 61 | 0 | 9 | 0 | 1 |  |
| a05-diseno-ficha-y-plano | Vestido de baño enterizo clásico: Ficha y plano – ConfeccIA | 0/0/0/0 | 33 | 0 | 0 | 0 | 12 |  |
| a06-molde-propio | Vestido de baño enterizo clásico: Molde – ConfeccIA | 0/0/0/0 | 61 | 0 | 9 | 0 | 1 |  |
| a07-molde-freesewing | Camiseta esqueleto Aaron: Molde – ConfeccIA | 0/0/0/0 | 57 | 0 | 9 | 0 | 1 |  |
| a08-tizada | Camiseta esqueleto Aaron: Molde – ConfeccIA | 0/0/0/0 | 67 | 3 | 11 | 0 | 1 |  |
| a09-proyector | Camiseta esqueleto Aaron: Molde – ConfeccIA | 0/0/0/0 | 7 | 0 | 0 | 0 | 0 |  |
| a10-paso-a-paso | Vestido de baño enterizo clásico: Paso a paso – ConfeccIA | 0/0/0/0 | 34 | 0 | 9 | 0 | 3 |  |
| a11-paso-a-paso-en-ingles | Camisa Simone: Paso a paso – ConfeccIA | 0/0/0/0 | 19 | 0 | 2 | 0 | 3 |  |
| a12-pide-sesion | Tus fichas, guardadas en un solo lugar – ConfeccIA | 0/0/0/0 | 8 | 0 | 0 | 0 | 0 |  |
| a13-revision-modista | Revisión de plantillas con una modista – ConfeccIA | 0/0/0/0 | 23 | 0 | 13 | 0 | 0 |  |
| a14-ruta-desconocida | No encontramos esta página – ConfeccIA | 0/0/0/0 | 9 | 0 | 0 | 0 | 0 |  |
| b01-mis-fichas-vacia | Mis fichas – ConfeccIA | 0/0/0/0 | 12 | 0 | 0 | 0 | 0 |  |
| b02-menu-cuenta | Mis fichas – ConfeccIA | 0/0/0/0 | 16 | 0 | 0 | 0 | 0 |  |
| b03-mis-costos | Mis costos – ConfeccIA | 0/0/0/0 | 160 | 7 | 7 | 0 | 0 |  |
| b03b-mis-costos-contador | Mis costos – ConfeccIA | 0/0/0/0 | 160 | 7 | 7 | 0 | 0 |  |
| b04-mis-datos | Mis datos – ConfeccIA | 0/0/0/0 | 10 | 0 | 0 | 0 | 0 |  |
| b05-ficha-y-plano-con-sesion | Vestido de baño enterizo clásico: Ficha y plano – ConfeccIA | 0/0/0/0 | 40 | 0 | 7 | 0 | 12 |  |
| b06-arma-tu-taller | Arma tu taller – ConfeccIA | 0/0/0/0 | 12 | 0 | 0 | 0 | 0 |  |
| b06b-arma-tu-taller-tallas | Arma tu taller – ConfeccIA | 0/0/0/0 | 21 | 0 | 7 | 0 | 0 |  |
| b06c-arma-tu-taller-tarifas | Arma tu taller – ConfeccIA | 0/0/0/0 | 16 | 0 | 0 | 0 | 0 |  |
| b06d-arma-tu-taller-listo | Arma tu taller – ConfeccIA | 0/0/0/0 | 10 | 0 | 0 | 0 | 0 |  |
| b06e-mi-taller | Mi taller – ConfeccIA | 0/0/0/0 | 28 | 0 | 7 | 0 | 0 |  |
| b07-editor-desde-diseno | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 110 | 1 | 23 | 1 | 1 |  |
| b08-hoja-materiales (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 69 | 0 | 0 | 1 | 1 |  |
| b09-hoja-procesos (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 89 | 0 | 0 | 1 | 1 |  |
| b10-hoja-costos (zona) | Ficha VB-001 – ConfeccIA | 0/1/0/0 | 29 | 0 | 0 | 1 | 1 |  |
| b11-cotizacion (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 30 | 0 | 1 | 1 | 1 |  |
| b12-compras (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 24 | 0 | 0 | 1 | 1 |  |
| b13-orden-de-corte (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 22 | 0 | 0 | 1 | 1 |  |
| b14-molde-del-proyecto | Molde de la ficha: Vestido de baño enterizo clásico – ConfeccIA | 0/0/0/0 | 58 | 0 | 9 | 0 | 0 |  |
| b15-editor-en-blanco | Ficha FT-001 – ConfeccIA | 0/0/0/0 | 64 | 1 | 1 | 1 | 1 |  |
| b16-mis-fichas-con-fichas | Mis fichas – ConfeccIA | 0/0/0/0 | 11 | 0 | 0 | 0 | 0 |  |
| c01-foto-vacia | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 9 | 0 | 0 | 0 | 0 |  |
| c02-foto-cargada | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 13 | 1 | 2 | 0 | 0 |  |
| c03-foto-sugerencias | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 18 | 1 | 7 | 0 | 0 |  |
| c04-dialogo-disenos | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 25 | 1 | 8 | 0 | 0 |  |
| c05-clientas-vacia | Clientas – ConfeccIA | 0/0/0/0 | 9 | 0 | 0 | 0 | 0 |  |
| c06-clienta-nueva | Clientas – ConfeccIA | 0/0/0/0 | 51 | 0 | 0 | 0 | 0 |  |
| c07-clienta-error-medida | Clientas – ConfeccIA | 0/0/0/0 | 52 | 0 | 0 | 0 | 1 |  |
| c08-clienta-guardada | Clientas – ConfeccIA | 0/0/0/0 | 54 | 0 | 0 | 1 | 0 |  |
| d01-mis-fichas-cargando | Mis fichas – ConfeccIA | 0/0/0/0 | 8 | 0 | 0 | 0 | 0 |  |
| d02-mis-fichas-error | Mis fichas – ConfeccIA | 0/0/0/0 | 9 | 0 | 0 | 0 | 0 |  |
| d03-ficha-que-no-existe | No encontramos esta página – ConfeccIA | 0/0/0/0 | 9 | 0 | 0 | 0 | 0 |  |
| d04-editor-no-guardo | Ficha FT-001 – ConfeccIA | 0/0/0/0 | 65 | 1 | 1 | 1 | 0 |  |
| d05-foto-ia-no-disponible | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 13 | 1 | 2 | 0 | 0 |  |

<details><summary>Ejemplos de objetivos y textos chicos</summary>

**< 44 px:**
- a.saltar.saltar-local "Ir a los resultados" 1×1
- input "" 41×44
- input "Marcar «Paso 1: Corta las piezas» como h" 24×24
- input "Marcar «Paso 2: Une el forro al delanter" 24×24
- input "Marcar «Paso 3: Cose la entrepierna» com" 24×24
- input "Marcar «Paso 4: Cose los costados» como " 24×24
- input "Marcar «Paso 5: Arma los tirantes» como " 24×24
- input "Marcar «Paso 6: Pega los tirantes al del" 24×24
- input "Marcar «Step 1: Bust Darts» como hecho" 24×24
- input "Marcar «Step 2: Follow Simon's Instructi" 24×24
- input "" 24×24
- a "La República" 95×21
- a "Alegra" 48×21
- a "Coltebienes" 87×21

**Texto < 14 px:**
- span.visualmente-oculto "Ver la hoja en grande" 13.3333px
- strong "Rosa Pérez" 13.3333px

**Cuerpo < 16 px:**
- p.atribucion "Diseño propio de ConfeccIA (licencia MIT" 14px
- li "Contorno de pecho" 15px
- li "Contorno de cintura" 15px
- li "Contorno de glúteo" 15px
- p.atribucion "Basado en "Aaron A-shirt" de Joost De Co" 14px
- p.avance "0 de 9 pasos hechos" 15px
- p.atribucion "Diseño y paso a paso de ConfeccIA (licen" 14px
- p.atribucion "Basado en "Simone button-down shirt" de " 14px
- p.avance "0 de 2 pasos hechos" 15px
- p.atribucion "Instrucciones e imágenes de FreeSewing (" 14px
- p.estado "Guardado hace un momento" 15px
- p.estado "Guardado" 15px
- p.error-campo "900 cm es demasiado. ¿Querías decir 90?" 15px

</details>

## zoom200

| Pantalla | Título | axe (crít/ser/mod/lev) | Controles | < 24 | < 44 | Texto < 14 | Cuerpo < 16 | Desborde |
|---|---|---|---|---|---|---|---|---|
| a01-catalogo | Catálogo de patrones – ConfeccIA | 0/0/0/0 | 113 | 1 | 9 | 0 | 0 |  |
| a02-busqueda | Catálogo de patrones – ConfeccIA | 0/0/0/0 | 26 | 1 | 10 | 0 | 0 |  |
| a03-busqueda-sin-resultados | Catálogo de patrones – ConfeccIA | 0/0/0/0 | 22 | 1 | 11 | 0 | 0 |  |
| a04-diseno | Vestido de baño enterizo clásico: Molde – ConfeccIA | 0/0/0/0 | 61 | 0 | 16 | 0 | 9 |  |
| a05-diseno-ficha-y-plano | Vestido de baño enterizo clásico: Ficha y plano – ConfeccIA | 0/0/0/0 | 33 | 0 | 1 | 0 | 17 |  |
| a06-molde-propio | Vestido de baño enterizo clásico: Molde – ConfeccIA | 0/0/0/0 | 61 | 0 | 16 | 0 | 9 |  |
| a07-molde-freesewing | Camiseta esqueleto Aaron: Molde – ConfeccIA | 0/0/0/0 | 57 | 0 | 17 | 0 | 9 |  |
| a08-tizada | Camiseta esqueleto Aaron: Molde – ConfeccIA | 0/0/0/0 | 67 | 4 | 24 | 0 | 11 |  |
| a09-proyector | Camiseta esqueleto Aaron: Molde – ConfeccIA | 0/0/0/0 | 7 | 0 | 0 | 0 | 0 |  |
| a10-paso-a-paso | Vestido de baño enterizo clásico: Paso a paso – ConfeccIA | 0/0/0/0 | 34 | 0 | 0 | 0 | 4 |  |
| a11-paso-a-paso-en-ingles | Camisa Simone: Paso a paso – ConfeccIA | 0/0/0/0 | 19 | 0 | 0 | 0 | 4 |  |
| a12-pide-sesion | Tus fichas, guardadas en un solo lugar – ConfeccIA | 0/0/0/0 | 8 | 0 | 0 | 0 | 0 |  |
| a13-revision-modista | Revisión de plantillas con una modista – ConfeccIA | 0/0/0/0 | 23 | 0 | 15 | 0 | 0 |  |
| a14-ruta-desconocida | No encontramos esta página – ConfeccIA | 0/0/0/0 | 9 | 0 | 1 | 0 | 0 |  |
| b01-mis-fichas-vacia | Mis fichas – ConfeccIA | 0/0/0/0 | 12 | 0 | 4 | 0 | 0 |  |
| b02-menu-cuenta | Mis fichas – ConfeccIA | 0/0/0/0 | 16 | 0 | 4 | 0 | 0 |  |
| b03-mis-costos | Mis costos – ConfeccIA | 0/0/0/0 | 160 | 12 | 127 | 0 | 16 |  |
| b03b-mis-costos-contador | Mis costos – ConfeccIA | 0/0/0/0 | 160 | 12 | 127 | 0 | 16 |  |
| b04-mis-datos | Mis datos – ConfeccIA | 0/0/0/0 | 10 | 0 | 1 | 0 | 1 |  |
| b05-ficha-y-plano-con-sesion | Vestido de baño enterizo clásico: Ficha y plano – ConfeccIA | 0/0/0/0 | 40 | 0 | 1 | 0 | 16 |  |
| b06-arma-tu-taller | Arma tu taller – ConfeccIA | 0/0/0/0 | 12 | 0 | 1 | 0 | 1 |  |
| b06b-arma-tu-taller-tallas | Arma tu taller – ConfeccIA | 0/0/0/0 | 21 | 0 | 2 | 0 | 2 |  |
| b06c-arma-tu-taller-tarifas | Arma tu taller – ConfeccIA | 0/0/0/0 | 16 | 0 | 5 | 0 | 2 |  |
| b06d-arma-tu-taller-listo | Arma tu taller – ConfeccIA | 0/0/0/0 | 10 | 0 | 2 | 0 | 1 |  |
| b06e-mi-taller | Mi taller – ConfeccIA | 0/0/0/0 | 28 | 0 | 5 | 0 | 4 |  |
| b07-editor-desde-diseno | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 110 | 1 | 63 | 1 | 6 |  |
| b08-hoja-materiales (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 69 | 0 | 50 | 1 | 6 |  |
| b09-hoja-procesos (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 89 | 0 | 70 | 1 | 4 |  |
| b10-hoja-costos (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 29 | 0 | 8 | 1 | 4 |  |
| b11-cotizacion (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 30 | 1 | 11 | 1 | 2 |  |
| b12-compras (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 24 | 0 | 9 | 1 | 3 |  |
| b13-orden-de-corte (zona) | Ficha VB-001 – ConfeccIA | 0/0/0/0 | 22 | 0 | 6 | 1 | 3 |  |
| b14-molde-del-proyecto | Molde de la ficha: Vestido de baño enterizo clásico – ConfeccIA | 0/0/0/0 | 58 | 0 | 18 | 0 | 8 |  |
| b15-editor-en-blanco | Ficha FT-001 – ConfeccIA | 0/0/0/0 | 64 | 1 | 34 | 1 | 2 |  |
| b16-mis-fichas-con-fichas | Mis fichas – ConfeccIA | 0/0/0/0 | 11 | 0 | 1 | 0 | 0 |  |
| c01-foto-vacia | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 9 | 0 | 0 | 0 | 2 |  |
| c02-foto-cargada | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 13 | 1 | 3 | 0 | 2 |  |
| c03-foto-sugerencias | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 18 | 1 | 7 | 0 | 2 |  |
| c04-dialogo-disenos | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 25 | 1 | 7 | 0 | 2 |  |
| c05-clientas-vacia | Clientas – ConfeccIA | 0/0/0/0 | 9 | 0 | 0 | 0 | 3 |  |
| c06-clienta-nueva | Clientas – ConfeccIA | 0/0/0/0 | 51 | 0 | 1 | 0 | 3 |  |
| c07-clienta-error-medida | Clientas – ConfeccIA | 0/0/0/0 | 52 | 0 | 2 | 0 | 4 |  |
| c08-clienta-guardada | Clientas – ConfeccIA | 0/0/0/0 | 54 | 0 | 3 | 1 | 3 |  |
| d01-mis-fichas-cargando | Mis fichas – ConfeccIA | 0/0/0/0 | 8 | 0 | 0 | 0 | 1 |  |
| d02-mis-fichas-error | Mis fichas – ConfeccIA | 0/0/0/0 | 9 | 0 | 1 | 0 | 1 |  |
| d03-ficha-que-no-existe | No encontramos esta página – ConfeccIA | 0/0/0/0 | 9 | 0 | 1 | 0 | 0 |  |
| d04-editor-no-guardo | Ficha FT-001 – ConfeccIA | 0/0/0/0 | 65 | 1 | 35 | 1 | 2 |  |
| d05-foto-ia-no-disponible | Ficha desde una foto – ConfeccIA | 0/0/0/0 | 13 | 1 | 3 | 0 | 2 |  |

<details><summary>Ejemplos de objetivos y textos chicos</summary>

**< 44 px:**
- a.saltar.saltar-local "Ir a los resultados" 1×1
- button.filtro "Mujer30" 86×36
- button.filtro "Hombre11" 102×36
- button.filtro "Unisex33" 94×36
- button.filtro "Bebé2" 74×36
- button.filtro "Punto o elástica25" 157×36
- button.filtro "Mujer2" 77×36
- button.filtro "Hombre1" 93×36
- button.filtro "Unisex2" 85×36
- button.filtro "Bebé0" 74×36
- button.filtro "Punto o elástica4" 148×36
- button.filtro "Mujer0" 77×36
- button.filtro "Hombre0" 93×36
- button.filtro "Unisex0" 85×36

**Texto < 14 px:**
- span.visualmente-oculto "Ver la hoja en grande" 13.3333px
- strong "Rosa Pérez" 13.3333px

**Cuerpo < 16 px:**
- p.atribucion "Diseño propio de ConfeccIA (licencia MIT" 14px
- p.nota.paso-molde-nota "Empieza por una talla estándar; si coses" 15px
- p.nota.paso-molde-nota "Cada cambio se ve al instante. Si no sab" 15px
- p.nota.paso-molde-nota "El borde extra para coser: 1 cm lo común" 15px
- p.nota "Vestido de baño de una pieza, con tirant" 15px
- p.nota "Entra con Google para guardar la ficha. " 15px
- li "Contorno de pecho" 15px
- p.atribucion "Basado en "Aaron A-shirt" de Joost De Co" 14px
- p.nota "Sale del molde, con las opciones del dis" 15px
- p.avance "0 de 9 pasos hechos" 15px
- p.atribucion "Diseño y paso a paso de ConfeccIA (licen" 14px
- p.atribucion "Basado en "Simone button-down shirt" de " 14px
- p.avance "0 de 2 pasos hechos" 15px
- p.atribucion "Instrucciones e imágenes de FreeSewing (" 14px

</details>

