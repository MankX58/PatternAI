// Avisos y confirmaciones de toda la app (UI_AUDIT G-08); los muestra <Avisos /> (src/components/Avisos.tsx).
// - avisar(texto, deshacer?): un aviso abajo de la pantalla por 8 s, en una región aria-live que no roba el foco, con
//   "Deshacer" cuando lo que se hizo se puede revertir (u otra acción, con su `etiqueta`).
// - confirmar({ titulo, texto, boton }): ventana propia en vez de window.confirm.

export interface Aviso { id: number; texto: string; deshacer?: () => void; etiqueta?: string }
export interface Pregunta { titulo: string; texto: string; boton: string; responder: (si: boolean) => void }

let avisos: Aviso[] = []
let pregunta: Pregunta | undefined
let siguiente = 1
const oyentes = new Set<() => void>()
const avisarCambio = () => oyentes.forEach((f) => f())

export const suscribir = (f: () => void) => {
  oyentes.add(f)
  return () => void oyentes.delete(f)
}
export const avisosActuales = () => avisos
export const preguntaActual = () => pregunta

export function quitarAviso(id: number) {
  avisos = avisos.filter((a) => a.id !== id)
  avisarCambio()
}

export function avisar(texto: string, deshacer?: () => void, etiqueta?: string) {
  const id = siguiente++
  avisos = [...avisos.slice(-2), { id, texto, deshacer, etiqueta }]
  avisarCambio()
  setTimeout(() => quitarAviso(id), 8000)
}

export function confirmar(p: Omit<Pregunta, 'responder'>): Promise<boolean> {
  pregunta?.responder(false)
  return new Promise((ok) => {
    pregunta = {
      ...p,
      responder: (si) => {
        pregunta = undefined
        avisarCambio()
        ok(si)
      },
    }
    avisarCambio()
  })
}
