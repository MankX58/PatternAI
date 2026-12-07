// Junta los datos-*.json del recorrido en docs/ui-review/<fase>/resumen.md: por proyecto y pantalla, violaciones de
// axe por impacto, objetivos chicos, textos chicos, desborde y título; y, aparte, cada regla de axe con sus pantallas.
// Uso: node scripts/ui-review/resumen.ts antes
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

interface Axe { id: string; impacto: string; ayuda: string; nodos: number; ejemplos: string[] }
interface Fila {
  nombre: string; ruta: string; zona: boolean; titulo: string; desborde: number; controles: number; campos: number
  menos44: number; menos24: number; ejemplos44: string[]; texto14: number; ejemplos14: string[]; cuerpo16: number; ejemplos16: string[]; axe: Axe[]
}

const fase = process.argv[2] ?? 'antes'
const raiz = `docs/ui-review/${fase}`
const proyectos = readdirSync(raiz, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'lighthouse').map((d) => d.name).sort()
const out: string[] = [`# Recorrido "${fase}": medidas por pantalla`, '']
const reglas = new Map<string, { ayuda: string; impacto: string; donde: Set<string>; nodos: number; ejemplos: Set<string> }>()
const totales: string[] = ['| Proyecto | Pantallas | Críticas | Serias | Moderadas | Leves | < 24 px | < 44 px | Texto < 14 px | Cuerpo < 16 px | Con desborde |', '|---|---|---|---|---|---|---|---|---|---|---|']

for (const p of proyectos) {
  const filas: Fila[] = readdirSync(`${raiz}/${p}`)
    .filter((f) => f.startsWith('datos-'))
    .flatMap((f) => JSON.parse(readFileSync(`${raiz}/${p}/${f}`, 'utf8')) as Fila[])
    .sort((a, b) => a.nombre.localeCompare(b.nombre))
  const cuenta = (f: Fila, i: string) => f.axe.filter((v) => v.impacto === i).reduce((s, v) => s + v.nodos, 0)
  const suma = (fn: (f: Fila) => number) => filas.reduce((s, f) => s + fn(f), 0)
  totales.push(
    `| ${p} | ${filas.length} | ${suma((f) => cuenta(f, 'critical'))} | ${suma((f) => cuenta(f, 'serious'))} | ${suma((f) => cuenta(f, 'moderate'))} | ${suma((f) => cuenta(f, 'minor'))} | ${suma((f) => f.menos24)} | ${suma((f) => f.menos44)} | ${suma((f) => f.texto14)} | ${suma((f) => f.cuerpo16)} | ${filas.filter((f) => f.desborde > 0).length} |`,
  )
  out.push(`## ${p}`, '', '| Pantalla | Título | axe (crít/ser/mod/lev) | Controles | < 24 | < 44 | Texto < 14 | Cuerpo < 16 | Desborde |', '|---|---|---|---|---|---|---|---|---|')
  for (const f of filas) {
    out.push(
      `| ${f.nombre}${f.zona ? ' (zona)' : ''} | ${f.titulo} | ${['critical', 'serious', 'moderate', 'minor'].map((i) => cuenta(f, i)).join('/')} | ${f.controles} | ${f.menos24} | ${f.menos44} | ${f.texto14} | ${f.cuerpo16} | ${f.desborde ? `${f.desborde} px` : ''} |`,
    )
    for (const v of f.axe) {
      const r = reglas.get(v.id) ?? { ayuda: v.ayuda, impacto: v.impacto, donde: new Set(), nodos: 0, ejemplos: new Set() }
      r.donde.add(`${p}/${f.nombre}`)
      r.nodos += v.nodos
      v.ejemplos.slice(0, 2).forEach((e) => r.ejemplos.size < 6 && r.ejemplos.add(e))
      reglas.set(v.id, r)
    }
  }
  const ejemplos = (k: 'ejemplos44' | 'ejemplos14' | 'ejemplos16') => [...new Set(filas.flatMap((f) => f[k]))].slice(0, 14)
  out.push('', '<details><summary>Ejemplos de objetivos y textos chicos</summary>', '', '**< 44 px:**', ...ejemplos('ejemplos44').map((e) => `- ${e}`), '', '**Texto < 14 px:**', ...ejemplos('ejemplos14').map((e) => `- ${e}`), '', '**Cuerpo < 16 px:**', ...ejemplos('ejemplos16').map((e) => `- ${e}`), '', '</details>', '')
}

const reglasMd = ['## Reglas de axe', '', '| Regla | Impacto | Nodos | Pantallas | Ejemplos |', '|---|---|---|---|---|']
for (const [id, r] of [...reglas].sort((a, b) => b[1].nodos - a[1].nodos)) {
  reglasMd.push(`| \`${id}\` ${r.ayuda} | ${r.impacto} | ${r.nodos} | ${r.donde.size}: ${[...r.donde].slice(0, 5).join(', ')}${r.donde.size > 5 ? '…' : ''} | ${[...r.ejemplos].map((e) => `\`${e.replace(/\|/g, '\\|')}\``).join('<br>')} |`)
}
writeFileSync(`${raiz}/resumen.md`, [out[0], '', '## Totales', '', ...totales, '', ...reglasMd, '', ...out.slice(2)].join('\n') + '\n')
console.log(`${raiz}/resumen.md`)
