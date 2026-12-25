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

-- Défi pronos : le prono de Mololo reste caché avant le coup d'envoi, on joue une fois, jamais en retard
create or replace function pg_temp.duel(v text) returns jsonb language sql as $$ select public.get_duel('nouveau-cccccccccccccccc', v) $$;
do $$ begin
  if pg_temp.duel('v-1111111111111111') is not null then raise exception 'défi visible sans avoir été ouvert'; end if;
  if (select duel from public.get_share('nouveau-cccccccccccccccc')) then raise exception 'défi annoncé alors qu''il est fermé'; end if;
end $$;
select pg_temp.doit_echouer($q$ select public.set_duel('nouveau-cccccccccccccccc', 'intrus-zzzzzzzzzzzzzz', '[]') $q$, 'non autorisé');
select pg_temp.doit_echouer($q$ select public.set_duel('nouveau-cccccccccccccccc', 'cle-bbbbbbbbbbbbbbbbbb', '{"a":1}') $q$, 'invalides');
select public.set_duel('nouveau-cccccccccccccccc', 'cle-bbbbbbbbbbbbbbbbbb', jsonb_build_array(
  jsonb_build_object('id', 'futur', 'title', 'PSG – OM', 'start', now() + interval '2 days', 'pick', '[3, 1]'::jsonb, 'result', null),
  jsonb_build_object('id', 'vide', 'title', 'Lens – PSG', 'start', now() + interval '9 days', 'pick', null, 'result', null),
  jsonb_build_object('id', 'passe', 'title', 'PSG – Lyon', 'start', now() - interval '3 hours', 'pick', '[2, 0]'::jsonb, 'result', '[2, 1]'::jsonb)));
do $$ declare j jsonb; begin
  j := pg_temp.duel('v-1111111111111111');
  if j->>'nick' <> 'Mololo' or jsonb_array_length(j->'matches') <> 3 then raise exception 'défi incomplet : %', j; end if;
  if jsonb_path_query_first(j, '$.matches[*] ? (@.id == "futur").pick') <> 'null' then raise exception 'prono visible avant de jouer'; end if;
  if jsonb_path_query_first(j, '$.matches[*] ? (@.id == "futur").ready') <> 'true' or jsonb_path_query_first(j, '$.matches[*] ? (@.id == "vide").ready') <> 'false' then raise exception 'ready faux'; end if;
  if jsonb_path_query_first(j, '$.matches[*] ? (@.id == "passe").pick') <> '[2, 0]' then raise exception 'prono caché après le coup d''envoi'; end if;
end $$;
select pg_temp.doit_echouer($q$ select public.play_duel('nouveau-cccccccccccccccc', 'v-1111111111111111', 'Sam', 'passe', 2, 1) $q$, 'trop tard');
select pg_temp.doit_echouer($q$ select public.play_duel('nouveau-cccccccccccccccc', 'v-1111111111111111', 'Sam', 'inconnu', 2, 1) $q$, 'match inconnu');
select pg_temp.doit_echouer($q$ select public.play_duel('nouveau-cccccccccccccccc', 'v-1111111111111111', '   ', 'futur', 2, 1) $q$, 'prénom invalide');
select pg_temp.doit_echouer($q$ select public.play_duel('nouveau-cccccccccccccccc', 'v-1111111111111111', 'Sam', 'futur', 21, 1) $q$, 'score invalide');
select public.play_duel('nouveau-cccccccccccccccc', 'v-1111111111111111', 'Sam', 'futur', 1, 1);
select pg_temp.doit_echouer($q$ select public.play_duel('nouveau-cccccccccccccccc', 'v-1111111111111111', 'Sam', 'futur', 3, 1) $q$, 'déjà joué');
do $$ declare j jsonb; begin
  j := pg_temp.duel('v-1111111111111111');
  if jsonb_path_query_first(j, '$.matches[*] ? (@.id == "futur").pick') <> '[3, 1]' or jsonb_array_length(j->'picks') <> 1 or j->'picks'->0->>'me' <> 'true' then raise exception 'après avoir joué, on voit le sien et celui de Mololo : %', j; end if;
  j := pg_temp.duel('autre-2222222222222222');
  if jsonb_array_length(j->'picks') <> 0 or jsonb_path_query_first(j, '$.matches[*] ? (@.id == "futur").count') <> '1' or jsonb_path_query_first(j, '$.matches[*] ? (@.id == "futur").pick') <> 'null' then raise exception 'les pronos des autres sortent avant le match : %', j; end if;
  if j::text like '%' || encode(sha256('v-1111111111111111'), 'hex') || '%' then raise exception 'empreinte du jeton visible'; end if;
