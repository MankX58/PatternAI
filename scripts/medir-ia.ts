// Mide la ficha desde una foto con Gemini real (3i): tiempo, tokens y qué devuelve, con los bocetos de prueba
// de tmp/ia-medicion/<slug>-<lado>.jpg (planos de FreeSewing, sin personas). Gasta 1 petición por boceto.
// Uso: node --env-file=.env scripts/medir-ia.ts <etiqueta> <lado> [nivel de razonamiento] [pro|fast]
// No imprime keys ni mensajes del proveedor: solo el código de estado si falla.
import { GoogleGenAI } from '@google/genai'
import { readFileSync, writeFileSync } from 'node:fs'
import { analisisIa } from '../shared/schemas/analisis.ts'
import { peticionFoto } from '../server/ai-foto.ts'
import { aiEnv } from '../server/env.ts'
import { statusOf } from '../server/health-ai.ts'

const [etiqueta = 'medida', lado = '1024', nivel, rol = 'pro'] = process.argv.slice(2)
const ai = aiEnv()
const resultados = []
for (const slug of ['vestido-bano-enterizo', 'charlie', 'hugo']) {
  const bytes = new Uint8Array(readFileSync(`tmp/ia-medicion/${slug}-${lado}.jpg`))
  const { contents, config } = peticionFoto(bytes, 'image/jpeg', [])
  const cfg = nivel ? { ...config, thinkingConfig: { thinkingLevel: nivel } } : config
  let r: Record<string, unknown> = { slug, error: 'cuota' }
  for (const [i, apiKey] of ai.keys.entries()) {
    const t0 = performance.now()
    try {
      const res = await new GoogleGenAI({ apiKey }).models.generateContent({ model: rol === 'fast' ? ai.GEMINI_MODEL_FAST : ai.GEMINI_MODEL_PRO, contents, config: cfg as typeof config })
      const ms = Math.round(performance.now() - t0)
      const p = analisisIa.safeParse(JSON.parse(res.text ?? 'null'))
      const u = res.usageMetadata
      r = { slug, key: i + 1, ms, prompt: u?.promptTokenCount, razonamiento: u?.thoughtsTokenCount ?? 0, salida: u?.candidatesTokenCount, valido: p.success, analisis: p.success ? p.data : undefined }
      break
    } catch (e) {
      if (statusOf(e) === 429 || statusOf(e) === 503) continue
      r = { slug, error: statusOf(e) }
      break
    }
  }
  resultados.push(r)
  const a = r.analisis as { tipo: string; preset: string; specs: unknown[]; lupas: unknown[]; tela?: string; avios?: unknown[]; procesos?: unknown[] } | undefined
  console.log(`${etiqueta} ${slug}: ${r.ms ?? '-'} ms, tokens ${r.prompt}/${r.razonamiento}/${r.salida}, ${a ? `${a.tipo} → ${a.preset}, ${a.specs.length} specs, ${a.lupas.length} lupas, tela ${a.tela ?? '-'}, avíos ${JSON.stringify(a.avios ?? '-')}, procesos ${JSON.stringify(a.procesos ?? '-')}` : `error ${r.error}`}`)
}
writeFileSync(`tmp/ia-medicion/${etiqueta}.json`, JSON.stringify(resultados, null, 2))
