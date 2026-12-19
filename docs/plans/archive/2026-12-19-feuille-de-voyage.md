# Créer et modifier un voyage : la feuille de voyage

Écrit le 19 décembre 2026. **État : arbitré le 19 décembre 2026 (§8) ; les lots A (`WEB-360`, `WEB-361`), B (`WEB-362`, `API-301`) et C (`WEB-363`, `API-300`) et `API-264` livrés le même jour, plan archivé ; `MOB-281`, les mêmes dates dans l'app, livrée ensuite le même jour.** Périmètre : le formulaire
de voyage du site (`frontend/`), avec ce que le backend doit offrir pour les lots B et C. L'application
mobile est hors périmètre, sauf la règle de dates (§5), qu'elle doit partager (`MOB-281`).

Ledger : `WEB-360`, `WEB-361` (lot A), `WEB-362` (lot B), `WEB-363` (lot C), `API-300`, `API-301`,
`MOB-281` ; `API-264` (ouverte avant ce plan) y trouve une réponse proposée (§5.2).

Marques : **(lu)** relu dans le code le 19 décembre 2026 ; **(supposé)** à vérifier avant de s'appuyer
dessus ; **[proposé]** choix de cette note, arbitré depuis au §8 quand il y figure. La mise en page du §4 est dessinée dans la
[maquette du 19 décembre 2026](https://claude.ai/artifact/Sk1HR2n22FPxAtFcFEnNrp) (quatre écrans), validée le même jour.

Ce document répond à une question : *comment l'éditeur de voyage peut-il s'aligner sur la
[feuille de sortie](2026-12-01-feuille-de-sortie.md) sans perdre ce qui fait un voyage ?*

---

## 1. En une page

- L'éditeur de voyage est resté à l'état d'avant la feuille de sortie : des onglets, un sélecteur de
  parcours sans contexte suivi d'un formulaire de parcours, un seul « Enregistrer », aucune question
  quand on quitte la page avec du travail non enregistré.
- Un voyage n'est pas une sortie. **Une étape égale un jour et un parcours** ; les étapes se suivent.
  Rien de ce qui organise plusieurs groupes autour d'une même boucle ne se transpose (§3).
- Proposition : **la feuille de voyage**. Une page sans onglets, trois blocs (« Quand », « Étapes »,
  « L'annonce »), un bloc par étape : l'étape à gauche, son parcours à droite.
- Le voyage a une règle que la sortie n'a pas : **ses dates forment une suite**. La feuille la tient
  de deux façons (§5). Changer le départ du voyage décale toutes les étapes. Et la feuille dit ce qui
  ne se suit pas (une étape avant la précédente, deux étapes le même jour, un départ qui n'est pas
  celui de la première étape), sans jamais bloquer.
- Trois lots. Le lot A est du site seul et porte l'essentiel du gain. Les lots B (parcours) et C
  (enregistrement continu) demandent chacun un petit changement de contrat.

## 2. Le constat

`frontend/src/components/trip/TripEditor.tsx` (732 lignes, un composant, aucun test) **(lu)** :

| | Voyage aujourd'hui | Feuille de sortie |
|---|---|---|
| Structure | onglets « Détails » + un par étape + « Ajouter une étape », colonne étroite | une page, trois blocs |
| Choisir un parcours | `RoutePickerModal` sans contexte, puis `CreateRouteModal` (un formulaire de parcours) | un panneau qui connaît départ, arrivée, jour, vent ; création sans formulaire |
| Aperçu du parcours | nom, distance, D+ (`RoutePreviewCompact`) | carte large, actions rapides, constat d'arrivée |
| Enregistrement | un « Enregistrer » ; statut en boutons radio Brouillon / Publié / Annulé | brouillon enregistré au fil de l'eau, « Publier » |
| Quitter sans enregistrer | aucune question (pas de `useLeaveGuard`) | garde de sortie |
| Deux personnes en même temps | la dernière écrase l'autre : `TripDto` n'a pas de `version` | `expectedVersion`, « modifiée ailleurs » |
| Dates | chaque date se règle à part ; changer le départ ne touche aucune étape | sans objet : un groupe n'a pas de jour à lui |

Sur les dates, relevé du 19 décembre 2026 **(lu)** :

- `Trip.dateTime` et la date de chaque étape sont **des champs indépendants**. Ni le site, ni l'app,
  ni le backend ne les relient : aucun contrôle d'ordre, d'étape avant le départ, de deux étapes le
  même jour (`TripService`, `TripRequest` et `StageRequest` sans contrainte ; `TripEditor` et
  `trip_editor_page.dart` ne font qu'un `setFieldValue`).
- Ce qui existe : une étape ajoutée prend J+1 à la même heure que la dernière ; deux étapes
  réordonnées échangent leurs dates (`WEB-71`, `MOB-163`). Les deux clients font pareil.
- L'ordre des étapes est **celui de la liste envoyée** (`TripStage.sortOrder`), jamais celui des
  dates. La barre d'étapes de la page du voyage numérote dans cet ordre et date chaque étape à part.
- Le « Départ » de la page du voyage, l'événement du calendrier et le tri de l'agenda lisent
  `Trip.dateTime`. La fin du voyage, elle, est la plus tardive des fins d'étapes
  (`PublicationEndCalculator`). Un voyage dont les étapes commencent avant son départ a donc une page
  et un calendrier qui se contredisent : c'est `API-264`, vu en production le 9 décembre 2026.
- Le fuseau du voyage est celui de sa première étape (`TripService#tripZone`) : réordonner les étapes
  peut changer l'instant du départ.

## 3. Ce qui se transpose, et ce qui reste propre au voyage

| De la feuille de sortie | Pour le voyage |
|---|---|
| Une page, trois blocs, sans onglets | **oui** (lot A) |
| Le bloc « groupes à gauche, parcours à droite » | **oui**, toujours une étape par bloc ; écrit à part plutôt que `RideSheetBlock` paramétré |
| Garde de sortie (`useLeaveGuard`) | **oui** (lot A), le hook est déjà commun |
| Statut hors du formulaire (« Publier » au pied, annuler depuis la page) | **oui** : la page du voyage a déjà le menu (`usePublicationStatusActions`) |
| Panneau de choix de parcours, création sans formulaire | **oui**, par étape (lot B) |
| Constat d'arrivée, « Recaler l'arrivée » | **oui**, par étape, plus un constat propre : la continuité (§4.3) |
| Enregistrement continu, version, « modifiée ailleurs » | **oui** (lot C) |
| Blocs de groupes partageant un parcours, « Même parcours que », variantes, filiation, « Changer pour les N groupes », recalage en série | **non** : une étape, un parcours |
| Écran « Sur quelle base », modèles, « refaire » | **non** : un voyage ne se répète pas |
| Dernières arrivées de l'équipe | **non** ; le départ d'une étape se préremplit depuis l'arrivée de la précédente |
| Capitaine, places, pratique par groupe | **non** : `StageRequest` n'en porte pas |
| Vent du jour présélectionné | **rarement** : un voyage se prépare avant toute prévision ; le filtre reste, vide |

Reste propre au voyage, à ne pas perdre :

- **le parcours d'ensemble** (`TripRequest.routeSlug`), que la sortie a perdu (`API-245`) et qui sert
  encore à un voyage sans étape ;
- **le fuseau par étape**, hérité en chaîne (lieu de départ, parcours, étape précédente, parcours du
  voyage, équipe), et la mention « heure de … » sur chaque date ;
- **un texte riche par étape** ;
- **un voyage sans étape reste possible [proposé]** : la feuille de sortie impose un groupe, la
  feuille de voyage n'impose pas d'étape, parce que le backend et les voyages importés en comptent.

## 4. La feuille

### 4.1 Trois blocs

1. **Quand** : le nom, l'adresse (slug) en modification, **le départ du voyage** (§5.1), le parcours
   d'ensemble, replié tant qu'il est vide.
2. **Étapes** : un bloc par étape, dans l'ordre du voyage, puis « Ajouter une étape ».
3. **L'annonce** : le texte du voyage, les étiquettes, la visibilité, la publication programmée d'un
   brouillon.

Le statut quitte le formulaire **[proposé]** : « Créer le voyage » garde un brouillon, « Publier »
est le bouton plein du pied ; annuler et rétablir restent dans le menu de la page du voyage, où ils
sont déjà. Au lot A le pied garde un enregistrement à la demande (« Enregistrer le brouillon »,
« Publier ») ; l'enregistrement continu est le lot C.

### 4.2 Le bloc d'une étape

À gauche : le numéro, le nom, le jour et l'heure avec sa mention de fuseau, le lieu de départ et le
lieu d'arrivée, la vitesse, le texte de l'étape (replié s'il est vide), monter, descendre, retirer.
À droite : le parcours en carte large (`RoutePreviewCard`) avec ses actions rapides, ou « Pas encore
de parcours » et le moyen d'en choisir un. Entre deux blocs, une ligne discrète porte ce qui les relie :
le constat de continuité (§4.3) et les constats de dates (§5.3).

Au lot A, « choisir un parcours » ouvre encore `RoutePickerModal`, auquel le lot donne le contexte de
l'étape (son départ) ; le panneau de la feuille de sortie arrive au lot B.

### 4.3 La continuité, le constat d'arrivée du voyage

Deux aides, aucune n'écrit à la place de la personne :

- **le départ d'une étape ajoutée est l'arrivée de la précédente**, prérempli, modifiable ;
- **un constat entre deux étapes**, calculé sur les traces et les lieux, sans moteur : « L'étape 3
  repart à 12 km de l'arrivée de l'étape 2 ». Comme le constat d'arrivée de la sortie, ce n'est pas
  une erreur (un transfert en train est un voyage ordinaire) et il ne bloque rien. Seuil : celui de
  la sortie, `ROUTE_GAP_THRESHOLD_M` (`lib/rideRouteGap.ts`).

Par étape, le constat d'arrivée de la sortie se reprend tel quel (`finishVerdict`) : « Finit à 2,4 km
du lieu d'arrivée », avec « Recaler l'arrivée » au lot B.

## 5. Les dates

### 5.1 Le départ du voyage décale les étapes

Aujourd'hui, reporter un voyage d'une semaine demande de rouvrir chaque étape. **[proposé]** :

- **D1. Changer le jour du départ décale toutes les étapes du même nombre de jours.** Chaque étape
  garde son heure. Le décalage se compte en jours de calendrier sur l'heure murale
  (`addDaysToWallTime`), jamais en millisecondes : ni un changement d'heure ni le fuseau du
  navigateur ne le déplacent (`WEB-71`).
- **D2. Changer l'heure du départ ne change que l'heure de la première étape.** Les autres étapes ont
  leur propre heure de départ.
- **D3. La feuille dit ce qu'elle vient de faire et le laisse défaire** : sous le champ, « Les
  5 étapes ont été décalées de 7 jours. Annuler ». Un décalage est un geste de la personne, pas un
  automatisme silencieux (même principe que le §4.7 de la feuille de sortie).
- **D4. Changer la date d'une étape dans son bloc ne change que cette étape.** Si elle devient la
  plus tôt, le départ du voyage la suit (D5) ; les autres ne bougent pas.
- **D5. Le départ du voyage n'est pas saisi à part quand il y a des étapes : c'est celui de l'étape
  la plus tôt**, exprimé dans le fuseau du voyage. La feuille montre un seul champ « Départ du
  voyage » ; à l'enregistrement elle écrit `TripRequest.dateTime` depuis les étapes. Sans étape, le
  champ est la date du voyage, seule.
- **D6. Ajouter et réordonner ne changent pas** : J+1 à la même heure, échange des dates.
- **D7. Retirer une étape ne rapproche pas les suivantes.** Le jour sans étape est constaté (§5.3) ;
  c'est souvent un jour de repos voulu.

### 5.2 `API-264` : la même règle côté serveur

D5 ferme `API-264` pour le site seulement : l'app et tout autre client écrivent toujours deux dates
libres. Des deux issues que l'entrée laisse à trancher, ce plan recommande **[proposé]** la seconde :
**le backend fait suivre au départ du voyage la date de sa première étape vivante la plus tôt**, à la
création comme au PUT, plutôt que de refuser. Raisons : un refus casserait l'app tant qu'elle n'a pas
la règle, et les voyages importés (biketeam, Strava) sont enregistrés tels quels, avertissement
compris (`BiketeamLiveMigrationTest`). Arbitré le 19 décembre 2026 (§8, A2) : le départ suit. Le lot A n'en dépend pas.

### 5.3 Les constats sur les dates

Calculés à chaque changement, affichés là où ils portent, **jamais bloquants [proposé]** : un
brouillon s'enregistre et un voyage se publie avec. Le pied de la feuille les compte (« 1 étape n'est
pas dans l'ordre des dates »), comme il compte les groupes sans parcours d'une sortie.

| # | Constat | Où | Ce que la feuille offre |
|---|---|---|---|
| C1 | **Une étape part avant la précédente** (comparaison d'instants, chaque étape dans son fuseau) | entre les deux blocs, ton d'avertissement | « Remettre les étapes dans l'ordre des dates » : un tri par date, stable, qui garde les ids ; et le J+1 habituel reste à la main |
| C2 | **Deux étapes le même jour** (jour de calendrier, chacune dans son fuseau) | entre les deux blocs, ton neutre | rien : une étape du matin et une du soir existent |
| C3 | **Des jours sans étape** entre deux étapes | entre les deux blocs, ton neutre (« 1 jour sans étape ») | rien : jour de repos |
| C4 | **Le départ enregistré n'est pas celui de la première étape** (voyage ouvert en modification, écrit avant D5 ou par un autre client) | sous le champ « Départ du voyage » | « Partir de la première étape (sam. 12) ». La feuille ne corrige rien à l'ouverture : un formulaire qui se modifie seul paraîtrait non enregistré |
| C5 | **Une étape part avant la fin estimée de la précédente** | hors périmètre | le site ne calcule pas les fins d'étapes ; à reprendre si `TripStageDto` les expose **(supposé)** |

Hors périmètre aussi : une date passée (les voyages importés le sont tous) et une publication
programmée après le départ, que la feuille de sortie ne signale pas non plus.

### 5.4 Un module, des cas numérotés

Toute la règle vit dans un module pur, `frontend/src/pages/trip/tripDates.ts`, sans React : le
décalage, le départ déduit, les constats, le tri. `wallTime.ts` n'a aujourd'hui ni comparaison ni
écart en jours **(lu)** : le module ajoute ce qu'il lui faut (l'écart en jours de calendrier entre
deux heures murales). Ses cas sont écrits une fois, ici, et repris tels quels par l'app (`MOB-281`),
comme l'algorithme des montées l'a été :

1. Départ reculé de 3 jours : chaque étape recule de 3 jours et garde son heure.
2. Départ décalé par-dessus un changement d'heure : les heures murales ne bougent pas.
3. Heure du départ changée seule : seule la première étape change.
4. Voyage sans étape : seule la date du voyage change.
5. « Annuler » après un décalage : toutes les dates reviennent, à la minute.
6. Étape 2 datée avant l'étape 1 : C1 sur l'étape 2, pas sur l'étape 1.
7. Deux étapes le même jour, dans l'ordre : C2, pas C1.
8. Étape le lundi, la suivante le jeudi : C3, « 2 jours sans étape ».
9. Étape à Tokyo à 08:00, la suivante à Paris le même jour à 07:00 : dans l'ordre (Tokyo est en
   avance), C2 sur le jour de calendrier.
10. Voyage chargé avec un départ le lundi et une première étape le samedi : C4.
11. Tri par date : les ids, les textes et les parcours suivent leur étape ; deux étapes à la même
    minute gardent leur ordre.
12. Départ déduit : trois étapes dont la deuxième est la plus tôt, le départ écrit est le sien, dans
    le fuseau de la première de la liste.
13. Réordonner deux étapes cohérentes : elles échangent leurs dates, aucun constat n'apparaît.

## 6. Les lots

| Lot | Contenu | Contrat | Ledger |
|---|---|---|---|
| A | La page sans onglets, le bloc d'étape, la garde de sortie, le statut hors formulaire, la continuité (§4) ; les dates (§5) | inchangé | `WEB-360`, `WEB-361` |
| B | Le panneau de choix par étape, la création sans formulaire, « Recaler l'arrivée », la question au retrait | `API-301` (question au retrait seulement) | `WEB-362` |
| C | Le brouillon enregistré au fil de l'eau, « Publier », « modifiée ailleurs » | `API-300` | `WEB-363` |

`WEB-361` peut se livrer avant `WEB-360`, dans l'éditeur à onglets : le module de dates ne dépend pas
de la mise en page, et c'est lui que la demande du 19 décembre vise d'abord. L'ordre B puis C est
**[proposé]** : un voyage se prépare en une ou deux séances, l'enregistrement continu y vaut moins
que pour une sortie de chaque semaine.

### 6.1 Lot B : ce qui est couplé à la sortie

`useSheetRouteActions`, `useSheetRouteCreation`, `useSheetRouteRelease` et `RouteChoicePanel` (par
`SheetRouteCore`) prennent un formulaire de `RideRequest`, écrivent `groups.${i}.routeSlug` et nomment
le parcours « {sortie} – {groupes} » **(lu)**. Le programme de sorties a contourné ce couplage en ne
reprenant que les briques feuilles (`RouteFilters`, `SheetRouteRow`, `sheetRoutes`,
`useDistanceChoice`) dans un panneau à lui (`ProgrammeRoutePanel`). Un troisième panneau copié serait
un de trop : le lot commence par extraire **une cible** (qui reçoit le parcours, son contexte de
départ, d'arrivée et de jour, comment le nommer) que la sortie, le programme et le voyage partagent,
la feuille de sortie devant rester verte sans changer de comportement.

Pour une étape : le départ est son lieu de départ, sinon l'arrivée de la précédente ; l'arrivée son
lieu d'arrivée ; le jour le sien ; pas de pratique (le panneau la fait choisir pour le générateur) ;
le nom « {voyage} – {étape} ». Le générateur propose de A à B ; la section « Même parcours que » n'existe pas.

La question « Garder ce parcours ? » au retrait d'un parcours fait pour le voyage demande que le
backend sache qu'il l'a été (`API-301`). Sans elle, le lot B se livre quand même : un parcours retiré
reste dans la banque, comme aujourd'hui.

### 6.2 Lot C : ce qui manque

- `TripDto.version` et `TripRequest.expectedVersion` (`API-300`) : sans eux, un enregistrement toutes
  les deux secondes écrase en silence celui de quelqu'un d'autre.
- **Les ids des étapes créées reviennent dans le formulaire** après chaque enregistrement
  (l'équivalent de `carryGroupIds`) : une étape sans `id` est recréée à chaque PUT, avec un nouveau
  slug, et l'ancienne passe en suppression douce avec ses commentaires **(lu)**.
- `useRideAutosave`, `rideAutosave.ts` et `RideSheetFooter` sont génériques dans leur mécanisme et
  typés sur la sortie : à paramétrer (requête, signature, champs manquants), pas à copier.

## 7. Ce que le lot A défait

- **Les e2e** `frontend/e2e/flow-trips.e2e.ts` reposent sur les onglets (`/Étape 1$/`, « Ajouter une
  étape », `tabpanel`) et sur les boutons radio « Publié » / « Brouillon » : à réécrire avec le lot.
  `trip-stages.e2e.ts` ne touche que la page du voyage.
- **Le centre d'aide** : `organize-trip.{fr,en}.md` parle d'onglets et d'un « Statut » dans le
  formulaire ; le script `frontend/e2e/help/organize-trip.help.ts` et les captures
  `organize-trip-{form,stage}.site.*` sont à reprendre (jamais à la main).
- **Le préchargement** (`tripFormData.ts`) : une page sans onglets peint toutes les étapes d'un coup ;
  l'audit de `e2e/routes-render.e2e.ts` dira ce qui manque.
- **L'app** garde son éditeur : jusqu'à `MOB-281`, un voyage décalé depuis l'app ne décale pas ses
  étapes. `MOB-231` (trois restes de l'éditeur de l'app) est sans rapport et reste ouverte.

## 8. Arbitrages du 19 décembre 2026

| # | Question | Décision |
|---|---|---|
| A1 | Le départ d'un voyage qui a des étapes | **Un seul champ, déduit des étapes** (D5) : changer son jour décale les étapes, la date du voyage est écrite depuis l'étape la plus tôt |
| A2 | `API-264` | **Le backend fait suivre le départ** à la première étape la plus tôt (§5.2) ; il ne refuse rien |
| A3 | « Publier » avec une étape hors de l'ordre des dates | **Publie sans demander** : le constat reste affiché et compté au pied (§5.3) |
| A4 | Le statut | **Hors du formulaire, comme la sortie** (§4.1) : la création garde un brouillon, « Publier » au pied, annuler depuis la page du voyage |
| A5 | Un voyage sans étape | **Reste possible** dans la feuille (§3) |
| A6 | La suite du lot A | **B puis C** (§6) |
| A7 | Une maquette | **Oui, avant de coder `WEB-360`**, au design system Pédalons (feuille, bloc d'étape, constats de dates) |
| A8 | Le premier pas | **Les dates d'abord** : `WEB-361` dans l'éditeur à onglets actuel, puis `WEB-360` |
