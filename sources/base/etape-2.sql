-- EXÉCUTÉ le 1er janvier 2027.
-- Étape 2 de la V2 : sauvegarde, réglages de /admin, brouillon et numéro de version.
-- N'ajoute que des colonnes : la borne en ligne continue de fonctionner. Relancer le script est sans risque.
-- Ensuite : sources/cartes/colonnes-traductions.sql remplit les traductions et les coordonnées.
-- Les tables partagées avec Personal Shopper (products, guides_experts, inspirations) ne sont pas touchées.

-- 1. Sauvegarde, dans un schéma que l'API publique n'expose pas
create schema if not exists sauvegarde;
revoke all on schema sauvegarde from public, anon, authenticated;
create table if not exists sauvegarde.cartes_jeux_avant_v2 as table public.cartes_jeux;
create table if not exists sauvegarde.config_djinn_avant_v2 as table public.config_djinn;
revoke all on all tables in schema sauvegarde from public, anon, authenticated;
alter table sauvegarde.cartes_jeux_avant_v2 enable row level security;
alter table sauvegarde.config_djinn_avant_v2 enable row level security;

-- 2. Réglages
alter table public.cartes_jeux
  add column if not exists texte_en text,
  add column if not exists texte_es text,
  add column if not exists suggestion_en text,
  add column if not exists suggestion_es text;

alter table public.config_djinn
  add column if not exists adresse text,
  add column if not exists horaires text,
  add column if not exists horaires_en text,
  add column if not exists horaires_es text,
  add column if not exists accueils jsonb not null default '{}'::jsonb,
  add column if not exists coffret_anime boolean not null default true,
  add column if not exists inactivite_s integer not null default 210 check (inactivite_s between 90 and 900),
  add column if not exists inactivite_payee_s integer not null default 450 check (inactivite_payee_s between 180 and 1800),
  add column if not exists dictees_par_heure integer not null default 60 check (dictees_par_heure between 5 and 600),
  add column if not exists questions_par_heure integer not null default 120 check (questions_par_heure between 10 and 1000),
  add column if not exists voix_par_heure integer not null default 60 check (voix_par_heure between 5 and 600),
  add column if not exists brouillon jsonb,
  add column if not exists version bigint not null default 1,
  add column if not exists modifie_le timestamptz not null default now();

-- 3. Numéro de version : augmente à chaque modification, même faite directement dans Supabase
create or replace function public.djinn_nouvelle_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.version := old.version + 1;
  new.modifie_le := now();
  return new;
end $$;

create or replace function public.djinn_cartes_modifiees() returns trigger
language plpgsql set search_path = '' as $$
begin
  update public.config_djinn set modifie_le = now() where id = 1;
  return null;
end $$;

revoke all on function public.djinn_nouvelle_version(), public.djinn_cartes_modifiees() from public, anon, authenticated;

create or replace trigger djinn_nouvelle_version before update on public.config_djinn
  for each row execute function public.djinn_nouvelle_version();
create or replace trigger djinn_cartes_modifiees after insert or update or delete on public.cartes_jeux
  for each statement execute function public.djinn_cartes_modifiees();

-- 4. Droits inutiles des rôles publics (dont celui de vider une table)
revoke all on public.cartes_jeux, public.config_djinn from anon, authenticated;

notify pgrst, 'reload schema';

-- Retour arrière des textes et réglages d'origine, si besoin :
--   update public.cartes_jeux c set texte = s.texte, duree_sec = s.duree_sec, suggestion_boutique = s.suggestion_boutique
--     from sauvegarde.cartes_jeux_avant_v2 s where s.id = c.id;
