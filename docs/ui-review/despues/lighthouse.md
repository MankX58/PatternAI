# Lighthouse "después" (móvil, Lighthouse 12.8.2, servidor de pruebas)

Mismas condiciones que el "antes": Chromium de Playwright (HeadlessChrome 159) y simulación móvil por defecto. Cada ruta se midió varias veces y se da la mediana, que es lo que recomienda Lighthouse: la simulación cambia de una corrida a otra.

| Ruta | Rendimiento (mediana) | Rango | Antes | Accesibilidad | Buenas prácticas | FCP | LCP | CLS | Elemento LCP |
|---|---|---|---|---|---|---|---|---|---|
| Catálogo `#/` (3 corridas) | 95 | 94–95 | 91 | 100 | 100 | 2,1 s | 2,7 s | 0 | Texto de la introducción (`p`) |
| Diseño, Ficha y plano (10) | 93 | 92–96 | 87–90 | 100 | 100 | 2,4 s | 2,9 s | 0 | Plano (`img.plano`, SVG en data URL) |
| Paso a paso (3) | 91 | 91–93 | 90 | 100 | 100 | 2,3 s | 2,9 s | 0,07 | Nota de la lista de corte (`p.nota`) |
| Mis fichas, con sesión (5) | 96 | 95–96 | 95 | 100 | 100 | 1,5 s | 2,8 s | 0 | Estado vacío (`p`) |

## Qué se cambió para el rendimiento (2026-12-07)

- **Fraunces solo con el eje de peso** (37 KB en vez de 67): sin el eje de tamaño óptico, aprobado por la usuaria. Los títulos cambian un poco de dibujo (PLAN.md §9).
- **Página del diseño:** "Crear ficha" y la plantilla del tipo de prenda se montan en el cuadro siguiente al del plano (`requestAnimationFrame`). Antes sus módulos (unos 45 KB) se pedían junto con el plano y Lighthouse los contaba en su camino.
- **Mis fichas:** la lista espera también a la marca. Si la lista llegaba primero, la invitación "Arma tu taller" aparecía encima y empujaba el estado vacío (CLS 0,11 en una de tres corridas).

## Cómo se llegó a 90 estable en la página del diseño

- El "antes" (commit `f9d9fe2`), construido otra vez y medido el mismo día en la misma máquina, dio 90, 89 y 87.
- Con la fuente nueva y "Crear ficha" montado en un efecto, daba entre 86 y 95. Cuando el efecto corría enseguida, "Crear ficha" se pedía antes de la pintura que observa Lighthouse, y el LCP simulado subía de 2,7 a 3,7 s.
- Con `requestAnimationFrame`, 10 de 10 corridas dieron entre 92 y 96.

Los informes completos (`lighthouse/*.json`) no se versionan.
