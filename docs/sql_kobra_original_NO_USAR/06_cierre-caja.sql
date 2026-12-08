-- Ejecutar en el SQL Editor de Supabase.

-- Hora de cierre de jornada, configurable por empresa desde "Mi empresa".
alter table empresas
  add column if not exists hora_cierre text not null default '17:00';

-- Registro de cada cierre de caja confirmado por un cobrador, un renglón
-- por cobrador y por día.
create table if not exists cierres_caja (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  cobrador_id uuid not null references perfiles(id) on delete cascade,
  fecha date not null,
  total_cobrado numeric not null default 0,
  cantidad_cobros integer not null default 0,
  creado_en timestamptz not null default now(),
  unique (cobrador_id, fecha)
);

alter table cierres_caja enable row level security;

-- OJO: esta tabla es nueva, así que estas políticas las escribí yo
-- siguiendo el mismo patrón que ya usan tus otras tablas (funciones
-- mi_empresa()/mi_rol()) — pero como no puedo ver tus políticas reales,
-- pruébalas y avísame si algo no cuadra.

create policy "personal ve cierres de su empresa"
on cierres_caja
for select
to public
using (empresa_id = mi_empresa());

create policy "cobrador crea su propio cierre"
on cierres_caja
for insert
to public
with check (empresa_id = mi_empresa() and cobrador_id = auth.uid());

create policy "cobrador actualiza su propio cierre del dia"
on cierres_caja
for update
to public
using (empresa_id = mi_empresa() and cobrador_id = auth.uid());
