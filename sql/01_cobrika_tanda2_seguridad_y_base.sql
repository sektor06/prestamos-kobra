-- =====================================================================
-- COBRIKA unificada (Kobra + Cobrika) — Tanda 2
-- Roles en BD: admin | supervisor | cobrador  (Kobra "administrador" = admin)
-- tasa_interes / tasa_mora se guardan como FRACCION (0.40 = 40 %)
-- =====================================================================

-- 0. Funciones auxiliares ---------------------------------------------------
create or replace function public.auth_es_superadmin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.superadmins where id = auth.uid())
$$;

create or replace function public.auth_acceso_prestamos() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select acceso_prestamos from public.usuarios where id = auth.uid()), false)
$$;

revoke execute on function public.auth_es_superadmin() from public, anon;
revoke execute on function public.auth_acceso_prestamos() from public, anon;

-- 1. Columnas nuevas --------------------------------------------------------
alter table public.tenants
  add column if not exists rnc text,
  add column if not exists nombre_encargado text,
  add column if not exists color_primario text not null default '#16A34A',
  add column if not exists color_secundario text not null default '#1E3A8A',
  add column if not exists hora_cierre time not null default '18:00',
  add column if not exists modulos jsonb not null default '{}'::jsonb;

alter table public.usuarios
  add column if not exists acceso_prestamos boolean not null default false,
  add column if not exists ultimo_acceso timestamptz;

alter table public.clientes
  add column if not exists cobrador_id uuid references public.usuarios(id),
  add column if not exists latitud numeric,
  add column if not exists longitud numeric;

-- frecuencias: de 4 a las 9 de Kobra
do $$
declare r record;
begin
  for r in select conname from pg_constraint
           where conrelid = 'public.prestamos'::regclass and contype = 'c'
             and pg_get_constraintdef(oid) ilike '%frecuencia_pago%'
  loop
    execute format('alter table public.prestamos drop constraint %I', r.conname);
  end loop;
end $$;

alter table public.prestamos
  add constraint prestamos_frecuencia_pago_check check (frecuencia_pago in
    ('diario','interdiario','semanal','quincenal','mensual','bimensual','trimestral','semestral','anual')),
  add column if not exists incluye_domingos boolean not null default true,
  add column if not exists cobrador_id uuid references public.usuarios(id),
  add column if not exists tipo_prestamo_id uuid;

-- momento exacto del pago (timestamptz) para cuadre sin problemas de zona horaria
alter table public.pagos
  add column if not exists pagado_en timestamptz not null default now();

