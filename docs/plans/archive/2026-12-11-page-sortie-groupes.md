# Page d'une sortie : choisir un groupe sans changer de page

Plan du 2026-12-11. Ledger `WEB-310` (site), `MOB-244` (app, codée le 2026-12-12). Maquette cliquable :
https://claude.ai/artifact/JYUfgHZugMVHm8UbNcjTd9 (noms, tracés et prévisions inventés, thème clair seul).

**État au 2026-12-19 : archivé le 2026-12-19, reste suivi au ledger `WEB-310`.** Les quatre lots sont livrés sur
`develop` (contrat inchangé), e2e verts, recette au navigateur et au téléphone faite le 2026-12-12 ; l'app est livrée
(`MOB-244`, puis `MOB-245` pour le calque qui choisit son groupe sur « Tous » et la couleur du tracé dans la pastille).
Seule reste la recette en production (`WEB-310`).

## 1. Constat

Sur une sortie à plusieurs groupes, le profil, les calques (Pente, Revêtement, Météo, Difficulté), la météo du
parcours et les personnes inscrites d'un groupe sont sur une autre page, `RideGroupPage`. Comparer deux groupes
demande des allers-retours, et la carte se recharge à chaque fois.

## 2. Décisions du 2026-12-11

| Sujet | Décision |
|---|---|
| Forme | Une barre « Tous » puis un bouton par groupe, collée en haut pendant le défilement |
| Adresse d'un groupe | Inchangée (`…/groupes/{groupId}`) : elle ouvre la page de la sortie sur ce groupe |
| Calques | Pour toute personne qui lit la sortie, avec ou sans inscription. **Revient sur `WEB-178`** |
| Météo du parcours | Sur la page de la sortie, pour le groupe choisi. **Revient sur `WEB-77`** |
| Arrivée | Le groupe où l'on participe ; sinon « Tous » |
| Périmètre | Le site, grand écran et téléphone. Ni contrat d'API, ni backend, ni app — l'app a suivi le 2026-12-12 (`MOB-244`) : même barre et même arrivée, la vue est un état de la page (le retour la quitte), sans tableau comparatif ni « Rejoindre » collé en bas |

