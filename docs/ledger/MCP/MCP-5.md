---
id: MCP-5
title: "Image Docker, publication npm de @glandais/pedalons-mcp, page d'aide"
status: open
size: "M"
group: "Serveur MCP (plan du 2026-12-20)"
kind: externe
priority: P3
verified: 2026-12-20
---

## Livré

`MCP-5` — lot 6 du [plan du 2026-12-20](../../plans/2026-12-20-serveur-mcp.md), le paquet, l'image et la page d'aide.

- **Image.** `mcp/Dockerfile` (contexte `mcp/`, node 26.15.0-alpine comme le frontend, à garder en phase avec `.nvmrc`) : dépendances de production sans `optionalDependencies` ni scripts, build `tsc`, exécution en `node` sans écriture disque, code copié en root (lecture seule pour `node`), `LICENSE` copiée dans l'image (compatible `read_only`), `HEALTHCHECK` sur `/healthz`, `CMD node dist/cli.js serve`. `./build.sh mcp` construit `pedalons-mcp:<ENV_NAME>` (et l'étiquette du commit) ; `all` ne la construit pas tant que `OPS-93` n'a pas ajouté le service. `require_help_captures` ne s'exécute plus que pour `all` et `frontend`.
- **Publication.** `.github/workflows/mcp-release.yml`, sur tag `mcp.X.Y.Z` (doit égaler `version` de `mcp/package.json`) : génération sans écart, typecheck, build, tests, puis `npm publish --provenance` par Trusted Publishing (OIDC, sans jeton npm). Écrit, jamais déclenché.
- **Licence** : `mcp/LICENSE` est une copie suivie de `LICENSE` à la racine, dans `files` de l'archive et dans l'image ; `test/license.test.ts` vérifie l'égalité (PolyForm exige le texte et la ligne Required Notice).
- **README** de `mcp/` : branchement de Claude Desktop, Claude Code et Inspector, outils, image, publication, sécurité, licence.
- **Page d'aide** `ai-assistants` (`assistants-ia`), section Compte, en français épicène et en anglais : brancher le paquet local, choisir le scope, l'écran d'autorisation de « Pédalons MCP » (qui revient à chaque fois), retirer l'accès. La partie « serveur distant » n'y figure pas : elle s'écrit avec `OPS-93`. Elle n'est **pas au catalogue** tant que le paquet n'est pas publié (voir « Reste à faire »). Elle dit la vérité sur les suppressions : aucun outil de suppression, mais une modification peut retirer un groupe ou une étape et l'assistant peut annuler une sortie.

Décisions à ne pas défaire : la page ne décrit que ce qui existe (le paquet local) ; le gras y est réservé aux libellés de l'interface ; la capture de l'écran d'autorisation est une marque `<!-- capture: ai-assistants-consent -->`, pas une image.

## Reste à faire

- **Remettre la page d'aide au catalogue à la publication** : elle est écrite mais non publiée, ses fichiers sont dans `frontend/src/pages/help/unpublished/` (le paquet n'est pas sur npm). À la première publication : les déplacer dans `content/` et rétablir l'entrée `ai-assistants` (section `account`, slugs `assistants-ia` / `ai-assistants`) dans `helpCatalog.ts` ; les clés `help.pages.ai-assistants.*` des deux `common.json` sont déjà là.
- **Première publication npm** de `@glandais/pedalons-mcp` et déclaration du Trusted Publisher sur npmjs.com (hors dépôt), puis un tag `mcp.0.1.0`. La licence PolyForm Noncommercial sur un paquet public est à confirmer.
- **Capture** `ai-assistants-consent` : un scénario `frontend/e2e/help/ai-assistants.help.ts` (l'écran **Autoriser cette application ?** pour le client `pedalons:mcp`), puis `scripts/help-captures.mjs`.
- Le build Docker n'a pas de CI. Le déploiement du service et la page « serveur distant » sont `OPS-93`.
