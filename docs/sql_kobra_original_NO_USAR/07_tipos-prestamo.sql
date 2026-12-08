-- Ejecutar en el SQL Editor de Supabase.

create table if not exists tipos_prestamo (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  nombre text not null,
  frecuencia_pago text not null default 'diario',
  porcentaje_interes numeric not null,
  porcentaje_mora numeric not null default 0,
  dias_gracia integer not null default 0,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

alter table tipos_prestamo enable row level security;

-- OJO: tabla nueva — estas políticas las escribí siguiendo el mismo patrón
-- que ya vimos en tus otras tablas (mi_empresa()/mi_rol()), pero no las pude
-- verificar contra tus políticas reales. Pruébalas y avísame si algo falla.

create policy "personal ve tipos de prestamo de su empresa"
on tipos_prestamo
for select
to public
using (empresa_id = mi_empresa());

create policy "admin y supervisor crean tipos de prestamo"
on tipos_prestamo
for insert
to public
with check (empresa_id = mi_empresa() and mi_rol() = ANY (ARRAY['administrador'::rol_usuario, 'supervisor'::rol_usuario]));

create policy "admin y supervisor editan tipos de prestamo"
on tipos_prestamo
for update
to public
using (empresa_id = mi_empresa() and mi_rol() = ANY (ARRAY['administrador'::rol_usuario, 'supervisor'::rol_usuario]));
