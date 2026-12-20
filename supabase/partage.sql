-- Paddock : partage occupé/libre et demandes de rendez-vous.
-- À coller une fois dans Supabase → SQL Editor → Run. Peut être relancé sans risque.
-- Aucun accès direct aux tables : tout passe par les fonctions ci-dessous.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.shares (
  id text primary key,                 -- identifiant du lien secret
  owner_hash text not null,            -- sha256 de la clé gardée sur le téléphone
  busy jsonb not null default '[]',    -- [{ "s": iso, "e": iso, "k": "busy" | "maybe" }]
  updated_at timestamptz not null default now()
);

create table if not exists public.requests (
  id uuid primary key default gen_random_uuid(),
  share_id text not null references public.shares(id) on update cascade on delete cascade,
  name text not null check (length(name) between 1 and 60),
  motif text not null default '' check (length(motif) <= 80),
  message text not null default '' check (length(message) <= 500),
  start_at timestamptz not null,
  end_at timestamptz not null check (end_at > start_at),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'refused', 'cancelled', 'withdrawn')),
  visitor_hash text not null,          -- sha256 du jeton gardé par la personne (pour retirer sa demande)
  created_at timestamptz not null default now()
);

alter table public.shares enable row level security;
alter table public.requests enable row level security;
alter table public.shares add column if not exists nickname text;
alter table public.shares add column if not exists note text; -- petit mot de Mololo en haut de la page -- surnom affiché sur la page (seul texte publié)
alter table public.requests add column if not exists moved boolean not null default false; -- horaire changé après acceptation
alter table public.requests add column if not exists edited boolean not null default false; -- modifiée par la personne (à revoir)
-- Pas de policy : anon ne lit ni n'écrit les tables directement.

create or replace function public._h(t text) returns text language sql immutable as
$$ select encode(extensions.digest(t, 'sha256'), 'hex') $$;

create or replace function public._owner_ok(p_share text, p_owner text) returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from shares where id = p_share and owner_hash = _h(p_owner)) $$;

