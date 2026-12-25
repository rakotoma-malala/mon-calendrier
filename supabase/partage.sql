-- Paddock : partage occupé/libre, demandes de rendez-vous, défi pronos et sondages de dates.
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
alter table public.shares add column if not exists duel jsonb; -- défi pronos : [{ id, title, start, pick: [a,b] | null, result: [a,b] | null }]

-- Défi pronos : un prono par personne et par match
create table if not exists public.picks (
  share_id text not null references public.shares(id) on update cascade on delete cascade,
  match_id text not null check (length(match_id) between 1 and 60),
  who text not null,                   -- sha256 du jeton gardé par la personne
  name text not null check (length(name) between 1 and 30),
  a int not null check (a between 0 and 20),
  b int not null check (b between 0 and 20),
  created_at timestamptz not null default now(),
  primary key (share_id, match_id, who)
);
-- Sondage « On se voit quand ? » : son id est le lien secret
create table if not exists public.polls (
  id text primary key check (length(id) >= 16),
  share_id text not null references public.shares(id) on update cascade on delete cascade,
  title text not null check (length(title) between 1 and 60),
  slots jsonb not null check (jsonb_typeof(slots) = 'array' and jsonb_array_length(slots) between 2 and 5),
  chosen int,
  created_at timestamptz not null default now()
);
create table if not exists public.votes (
  poll_id text not null references public.polls(id) on delete cascade,
  who text not null,
  name text not null check (length(name) between 1 and 30),
  slots int[] not null,
  created_at timestamptz not null default now(),
  primary key (poll_id, who)
);
alter table public.picks enable row level security;
alter table public.polls enable row level security;
alter table public.votes enable row level security;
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
create function public.get_share(p_share text) returns table (busy jsonb, pending jsonb, updated_at timestamptz, nickname text, note text, duel boolean)
language sql stable security definer set search_path = public as
$$ select s.busy,
     coalesce((select jsonb_agg(jsonb_build_object('s', r.start_at, 'e', r.end_at, 'k', 'pending') order by r.start_at)
               from requests r where r.share_id = s.id and r.status = 'pending' and r.end_at > now()), '[]'::jsonb),
     s.updated_at, s.nickname, s.note, coalesce(jsonb_array_length(s.duel), 0) > 0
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

