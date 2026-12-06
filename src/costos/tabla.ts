// Tabla de precios de la ciudad (3f), validada al importarla. Se carga bajo demanda: no va en el bundle inicial.
import { tablaCostos } from '../../shared/schemas/costos.ts'
import medellin from '../../catalog/costos/medellin.json'

export const TABLA = tablaCostos.parse(medellin)
