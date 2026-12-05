// Paso a paso: convierte las instrucciones traducidas (catalog/pasos-es/<diseño>.md, del monorepo de
// FreeSewing, MIT), o las originales en inglés (catalog/pasos-en/) de los diseños aún sin traducir, en src/catalog/pasos/<diseño>.json con HTML propio: todo el texto se escapa y solo
// salen etiquetas de una lista corta. Las imágenes las prepara scripts/pasos-imagenes.py.
// Uso: node scripts/pasos.ts [--check]
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { basename, join } from 'node:path'

/** Commit del monorepo de FreeSewing del que salen los textos y las imágenes (tmp/fs-docs). */
export const COMMIT = '8a8de5a271d9823bb393735a41dd3993cf5bcf4b'
const ORIGENES = { es: 'catalog/pasos-es', en: 'catalog/pasos-en' } as const
const DESTINO = 'src/catalog/pasos'

import type { Pasos, Seccion } from '../src/catalog/pasos-tipos.ts'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const url = (u: string) => (u.startsWith('/') ? `https://freesewing.org${u}` : u)

/** Imagen ya convertida: los SVG quedan igual; el resto pasa a .webp. */
const imagen = (slug: string, nombre: string) => `/catalog/pasos/${slug}/${nombre.endsWith('.svg') ? nombre : nombre.replace(/\.[^.]+$/, '.webp')}`

function enLinea(texto: string, slug: string): string {
  // Se escapa primero; después se reconocen las marcas de Markdown sobre el texto ya escapado.
  let s = esc(texto)
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt: string, f: string) => `<img src="${imagen(slug, f)}" alt="${alt}" loading="lazy">`)
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t: string, u: string) => `<a href="${url(u)}" target="_blank" rel="noopener noreferrer">${t}</a>`)
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  s = s.replace(/(^|[\s(])[_*]([^_*]+?)[_*](?=[\s.,;:)!?]|$)/g, '$1<em>$2</em>')
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>')
  return s
}

const TIPOS: Record<string, string> = { note: 'nota', tip: 'consejo', warning: 'cuidado', fixme: 'pendiente', comment: 'nota', related: 'nota' }
const tipo = (etiqueta = '') => TIPOS[etiqueta.toLowerCase()]

