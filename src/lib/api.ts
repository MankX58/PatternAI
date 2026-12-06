// Cliente de la API propia (/api). La cookie de sesión viaja sola (mismo dominio).
import type { AnalisisFoto } from '../../shared/schemas/analisis.ts'
import type { Clienta, ClientaGuardada } from '../../shared/schemas/clienta.ts'
import type { FichaDoc, SlotGuardado } from '../../shared/schemas/ficha.ts'
import type { Marca } from '../../shared/schemas/marca.ts'

export class ApiError extends Error {
  readonly status: number
  readonly body: unknown
  constructor(status: number, body: unknown) {
    super(`HTTP ${status}`)
    this.status = status
    this.body = body
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, init)
  const body: unknown = r.headers.get('content-type')?.includes('json') ? await r.json() : null
  if (!r.ok) throw new ApiError(r.status, body)
  return body as T
}

const jsonInit = (method: string, data: unknown): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(data),
})

export interface FichaResumen {
  id: string
  rev: number
  updatedAt: string
  meta: FichaDoc['meta']
  tallas: FichaDoc['tallas']
  /** Colores de la tela base (nombre y código; de una foto, el código es HEX). */
  colores: { color: string; codigo: string }[]
  /** Nombre del patrón del catálogo del que salió, si salió de uno. */
  patron: string | null
  /** Dibujo para la miniatura: el limpio (`plano.base`) o el compuesto. */
  imagen: SlotGuardado | null
}

export interface Ficha {
  id: string
  rev: number
  doc: FichaDoc
  images: SlotGuardado[]
}

export const api = {
  listar: () => call<{ sheets: FichaResumen[] }>('/api/sheets'),
  crear: (doc?: FichaDoc) => call<Ficha>('/api/sheets', doc ? jsonInit('POST', { doc }) : { method: 'POST' }),
  /** Marca de la usuaria; sin `tallas` solo tiene nombre (falta pedirle el resto). */
  marca: () => call<{ brand: (Partial<Marca> & { nombre: string }) | null }>('/api/brand'),
  guardarMarca: (m: Marca) => call<{ brand: Marca }>('/api/brand', jsonInit('PUT', m)),
  leer: (id: string) => call<Ficha>(`/api/sheets/${id}`),
  guardar: (id: string, rev: number, doc: FichaDoc) => call<{ rev: number }>(`/api/sheets/${id}`, jsonInit('PUT', { rev, doc })),
  subirImagen: (id: string, slot: SlotGuardado, blob: Blob) =>
    call<{ slot: SlotGuardado }>(`/api/sheets/${id}/images/${slot}`, { method: 'PUT', headers: { 'content-type': blob.type }, body: blob }),
  quitarImagen: (id: string, slot: SlotGuardado) => call<null>(`/api/sheets/${id}/images/${slot}`, { method: 'DELETE' }),
  imagenUrl: (id: string, slot: SlotGuardado, v: number) => `/api/sheets/${id}/images/${slot}?v=${v}`,
  exportUrl: (id: string) => `/api/sheets/${id}/export`,
  duplicar: (id: string) => call<Ficha>(`/api/sheets/${id}/duplicate`, { method: 'POST' }),
  borrar: (id: string) => call<null>(`/api/sheets/${id}`, { method: 'DELETE' }),
  /** Foto de la prenda a Gemini (3d). Solo después de que la usuaria confirma que no aparece ninguna clienta. */
  analizarFoto: (foto: Blob, colores: string[]) =>
    call<{ analisis: AnalisisFoto }>('/api/ai/foto', {
      method: 'POST',
      headers: { 'content-type': foto.type, 'x-confirmo-prenda': 'si', ...(colores.length && { 'x-colores': colores.join(',') }) },
      body: foto,
    }),
  /** Clientas (4c): medidas en mm, datos personales de la dueña de la cuenta. */
  clientas: () => call<{ clientas: ClientaGuardada[] }>('/api/clientas'),
  crearClienta: (c: Clienta) => call<{ clienta: ClientaGuardada }>('/api/clientas', jsonInit('POST', c)),
  guardarClienta: (id: string, c: Clienta) => call<{ clienta: ClientaGuardada }>(`/api/clientas/${id}`, jsonInit('PUT', c)),
  borrarClienta: (id: string) => call<null>(`/api/clientas/${id}`, { method: 'DELETE' }),
  misDatosUrl: '/api/me/export',
  borrarMisDatos: () => call<null>('/api/me', jsonInit('DELETE', { confirmar: 'BORRAR' })),
}
