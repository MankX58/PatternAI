// Impresión del molde a escala real en hojas carta o A4: hoja de armado (cuadro de prueba de 5 cm y mapa)
// y una hoja por cada trozo del molde, con su etiqueta (A1, A2…) y las vecinas en cada borde.
// Se imprime desde un iframe con @page; "Guardar como PDF" sale del mismo diálogo del navegador.

export const PAPELES = {
  carta: { ancho: 215.9, alto: 279.4 },
  a4: { ancho: 210, alto: 297 },
} as const
export type Papel = keyof typeof PAPELES

/** Margen de cada hoja en mm: la mayoría de impresoras no imprime en el borde. */
export const MARGEN = 10
export const CUADRO_PRUEBA = 50 // mm

export interface Hoja {
  etiqueta: string
  fila: number
  col: number
  /** Esquina del trozo dentro del molde, en mm. */
  x: number
  y: number
}

export interface Mosaico {
  horizontal: boolean
  /** Tamaño de la hoja y del área útil (sin margen), en mm. */
  hoja: { ancho: number; alto: number }
  util: { ancho: number; alto: number }
  filas: number
  columnas: number
  hojas: Hoja[]
}

const letra = (n: number) => (n < 26 ? '' : String.fromCharCode(64 + Math.floor(n / 26))) + String.fromCharCode(65 + (n % 26))
export const etiqueta = (fila: number, col: number) => `${letra(fila)}${col + 1}`

