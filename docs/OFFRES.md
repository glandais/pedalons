# Offres d'équipe : règles de gestion

Ce que l'offre **Essentielle** et l'offre **Illimitée** permettent, et comment le code l'applique. État
vérifié dans le code le 29 novembre 2026 (contrat `16.x`, migrations `V89` et `V90`). Origine : ledger
`BILL-10`, plan archivé [`plans/archive/2026-11-11-limites-offre-gratuite.md`](plans/archive/2026-11-11-limites-offre-gratuite.md).
Les noms affichés suivent le lexique de [BRANDING.md](BRANDING.md) §8.2, sur le mobile depuis `MOB-194` et sur le
site depuis `WEB-227`.

Chaque règle porte un numéro stable `RG-n`. Un écart connu entre la règle et le code est signalé
**Écart** avec l'entrée du ledger qui le corrige.

---

## 1. Les deux offres

| | **Essentielle** (`FREE`) | **Illimitée** (`UNLOCKED`) |
|---|---|---|
| Membres | **25 au plus**, invitations en cours comprises à l'envoi d'une invitation | illimité |
| Enregistrements d'un tracé dessiné au planificateur, dans l'équipe | **20 par mois civil** | illimité |
| Quota personnel des outils GPX de qui l'organise ou l'administre | ne le lève pas | **le lève** (illimité) ; pas pour un simple membre |
| Altitude HD et surface d'un tracé enregistré | calculées environ 90 s après la dernière modification | démarrées dès l'enregistrement, et pour les outils GPX de qui organise ou administre une équipe Illimitée (RG-45) |
| Météo d'une sortie, d'un voyage ou d'un aperçu | sortie ou voyage : prévision attendue au plus environ 6 min après la publication ; aperçu : planifié à l'enregistrement, récupéré dans la minute | prévision en quelques secondes : planifiée et récupérée dès la publication, et pour les aperçus de qui organise ou administre une équipe Illimitée (RG-46) |
| Calculs d'itinéraire par personne et par jour | 300 | 300 |
| Enregistrements d'un aperçu GPX daté qui demandent une nouvelle météo, par personne et par jour | 50 | 50 |
| Recherches d'adresse, par personne et par jour | 2 000 crédits | 2 000 crédits |
| Tout le reste : sorties, groupes, voyages, import GPX, publications, annonces, calendrier, notifications, applis, envoi vers les compteurs, webhooks (annonces, commentaires) | ✓ | ✓ |

Aucun prix n'existe : on passe d'une offre à l'autre à la main (RG-3). La facturation viendra avec
`BILL-1` ; l'offre Illimitée deviendra l'offre payante, sans changer de nom.

---

## 2. L'offre d'une équipe

- **RG-1 — Où elle vit.** `teams.tier` (`FREE` | `UNLOCKED`, `TeamTier`) et une note libre `teams.tier_note`
  (500 caractères au plus). Le résolveur unique est `PlanLimits` (`service/limits/`) : aucun point de contrôle ne
  connaît les nombres ni les offres, et l'offre se lit sur l'équipe, jamais par une requête par ligne.
- **RG-2 — Les nombres.** Dans `application.properties`, changés par un redéploiement :
  `pedalons.limits.free.member-limit=25`, `pedalons.limits.free.team-planner-monthly=20`,
  `pedalons.limits.free.personal-planner-monthly=10`, `pedalons.limits.router-daily-per-user=300`,
  `pedalons.limits.preview-forecast-daily-per-user=50`, `pedalons.limits.geocode-daily-credits-per-user=2000`.
- **RG-3 — Qui change l'offre.** L'administration de la plateforme seule, par
  `PATCH /api/admin/teams/{id}/attributes` (`tier`, `tierNote`) : sélecteur dans les paramètres de l'équipe,
  colonne et filtre dans la liste des équipes de l'administration. Un champ omis reste inchangé : un client qui
  n'envoie pas `tier` ne rétrograde jamais une équipe ; le site ne l'envoie que changé (`WEB-225`).
