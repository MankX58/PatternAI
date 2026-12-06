// PDF de la ficha (3k): la hoja del taller y las hojas adicionales (las mismas `ExtraSheet` del Excel, así que los
// números cuadran), en A4 o carta. Cada página se dibuja en un canvas a 200 ppp y va como JPEG al PDF propio de la 2d.
// Primero se diseña (medir y repartir en páginas) y luego se dibuja, para poner "página n de N".
import type { MisCostos } from '../../shared/schemas/costos.ts'
import type { FichaDoc } from '../../shared/schemas/ficha.ts'
import { armarCosteo, completarCosteo, escandallo } from '../costos/escandallo.ts'
import { hojaCorte, hojasCosto } from '../costos/hojas.ts'
import { TABLA } from '../costos/tabla.ts'
import type { Block, Cell, ExtraSheet } from '../lib/xlsx-patch/extra-sheets.ts'
import { pdf, type PaginaPdf } from '../molde/pdf.ts'

export type PapelFicha = 'a4' | 'carta'
const PAPEL: Record<PapelFicha, { ancho: number; alto: number }> = { a4: { ancho: 210, alto: 297 }, carta: { ancho: 215.9, alto: 279.4 } }
const PPP = 200
const K = PPP / 25.4 // px por mm
const M = 10 // margen en mm
const TINTA = '#1e1b18'
const LINEA = '#8a8178'
const VERDE = '#c4e5c0' // encabezados (los mismos rellenos que las hojas del Excel)
const AZUL = '#c9daf8' // secciones
const AZUL_SPECS = '#deebf7' // cuadro de especificaciones del formato
const FUENTE = '"Atkinson Hyperlegible Next", Arial, sans-serif'

type Kind = Block['columns'][number]['kind']
const entero = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 })
const dos = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const num = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 4 })

/** Texto de una celda como lo muestra el Excel: moneda sin decimales ($ 12.345), con dos, o número. Puro. */
export function mostrar(c: Cell | undefined, kind?: Kind): string {
  if (c === null || c === undefined || c === '') return ''
  const v = typeof c === 'object' ? c.v : c
  if (typeof v === 'string') return v
  const k = typeof c === 'object' && c.money ? 'money' : kind
  if (k === 'money') return `$ ${entero.format(v)}`
  if (k === 'money2') return `$ ${dos.format(v)}`
  return num.format(v)
}

export interface EntradaPdfFicha {
  /** Sin ficha, solo las hojas (la revisión de plantillas, 3l). */
  doc?: FichaDoc
  plano?: Blob
  paletas: (Blob | undefined)[]
  /** Pie de página y título del PDF cuando no hay ficha. */
  pie?: string
  hojas: ExtraSheet[]
  /** Páginas con una imagen al final (la tizada de la orden de corte, 4f); acostada si es más ancha que alta. */
  anexos?: { titulo: string; imagen: Blob }[]
  papel: PapelFicha
  /** Rótulos del formato del taller (FECHA, MARCA…), por clave de i18n `pdfFicha.*`. */
  t: (k: string) => string
}

/** Las hojas adicionales de la ficha, como las arma el export del Excel (server/sheets.ts). */
export function hojasDeFicha(doc: FichaDoc, mc: Partial<MisCostos> | undefined, hoy: string): ExtraSheet[] {
  const c = doc.costeo ? completarCosteo(doc, TABLA, mc, doc.costeo) : armarCosteo(doc, TABLA, mc, hoy)
  const corte = hojaCorte(doc)
  return [...(corte ? [corte] : []), ...hojasCosto(doc, escandallo(doc, c), c)]
}

async function bitmap(b?: Blob) {
  return b ? createImageBitmap(b).catch(() => undefined) : undefined
}

type Dibujo = (ctx: CanvasRenderingContext2D) => void

