-- Equipo y permisos por tipo de usuario (aplicado en COBRIKA)
-- Tipos: administrador | supervisor (solo mira) | prestamista (clientes y préstamos) | cobrador (cobra)

-- 1) Nuevo tipo de usuario
alter table perfiles drop constraint if exists perfiles_rol_check;
alter table perfiles add constraint perfiles_rol_check
  check (rol in ('administrador','supervisor','prestamista','cobrador'));

-- 2) Quién creó cada préstamo
alter table prestamos add column if not exists creado_por uuid default auth.uid();
create or replace function prestamos_fijar_creado_por() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null then new.creado_por := auth.uid(); end if;
  return new;
end $$;
drop trigger if exists trg_prestamos_creado_por on prestamos;
create trigger trg_prestamos_creado_por before insert on prestamos
  for each row execute function prestamos_fijar_creado_por();

-- 3) Usuarios y empresas desactivados quedan sin acceso a datos al instante
create or replace function mi_empresa() returns uuid
language sql stable security definer set search_path = public as $$
  select p.empresa_id from perfiles p join empresas e on e.id = p.empresa_id
  where p.id = auth.uid() and p.activo is not false and e.activo is not false
$$;
create or replace function mi_rol() returns text
language sql stable security definer set search_path = public as $$
  select p.rol from perfiles p join empresas e on e.id = p.empresa_id
  where p.id = auth.uid() and p.activo is not false and e.activo is not false
$$;
create or replace function tiene_acceso_prestamos() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select p.acceso_prestamos from perfiles p join empresas e on e.id = p.empresa_id
    where p.id = auth.uid() and p.activo is not false and e.activo is not false), false)
$$;

-- 4) Reglas por tipo
drop policy if exists clientes_insert on clientes;
create policy clientes_insert on clientes for insert with check (
  empresa_id = mi_empresa() and (
    mi_rol() in ('administrador','prestamista')
    or (mi_rol() = 'cobrador' and cobrador_id = auth.uid())));

drop policy if exists clientes_update on clientes;
create policy clientes_update on clientes for update
  using (empresa_id = mi_empresa() and (
    mi_rol() in ('administrador','prestamista')
    or (mi_rol() = 'cobrador' and cobrador_id = auth.uid())))
  with check (empresa_id = mi_empresa() and (
    mi_rol() in ('administrador','prestamista') or cobrador_id = auth.uid()));

drop policy if exists prestamos_insert on prestamos;
create policy prestamos_insert on prestamos for insert with check (
  empresa_id = mi_empresa()
  and exists (select 1 from clientes c where c.id = prestamos.cliente_id and c.empresa_id = mi_empresa())
  and (mi_rol() in ('administrador','prestamista')
    or (mi_rol() = 'cobrador' and tiene_acceso_prestamos()
        and exists (select 1 from clientes c where c.id = prestamos.cliente_id and c.cobrador_id = auth.uid()))));

drop policy if exists prestamos_update on prestamos;
create policy prestamos_update on prestamos for update
  using (empresa_id = mi_empresa() and mi_rol() = 'administrador')
  with check (empresa_id = mi_empresa());

drop policy if exists cuotas_insert on cuotas;
create policy cuotas_insert on cuotas for insert with check (
  empresa_id = mi_empresa()
  and exists (select 1 from prestamos p where p.id = cuotas.prestamo_id)
  and (mi_rol() in ('administrador','prestamista')
    or (mi_rol() = 'cobrador' and tiene_acceso_prestamos())));

drop policy if exists cuotas_update on cuotas;
create policy cuotas_update on cuotas for update
  using (empresa_id = mi_empresa() and mi_rol() in ('administrador','cobrador')
    and exists (select 1 from prestamos p where p.id = cuotas.prestamo_id))
  with check (empresa_id = mi_empresa());

drop policy if exists pagos_insert on pagos;
create policy pagos_insert on pagos for insert with check (
  empresa_id = mi_empresa() and usuario_id = auth.uid()
  and mi_rol() in ('administrador','cobrador')
  and exists (select 1 from prestamos p where p.id = pagos.prestamo_id));

drop policy if exists tipos_admin_write on tipos_prestamo;
create policy tipos_admin_write on tipos_prestamo for all
  using (empresa_id = mi_empresa() and mi_rol() = 'administrador')
  with check (empresa_id = mi_empresa() and mi_rol() = 'administrador');

-- Cada persona siempre puede leer su propio perfil (para mostrar "cuenta desactivada")
drop policy if exists perfiles_select on perfiles;
create policy perfiles_select on perfiles for select
  using (empresa_id = mi_empresa() or id = auth.uid());

-- 5) El administrador no puede dejarse sin acceso ni tocar al otro administrador
create or replace function perfiles_proteger() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or es_superadmin() then return new; end if;  -- función del servidor / super-admin
  if new.id <> old.id or new.empresa_id is distinct from old.empresa_id or new.email is distinct from old.email then
    raise exception 'Ese dato no se puede cambiar';
  end if;
  if new.rol is distinct from old.rol and (old.rol = 'administrador' or new.rol = 'administrador') then
    raise exception 'El rol de administrador no se puede cambiar desde aquí';
  end if;
  if old.id = auth.uid() and (new.rol is distinct from old.rol or new.activo is distinct from old.activo) then
    raise exception 'No puedes cambiar tu propio rol ni desactivarte';
  end if;
  if new.rol <> 'cobrador' then new.acceso_prestamos := false; end if;
  return new;
end $$;
drop trigger if exists trg_perfiles_proteger on perfiles;
create trigger trg_perfiles_proteger before update on perfiles
  for each row execute function perfiles_proteger();
revoke execute on function perfiles_proteger() from public, anon, authenticated;
revoke execute on function prestamos_fijar_creado_por() from public, anon, authenticated;