/** Bloques de un trozo de Markdown → HTML. */
export function html(md: string, slug: string): string {
  const out: string[] = []
  let parrafo: string[] = []
  let lista: { ordenada: boolean; items: string[] } | undefined
  let cita = false // párrafo citado con "> ": va como aclaración al margen
  const cerrarParrafo = () => {
    if (parrafo.length) out.push(cita ? `<blockquote><p>${enLinea(parrafo.join(' '), slug)}</p></blockquote>` : `<p>${enLinea(parrafo.join(' '), slug)}</p>`)
    parrafo = []
    cita = false
  }
  const cerrarLista = () => {
    if (lista) out.push(`<${lista.ordenada ? 'ol' : 'ul'}>${lista.items.map((i) => `<li>${enLinea(i, slug)}</li>`).join('')}</${lista.ordenada ? 'ol' : 'ul'}>`)
    lista = undefined
  }
  const cerrar = () => { cerrarParrafo(); cerrarLista() }
  for (const bruta of md.split('\n')) {
    const l = bruta.trim()
    let m: RegExpExecArray | null
    if (!l) { cerrar(); continue }
    if ((m = /^<(\w+)>(.+)<\/\1>$/.exec(l)) && tipo(m[1])) { cerrar(); out.push(`<aside class="nota-paso" data-tipo="${tipo(m[1])}"><p>${enLinea(m[2] ?? '', slug)}</p></aside>`); continue }
    if ((m = /^<(\w+)(?:\s+\w+)*>$/.exec(l)) && tipo(m[1])) { cerrar(); out.push(`<aside class="nota-paso" data-tipo="${tipo(m[1])}">`); continue }
    if ((m = /^<\/(\w+)>$/.exec(l)) && tipo(m[1])) { cerrar(); out.push('</aside>'); continue }
    if ((m = /^<YouTube id=['"]([\w-]+)['"]\s*(playlist)?\s*\/>$/.exec(l))) {
      cerrar()
      const href = m[2] ? `https://www.youtube.com/playlist?list=${m[1]}` : `https://www.youtube.com/watch?v=${m[1]}`
      out.push(`<p class="video"><a href="${href}" target="_blank" rel="noopener noreferrer">Ver el video (en inglés)</a></p>`)
      continue
    }
    if ((m = /^(#{4,6})\s+(.*)$/.exec(l))) { cerrar(); out.push(`<h4>${enLinea(m[2] ?? '', slug)}</h4>`); continue }
    if ((m = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(l))) {
      cerrar()
      const alt = m[1] ?? ''
      out.push(`<figure><img src="${imagen(slug, m[2] ?? '')}" alt="${esc(alt)}" loading="lazy">${alt ? `<figcaption>${enLinea(alt, slug)}</figcaption>` : ''}</figure>`)
      continue
    }
    if ((m = /^([-*]|\d+\.)\s+(.*)$/.exec(l))) {
      cerrarParrafo()
      const ordenada = /\d/.test(m[1] ?? '')
      if (lista && lista.ordenada !== ordenada) cerrarLista()
      lista ??= { ordenada, items: [] }
      lista.items.push(m[2] ?? '')
      continue
    }
    if (lista && /^\s{2,}/.test(bruta)) { lista.items[lista.items.length - 1] += ` ${l}`; continue }
    cerrarLista()
    const citada = l.startsWith('>')
    if (citada !== cita) cerrarParrafo()
    cita = citada
    parrafo.push(citada ? l.replace(/^>\s?/, '') : l)
  }
  cerrar()
  return out.join('')
}

export function convertir(md: string, slug: string, idioma: Pasos['idioma'] = 'es'): Pasos {
  const dudas = [...md.matchAll(/<!--\s*revisar:?\s*([\s\S]*?)-->/g)].map((m) => (m[1] ?? '').trim())
  const sinComentarios = md.replace(/<!--[\s\S]*?-->/g, '')
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(sinComentarios.replace(/\r\n/g, '\n'))
  const titulo = /title:\s*"?(.*?)"?\s*$/m.exec(fm?.[1] ?? '')?.[1] ?? slug
  const propio = /^source:\s*propio\s*$/m.test(fm?.[1] ?? '')
  const cuerpo = sinComentarios.replace(/\r\n/g, '\n').slice(fm?.[0].length ?? 0)
  const partes = cuerpo.split(/^(#{2,3})\s+(.*)$/m)
  const secciones: Seccion[] = []
  for (let i = 1; i < partes.length; i += 3) {
    const t = (partes[i + 1] ?? '').trim()
    secciones.push({ titulo: t, nivel: (partes[i] ?? '##').length, paso: /^(Paso|Step)\s+\d/i.test(t), html: html(partes[i + 2] ?? '', slug) })
  }
  return {
    slug,
    titulo,
    idioma,
    propio,
    fuente: propio
      ? `https://github.com/MankX58/PatternAI/blob/main/catalog/pasos-es/${slug}.md`
      : `https://github.com/freesewing/freesewing/blob/${COMMIT}/markdown/org/docs/designs/${slug}/instructions/en.md`,
    revisado: false,
    dudas,
    intro: html(partes[0] ?? '', slug),
    secciones,
  }
}

function main() {
  const check = process.argv.includes('--check')
  mkdirSync(DESTINO, { recursive: true })
  let mal = 0
  const traducidos = new Set(readdirSync(ORIGENES.es).map((f) => basename(f, '.md')))
  const fuentes = (['es', 'en'] as const).flatMap((idioma) =>
    readdirSync(ORIGENES[idioma]).filter((f) => f.endsWith('.md') && (idioma === 'es' || !traducidos.has(basename(f, '.md')))).map((f) => ({ idioma, f })))
  for (const { idioma, f } of fuentes.sort((a, b) => a.f.localeCompare(b.f))) {
    const slug = basename(f, '.md')
    const p = convertir(readFileSync(join(ORIGENES[idioma], f), 'utf8'), slug, idioma)
    for (const [, src] of (p.intro + p.secciones.map((s) => s.html).join('')).matchAll(/src="([^"]+)"/g))
      if (!existsSync(join('public', src ?? ''))) { console.error(`${slug}: falta ${src} (corre python scripts/pasos-imagenes.py)`); mal++ }
    const json = `${JSON.stringify(p, null, 2)}\n`
    const destino = join(DESTINO, `${slug}.json`)
    if (check) {
      if (!existsSync(destino) || readFileSync(destino, 'utf8') !== json) { console.error(`${destino} no está al día: corre npm run pasos`); mal++ }
    } else writeFileSync(destino, json)
    if (!check) console.log(`${slug} (${idioma}): ${p.secciones.filter((s) => s.paso).length} pasos, ${p.dudas.length} dudas`)
  }
  if (mal) process.exit(1)
  if (check) console.log('Paso a paso al día.')
}

if (basename(process.argv[1] ?? '') === 'pasos.ts') main()
