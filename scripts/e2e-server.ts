// Servidor de los E2E: `vite preview` del build con la API local en modo test (PGlite en memoria y sesión sembrada).
// NODE_ENV=test se pone aquí, después del build, para que el bundle siga siendo el de producción.
import { preview } from 'vite'

process.env.NODE_ENV = 'test'
const server = await preview({ preview: { port: 4173, strictPort: true } })
server.printUrls()
