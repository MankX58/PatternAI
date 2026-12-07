// Íconos de la app en PNG desde public/favicon.svg: node scripts/iconos.ts
// Para la pantalla de inicio del celular (iPhone y Android). Si cambia el SVG, se corre otra vez.
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const svg = readFileSync('public/favicon.svg', 'utf8')
// iPhone y el ícono "maskable" de Android ponen su propia forma: el tapete va a sangre (sin esquinas redondas).
const aSangre = svg.replace('rx="112"', 'rx="0"')
// Maskable: Android puede recortar en círculo; el molde se achica para quedar dentro de la zona segura (80 %).
const maskable = aSangre.replace('<g id="molde">', '<g id="molde" transform="translate(256 262) scale(.78) translate(-256 -262)">')

const salidas: [string, string, number][] = [
  [svg, 'public/icono-192.png', 192],
  [svg, 'public/icono-512.png', 512],
  [maskable, 'public/icono-maskable-512.png', 512],
  [aSangre, 'public/apple-touch-icon.png', 180],
]

const navegador = await chromium.launch()
const pagina = await navegador.newPage()
for (const [fuente, archivo, lado] of salidas) {
  await pagina.setViewportSize({ width: lado, height: lado })
  await pagina.setContent(`<body style="margin:0"><img width="${lado}" height="${lado}" src="data:image/svg+xml;base64,${Buffer.from(fuente).toString('base64')}"></body>`)
  await pagina.screenshot({ path: archivo, omitBackground: true })
  console.log(archivo)
}
await navegador.close()
