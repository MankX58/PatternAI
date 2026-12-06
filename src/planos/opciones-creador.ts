// Opciones del creador de faldas y vestidos (4d): las mismas en el molde (src/molde/propios) y en el plano.

export const OPCIONES_FALDA = {
  estilo: ['recta', 'lapiz', 'a', 'evase', 'semicircular', 'circular', 'prenses', 'godets'],
  largo: ['mini', 'rodilla', 'midi', 'tobillo'],
  remate: ['pretina', 'elastico', 'vista'],
  cierre: ['atras', 'costado'],
  bolsillos: ['ninguno', 'costura', 'parche'],
} as const

export const OPCIONES_VESTIDO = {
  escote: ['redondo', 'v', 'cuadrado', 'bote'],
  manga: ['sisa', 'corta', 'tresCuartos', 'larga'],
  union: ['cintura', 'imperio'],
  estilo: ['recta', 'a', 'evase', 'semicircular', 'circular', 'prenses'],
  largo: ['mini', 'rodilla', 'midi', 'tobillo'],
  cierre: ['atras', 'costado'],
  bolsillos: ['ninguno', 'costura'],
} as const

export type OpcionesFalda = { [K in keyof typeof OPCIONES_FALDA]: (typeof OPCIONES_FALDA)[K][number] }
export type OpcionesVestido = { [K in keyof typeof OPCIONES_VESTIDO]: (typeof OPCIONES_VESTIDO)[K][number] }

export const FALDA_POR_DEFECTO: OpcionesFalda = { estilo: 'a', largo: 'rodilla', remate: 'pretina', cierre: 'atras', bolsillos: 'ninguno' }
export const VESTIDO_POR_DEFECTO: OpcionesVestido = { escote: 'redondo', manga: 'corta', union: 'cintura', estilo: 'a', largo: 'rodilla', cierre: 'atras', bolsillos: 'ninguno' }
