-- Ejecutar en el SQL Editor de tu proyecto de Supabase (Kobra.app).

-- De la ronda 1: modalidad de pago, mora, días de gracia en préstamos.
-- Seguro repetir aunque ya lo hayas corrido antes (usa "if not exists").
alter table prestamos
  add column if not exists frecuencia_pago text not null default 'diario',
  add column if not exists incluye_domingos boolean not null default true,
  add column if not exists porcentaje_mora numeric not null default 0,
  add column if not exists dias_gracia integer not null default 0;

-- De la ronda 3: permiso granular para que un cobrador pueda crear préstamos.
-- Por defecto queda en false (cobrador "básico" = solo cobra) — tú decides,
-- por cobrador, a quién se lo activas desde la pantalla de Cobradores.
alter table perfiles
  add column if not exists acceso_prestamos boolean not null default false;
