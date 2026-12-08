-- Reemplaza 'tu-correo@ejemplo.com' por el correo con el que inicias sesión
-- en Kobra.app normalmente. Esto te marca como super-admin de la plataforma.
update perfiles
set es_super_admin = true
where id = (select id from auth.users where email = 'tu-correo@ejemplo.com');
