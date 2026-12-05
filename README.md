# ConfeccIA

Herramienta para modistas y talleres: encontrar o personalizar un patrón y generar su ficha técnica, exportable al formato Excel del taller. Idioma principal: es-CO.

Plan, arquitectura y fases: [PLAN.md](PLAN.md). Reglas para trabajar en el repo: [CLAUDE.md](CLAUDE.md).

## Desarrollo

```bash
npm ci
npm run dev        # servidor local
npm run check      # lint + typecheck + tests + build + búsqueda de secretos
npm run e2e        # Playwright, móvil (390×844) y escritorio (1440×900)
```

Las keys (Gemini, base de datos, auth) van en `.env.local` (ignorado por git) y en las variables de entorno de Vercel. Nunca en el código ni con prefijo `VITE_`. Ver `.env.example`.

Base de datos (Neon): con `DATABASE_URL` en `.env.local`, `npm run db:migrate` aplica las migraciones de `drizzle/`. Si cambias `server/db/schema.ts`, corre `npm run db:generate` y versiona la migración nueva.

API local: `npm run dev` sirve también `/api` (plugin `server/dev-api.ts`). Sin `DATABASE_URL` usa una base PGlite en `.pglite/` (ignorada por git). Para entrar con Google en local, pon en `.env.local` las variables de Better Auth con `BETTER_AUTH_URL=http://localhost:3000` (el puerto de `npm run dev`) y agrega `http://localhost:3000/api/auth/callback/google` al cliente OAuth.

Catálogo: `npm run catalog` regenera presets, miniaturas y reporte de cobertura desde FreeSewing (CI corre `-- --check`). Los planos de FreeSewing se regeneran aparte, solo si cambia la versión: `npm pack @freesewing/react@4.10.2`, extraer el `.tgz` en `tmp/freesewing-react/` y correr `npm run planos` y luego `npm run catalog`. El script lee los dibujos como texto; no instala ni ejecuta el paquete.

API: una sola función de Vercel (`api/index.ts`). Comprobaciones: `GET /api/health` (base de datos) y `GET /api/health/ai` con `Authorization: Bearer <HEALTH_TOKEN>` (modelos y keys de Gemini).

## Skills de Claude Code

El repo usa skills de terceros (`docx`, `pdf`, `xlsx`, `skill-creator`, `webapp-testing`, `frontend-design`) que **no se versionan**: `.claude/skills/` está en `.gitignore`. Para instalarlas:

```bash
git clone --depth 1 https://github.com/anthropics/skills /tmp/anthropic-skills
mkdir -p .claude/skills
cp -r /tmp/anthropic-skills/skills/{docx,pdf,xlsx,skill-creator,webapp-testing,frontend-design} .claude/skills/
```

También se pueden instalar a nivel de usuario en `~/.claude/skills/`. Revisa la licencia de cada skill (`LICENSE.txt` en su carpeta).

La única skill que se versiona es la nuestra, `.claude/skills/ficha-tecnica-modista/` (prevista en la Fase 7).
