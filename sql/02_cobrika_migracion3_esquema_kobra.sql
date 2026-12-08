-- NOTA: referencia de lo ya aplicado en COBRIKA. Ver arriba los arreglos de datos.
-- Arreglos de datos previos (aplicados en COBRIKA antes de los CHECK)
update perfiles set rol='administrador' where rol='admin';
update prestamos set porcentaje_interes=porcentaje_interes*100, porcentaje_mora=0
 where porcentaje_interes<1;  -- COBRIKA guardaba 0.40; Kobra guarda 40 (=40%)

-- =====================================================================
-- COBRIKA unificada — Migración 3: esquema con los nombres de Kobra
-- (la base está vacía; se renombra para que el código React funcione tal cual)
-- Roles: administrador | supervisor | cobrador   (+ super-admin en tabla aparte)
-- porcentajes (interés, mora) se guardan como PORCENTAJE (40 = 40 %)
-- =====================================================================

-- 0. Quitar lo que se rehace ---------------------------------------------------
do $$
declare r record;
begin
  for r in select schemaname, tablename, policyname from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

drop function if exists public.superadmin_crear_empresa(uuid,text,text,text,text,text,text);
drop function if exists public.admin_crear_usuario(uuid,text,text,text,boolean);
drop function if exists public.superadmin_resumen_empresas();
drop function if exists public.registrar_acceso();
drop trigger if exists trg_tenants_proteger on public.tenants;
drop function if exists public.tenants_proteger_columnas();
drop trigger if exists trg_pago_actualiza_prestamo on public.pagos;

-- El cron de Cobrika cambiaba estados y calculaba mora solo; Kobra lo maneja
-- en la app (mora sugerida, cuotas vencidas por fecha). Se retira.
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.unschedule(jobid) from cron.job where command ilike '%actualizar_estados_cobrika%';
  end if;
end $$;
drop function if exists public.actualizar_estados_cobrika();

-- 1. Tablas y columnas con nombres de Kobra ------------------------------------
alter table public.tenants rename to empresas;
alter table public.usuarios rename to perfiles;

alter table public.empresas rename column nombre to nombre_empresa;
alter table public.empresas add column if not exists direccion text;

alter table public.perfiles rename column nombre to nombre_completo;
alter table public.perfiles rename column tenant_id to empresa_id;
alter table public.perfiles drop constraint if exists usuarios_rol_check;
alter table public.perfiles alter column rol set default 'cobrador';
alter table public.perfiles add constraint perfiles_rol_check
  check (rol in ('administrador','supervisor','cobrador'));

alter table public.clientes rename column tenant_id to empresa_id;
alter table public.clientes rename column nombre to nombre_completo;
alter table public.clientes rename column latitud to lat;
alter table public.clientes rename column longitud to lng;
alter table public.clientes
  add column if not exists nombre_negocio text,
  add column if not exists referencia_personal text,
  add column if not exists referencia_comercial text;

alter table public.prestamos rename column tenant_id to empresa_id;
alter table public.prestamos rename column monto_capital to monto_prestado;
alter table public.prestamos rename column tasa_interes to porcentaje_interes;
alter table public.prestamos rename column total_interes to monto_interes;
alter table public.prestamos rename column num_cuotas to cantidad_cuotas;
alter table public.prestamos rename column monto_cuota to pago_diario;
alter table public.prestamos rename column fecha_vencimiento to fecha_final;
alter table public.prestamos rename column saldo_total to saldo_pendiente;
alter table public.prestamos rename column tasa_mora to porcentaje_mora;
alter table public.prestamos add column if not exists fecha_inicio date;
alter table public.prestamos alter column porcentaje_mora set default 0;
alter table public.prestamos alter column dias_gracia set default 0;
alter table public.prestamos drop constraint if exists prestamos_estado_check;
alter table public.prestamos add constraint prestamos_estado_check check (estado in
  ('solicitado','en_revision','aprobado','rechazado','activo','atrasado','finalizado','cancelado'));
alter table public.prestamos alter column estado set default 'activo';

alter table public.cuotas rename column tenant_id to empresa_id;
alter table public.cuotas rename column numero to numero_cuota;
alter table public.cuotas rename column fecha_vence to fecha_vencimiento;
alter table public.cuotas rename column monto_total to monto_cuota;
alter table public.cuotas alter column monto_capital set default 0;
alter table public.cuotas alter column monto_capital drop not null;
alter table public.cuotas alter column monto_interes set default 0;
alter table public.cuotas alter column monto_interes drop not null;
alter table public.cuotas add column if not exists cobrador_id uuid references public.perfiles(id);

