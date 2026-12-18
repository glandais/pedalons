# Centre d'aide : relecture des quinze pages du lot 5 contre le code

Ledger `WEB-289`. Code lu : `46508ec3a` (site, app, serveur, configuration), le 2026-12-17. Les numéros de ligne des pages
valent avant comme après les corrections : aucune ligne n'a été ajoutée ni retirée.

**Suites, le 2026-12-18** : les douze questions, les 24 écarts de vocabulaire et les défauts ci-dessous sont traités ou suivis
dans le ledger (`WEB-289`, `WEB-348`, `WEB-349`, `MOB-278`, `API-254`, `API-267`, `API-292`, `API-293`). Ce texte reste le relevé du 17 décembre.

## Résultat

- Les quinze pages ont été relues en français et en anglais. Treize sont corrigées, dans 78 passages (32 en français, 46 en
  anglais). `install-app` et `organize-trip` n'avaient pas d'erreur.
- Les erreurs qui trompaient le plus : qui est prévenu d'un changement de sortie (`edit-ride`), le moment où un brouillon
  est créé (`create-ride`), qui peut signaler (`handle-report`), ce que cache « Publier au nom de… » (`write-post`).
- Les tests des pages d'aide passent (261). Rien n'a été vu à l'écran : toutes les preuves viennent de la lecture du code.
- `find-route` ne parle toujours pas du détail d'une montée dans l'app : il attend une version publiée (`MOB-264`).

Les corrections (avant, après, preuve) et les affirmations vérifiées sont dans l'annexe, page par page :
[`2026-12-17-centre-d-aide-relecture-lot-5-preuves.md`](2026-12-17-centre-d-aide-relecture-lot-5-preuves.md).

## À lire par une personne

Le reste des pages peut se lire vite. Ces douze passages demandent un choix.

| Page, ligne | Question |
|---|---|
| `edit-ride` l.20 | Une sortie rétablie n'est pas annoncée une seconde fois, et une seconde annulation ne prévient personne non plus. La page dit maintenant la première moitié. Est-ce le comportement voulu ? Sinon, c'est le code qu'il faut changer. |
| `calendar` l.7 | Le site au format téléphone n'affiche que le mois, sans flèches ni **Aujourd'hui**. Lu dans la bibliothèque d'agenda ; à voir une fois sur un téléphone. |
| `places-tags-pages` l.45 | « Faites glisser une page sur le site » : aucun code tactile trouvé. Faut-il écrire « sur ordinateur » ? |
| `places-tags-pages` l.19 | La base semble refuser de supprimer un lieu déjà utilisé par une sortie (voir les défauts). La page ne le dit pas. Corriger le code, ou prévenir dans l'aide ? |
| `places-tags-pages` l.40 | Dans une équipe privée, **Public** veut dire « lisible par lien seulement ». `write-post` le dit, pas cette page. L'ajouter ? |
| `ads` l.34 | Une annonce supprimée n'est dans aucune liste, même pour le rôle Administrateur : il faut son lien pour la restaurer. Le dire, ou changer la liste ? |
| `join-trip` l.19 | Le paragraphe sur la carte suit une phrase sur l'app, mais ne décrit que le site. Ajouter « Sur le site » ? |
| `ride-weather` l.35 | Dans l'app, sous **Tous**, le mode **Météo** ne colore que le groupe où l'on est inscrit. « Comme sur le site » suffit-il ? |
| `retouch-route` l.14 | « Un peu plus d'une fois sur deux » vient d'une mesure que le code ne contient pas. Le chiffre est-il encore bon ? |
| `retouch-route` l.51 | Si l'arrivée est hors de la carte couverte, la poser « un peu plus loin » n'aide pas. Séparer les deux cas ? |
| `organize-trip` l.29 | La page ne dit pas qui est prévenu : l'équipe à la première publication, les personnes inscrites à l'annulation, personne pour un changement de date ou d'étape. L'ajouter ? |
| `ride-templates` l.19 | L'onglet **Programme** crée plusieurs sorties depuis un modèle. Seul son nom est cité, dans `places-tags-pages`. Attendre ses prochains lots (`WEB-254`) ou l'ajouter ? |

