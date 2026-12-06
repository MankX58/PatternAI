// Revisión de las plantillas con una modista (3l): una guía corta y, por tipo de prenda, especificaciones, puntos de
// medida, operaciones, avíos y consumo con una columna "Corrección" en blanco para anotar a mano. Puro: lo dibuja el
// PDF de la ficha (pdfFicha.ts) y se prueba en Node.
import type { Plantilla } from '../../shared/schemas/plantilla.ts'
import { MAQUINAS } from '../costos/hojas.ts'
import type { Block, ExtraSheet } from '../lib/xlsx-patch/extra-sheets.ts'

const ESCRIBIR = 8 // alto mínimo de fila en mm: espacio para escribir a mano
const CONFIANZA: Record<string, string> = { alta: 'alta', media: 'media', baja: 'baja (derivado por operación)' }

export function guiaRevision(n: number): ExtraSheet {
  return {
    name: 'Guía',
    title: 'REVISIÓN DE LAS PLANTILLAS DE FICHA',
    meta: [
      ['Para qué', `ConfeccIA llena la ficha técnica sola con estas ${n} plantillas, una por tipo de prenda. Tú, como modista o patronista, confirmas o corriges cada dato antes de que la usen los talleres.`],
      ['Qué mirar', 'Que no falten ni sobren puntos de medida y que el "cómo medir" sea el que usa un taller. Que las operaciones estén en el orden real, con la máquina y la puntada correctas. Que los minutos sean razonables para una operaria con experiencia. Que los avíos y el consumo de tela en talla M se parezcan a lo que se usa.'],
      ['Cómo anotar', 'Escribe en la columna Corrección solo lo que cambia ("va con recubridora", "son 4 min", "sobra"). Lo que falte va al final de cada prenda, en "Lo que falta".'],
      ['Al terminar', 'Pon tu nombre y la fecha en cada prenda y devuelve las hojas. Las correcciones pasan a la plantilla y la prenda queda marcada como revisada.'],
    ],
    blocks: [],
  }
}

export function hojaRevision(p: Plantilla): ExtraSheet {
  const corr = { header: 'Corrección' }
  const blocks: Block[] = [
    {
      title: 'Especificaciones base (van al plano de la ficha)',
      columns: [{ header: 'Parte' }, { header: 'Detalle' }, corr],
      rows: p.specs.map((s) => [s.label, s.text, null]),
      widths: [20, 50, 30],
      altoMin: ESCRIBIR,
    },
    {
      title: 'Puntos de medida de la prenda terminada',
      columns: [{ header: 'Código' }, { header: 'Punto de medida' }, { header: 'Cómo medir' }, { header: 'Tol. ± cm', kind: 'number' }, corr],
      rows: p.puntosMedida.map((m) => [m.codigo, m.nombre, m.comoMedir, m.tolerancia, null]),
      widths: [8, 20, 38, 9, 25],
      altoMin: ESCRIBIR,
    },
    {
      title: 'Operaciones en orden (minutos estándar por prenda, talla M)',
      columns: [{ header: '#', kind: 'number' }, { header: 'Operación' }, { header: 'Máquina' }, { header: 'Puntada' }, { header: 'Minutos', kind: 'number' }, corr],
      rows: p.operaciones.map((o, i) => [i + 1, o.operacion, MAQUINAS[o.maquina] ?? o.maquina, o.puntada ?? '', o.minutos ?? null, null]),
      widths: [5, 38, 14, 9, 9, 25],
      altoMin: ESCRIBIR,
    },
    {
      title: 'Avíos por prenda',
      columns: [{ header: 'Avío' }, { header: 'Cantidad', kind: 'number' }, { header: 'Unidad' }, { header: 'Nota' }, corr],
      rows: p.avios.map((a) => [a.nombre, a.cantidad, a.cantidad === null ? 'según el molde' : a.unidad, a.nota ?? '', null]),
      widths: [26, 9, 12, 28, 25],
      altoMin: ESCRIBIR,
    },
    {
      title: 'Consumo de tela de referencia en talla M',
      columns: [{ header: 'Material' }, { header: 'Ancho (cm)', kind: 'number' }, { header: 'Metros', kind: 'number' }, { header: 'Nota' }, corr],
      rows: p.consumo.map((c) => [c.material, c.anchoCm, c.metros, c.nota ?? '', null]),
      widths: [24, 10, 9, 32, 25],
      altoMin: ESCRIBIR,
    },
    {
      title: 'Lo que falta (puntos de medida, operaciones o avíos)',
      columns: [{ header: 'Qué' }, { header: 'Detalle' }],
      rows: Array.from({ length: 4 }, () => [null, null]),
      widths: [30, 70],
      altoMin: ESCRIBIR,
    },
  ]
  const t = p.tiempos
  return {
    name: p.nombre,
    title: `REVISIÓN: ${p.nombre.toUpperCase()}`,
    meta: [
      ['Plantilla', `${p.nombre}, versión ${p.version} (${p.revisado ? 'revisada' : 'por revisar'}).`],
      ['Tiempo publicado', t ? `${t.minimo} a ${t.maximo} min por prenda, confianza ${CONFIANZA[t.confianza] ?? t.confianza}. ${t.nota}` : 'Sin fuente: lo pone la marca.'],
      ['Revisó', ''],
      ['Fecha', ''],
    ],
    blocks,
  }
}

/** Guía + una hoja por plantilla, en el orden dado. */
export const hojasRevision = (ps: Plantilla[]): ExtraSheet[] => [guiaRevision(ps.length), ...ps.map(hojaRevision)]