alter table public.pagos rename column tenant_id to empresa_id;
alter table public.pagos rename column pagado_en to fecha;
alter table public.pagos rename column registrado_por to usuario_id;
alter table public.pagos drop column if exists recibo_numero;
alter table public.pagos
  add column if not exists numero_recibo integer,
  add column if not exists tipo text check (tipo in ('completo','parcial','atrasado','abono_extraordinario')),
  add column if not exists cobrador_id uuid references public.perfiles(id),
  add column if not exists lat numeric,
  add column if not exists lng numeric,
  add column if not exists dispositivo text;
alter table public.pagos alter column cliente_id drop not null;

alter table public.tipos_prestamo rename column tenant_id to empresa_id;
alter table public.tipos_prestamo rename column tasa_interes to porcentaje_interes;
alter table public.tipos_prestamo rename column tasa_mora to porcentaje_mora;
alter table public.tipos_prestamo alter column porcentaje_mora set default 0;
alter table public.tipos_prestamo alter column num_cuotas drop not null;

alter table public.cierres_caja rename column tenant_id to empresa_id;
alter table public.configuracion rename column tenant_id to empresa_id;
alter table public.vouchers rename column tenant_id to empresa_id;
alter table public.notificaciones rename column tenant_id to empresa_id;

-- 2. Funciones auxiliares -------------------------------------------------------
create or replace function public.mi_empresa() returns uuid
language sql stable security definer set search_path = public as $$
  select empresa_id from public.perfiles where id = auth.uid()
$$;
create or replace function public.mi_rol() returns text
language sql stable security definer set search_path = public as $$
  select rol from public.perfiles where id = auth.uid()
$$;
create or replace function public.tiene_acceso_prestamos() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select acceso_prestamos from public.perfiles where id = auth.uid()), false)
$$;
-- es_superadmin() ya no cambia de cuerpo; se renombra la existente
alter function public.auth_es_superadmin() rename to es_superadmin;

drop function if exists public.auth_rol();
drop function if exists public.auth_tenant_id();
drop function if exists public.auth_acceso_prestamos();

revoke execute on function public.mi_empresa() from public, anon;
revoke execute on function public.mi_rol() from public, anon;
revoke execute on function public.tiene_acceso_prestamos() from public, anon;
revoke execute on function public.es_superadmin() from public, anon;

-- 3. Triggers ------------------------------------------------------------------
create or replace function public.calc_saldo_cuota() returns trigger
language plpgsql set search_path = public as $$
begin
  new.saldo_cuota := new.monto_cuota + coalesce(new.monto_mora, 0) - coalesce(new.monto_pagado, 0);
  return new;
end $$;

-- antes de guardar un pago: copia el cliente del préstamo, valida la empresa
-- y asigna el número de recibo correlativo de la empresa
create or replace function public.pagos_preparar() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_prestamo record;
begin
  select cliente_id, empresa_id into v_prestamo from public.prestamos where id = new.prestamo_id;
  if v_prestamo is null or v_prestamo.empresa_id <> new.empresa_id then
    raise exception 'prestamo no valido para esta empresa';
  end if;
  new.cliente_id := v_prestamo.cliente_id;

  insert into public.configuracion as cfg (empresa_id, siguiente_recibo)
    values (new.empresa_id, 2)
    on conflict (empresa_id) do update set siguiente_recibo = cfg.siguiente_recibo + 1
    returning cfg.siguiente_recibo - 1 into new.numero_recibo;
  return new;
end $$;

create or replace function public.actualizar_saldo_prestamo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.prestamos
  set total_pagado   = total_pagado + new.monto,
      saldo_pendiente = greatest(0, coalesce(saldo_pendiente, 0) - new.monto),
      cuotas_pagadas = (select count(*) from public.cuotas
                        where prestamo_id = new.prestamo_id and estado = 'pagada'),
      estado = case when estado <> 'cancelado' and coalesce(saldo_pendiente, 0) - new.monto <= 0
                    then 'finalizado' else estado end,
      updated_at = now()
  where id = new.prestamo_id;
  return new;
end $$;

create trigger trg_pagos_preparar before insert on public.pagos
  for each row execute function public.pagos_preparar();
create trigger trg_pago_actualiza_prestamo after insert on public.pagos
  for each row execute function public.actualizar_saldo_prestamo();

