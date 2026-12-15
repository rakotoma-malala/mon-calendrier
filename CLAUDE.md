# Paddock (PWA perso, Vite + React)

- Données : `scripts/fetch-*.mjs` → `public/data/*.json` → lues par `src/store.tsx` et les pages (`src/pages/`). Données perso : localStorage `mon-calendrier:v1`, jamais envoyées ailleurs.
- « Que se passe-t-il tel jour ? » : uniquement via `buildAgenda` / `useAgenda` (`src/agenda.ts`). Travail (journée 9h–18h, fériés, réunions récurrentes, congés/RTT) : `src/work.ts` ; décompte RTT uniquement via `rttEarned` / `rttUsed`. Formulaires réutilisables : `src/forms/` (pas dans les pages). Tâches : toute modification via `useTasks` (`src/tasks.ts`). Ouvrir un élément pour le modifier ou en créer un : `useItemEditor` (`src/ItemEditor.tsx`). Calcul d'un mois de budget : `monthSummary` (`src/budget/logic.ts`).
- Sources de données : déclarées dans `SOURCES` / `SECTIONS` et lancées par `scripts/lib/sources.mjs` ; lignes produites typées contre `src/types.ts` (`tsc -p tsconfig.scripts.json`).
- Partage occupé/libre : `src/share.ts` (seule fonction qui décide ce qui est publié : `busySlots`, jamais de texte), `src/ShareProvider.tsx`, page publique `src/pages/Dispo.tsx` (`#/dispo/<id>`), serveur `supabase/partage.sql` (fonctions seulement, tables fermées ; à relancer dans le SQL Editor après modification).
- Repli : toute écriture de données passe par `scripts/lib/previous.mjs` (version en ligne, sinon fichier local) quand une source échoue.
- Lancer une source ici : `NODE_USE_ENV_PROXY=1 node scripts/fetch-stats.mjs` (puis `git checkout public/data` pour ne pas committer le résultat).
- Liquipedia : 1 requête / 30 s et seulement au déploiement planifié du matin ; jamais depuis un push ou un test manuel (blocage 429).
- Avant de pousser : `npm run check`. Après : `scripts/wait-deploy.sh`, et n'annoncer « en ligne » que s'il sort en succès.
