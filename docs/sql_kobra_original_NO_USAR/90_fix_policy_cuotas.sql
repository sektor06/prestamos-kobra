-- Ajusta la política de INSERT en "cuotas" para que exija el mismo nivel
-- de permiso que ya tiene "prestamos" (admin/supervisor, o cobrador con
-- acceso_prestamos = true) en vez de solo revisar la empresa.
--
-- Tu política actual (la que me pasaste) es:
--   with check ( (empresa_id = mi_empresa()) );
--
-- La reemplazo por esto:

alter policy "personal crea cuotas en su empresa"
on "public"."cuotas"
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
