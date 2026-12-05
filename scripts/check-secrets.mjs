// Falla si el build (dist/) o los archivos versionados contienen algo que parezca un secreto.
// Uso: node scripts/check-secrets.mjs   (CI además corre gitleaks sobre el historial)
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const patterns = [
  [/AIza[0-9A-Za-z_-]{35}/, 'API key de Google/Gemini'],
  [/GEMINI_API_KEY/, 'nombre de variable GEMINI_API_KEY'],
  [/BETTER_AUTH_SECRET|GOOGLE_CLIENT_SECRET|BLOB_READ_WRITE_TOKEN/, 'nombre de variable secreta'],
  [/postgres(?:ql)?:\/\/[^\s'"]+:[^\s'"]+@/, 'cadena de conexión con contraseña'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----\s*[A-Za-z0-9+/=]{40}/, 'llave privada (con contenido)'],
  [/\bsk-[A-Za-z0-9]{20,}/, 'API key estilo sk-'],
]

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
}

const distFiles = existsSync('dist') ? walk('dist') : []
// En el repo, los nombres de variables son legítimos (docs, .env.example): solo se buscan valores.
const valueOnly = patterns.filter(([, what]) => !what.startsWith('nombre'))
const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean)
  .filter((f) => f !== 'scripts/check-secrets.mjs' && existsSync(f))

const hits = []
for (const [files, pats] of [[distFiles, patterns], [tracked, valueOnly]]) {
  for (const f of files) {
    // better-auth/client trae un lector de entorno con getters por nombre (get BETTER_AUTH_SECRET(){return Ft(`BETTER_AUTH_SECRET`)}).
    // En el navegador devuelve undefined: es un nombre, no un valor. Se quita solo ese patrón exacto.
    const text = readFileSync(f, 'latin1').replace(/get (\w+)\(\)\{return \w+\(`\1`\)\}/g, '')
    for (const [re, what] of pats) if (re.test(text)) hits.push(`${f}: ${what}`)
  }
}

if (!existsSync('dist')) console.warn('Aviso: no hay dist/; corre npm run build antes para revisar el bundle.')
if (hits.length) {
  console.error('Posibles secretos encontrados:\n' + hits.map((h) => '  - ' + h).join('\n'))
  process.exit(1)
}
console.log(`Sin secretos: ${distFiles.length} archivos de dist/ y ${tracked.length} versionados revisados.`)
