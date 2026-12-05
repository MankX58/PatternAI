import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { designs } from '@freesewing/collection'
import { convertir, html } from '../../scripts/pasos.ts'
import { dibujar, type Diccionario, type Disenho, type TextosDiseno } from '../../src/molde/motor.ts'
import { TALLAS } from '../../src/molde/tallas.ts'
import type { Pasos } from '../../src/catalog/pasos-tipos.ts'

const leer = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T
const archivos = readdirSync('src/catalog/pasos').filter((f) => f.endsWith('.json'))

describe('paso a paso traducido', () => {
  it('cada guía (traducida o en inglés) tiene contenido, queda por revisar y su HTML es seguro', () => {
    const idiomas = archivos.map((f) => leer<Pasos>(`src/catalog/pasos/${f}`).idioma)
    expect(idiomas.filter((i) => i === 'es').length).toBeGreaterThanOrEqual(15)
    expect(idiomas.filter((i) => i === 'en').length).toBeGreaterThanOrEqual(40)
    for (const f of archivos) {
      const p = leer<Pasos>(`src/catalog/pasos/${f}`)
      const todo = p.intro + p.secciones.map((s) => s.html).join('')
      expect(p.revisado, f).toBe(false)
      expect(p.secciones.length, f).toBeGreaterThan(0)
      if (p.idioma === 'es') expect(p.secciones.filter((s) => s.paso).length, f).toBeGreaterThan(0)
      expect(todo, f).not.toMatch(/<script|on\w+=|&lt;\/?(Note|Tip|Warning|Fixme|Comment)/i)
      for (const [, src] of todo.matchAll(/src="([^"]+)"/g)) expect(existsSync(`public${src}`), `${f}: ${src}`).toBe(true)
    }
  })

  it('escapa el texto y solo deja etiquetas propias', () => {
    expect(html('Hola <b>"x"</b> **fuerte**', 'aaron')).toBe('<p>Hola &lt;b&gt;&quot;x&quot;&lt;/b&gt; <strong>fuerte</strong></p>')
    const p = convertir('---\ntitle: "Prueba"\n---\nIntro\n\n## Paso 1: Corta\n<Note>Ojo</Note>\n<!-- revisar: duda -->\n', 'aaron')
    expect(p).toMatchObject({ titulo: 'Prueba', dudas: ['duda'], secciones: [{ titulo: 'Paso 1: Corta', paso: true }] })
    expect(p.secciones[0]?.html).toBe('<aside class="nota-paso" data-tipo="nota"><p>Ojo</p></aside>')
  })
})

describe('lista de corte', () => {
  it('sale del molde: piezas, cantidades, doblez y espejo', () => {
    const dic: Diccionario = {
      es: leer<TextosDiseno>('catalog/i18n-es/aaron.json'),
      en: leer<TextosDiseno>('node_modules/@freesewing/aaron/i18n/en.json'),
      anotaciones: leer('catalog/i18n-es/plugin-annotations.json'),
      piezas: leer('catalog/i18n-es/_piezas.json'),
      opciones: leer('catalog/i18n-es/_opciones.json'),
    }
    const medidas = TALLAS.find((t) => t.id === 'dama-M')?.medidas ?? {}
    const r = dibujar((designs as unknown as Record<string, Disenho>).aaron as Disenho, 'aaron', { measurements: medidas, options: {}, sa: 10 }, dic)
    const fila = (n: string) => r.corte.find((c) => c.pieza === n)?.materiales[0]
    expect(fila('Delantero')).toMatchObject({ cantidad: 1, doblez: true })
    expect(fila('Ribete de punto de la sisa')).toMatchObject({ cantidad: 2, espejo: true })
  })
})
