-- Correr una sola vez en el SQL Editor de Supabase (proyecto GANANCY).
-- Agrega las columnas que usan las Cloudflare Functions de Mercado Pago Chile
-- (functions/api/mp-*.js) para sincronizar suscripciones recurrentes en `profiles`.

alter table profiles
  add column if not exists mp_preapproval_id text unique,
  add column if not exists mp_status text,
  add column if not exists mp_billing_cycle text,
  add column if not exists mp_next_payment_date timestamptz;

-- Hardening: estas columnas solo debe escribirlas el backend (Cloudflare Functions
-- con SUPABASE_SERVICE_ROLE_KEY). Ningún cliente con anon/authenticated key puede editarlas.
revoke update (
  mp_preapproval_id,
  mp_status,
  mp_billing_cycle,
  mp_next_payment_date
) on profiles from authenticated, anon;

-- Asegura que Realtime esté habilitado en profiles para reflejar activaciones al instante
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table profiles;
  end if;
end $$;
