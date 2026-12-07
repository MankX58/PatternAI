// Las hojas adicionales de la ficha: Corte y medidas (3j) y Materiales, Procesos y Costos (3h), estas con fórmulas
// vivas (cantidad × precio, sumas, costo y precio de venta enlazados entre hojas). Puro: lo usan el export del
// servidor, el PDF y los tests.
import type { Costeo } from '../../shared/schemas/costos.ts'
import type { FichaDoc } from '../../shared/schemas/ficha.ts'
import { PUNTADAS_MAQUINA } from '../../shared/schemas/plantilla.ts'
import { filas, type Block, type Cell, type ExtraSheet } from '../lib/xlsx-patch/extra-sheets.ts'
import type { Escandallo, Linea } from './escandallo.ts'

/** Nombres de máquina como en la UI (i18n plantilla.maquinas): el servidor no carga i18next. */
export const MAQUINAS: Record<string, string> = {
  plana: 'Plana',
  fileteadora: 'Fileteadora',
  recubridora: 'Recubridora',
  collarin: 'Collarín',
  zigzag: 'Zigzag',
  presilladora: 'Presilladora',
  ojaladora: 'Ojaladora',
  botonadora: 'Botonadora',
  manual: 'Manual',
  plancha: 'Plancha',
}
const LO_PONE = 'Lo pone la marca'
const r2 = (n: number) => Math.round(n * 100) / 100
const r4 = (n: number) => Math.round(n * 10000) / 10000
/** Número con coma decimal (es-CO) dentro de un texto. */
const co = (n: number) => r2(n).toLocaleString('es-CO')
const fecha = (s: string) => s.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1')
const nota = (l: Linea) => l.proveedor ?? (l.precio === null ? LO_PONE : '')

/**
 * Corte y medidas (3j): la lista de corte del molde y los puntos de medida con una columna vacía por talla, para
 * anotar la medida de la prenda terminada (no se inventan valores). Sin ninguna de las dos, no hay hoja.
 */
export function hojaCorte(doc: FichaDoc): ExtraSheet | null {
  const corte = doc.corte ?? []
  const puntos = doc.puntosMedida ?? []
  if (!corte.length && !puntos.length) return null
  const tallas = doc.tallas.map((t) => t.nombre.trim()).filter(Boolean)
  const blocks: Block[] = []
  if (corte.length)
    blocks.push({
      title: `Lista de corte${doc.origen?.talla ? ` (molde en talla ${doc.origen.talla})` : ''}`,
      columns: [{ header: 'Pieza' }, { header: 'Tela' }, { header: 'Cómo se corta' }, { header: 'Cantidad', kind: 'number' }],
      rows: corte.map((c) => [c.pieza, c.material, c.como, c.cantidad]),
    })
  if (puntos.length)
    blocks.push({
      title: 'Medidas de la prenda terminada (cm): anota la medida de cada talla',
      columns: [{ header: 'Código' }, { header: 'Punto de medida' }, { header: 'Cómo medir' }, { header: 'Tol. ± cm', kind: 'number' }, ...tallas.map((t) => ({ header: t, kind: 'number' as const }))],
      rows: puntos.map((p) => [p.codigo, p.nombre, p.comoMedir, p.tolerancia, ...tallas.map(() => null)]),
    })
  return {
    name: 'Corte y medidas',
    title: 'CORTE Y MEDIDAS',
    meta: [['Ficha', [doc.meta.ficha, doc.meta.tipoPrenda].filter(Boolean).join(' · ')]],
    widths: [22, 26, 40, 9, ...tallas.map(() => 8)],
    blocks,
  }
}

