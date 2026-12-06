// Tabla de precios en el servidor (3g): para costear al exportar una ficha que aún no tiene su foto de precios.
// En Vercel el JSON viaja con la función (vercel.json → includeFiles).
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tablaCostos, type TablaCostos } from '../shared/schemas/costos.ts'

let tabla: Promise<TablaCostos> | undefined
export const cargarTabla = () => (tabla ??= readFile(join(process.cwd(), 'catalog/costos/medellin.json'), 'utf8').then((s) => tablaCostos.parse(JSON.parse(s))))
