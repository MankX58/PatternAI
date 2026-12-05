// Mapping de la plantilla por defecto "Formato Taller (página 1)" (reference/plantillas fichas.xlsx).
import type { CellTarget, Mapping } from './index.ts'

const SHEET = 'Hoja1'
const SIZE_COLS = ['B', 'C', 'D', 'E', 'F', 'G', 'H'] as const
const VARIANT_COLS = [
  ['B', 'C', 'D'],
  ['F', 'G', 'H'],
  ['J', 'K', 'L'],
] as const

const prefix = (ref: string, field: string, p: string): CellTarget => ({ sheet: SHEET, ref, field, mode: 'prefix', prefix: p })
const value = (ref: string, field: string): CellTarget => ({ sheet: SHEET, ref, field, mode: 'value' })

export const formatoTaller: Mapping = {
  cells: [
    // Etiqueta + valor en la misma celda: el prefijo respeta el espaciado de las fichas originales.
    prefix('A2', 'meta.fecha', 'FECHA: '),
    prefix('E2', 'meta.responsable', 'RESPONSABLE  : '),
    prefix('K2', 'meta.ficha', 'FICHA No. '),
    prefix('A3', 'meta.marca', 'MARCA    '),
    prefix('G3', 'meta.linea', 'LÍNEA : '),
    prefix('A4', 'meta.coleccion', 'COLECCIÓN   '),
    prefix('G4', 'meta.tipoPrenda', 'TIPO PRENDA  '),
    prefix('A5', 'meta.descripcion', 'DESCRIPCIÓN : '),
    // Curva de tallas: encabezados (fila 9) y cantidades (fila 10), hasta 7 tallas.
    ...SIZE_COLS.flatMap((c, i) => [value(`${c}9`, `tallas.${i}.nombre`), value(`${c}10`, `tallas.${i}.cantidad`)]),
    // Curva de color
    value('J9', 'curvaColor.color'),
    value('J10', 'curvaColor.cantidad'),
    // Variantes de color: COLOR | CÓDIGO | HILO × TELA BASE (17) | TELA COMP (18)
    ...VARIANT_COLS.flatMap((cols, v) =>
      (['base', 'comp'] as const).flatMap((rol, j) =>
        (['color', 'codigo', 'hilo'] as const).map((k, i) => value(`${cols[i]}${17 + j}`, `variantes.${v}.${rol}.${k}`)),
      ),
    ),
  ],
  textboxes: [{ sheet: SHEET, shapeName: 'TextBox 1', field: 'plano.specs' }],
  images: [
    { sheet: SHEET, slot: 'plano', range: 'E7:L7' },
    { sheet: SHEET, slot: 'paleta.0', range: 'A12:D15' },
    { sheet: SHEET, slot: 'paleta.1', range: 'E12:H15' },
    { sheet: SHEET, slot: 'paleta.2', range: 'I12:L15' },
  ],
}
