// La marca en los formularios de Mi taller y del asistente "Arma tu taller" (UI_AUDIT U-01).
import { marca as esquemaMarca, type Marca } from '../../shared/schemas/marca.ts'

export interface FormMarca {
  nombre: string
  responsable: string
  coleccion: string
  tallas: string[]
  /** Siempre 3 casillas; las vacías no se guardan. */
  colores: string[]
}

/** Lo guardado (o nada) → el formulario; la colección por defecto es "Colección <año>". */
export const formDe = (m: Partial<Marca> | null | undefined, anio = new Date().getFullYear()): FormMarca => ({
  nombre: m?.nombre ?? '',
  responsable: m?.responsable ?? '',
  coleccion: m?.coleccion || `Colección ${anio}`,
  tallas: m?.tallas ?? ['S', 'M', 'L'],
  colores: m?.colores ?? [],
})

/** El formulario sobre lo guardado (tabla de tallas y costos siguen); undefined si no es válido. */
export function marcaDe(base: Partial<Marca> | null | undefined, f: FormMarca): Marca | undefined {
  const r = esquemaMarca.safeParse({
    ...base,
    ...f,
    tallas: f.tallas.map((x) => x.trim()).filter(Boolean),
    colores: f.colores.map((x) => x.trim()).filter(Boolean),
  })
  return r.success ? r.data : undefined
}