-- el admin de empresa no puede cambiar plan, estado, módulos ni dueño
create or replace function public.empresas_proteger_columnas() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and not public.es_superadmin() then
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
create trigger trg_empresas_proteger before update on public.empresas
  for each row execute function public.empresas_proteger_columnas();

-- 4. Políticas (RLS) -------------------------------------------------------------
-- empresas
create policy empresas_select on public.empresas for select
  using (id = public.mi_empresa() or public.es_superadmin());
create policy empresas_update on public.empresas for update
  using ((id = public.mi_empresa() and public.mi_rol() = 'administrador') or public.es_superadmin());

-- perfiles (las altas se hacen solo desde la función segura del servidor)
create policy perfiles_select on public.perfiles for select
  using (empresa_id = public.mi_empresa());
create policy perfiles_update_admin on public.perfiles for update
  using (empresa_id = public.mi_empresa() and public.mi_rol() = 'administrador')
  with check (empresa_id = public.mi_empresa());
create policy perfiles_delete_admin on public.perfiles for delete
  using (empresa_id = public.mi_empresa() and public.mi_rol() = 'administrador' and id <> auth.uid());

-- superadmins
create policy superadmins_propio on public.superadmins for select using (id = auth.uid());

-- configuracion
create policy configuracion_select on public.configuracion for select
  using (empresa_id = public.mi_empresa());
create policy configuracion_update on public.configuracion for update
  using (empresa_id = public.mi_empresa() and public.mi_rol() = 'administrador');

-- clientes
create policy clientes_select on public.clientes for select
  using (empresa_id = public.mi_empresa()
         and (public.mi_rol() <> 'cobrador' or cobrador_id = auth.uid()));
create policy clientes_insert on public.clientes for insert
  with check (empresa_id = public.mi_empresa()
         and (public.mi_rol() in ('administrador','supervisor')
              or (public.mi_rol() = 'cobrador' and cobrador_id = auth.uid())));
create policy clientes_update on public.clientes for update
  using (empresa_id = public.mi_empresa()
         and (public.mi_rol() in ('administrador','supervisor')
              or (public.mi_rol() = 'cobrador' and cobrador_id = auth.uid())))
  with check (empresa_id = public.mi_empresa()
         and (public.mi_rol() in ('administrador','supervisor') or cobrador_id = auth.uid()));
create policy clientes_delete on public.clientes for delete
  using (empresa_id = public.mi_empresa() and public.mi_rol() = 'administrador');

-- prestamos
create policy prestamos_select on public.prestamos for select
  using (empresa_id = public.mi_empresa()
         and (public.mi_rol() <> 'cobrador'
              or cobrador_id = auth.uid()
              or exists (select 1 from public.clientes c where c.id = cliente_id and c.cobrador_id = auth.uid())));
create policy prestamos_insert on public.prestamos for insert
  with check (empresa_id = public.mi_empresa()
    and exists (select 1 from public.clientes c where c.id = cliente_id and c.empresa_id = public.mi_empresa())
    and (public.mi_rol() in ('administrador','supervisor')
         or (public.mi_rol() = 'cobrador' and public.tiene_acceso_prestamos()
             and exists (select 1 from public.clientes c where c.id = cliente_id and c.cobrador_id = auth.uid()))));
create policy prestamos_update on public.prestamos for update
  using (empresa_id = public.mi_empresa() and public.mi_rol() in ('administrador','supervisor'))
  with check (empresa_id = public.mi_empresa());
create policy prestamos_delete on public.prestamos for delete
  using (empresa_id = public.mi_empresa() and public.mi_rol() = 'administrador');

-- cuotas
create policy cuotas_select on public.cuotas for select
  using (empresa_id = public.mi_empresa()
         and exists (select 1 from public.prestamos p where p.id = prestamo_id));
create policy cuotas_insert on public.cuotas for insert
  with check (empresa_id = public.mi_empresa()
    and exists (select 1 from public.prestamos p where p.id = prestamo_id)
    and (public.mi_rol() in ('administrador','supervisor')
         or (public.mi_rol() = 'cobrador' and public.tiene_acceso_prestamos())));
create policy cuotas_update on public.cuotas for update
  using (empresa_id = public.mi_empresa()
         and exists (select 1 from public.prestamos p where p.id = prestamo_id))
  with check (empresa_id = public.mi_empresa());
create policy cuotas_delete on public.cuotas for delete
  using (empresa_id = public.mi_empresa() and public.mi_rol() = 'administrador');

