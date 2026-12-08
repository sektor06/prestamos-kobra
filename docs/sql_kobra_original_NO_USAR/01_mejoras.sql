-- Ejecutar en el SQL Editor de tu proyecto de Supabase (Kobra.app).
-- Agrega los campos de modalidad de pago, mora y días de gracia al préstamo.
-- Es retrocompatible: los préstamos que ya existen quedan con 'diario',
-- domingos incluidos, 0% de mora y 0 días de gracia (el comportamiento
-- que ya tenías, sin cambios).

alter table prestamos
  add column if not exists frecuencia_pago text not null default 'diario',
  add column if not exists incluye_domingos boolean not null default true,
  add column if not exists porcentaje_mora numeric not null default 0,
  add column if not exists dias_gracia integer not null default 0;
