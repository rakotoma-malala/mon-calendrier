# Paddock (PWA perso, Vite + React)

- Données : `scripts/fetch-*.mjs` → `public/data/*.json` → lues par `src/store.tsx` et les pages (`src/pages/`). Données perso : localStorage `mon-calendrier:v1`, jamais envoyées ailleurs.
- Repli : toute écriture de données passe par `scripts/lib/previous.mjs` (version en ligne, sinon fichier local) quand une source échoue.
- Lancer une source ici : `NODE_USE_ENV_PROXY=1 node scripts/fetch-stats.mjs` (puis `git checkout public/data` pour ne pas committer le résultat).
- Liquipedia : 1 requête / 30 s et seulement au déploiement planifié du matin ; jamais depuis un push ou un test manuel (blocage 429).
- Avant de pousser : `npm run check`. Après : `scripts/wait-deploy.sh`, et n'annoncer « en ligne » que s'il sort en succès.
