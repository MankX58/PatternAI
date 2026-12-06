// Crear una ficha ya prellenada (3e): número por tipo y datos de la última ficha. Lo usan "Nueva ficha",
// "Crear ficha con este diseño" y "Ficha desde una foto".
import { nuevaFicha, type FichaDoc } from '../../shared/schemas/ficha.ts'
import { api } from '../lib/api.ts'
import { prellenar } from './prellenar.ts'

const hoy = () => new Date().toLocaleDateString('sv') // AAAA-MM-DD en hora local

/** Ficha nueva prellenada y con la foto de precios del día (3g). */
export async function crearFicha(doc: FichaDoc, prefijo: string) {
  const [{ sheets }, { brand }, { TABLA }, { armarCosteo }] = await Promise.all([api.listar(), api.marca(), import('../costos/tabla.ts'), import('../costos/escandallo.ts')])
  const d = prellenar(doc, prefijo, sheets, hoy())
  d.costeo = armarCosteo(d, TABLA, brand?.costos, hoy())
  return api.crear(d)
}

/** Ficha en blanco con los datos de la marca (si los hay) y el prefijo genérico. */
export async function crearFichaEnBlanco() {
  const { brand } = await api.marca()
  const doc = nuevaFicha()
  if (brand) {
    doc.meta = { ...doc.meta, marca: brand.nombre, responsable: brand.responsable ?? '', coleccion: brand.coleccion ?? '' }
    if (brand.tallas?.length) doc.tallas = brand.tallas.map((nombre) => ({ nombre, cantidad: null }))
    doc.procedencia = { 'meta.marca': 'marca', ...(brand.responsable && { 'meta.responsable': 'marca' }), ...(brand.coleccion && { 'meta.coleccion': 'marca' }), ...(brand.tallas?.length && { tallas: 'marca' }) }
  }
  return crearFicha(doc, 'FT')
}
