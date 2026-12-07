# Lighthouse "después" (móvil, Lighthouse 12.8.2, servidor de pruebas)

Mismas condiciones que el "antes": Chromium de Playwright (HeadlessChrome 159) y simulación móvil por defecto.

| Ruta | Rendimiento | Accesibilidad | Buenas prácticas | FCP | LCP | CLS | Elemento LCP |
|---|---|---|---|---|---|---|---|
| Catálogo `#/` | 93 (antes 91) | 100 | 100 | 2,5 s | 2,7 s | 0 | Texto de la introducción (`p`) |
| Diseño, Ficha y plano | 86 (antes 89) | 100 | 100 | 2,5 s | 3,6 s | 0 | Plano (`img.plano`, SVG en data URL) |
| Paso a paso | 92 (antes 90) | 100 | 100 | 1,9 s | 3,1 s | 0,07 | Nota de la lista de corte (`p.nota`) |
| Mis fichas (sesión) | 95 (antes 95) | 100 | 100 | 1,5 s | 2,9 s | 0 | Estado vacío (`p`) |

## La página del diseño no llega a 90

No es un cambio de esta revisión. El commit del "antes" (`f9d9fe2`) se construyó otra vez y se midió el mismo día, en la misma máquina, con el mismo Chromium:

| Corrida del "antes" | Rendimiento | FCP | LCP |
|---|---|---|---|
| Servidor recién arrancado (1) | 90 | 1,8 s | 3,5 s |
| Servidor recién arrancado (2) | 89 | 1,7 s | 3,6 s |
| Servidor caliente | 87 | 2,2 s | 3,6 s |

La diferencia la pone la simulación de Lighthouse:
- Si las fuentes (Fraunces y Atkinson, unos 100 KB) terminan de bajar antes de la primera pintura observada, las cuenta en el FCP simulado. Eso pasa cuando el servidor ya está caliente.
- Con el servidor recién arrancado, las fuentes llegan después y no las cuenta.

En las dos versiones, la página del diseño queda entre 86 y 90.

**Para pasar de 90 de forma estable** habría que bajar el peso de las fuentes o el camino al plano:
- La Fraunces con eje de tamaño óptico pesa 66 KB; con solo el eje de peso pesaría menos, pero cambia el dibujo de los títulos (decisión de diseño, PLAN.md §9).
- Otra opción es cargar el detalle del diseño junto con el código principal.

Los informes completos (`lighthouse/*.json`) no se versionan.
