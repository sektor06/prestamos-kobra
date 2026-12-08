-- Ejecutar en el SQL Editor de Supabase.

alter table empresas
  add column if not exists rnc text,
  add column if not exists nombre_encargado text;

-- Nota sobre el error que te dio ("codigo_invitacion viola not-null"):
-- no hizo falta tocar esa columna — el código ahora siempre genera un
-- código para ella al crear la empresa (ya no se usa para nada más, es un
-- campo heredado del registro libre original que la tabla sigue exigiendo).
