#!/usr/bin/env bash
# Attend le déploiement GitHub Pages d'un commit (HEAD par défaut) et affiche son vrai résultat.
# Usage : scripts/wait-deploy.sh [sha]   — sortie 0 seulement si le déploiement a réussi.
set -u
sha=${1:-$(git rev-parse HEAD)}
for _ in $(seq 1 30); do
  id=$(gh run list -c "$sha" --json databaseId -q '.[0].databaseId' 2>/dev/null)
  [ -n "$id" ] && break
  sleep 10
done
[ -z "${id:-}" ] && { echo "Aucun déploiement trouvé pour $sha"; exit 1; }
until [ "$(gh run view "$id" --json status -q .status)" = completed ]; do sleep 15; done
result=$(gh run view "$id" --json conclusion -q .conclusion)
echo "Déploiement ${sha:0:7} (run $id) : $result"
# Lignes utiles du journal : sources ✓/✗ et erreurs
gh run view "$id" --log 2>/dev/null | sed 's/^.*Z //' | grep -E '^(✓|✗)|##\[error\]|Tests ' | head -40
[ "$result" = success ]