-- 2. Tablas nuevas ----------------------------------------------------------
create table if not exists public.tipos_prestamo (
  id uuid primary key default extensions.uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  nombre text not null,
  tasa_interes numeric not null check (tasa_interes >= 0),
  num_cuotas integer not null check (num_cuotas > 0),
  frecuencia_pago text not null default 'diario' check (frecuencia_pago in
    ('diario','interdiario','semanal','quincenal','mensual','bimensual','trimestral','semestral','anual')),
  incluye_domingos boolean not null default true,
  tasa_mora numeric not null default 0.02,
  dias_gracia integer not null default 0,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.prestamos
  add constraint prestamos_tipo_prestamo_fk
  foreign key (tipo_prestamo_id) references public.tipos_prestamo(id) on delete set null;

create table if not exists public.cierres_caja (
  id uuid primary key default extensions.uuid_generate_v4(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  cobrador_id uuid not null references public.usuarios(id),
  fecha date not null,
  total_cobrado numeric not null default 0,
  cantidad_cobros integer not null default 0,
  confirmado boolean not null default false,
  confirmado_en timestamptz,
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cobrador_id, fecha)
);

create index if not exists idx_clientes_cobrador on public.clientes(cobrador_id);
create index if not exists idx_prestamos_cobrador on public.prestamos(cobrador_id);
create index if not exists idx_tipos_prestamo_tenant on public.tipos_prestamo(tenant_id);
create index if not exists idx_cierres_tenant_fecha on public.cierres_caja(tenant_id, fecha);

create trigger trg_tipos_prestamo_updated before update on public.tipos_prestamo
  for each row execute function public.set_updated_at();
create trigger trg_cierres_caja_updated before update on public.cierres_caja
  for each row execute function public.set_updated_at();

alter table public.tipos_prestamo enable row level security;
alter table public.cierres_caja enable row level security;

-- 3. Cerrar los huecos graves (políticas con "true") -------------------------
drop policy if exists "tenants_authenticated" on public.tenants;
drop policy if exists "usuarios_insert_propio" on public.usuarios;
drop policy if exists "config_insert" on public.configuracion;
drop policy if exists "admin_gestiona_usuarios" on public.usuarios;

-- tenants: cada empresa ve/edita la suya; super-admin ve/edita datos de plataforma
create policy tenants_select on public.tenants for select
  using (id = public.auth_tenant_id() or public.auth_es_superadmin());
create policy tenants_update on public.tenants for update
  using ((id = public.auth_tenant_id() and public.auth_rol() = 'admin') or public.auth_es_superadmin());

-- el admin de empresa NO puede cambiar plan, estado, módulos ni dueño
create or replace function public.tenants_proteger_columnas() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and not public.auth_es_superadmin() then
    new.plan := old.plan;
    new.activo := old.activo;
    new.max_clientes := old.max_clientes;
    new.fecha_vencimiento := old.fecha_vencimiento;
    new.owner_id := old.owner_id;
    new.modulos := old.modulos;
    new.email := old.email;
  end if;
  return new;
end $$;

create trigger trg_tenants_proteger before update on public.tenants
  for each row execute function public.tenants_proteger_columnas();

-- usuarios: el admin edita/borra los de su empresa; las altas solo por RPC
create policy usuarios_admin_update on public.usuarios for update
  using (tenant_id = public.auth_tenant_id() and public.auth_rol() = 'admin');
create policy usuarios_admin_delete on public.usuarios for delete
  using (tenant_id = public.auth_tenant_id() and public.auth_rol() = 'admin' and id <> auth.uid());

-- 4. Políticas de negocio con alcance por rol ---------------------------------
-- clientes
drop policy if exists "clientes_mismo_tenant" on public.clientes;
drop policy if exists "admin_supervisor_editan_clientes" on public.clientes;
create policy clientes_select on public.clientes for select
  using (tenant_id = public.auth_tenant_id()
         and (public.auth_rol() <> 'cobrador' or cobrador_id = auth.uid()));
create policy clientes_insert on public.clientes for insert
  with check (tenant_id = public.auth_tenant_id()
         and (public.auth_rol() in ('admin','supervisor')
              or (public.auth_rol() = 'cobrador' and cobrador_id = auth.uid())));
create policy clientes_update_cobrador on public.clientes for update
  using (tenant_id = public.auth_tenant_id() and public.auth_rol() = 'cobrador' and cobrador_id = auth.uid())
  with check (tenant_id = public.auth_tenant_id() and cobrador_id = auth.uid());

-- prestamos
drop policy if exists "prestamos_mismo_tenant" on public.prestamos;
drop policy if exists "admin_supervisor_crean_prestamos" on public.prestamos;
create policy prestamos_select on public.prestamos for select
  using (tenant_id = public.auth_tenant_id()
         and (public.auth_rol() <> 'cobrador'
              or cobrador_id = auth.uid()
              or exists (select 1 from public.clientes c where c.id = cliente_id and c.cobrador_id = auth.uid())));
create policy prestamos_insert on public.prestamos for insert
  with check (tenant_id = public.auth_tenant_id()
    and exists (select 1 from public.clientes c where c.id = cliente_id and c.tenant_id = public.auth_tenant_id())
    and (public.auth_rol() in ('admin','supervisor')
         or (public.auth_rol() = 'cobrador' and public.auth_acceso_prestamos()
             and exists (select 1 from public.clientes c where c.id = cliente_id and c.cobrador_id = auth.uid()))));

-- cuotas (el cobrador ve/actualiza las de sus préstamos; crea las de préstamos que él puede crear)
drop policy if exists "cuotas_mismo_tenant" on public.cuotas;
create policy cuotas_select on public.cuotas for select
  using (tenant_id = public.auth_tenant_id()
         and exists (select 1 from public.prestamos p where p.id = prestamo_id));
create policy cuotas_insert_cobrador on public.cuotas for insert
  with check (tenant_id = public.auth_tenant_id() and public.auth_rol() = 'cobrador'
              and public.auth_acceso_prestamos()
              and exists (select 1 from public.prestamos p where p.id = prestamo_id));
create policy cuotas_update_cobrador on public.cuotas for update
  using (tenant_id = public.auth_tenant_id() and public.auth_rol() = 'cobrador'
         and exists (select 1 from public.prestamos p where p.id = prestamo_id))
  with check (tenant_id = public.auth_tenant_id());

-- pagos
drop policy if exists "pagos_mismo_tenant" on public.pagos;
drop policy if exists "todos_registran_pagos" on public.pagos;
create policy pagos_select on public.pagos for select
  using (tenant_id = public.auth_tenant_id()
         and (public.auth_rol() <> 'cobrador' or registrado_por = auth.uid()));
create policy pagos_insert on public.pagos for insert
  with check (tenant_id = public.auth_tenant_id() and registrado_por = auth.uid()
              and exists (select 1 from public.prestamos p where p.id = prestamo_id));

-- el trigger que actualiza el préstamo debe poder escribir aunque quien cobra sea cobrador
alter function public.actualizar_saldo_prestamo() security definer;

-- tipos_prestamo
create policy tipos_select on public.tipos_prestamo for select
  using (tenant_id = public.auth_tenant_id());
create policy tipos_admin_write on public.tipos_prestamo for all
  using (tenant_id = public.auth_tenant_id() and public.auth_rol() in ('admin','supervisor'))
  with check (tenant_id = public.auth_tenant_id() and public.auth_rol() in ('admin','supervisor'));

-- cierres_caja
create policy cierres_select on public.cierres_caja for select
  using (tenant_id = public.auth_tenant_id()
         and (public.auth_rol() in ('admin','supervisor') or cobrador_id = auth.uid()));
create policy cierres_insert on public.cierres_caja for insert
  with check (tenant_id = public.auth_tenant_id() and cobrador_id = auth.uid());
create policy cierres_update on public.cierres_caja for update
  using (tenant_id = public.auth_tenant_id() and cobrador_id = auth.uid())
  with check (tenant_id = public.auth_tenant_id() and cobrador_id = auth.uid());

-- 5. RPC: altas controladas (reemplazan los INSERT abiertos) -------------------
-- El usuario de Auth se crea primero (cliente temporal, como en Kobra); estas
-- funciones solo "enlazan" un usuario recién creado a su empresa.
create or replace function public.superadmin_crear_empresa(
  p_user_id uuid, p_nombre text, p_email text, p_telefono text default null,
  p_rnc text default null, p_encargado text default null, p_plan text default 'basico'
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_tenant uuid;
begin
  if not public.auth_es_superadmin() then raise exception 'no autorizado'; end if;
  if not exists (select 1 from auth.users where id = p_user_id and created_at > now() - interval '15 minutes') then
    raise exception 'usuario no valido o demasiado antiguo';
  end if;
  insert into public.tenants (nombre, email, telefono, rnc, nombre_encargado, plan, owner_id)
    values (p_nombre, p_email, p_telefono, p_rnc, p_encargado, p_plan, p_user_id)
    returning id into v_tenant;
  insert into public.usuarios (id, tenant_id, nombre, email, rol)
    values (p_user_id, v_tenant, coalesce(p_encargado, p_nombre), p_email, 'admin');
  insert into public.configuracion (tenant_id, nombre_negocio) values (v_tenant, p_nombre);
  return v_tenant;
end $$;

create or replace function public.admin_crear_usuario(
  p_user_id uuid, p_nombre text, p_email text, p_rol text default 'cobrador',
  p_acceso_prestamos boolean default false
) returns uuid language plpgsql security definer set search_path = public as $$
begin
  if public.auth_rol() is distinct from 'admin' then raise exception 'no autorizado'; end if;
  if p_rol not in ('cobrador','supervisor') then raise exception 'rol invalido'; end if;
  if not exists (select 1 from auth.users where id = p_user_id and created_at > now() - interval '15 minutes') then
    raise exception 'usuario no valido o demasiado antiguo';
  end if;
  insert into public.usuarios (id, tenant_id, nombre, email, rol, acceso_prestamos)
    values (p_user_id, public.auth_tenant_id(), p_nombre, p_email, p_rol,
            p_rol = 'cobrador' and p_acceso_prestamos);
  return p_user_id;
end $$;

create or replace function public.registrar_acceso() returns void
language sql security definer set search_path = public as $$
  update public.usuarios set ultimo_acceso = now() where id = auth.uid()
$$;

-- Panel super-admin: solo estado de las empresas, NADA de su negocio
create or replace function public.superadmin_resumen_empresas()
returns table (id uuid, nombre text, email text, plan text, activo boolean,
               modulos jsonb, fecha_vencimiento date, usuarios bigint,
               ultimo_acceso timestamptz, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.auth_es_superadmin() then raise exception 'no autorizado'; end if;
  return query
    select t.id, t.nombre, t.email, t.plan, t.activo, t.modulos, t.fecha_vencimiento,
           (select count(*) from public.usuarios u where u.tenant_id = t.id),
           (select max(u.ultimo_acceso) from public.usuarios u where u.tenant_id = t.id),
           t.created_at
    from public.tenants t order by t.created_at desc;
end $$;

revoke execute on function public.superadmin_crear_empresa(uuid,text,text,text,text,text,text) from public, anon;
revoke execute on function public.admin_crear_usuario(uuid,text,text,text,boolean) from public, anon;
revoke execute on function public.registrar_acceso() from public, anon;
revoke execute on function public.superadmin_resumen_empresas() from public, anon;