## Vocabulaire : écarts entre le site et l'app

Aucun libellé n'a été modifié. Les clés, lignes et écrans de chaque libellé sont dans l'annexe « Vocabulaire ».

| Sujet | Site | App | Recommandation |
|---|---|---|---|
| Rouvrir une sortie ou un voyage annulé | Restaurer la sortie / le voyage, qui donne un **brouillon** | Rétablir, qui **publie** aussitôt | **À traiter en premier.** « Rétablir » des deux côtés, « Restaurer » étant gardé pour les suppressions. Choisir aussi un seul effet : le brouillon, qui laisse vérifier avant de remettre en ligne. |
| Rouvrir une publication annulée | Réactiver | Rétablir | « Rétablir » des deux côtés. |
| Valider un nouveau lieu | Créer | Ajouter | « Créer » : le lexique écarte « Ajouter » pour les créations depuis une liste, et le titre du formulaire est « Créer un lieu ». |
| Ouvrir le formulaire d'une annonce | Créer une annonce | Créer à l'écran ; Publier une annonce au lecteur d'écran et sur une liste vide | « Créer une annonce » : le lexique le fixe, et le formulaire de l'app porte déjà ce titre. |
| Valider une nouvelle annonce | Créer l'annonce | Publier l'annonce | « Créer l'annonce » : avec le statut **Brouillon**, « Publier » serait faux. |
| Webhook en cours d'envoi | En cours | Envoi... | Retirer le libellé : cet état n'est jamais enregistré, donc jamais affiché. |
| Tri des parcours par date | Date de modification | Date | « Date de modification » : « Date » ne dit pas laquelle. |
| Enregistrer (anglais) | Save changes | Save | « Save » des deux côtés : plus court, et juste aussi pour un nouvel élément. |
| Dernier envoi du webhook (anglais) | Last delivery: | Last attempt | « Last delivery » : il traduit « Dernier envoi », et le tableau de bord de l'app l'emploie déjà. |
| Supprimer le webhook (anglais) | Remove webhook | Delete the webhook | « Delete the webhook » : même verbe que les autres suppressions. |
| Créer un voyage (anglais) | Create Trip | Create trip | « Create trip » : majuscule initiale seule, comme en français. À faire pour tous les boutons anglais du site à la fois. |
| Répondre à une annonce (anglais) | Contact the seller | Contact the seller | « Reply to the ad » des deux côtés : une annonce peut être une recherche ou une location, et le lexique écarte « vendeur ». |
| Coût d'une proposition | « Proposer ou tracer compte 1… » | Sans équivalent | Corriger le texte du site : seul l'enregistrement compte, proposer ne consomme rien. La page `plans` est juste. Par exemple : « Garder un parcours proposé ou tracé compte 1… ». |
| Clé `startPlace` du champ date | Texte juste (« Départ »), nom de clé trompeur | Sans objet | Laisser le texte. Donner au champ sa propre clé lors d'un prochain passage dans ce fichier. |
| Parcours du voyage entier | Parcours global | Parcours d'ensemble | « Parcours d'ensemble », plus clair ; l'anglais dit déjà « Overall route » des deux côtés. |
| Joindre un fichier | Ajouter une pièce jointe | Ajouter un fichier | « Ajouter une pièce jointe » : la rubrique s'appelle **Pièces jointes** des deux côtés. |
| Ne plus participer à un voyage | Quitter le voyage | Se désinscrire | « Quitter le voyage », comme « Quitter le groupe » fixé par le lexique pour une sortie. |
| Sortie supprimée à restaurer | Restaurer | Restaurer la sortie | Se règle avec la première ligne : le même libellé ne désignera plus deux gestes. |
| Retouche pas encore possible (anglais) | Adjust | Retouch | « Adjust », déjà le titre de l'écran dans l'app. |
| Agrandir la carte | Carte plein écran | Agrandir | « Agrandir » : c'est le geste, et le libellé tient sur un téléphone. |
| Types d'annonce (anglais) | Sale, Rental | For sale, For rent | « For sale », « For rent » : ils se lisent seuls sur une carte. |
| Activer les annonces (anglais) | Enable Ads | Enable classifieds | « Enable ads » : la rubrique s'appelle **Ads**. |
| Capitaine (anglais) | captain | Leader | « Captain » : le lexique écarte « leader » en français. |
| Numéro suivant d'un modèle (anglais) | Number of the next ride | Next ride number | « Next ride number », plus court. |

