-- Ejecutar en el SQL Editor de Supabase.

-- Por si acaso: el catálogo de módulos y el último acceso ya los usa el
-- código de PanelSuperAdmin.jsx que venía en tu proyecto. Si ya corriste
-- esto antes, no pasa nada (usa "if not exists").
alter table empresas
  add column if not exists modulos jsonb not null default '{}'::jsonb;

alter table perfiles
  add column if not exists ultimo_acceso timestamptz;

-- Nuevo de esta ronda: logo y colores de marca por empresa.
alter table empresas
  add column if not exists logo_url text,
  add column if not exists color_primario text,
  add column if not exists color_secundario text;

-- Bucket de Storage para los logos (público, igual que "fotos-clientes").
insert into storage.buckets (id, name, public)
values ('logos-empresas', 'logos-empresas', true)
on conflict (id) do nothing;

-- OJO: esto crea el bucket, pero probablemente necesites también una
-- política de storage.objects que permita subir/leer archivos ahí — copia
-- la misma política que ya tienes para "fotos-clientes" pero apuntando a
-- este bucket. Si no sabes cuál es, ve a Storage → fotos-clientes →
-- Policies en el dashboard, cópiala, y cámbiale el nombre del bucket.
