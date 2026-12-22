---
id: MCP-5
title: "Image Docker, publication npm de @glandais/pedalons-mcp, page d'aide"
status: open
size: "M"
group: "Serveur MCP (plan du 2026-12-20)"
kind: code
priority: P3
verified: 2026-12-22
e2e: none
---

## Livré

`MCP-5` — lot 6 du [plan du 2026-12-20](../../plans/2026-12-20-serveur-mcp.md), le paquet, l'image et la page d'aide.

- **Image.** `mcp/Dockerfile` (contexte `mcp/`, node 26.15.0-alpine comme le frontend, à garder en phase avec `.nvmrc`) : dépendances de production sans `optionalDependencies` ni scripts, build `tsc`, exécution en `node` sans écriture disque, code copié en root (lecture seule pour `node`), `LICENSE` copiée dans l'image (compatible `read_only`), `HEALTHCHECK` sur `/healthz`, `CMD node dist/cli.js serve`. `./build.sh mcp` construit `pedalons-mcp:<ENV_NAME>` (et l'étiquette du commit) ; `all` ne la construit pas tant que `OPS-93` n'a pas ajouté le service. `require_help_captures` ne s'exécute plus que pour `all` et `frontend`.
- **Publication.** `.github/workflows/mcp-release.yml`, sur tag `mcp.X.Y.Z` (doit égaler `version` de `mcp/package.json`) : génération sans écart, typecheck, build, tests, puis `npm publish --provenance` par Trusted Publishing (OIDC, sans jeton npm). Premier passage : `mcp.0.1.1`, le 2026-12-20.
- **Licence** : `mcp/LICENSE` est une copie suivie de `LICENSE` à la racine, dans `files` de l'archive et dans l'image ; `test/license.test.ts` vérifie l'égalité (PolyForm exige le texte et la ligne Required Notice).
- **README** de `mcp/` : branchement de Claude Desktop, Claude Code et Inspector, outils, image, publication, sécurité, licence.
- **Page d'aide** `ai-assistants` (`assistants-ia`), section Compte, en français épicène et en anglais : brancher le paquet local, choisir le scope, l'écran d'autorisation de « Pédalons MCP » (qui revient à chaque fois), retirer l'accès. La partie « serveur distant » n'y figure pas : elle s'écrit avec `OPS-93`. Elle n'est **pas au catalogue** tant que le paquet n'est pas publié (voir « Reste à faire »). Elle dit la vérité sur les suppressions : aucun outil de suppression, mais une modification peut retirer un groupe ou une étape et l'assistant peut annuler une sortie.

Décisions à ne pas défaire : la page ne décrit que ce qui existe (le paquet local) ; le gras y est réservé aux libellés de l'interface ; la capture de l'écran d'autorisation (`ai-assistants-consent`, prise le 2026-12-20 par `frontend/e2e/help/ai-assistants.help.ts`) montre Claude, par une réponse simulée dans `answers.ts` : la pile e2e ne lit pas le document de `claude.ai`, et n'a pas besoin d'un serveur MCP pour cet écran.

**Page d'aide « Brancher un assistant IA »** (2026-12-20, contrat `21.25.0`) : réécrite autour du serveur distant (adresse, Claude, ChatGPT et ses portées, accord, limites, retrait de l'accès), dans les deux langues, et remise au catalogue (`/aide/assistants-ia`, `/help/ai-assistants`). Elle n'existe que là où le serveur tourne : `GET /api/config` rend `mcpUrl`, tiré de `MCP_VHOST` (`pedalons.mcp.host`), la clé même qui fait lancer le service à `deploy.sh`. Sans serveur, `buildRoutes` n'a pas la route (vrai 404), et ni le sommaire, ni la recherche, ni le plan du site ne la citent (`isHelpPageAvailable`). Tests : `helpAvailability.test.tsx`, `ConfigServiceTest`. **À ne pas défaire** : l'adresse vient de la configuration (`{{mcpUrl}}` dans le Markdown), jamais du texte ; l'index de recherche est partagé entre les hôtes, donc le filtre se fait à la requête et la ligne de la variable n'y entre pas. Relue sur staging le jour même (fr, en, 390 px, recherche ; 404 en production). L'adresse y était illisible en thème clair : `MarkdownDisplay` écrivait un bloc de code dans la couleur de texte du thème sur un fond toujours sombre, pour l'aide comme pour les textes des membres ; texte clair dans les deux thèmes depuis.

