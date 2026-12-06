// Colores de la prenda sacados de la foto SIN IA (3d): k-medias sobre los píxeles, sin el fondo.
// El fondo es el color de los bordes de la imagen (o casi blanco); la IA después solo les pone nombre.
// Puro (se prueba en Node): recibe los píxeles RGBA de un canvas pequeño.
type RGB = [number, number, number]

const dist2 = (a: RGB, b: RGB) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
const hex = (c: RGB) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
const media = (ps: RGB[]): RGB => {
  const s = ps.reduce<RGB>((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0])
  return [s[0] / ps.length, s[1] / ps.length, s[2] / ps.length]
}

/**
 * Hasta `max` colores HEX, del más abundante al menos, que ocupen al menos `minimo` de la prenda.
 * ponytail: k-medias con k fijo e inicio determinista (el punto más lejano); basta para fotos de producto.
 */
export function coloresDeImagen(rgba: ArrayLike<number>, ancho: number, alto: number, max = 3, minimo = 0.08): string[] {
  const px = (x: number, y: number): RGB => {
    const i = (y * ancho + x) * 4
    return [rgba[i] ?? 0, rgba[i + 1] ?? 0, rgba[i + 2] ?? 0]
  }
  const borde: RGB[] = []
  for (let x = 0; x < ancho; x++) borde.push(px(x, 0), px(x, alto - 1))
  for (let y = 0; y < alto; y++) borde.push(px(0, y), px(ancho - 1, y))
  const fondo = media(borde)

  const prenda: RGB[] = []
  for (let y = 0; y < alto; y++)
    for (let x = 0; x < ancho; x++) {
      if ((rgba[(y * ancho + x) * 4 + 3] ?? 255) < 128) continue
      const p = px(x, y)
      if (dist2(p, fondo) < 40 ** 2 || Math.min(...p) > 235) continue
      prenda.push(p)
    }
  if (!prenda.length) return []

  const k = Math.min(max + 2, prenda.length)
  const centros: RGB[] = [media(prenda)]
  while (centros.length < k) {
    let lejos = prenda[0] as RGB
    let d = -1
    for (const p of prenda) {
      const m = Math.min(...centros.map((c) => dist2(p, c)))
      if (m > d) [d, lejos] = [m, p]
    }
    centros.push(lejos)
  }
  let grupos: RGB[][] = []
  for (let vuelta = 0; vuelta < 8; vuelta++) {
    grupos = centros.map(() => [])
    for (const p of prenda) {
      let mejor = 0
      for (let i = 1; i < k; i++) if (dist2(p, centros[i] as RGB) < dist2(p, centros[mejor] as RGB)) mejor = i
      grupos[mejor]?.push(p)
    }
    grupos.forEach((g, i) => g.length && (centros[i] = media(g)))
  }
  // Colores casi iguales cuentan como uno (sombras del mismo tono).
  const orden = centros.map((c, i) => ({ c, n: grupos[i]?.length ?? 0 })).sort((a, b) => b.n - a.n)
  const out: { c: RGB; n: number }[] = []
  for (const g of orden) {
    const igual = out.find((o) => dist2(o.c, g.c) < 28 ** 2)
    if (igual) igual.n += g.n
    else out.push({ ...g })
  }
  return out.filter((g) => g.n / prenda.length >= minimo).slice(0, max).map((g) => hex(g.c))
}
