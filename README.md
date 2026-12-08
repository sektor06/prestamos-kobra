# Kobra.app (conectada a COBRIKA)

PWA para administración de préstamos a pequeños negocios (multi-empresa).
React 18 + Vite 5 + React Router 6 · Supabase (proyecto COBRIKA: Postgres, Auth, Storage, Edge Functions).

## Cómo arrancar
1. Copia `.env.local.example` a `.env.local`.
2. `npm install`
3. `npm run dev`  ·  producción: `npm run build`

## Roles
- **Super-admin** (tabla `superadmins`): crea empresas y genera nueva clave a su administrador.
- **Administrador** de empresa: crea cobradores y supervisores, tipos de préstamo, ve todo.
- **Supervisor**: monitorea.
- **Cobrador**: cobra en la calle (solo ve sus clientes/préstamos).

## Cuentas
No hay registro público. Las cuentas se crean desde la función `gestionar-cuentas` (Edge Function, ya desplegada en COBRIKA). Las claves de cobradores van solo en el QR y no se guardan.

## Base de datos
Vive en COBRIKA y ya está aplicada. `sql/` es solo referencia de lo aplicado. `docs/sql_kobra_original_NO_USAR` es el esquema viejo de Kobra: no ejecutar.
Los saldos y el número de recibo los calcula la base de datos (triggers), no la app.

## Subidas de archivos
Fotos y logos se guardan en `<empresa_id>/<archivo>`; la seguridad del almacenamiento lo exige.

Ver `CAMBIOS.md`.

## Publicación (GitHub Pages)
Cada push a `main` compila y publica la app con `.github/workflows/deploy.yml`.
Dirección: https://sektor06.github.io/prestamos-kobra/
Activación (una sola vez): Settings → Pages → Source: **GitHub Actions**.
