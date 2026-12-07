# Lighthouse "antes" (móvil, Lighthouse 12, servidor de pruebas)

| Ruta | Rendimiento | Accesibilidad | Buenas prácticas | FCP | LCP | CLS | Elemento LCP |
|---|---|---|---|---|---|---|---|
| Catálogo `#/` | 91 | 100 | 100 | 1,8 s | 3,4 s | 0 | Primera lámina (`img.lamina`, `loading="lazy"`) |
| Diseño, Ficha y plano | 89 | 100 | 100 | 1,8 s | 3,7 s | 0 | Plano (`img.plano`, SVG en data URL) |
| Paso a paso | 90 | 100 | 100 | 2,5 s | 3,1 s | 0,07 | `h1` |
| Mis fichas (sesión) | 95 | 100 | 100 | 2,3 s | 2,4 s | 0 | `h1` |

En las cuatro rutas, el CSS bloquea la primera pintura unos 310 ms. Los informes completos (`lighthouse/*.json`) no se versionan.