-- Téléphone : publier ses créneaux occupés (crée le partage la première fois)
create or replace function public.publish_busy(p_share text, p_owner text, p_busy jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if length(p_share) < 16 or length(p_owner) < 16 then raise exception 'identifiants trop courts'; end if;
  if exists (select 1 from shares where id = p_share) then
    if not _owner_ok(p_share, p_owner) then raise exception 'non autorisé'; end if;
    update shares set busy = p_busy, updated_at = now() where id = p_share;
  else
    insert into shares (id, owner_hash, busy) values (p_share, _h(p_owner), p_busy);
  end if;
end $$;

-- Téléphone : surnom affiché sur la page partagée
create or replace function public.set_nickname(p_share text, p_owner text, p_nick text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not _owner_ok(p_share, p_owner) then raise exception 'non autorisé'; end if;
  update shares set nickname = nullif(left(trim(p_nick), 30), '') where id = p_share;
end $$;

-- Téléphone : petit mot en haut de la page partagée
create or replace function public.set_note(p_share text, p_owner text, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not _owner_ok(p_share, p_owner) then raise exception 'non autorisé'; end if;
  update shares set note = nullif(left(trim(p_note), 100), '') where id = p_share;
end $$;

-- Téléphone : changer de lien (l'ancien ne marche plus, les demandes suivent)
create or replace function public.rotate_share(p_share text, p_owner text, p_new text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not _owner_ok(p_share, p_owner) or length(p_new) < 16 then raise exception 'non autorisé'; end if;
  update shares set id = p_new where id = p_share;
end $$;

-- Téléphone : demandes reçues
drop function if exists public.owner_requests(text, text);
create function public.owner_requests(p_share text, p_owner text)
returns table (id uuid, name text, motif text, message text, start_at timestamptz, end_at timestamptz, status text, created_at timestamptz, edited boolean)
language plpgsql security definer set search_path = public as $$
begin
  if not _owner_ok(p_share, p_owner) then raise exception 'non autorisé'; end if;
  return query select r.id, r.name, r.motif, r.message, r.start_at, r.end_at, r.status, r.created_at, r.edited
    from requests r where r.share_id = p_share and r.end_at > now() - interval '60 days' order by r.start_at;
end $$;

-- Téléphone : accepter / refuser / annuler
create or replace function public.set_request_status(p_share text, p_owner text, p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not _owner_ok(p_share, p_owner) then raise exception 'non autorisé'; end if;
  if p_status not in ('accepted', 'refused', 'cancelled') then raise exception 'statut invalide'; end if;
  update requests set status = p_status where id = p_id and share_id = p_share;
end $$;

-- Page partagée : créneaux occupés + créneaux déjà demandés (sans nom ni motif)
drop function if exists public.get_share(text);
create function public.get_share(p_share text) returns table (busy jsonb, pending jsonb, updated_at timestamptz, nickname text, note text)
language sql stable security definer set search_path = public as
$$ select s.busy,
     coalesce((select jsonb_agg(jsonb_build_object('s', r.start_at, 'e', r.end_at, 'k', 'pending') order by r.start_at)
               from requests r where r.share_id = s.id and r.status = 'pending' and r.end_at > now()), '[]'::jsonb),
     s.updated_at, s.nickname, s.note
   from shares s where s.id = p_share $$;

-- Page partagée : demander un créneau (renvoie l'id de la demande)
create or replace function public.request_slot(p_share text, p_name text, p_motif text, p_message text,
  p_start timestamptz, p_end timestamptz, p_visitor text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not exists (select 1 from shares where id = p_share) then raise exception 'lien inconnu'; end if;
  if length(coalesce(p_visitor, '')) < 16 then raise exception 'jeton invalide'; end if;
  if p_start < now() - interval '1 hour' or p_start > now() + interval '29 days' then raise exception 'hors des 4 prochaines semaines'; end if;
  if p_end <= p_start or p_end > p_start + interval '24 hours' then raise exception 'horaires invalides'; end if;
  if (select count(*) from requests where share_id = p_share and status = 'pending') >= 10
    or (select count(*) from requests where share_id = p_share and status = 'pending' and lower(trim(name)) = lower(trim(p_name))) >= 3
  then raise exception 'trop de demandes en attente'; end if;
  insert into requests (share_id, name, motif, message, start_at, end_at, visitor_hash)
    values (p_share, trim(p_name), coalesce(trim(p_motif), ''), coalesce(trim(p_message), ''), p_start, p_end, _h(p_visitor))
    returning id into v_id;
  return v_id;
end $$;

-- Propriétaire : RDV accepté déplacé dans Paddock → nouvel horaire visible par la personne
create or replace function public.move_request(p_share text, p_owner text, p_id uuid, p_start timestamptz, p_end timestamptz) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not _owner_ok(p_share, p_owner) then raise exception 'non autorisé'; end if;
  if p_end <= p_start then raise exception 'horaires invalides'; end if;
  update requests set start_at = p_start, end_at = p_end, moved = true
   where id = p_id and share_id = p_share and status = 'accepted';
end $$;

-- Page partagée : état de ses propres demandes
drop function if exists public.visitor_requests(text, text);
create function public.visitor_requests(p_share text, p_visitor text)
returns table (id uuid, name text, motif text, message text, start_at timestamptz, end_at timestamptz, status text, moved boolean)
language sql stable security definer set search_path = public as
$$ select r.id, r.name, r.motif, r.message, r.start_at, r.end_at, r.status, r.moved from requests r
   where r.share_id = p_share and r.visitor_hash = _h(p_visitor) and r.end_at > now() - interval '7 days' order by r.start_at $$;

-- Page partagée : retirer sa demande tant qu'elle est en attente
create or replace function public.withdraw_request(p_share text, p_id uuid, p_visitor text) returns void
language sql security definer set search_path = public as
$$ update requests set status = 'withdrawn' where id = p_id and share_id = p_share and visitor_hash = _h(p_visitor) and status = 'pending' $$;

-- Page partagée : modifier sa demande (jour, heures, motif, mot). En attente : mise à jour ;
-- acceptée : repasse en attente (Mololo doit la réaccepter). Refusée, annulée, retirée : non modifiable.
create or replace function public.edit_request(p_share text, p_id uuid, p_visitor text, p_motif text, p_message text,
  p_start timestamptz, p_end timestamptz) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_start < now() - interval '1 hour' or p_start > now() + interval '29 days' then raise exception 'hors des 4 prochaines semaines'; end if;
  if p_end <= p_start or p_end > p_start + interval '24 hours' then raise exception 'horaires invalides'; end if;
  update requests set motif = coalesce(trim(p_motif), ''), message = coalesce(trim(p_message), ''), start_at = p_start, end_at = p_end,
    status = 'pending', edited = true, moved = false
   where id = p_id and share_id = p_share and visitor_hash = _h(p_visitor) and status in ('pending', 'accepted');
  if not found then raise exception 'demande non modifiable'; end if;
end $$;

-- Signal quotidien pour que le projet gratuit ne soit pas mis en pause
create or replace function public.ping() returns int language sql stable as $$ select 1 $$;

revoke all on function public._h(text), public._owner_ok(text, text) from public, anon, authenticated;
grant execute on function public.publish_busy(text, text, jsonb), public.rotate_share(text, text, text),
  public.owner_requests(text, text), public.set_request_status(text, text, uuid, text), public.get_share(text),
  public.request_slot(text, text, text, text, timestamptz, timestamptz, text), public.visitor_requests(text, text),
  public.withdraw_request(text, uuid, text), public.edit_request(text, uuid, text, text, text, timestamptz, timestamptz), public.move_request(text, text, uuid, timestamptz, timestamptz), public.set_nickname(text, text, text), public.set_note(text, text, text), public.ping() to anon;
