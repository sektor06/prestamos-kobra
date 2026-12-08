-- Ejecutar en el SQL Editor de Supabase.

-- Guarda qué "módulos" tiene activados cada empresa (por ahora solo se ve
-- en el panel de super-admin, no se hace cumplir todavía en el resto de la
-- app — ver nota en PanelSuperAdmin.jsx).
alter table empresas
  add column if not exists modulos jsonb not null default '{}'::jsonb;

-- Marca de cuándo fue la última vez que alguien de cada empresa entró a la
-- app. Se actualiza sola desde AuthContext.jsx cada vez que alguien inicia
-- sesión — no requiere ningún cron ni trigger.
alter table perfiles
  add column if not exists ultimo_acceso timestamptz;