export function hojasCosto(doc: FichaDoc, e: Escandallo, c: Costeo): ExtraSheet[] {
  const p = c.parametros
  const meta: [string, string][] = [
    ['Ficha', [doc.meta.ficha, doc.meta.tipoPrenda].filter(Boolean).join(' · ')],
    ['Precios del', `${fecha(c.fecha)} (tabla ${c.tabla}; los que no tienen precio van en 0 hasta que la marca los ponga)`],
  ]

  const materiales: ExtraSheet = {
    name: 'Materiales',
    title: 'MATERIALES E INSUMOS',
    meta,
    widths: [34, 30, 14, 12, 14, 16],
    blocks: [
      {
        title: `Textiles (metros con ${co(p.merma * 100)} % de merma)`,
        columns: [{ header: 'Material' }, { header: 'Proveedor o nota' }, { header: 'Metros', kind: 'number' }, { header: 'Precio por m', kind: 'money' }, { header: 'Total', kind: 'money', formula: 'C{r}*D{r}' }],
        rows: e.telas.map((l) => [l.nombre, nota(l), r4(l.cantidad ?? 0), l.precio, r2(l.total ?? 0)]),
        total: { label: 'Total textiles' },
      },
      {
        title: 'Avíos e insumos',
        columns: [{ header: 'Avío' }, { header: 'Proveedor o nota' }, { header: 'Cantidad', kind: 'number' }, { header: 'Unidad' }, { header: 'Precio unitario', kind: 'money' }, { header: 'Total', kind: 'money', formula: 'C{r}*E{r}' }],
        rows: e.avios.map((l) => [l.nombre, l.cantidad === null ? 'Falta la cantidad' : nota(l), l.cantidad === null ? null : r4(l.cantidad), l.unidad, l.precio, r2(l.total ?? 0)]),
        total: { label: 'Total avíos' },
      },
      {
        title: `Hilos (largo de costura × factor de la puntada + ${co(p.desperdicioHilo * 100)} % de desperdicio)`,
        columns: [{ header: 'Hilo' }, { header: 'Metros', kind: 'number' }, { header: 'Precio por m', kind: 'money2' }, { header: 'Total', kind: 'money', formula: 'B{r}*C{r}' }],
        rows: e.hilos.map((l) => [l.nombre, r2(l.cantidad ?? 0), l.precio === null ? null : r4(l.precio), r2(l.total ?? 0)]),
        total: { label: 'Total hilos' },
      },
    ],
  }

  const ops = doc.operaciones ?? []
  const procesos: ExtraSheet = {
    name: 'Procesos',
    title: 'PROCESOS DE CONFECCIÓN',
    meta,
    widths: [12, 44, 16, 10, 12, 12],
    blocks: [
      {
        title: 'Operaciones en orden (minutos estándar por prenda)',
        columns: [{ header: '#', kind: 'number' }, { header: 'Operación' }, { header: 'Máquina' }, { header: 'Puntada' }, { header: 'Largo (cm)', kind: 'number' }, { header: 'Minutos', kind: 'number' }],
        // Sin puntada ni largo en lo que no cose con hilo (presillar, planchar, empacar): "—", no un vacío.
        rows: ops.map((o, i) => [i + 1, o.operacion, MAQUINAS[o.maquina] ?? o.maquina, ...(PUNTADAS_MAQUINA[o.maquina] ? [o.puntada ?? '', o.largoCm ?? null] : ['—', '—']), o.minutos ?? null]),
        total: { label: 'Minutos por prenda', kind: 'number' },
      },
      {
        title: 'Procesos externos',
        columns: [{ header: '#', kind: 'number' }, { header: 'Proceso' }, { header: 'Proveedor o nota' }, { header: 'Cantidad', kind: 'number' }, { header: 'Precio', kind: 'money' }, { header: 'Total', kind: 'money', formula: 'D{r}*E{r}' }],
        rows: e.procesos.map((l, i) => [i + 1, l.nombre, nota(l), l.cantidad, l.precio, r2(l.total ?? 0)]),
        total: { label: 'Total procesos externos' },
      },
    ],
  }

  const [fT, fA, fH] = filas(materiales)
  const [fO, fX] = filas(procesos)
  const ref = (hoja: string, col: string, f?: { total: number }) => (f ? `${hoja}!${col}${f.total}` : '0')
  // Bloque de costo: las filas van en orden fijo; la confección y los gastos se calculan aquí con los minutos de Procesos.
  const costos: ExtraSheet = {
    name: 'Costos',
    title: 'COSTOS Y PRECIO DE VENTA',
    meta: [...meta, ['Confección', p.confeccion === 'satelite' ? 'Taller satélite (precio por prenda)' : `Nómina: minuto a $ ${co(p.minuto)}, eficiencia ${co(p.eficiencia * 100)} %`]],
    widths: [30, 46, 16],
    blocks: [],
  }
  // Las filas de cada bloque dependen solo de cuántas filas tiene: se ubican antes de escribir las fórmulas.
  const vacio = (n: number, total = false): Block => ({ title: '', columns: [], rows: Array.from({ length: n }, () => []), ...(total && { total: { label: '' } }) })
  const [fc, , fe] = filas({ ...costos, blocks: [vacio(8, true), vacio(4), vacio(3)] }) as [{ datos: number; total: number }, unknown, { datos: number; total: number }]
  const filaConf = fc.datos + 4
  const filaCosto = fc.total
  const confeccion: Cell =
    p.confeccion === 'satelite'
      ? (c.satelite ?? null)
      : { f: `${ref('Procesos', 'F', fO)}/${p.eficiencia}*${p.minuto}`, v: r2(e.confeccion.valor ?? 0) }
  const gastos: Cell =
    p.fijosMes === null
      ? { f: `(C${filaConf}+C${filaConf + 1})*${p.gastosGenerales}`, v: r2(e.cif.gastos ?? 0) }
      : r2(e.cif.gastos ?? 0)
  const bloqueCosto = {
    title: 'Costo por prenda',
    columns: [{ header: 'Concepto' }, { header: 'Cómo se calcula' }, { header: 'Valor', kind: 'money' as const }],
    rows: [
      ['Textiles', 'Hoja Materiales', { f: ref('Materiales', 'E', fT), v: r2(e.subtotal.telas) }],
      ['Avíos e insumos', 'Hoja Materiales', { f: ref('Materiales', 'F', fA), v: r2(e.subtotal.avios) }],
      ['Hilos', 'Hoja Materiales', { f: ref('Materiales', 'D', fH), v: r2(e.subtotal.hilos) }],
      ['Procesos externos', 'Hoja Procesos', { f: ref('Procesos', 'F', fX), v: r2(e.subtotal.procesos) }],
      ['Confección', p.confeccion === 'satelite' ? (c.satelite === null ? LO_PONE : 'Precio del taller satélite') : 'Minutos ÷ eficiencia × costo del minuto', confeccion],
      ['Corte', c.corteMinutos === null ? LO_PONE : `${c.corteMinutos} min ÷ eficiencia × costo del minuto`, r2(e.confeccion.corte ?? 0)],
      ['Gastos del taller (CIF)', p.fijosMes === null ? `${co(p.gastosGenerales * 100)} % sobre la confección` : 'Gastos del mes ÷ minutos producidos', gastos],
      ['Depreciación de máquinas', 'Precio ÷ vida útil, por minuto de uso', r2(e.cif.depreciacion)],
    ] as Cell[][],
    total: { label: 'Costo por prenda' },
  }
  const venta = (factor: number, iva: boolean): Cell => ({ f: `$C$${filaCosto}*${factor}${iva ? `*${1 + p.iva}` : ''}`, v: r2(e.costo * factor * (iva ? 1 + p.iva : 1)) })
  costos.blocks = [
    bloqueCosto,
    {
      title: `Precio de venta sugerido (IVA ${co(p.iva * 100)} % aparte)`,
      columns: [{ header: 'Precio' }, { header: 'Factor sobre el costo' }, { header: 'Valor', kind: 'money' }],
      rows: [
        ['Al por mayor', `× ${co(p.mayorista)}`, venta(p.mayorista, false)],
        ['Al por mayor con IVA', `× ${co(p.mayorista)} × ${co(1 + p.iva)}`, venta(p.mayorista, true)],
        ['Al detal', `× ${co(p.detal)}`, venta(p.detal, false)],
        ['Al detal con IVA', `× ${co(p.detal)} × ${co(1 + p.iva)}`, venta(p.detal, true)],
      ],
    },
    {
      title: 'Punto de equilibrio y lote',
      columns: [{ header: 'Dato' }, { header: 'Detalle' }, { header: 'Valor', kind: 'number' }],
      rows: [
        e.equilibrio
          ? ['Prendas al mes para cubrir gastos', `Gastos fijos y nómina $ ${Math.round(e.equilibrio.fijos).toLocaleString('es-CO')} ÷ margen al por mayor`, e.equilibrio.prendas]
          : ['Prendas al mes para cubrir gastos', 'Pon los gastos del mes en Mis costos', null],
        e.lote ? ['Prendas del lote', 'Suma de cantidades por talla', e.lote.prendas] : ['Prendas del lote', 'Sin cantidades por talla', null],
        e.lote ? ['Costo del lote', 'Costo por prenda × prendas', { f: `$C$${filaCosto}*C${fe.datos + 1}`, v: r2(e.lote.costo), money: true }] : ['Costo del lote', '', null],
      ],
    },
  ]
  return [materiales, procesos, costos]
}
