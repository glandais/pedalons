---
name: worktree
description: Créer et préparer un worktree git de Pédalons (fichiers ignorés à copier, dépendances frontend et static-map, textes légaux), puis y lancer la pile locale ou les e2e sans casser celle du dépôt principal. À utiliser quand on demande de créer un worktree, ou quand un build, un test ou une pile échoue dans un worktree.
---

# Worktrees de Pédalons

Les worktrees vivent à côté du dépôt principal, dans `../tribly.worktrees/<branche>`
(`fix/issues` → `../tribly.worktrees/fix/issues`). On utilise `git worktree`, pas l'isolation
worktree de Claude Code. Le dépôt principal (`MAIN` ci-dessous) est la première ligne de
`git worktree list`.

## Création

Depuis le dépôt principal :

```bash
MAIN=$(git worktree list | head -1 | awk '{print $1}')
BRANCH=fix/issues                 # nom de la nouvelle branche
W="$MAIN/../tribly.worktrees/$BRANCH"
git worktree add -b "$BRANCH" "$W" develop

# Fichiers ignorés par git, absents d'un worktree neuf
cp "$MAIN/.env" "$W/.env"
cp "$MAIN/backend/.env" "$W/backend/.env"
mkdir -p "$W/backend/keys" && cp "$MAIN"/backend/keys/*.pem "$W/backend/keys/"
cp "$MAIN/karoo/local.properties" "$W/karoo/"

# Frontend
cd "$W/frontend" && pnpm install && pnpm copy-legal

# Static map
cd "$W/static-map" && pnpm install
```

Ne jamais afficher le contenu des `.env` ni des clés : on les copie, on ne les lit pas.

Ce que chaque étape évite :

| Fichier | Sans lui |
|---|---|
| `.env`, `backend/.env` | `scripts/e2e.sh` et `docker compose` échouent à l'interpolation (`required variable STADIAMAPS_API_KEY is missing a value`) |
| `backend/keys/*.pem` | tout test backend qui appelle `getAccessToken` échoue avec `JwtSignatureException: SRJWT05009`, alors que le code testé est correct |
| `karoo/local.properties` | `./gradlew build` échoue avec « SDK location not found ». S'il manque aussi dans `MAIN` : `echo "sdk.dir=$HOME/Android/Sdk" > karoo/local.properties` (`ANDROID_HOME` n'est pas défini dans le shell) |
| `pnpm install` (`frontend/`) | pas de `node_modules` : rien ne se construit dans `frontend/` |
| `pnpm install` (`static-map/`) | `./format.sh` s'arrête sur « static-map/node_modules is missing », et ni `pnpm typecheck` ni `pnpm test` ne tournent dans `static-map/` |
| `pnpm copy-legal` | `frontend/src/assets/legal/` (ignoré par git) reste vide. `predev`, `prebuild` et `pretest` le relancent, mais `tsgo`, ESLint ou Vitest lancés directement n'y passent pas |

## Pile locale depuis un worktree

Lancer `docker compose -p tribly up -d`, jamais un `docker compose up -d` nu : le nom du projet
compose vient du répertoire, donc un worktree créerait des volumes neufs et vides
(`<dossier>_postgres_data` → base vide → `DOMAIN_NOT_FOUND`) au lieu de réutiliser
`tribly_postgres_data`.

Le contenu non suivi de `./data/` (`keys/`, `storage/`, `cache/`) n'existe que dans `MAIN`. Sans
`data/keys/`, le backend échoue avec `mp.jwt.verify.publickey.location is invalid`. Le rendre
disponible dans le worktree, mais pas par un lien symbolique commité à la place de `data/`, qui
contient aussi des fichiers suivis.

## e2e depuis un worktree

`scripts/e2e.sh` lit `$ROOT/.env`, d'où la copie du `.env` ci-dessus. Son état est dans
`STATE_DIR=$ROOT/.e2e`, propre à chaque checkout : lancée depuis un worktree, la pile `tribly-e2e`
monte un autre stockage et d'autres clés JWT que depuis `MAIN`. Faire `scripts/e2e.sh reset`
plutôt que de réutiliser une base peuplée depuis l'autre checkout.