- **RG-4 — L'offre à la naissance.**
  - une équipe créée naît **Essentielle**, `joinable` (sauf si le formulaire dit le contraire, `TeamRequest.joinable`),
    sans autre drapeau à régler (`API-228`), dans la visibilité choisie à la création
    (« Équipe uniquement » par défaut dans le formulaire) : elle invite et trace tout de suite, dans la limite des
    plafonds, et une équipe publique ou non répertoriée se rejoint d'un clic (`UserTeamAccessChecker`). Sa
    visibilité est à la main de son administration, dans les deux offres (`API-227`, verrou de modération retiré par `API-228`) : la limite de 25 membres de
    l'offre Essentielle protège contre l'usage « club gratuit » ;
  - toutes les équipes existantes au déploiement de `V89` (11 novembre 2026) sont **Illimitées** ;
  - une équipe importée de biketeam est Illimitée (`BiketeamMigrationService`), et `joinable` sauf si elle est
    « Équipe uniquement ».
  - rien ne plafonne le nombre d'équipes qu'une personne crée ou administre, quelle que soit l'offre : la limite
    d'une équipe administrée par personne (`USER_TEAM_LIMIT_REACHED`) a été supprimée (`API-230`).
- **RG-5 — Ce que l'équipe règle, ce que la plateforme règle.** Depuis `API-228` (28 novembre 2026), il n'y a plus
  d'interrupteur de gouvernance par équipe : `visibilityEditable`, `addMemberAllowed`, `enableRoutePlanner` et
  `publicContentAllowed` sont supprimés, toujours vrais (les champs restent dans les réponses de l'API, dépréciés et facultatifs, jusqu'à `API-229`).
  L'administration d'une équipe choisit sa visibilité, invite (dans le plafond de l'offre), planifie, et publie
  tout contenu (hors annonces) en public ou non répertorié, y compris dans une équipe privée (lisible par lien
  seulement, hors listings ; le logo d'une équipe privée est public). Elle règle aussi `joinable` (rejoindre
  librement, proposé quand la visibilité n'est pas « Équipe uniquement »). Restent à la plateforme : l'offre
  (`tier`), au niveau du domaine `Domain.enableGpxPlanner` et `singleTeam`, l'ajout direct d'un
  membre (`SEC-43`) et la restauration d'une équipe supprimée. La modération d'une équipe passe par sa suppression,
  seul levier de la plateforme : un choix assumé le 28 novembre 2026, alors que toute personne peut créer des
  équipes publiques sans limite de nombre (`API-227`, `API-230`). L'administration de l'équipe règle elle-même le nom, la zone, le fuseau, les médias, les
  modules (sorties, voyages, parcours, publications, annonces, annuaire) et la suppression de l'équipe.
- **RG-6 — Redescendre ne détruit rien.** Une équipe Illimitée remise en Essentielle garde tous ses membres (même
  au-delà de 25) et tous ses parcours ; elle ne peut plus *ajouter* de membre au-delà de la limite ni tracer
  au-delà du quota. Le mois en cours repart de zéro : rien n'était inscrit tant qu'elle était Illimitée.
- **RG-7 — Qui voit quoi.** `TeamDetailDto.tier` et `memberLimit` (null = illimité) sont lus par tout lecteur
  de l'équipe ; `TeamDetailDto.plannerQuota` seulement par qui peut créer un parcours dans l'équipe, null dans
  les listes ; `tierNote` seulement par l'administration de la plateforme (`AdminTeamDto`).

---

## 3. La limite de membres (offre Essentielle)

- **RG-10 — Ce qui compte.** Les membres actifs de l'équipe (`UserTeam` d'un compte non supprimé), quel que soit
  le rôle. Pour l'**envoi** d'une invitation, on y ajoute les invitations en cours non expirées, sauf celle dont la
  personne est déjà membre.
- **RG-11 — Les chemins contrôlés.**

  | Chemin | Règle | Code |
  |---|---|---|
  | Rejoindre une équipe ouverte | membres < 25 | `TeamMembershipService.joinTeam` |
  | Envoyer une invitation | membres + invitations en cours < 25 | `TeamInvitationService` |
  | Accepter une invitation | membres < 25 (une invitation envoyée sous la limite peut buter si d'autres sont entrés entre-temps) | `TeamMembershipService.addMemberFromInvitation` |
  | Ajouter un membre directement | membres < 25 | `TeamMembershipService` — réservé à l'administration de la plateforme depuis `SEC-43`, donc jamais refusé |
  | Rejoindre par le lien d'invitation de l'équipe | membres < 25, même si le lien a été créé par l'administration de la plateforme (`API-340`) | `TeamMembershipService.addMemberFromLink` |
  | Accepter une demande d'adhésion | membres < 25 ; refusée, la demande reste en attente. La demande elle-même est permise à une équipe complète et ne prend pas de place (`API-341`) | `TeamMembershipService.addMemberFromRequest` |

- **RG-12 — Le refus.** `409 TEAM_MEMBER_LIMIT_REACHED`, `details` : `limit`, `current`. Rien n'est créé.
- **RG-13 — Concurrence.** Les six chemins verrouillent la ligne `teams` (`select … for update`) avant de
  compter : deux arrivées simultanées sur une équipe à 24 n'en laissent passer qu'une.
- **RG-14 — Exemptions.** L'administration de la plateforme, et l'import biketeam. Une invitation envoyée par
  l'administration de la plateforme l'est aussi quand la personne invitée l'accepte (`API-225`).
- **RG-15 — Ce que les clients montrent.** « 24 / 25 membres » quand une limite existe ; l'invitation fermée à la
  limite ; « Rejoindre » remplacé par un message qui dit **pourquoi** (l'offre Essentielle) et qui contacter (une
  personne qui administre l'équipe ; pour elle, un lien vers le support). La page Membres affiche, au-dessus des demandes d'adhésion,
  les places restantes, et ferme « Accepter » à la limite (`API-341`).
  Le compteur de la page Membres ajoute les invitations en cours, comptées pour bloquer « Inviter » (`WEB-224`,
  `MOB-194`) ; site et mobile remplacent « Rejoindre » d'avance. L'acceptation par lien sur le site dit « Équipe complète », avec la limite, et
  rappelle que l'invitation reste valable (`WEB-223`).

---

## 4. Le quota du planificateur

### 4.1 Ce qui compte

- **RG-20 — Une unité : l'enregistrement d'un tracé dessiné.** Créer un parcours dont le tracé est dessiné compte
  1 ; chaque modification de ce tracé au planificateur compte 1 de plus. Un tracé est « dessiné » quand il n'y a
  pas de fichier GPX et qu'il y a des points ou un `PlannerState` dont `drawn()` est vrai : au moins un morceau
  routé ou dessiné, ou un morceau issu d'une proposition du générateur (`generated`). Un tracé dessiné puis
  **inversé** (« Inverser le sens », « Aller-retour » ; recalé par `POST /api/router/match`, `API-317`, ou, sans
  moteur ou en cas d'échec, par la géométrie seule) continue de compter : le client (`lib/plannerMatch.ts`, `WEB-350`)
  pose `generated` sur toute source inversée ou recalée qui contient un tronçon calculé par le planificateur —
  un morceau routé, ou une source déjà marquée (proposition du générateur, tracé déjà recalé) —, que le recalage ait
  réussi ou non ; un tracé fait seulement de fichiers importés ne compte pas, inversé ou non, et les lignes droites
  dessinées comptent déjà comme dessin. Un « aller-retour » dont l'aller finit sur un fichier importé joint les deux
  sources par un **raccord** (un morceau routé sans longueur ni dénivelé, entre deux jonctions au même endroit) :
  `PlannerState#drawn()` et le client (`isHop`) ne le comptent pas comme un dessin, de sorte qu'un aller-retour d'un
  fichier seul ne compte pas non plus. Pour le reste, le drapeau suffit.
- **RG-21 — Ce qui ne compte pas.** L'import ou le remplacement par un fichier GPX ; un renommage ; les points de
  parcours seuls ; le départ et l'allure ; un `PlannerState` fait seulement de morceaux importés ; une copie
  (dupliquer un parcours, `API-179` ; faire un aperçu depuis un parcours, `API-180` ; copier un aperçu, `API-197`) ;
  l'envoi vers les compteurs et le webhook ; un enregistrement refusé.
- **RG-22 — Supprimer ne rend rien.** Le journal n'a pas de lien vers le parcours : créer, supprimer, recréer compte
  deux fois.

### 4.2 Les deux quotas

- **RG-23 — Quota d'équipe (offre Essentielle).** 20 enregistrements par mois civil, **dans le fuseau de l'équipe**
  (`Team.timezone`), pour les parcours de l'équipe : création, modification, et promotion d'un aperçu dessiné des
  outils GPX vers l'équipe (qui compte encore, dans l'équipe d'arrivée). Une équipe Illimitée n'a pas de quota.
  Les plafonds valent **par équipe** : une personne qui crée une équipe de plus obtient 20 enregistrements de plus par
  mois (et 25 places). C'est accepté le 28 novembre 2026, sans limite par personne (`API-230`).
- **RG-24 — Quota personnel (outils GPX).** 10 enregistrements par mois civil **UTC** (`Crons.ZONE`) pour les
  aperçus dessinés des outils GPX (`/api/gpx-previews` : création depuis le planificateur, modification du tracé).
  Il est levé pour qui **organise ou administre** (rôle `ORGANIZER` ou `ADMIN`) au moins une équipe Illimitée
  **du domaine courant** (`UserTeamRepository.existsOrganizerMembershipInTier`) ; un simple membre (`MEMBER`) le
  garde, et une équipe Illimitée d'un autre domaine ne compte pas. Rejoindre d'un clic une équipe Illimitée ouverte
  ne lève donc rien : règle resserrée le 29 novembre 2026 (`BILL-13`), les équipes importées de biketeam étant
  Illimitées et ouvertes. Il ferme la voie de contournement « tracer dans les outils GPX puis promouvoir ».
- **RG-25 — La règle.** `enregistrements du mois < quota`, contrôlé avant le travail et de nouveau à l'inscription,
  qui se fait **dans la même transaction** que l'enregistrement, sous un verrou consultatif par équipe ou par
  personne (`pg_advisory_xact_lock`) : à 19/20, deux enregistrements simultanés n'en laissent passer qu'un.
- **RG-26 — Le refus.** `403 PLANNER_QUOTA_REACHED`, `details` : `scope` (`TEAM` | `PERSONAL`), `limit`,
  `current`, `resetsOn` (premier jour du mois suivant, dans le fuseau du quota) et `teamName` pour `TEAM`.
  `ROUTE_PLANNER_DISABLED` reste le refus du réglage du domaine (`Domain.enableGpxPlanner`, RG-5).
- **RG-27 — Exemption.** L'administration de la plateforme.

### 4.3 Le calcul d'itinéraire

- **RG-30 — Refusé à quota plein.** `POST /api/router` (Stadia comme moteur Pédalons, `API-217`) et
  `POST /api/router/match` (recalage d'une trace, `API-317`) sont refusés en
  `403 PLANNER_QUOTA_REACHED` dès que le quota est **atteint** : celui de l'équipe avec `teamSlug`, le quota
  personnel sans. Tant qu'il ne l'est pas, calculer sans enregistrer ne compte pas.
- **RG-31 — Plafond journalier, toutes offres.** 300 calculs par personne et par jour UTC, comptés en base
  (`router_daily_calls`, partagé entre répliques) ; au-delà, `429 ROUTING_DAILY_LIMIT_REACHED` avec `Retry-After`.
  Un calcul refusé par le quota n'entame pas ce plafond. `POST /api/router/match` prend **un seul point par
  requête**, quel que soit le nombre de lignes (1 à 8), et le prend même si la requête échoue ensuite (ligne
  illisible, moteur absent) : les droits et le plafond passent avant tout le reste, comme pour `/api/router`. Il ne
  se rabat jamais sur Stadia ; le client n'en envoie qu'un par geste (« Inverser le sens », « Aller-retour »), et aucun quand le
  moteur n'est pas offert (option `MATCH` de `GET /api/router/engines`) : le repli par la géométrie ne coûte rien. `import-gpx`, `elevation` et `engines` ne sont pas plafonnés (aucun fournisseur
  facturé).
- **RG-32 — Générateur et retouche.** `POST /api/teams/{t}/route-generator` et `…/routes/{slug}/retouch` ne
  calculent pas par un fournisseur facturé : hors plafond journalier, bornés par `RouteGeneratorGuard` (30 demandes
  par 15 minutes et par personne, en mémoire). Refusés en `403 PLANNER_QUOTA_REACHED` quand le quota de l'équipe
  est atteint, après les droits et avant cette fenêtre (`API-224`) ; générer ne compte rien, un parcours généré
  compte à son enregistrement (RG-20). Le `GET` de l'offre de retouche n'est pas gardé. Le décompte repose sur le
  drapeau `generated` envoyé par le client : enregistrer une proposition comme un fichier GPX ne compte pas, comme
  l'export-réimport d'un tracé dessiné (`API-127`) — accepté, puisqu'il faut du quota pour l'obtenir.

### 4.4 Le journal

- **RG-35 — Stockage.** `planner_saves` (`V90`) : une ligne par enregistrement compté (`domain_id`, `user_id`,
  `team_id` — null pour le quota personnel —, `saved_at`, `target_id` sans clé étrangère, pour le diagnostic).
- **RG-36 — Purge.** `PlannerQuotaCleanupScheduler`, chaque jour : les lignes de plus de 13 mois et les compteurs
  journaliers d'avant-hier. Idempotente, sûre sur plusieurs répliques.

### 4.5 Ce que les clients montrent

- **RG-40 — Pas de compteur.** Le planificateur n'affiche jamais « 12 / 20 ».
- **RG-41 — Points d'entrée fermés d'avance.** Quand le quota est **déjà** atteint (`used >= limit`) : « Tracer sur
  la carte » et « Générer » à la création d'un parcours d'équipe, « Ouvrir dans l'éditeur » du générateur et de la
  retouche, « Tracer » des outils GPX. L'import de GPX reste toujours ouvert.
- **RG-42 — Le refus en cours de route** (un autre membre a enregistré entre-temps, un autre onglet) : une fenêtre
  bloquante, sur le site comme dans l'app, quel que soit l'appel (enregistrement ou calcul). Elle dit **pourquoi**
  (l'offre Essentielle de l'équipe, ou aucune équipe en offre Illimitée), **quand le compteur repart**
  (`resetsOn`), que l'import de GPX reste possible, et comment lever la limite. Le planificateur ouvert n'est pas
  retiré sous la fenêtre (`BILL-12`).
- **RG-43 — Après un enregistrement ou un refus**, le quota affiché est relu.
  Le menu de création, le générateur et la retouche donnent la même raison complète, sur le site depuis `WEB-227`
  et sur le mobile depuis `MOB-194`. Sur le site, la fenêtre d'un refus `TEAM` renvoie une personne qui administre
  l'équipe vers la page d'aide (`WEB-227`).
- **RG-44 — Modifier un parcours à quota plein.** Le planificateur reste ouvert en modification d'un parcours
  tracé : les points de passage s'y éditent sans compter, un nouveau calcul est refusé par la fenêtre de RG-42
  (`WEB-226`). Seule la création est fermée d'avance (RG-41). Sur mobile, le quota personnel est relu à l'ouverture
  des outils GPX et au retour au premier plan, l'équipe à l'ouverture de la retouche (`MOB-195`).
- **RG-45 — Calcul HD dès l'enregistrement.** L'altitude HD, la surface et les arêtes d'un tracé enregistré
  se calculent en arrière-plan. Essentielle : environ 90 s après la dernière modification. Illimitée : le calcul
  démarre dès l'enregistrement ; de même pour un aperçu des outils GPX dont la personne organise ou administre
  une équipe Illimitée du domaine (pas pour un simple membre, comme RG-24). `PlanLimits.immediateTrackProcessing`
  est la seule porte (`API-236`).
- **RG-46 — Météo dès la publication.** Une sortie ou un voyage publié attend sa première prévision jusqu'à
  environ 6 min (passage du planificateur toutes les 5 min, puis récupération toutes les minutes). Illimitée : la
  météo est planifiée et récupérée dès que l'enregistrement est validé (création, modification, passage à publié,
  publication programmée, restauration), dès qu'un parcours utilisé change de tracé, est supprimé ou restauré,
  puis de nouveau après son écriture HD (RG-45), qui peut déplacer des points d'une bande d'altitude (`API-242`). De même pour un aperçu daté des outils GPX dont la personne organise ou administre une équipe
  Illimitée du domaine (pas pour un simple membre, comme RG-24) : récupération dès l'enregistrement, puis nouvelle
  planification après l'écriture HD de sa trace ; la planification d'un aperçu à l'enregistrement reste pour tout
  le monde. Le point de départ du formulaire d'une sortie est récupéré tout de
  suite pour toutes les offres (`API-239`). Pas d'annonce dans l'interface. `PlanLimits.immediateWeather` est la
  seule porte, distincte de `immediateTrackProcessing` pour que les deux avantages puissent se vendre séparément
  (`API-240`).
- **RG-47 — Météo des aperçus, toutes offres.** 50 enregistrements par personne et par jour UTC qui demandent de
  nouvelles cellules météo (création datée, date posée, tracé remplacé, départ dans les 7 jours), comptés en base ;
  au-delà, `429 PREVIEW_FORECAST_DAILY_LIMIT_REACHED` avec `Retry-After`, et le même enregistrement sans date passe.
  Les cellules des sorties et des voyages sont récupérées avant celles des seuls aperçus (`API-154`).
- **RG-48 — Recherche d'adresse, toutes offres.** 2 000 crédits par personne et par jour UTC, comptés en base
  (`geocode_daily_credits`) : 1 par recherche, 20 par position demandée, réponses en cache comprises, soit environ
  80 recherches suivies d'un choix. Au-delà, la position répond `429 GEOCODING_DAILY_LIMIT_REACHED` avec
  `Retry-After` et la recherche rend une liste vide. L'administration de la plateforme est exemptée. La barre de
  recherche des cartes du site, qui interroge Stadia Maps depuis le navigateur, n'est pas comptée (`API-313`).

---

## 5. Hors du champ des offres

Délibérément non limités, dans aucune offre : le nombre de sorties, de voyages, de publications, d'annonces, de
parcours importés et le stockage (`GpxLimits` suffit contre l'abus) ; l'export puis le réimport d'un tracé dessiné
(`API-127`, il ne coûte aucun calcul de plus) ; l'envoi vers les compteurs et le webhook ; une demande de
déblocage en libre-service et un essai limité dans le temps. Les raisons sont au §9 du plan de `BILL-10`.

Les applis Karoo et Garmin n'ont aucun point de contact avec les offres.