Écartés : la carte de groupe qui se déplie (sur téléphone, la carte sort de l'écran quand on lit les calques) et le
panneau par-dessus (il cache les autres groupes).

## 3. Règles

**Adresse**
- `rideGroup` et `ride` montent le même composant. Choisir un groupe navigue vers son adresse ; la page d'un groupe
  garde son titre d'onglet, son aperçu de partage et son lien vers l'app.
- Depuis la sortie, le premier choix empile une entrée d'historique ; passer d'un groupe à l'autre la remplace. Le bouton
  retour ramène donc à la sortie, pas au groupe précédent.
- `/sorties/{sortie}` ouvre le groupe de la personne, sans changer l'adresse. « Tous » y est alors `?vue=tous`, sans
  quoi une personne inscrite ne pourrait pas y rester.
- `?color=` suit d'un groupe à l'autre ; `?q` et `?p` (personnes inscrites) sont remis à zéro.
- Rejoindre, changer de groupe ou quitter ne déplace pas la vue.
- Zéro ou un groupe : rien ne change (`WEB-79`), pas de barre, et l'adresse du groupe redirige toujours.
- Un groupe supprimé : « Tous », avec un message au-dessus, au lieu d'une page vide.

**Contenu**

| | Tous | Un groupe |
|---|---|---|
| Colonne | Les cartes de groupe, le sien en premier | Départ, chiffres, capitaine s'il y en a, inscription |
| Carte | Tous les tracés, leur couleur | Son tracé au calque choisi, les autres parcours masqués (à cocher dans la légende, en bleu neutre), le profil |
| Interrupteur | Parcours + les calques ; un calque choisit son groupe, sinon le premier qui a un parcours | Les calques que ce groupe peut offrir, Pente par défaut |
| Météo (`#meteo`) | Un tableau, une ligne par groupe ; un clic sur un groupe ouvre ce groupe et descend sur sa « Météo du parcours » ; sur téléphone, les lignes météo des cartes suffisent | La section complète, point partagé avec la carte (`WEB-117`) |
| Personnes inscrites | Toute la sortie | Le groupe |
| « GPS » | Dans l'en-tête : le groupe où l'on participe, comme avant | À côté du nom du groupe choisi |
| Consignes | En haut de la colonne | Sous les chiffres du groupe |

- Choisir un groupe ou « Tous » fait défiler jusqu'à la barre si on est plus haut ; plus bas, passer d'un groupe à l'autre
  ne bouge rien, entrer dans « Tous » ou en sortir y ramène.
- La barre met le groupe de la personne juste après « Tous ». Sur grand écran, elle prend plusieurs lignes au besoin (trois
  au plus).
- Légende : le groupe choisi nommé au-dessus des couleurs, les « Autres parcours » dessous.
- Téléphone : la barre passe sous l'en-tête et défile ; le groupe choisi reste visible. « Rejoindre » ou « Changer
  pour… » est collé en bas de l'écran quand un groupe est choisi, et n'est alors nulle part ailleurs.
- Un seul bouton plein par carte, jamais de confirmation, aucun nom pour une personne non membre (`API-144`).
- La barre est un groupe de liens (`aria-current`) : clic du milieu et partage marchent, et le rendu serveur aussi.

## 4. Points durs

1. **La carte ne doit pas se recharger.** Elle est faite de deux composants : `RoutesMapView` (plusieurs tracés) et
   `RouteMapPanel` (un seul). Passer de l'un à l'autre recrée MapLibre. À faire : donner à `RoutesMapView`
   un tracé choisi et son calque (elle sait déjà le vent et le bleu neutre ; il lui manque Pente et Revêtement), et ne
   garder `RouteMapPanel` que pour la sortie solo et les étapes.
2. **Deux routes, un composant.** Vérifier d'abord que le routeur ne démonte pas la page entre les deux adresses. S'il
   la démonte, remonter la carte dans une route parente.
3. **Le rendu serveur ignore parfois l'inscription.** La page rendue pour une personne anonyme est « Tous » ; le passage
   à son groupe après hydratation ne doit pas faire sauter la page. Préchargement : réunir `prefetchRideDetail` et
   `prefetchRideGroup`.
4. **`ChildDetailShell` sert aussi aux étapes de voyage** (`StageDetailPage`) : il reste. *(Dépassé : la page d'un voyage a suivi le
   même modèle, `WEB-329` ; `ChildDetailShell` et `StageDetailPage` ont été supprimés.)*
5. Le plein écran d'un groupe (`rideGroupMap`) garde son adresse ; son retour mène au groupe.

## 5. Lots

Chaque lot se livre seul, tests unitaires verts.

| Lot | Contenu |
|---|---|
| 1. Socle | Points durs 2 et 3, barre, colonne du groupe, adresses et historique ; la carte, encore les deux composants d'aujourd'hui |
| 2. Carte | Point dur 1 : une seule carte, calques ouverts à tous, profil, plein écran |
| 3. Météo et téléphone | Tableau comparatif, section du groupe, barre défilante, bouton collé en bas |
| 4. Fin | `RideGroupPage` supprimée, e2e, textes : page d'aide « Rejoindre une sortie » et ses captures, page Fonctionnalités (`GroupPageVisual`), `WEB-77` et `WEB-178` mis à jour. **Codé** : e2e `ride-groups` (nouveau), `routes-render`, `flow-rides`, `weather`, scénario d'aide `join-ride` ; recette au navigateur et au téléphone faite le 2026-12-12, reste la production (`WEB-310`) |

Tests à reprendre : `RideGroupPage.test.tsx`, `RideDetailPage.test.tsx`, `RideOverviewMap.test.tsx`,
`RideGroupCard.test.tsx` ; e2e `routes-render` (l'écran `rideGroup` attend le titre « Groupe A »), `rides`,
`flow-routes`, `pinned-host`. Nouvel e2e : choisir un groupe, changer, revenir en arrière, avec la même carte à l'écran. *(Fait :
`ride-groups.e2e.ts`.)*

## 6. Recette

Grand écran et téléphone, clair et sombre : sortie à trois groupes sur deux parcours ; une personne inscrite, une membre
sans inscription, une anonyme ; sortie solo ; groupe sans parcours ; sortie sans prévision ; étape de voyage.
