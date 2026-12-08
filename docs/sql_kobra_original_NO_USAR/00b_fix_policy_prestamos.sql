-- Reemplaza la política de INSERT en "prestamos" para que, además de
-- administrador/supervisor, también deje pasar a un cobrador que tenga
-- acceso_prestamos = true. Mantiene intacto el chequeo de empresa_id.

alter policy "admin y supervisor crean prestamos"
on "public"."prestamos"
to public
with check (
  (empresa_id = mi_empresa())
  and (
    (mi_rol() = ANY (ARRAY['administrador'::rol_usuario, 'supervisor'::rol_usuario]))
    or (
      (mi_rol() = 'cobrador'::rol_usuario)
      and exists (
        select 1 from perfiles
        where perfiles.id = auth.uid()
          and perfiles.acceso_prestamos = true
      )
    )
  )
);
