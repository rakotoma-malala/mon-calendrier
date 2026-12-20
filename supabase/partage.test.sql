-- Tests des règles du partage, sur un Postgres vierge qui imite Supabase (rôle anon, schéma extensions).
-- Lancés par scripts/test-sql.sh ; toute erreur fait échouer le déploiement.
\set ON_ERROR_STOP 1
create schema if not exists extensions;
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
grant usage on schema public to anon;
-- Supabase donne par défaut tous les droits sur les tables à anon : on fait pareil pour vérifier que RLS ferme bien
alter default privileges in schema public grant all on tables to anon;
\i supabase/partage.sql
\i supabase/partage.sql
grant all on all tables in schema public to anon;
set role anon;

create or replace function pg_temp.doit_echouer(q text, attendu text) returns void language plpgsql as $$
begin
  execute q;
  raise exception 'AURAIT DÛ ÉCHOUER : %', q;
exception when others then
  if sqlerrm like 'AURAIT DÛ%' or sqlerrm not like '%' || attendu || '%' then raise; end if;
end $$;

select public.publish_busy('lien-aaaaaaaaaaaaaaaa', 'cle-bbbbbbbbbbbbbbbbbb', '[{"s":"2030-01-01T08:00:00Z","e":"2030-01-01T17:00:00Z","k":"busy"}]');
select pg_temp.doit_echouer($q$ select public.publish_busy('lien-aaaaaaaaaaaaaaaa', 'intrus-zzzzzzzzzzzzzz', '[]') $q$, 'non autorisé');
select pg_temp.doit_echouer($q$ select public.owner_requests('lien-aaaaaaaaaaaaaaaa', 'intrus-zzzzzzzzzzzzzz') $q$, 'non autorisé');
-- Tables fermées par RLS même avec les droits par défaut de Supabase : rien de lisible, rien d'écrivable
do $$ begin
  if (select count(*) from public.shares) > 0 then raise exception 'RLS : la table shares est lisible par anon'; end if;
end $$;
select pg_temp.doit_echouer($q$ insert into public.shares (id, owner_hash) values ('pirate-xxxxxxxxxxxxxx', 'x') $q$, 'row-level security');
update public.shares set busy = '[]'; -- sans effet attendu (vérifié plus bas)
delete from public.shares;
select pg_temp.doit_echouer($q$ select public._h('x') $q$, 'permission denied');
select pg_temp.doit_echouer($q$ select public.request_slot('lien-aaaaaaaaaaaaaaaa','Sam','','', now()+interval '40 days', now()+interval '40 days 1 hour','v-1111111111111111') $q$, '4 prochaines');

select public.request_slot('lien-aaaaaaaaaaaaaaaa', 'Sam', 'café', '', now() + interval '2 days', now() + interval '2 days 1 hour', 'v-1111111111111111');
select public.request_slot('lien-aaaaaaaaaaaaaaaa', 'sam', '2', '', now() + interval '3 days', now() + interval '3 days 1 hour', 'v-1111111111111111');
select public.request_slot('lien-aaaaaaaaaaaaaaaa', 'SAM ', '3', '', now() + interval '4 days', now() + interval '4 days 1 hour', 'v-1111111111111111');
select pg_temp.doit_echouer($q$ select public.request_slot('lien-aaaaaaaaaaaaaaaa','Sam','4','', now()+interval '5 days', now()+interval '5 days 1 hour','v-1111111111111111') $q$, 'trop de demandes');

do $$ begin
  if (select count(*) from public.requests) > 0 then raise exception 'RLS : la table requests est lisible par anon'; end if;
end $$;
do $$ declare p jsonb; begin
  if (select jsonb_array_length(busy) from public.get_share('lien-aaaaaaaaaaaaaaaa')) <> 1 then raise exception 'anon a pu modifier ou supprimer des créneaux'; end if;
  select pending into p from public.get_share('lien-aaaaaaaaaaaaaaaa');
  if jsonb_array_length(p) <> 3 then raise exception 'get_share : 3 créneaux demandés attendus, % reçus', jsonb_array_length(p); end if;
  if p::text ~* 'sam|café' then raise exception 'get_share laisse passer du texte : %', p; end if;
  if (select count(*) from public.visitor_requests('lien-aaaaaaaaaaaaaaaa', 'autre-2222222222222222')) <> 0 then raise exception 'un visiteur voit les demandes d''un autre'; end if;
end $$;

select public.withdraw_request('lien-aaaaaaaaaaaaaaaa', (select id from public.visitor_requests('lien-aaaaaaaaaaaaaaaa','v-1111111111111111') where motif = '3'), 'autre-2222222222222222');
do $$ begin
  if (select status from public.visitor_requests('lien-aaaaaaaaaaaaaaaa','v-1111111111111111') where motif = '3') <> 'pending' then raise exception 'un autre visiteur a pu retirer la demande'; end if;
