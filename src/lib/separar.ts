/** Corre a la derecha los puntos que caen encima de otro (a menos de `d`, en la escala 0–1): los alfileres no se tapan (UI_AUDIT FO-04). */
export function separar<T extends { x: number; y: number }>(puntos: T[], d: number): T[] {
  const puestos: T[] = []
  for (const p of puntos) {
    let x = p.x
    while (puestos.some((q) => Math.hypot(q.x - x, q.y - p.y) < d)) x += d
    puestos.push({ ...p, x: Math.min(x, 1) })
  }
  return puestos
}