/** Reparte el molde en hojas; usa la orientación que gaste menos papel (en empate, vertical). */
export function mosaico(ancho: number, alto: number, papel: Papel): Mosaico {
  const p = PAPELES[papel]
  const opciones = [false, true].map((horizontal) => {
    const hoja = horizontal ? { ancho: p.alto, alto: p.ancho } : { ancho: p.ancho, alto: p.alto }
    const util = { ancho: hoja.ancho - 2 * MARGEN, alto: hoja.alto - 2 * MARGEN }
    const columnas = Math.max(1, Math.ceil(ancho / util.ancho - 1e-9))
    const filas = Math.max(1, Math.ceil(alto / util.alto - 1e-9))
    const hojas: Hoja[] = []
    for (let f = 0; f < filas; f++)
      for (let c = 0; c < columnas; c++) hojas.push({ etiqueta: etiqueta(f, c), fila: f, col: c, x: c * util.ancho, y: f * util.alto })
    return { horizontal, hoja, util, filas, columnas, hojas }
  })
  const [v, h] = opciones as [Mosaico, Mosaico]
  return h.hojas.length < v.hojas.length ? h : v
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const mm = (n: number) => `${Math.round(n * 100) / 100}mm`

export interface Textos {
  titulo: string
  detalles: string[]
  armado: string
  prueba: string
  instrucciones: string[]
  hoja: (etiqueta: string, n: number, total: number) => string
  leyenda?: { nombre: string; color: string }[]
}

/** HTML completo para imprimir. `svgUrl` es el molde (blob: o data:) a tamaño real en mm. */
export function documentoImpresion(svgUrl: string, ancho: number, alto: number, papel: Papel, t: Textos): string {
  const m = mosaico(ancho, alto, papel)
  const { hoja, util } = m
  const img = (x: number, y: number) =>
    `<img src="${esc(svgUrl)}" alt="" style="position:absolute;left:${mm(-x)};top:${mm(-y)};width:${mm(ancho)};height:${mm(alto)}">`
  // Mapa: el molde reducido con la cuadrícula de hojas encima.
  // El mapa abarca todas las hojas completas (la última fila y columna pueden quedar a medias de molde).
  const total = { ancho: m.columnas * util.ancho, alto: m.filas * util.alto }
  const escala = Math.min((util.ancho - 4) / total.ancho, 120 / total.alto)
  const mapa = `<div class="mapa" style="width:${mm(total.ancho * escala)};height:${mm(total.alto * escala)}">
    <img src="${esc(svgUrl)}" alt="" style="position:absolute;left:0;top:0;width:${mm(ancho * escala)};height:${mm(alto * escala)}">
    ${m.hojas.map((h) => `<span style="left:${mm(h.x * escala)};top:${mm(h.y * escala)};width:${mm(util.ancho * escala)};height:${mm(util.alto * escala)}">${h.etiqueta}</span>`).join('')}
  </div>`
  const vecina = (h: Hoja, df: number, dc: number) => {
    const f = h.fila + df
    const c = h.col + dc
    return f >= 0 && c >= 0 && f < m.filas && c < m.columnas ? etiqueta(f, c) : ''
  }
  const paginas = m.hojas.map((h, i) => {
    const bordes = [
      ['arriba', vecina(h, -1, 0)],
      ['abajo', vecina(h, 1, 0)],
      ['izquierda', vecina(h, 0, -1)],
      ['derecha', vecina(h, 0, 1)],
    ]
      .filter(([, v]) => v)
      .map(([lado, v]) => `<span class="vecina ${lado}">${v}</span>`)
      .join('')
    return `<section class="pagina" data-hoja="${h.etiqueta}">
      <div class="area">${img(h.x, h.y)}${bordes}<span class="rotulo">${esc(t.hoja(h.etiqueta, i + 1, m.hojas.length))}</span></div>
    </section>`
  })
  const leyenda = t.leyenda?.length
    ? `<ul class="leyenda">${t.leyenda.map((l) => `<li><span style="background:${esc(l.color)}"></span>${esc(l.nombre)}</li>`).join('')}</ul>`
    : ''
  return `<!DOCTYPE html><html lang="es-CO"><head><meta charset="utf-8"><title>${esc(t.titulo)}</title><style>
@page{size:${mm(hoja.ancho)} ${mm(hoja.alto)};margin:0}
*{box-sizing:border-box}
html,body{margin:0;padding:0;font-family:'Atkinson Hyperlegible Next',Arial,sans-serif;color:#1e1b18;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pagina{width:${mm(hoja.ancho)};height:${mm(hoja.alto)};padding:${mm(MARGEN)};break-after:page;overflow:hidden}
.pagina:last-child{break-after:auto}
.area{position:relative;width:${mm(util.ancho)};height:${mm(util.alto)};overflow:hidden;outline:0.2mm solid #8a847c}
.armado{font-size:10pt;line-height:1.35}
.armado h1{font-size:15pt;margin:0 0 2mm}
.armado p,.armado li{margin:0 0 1.5mm}
.prueba{width:${mm(CUADRO_PRUEBA)};height:${mm(CUADRO_PRUEBA)};border:0.3mm solid #1e1b18;display:flex;align-items:center;justify-content:center;text-align:center;font-size:9pt;margin:3mm 0}
.mapa{position:relative;border:0.2mm solid #8a847c;margin-top:3mm;overflow:hidden}
.mapa span{position:absolute;border:0.2mm dashed #a3342c;color:#a3342c;font-size:8pt;font-weight:700;display:flex;align-items:center;justify-content:center}
.vecina{position:absolute;font-size:8pt;color:#a3342c;font-weight:700;background:#fff;padding:0 1mm}
.vecina.arriba{top:0;left:50%;transform:translateX(-50%)}.vecina.abajo{bottom:0;left:50%;transform:translateX(-50%)}
.vecina.izquierda{left:0;top:50%;transform:translateY(-50%)}.vecina.derecha{right:0;top:50%;transform:translateY(-50%)}
.rotulo{position:absolute;right:1mm;bottom:1mm;font-size:9pt;font-weight:700;background:#fff;padding:0 1mm}
.leyenda{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:3mm}.leyenda span{display:inline-block;width:6mm;height:2mm;margin-right:1mm;vertical-align:middle}
</style></head><body>
<section class="pagina"><div class="area armado">
  <h1>${esc(t.titulo)}</h1>
  ${t.detalles.map((d) => `<p>${esc(d)}</p>`).join('')}
  ${leyenda}
  <div class="prueba">${esc(t.prueba)}</div>
  <ol>${t.instrucciones.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
  <p><strong>${esc(t.armado)}</strong></p>
  ${mapa}
</div></section>
${paginas.join('\n')}
</body></html>`
}

/** Imprime un documento HTML desde un iframe oculto y lo quita al terminar. */
export function imprimir(html: string): void {
  const f = document.createElement('iframe')
  f.className = 'impresion'
  f.title = 'Impresión del molde'
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  f.srcdoc = html
  f.onload = () => {
    const w = f.contentWindow
    if (!w) return
    const imgs = [...w.document.images]
    void Promise.all(imgs.map((i) => (i.complete ? Promise.resolve() : new Promise((r) => { i.onload = i.onerror = r })))).then(() => {
      w.addEventListener('afterprint', () => setTimeout(() => f.remove(), 1000))
      w.focus()
      w.print()
    })
  }
  document.body.querySelector('iframe.impresion')?.remove()
  document.body.append(f)
}
