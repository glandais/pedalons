# Créer et modifier une sortie : la feuille de sortie

> **Archivé le 18 décembre 2026.** Exécuté le 9 décembre 2026 — `WEB-249` à `WEB-253`, `WEB-256`, `API-244`, `API-245`, `API-247` ; `WEB-255` écartée ; le programme sur plusieurs dates (`WEB-254`) a son propre plan.

Écrit le 1er décembre 2026. **État : proposition de conception arbitrée le 1er décembre 2026 (§10), exécutée depuis.** Périmètre : le formulaire de sortie du site (`frontend/`), sans se limiter à l'API
d'aujourd'hui.

**Maquette** : [Création et édition d'une sortie — refonte](https://claude.ai/artifact/R6ieEw8mwfjMsz5XDC4kwA),
six écrans au design system Pédalons. Chaque écran est cité plus bas par son lien direct. La maquette
n'a pas été relue à l'écran après publication : les hauteurs de cadres sont estimées.

Marques : **(lu)** relu dans le code ou le contrat le 1er décembre 2026 ; **(supposé)** à vérifier
avant de s'appuyer dessus ; **[proposé]** choix de cette note, pas encore arbitré.

Ce document répond à une question : *si l'on reprenait la création et l'édition d'une sortie avec la
boîte à outils existante, comment s'y prendrait-on ?* Il remplace en entier un premier axe, étudié le
même jour sur une branche de travail et abandonné : un formulaire en onglets Infos · Groupes ·
Parcours, où les parcours étaient le point d'entrée. Cette note se lit sans lui ; le §2.3 dit
pourquoi il ne suffisait pas, et le §8 pose les règles de parcours dont la feuille a besoin.

---

## 1. En une page

- Le formulaire actuel fait construire à la main une relation entre deux listes, les groupes et les
  parcours. Entrer par les groupes (aujourd'hui) ou par les parcours (l'axe en onglets) ne change
  pas ce travail : dans les deux cas la relation est le produit de la saisie, et elle ne se lit qu'en
  recoupant deux endroits.
- Dans les trois typologies visées, **les groupes sont stables d'une sortie à l'autre et les parcours
  changent à chaque fois**. Ce constat donne l'axe : ni les groupes ni les parcours ne sont le point
  d'entrée, **c'est l'habitude**.
- Proposition : **la feuille de sortie**. Une seule page, sans onglets, qui se lit comme l'annonce.
  À gauche ce qui est repris (les groupes), à droite ce qu'on remplit cette fois (leur parcours).
- Six principes : partir d'une habitude (un modèle de sortie, ou une sortie récente à refaire) ; une page et trois blocs ; un groupe sans parcours propose
  trois réponses sur place ; un seul panneau pour choisir un parcours, qui connaît déjà le contexte ;
  l'arrivée est un choix de la sortie ; enregistrement continu et publication possible avant que tout
  soit prêt.
- Les trois typologies utilisent la même feuille. Le club cyclo gagne en plus un tableau de
  programmation sur plusieurs dates. Le partage du travail du gros social ride (« Qui prépare quoi »)
  est écarté pour le moment (§9).
- Arbitré le 1er décembre 2026 (§10) : l'enregistrement est continu tant que la sortie est en
  brouillon ; on peut toujours publier avec un parcours manquant ; le programme sur plusieurs dates
  vient après la feuille.

## 2. Le problème

### 2.1 Ce que fait le formulaire aujourd'hui

Relevé du 1er décembre 2026. Depuis, `API-245` (2 décembre 2026, contrat `16.21.0`) a retiré le
parcours propre à la sortie : le formulaire n'a plus de section « Parcours de la sortie », ni de choix
« La sortie » dans « Même parcours que ». Le reste du relevé tient.

`frontend/src/components/ride/RideEditor.tsx` (1 065 lignes) **(lu)** enchaîne dans une seule colonne :
titre, description, lieu de départ et d'arrivée, date, météo au départ, tags, visibilité, statut,
publication programmée, le parcours de la sortie, puis la liste des groupes. Chaque groupe porte un
nom, une heure, une vitesse, un nombre de places, une pratique, une personne capitaine et son propre
parcours **(lu)**.

Pour le parcours, la sortie et chaque groupe ont un menu (`RideRouteMenu`) : choisir, générer,
importer, tracer, « Même parcours que », « Dérivé de », puis sur la carte du parcours voir, modifier,
retirer, « Recaler l'arrivée ». Le formulaire monte six modales différentes **(lu)** :
`RoutePickerModal`, `RouteGeneratorModal`, `RouteDeriveModal`, `CreateRouteModal`, `EditRouteModal`
et une confirmation de retrait de groupe.

### 2.2 Pourquoi c'est compliqué

Quatre causes, par ordre de poids.

1. **Deux niveaux de parcours.** Une sortie a un parcours, et chaque groupe peut avoir le sien ; un
   groupe sans parcours roule celui de la sortie. Ce repli est une règle de stockage, pas une idée
   que la personne qui organise a en tête. Elle doit pourtant le comprendre pour savoir ce que roule
   un groupe dont la case est vide. **Réglé le 2 décembre 2026 par `API-245`** : `Ride.route` est
   retiré, un groupe sans parcours n'en a aucun, et il ne reste qu'un niveau. Les trois causes
   suivantes sont entières.
2. **Une relation saisie cellule par cellule.** « Le groupe B roule le même parcours que le A » et
   « le C roule une version courte du parcours du A » sont deux entrées de menu, à retrouver pour
   chaque groupe. La relation n'est jamais affichée d'un bloc : elle se reconstitue en lisant chaque
   carte de groupe.
3. **L'outil avant l'intention.** Le menu range les actions par outil (sélecteur, générateur,
   import, planificateur, retouche). La personne, elle, pense « le même », « un plus court », « un
   autre ». Elle doit traduire.
4. **Des chaînes d'écrans.** Presque chaque action traverse la modale de l'outil, puis le formulaire
   de parcours, puis l'enregistrement, puis le retour. L'import GPX seul est direct (`WEB-237`).

### 2.3 Pourquoi l'entrée par les parcours ne suffit pas

L'axe en onglets (Infos · Groupes · Parcours) réglait les causes 3 et 4 : chaque action y crée
directement le parcours, et « Même parcours que » disparaît puisqu'un parcours s'attribue à plusieurs
groupes. Il laissait les deux premières en place, sous une autre forme :

- **la relation est coupée en deux onglets**. On attribue des groupes à un parcours dans l'onglet
  Parcours, et on choisit un parcours pour un groupe dans l'onglet Groupes. C'est la même donnée,
  modifiable à deux endroits, qu'on ne voit entière dans aucun ;
- **le parcours de la sortie devient une règle cachée** (« celui du premier groupe à qui un parcours
  est choisi »). La règle est juste pour le stockage ; elle reste à expliquer dès qu'une liste
  déroulante écrit « Parcours de la sortie : … » ;
- **un parcours sans groupe** devient un état à gérer, avec son avertissement à l'enregistrement.
  C'est un état que l'entrée par les parcours fabrique elle-même ;
- **les brouillons de parcours, la purge à sept jours, les trois gestes immédiats** qui échappent à
  « Annuler » sont le prix d'un formulaire à enregistrement unique dans lequel on crée pourtant des
  objets au fil de l'eau. La règle est cohérente, mais elle demande à la personne de savoir ce qui
  est déjà fait et ce qui ne l'est pas encore.

Le défaut commun aux deux axes : ils demandent de **partir d'une liste vide** et de la relier à
l'autre. Or personne, dans les trois typologies, ne part de rien.

## 3. Les trois typologies, lues comme des tâches

| | Club cyclotouriste | Petit social ride | Gros social ride |
|---|---|---|---|
| Quand | plusieurs semaines à l'avance | la veille, vite | 2 ou 3 jours avant, selon le vent |
| Groupes | 2 ou 3, toujours les mêmes | 1 ou 2, toujours les mêmes | plusieurs niveaux, route et gravel, plusieurs horaires |
| Parcours | 1 à 3, pris dans la base du club, qui reviennent | 1, ou un long et un court sur la même base | un long par pratique, décliné en distances plus courtes |
| Départ | toujours le même | toujours le même | toujours le même |
| Arrivée | le même lieu, ou le local | un café, qui change parfois | un café, qui tourne |
| Qui | une ou deux personnes | une personne | trois rôles : parcours route, parcours gravel, publication |
| Public | plutôt âgé | à l'aise avec le numérique | à l'aise avec le numérique |

Ce que le tableau dit, colonne par colonne :

- **les groupes et le départ ne changent presque jamais**. Les redemander à chaque création est du
  travail perdu, et les afficher comme des champs ouverts est du bruit ;
- **ce qui change, c'est la date, les parcours et, pour les social rides, l'arrivée**. C'est là que
  l'écran doit mettre son attention ;
- **le lien entre parcours est presque toujours une filiation** : le même, ou une variante plus
  courte d'un autre. Un parcours sans rapport avec les autres est le cas rare ;
- **le temps de préparation diffère d'un facteur cent** entre la veille au soir et plusieurs semaines.
  Le club ne prépare pas une sortie, il prépare un programme ;
- **le gros social ride est un travail réparti**, étalé sur plusieurs jours, avec une publication
  qui peut précéder le dernier parcours.

## 4. La proposition

### 4.1 Partir d'une habitude

« Créer une sortie » pose deux questions : **sur quelle base** et **quel jour**
([écran 1](https://claude.ai/artifact/R6ieEw8mwfjMsz5XDC4kwA#artboard-Main)). La base se choisit
parmi trois, dans cet ordre :

1. **Un modèle de sortie** de l'équipe. Il apporte ce qui est stable : les groupes (nom, horaire,
   allure, capacité, pratique), les lieux de départ et d'arrivée, le texte de l'annonce, les
   étiquettes, la visibilité et la numérotation (« Social ride du samedi #48 »). Il n'apporte aucun
   parcours.
2. **Une sortie récente à refaire.** C'est une copie : elle reprend tout ce que reprend un modèle,
   et en plus les parcours et l'arrivée de ce jour-là.
3. **Une sortie vierge** : un seul groupe, tout le monde ensemble, et son parcours.

Pourquoi : c'est le geste que les trois typologies font déjà de tête. Il retire la plus grande partie
de la saisie, et il retire surtout les décisions qui n'en sont pas.

**Tranché le 1er décembre 2026 : l'habitude, c'est le modèle de sortie.** La première version de
cette note hésitait entre les modèles et des habitudes déduites des sorties passées. Le contrat
tranche : `RideTemplateDto` porte exactement la colonne stable de la feuille et laisse vide la
colonne qui change **(lu)**. Une déduction ne donnerait ni un nom choisi par l'équipe ni la
numérotation (`nextNumber`, relevé par `RideRequest.templateId`) **(lu)**. Ce qui en découle :

- **Les modèles en premier sur l'écran 1**, en cartes nommées. `CreateRidePage` sait déjà créer
  depuis un modèle, par `RideTemplatePickerModal` **(lu)** : la modale devient le premier écran.
- **« Refaire une sortie » est une copie, pas une déduction.** Elle sert le club dont les parcours
  reviennent, et l'équipe qui n'a aucun modèle. Elle n'existe pas aujourd'hui **(lu)**.
- **« Enregistrer comme modèle »** sur une sortie publiée, offert aussi depuis la liste des sorties
  récentes de l'écran 1. C'est le pont pour l'équipe qui n'a jamais ouvert la page des modèles : son
  premier modèle naît d'une sortie réussie, sans rien préparer. Le geste n'existe pas aujourd'hui
  **(lu)**.
- **Une sortie refaite poursuit la numérotation** de son modèle : la copie de « Social ride du
  samedi #47 » reste rattachée au modèle et devient « #48 » (arbitré, §10). Une sortie ne garde
  pas aujourd'hui la trace de son modèle : `templateId` ne sert qu'à relever le numéro à la création
  **(lu)**. Elle devra donc le mémoriser, par un nouveau champ côté API, et la suite ne vaudra que
  pour les sorties créées après ce changement.
- **Pas de lien vivant** : modifier un modèle ne touche aucune sortie déjà créée. Il reste un
  pré-remplissage, comme aujourd'hui.
- **Pas de parcours dans le modèle** : les y mettre recréerait dans l'éditeur de modèle la relation
  groupes–parcours que la feuille simplifie. Qui veut reprendre des parcours refait une sortie.
- **Pas de nouveau mot** : « habitude » nomme l'idée dans cette note ; l'interface dit « modèle ».
- **Le programme du club** (écran 5) part d'un modèle : « ce modèle, ces huit dimanches ».
- **Le gros social ride** met dans son modèle la grille lourde (horaires, niveaux, gravel) et laisse
  l'arrivée vide, puisqu'elle tourne.

### 4.2 Une page, trois blocs

La feuille ([écran 2](https://claude.ai/artifact/R6ieEw8mwfjMsz5XDC4kwA#artboard-Feuille-petit-social-ride))
tient en trois blocs, dans l'ordre où l'annonce se lit : **Quand et où**, **Groupes et parcours**,
**Annonce**. Pas d'onglets.

Dans « Groupes et parcours », chaque ligne est un groupe, avec son parcours en face. **Les groupes
qui roulent le même parcours sont réunis dans un même bloc** : la relation se lit d'un regard, sans
rien recouper. Un groupe s'affiche en lecture (nom, heure, allure, places), avec « Modifier le
groupe » à la demande, puisqu'il est repris et rarement changé.

Pourquoi pas d'onglets : un onglet cache. Il convient à des contenus indépendants ; ici les deux
contenus sont les deux moitiés d'une même phrase (« tel groupe roule tel parcours »).

Pourquoi les groupes à gauche : c'est la colonne stable, celle qui vient de l'habitude. La colonne de
droite est le blanc à remplir cette fois. L'ordre de lecture rejoint l'ordre du travail.

**Il n'y a pas de « parcours de la sortie »**, ni dans l'interface ni dans le modèle : depuis
`API-245`, `Ride.route` est retiré et un parcours n'existe que sur un groupe (`RideGroup.route`)
**(lu)**. Un groupe sans parcours n'en a aucun : il ne roule plus celui d'un autre par repli, ce qui
rend « Parcours à venir » (§4.6) sûr jusque sur les compteurs.

**« Tout le monde ensemble » est une sortie à un groupe**, pas une sortie sans groupe : la feuille
montre alors un seul bloc. Une sortie sans groupe ne peut porter ni parcours ni inscription
(`RideParticipation` exige un groupe) **(lu)**, et la production n'en compte qu'une sur 1 004 sorties
actives, créée pour un essai (mesure du 2 décembre 2026). La feuille n'en crée pas.

### 4.3 Un groupe sans parcours propose trois réponses

En face d'un groupe sans parcours, la feuille pose la question « Quel parcours pour ce groupe ? » et
offre trois réponses, sur place :

1. **le même qu'un autre groupe** — un clic, le groupe rejoint le bloc ;
2. **une variante plus courte** d'un parcours de la sortie — des distances proposées (60 km, 70 km),
   même départ, même arrivée, tronc commun gardé ;
3. **un autre parcours** — ouvre le panneau du §4.4.

Pourquoi : ce sont les trois intentions du §3, dans l'ordre de leur fréquence. Les deux premières
couvrent le long et le court du petit social ride et les déclinaisons du gros sans ouvrir aucune
fenêtre.

Ce qui existe : la retouche `RESIZE` (`POST …/routes/{slug}/retouch`, composants
`frontend/src/components/routeRetouch/`) propose des candidats à une autre distance **(lu)**. La
feuille affiche la filiation sur le parcours obtenu (« Variante du parcours de Route 1, 61 km en
commun ») ; la longueur commune est une donnée à calculer **(supposé)**. La variante peut être
refusée, et souvent : voir le §4.7.

### 4.4 Un seul panneau pour choisir un parcours

« Un autre parcours » et « Changer » ouvrent le même panneau
([écran 3](https://claude.ai/artifact/R6ieEw8mwfjMsz5XDC4kwA#artboard-Choisir-un-parcours)). Il
connaît déjà le départ, l'arrivée, la date, le vent prévu et la pratique du groupe. Il est rangé par
intention :

- **les parcours de l'équipe**, une seule liste (`WEB-261`) filtrée par distance, pratique, vent et
  nom, et triée, avec « roulé il y a 9 semaines » et un verdict de vent pour le jour de la sortie.
  La liste est **limitée aux parcours qui partent près du départ de la sortie**, recherche par nom
  comprise (sans lieu de départ, elle est entière) : le panneau le dit sous la recherche
  (`WEB-278`). Ce n'est donc pas « toute la banque » : un parcours qui part d'ailleurs ne se trouve
  pas par son nom, il se prend depuis sa propre page ;
- **un nouveau parcours** : en proposer trois, tracer, importer un GPX, avec le coût en quota écrit
  sous les trois.

« Utiliser » ajoute le parcours à la sortie et ferme le panneau. Aucun formulaire de parcours : le nom
vient de la sortie.

Pourquoi un panneau et non un menu suivi de modales : le contexte est le même pour les trois outils,
il n'a pas à être redonné. Et la bonne réponse est le plus souvent un parcours déjà roulé ; le
panneau la met avant les outils de création.

Ce qui existe : la liste des parcours filtre déjà par proximité (`nearLat`, `nearLon`,
`nearRadius`), distance, revêtement et vent (`windDirection`), et trie par dernière utilisation
(`LAST_USED`, `lastUsedAt`) **(lu)**. La création directe depuis une proposition est offerte par
`POST /api/teams/{team}/routes`, qui accepte des points ou un `plannerState` **(lu)**. Que le générateur tienne compte du vent du jour
est **(supposé)** : le panneau l'annonce, à vérifier avant d'écrire ce libellé.

### 4.5 L'arrivée est un choix de la sortie

L'arrivée se choisit dans « Quand et où », avec les dernières arrivées de l'équipe en raccourci
(« Café de la Cale », « Café du Port », « Retour au départ »). Les dernières arrivées se déduisent
des sorties passées **(supposé)**.

Pourquoi : pour les social rides, l'arrivée est une décision de la sortie, prise une fois, et non
une propriété de chaque parcours à corriger un par un.

**Changer l'arrivée ne modifie aucun parcours.** La première version de cette note écrivait que le
changement « recale la fin des parcours déjà choisis », comme un automatisme. C'était faux : le
recalage est une demande au moteur, qui peut être indisponible, refuser, ou rendre plusieurs
propositions (§4.7). La feuille sépare donc deux choses :

1. **Le lieu d'arrivée de la sortie change aussitôt**, toujours. C'est un champ de la sortie.
2. **Chaque parcours dit où il finit par rapport à ce lieu** : « Arrive au Café du Port », ou
   « Finit au Café de la Cale, à 2,4 km de l'arrivée ». C'est un constat, calculé sur la trace, sans
   moteur. Un parcours qui finit ailleurs n'est **pas une erreur** et ne bloque ni l'enregistrement
   ni la publication : le groupe fait le dernier bout par la route, comme il le fait aujourd'hui.

Sur un parcours qui finit ailleurs, la feuille offre « Recaler l'arrivée », et un « Recaler les
3 parcours » sous le champ d'arrivée lance la demande pour tous. Chaque parcours a alors une issue à
lui ([écran 6](https://claude.ai/artifact/R6ieEw8mwfjMsz5XDC4kwA#artboard-Feuille-gros-social-ride)) :

- **une proposition** : distance et dénivelé avant → après, « Voir et accepter » ou « Garder tel
  quel ». Rien n'est remplacé sans accord, et la proposition montre le tronçon changé comme la fenêtre
  de retouche d'aujourd'hui ;
- **un refus** : le motif en une phrase, et trois sorties : « Garder tel quel » (le constat reste
  affiché), « Finir le tracé à la main » (le planificateur), « Changer » de parcours ;
- **pas de recalage offert** : le parcours n'est pas retouchable, la feuille ne montre que le constat.

Ce qui existe **(lu)** : `MOVE_END` par parcours (`WEB-242`, plan `archive/2026-11-24-retouche-parcours-lot7c.md`).
`GET …/retouch` dit si l'action est offerte (`NOT_READY`, `UNSUPPORTED`, `ENGINE_UNAVAILABLE`) ;
`POST` rend une à trois propositions (`BEST`, `KEEP_ALL`, `NEAREST`) ou refuse
(`ROUTE_RETOUCH_END_UNREACHABLE`, `ROUTE_RETOUCH_NO_PROPOSAL`). Trois contraintes pèsent sur le
recalage en série :

- une proposition acceptée devient un **nouveau parcours**, l'original reste intact. C'est ce qu'il
  faut pour un parcours de la banque ; cela tire aussi le **quota d'enregistrement** du planificateur
  (`BILL-10`), une fois par parcours recalé, comme pour un parcours neuf (arbitré, §10). Le coût
  s'affiche avant la demande ;
- la fenêtre de **30 demandes par 15 minutes** est partagée avec le générateur ;
- les parcours d'une **famille de variantes** se recalent **chacun séparément** (arbitré, §10) :
  une demande et une issue par parcours. Le tronc commun peut alors diverger sur la fin, et la
  filiation affichée le dit (« 58 km en commun » au lieu de 61).

### 4.6 Enregistrement continu en brouillon, publication avant que tout soit prêt

**Tant que la sortie est en brouillon, la feuille s'enregistre au fil de l'eau** (« Enregistré à
18:42 »). Le pied de page porte l'état, ce qui manque, et un seul bouton plein : « Publier ».

**Une fois la sortie publiée, rien ne part au fil de l'eau** : les modifications s'accumulent et
partent ensemble par « Publier les modifications », avec « Annuler les modifications » à côté. Les
personnes inscrites ne voient jamais un état intermédiaire, et ne reçoivent qu'une notification.

**On peut toujours publier avec un parcours manquant**, sans réglage d'équipe : le groupe affiche
« Parcours à venir », le pied de page le dit avant la publication, et les personnes inscrites sont
prévenues à l'arrivée du parcours.

Pourquoi : le brouillon continu rend le travail à plusieurs possible sans que personne n'écrase la
saisie d'une autre personne, et supprime la question « qu'est-ce qui est déjà enregistré ? ».
Publier avant le dernier parcours est l'usage réel du gros social ride, qui annonce la sortie avant
d'avoir arrêté ses parcours sur la foi du vent.

C'est le changement de modèle le plus lourd de la proposition. L'écran d'une sortie publiée en cours
de modification n'est pas dessiné dans la maquette.

### 4.7 Ce qui passe par le moteur est une proposition, jamais un automatisme

Trois gestes de la feuille appellent le moteur : la variante plus courte, le recalage de l'arrivée,
les propositions du générateur. Aucun n'est garanti. Raccourcir un parcours réussit dans 57,2 % des
cas au banc, 38,9 % sur un aller simple, et le plan de retouche range ce refus parmi les cas normaux
**(lu)**. Quatre règles en découlent :

1. **La feuille ne dépend jamais d'une réponse du moteur pour être valide.** Un groupe sans
   variante garde ses trois réponses ; un parcours non recalé garde son constat.
2. **Le résultat est une proposition à accepter**, avec l'avant et l'après. Rien n'est attribué à un
   groupe sans un geste.
3. **Un refus dit pourquoi et offre la suite** sur place : une distance moins courte, un autre
   parcours, le planificateur. Il s'affiche en bleu, comme une information, pas comme une erreur.
4. **L'indisponible ne s'affiche pas comme un bouton mort.** Si le moteur n'offre pas le geste pour ce
   parcours, la réponse « une variante plus courte » ou « Recaler l'arrivée » n'est pas montrée, et
   « un autre parcours » reste.

## 5. La même feuille, par typologie

**Petit social ride.** Reprendre le samedi précédent, choisir le parcours long, tirer la variante
courte, changer de café si besoin, publier. Cinq gestes. La feuille tient au téléphone
([écran 4](https://claude.ai/artifact/R6ieEw8mwfjMsz5XDC4kwA#artboard-Feuille-telephone)) : les blocs
s'empilent, groupe puis parcours, et le pied de page garde « Publier » sous le pouce.

**Club cyclotouriste.** Dans cette refonte, le club crée ses sorties une par une depuis un modèle,
en refaisant au besoin une sortie dont les parcours reviennent. Le programme vient **après la
feuille** (arbitré, §10), dans un plan à lui ; la maquette en garde l'esquisse. Le club y reçoit un
tableau en plus
([écran 5](https://claude.ai/artifact/R6ieEw8mwfjMsz5XDC4kwA#artboard-Programme-club)) : les dimanches
en lignes, les groupes en colonnes, un parcours par case, deux groupes sur le même parcours dans une
case commune. À côté, les parcours les moins roulés récemment, et les propositions du générateur
dans une liste « à étudier », qui n'entrent au programme qu'une fois relues par un Organisateur.
Chaque case mène à la feuille de la sortie du jour. Pour un public plus âgé : pas de
glisser-déposer, tous les boutons portent leur libellé, cibles de 44 px, le tableau reprend la forme
du calendrier papier du club.

**Gros social ride.** La même feuille
([écran 6](https://claude.ai/artifact/R6ieEw8mwfjMsz5XDC4kwA#artboard-Feuille-gros-social-ride)),
sectionnée par pratique (Route, Gravel), avec plusieurs horaires de départ. Les variantes se lisent
comme une famille : le long, puis ses déclinaisons. Plusieurs personnes y travaillent parce que la
feuille s'enregistre au fil de l'eau (§4.6) et que le pied de page dit ce qui manque ; elle ne dit
pas qui s'en charge (§9).

## 6. Ce qui se réutilise

| Besoin de la feuille | Ce qui existe | État |
|---|---|---|
| Partir d'un modèle | modèles de sortie (`RideTemplateDto`), création depuis un modèle, numérotation | **(lu)** |
| Refaire une sortie récente, enregistrer une sortie comme modèle | rien | **(lu)** ; à écrire, côté site : les deux se composent des lectures et écritures existantes |
| Parcours de l'équipe depuis ce départ | filtres de proximité, distance, revêtement, vent | **(lu)** |
| « Roulé il y a 9 semaines » | `lastUsedAt`, tri `LAST_USED` | **(lu)** |
| Variante plus courte | retouche `RESIZE` | **(lu)** |
| Recaler l'arrivée | retouche `MOVE_END`, offre par parcours, une à trois propositions, refus codés | **(lu)**, par parcours ; la demande en série et le constat « finit à 2,4 km de l'arrivée » sont à écrire |
| Proposer trois parcours | générateur (`frontend/src/components/routeGenerator/`) | **(lu)** ; la prise en compte du vent du jour est **(supposé)** |
| Créer un parcours sans formulaire | `POST …/routes` avec GPX, points ou `plannerState` | **(lu)** |
| Météo au départ | `RideFormWeather`, `useDepartureWeather` | **(lu)** |
| Publier plus tard | `publishAt` | **(lu)** |
| Pratique d'un groupe | `PracticeSelect`, `lib/practice.ts` | **(lu)** |

## 7. Ce qui est nouveau

Dans la refonte :

1. **L'enregistrement continu d'un brouillon de sortie**, et les modifications d'une sortie publiée
   regroupées derrière « Publier les modifications » (§4.6).
2. **Publier avec un parcours manquant**, l'affichage « Parcours à venir » sur la page de la sortie,
   dans l'application et sur les compteurs, et la notification à l'arrivée du parcours.
3. **« Refaire une sortie »** (copie, parcours compris, numérotation poursuivie, ce qui demande
   que la sortie mémorise son modèle) et **« Enregistrer comme modèle »** depuis une sortie publiée
   (§4.1).
4. **La question posée au retrait** d'un parcours créé pour la sortie (§8).
5. **La filiation affichée** entre un parcours et sa variante, avec la longueur commune.
6. **Le constat d'arrivée** sur chaque parcours (où il finit par rapport à l'arrivée de la sortie),
   et le recalage demandé pour plusieurs parcours avec une issue par parcours (§4.5).

Après la feuille, dans un plan à part : **le programme sur plusieurs dates** (un écran entier, la
création de plusieurs brouillons de sortie d'un coup) et, avec lui, **la liste « à étudier »** des
propositions du générateur.

## 8. Les règles de parcours que la feuille pose

L'axe en onglets est abandonné avec ses décisions. La feuille pose donc elle-même les règles dont
elle a besoin **[proposé]** ; aucune n'est une entrée de ledger aujourd'hui.

- **Chaque geste crée directement le parcours**, sans formulaire de parcours : une proposition du
  générateur, un tracé, un GPX, une variante ou un recalage acceptés.
- **Le nom vient de la sortie** : « {sortie} – {groupes} », modifiable ensuite sur la page du parcours.
- **La visibilité s'aligne sur celle de la sortie**, jamais publique sans décision explicite.
- **Le coût en quota s'affiche avant le geste**, y compris pour une variante ou un recalage.
- **Un tracé ne se modifie sur place** que si le parcours a été créé pour cette sortie et ne sert
  nulle part ailleurs. Sinon la feuille en fait une copie.
- **Une sortie n'a pas de parcours à elle** (`API-245`, livré) : chaque groupe porte le sien, ou
  aucun. Ce que la sortie affiche d'un parcours hors de la feuille (distance, dénivelé et revêtement
  de sa carte) vient du premier groupe qui en a un, calculé par le backend. La feuille n'écrit que
  `RideGroup.route`.
- **Une sortie a toujours au moins un groupe** (arbitré le 2 décembre 2026, §10) : la sortie vierge
  en crée un, et la feuille n'offre pas le retrait du dernier. La règle est celle de la feuille
  seule : le backend accepte toujours une liste vide, donc l'ancien formulaire et l'application
  peuvent encore créer une sortie sans groupe.
- **La pratique d'un parcours créé** se déduit de celle du groupe ; le panneau la propose comme
  filtre de sa liste (`WEB-261`), mais un bloc qui mêle route et gravel ne choisit pas celle du
  parcours généré (`WEB-278`).
- **Un parcours créé depuis la feuille est un parcours ordinaire**, visible dans la banque de
  l'équipe dès sa création, même si la sortie est en brouillon (arbitré, §10). Aucun état brouillon
  de parcours : rien à faire respecter dans la banque, la recherche, le générateur ou la
  synchronisation GPS.
- **Au retrait, la feuille demande** (arbitré, §10) : pour un parcours créé pour cette sortie et
  utilisé nulle part ailleurs, « Garder ce parcours dans la banque » ou « Le supprimer ». La même
  question est posée, pour tous ses parcours dans ce cas, à la suppression d'un brouillon de sortie.
  Un parcours de la banque, lui, est simplement détaché.
- **Un parcours n'entre dans la sortie que par un groupe** : « un parcours attribué à aucun groupe »
  n'est pas un état de la feuille.

## 9. Objections et limites

- **« La feuille du gros social ride est longue. »** Oui : six groupes font six lignes. Elle reste
  une lecture de haut en bas, sans état caché, et les groupes sont repliés en lecture. Un formulaire
  en onglets de même contenu n'est pas plus court, il est seulement réparti.
- **« Reprendre une habitude ne sert à rien la première fois. »** Exact : la première sortie d'une
  équipe passe par « Sortie vierge », qui est aussi le cas le plus simple de la feuille. Dès la
  deuxième, elle peut refaire la première ou l'enregistrer comme modèle.
- **« Les groupes en lecture ralentissent qui les change souvent. »** Le coût est d'un clic par
  groupe modifié. Si une typologie change ses groupes à chaque sortie, l'hypothèse du §3 est fausse
  pour elle et ce choix est à revoir.
- **« Changer le parcours d'un bloc de deux groupes est ambigu. »** La maquette le traite par deux
  libellés : « Changer pour les 2 groupes » sur le parcours, « Donner un autre parcours à ce groupe »
  sur le groupe. C'est le point de la feuille le moins sûr ; à éprouver en premier.
- **« Publier sans parcours brouille l'annonce. »** C'est pourquoi le pied de page l'écrit avant la
  publication. Aucun réglage d'équipe ne l'interdit (arbitré, §10) : à rouvrir si un club le demande.
- **« Le recalage de l'arrivée peut échouer. »** Oui, et la variante plus courte aussi. La feuille
  ne promet donc ni l'un ni l'autre : l'arrivée de la sortie change toujours, les parcours seulement
  sur proposition acceptée, et un parcours qui finit ailleurs reste publiable (§4.5, §4.7). Pour une
  équipe à l'arrivée tournante dont les parcours se recalent mal, le gain du §4.5 se réduit à un
  constat lisible ; c'est moins que la première version de cette note ne le laissait croire.
- **L'analyse ne s'appuie sur aucune observation.** Les trois typologies viennent du brief,
  pas d'entretiens ni de mesures d'usage. Trois hypothèses portent tout le reste : les groupes sont
  stables ; les parcours d'une sortie sont le plus souvent liés entre eux ; un public âgé préfère un
  tableau à une suite d'écrans. Elles se vérifient en montrant les écrans 2 et 5 à une personne de
  chaque typologie avant d'écrire du code.
- **Écarté pour le moment (1er décembre 2026) : « Qui prépare quoi ».** La première version de
  cette note dessinait un encart de répartition du travail et un « confié à » sur un parcours
  manquant. Ils sont retirés de la proposition et de la maquette. Le gros social ride garde ce qui
  sert le travail à plusieurs sans rien attribuer : l'enregistrement continu et le rappel de ce qui
  manque. À rouvrir si l'usage montre que cela ne suffit pas.
- **Hors périmètre** : l'application mobile, les étapes de voyage, l'éditeur de modèle de sortie, qui ne
  change pas.
  Le thème sombre n'est pas dessiné.

## 10. Arbitrages du 1er décembre 2026

| Question | Décision |
|---|---|
| La place des modèles de sortie | L'habitude, c'est le modèle : première base proposée, puis une sortie récente à refaire, puis la sortie vierge (§4.1) |
| Enregistrement | Continu tant que la sortie est en brouillon ; sur une sortie publiée, modifications regroupées derrière « Publier les modifications » (§4.6) |
| Publier avec un parcours manquant | Oui, toujours, sans réglage d'équipe |
| Numérotation d'une sortie refaite | Elle poursuit celle du modèle : « #48 » après « #47 » |
| Le programme sur plusieurs dates | Après la feuille, dans un plan à part |
| La liste « à étudier » du générateur | Reportée avec le programme ; elle ne s'appuie sur aucun état de parcours existant |
| Recaler une famille de variantes | Chaque parcours séparément (§4.5) |
| Quota d'un parcours recalé ou d'une variante | Tiré comme pour un parcours neuf, coût affiché avant |
| Parcours créé depuis une feuille en brouillon | Parcours ordinaire, visible dans la banque dès sa création ; pas d'état brouillon de parcours |
| Parcours créé pour la sortie puis retiré, ou brouillon de sortie supprimé | La feuille demande : « Garder ce parcours dans la banque » ou « Le supprimer », seulement s'il ne sert nulle part ailleurs |
| Retrouver le modèle d'une sortie refaite | La sortie garde son modèle : nouveau champ côté API, repris par la copie ; ne vaut que pour les sorties créées après ce changement |
| « Qui prépare quoi » | Écarté pour le moment (§9) |
| Retirer le dernier groupe d'une sortie (arbitré le 2 décembre 2026, après `API-245`) | Interdit dans la feuille : une sortie a toujours au moins un groupe. Côté site seulement, sans validation ajoutée au backend (§8) |
| L'axe en onglets et ses entrées prévues | Remplacé en entier ; sa branche de travail est abandonnée, rien n'en est repris par référence |

Plus aucune question n'est ouverte dans cette note. Restent **[proposé]**, sans arbitrage explicite,
les règles de parcours du §8 qui ne figurent pas dans ce tableau, et l'ordre du §11.

## 11. Ordre possible

Un ordre qui livre de la valeur à chaque pas **[proposé]** :

1. **La feuille en lecture seule de la relation** : remplacer la liste de cartes de groupes par les
   blocs groupes–parcours, sans changer les actions. Elle éprouve le point le moins sûr (§9) à
   moindre coût.
2. **Les trois réponses sur place et le panneau unique**, avec la création directe de parcours
   (§8). `RideRouteMenu` et les chaînes de modales s'en vont.
3. **L'arrivée de la sortie** : le champ et le constat par parcours d'abord, qui ne demandent pas
   le moteur ; le recalage, parcours par parcours puis pour tous, ensuite.
4. **Partir d'un modèle** en premier écran, puis « Refaire une sortie » et « Enregistrer comme
   modèle ».
5. **L'enregistrement continu en brouillon, « Publier les modifications » et la publication avec un
   parcours manquant.**

Hors de cette refonte : le programme sur plusieurs dates.

## 12. Faire cohabiter les deux formulaires pendant le développement

**Même adresse, bascule au niveau de la page, activée par navigateur.** Les deux éditeurs écrivent
la même sortie par la même API : ils cohabitent sans rien migrer.

Le mécanisme :

- **Pas de nouvelle route.** `rideNew` et `rideEdit` restent seules dans `contracts/routes.yaml` ;
  une route de plus générerait des liens profonds pour l'application, pour un écran temporaire.
- **La bascule dans `CreateRidePage` et `EditRidePage`**, qui montent aujourd'hui `RideEditor`
  **(lu)**. Elles choisissent entre l'ancien éditeur et la feuille ; le chargement, les mutations et
  l'alignement de visibilité autour ne changent pas.
- **Un drapeau du navigateur**, une clé de `localStorage`. « Essayer la nouvelle feuille » l'active
  depuis l'ancien formulaire, « Revenir à l'ancien formulaire » le retire depuis le nouveau. Le site
  n'a aucun système de drapeaux aujourd'hui **(lu)** ; celui-ci tient en quelques lignes et part avec
  l'ancien formulaire.
- **Pas de réglage d'équipe côté API** : un interrupteur temporaire coûterait un changement de
  contrat à l'aller et un autre au retour.

Ce qui rend la cohabitation sûre, étape par étape :

| Étape | Cohabitation |
|---|---|
| 1 à 3 (`WEB-249` à `WEB-251`) | Pur site, même `RideRequest` : une sortie créée par l'un s'ouvre dans l'autre |
| 4 (`WEB-252`) | L'écran « Sur quelle base » précède l'éditeur et lui passe ses `initialValues`, comme la modale de modèles aujourd'hui **(lu)** : il peut sortir pour tout le monde, quel que soit l'éditeur ouvert ensuite |
| `API-244` | Un champ ajouté, ignoré par l'ancien formulaire |
| 5 (`WEB-253`) | Le seul point délicat : l'enregistrement continu et le bouton « Enregistrer » ne peuvent pas tenir le même brouillon sans s'écraser. **Le défaut bascule vers la feuille avant cette étape**, qui n'existe que dans le nouvel éditeur |

Les règles pendant la période :

- **L'ancien éditeur est gelé** : corrections de bugs seulement.
- **On partage, on ne duplique pas** : la conversion formulaire ↔ API (`rideFormData.ts`), la
  validation et les mutations servent aux deux.
- **Tests e2e** : les specs actuelles tournent sur le défaut ; les nouvelles posent le drapeau avant
  d'ouvrir la page. `ride-route-menu.e2e.ts`, `flow-rides.e2e.ts` et `p2-rides.e2e.ts` passent par
  l'ancien formulaire **(lu)** : le premier part avec lui, les deux autres sont portés sur la feuille.
- **Une fin datée** (`WEB-256`) : bascule du défaut après l'étape 3, une version avec « Revenir à
  l'ancien formulaire », puis suppression de `RideEditor`, de `RideRouteMenu`, des modales et de
  leurs tests en un seul commit.
  Bascule et suppression faites le même jour, le 9 décembre 2026, sur décision du propriétaire, sans
  attendre une version : la feuille est le seul formulaire de sortie, et ses e2e ont été portées.

L'application mobile a son propre éditeur de sortie et n'est pas concernée.

Ledger : `API-245` (une sortie n'a plus de parcours propre, livré avant la feuille), `WEB-249` (étape 1), `WEB-250` (étape 2), `WEB-251` (étape 3), `WEB-252` et `API-244`
(étape 4), `WEB-253` (étape 5), `WEB-254` (le programme, après la feuille), `WEB-255` (« Qui prépare
quoi », écarté), `WEB-256` (la cohabitation, la bascule et la suppression de l'ancien formulaire, §12).
