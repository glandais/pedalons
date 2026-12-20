# Serveur MCP Pédalons (`mcp/`)

Plan du 2026-12-20, branche `feat/mcp`. État lu ce jour-là : contrat `21.12.0` (relu le jour de l'`API-305` : `21.20.1`, API-305 -> `21.21.0`) à 312 opérations, toutes marquées
`x-oauth-scope` (`API-278`) ; socle OIDC des lots 1 à 4 du [plan du 2026-12-12](2026-12-12-authentification-oidc.md)
en production ; spécification MCP courante `2026-07-28` (sans état, `server/discover`, plus de poignée de main) ;
extension `io.modelcontextprotocol/skills` (SEP-2640 finale, texte en bêta, support inégal chez les clients).

Ledger : `API-305`, `API-306`, `API-307`, `MCP-1` à `MCP-5`, `OPS-93`. Le ledger fait foi sur l'état ; ce fichier
garde la conception.

## 1. Forme

- Un paquet TypeScript `mcp/` (pnpm, Node de `frontend/.nvmrc`, SDK officiel `@modelcontextprotocol/sdk`), un seul
  code, deux entrées :
  - `npx @glandais/pedalons-mcp` : stdio, pour un poste ;
  - `pedalons-mcp serve` : Streamable HTTP sans état, pour `mcp.pedalons.fr`.
- Le serveur ne tient aucune donnée : il traduit un appel d'outil en un appel de l'API du domaine principal, avec le
  jeton de la personne. Les domaines d'équipe (`DomainAlias`) sont hors périmètre.
- **Hors de ce chantier** : le DNS `mcp.pedalons.fr` et le service dans `docker-compose.yml` (`OPS-93`). L'image
  Docker est écrite, pas déployée.

## 2. Génération depuis le contrat

- `orval` (déjà dans `frontend/`) produit dans `mcp/src/generated/` le client `fetch` typé et les schémas `zod`
  depuis `contracts/openapi.yaml`. Rien de généré ne se modifie à la main.
- Son mode `mcp` (un outil par opération) est écarté : 179 opérations délégables noient un modèle, et il ne sait
  rien des scopes.
- **`mcp/tools.yaml` est la liste blanche** : `operationId`, nom d'outil, titre et description écrits à la main, en
  anglais (c'est le modèle qui les lit). `scripts/generate-mcp-tools.mjs` en tire `mcp/src/generated/tools.ts` :
  pour chaque outil, le schéma d'entrée `zod`, l'appel du client, le scope lu dans `x-oauth-scope`, et les annotations
  `readOnlyHint` (un `GET`) et `destructiveHint`.
- Le script refuse une opération `never` ou `none`, une opération absente du contrat, deux outils du même nom ; la CI
  échoue sur une table périmée, comme pour `generate-map-colors`. `regenerate.sh` et `format.sh` gagnent le module.
- V1, environ 35 outils : équipes, sorties et groupes, voyages et étapes, parcours (recherche, détail, GPX, montées),
  publications, participation, commentaires, générateur et retouche, météo. **Ni `team_admin`, ni suppression.**
- Une réponse d'outil est le JSON de l'API, élagué des champs qu'un modèle ne lit pas (géométries, URL de vignettes)
  par une liste déclarée dans `tools.yaml`, jamais par du code d'outil écrit à la main.

## 3. Authentification

Le serveur d'autorisation est le backend du domaine principal. Aucun compte, aucun secret propre au MCP.

**Distant.** Le serveur MCP est un serveur de ressources (RFC 9728) :

- `GET /.well-known/oauth-protected-resource` (et sa variante suffixée du chemin `/mcp`) : `resource`,
  `authorization_servers: [<issuer du domaine>]`, `scopes_supported` (les cinq de la V1, sans `team_admin`),
  `bearer_methods_supported: ["header"]`.
- Sans jeton, ou jeton refusé : `401` et `WWW-Authenticate: Bearer resource_metadata="…", scope="openid profile read"`.
- Il vérifie le jeton lui-même (JWKS du domaine, `iss`, `typ: at+jwt`, `aud` qui le nomme) avant tout appel à l'API ;
  la session, elle, reste relue par l'API à chaque appel (une révocation vaut aussitôt).

**Local.** stdio ne suit pas l'autorisation MCP. Le paquet est lui-même client OAuth : PKCE `S256`, retour sur
`http://127.0.0.1:<port libre>`, navigateur ouvert à la première commande, jeton de renouvellement dans le trousseau
du système (repli : un fichier `0600` sous le répertoire de configuration de la personne). `PEDALONS_URL` désigne
l'instance (production par défaut, la pile e2e pour les tests).

**Ce que le backend gagne** (revue par l'agent `security-reviewer`) :

- `API-305` — le paramètre `resource` (RFC 8707) à l'autorisation et à l'échange. Les ressources connues sont un
  réglage du backend (vide par défaut : la fonction est éteinte) ; une ressource inconnue répond `invalid_target`.
  Le jeton d'accès porte alors `aud: [<API>, <ressource>]` ; la ressource est gardée sur le code et sur la session,
  donc rendue au renouvellement.
- `API-306` — les Client ID Metadata Documents : un `client_id` qui est une URL `https` avec un chemin désigne un
  document JSON (`client_id` identique à l'URL, `client_name`, `redirect_uris`). Lecture avec garde SSRF (résolution
  DNS vérifiée, pas de redirection suivie, taille et délai bornés), cache court, annonce
  `client_id_metadata_document_supported`. L'écran de consentement dit « non vérifiée » et montre l'hôte du document
  et celui de l'URL de retour. `http://localhost` est accepté en retour pour ces clients (des clients MCP n'envoient
  que cela), au rang de la boucle locale : le consentement revient donc à chaque fois, règle du lot 4 OIDC.
  **Précisé au code (API-306, backend)** : le document n'est lu qu'à l'autorisation d'une personne connectée, jamais au
  point de jeton (anonyme : une lecture y ferait de l'API un relais SSRF) ; l'échange et le renouvellement se fient au code
  et à la session, écart assumé à la règle « l'échange rejoue la comparaison » de `SECURITY.md`. Pas de consentement
  mémorisé pour un CIMD (document non vérifié, clé étrangère de `oauth_consents`). `client_id` jusqu'à 255 caractères
  (`V138`), hôtes bloqués en réglage du backend. Restent le site et l'app (`API-306`, « Reste à faire »).
- `API-307` — un client intégré « Pédalons MCP » pour le paquet local : il se déduit du code, comme le client interne
  des alias (lot 3 OIDC), hors table `oauth_clients` et hors plafond des dix par compte ; retours en boucle locale
  seulement, session `oauth:` ordinaire, scopes et consentement comme tout autre client.
  **Précisé au code (API-307)** : `client_id` `pedalons:mcp` (le `:` le classe parmi les clients internes) ; retours
  `http://127.0.0.1/callback` et `http://[::1]/callback`, port libre, ni `localhost`, ni https ; le paquet écoute donc sur
  `http://127.0.0.1:<port libre>/callback` (à reporter dans `MCP-1`). « Consentement comme tout autre client » n'est pas
  possible tel quel : `oauth_consents` a une clé étrangère vers `oauth_clients`, donc **aucun consentement mémorisé** pour
  un client hors table, l'écran revient à chaque autorisation, et « Nouveau » se lit sur les sessions vivantes de la
  personne. Le balayage nocturne des sessions révoquait tout `oauth:` hors table : l'exemption du `:` que `SECURITY.md`
  annonçait n'existait que pour les codes, elle est posée aussi sur les sessions.

L'enregistrement dynamique (RFC 7591) reste écarté : la spécification MCP l'a déprécié en juillet 2026.

## 4. Scopes

- **Pas de nouveau scope.** Un scope dit ce qui est permis, pas par où l'on passe ; le canal est dit par `aud`. Un
  scope `mcp` doublerait l'échelle `read < participate < content < team_admin` sans rien fermer.
- Demande initiale `openid profile read`. Un outil d'écriture appelé sans son scope répond `403`
  `insufficient_scope`, avec le scope lu dans la table des outils : le client redemande le consentement, et l'écran
  marque le scope « Nouveau » (lot 4 OIDC).
- En stdio, tous les outils sont listés (depuis `0.1.1`) ; celui qui demande plus que le scope accordé ouvre le
  navigateur pour le demander. `--scope content` demande tout dès la connexion.
- Les invariants de l'API tiennent sans code côté MCP, qui ne voit que ce que l'API rend à cette session : les noms
  des membres (`API-144`), le secteur des annonces, les quotas de l'offre Essentielle, le croisement du scope avec le
  rôle réel dans chaque équipe.

## 5. Skills

`mcp/skills/<nom>/SKILL.md`, servis en `skill://<nom>/SKILL.md` par l'extension `io.modelcontextprotocol/skills`
(`skills/list`, `skills/get`, empreinte SHA-256 de chaque fichier). Six pour commencer :

- `organiser-une-sortie` : partir d'un modèle ou d'une sortie récente, les groupes, un parcours par groupe, un
  brouillon puis la publication.
- `trouver-un-parcours` : chercher dans l'équipe, sinon générer (distance, part hors route), retoucher, comparer
  montées et revêtements.
- `programme-de-sorties` : plusieurs dates depuis un modèle, la table dates × groupes.
- `preparer-un-voyage` : des étapes qui suivent le départ, un parcours par étape, le dénivelé de bout en bout.
- `ma-semaine` : les sorties à venir, mes participations, la météo, ce qui a changé.
- `annoncer-une-sortie` : rédiger la publication, en français épicène (BRANDING.md §8.2).

Chaque skill cite les outils par leur nom ; un test vérifie que chacun existe dans `tools.yaml`. Les skills restent
un plus : les outils se suffisent chez un client qui ne lit pas l'extension.

## 6. Arbitrages du 2026-12-20

- **`aud` double** : un seul jeton nomme le serveur MCP et l'API, le MCP le rejoue vers l'API. L'échange de jeton
  (RFC 8693) est écarté : un endpoint et un aller-retour de plus pour un serveur du même exploitant. Conséquence
  acceptée : un jeton MCP volé vaut aussi sur l'API, dans les mêmes scopes.
- **CIMD** pour les clients distants. Revient sur « identifiant généré, jamais choisi » du lot 2 OIDC : dit dans
  `API-306`.
- **Lecture et écriture dès la V1**, sans `team_admin` ni suppression.
- **Paquet public `@glandais/pedalons-mcp`** sur npm.
- **Préfixe de ledger `MCP`.**

## 7. Lots

1. Backend : `API-305`, `API-306`, `API-307` (contrat, tests backend, revue de sécurité).
2. `MCP-1` : squelette `mcp/`, génération, outils de lecture en stdio, tests Vitest.
3. `MCP-2` : entrée HTTP, métadonnées de ressource, montée de scope ; essais sur la pile `tribly-e2e` avec les comptes
   `@recette.test` et MCP Inspector.
4. `MCP-3` : outils d'écriture (`participate`, `content`).
5. `MCP-4` : skills.
6. `MCP-5` : image, publication npm, page d'aide ; le déploiement est `OPS-93`.


### Corrigé au vu du code (API-305)

- Le contrat n'est plus en `21.12.0` : `API-305` passe en `21.21.0`, `API-307` en `21.22.0`, `API-306` en `21.23.0`.
- Enregistrer une proposition du générateur : l'API n'est pas déterministe à graine égale (part de non revêtu cherchée dans un temps limité, surcouche redéposée chaque nuit), donc la graine et le rang ne suffisent pas : `API-308` rejoue la requête côté serveur et retrouve le candidat par son empreinte (contrat `21.24.0`).
- `aud` est vérifié dans `AccessTokenVerifier.check` seulement (égalité exacte avec une liste d'une valeur avant `API-305`) ; il exige désormais l'audience de l'API parmi au plus deux valeurs distinctes.
- `@Transactional` annule le brûlage du code si `invalid_target` sort de l'échange : `dontRollbackOn` est nécessaire.