**Préparation de la publication** (2026-12-20) : l'adresse par défaut du paquet est `https://www.pedalons.fr`, l'émetteur réel ; `https://pedalons.fr` redirige et le paquet refuse toute redirection. `package.json` porte `repository`, que la provenance exige. Licence PolyForm Noncommercial confirmée pour le paquet public.

**Première publication npm** (2026-12-20) : `@glandais/pedalons-mcp` `0.1.0`, publié à la main (`npm publish --access public --provenance=false`, la provenance ne se générant qu'en CI), après le déploiement en production du client `pedalons:mcp` (`21.25.0`). Trusted Publisher déclaré sur npmjs.com par le propriétaire (dépôt `glandais/pedalons`, workflow `mcp-release.yml`). Vérifié depuis le registre, dans un dossier vide : `npx`, connexion sur `https://www.pedalons.fr`, 18 outils en `read`, `list_teams` sur de vraies données. **Jamais de tag `mcp.0.1.0`** : la version existe déjà, la CI échouerait.

**Portée demandée à la volée en local** (2026-12-20, paquet `0.1.1`) : en stdio, les 41 outils sont listés quelle que soit la portée accordée ; l'appel qui en demande plus ouvre le navigateur sur l'écran d'accord (`TokenManager.getAccessToken(needed)`), puis s'exécute. L'ancienne session, plus étroite, est révoquée une fois la nouvelle enregistrée. Une connexion élargie par `login --scope` dans un autre processus est reprise sans redémarrage. **À ne pas défaire** : les arguments sont validés avant de demander un jeton (sinon un appel refusé ouvre le navigateur) ; après un refus, le message dit à l'assistant de ne pas insister ; sans navigateur (`PEDALONS_MCP_NO_BROWSER`), l'outil répond avec la commande à lancer. Tests : `server.test.ts`, `auth.test.ts`.

**`0.1.1` publié par le workflow** (2026-12-20, tag `mcp.0.1.1`, provenance signée), après l'essai de l'élargissement par le propriétaire avec un vrai client ; relu depuis le registre par `npx` (41 outils, lecture en production). Premier envoi refusé, `403 OIDC permission denied for this action` : un Trusted Publisher récent n'autorise par défaut que `npm stage publish`. Il faut y autoriser `npm publish` (npmjs.com, Settings, Trusted publishing, « Allowed actions »), puis relancer le job. npm met ensuite quelques minutes à servir la version.

**Page de retour de connexion** (2026-12-20, à publier avec la prochaine version du paquet) : la page servie sur `127.0.0.1` après l'écran d'accord reprend la carte des pages de connexion du site (`mcp/src/auth/callbackPage.ts`), en clair et en sombre, en français ou en anglais selon le navigateur, avec trois états : réussie, refusée, impossible. La réussite tente de fermer la fenêtre au bout de 2 s. **À ne pas défaire** : la réponse au navigateur attend la fin de l'échange du code, sinon la page annonce une connexion qui échoue ensuite ; aucune valeur reçue dans l'URL n'entre dans la page ; aucune ressource externe, et pas d'affichage dans un cadre (CSP) ; pas de commande `npx` de secours. Tests : `auth.test.ts`.

**README pour les utilisateurs** (2026-12-20, visible sur npm à la prochaine version) : `mcp/README.md`, que npm affiche, s'adresse à la personne qui branche son assistant (exemples de demandes, adresse distante d'abord, paquet local, niveaux d'accès, limites, retrait, dépannage) ; l'exploitation et le développement sont dans `mcp/DEVELOPMENT.md`, hors de l'archive npm. `homepage` mène à la page d'aide. **À ne pas défaire** : rien d'interne au dépôt dans le README.

## Reste à faire

- **Le paquet local dans la page d'aide** : une section sur `npx @glandais/pedalons-mcp` (Node 22, `login --scope`, `logout`, le client intégré « Pédalons MCP ») ; le texte écrit d'abord se retrouve par `git show 74d11fae8:frontend/src/pages/help/unpublished/ai-assistants.fr.md`.
- Le build Docker n'a pas de CI.
- Constaté le 2026-12-20 : le service `mcp` tourne en production et en staging (même commit que le backend), `GET /api/config` rend `mcpUrl`, la page d'aide `/aide/assistants-ia` répond, et le registre npm sert `0.1.3`, égal à `mcp/package.json`. Les deux points ci-dessus sont encore vrais (aucune occurrence de `npx` dans la page d'aide, aucun workflow de build de l'image `mcp`).