end $$;
-- Coup d'envoi avancé : tout le monde voit tout
select public.set_duel('nouveau-cccccccccccccccc', 'cle-bbbbbbbbbbbbbbbbbb', jsonb_build_array(jsonb_build_object('id', 'futur', 'title', 'PSG – OM', 'start', now() - interval '1 minute', 'pick', '[3, 1]'::jsonb, 'result', null)));
do $$ begin
  if jsonb_array_length(pg_temp.duel('autre-2222222222222222')->'picks') <> 1 then raise exception 'pronos cachés après le coup d''envoi'; end if;
  if (select count(*) from public.picks) > 0 then raise exception 'RLS : la table picks est lisible par anon'; end if;
end $$;

-- Sondage : votes modifiables, puis figés quand la date est retenue
select pg_temp.doit_echouer($q$ select public.open_poll('nouveau-cccccccccccccccc', 'intrus-zzzzzzzzzzzzzz', 'sondage-dddddddddddd', 'Resto', '[1,2,3]') $q$, 'non autorisé');
select pg_temp.doit_echouer($q$ select public.open_poll('nouveau-cccccccccccccccc', 'cle-bbbbbbbbbbbbbbbbbb', 'sondage-dddddddddddd', 'Resto', '[1]') $q$, 'polls_slots_check');
select public.open_poll('nouveau-cccccccccccccccc', 'cle-bbbbbbbbbbbbbbbbbb', 'sondage-dddddddddddd', ' Resto ', '[{"start":"2030-01-01T19:00:00Z"},{"start":"2030-01-02T19:00:00Z"},{"start":"2030-01-03T19:00:00Z"}]');
select public.vote_poll('sondage-dddddddddddd', 'v-1111111111111111', 'Sam', '{0,2,2}');
select public.vote_poll('sondage-dddddddddddd', 'autre-2222222222222222', 'Léa', '{}');
select public.vote_poll('sondage-dddddddddddd', 'v-1111111111111111', 'Sam', '{2,1}');
select pg_temp.doit_echouer($q$ select public.vote_poll('sondage-dddddddddddd', 'v-1111111111111111', 'Sam', '{3}') $q$, 'date inconnue');
select pg_temp.doit_echouer($q$ select public.close_poll('nouveau-cccccccccccccccc', 'cle-bbbbbbbbbbbbbbbbbb', 'sondage-dddddddddddd', 7) $q$, 'sondage inconnu');
do $$ declare j jsonb; begin
  j := public.get_poll('sondage-dddddddddddd', 'v-1111111111111111');
  if j->>'title' <> 'Resto' or j->>'nick' <> 'Mololo' or jsonb_array_length(j->'votes') <> 2 or j->'votes'->0->'s' <> '[1, 2]' or j->'votes'->0->>'me' <> 'true' or j->'votes'->1->>'me' <> 'false' then raise exception 'sondage faux : %', j; end if;
  if (select count(*) from public.votes) + (select count(*) from public.polls) > 0 then raise exception 'RLS : sondages lisibles par anon'; end if;
end $$;
select public.close_poll('nouveau-cccccccccccccccc', 'cle-bbbbbbbbbbbbbbbbbb', 'sondage-dddddddddddd', 2);
select pg_temp.doit_echouer($q$ select public.vote_poll('sondage-dddddddddddd', 'autre-2222222222222222', 'Léa', '{0}') $q$, 'déjà choisie');
-- Le lien de partage change : le sondage garde le sien
select public.rotate_share('nouveau-cccccccccccccccc', 'cle-bbbbbbbbbbbbbbbbbb', 'encore-eeeeeeeeeeeeeeee');
select public.close_poll('encore-eeeeeeeeeeeeeeee', 'cle-bbbbbbbbbbbbbbbbbb', 'sondage-dddddddddddd', null);
select pg_temp.doit_echouer($q$ select public.drop_poll('encore-eeeeeeeeeeeeeeee', 'intrus-zzzzzzzzzzzzzz', 'sondage-dddddddddddd') $q$, 'non autorisé');
select public.drop_poll('encore-eeeeeeeeeeeeeeee', 'cle-bbbbbbbbbbbbbbbbbb', 'sondage-dddddddddddd');
do $$ begin
  if public.get_poll('sondage-dddddddddddd', 'v-1111111111111111') is not null then raise exception 'sondage encore là après suppression'; end if;
end $$;
\echo 'partage.sql : toutes les règles OK'