end $$;
select public.set_request_status('lien-aaaaaaaaaaaaaaaa', 'cle-bbbbbbbbbbbbbbbbbb', (select id from public.visitor_requests('lien-aaaaaaaaaaaaaaaa','v-1111111111111111') where motif = 'café'), 'accepted');
do $$ begin
  begin
    perform public.move_request('lien-aaaaaaaaaaaaaaaa', 'mauvaise-cle-xxxxxxxxxx', (select id from public.visitor_requests('lien-aaaaaaaaaaaaaaaa','v-1111111111111111') where motif = 'café'), now() + interval '3 days', now() + interval '3 days 1 hour');
    raise exception 'déplacé sans la clé';
  exception when others then if sqlerrm <> 'non autorisé' then raise; end if;
  end;
  perform public.move_request('lien-aaaaaaaaaaaaaaaa', 'cle-bbbbbbbbbbbbbbbbbb', (select id from public.visitor_requests('lien-aaaaaaaaaaaaaaaa','v-1111111111111111') where motif = 'café'), now() + interval '3 days', now() + interval '3 days 1 hour');
  if not (select moved from public.visitor_requests('lien-aaaaaaaaaaaaaaaa','v-1111111111111111') where motif = 'café') then raise exception 'déplacement invisible pour la personne'; end if;
  if (select count(*) from public.visitor_requests('lien-aaaaaaaaaaaaaaaa','v-1111111111111111') where moved) <> 1 then raise exception 'une demande non acceptée a été déplacée'; end if;
end $$;
-- Modifier sa demande : seulement la sienne ; acceptée → repasse en attente, marquée modifiée
select pg_temp.doit_echouer($q$select public.edit_request('lien-aaaaaaaaaaaaaaaa', (select id from public.visitor_requests('lien-aaaaaaaaaaaaaaaa','v-1111111111111111') where motif = 'café'), 'autre-2222222222222222', 'pirate', '', now() + interval '4 days', now() + interval '4 days 1 hour')$q$, 'non modifiable');
select public.edit_request('lien-aaaaaaaaaaaaaaaa', (select id from public.visitor_requests('lien-aaaaaaaaaaaaaaaa','v-1111111111111111') where motif = 'café'), 'v-1111111111111111', 'café', 'plutôt jeudi', now() + interval '5 days', now() + interval '5 days 1 hour');
do $$ begin
  if (select status from public.visitor_requests('lien-aaaaaaaaaaaaaaaa','v-1111111111111111') where motif = 'café') <> 'pending' then raise exception 'demande acceptée modifiée sans repasser en attente'; end if;
  if (select message from public.visitor_requests('lien-aaaaaaaaaaaaaaaa','v-1111111111111111') where motif = 'café') <> 'plutôt jeudi' then raise exception 'modification non enregistrée'; end if;
  if not (select edited from public.owner_requests('lien-aaaaaaaaaaaaaaaa', 'cle-bbbbbbbbbbbbbbbbbb') where motif = 'café') then raise exception 'modification invisible pour Mololo'; end if;
end $$;
select pg_temp.doit_echouer($q$select public.edit_request('lien-aaaaaaaaaaaaaaaa', (select id from public.visitor_requests('lien-aaaaaaaaaaaaaaaa','v-1111111111111111') where motif = 'café'), 'v-1111111111111111', 'café', '', now() + interval '40 days', now() + interval '40 days 1 hour')$q$, '4 prochaines');
select public.set_request_status('lien-aaaaaaaaaaaaaaaa', 'cle-bbbbbbbbbbbbbbbbbb', (select id from public.visitor_requests('lien-aaaaaaaaaaaaaaaa','v-1111111111111111') where motif = 'café'), 'accepted');
select public.set_nickname('lien-aaaaaaaaaaaaaaaa', 'cle-bbbbbbbbbbbbbbbbbb', '  Mololo  ');
do $$ begin
  if (select nickname from public.get_share('lien-aaaaaaaaaaaaaaaa')) <> 'Mololo' then raise exception 'surnom non publié'; end if;
  perform public.set_note('lien-aaaaaaaaaaaaaaaa', 'cle-bbbbbbbbbbbbbbbbbb', 'Dispo pour un verre');
  if (select note from public.get_share('lien-aaaaaaaaaaaaaaaa')) <> 'Dispo pour un verre' then raise exception 'petit mot non publié'; end if;
  begin
    perform public.set_nickname('lien-aaaaaaaaaaaaaaaa', 'mauvaise-cle-xxxxxxxxxx', 'Pirate');
    raise exception 'surnom changé sans la clé';
  exception when others then if sqlerrm <> 'non autorisé' then raise; end if;
  end;
end $$;
select public.rotate_share('lien-aaaaaaaaaaaaaaaa', 'cle-bbbbbbbbbbbbbbbbbb', 'nouveau-cccccccccccccccc');
do $$ begin
  if exists (select 1 from public.get_share('lien-aaaaaaaaaaaaaaaa')) then raise exception 'l''ancien lien marche encore'; end if;
  if (select status from public.owner_requests('nouveau-cccccccccccccccc','cle-bbbbbbbbbbbbbbbbbb') where motif = 'café') <> 'accepted' then raise exception 'demandes perdues au changement de lien'; end if;
end $$;
\echo 'partage.sql : toutes les règles OK'