export async function pdfFicha({ doc, plano, paletas, hojas, anexos = [], papel, t, pie }: EntradaPdfFicha): Promise<Blob> {
  const { ancho, alto } = PAPEL[papel]
  const W = ancho - 2 * M
  await document.fonts.load(`12px ${FUENTE}`).catch(() => undefined)
  const canvas = document.createElement('canvas')
  const c2d = canvas.getContext('2d')
  if (!c2d) throw new Error('canvas')
  const ctx: CanvasRenderingContext2D = c2d
  const [imgPlano, ...imgPaletas] = await Promise.all([bitmap(plano), ...[0, 1, 2].map((i) => bitmap(paletas[i]))])

  const letra = (mm: number, peso = 400) => void (ctx.font = `${peso} ${mm * K}px ${FUENTE}`)
  const lineas = (s: string, anchoMm: number, mm: number, peso = 400): string[] => {
    letra(mm, peso)
    const out: string[] = []
    for (const parrafo of s.split('\n')) {
      let l = ''
      for (const p of parrafo.split(' ')) {
        const prueba = l ? `${l} ${p}` : p
        if (l && ctx.measureText(prueba).width > anchoMm * K) {
          out.push(l)
          l = p
        } else l = prueba
      }
      out.push(l)
    }
    return out
  }
  const texto = (s: string, x: number, y: number, mm: number, o: { peso?: number; alinear?: CanvasTextAlign; color?: string; max?: number } = {}) => {
    letra(mm, o.peso)
    ctx.fillStyle = o.color ?? TINTA
    ctx.textAlign = o.alinear ?? 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(s, x * K, y * K, o.max ? o.max * K : undefined)
  }
  const caja = (x: number, y: number, w: number, h: number, relleno?: string) => {
    if (relleno) {
      ctx.fillStyle = relleno
      ctx.fillRect(x * K, y * K, w * K, h * K)
    }
    ctx.strokeStyle = LINEA
    ctx.lineWidth = 0.25 * K
    ctx.strokeRect(x * K, y * K, w * K, h * K)
  }
  /** Celda "ETIQUETA valor" como en el formato (etiqueta en negrita y valor en la misma celda). */
  const celda = (etiqueta: string, valor: string, x: number, y: number, w: number, h: number) => {
    caja(x, y, w, h)
    letra(3, 700)
    const we = ctx.measureText(`${etiqueta} `).width / K
    texto(etiqueta, x + 1.5, y + h / 2, 3, { peso: 700 })
    texto(valor, x + 1.5 + we, y + h / 2, 3, { max: w - 3 - we })
  }
  const imagen = (img: ImageBitmap | undefined, x: number, y: number, w: number, h: number) => {
    if (!img) return
    const s = Math.min((w - 2) / img.width, (h - 2) / img.height)
    const iw = img.width * s
    const ih = img.height * s
    ctx.drawImage(img, (x + (w - iw) / 2) * K, (y + (h - ih) / 2) * K, iw * K, ih * K)
  }

  // ---- Página 1: la hoja del taller (A1:L18) ----
  const m = doc?.meta
  const col = W / 12
  const hojaTaller: Dibujo = () => {
    if (!doc || !m) return
    let y = M
    caja(M, y, W, 9)
    texto(t('pdfFicha.titulo'), M + W / 2, y + 4.5, 5, { peso: 700, alinear: 'center' })
    y += 9
    const fila = (celdas: [string, string, number][]) => {
      let x = M
      for (const [e, v, n] of celdas) {
        celda(e, v, x, y, n * col, 7)
        x += n * col
      }
      y += 7
    }
    fila([[t('pdfFicha.fecha'), m.fecha.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1'), 4], [t('pdfFicha.responsable'), m.responsable, 6], [t('pdfFicha.ficha'), m.ficha, 2]])
    fila([[t('pdfFicha.marca'), m.marca, 6], [t('pdfFicha.linea'), m.linea, 6]])
    fila([[t('pdfFicha.coleccion'), m.coleccion, 6], [t('pdfFicha.tipo'), m.tipoPrenda, 6]])
    // Descripción: crece con el texto (entre 14 y 32 mm).
    const ld = lineas(`${t('pdfFicha.descripcion')} ${m.descripcion}`, W - 3, 3)
    const hd = Math.min(32, Math.max(14, ld.length * 4.2 + 3))
    caja(M, y, W, hd)
    letra(3, 700)
    const we = ctx.measureText(`${t('pdfFicha.descripcion')} `).width / K
    lineas(`${t('pdfFicha.descripcion')} ${m.descripcion}`, W - 3, 3)
      .slice(0, Math.floor((hd - 3) / 4.2))
      .forEach((l, i) => {
        if (i === 0) {
          texto(t('pdfFicha.descripcion'), M + 1.5, y + 3.6, 3, { peso: 700 })
          texto(l.slice(t('pdfFicha.descripcion').length + 1), M + 1.5 + we, y + 3.6, 3)
        } else texto(l, M + 1.5, y + 3.6 + i * 4.2, 3)
      })
    y += hd
    caja(M, y, W, 6, AZUL)
    texto(t('pdfFicha.planos'), M + W / 2, y + 3, 3.4, { peso: 700, alinear: 'center' })
    y += 6
    // Abajo va lo fijo: curvas (3 × 6 mm), título de variantes (6), paletas (28) y la tabla de telas (3 × 6).
    const abajo = 18 + 6 + 28 + 18
    const hp = alto - M - abajo - y
    // Especificaciones a la izquierda (4 columnas) sobre azul claro, como el cuadro de texto; el plano a la derecha.
    caja(M, y, 4 * col, hp, AZUL_SPECS)
    const specs = doc.specs.filter((s) => s.label.trim() || s.text.trim())
    let mm = 2.8
    const medir = (tam: number) => specs.reduce((h, s) => h + lineas(`${s.label}: ${s.text}`, 4 * col - 4, tam).length * tam * 1.35 + tam * 0.6, 0)
    while (mm > 2 && medir(mm) > hp - 4) mm -= 0.1
    let ys = y + 2 + mm / 2
    for (const s of specs) {
      const ls = lineas(`${s.label}: ${s.text}`, 4 * col - 4, mm)
      letra(mm, 700)
      const wl = ctx.measureText(`${s.label}:`).width / K
      ls.forEach((l, i) => {
        if (ys > y + hp - 2) return
        if (i === 0) {
          texto(`${s.label}:`, M + 2, ys, mm, { peso: 700 })
          texto(l.slice(s.label.length + 1), M + 2 + wl, ys, mm)
        } else texto(l, M + 2, ys, mm)
        ys += mm * 1.35
      })
      ys += mm * 0.6
    }
    caja(M + 4 * col, y, 8 * col, hp)
    imagen(imgPlano, M + 4 * col, y, 8 * col, hp)
    y += hp
    // Curva de tallas (8 columnas: rótulo + 7 tallas) y curva de color (4 columnas).
    caja(M, y, 8 * col, 6, VERDE)
    texto(t('pdfFicha.curvaTallas'), M + 4 * col, y + 3, 3, { peso: 700, alinear: 'center' })
    caja(M + 8 * col, y, 4 * col, 6, VERDE)
    texto(t('pdfFicha.curvaColor'), M + 10 * col, y + 3, 3, { peso: 700, alinear: 'center' })
    y += 6
    for (const [r, rotulo] of [[0, t('pdfFicha.talla')], [1, t('pdfFicha.cantidad')]] as const) {
      caja(M, y, col, 6)
      texto(rotulo, M + col / 2, y + 3, 2.4, { peso: 700, alinear: 'center', max: col - 1 })
      for (let i = 0; i < 7; i++) {
        caja(M + (i + 1) * col, y, col, 6)
        const tl = doc.tallas[i]
        const v = r === 0 ? (tl?.nombre ?? '') : tl?.cantidad == null ? '' : String(tl.cantidad)
        texto(v, M + (i + 1.5) * col, y + 3, 3, { peso: r === 0 ? 700 : 400, alinear: 'center', max: col - 1 })
      }
      caja(M + 8 * col, y, col, 6)
      texto(r === 0 ? t('pdfFicha.color') : t('pdfFicha.cantidad'), M + 8.5 * col, y + 3, 2.4, { peso: 700, alinear: 'center', max: col - 1 })
      caja(M + 9 * col, y, 3 * col, 6)
      const cc = doc.curvaColor
      texto(r === 0 ? cc.color : cc.cantidad == null ? '' : String(cc.cantidad), M + 10.5 * col, y + 3, 3, { alinear: 'center', max: 3 * col - 2 })
      y += 6
    }
    caja(M, y, W, 6, AZUL)
    texto(t('pdfFicha.variantes'), M + W / 2, y + 3, 3.4, { peso: 700, alinear: 'center' })
    y += 6
    doc.variantes.forEach((v, i) => {
      const x = M + i * 4 * col
      caja(x, y, 4 * col, 28)
      imagen(imgPaletas[i], x, y, 4 * col, 28)
      const filas: [string, typeof v.base | null][] = [['', null], [t('pdfFicha.telaBase'), v.base], [t('pdfFicha.telaComp'), v.comp]]
      filas.forEach(([rotulo, tela], r) => {
        const yy = y + 28 + r * 6
        caja(x, yy, col, 6)
        texto(rotulo, x + col / 2, yy + 3, 2.2, { peso: 700, alinear: 'center', max: col - 1 })
        ;(['color', 'codigo', 'hilo'] as const).forEach((k, j) => {
          caja(x + (j + 1) * col, yy, col, 6)
          texto(tela ? tela[k] : t(`pdfFicha.${k}`), x + (j + 1.5) * col, yy + 3, tela ? 2.6 : 2.4, { peso: tela ? 400 : 700, alinear: 'center', max: col - 1 })
        })
      })
    })
  }

  // ---- Hojas adicionales: tablas repartidas en páginas, con el encabezado del bloque repetido ----
  const paginas: Dibujo[][] = doc ? [[hojaTaller]] : []
  const FS = 2.7 // letra de las tablas (mm)
  const LH = FS * 1.35
  const fondo = alto - M - 4
  for (const hoja of hojas) {
    let pagina: Dibujo[] = []
    paginas.push(pagina)
    let y = M
    const nueva = (sigue: string) => {
      pagina = []
      paginas.push(pagina)
      y = M
      const yy = y
      pagina.push(() => texto(`${hoja.title} (${sigue})`, M, yy + 3, 3.6, { peso: 700 }))
      y += 8
    }
    const titulo = y
    pagina.push(() => texto(hoja.title, M + W / 2, titulo + 4, 5, { peso: 700, alinear: 'center' }))
    y += 10
    for (const [e, v] of hoja.meta ?? []) {
      const ls = lineas(v, W - 38, FS)
      const h = ls.length * LH + 2
      const yy = y
      pagina.push(() => {
        caja(M, yy, 36, h)
        caja(M + 36, yy, W - 36, h)
        texto(e, M + 1.5, yy + 1 + LH / 2, FS, { peso: 700, max: 33 })
        ls.forEach((l, i) => texto(l, M + 37.5, yy + 1 + LH / 2 + i * LH, FS))
      })
      y += h
    }
    for (const b of hoja.blocks) {
      const anchos = b.columns.map((_, i) => (b.widths ?? hoja.widths)?.[i] ?? 18)
      const total = anchos.reduce((a, n) => a + n, 0)
      const fr = anchos.map((n) => (n / total) * W)
      const x = (i: number) => M + fr.slice(0, i).reduce((a, n) => a + n, 0)
      const w = (i: number) => fr[i] ?? 0
      const derecha = (k: Kind) => k === 'number' || k === 'money' || k === 'money2'
      type Col = { x: number; w: number }
      const todas: Col[] = b.columns.map((_, i) => ({ x: x(i), w: w(i) }))
      const altoFila = (celdas: string[], peso = 400, cols = todas) => Math.max(peso === 400 ? (b.altoMin ?? 0) : 0, Math.max(...celdas.map((s, i) => lineas(s, (cols[i]?.w ?? 0) - 2, FS, peso).length)) * LH + 2)
      /** Una fila de la tabla; `cols` une celdas (la fila de total, como la combinación del Excel). */
      const fila = (celdas: string[], o: { relleno?: string; peso?: number; kinds?: Kind[]; centrar?: boolean; cols?: Col[] }) => {
        const cols = o.cols ?? todas
        const h = altoFila(celdas, o.peso, cols)
        if (y + h > fondo) nueva(t('pdfFicha.continua'))
        const yy = y
        pagina.push(() =>
          celdas.forEach((s, i) => {
            const c = cols[i] ?? { x: M, w: 0 }
            caja(c.x, yy, c.w, h, o.relleno)
            const k = o.kinds?.[i]
            lineas(s, c.w - 2, FS, o.peso).forEach((l, j) =>
              texto(l, o.centrar ? c.x + c.w / 2 : derecha(k) ? c.x + c.w - 1 : c.x + 1, yy + 1 + LH / 2 + j * LH, FS, { peso: o.peso, alinear: o.centrar ? 'center' : derecha(k) ? 'right' : 'left' }),
            )
          }),
        )
        y += h
      }
      y += 3
      const encabezado = b.columns.map((c) => c.header)
      // La sección no se queda sola al final de una página: con ella van el encabezado y una fila.
      if (y + 7 + altoFila(encabezado, 700) + LH + 2 > fondo) nueva(t('pdfFicha.continua'))
      if (b.title) {
        const yy = y
        pagina.push(() => {
          caja(M, yy, W, 7, AZUL)
          texto(b.title, M + 1.5, yy + 3.5, FS, { peso: 700, max: W - 3 })
        })
        y += 7
      }
      fila(encabezado, { relleno: VERDE, peso: 700, centrar: true })
      for (const r of b.rows) {
        const celdas = b.columns.map((c, i) => mostrar(r[i], c.kind))
        if (y + altoFila(celdas) > fondo) {
          nueva(t('pdfFicha.continua'))
          fila(encabezado, { relleno: VERDE, peso: 700, centrar: true })
        }
        fila(celdas, { kinds: b.columns.map((c) => c.kind) })
      }
      const tot = b.total
      if (tot) {
        const u = b.columns.length - 1
        const suma = b.rows.reduce((a, r) => a + (typeof r[u] === 'number' ? (r[u] as number) : r[u] && typeof r[u] === 'object' ? (r[u] as { v: number }).v : 0), 0)
        const kind = tot.kind ?? b.columns[u]?.kind
        const valor = mostrar(Math.round(suma * 1e6) / 1e6, kind)
        if (u >= 2) fila([tot.label, valor], { peso: 700, kinds: [undefined, kind], cols: [{ x: M, w: x(u) - M }, { x: x(u), w: w(u) }] })
        else fila(b.columns.map((_, i) => (i === 0 ? tot.label : i === u ? valor : '')), { peso: 700, kinds: b.columns.map((_, i) => (i === u ? kind : undefined)) })
      }
    }
  }

  for (const a of anexos) {
    const img = await bitmap(a.imagen)
    if (!img) continue
    paginas.push([
      () => texto(a.titulo, M + W / 2, M + 4, 5, { peso: 700, alinear: 'center' }),
      () => {
        // La tizada es larga: si es más ancha que alta, va acostada a lo largo de la hoja.
        const [x, y, w, h] = [M, M + 12, W, fondo - M - 12]
        const girar = img.width > img.height
        const [iw, ih] = girar ? [img.height, img.width] : [img.width, img.height]
        const s = Math.min(w / iw, h / ih)
        ctx.save()
        ctx.translate((x + w / 2) * K, (y + (ih * s) / 2) * K)
        if (girar) ctx.rotate(Math.PI / 2)
        ctx.drawImage(img, (-img.width * s * K) / 2, (-img.height * s * K) / 2, img.width * s * K, img.height * s * K)
        ctx.restore()
      },
    ])
  }

  // ---- Dibujar ----
  const salida: PaginaPdf[] = []
  const N = paginas.length
  for (const [n, dibujos] of paginas.entries()) {
    canvas.width = Math.round(ancho * K)
    canvas.height = Math.round(alto * K)
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    for (const d of dibujos) d(ctx)
    if (n > 0 || !doc) texto(`${pie ?? [m?.ficha, m?.tipoPrenda].filter(Boolean).join(' · ')}   ·   ${t('pdfFicha.pagina').replace('{{n}}', String(n + 1)).replace('{{total}}', String(N))}`, M + W, alto - M / 2, 2.4, { alinear: 'right', color: LINEA })
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.9))
    if (!blob) throw new Error('jpeg')
    salida.push({ ancho, alto, jpeg: new Uint8Array(await blob.arrayBuffer()), px: canvas.width, py: canvas.height })
  }
  return new Blob([pdf(salida, m ? `Ficha ${m.ficha}` : (pie ?? '')) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' })
}
