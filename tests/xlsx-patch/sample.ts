// Ficha de ejemplo (ficticia) para probar el export al Formato Taller.
import type { ExtraSheet, Fill } from '../../src/lib/xlsx-patch/index.ts'
import { testPalette, testSketch } from '../helpers/png.ts'

export const SKETCH_PORTRAIT = testSketch(1200, 1600) // proporción distinta a la original (1497×1058)
export const PALETTES = [
  testPalette([[10, 5, 8], [92, 10, 20], [71, 36, 59], [185, 185, 190]]),
  testPalette([[30, 60, 90], [200, 180, 150]]),
  testPalette([[47, 93, 80], [244, 239, 230], [184, 49, 42]]),
]

export const SPECS = [
  { label: 'Cuerpo', text: 'Licra doble capa con forro completo en polilycra.' },
  { label: 'Escote', text: 'Corazón profundo con ribete de rubber band de 0,5 cm.' },
  { label: 'Tirantes', text: 'Graduables con argolla y deslizador metálico de 1 cm.' },
  { label: 'Espalda', text: 'Cruce en V con presilla reforzada y triple remate.' },
  { label: 'Ruedo de pierna', text: 'Rubber band de 0,7 cm, dobladillo plano en zigzag de 3 pasos.' },
]

export const EXTRA_SHEETS: ExtraSheet[] = [
  {
    name: 'AVÍOS Y PROCESOS',
    title: 'FICHA TÉCNICA DE AVÍOS Y PROCESOS',
    meta: [['REFERENCIA', 'VB-001'], ['TIPO PRENDA', 'Vestido de baño enterizo']],
    widths: [26, 14, 12, 22, 22, 26],
    blocks: [
      {
        title: 'MATERIALES TEXTILES',
        columns: [{ header: 'Rol' }, { header: 'Referencia' }, { header: 'Ancho (m)', kind: 'number' }, { header: 'Composición' }, { header: 'Proveedor' }, { header: 'Consumo (m)', kind: 'number' }],
        rows: [
          ['Tela base', 'Licra shiny', 1.5, '80% PA 20% EA', 'Por definir', 0.9],
          ['Forro', 'Polilycra', 1.5, '90% PES 10% EA', 'Por definir', 0.6],
        ],
      },
      {
        title: 'INSUMOS',
        columns: [{ header: 'Insumo' }, { header: 'Unidad' }, { header: 'Cantidad', kind: 'number' }, { header: 'Ubicación' }, { header: 'Proveedor' }, { header: 'Observaciones' }],
        rows: [
          ['Rubber band 0,5 cm', 'm', 1.8, 'Escote y sisas', 'Por definir', 'Anticloro'],
          ['Argolla metálica 3 cm', 'unidad', 1, 'Centro delantero', 'Por definir', 'Inoxidable'],
        ],
      },
    ],
  },
  {
    name: 'ORDEN OPERACIONAL',
    title: 'FICHA TÉCNICA DE CONFECCIÓN',
    widths: [6, 40, 22, 16, 8, 14],
    blocks: [
      {
        title: 'SISTEMA OPERACIONAL',
        columns: [{ header: '#' }, { header: 'Operación' }, { header: 'Máquina' }, { header: 'Guía' }, { header: 'PPP' }, { header: 'Tiempo (min)', kind: 'number' }],
        rows: [
          [1, 'Unir costados', 'Fileteadora 4 hilos', 'Guía tope', '12', 1.2],
          [2, 'Pegar rubber band en escote', 'Recubridora', 'Folder', '12', 2.5],
          [3, 'Dobladillo de pierna', 'Zigzag 3 pasos', '-', '14', 2],
        ],
        total: { label: 'TIEMPO TOTAL (min)' },
      },
    ],
  },
  {
    name: 'COSTOS',
    title: 'FICHA DE COSTOS',
    widths: [30, 16, 14, 16],
    blocks: [
      {
        title: 'MATERIALES',
        columns: [{ header: 'Descripción' }, { header: 'Cantidad', kind: 'number' }, { header: 'Costo unitario', kind: 'money' }, { header: 'Total', kind: 'money', formula: 'B{r}*C{r}' }],
        rows: [
          ['Licra shiny (m)', 0.9, 28000, 25200],
          ['Polilycra (m)', 0.6, 12000, 7200],
        ],
        total: { label: 'TOTAL MATERIALES' },
      },
    ],
  },
]

export function sampleFill(): Fill {
  const tallas = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL']
  const qty = [10, 20, 20, 15, 8, 4]
  const cells: Fill['cells'] = {
    'meta.fecha': '05/12/2026',
    'meta.responsable': 'Diseñadora de prueba',
    'meta.ficha': '1/3',
    'meta.marca': 'Taller Demo',
    'meta.linea': 'Beachwear - Femenino',
    'meta.coleccion': 'Brisa',
    'meta.tipoPrenda': 'Vestido de baño enterizo',
    'meta.descripcion':
      'Vestido de baño enterizo de silueta anatómica con escote corazón, tirantes graduables y espalda cruzada en V. Forro completo y ribetes elásticos anticloro.',
    'curvaColor.color': 'Negro / vino tinto',
    'curvaColor.cantidad': 77,
    'tallas.6.nombre': null, // la séptima talla queda vacía (la plantilla traía XXXL repetida)
    'tallas.6.cantidad': null,
  }
  tallas.forEach((t, i) => {
    cells[`tallas.${i}.nombre`] = t
    cells[`tallas.${i}.cantidad`] = qty[i] ?? 0
  })
  const variantes = [
    ['Licra shiny negro', 'LS-090', 'Hilaza anticloro negra', 'Polilycra negra', 'PL-001', 'Hilaza anticloro negra'],
    ['Licra azul noche', 'LS-210', 'Hilaza azul', 'Polilycra azul', 'PL-210', 'Hilaza azul'],
    ['Licra verde tapete', 'LS-330', 'Hilaza verde', 'Polilycra crudo', 'PL-005', 'Hilaza verde'],
  ]
  variantes.forEach((v, i) => {
    ;['color', 'codigo', 'hilo'].forEach((k, j) => {
      cells[`variantes.${i}.base.${k}`] = v[j] ?? null
      cells[`variantes.${i}.comp.${k}`] = v[j + 3] ?? null
    })
  })
  return {
    author: 'Taller Demo',
    cells,
    textboxes: { 'plano.specs': SPECS },
    images: { plano: { bytes: SKETCH_PORTRAIT }, 'paleta.0': { bytes: PALETTES[0]! }, 'paleta.1': { bytes: PALETTES[1]! }, 'paleta.2': { bytes: PALETTES[2]! } },
    extraSheets: EXTRA_SHEETS,
  }
}
