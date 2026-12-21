# AGENTS.md

## Contexto

- GestiónGo: gestión de clientes, facturación, despachos, geocercas y rutas.
- Stack: Next.js 15 (App Router) + React 18 + TypeScript + Tailwind/shadcn + Supabase (proyecto remoto) + React-Leaflet/OpenStreetMap + Firebase App Hosting.
- UI, docs y tablas/columnas están en español; mantener los textos de usuario en español.
- Alias `@/*` → `src/*`. Páginas protegidas en `src/app/(app)/`, login en `src/app/login/`, componentes en `src/components/`, helpers en `src/lib/`.

## Comandos

- `npm run dev` → http://localhost:9002 (Turbopack).
- `npm run typecheck` (`tsc --noEmit`): ejecutarlo siempre; `next.config.ts` tiene `typescript.ignoreBuildErrors: true` y `next build` no valida tipos.
- `npm run build`: también ignora ESLint (`eslint.ignoreDuringBuilds: true`).
- No hay tests ni configuración de ESLint en el repo; `npm run lint` no es una verificación fiable (puede pedir configurar ESLint).
- Variables de entorno en `.env` (el README menciona `.env.local`, pero el archivo real es `.env`; ver `.env.example`). Toda variable nueva de producción debe declararse también en `apphosting.yaml`.

## Arquitectura y convenciones

- Todas las páginas son `'use client'` y consultan Supabase directamente desde el navegador con el singleton de `src/lib/supabase.ts`. No hay capa de API para CRUD; seguir ese patrón salvo que se necesite un secreto de servidor.
- Autenticación propia, no Supabase Auth: login contra la tabla `usuario`, contraseña con HMAC-SHA256 y `NEXT_PUBLIC_HMAC_SECRET_KEY`, sesión en `localStorage` (`user-session`). `(app)/layout.tsx` redirige a `/login` si no hay sesión; varias páginas releen la sesión para permisos.
- Roles: se comparan en minúsculas con `includes(...)` (p. ej. `admin`, `verificador`, `facturacion`, `motorista`, `auxiliar`, `asist.admon`). No cambiar a igualdad estricta sin revisar `MainNav` y las páginas.
- Supabase es un proyecto remoto; no hay `supabase/config.toml` local ni tipos generados. `supabase/migrations/` es parcial (p. ej. `despacho_ruta`): no asumir que refleja todo el esquema ni que `supabase db reset` funciona. Los nombres de tablas/columnas son en español y a veces inconsistentes; verificar en el código.
- Geocercas: la tabla `geocerca` admite varias sucursales por cliente; solo cuentan las `activa=true`; la primaria es la de menor `numero_geocerca` (`src/lib/geocerca.ts`). La sucursal de una entrega vive en `facturacion_x_despacho.id_geocerca` (nullable → fallback a la primaria). Solo `admin`, `verificador` y `facturacion` pueden cambiarla desde el detalle del despacho.
- Rutas: Google Routes API se llama desde el navegador con `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`. La ruta se cachea en memoria y en `despacho_ruta` con un hash que incluye el orden exacto de paradas; >25 paradas se optimizan localmente y se trocean (`src/lib/route-chunks.ts`). Cambiar el orden/hash sin migrar la caché invalida rutas guardadas y aumenta el costo de Google.
- Errores a Telegram: cliente → `/api/errors/telegram` → `src/lib/telegram.ts`; servidor → `src/instrumentation.ts`. `TELEGRAM_BOT_TOKEN`/`TELEGRAM_CHAT_ID` son solo de servidor; nunca usar prefijo `NEXT_PUBLIC_`.
- Mapas: el único componente Leaflet es `src/components/route-map-view.tsx`, importado con `dynamic(..., { ssr: false })`. `reactStrictMode: false` en `next.config.ts` es intencional; no activarlo sin probar los mapas. Mantener keys estables de paradas e íconos cacheados para evitar errores de `_leaflet_pos`.

## Seguridad

- `apphosting.yaml` contiene credenciales reales en texto plano (Supabase, Maps, HMAC, Telegram). No copiarlas a docs, logs ni commits nuevos; para secretos nuevos usar Secret Manager (`firebase apphosting:secrets:set ...`) y `secret:` en `apphosting.yaml`.
- Evitar `select('*')` sobre `usuario`: expone el hash de `contraseña` (la página `/users` ya lo hace; no replicar en código nuevo).

## Documentación (MkDocs)

- Fuente: `docs/`; configuración: `mkdocs.yml` (Material, español, `nav` manual); salida: `site/`.
- Dependencias Python en `requirements-docs.txt` (incluye `mkdocs-glightbox==0.5.3`); hay un `.venv` local ya creado (Windows/Git Bash):
  - Servir: `.venv/Scripts/mkdocs.exe serve`
  - Compilar: `.venv/Scripts/mkdocs.exe build` (usar `--strict` al cerrar cambios)
- `site_name` es "Manual de Usuario - GestionGo". `site/` y `.venv/` están en `.gitignore`; no commitearlos ni editar `site/` a mano (se regenera).
- El manual tiene 20 páginas en `docs/` que coinciden con el `nav` aprobado (Inicio, Primeros pasos, Operación, Catálogos, Administración y Ayuda). Se eliminaron `docs/blueprint.md` y el antiguo `docs/reportes.md`; `workspace/MANUAL.md` y `FUNCIONALIDADES.md` quedan como referencia histórica.
- Las capturas se guardan en `docs/img/<pagina>/<nn>-<accion>.png` y se referencian con rutas relativas `img/<pagina>/<archivo>.png`. Cada carpeta tiene un `.gitkeep` para versionarla vacía.
- `workspace/GUIA_CAPTURAS.md` es la lista exacta de capturas por página (41 obligatorias y 1 opcional) y sus nombres de archivo. Las capturas las toma el usuario con tema claro, ~1440×900, sidebar visible y datos sanitizados; hasta agregarlas, las imágenes aparecen como faltantes.
- La verificación final con MkDocs (`serve` y `build --strict`) la realiza el usuario. No ejecutar esas compilaciones como parte del trabajo de redacción.
- Mantener la documentación en español y actualizar el `nav` de `mkdocs.yml` al agregar páginas.

## Despliegue y git

- Despliegue solo en Firebase App Hosting (`firebase.json`, backend `studio`, root `/`) con `firebase deploy`; no usar Firebase Hosting (ver `.agents/rules/migration-context.md`).
- Rama de desarrollo activa: `develop`; `main` va por detrás. Revisar `git status` antes de tocar trabajo no commiteado (p. ej. docs nuevos).
