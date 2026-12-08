-- Paso 1: correr esto PRIMERO (crea la columna que usa la política).
alter table perfiles
  add column if not exists acceso_prestamos boolean not null default false;