## Défauts du code vus en chemin

Aucun n'est corrigé, et aucun n'a encore d'entrée au ledger, sauf mention contraire. Tous sont lus dans le code, pas reproduits.

1. **Supprimer un lieu utilisé par une sortie ou une étape échoue sans doute, sans message clair.** Les deux liens vers le lieu
   n'ont pas de `ON DELETE` (`backend/src/main/resources/db/migration/V2__initial_schema.sql:621`,
   `backend/src/main/resources/db/migration/V2__initial_schema.sql:631`), alors que le commentaire de
   `backend/src/main/java/fr/pedalons/service/place/PlaceService.java:91` suppose le contraire. Aucun test trouvé sur ce cas.
2. **Un voyage publié à l'heure programmée laisse sans doute ses étapes en brouillon.** La tâche ne change que le voyage
   (`backend/src/main/java/fr/pedalons/repository/common/AllPublicationRepository.java:49`), alors que la publication à la main
   change aussi les étapes (`backend/src/main/java/fr/pedalons/service/trip/TripService.java:515`). Effet visible à vérifier.
3. **Une sortie rétablie n'est pas annoncée, et une seconde annulation non plus** : la clé de la notification est unique par sortie
   (`backend/src/main/java/fr/pedalons/service/notification/event/RidePublished.java:15`,
   `backend/src/main/java/fr/pedalons/service/notification/event/RideCancelled.java:15`).
4. **Le site garde Quitter le voyage sur un voyage annulé**, que le serveur refuse : déjà suivi par `WEB-323`.
5. **Après dix messages à des annonces, le délai affiché est toujours d'une heure**, même s'il reste une minute
   (`backend/src/main/java/fr/pedalons/service/ad/AdService.java:403`).
6. **Un rôle Administrateur qui dépublie l'annonce d'une autre personne ne la voit plus** et ne peut pas la republier
   (`backend/src/main/java/fr/pedalons/repository/common/TeamEntityRepository.java:312`).
7. **L'aide de « Publier au nom de… » dit que « le public » ne voit pas le nom** (`frontend/src/locales/fr/common.json:2047`) : il ne le
   voit jamais, l'option ne change que ce que voient les membres.
8. **Le pied de la feuille de sortie annonce un brouillon « dès que la sortie a un nom »**
   (`frontend/src/components/ride/sheet/RideSheetFooter.tsx:112`), même quand le modèle a déjà donné ce nom et que rien n'est créé.

Les défauts mineurs sont dans l'annexe, page par page.

## Méthode et limites

Quatre agents ont relevé les preuves, un par groupe de pages, sans rien corriger. J'ai rouvert le code de chaque erreur avant
de changer le texte. Un script a contrôlé que chaque fichier et chaque ligne cités existent ; quatorze
citations tirées au hasard ont été ouvertes et correspondent au code cité.

Non vérifié : l'affichage réel, le contenu de l'APK Android (seul le texte du site l'atteste), le comportement des navigateurs et des
applications de calendrier, ce que décide le moteur de parcours, et l'activation des e-mails de notification en production.