-- pagos
create policy pagos_select on public.pagos for select
  using (empresa_id = public.mi_empresa()
         and (public.mi_rol() <> 'cobrador' or cobrador_id = auth.uid() or usuario_id = auth.uid()));
create policy pagos_insert on public.pagos for insert
  with check (empresa_id = public.mi_empresa() and usuario_id = auth.uid()
              and exists (select 1 from public.prestamos p where p.id = prestamo_id));
create policy pagos_update_admin on public.pagos for update
  using (empresa_id = public.mi_empresa() and public.mi_rol() = 'administrador');

-- tipos_prestamo
create policy tipos_select on public.tipos_prestamo for select
  using (empresa_id = public.mi_empresa());
create policy tipos_admin_write on public.tipos_prestamo for all
  using (empresa_id = public.mi_empresa() and public.mi_rol() in ('administrador','supervisor'))
  with check (empresa_id = public.mi_empresa() and public.mi_rol() in ('administrador','supervisor'));

-- cierres_caja
create policy cierres_select on public.cierres_caja for select
  using (empresa_id = public.mi_empresa()
         and (public.mi_rol() in ('administrador','supervisor') or cobrador_id = auth.uid()));
create policy cierres_insert on public.cierres_caja for insert
  with check (empresa_id = public.mi_empresa() and cobrador_id = auth.uid());
create policy cierres_update on public.cierres_caja for update
  using (empresa_id = public.mi_empresa() and cobrador_id = auth.uid())
  with check (empresa_id = public.mi_empresa() and cobrador_id = auth.uid());

-- vouchers y notificaciones (módulos futuros: solo administración de la empresa)
create policy vouchers_select on public.vouchers for select
  using (empresa_id = public.mi_empresa() and public.mi_rol() in ('administrador','supervisor'));
create policy vouchers_write on public.vouchers for all
  using (empresa_id = public.mi_empresa() and public.mi_rol() in ('administrador','supervisor'))
  with check (empresa_id = public.mi_empresa());
create policy notificaciones_admin on public.notificaciones for all
  using (empresa_id = public.mi_empresa() and public.mi_rol() in ('administrador','supervisor'))
  with check (empresa_id = public.mi_empresa());

-- 5. RPC para el panel (solo estado de las empresas, nada de su negocio) -----------
create or replace function public.registrar_acceso() returns void
language sql security definer set search_path = public as $$
  update public.perfiles set ultimo_acceso = now() where id = auth.uid()
$$;

create or replace function public.superadmin_resumen_empresas()
returns table (id uuid, nombre_empresa text, email text, telefono text, rnc text,
               nombre_encargado text, plan text, activo boolean, modulos jsonb,
               fecha_vencimiento date, usuarios bigint, ultimo_acceso timestamptz,
               created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_superadmin() then raise exception 'no autorizado'; end if;
  return query
    select e.id, e.nombre_empresa, e.email, e.telefono, e.rnc, e.nombre_encargado,
           e.plan, e.activo, e.modulos, e.fecha_vencimiento,
           (select count(*) from public.perfiles p where p.empresa_id = e.id),
           (select max(p.ultimo_acceso) from public.perfiles p where p.empresa_id = e.id),
           e.created_at
    from public.empresas e order by e.created_at desc;
end $$;

revoke execute on function public.registrar_acceso() from public, anon;
revoke execute on function public.superadmin_resumen_empresas() from public, anon;
revoke execute on function public.actualizar_saldo_prestamo() from public, anon, authenticated;
revoke execute on function public.pagos_preparar() from public, anon, authenticated;

-- 6. Almacenamiento (logos y fotos: cada empresa solo sube a su carpeta) ----------
insert into storage.buckets (id, name, public) values
  ('logos-empresas', 'logos-empresas', true),
  ('fotos-clientes', 'fotos-clientes', true)
on conflict (id) do nothing;

create policy "empresa sube a su carpeta" on storage.objects for insert to authenticated
  with check (bucket_id in ('logos-empresas','fotos-clientes')
              and (storage.foldername(name))[1] = public.mi_empresa()::text);
create policy "empresa cambia su carpeta" on storage.objects for update to authenticated
  using (bucket_id in ('logos-empresas','fotos-clientes')
         and (storage.foldername(name))[1] = public.mi_empresa()::text);
create policy "empresa borra de su carpeta" on storage.objects for delete to authenticated
  using (bucket_id in ('logos-empresas','fotos-clientes')
         and (storage.foldername(name))[1] = public.mi_empresa()::text);
