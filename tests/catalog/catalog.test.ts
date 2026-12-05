import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buscar, type Preset } from '../../src/catalog/buscar.ts'
import app from '../../src/i18n/es-CO/app.json'

const presets = JSON.parse(readFileSync('src/catalog/presets.json', 'utf8')) as Preset[]
const tipoNombre = (t: string) => (app.catalogo.tipo as Record<string, string>)[t] ?? t
const slugs = (q: string, f = {}) => buscar(presets, { q, ...f }, tipoNombre).resultados.map((p) => p.slug)

describe('presets', () => {
  it('cada preset trae licencia, autor, fuente y atribución, y su miniatura', () => {
    expect(presets.length).toBeGreaterThan(60)
    for (const p of presets) {
      expect(p.license).toBe('MIT')
      expect(p.author.length).toBeGreaterThan(1)
      expect(p.source_url).toMatch(p.parametrico ? /^https:\/\/github\.com\// : /^https:\/\/freesewing\.eu\/designs\//)
      expect(p.attribution).toContain(p.author)
      expect(readFileSync(`public/catalog/${p.slug}.svg`, 'utf8')).toMatch(/^<svg [^>]*viewBox=.*<(path|circle) /s)
      expect(tipoNombre(p.tipo), p.tipo).not.toBe(p.tipo) // todo tipo tiene nombre en es-CO
    }
  })

  it('las miniaturas no traen textos ni estilos de FreeSewing', () => {
    for (const p of presets.filter((x) => !x.parametrico)) expect(readFileSync(`public/catalog/${p.slug}.svg`, 'utf8')).not.toMatch(/<text|<defs|fs-container|freesewing\.org/)
  })
})

describe('planos', () => {
  it('los presets con plano lo tienen en SVG, sin JSX sin convertir', () => {
    const con = presets.filter((p) => p.plano)
    expect(con.length).toBeGreaterThan(60)
    for (const p of con) {
      const svg = readFileSync(`public/catalog/planos/${p.slug}.svg`, 'utf8')
      expect(svg, p.slug).toMatch(/^<svg [^>]*viewBox="[^"]+"[^>]*>.*<\/svg>\n$/s)
      expect(svg, p.slug).not.toMatch(/[{}]|\/\/[A-Z]|className/)
    }
  })
})

describe('buscar', () => {
  it('encuentra vestidos de baño con o sin tilde, en plural y por sinónimo', () => {
    for (const q of ['vestido de baño', 'vestido de bano', 'VESTIDOS DE BAÑO', 'traje de baño']) {
      expect(slugs(q).slice(0, 5).sort(), q).toEqual(['bee', 'onyx', 'shelly', 'shin', 'vestido-bano-enterizo'])
    }
    expect(slugs('vestido de baño')[0]).toBe('vestido-bano-enterizo')
    expect(slugs('bikini')).toEqual(['bee'])
    expect(slugs('licra')).toEqual(expect.arrayContaining(['lily', 'lumina', 'lumira']))
  })

  it('todas las palabras deben aparecer, y sin texto devuelve todo', () => {
    expect(slugs('camisa tiburón')).toEqual([])
    expect(slugs('')).toHaveLength(presets.length)
  })

  it('filtra por facetas y cuenta cada faceta con los otros filtros', () => {
    const { resultados, facetas } = buscar(presets, { q: '', publico: 'mujer', tela: 'punto' }, tipoNombre)
    expect(resultados.every((p) => p.publico === 'mujer' && p.tela === 'punto')).toBe(true)
    expect(facetas.publico.hombre).toBeGreaterThan(0) // el conteo de público ignora el filtro de público
    expect(Object.values(facetas.tipo).reduce((a, b) => a + b, 0)).toBe(resultados.length)
    expect(slugs('', { dificultadMax: 1 }).every((s) => presets.find((p) => p.slug === s)!.dificultad <= 1)).toBe(true)
  })
})