-- Téléphone : matchs du défi pronos (avec ses pronos et les résultats) ; [] = défi fermé, les pronos des potes restent
create or replace function public.set_duel(p_share text, p_owner text, p_matches jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not _owner_ok(p_share, p_owner) then raise exception 'non autorisé'; end if;
  if jsonb_typeof(p_matches) <> 'array' or length(p_matches::text) > 30000 then raise exception 'matchs invalides'; end if;
  update shares set duel = p_matches where id = p_share;
end $$;

-- Page du défi : les matchs. Son prono à lui reste caché tant que le match n'a pas commencé, sauf si on a déjà joué
-- (on ne peut alors plus changer). Les pronos des autres ne sortent qu'au coup d'envoi.
create or replace function public.get_duel(p_share text, p_visitor text) returns jsonb
language sql stable security definer set search_path = public as
$$ select jsonb_build_object('nick', s.nickname,
     'matches', coalesce((select jsonb_agg(jsonb_build_object('id', m->>'id', 'title', m->>'title', 'start', m->>'start', 'result', m->'result',
         'ready', jsonb_typeof(m->'pick') = 'array',
         'count', (select count(*) from picks p where p.share_id = s.id and p.match_id = m->>'id'),
         'pick', case when (m->>'start')::timestamptz <= now()
             or exists (select 1 from picks p where p.share_id = s.id and p.match_id = m->>'id' and p.who = _h(p_visitor)) then m->'pick' end)
       order by m->>'start') from jsonb_array_elements(s.duel) m), '[]'::jsonb),
     'picks', coalesce((select jsonb_agg(jsonb_build_object('p', left(_h(p.who), 12), 'n', p.name, 'm', p.match_id, 'a', p.a, 'b', p.b, 'me', p.who = _h(p_visitor)) order by p.created_at)
       from picks p join jsonb_array_elements(s.duel) m on m->>'id' = p.match_id
       where p.share_id = s.id and (p.who = _h(p_visitor) or (m->>'start')::timestamptz <= now())), '[]'::jsonb))
   from shares s where s.id = p_share and coalesce(jsonb_array_length(s.duel), 0) > 0 $$;

-- Page du défi : jouer un match, une seule fois, avant le coup d'envoi
create or replace function public.play_duel(p_share text, p_visitor text, p_name text, p_match text, p_a int, p_b int) returns void
language plpgsql security definer set search_path = public as $$
declare v_start timestamptz;
begin
  if length(coalesce(p_visitor, '')) < 16 then raise exception 'jeton invalide'; end if;
  if length(trim(coalesce(p_name, ''))) not between 1 and 30 then raise exception 'prénom invalide'; end if;
  if p_a not between 0 and 20 or p_b not between 0 and 20 then raise exception 'score invalide'; end if;
  select (m->>'start')::timestamptz into v_start from shares s, jsonb_array_elements(s.duel) m where s.id = p_share and m->>'id' = p_match;
  if v_start is null then raise exception 'match inconnu'; end if;
  if v_start <= now() then raise exception 'trop tard, le match a commencé'; end if;
  if (select count(*) from picks where share_id = p_share and match_id = p_match) >= 100 then raise exception 'trop de monde sur ce match'; end if;
  insert into picks (share_id, match_id, who, name, a, b) values (p_share, p_match, _h(p_visitor), trim(p_name), p_a, p_b) on conflict do nothing;
  if not found then raise exception 'déjà joué'; end if;
  -- Un prénom changé suit partout dans le classement
  update picks set name = trim(p_name) where share_id = p_share and who = _h(p_visitor);
end $$;

-- Téléphone : proposer des dates
create or replace function public.open_poll(p_share text, p_owner text, p_id text, p_title text, p_slots jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not _owner_ok(p_share, p_owner) then raise exception 'non autorisé'; end if;
  delete from polls where share_id = p_share and created_at < now() - interval '120 days';
  if (select count(*) from polls where share_id = p_share) >= 30 then raise exception 'trop de sondages, supprime les anciens'; end if;
  insert into polls (id, share_id, title, slots) values (p_id, p_share, left(trim(p_title), 60), p_slots);
end $$;

-- Téléphone : retenir une date (null = rouvrir le vote)
create or replace function public.close_poll(p_share text, p_owner text, p_id text, p_chosen int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not _owner_ok(p_share, p_owner) then raise exception 'non autorisé'; end if;
  update polls set chosen = p_chosen where id = p_id and share_id = p_share and (p_chosen is null or p_chosen between 0 and jsonb_array_length(slots) - 1);
  if not found then raise exception 'sondage inconnu'; end if;
end $$;

create or replace function public.drop_poll(p_share text, p_owner text, p_id text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not _owner_ok(p_share, p_owner) then raise exception 'non autorisé'; end if;
  delete from polls where id = p_id and share_id = p_share;
end $$;

-- Page du sondage (et téléphone) : les dates et qui peut quand
create or replace function public.get_poll(p_id text, p_visitor text) returns jsonb
language sql stable security definer set search_path = public as
$$ select jsonb_build_object('nick', s.nickname, 'title', p.title, 'slots', p.slots, 'chosen', p.chosen,
     'votes', coalesce((select jsonb_agg(jsonb_build_object('n', v.name, 's', v.slots, 'me', v.who = _h(p_visitor)) order by v.created_at) from votes v where v.poll_id = p.id), '[]'::jsonb))
   from polls p join shares s on s.id = p.share_id where p.id = p_id $$;

-- Page du sondage : voter ou changer son vote, tant que la date n'est pas retenue ({} = aucune ne me va)
create or replace function public.vote_poll(p_id text, p_visitor text, p_name text, p_slots int[]) returns void
language plpgsql security definer set search_path = public as $$
declare v polls;
begin
  if length(coalesce(p_visitor, '')) < 16 then raise exception 'jeton invalide'; end if;
  if length(trim(coalesce(p_name, ''))) not between 1 and 30 then raise exception 'prénom invalide'; end if;
  select * into v from polls where id = p_id;
  if v.id is null then raise exception 'sondage inconnu'; end if;
  if v.chosen is not null then raise exception 'la date est déjà choisie'; end if;
  if exists (select 1 from unnest(p_slots) x where x is null or x < 0 or x >= jsonb_array_length(v.slots)) then raise exception 'date inconnue'; end if;
  if (select count(*) from votes where poll_id = p_id and who <> _h(p_visitor)) >= 50 then raise exception 'trop de votes'; end if;
  insert into votes (poll_id, who, name, slots) values (p_id, _h(p_visitor), trim(p_name), array(select distinct x from unnest(p_slots) x order by x))
    on conflict (poll_id, who) do update set name = excluded.name, slots = excluded.slots;
end $$;

-- Signal quotidien pour que le projet gratuit ne soit pas mis en pause
create or replace function public.ping() returns int language sql stable as $$ select 1 $$;

revoke all on function public._h(text), public._owner_ok(text, text) from public, anon, authenticated;
grant execute on function public.publish_busy(text, text, jsonb), public.rotate_share(text, text, text),
  public.owner_requests(text, text), public.set_request_status(text, text, uuid, text), public.get_share(text),
  public.request_slot(text, text, text, text, timestamptz, timestamptz, text), public.visitor_requests(text, text),
  public.withdraw_request(text, uuid, text), public.edit_request(text, uuid, text, text, text, timestamptz, timestamptz), public.move_request(text, text, uuid, timestamptz, timestamptz), public.set_nickname(text, text, text), public.set_note(text, text, text),
  public.set_duel(text, text, jsonb), public.get_duel(text, text), public.play_duel(text, text, text, text, int, int),
  public.open_poll(text, text, text, text, jsonb), public.close_poll(text, text, text, int), public.drop_poll(text, text, text),
  public.get_poll(text, text), public.vote_poll(text, text, text, int[]), public.ping() to anon;
-- L'API relit tout de suite la liste des fonctions
notify pgrst, 'reload schema';
