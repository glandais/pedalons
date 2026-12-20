# Centre d'aide : défauts relevés sur les captures

Relecture du 2026-12-19 des 258 captures publiées (129 par langue, site et app) des 31 pages de `/aide`, au commit
`4a4599ec6`, chaque page lue avec ses images. Suivi : ledger `WEB-364`, livré le 2026-12-20 ; ce document garde l'état relevé ce jour-là. Rien n'a été corrigé pendant la relecture.

**Comment lire.** Cinq agents ont fait la relecture ; leurs constats sont repris ci-dessous, presque tels quels. Environ un tiers des
images, surtout celles des défauts les plus nets, ont été regardées une seconde fois et confirmées. Le reste n'a été vu qu'une
fois : regarder l'image avant de corriger.

- Nature : `image` (cadrage, anneau, état ou données : se règle dans le scénario, puis en reprenant la capture),
  `interface` (défaut du site ou de l'app), `texte d'aide` (la page ou la légende).
- Gravité : `net`, `mineur` ou `incertain`.
- Images : `frontend/src/pages/help/captures/<image>.<site|app>.<fr|en>.webp`. Scénarios : `frontend/e2e/help/<page>.help.ts` (site),
  `mobile/help_captures/<page>.dart` (app, `_` au lieu de `-`).
- Les numéros de ligne cités sont ceux du commit ci-dessus.

## Ce qui revient partout

- **Libellés périmés** : `9f4e503fe` (2026-12-18) a changé des libellés après la plupart des captures. Surtout en anglais, plus « Ajouter un
  fichier » dans l'app en français. Se règle en reprenant les captures. Liste relevée, non exhaustive :

  | Image | Affiché | Libellé actuel et aide |
  |---|---|---|
  | ride-templates-form (site, en) | « Number of the next ride » | « Next ride number » |
  | webhook-form, webhook-test, webhook-comments-form (site, en) | « Save changes », « Remove webhook » | « Save », « Delete the webhook » |
  | webhook-form, webhook-test (app, en) | « Last attempt » | « Last delivery » |
  | sign-in-login, sign-in-team-site (site, en) | « Sign In » | « Sign in » |
  | sign-in-register (site, en) | « Create Account » (titre et bouton), « Sign In » | « Create account », « Sign in » |
  | ads-sector, ads-contact (en) | « Contact the seller » | « Reply to the ad » |
  | ads-editor, ads-sector (site, en) | « Sale / Rental » | « For sale / For rent » |
  | create-team-form, create-team-settings (site, en) | « Create a Team », « Team Name », « Team Visibility », « Enable Routes »… | les mêmes, sans majuscule au second mot |
  | create-team-settings (app, en) | « Enable classifieds » | « Enable ads » |
  | data-account-delete (site, en) | « Danger Zone », « Delete Account » | « Danger zone », « Delete account » |
  | edit-ride-menu (site, en) | « Cancel Ride » | « Cancel ride » |
  | join-team-list, join-trip-detail (site, en) | « Join Team », « Join Trip » | « Join team », « Join trip » |
  | manage-roles-edit (site, en) | « Save changes » | « Save » |
  | places-tags-pages-places, -tags (site, en) | « Save changes », « Edit Place », « Ride Templates » | « Save », « Edit place », « Ride templates » |
  | ads-editor, organize-trip-form, write-post-editor (app) | « Ajouter un fichier » / « Add a file » | « Ajouter une pièce jointe » / « Add attachment » |

- **Anneaux de l'app** : le trait du haut barre le libellé flottant des champs (`ads-editor`, `create-team-form`, `organize-trip-form`,
  `places-tags-pages-tags`, `ride-templates-form`) ; ailleurs l'anneau est tracé à l'intérieur de la bordure du bouton
  (`invite-members-pending`, `handle-report-queue`, `find-route-list`, `send-to-gps-services`).
- **Défilement de l'app** : du texte est tranché sous la barre de titre ou au-dessus du bouton du bas, pas toujours pareil en fr et en en.
- **Distances différentes pour un même parcours** : « Annecy – Beaufort » fait 65,8 km ou 65,1 km selon l'image, « Cormet de Roselend » 42,0 ou
  41,8 km. Les totaux de l'app (106,9 km, 2 229 m) sont la somme des valeurs de la passe du site du 2026-12-19 (65,1 + 41,8 ; 789 + 1 440) : la
  graine a sans doute été retracée entre deux passes, ce n'est pas un écart de calcul entre le site et l'app. Se règle en reprenant tout
  sur une même graine.
- **Jaune sur blanc** : « Dépublier » et « Annuler » sont peu lisibles dans les menus du site (`color="warning"`).
- **Typographie** : « 1ÈRE CATÉGORIE » pour « 1RE », « 1 juin » pour « 1er juin » ; en anglais, « 17.8 % » à côté de « 19% ».
- Anneaux de l'app : tantôt à l'intérieur de la bordure (`find-route-list`, `handle-report-queue`), tantôt à l'extérieur (`generate-route-*`, `gpx-tools-file`).
- Anglais de l'interface : graphies britanniques (« Recognise », « favour », « Analyse ») mêlées à des graphies américaines (« Authorize »).

## Captures du site comparées au code du 2026-12-19

`node scripts/help-captures.mjs check`, sur `17995ea92`, pile e2e remise à zéro et clubs de démonstration refaits sous Linux. Les 62 scénarios
passent. `check` signale 146 images du site sur 148, mais presque toutes diffèrent au moins par le rendu : la dernière passe complète venait d'un Mac. Une
comparaison tolérante au lissage des polices, puis un regard sur les images touchées, donne le tri ci-dessous. L'app n'est pas comparée.

**Écran changé, image à reprendre** :

- en anglais, les libellés de `9f4e503fe` : `ads-contact`, `ads-editor`, `ads-sector`, `create-team-form`, `create-team-settings`,
  `data-account-delete`, `edit-ride-menu`, `join-team-list`, `join-trip-detail`, `manage-roles-edit` (« Save changes », devenu « Save »),
  `places-tags-pages-places`, `places-tags-pages-tags`, `ride-templates-form`, `sign-in-login`, `sign-in-register`, `sign-in-team-site`,
  `webhook-comments-form`, `webhook-form`, `webhook-test` ;
- dans les deux langues, `places-tags-pages-places` et `-tags` : le menu de gestion a une entrée de plus, « Membres » ;
- dans les deux langues, `calendar-month` : les étapes ont pris la couleur du voyage.

**Seules les données ont changé** (parcours retracés, date, code, jeton) : `find-route-*`, `join-ride-*`, `join-trip-*`, `gpx-tools-file`,
`generate-route-proposals`, `retouch-route-*`, `create-ride-sheet`, `handle-report-*`, `invite-members-pending`,
`device-apps-authorize`, `calendar-feed`.

**Ce que la passe a révélé** :

- **`check` ne voit pas un changement de majuscule** : `sign-in-team-site` (en) montre « Sign In » pour « Sign in » et n'est pas signalée. La
  différence passe sous son seuil (`SAME_LOOK`, 0,05 % des pixels).
- **La pente maximale d'une montée est incohérente, plus nettement encore,** sur les parcours retracés : « 11,0 % » dans le même panneau que des passages
  raides à 19 % et 16 %. Elle était à 17,8 % sur l'image publiée, pour presque le même tracé. Cause et suite : ledger `API-304`.
- **`find-route-detail` est prise trop tôt** : la mention « Profil d'altitude provisoire » y apparaît quand les parcours viennent d'être créés. Le
  scénario devrait attendre la fin de l'affinage.
- **`retouch-route` garde des chiffres fixes** (40,9 km et 295 m, `frontend/e2e/help/retouch.ts`), alors que le tour du lac retracé fait 40,5 km :
  l'image contredira les autres à la prochaine passe. Même réserve pour les propositions du générateur (55,4 km).
- Les défauts de cadrage et d'anneau relevés plus bas sont toujours là sur les nouvelles images regardées.

## Choix déjà assumés, à ne pas reprendre comme des défauts

- `retouch-route` ne montre qu'une proposition, et `add-route-draw` dans l'app un parcours généré : voir `WEB-293` et le commentaire de
  `mobile/help_captures/add_route.dart`. Reste à voir si la légende doit le dire.
- Plusieurs écrans n'ont pas d'image de l'app : celle du site sert à tous (`WEB-293`).
- `calendar-feed` n'a pas d'image de l'app, volontairement (commentaire dans `mobile/help_captures/calendar.dart`).

## Page par page

### add-route

- `add-route-menu (site, les deux)`
  - En bas, deux cartes de parcours réduites à une bande de carte. En fr, les boutons « … » sont coupés en deux. [image] [mineur]
  - L'anneau entoure la flèche ; dans l'app, il entoure « Tracer sur la carte » et « Importer des GPX ». [image] [mineur]
- `add-route-menu (app, les deux)`
  - La dernière ligne de « Générer un parcours » touche presque le bas du cadre. [image] [mineur]
  - Vignette derrière la feuille : trait très épais, « Bourg-Saint-Maurice » masqué par le tracé et coupé à droite. [interface] [mineur]
- `add-route-draw (site, les deux)`
  - Loupe en bas à droite (« Les Mottes », croix de visée), restée à la position du dernier clic. Elle suit le curseur (`RoutePlanner.tsx:2280-2283`). L'aide n'en parle pas. [image] [net]
  - Le gros point bleu (point de passage) cache la borne du km 3 : on lit 2, 4, 5. [image] [mineur]
  - Petit cercle bleu vide collé à la borne 5, sans sens apparent. [interface] [incertain]
  - L'étape 2 dit « Touchez **Terminer** » et cite **Retour au départ**. L'image n'a pas de bouton Terminer, et le retour n'y est au mieux qu'une icône. Dans le code, « Terminer » n'apparaît que dans la barre tactile et le plein écran (`PlannerBottomBar.tsx:164`, `RoutePlannerField.tsx:502`). [texte d'aide] [net pour l'absence dans l'image]
  - Noms de lieux coupés par le bord haut et bas de la carte. [image] [mineur]
- `add-route-draw (app, les deux)`
  - Titre « Parcours généré de 55 km » / « Generated route of 55 km », alors que la légende annonce « un tracé en cours ». Choix assumé dans `mobile/help_captures/add_route.dart` : un point ne peut pas être posé par le test. [image] [net]
  - Titre de l'axe vertical coupé : « Altitude (m » et « Elevation (m ». [interface] [net]
  - Police différente du reste de l'app (type Roboto au lieu d'Inter). [interface] [mineur]
  - Le site montre 9,0 km et l'app 55,3 km : les deux images n'illustrent pas le même tracé. [image] [mineur]

### ads

- `ads-editor (site, les deux)`
  - Cadre coupé à droite : les champs, l'éditeur et les blocs Logo et Pièces jointes n'ont pas de bord droit, et les anneaux se ferment sur des champs qui continuent. La `region` de `ads.help.ts` ne prend que le libellé et les coordonnées. [image] [net]
  - En haut, restes d'une ligne de texte coupée. [image] [net]
  - « Localisation » affiche « 45.905000, 6.129193 », alors que l'aide parle d'une adresse. L'anneau entoure le texte et non le champ, contrairement aux autres. [interface et image] [mineur]
  - Ni **Titre**, ni **Statut**, ni **Créer l'annonce** dans l'image, alors que les étapes les nomment. [image] [mineur]
  - En : « Sale / Rental » au lieu de « For sale / For rent ». [image périmée] [net]
- `ads-editor (app, les deux)`
  - L'anneau du prix passe sur le libellé flottant « Prix » / « Price », à moitié effacé. [image] [net]
  - « Lieu, en quelques mots » est coupé par la barre du bas. La localisation, citée par la légende, n'est donc pas lisible et n'a pas d'anneau, alors qu'elle en a un sur le site. [image] [net]
  - Titre « Modifier l'annonce » et bouton « Enregistrer », sous une section qui explique la création (« Créer l'annonce »). [image] [mineur]
- `ads-sector (site, les deux)`
  - En : badge « SALE » et bouton « Contact the seller », au lieu de « For sale » et « Reply to the ad ». [image périmée] [net]
  - Nom « Annecy » coupé par le bas de la carte. [image] [mineur]
  - Deux filets horizontaux rapprochés et un grand vide au-dessus du prix. [interface] [mineur]
  - Symbole € en double (icône puis « 1 450,00 € »), aussi dans l'app. [interface] [mineur]
- `ads-sector (app, les deux)`
  - « 4 / 000 km » coupé entre deux lignes en fr. C'est une espace sécable dans le texte de l'annonce de démo. [image, donnée] [net]
  - En : « Contact the seller » au lieu de « Reply to the ad ». [image périmée] [net]
  - Le disque est un dégradé pâle, alors qu'il est uni sur le site. [interface] [incertain]
- `ads-contact (site, les deux)`
  - Restes de la page derrière la fenêtre, sur les côtés (lettres et morceaux de bouton). [image] [mineur]
  - L'anneau colle au texte de l'avertissement, sans marge à gauche, et n'entoure pas le bloc entier. [image] [mineur]
  - En : titre « Contact the seller » au lieu de « Reply to the ad ». [image périmée] [net]
- `ads-contact (app, les deux)`
  - L'anneau est sur « Envoyer », alors qu'il est sur l'avertissement sur le site et que la légende parle de l'avertissement. [image] [mineur]
  - L'anneau touche presque le bloc bleu au-dessus, le bouton étant très proche. [interface] [mineur]
  - Même « 4 / 000 km » en arrière-plan (fr). [image, donnée] [mineur]
  - En : titre périmé. [image périmée] [net]

### calendar

- `calendar-month (site, les deux)`
  - Événements entourés d'une bordure gris foncé de bouton natif. « Gravel aux Glières » (19 juin) a même un cadre en relief épais, avec la barre bleue d'inscription à gauche. `CalendarView.tsx:282-293` rend un `<button>` avec seulement `borderInlineStart`. [interface] [net]
  - Bas des lettres coupé : « Annecy », « Saturday », « gravel ». [interface] [net]
  - Titres et heures tronqués (« Sortie du samedi : la F… », « · 0… ») : l'heure, que l'aide décrit, n'est jamais lisible. Le badge **J'y vais** n'apparaît pas non plus. [interface et texte d'aide] [mineur]
  - Dernière semaine entièrement en juillet, donc une rangée vide (l'app s'arrête au 4). [interface] [mineur]
  - Étapes en vert et voyage en turquoise : le code leur donne une seule couleur depuis 9ce0751a1 (18/12, BRAND-13), l'image date du 13/12. [image périmée] [net]
- `calendar-month (app, les deux)`
  - L'anneau n'est que sur « Toutes mes équipes ». Le site entoure aussi le filtre de type, cité par la légende. [image] [mineur]
  - Fr : la puce « Voyages » est hors cadre, seul son bord se voit. En : « Trips » est estompé au bord. [image ou interface] [net en fr]
  - Légende « J'y vais » en tiret bleu, alors que le 19 porte un cercle. Bleu très proche de celui de « Sortie ». [interface] [mineur]
  - « samedi 12 juin » est coupé de sa carte par le bas. [image] [mineur]
- `calendar-feed (site, les deux)`
  - L'icône de copie, nommée à l'étape 2, n'a pas d'anneau, alors que **Régénérer le lien**, qui relève d'une autre section, en a un. [image] [mineur]
  - Les deux anneaux se touchent presque. [image] [mineur]
  - Il n'y a pas d'image app, c'est voulu (commentaire dans `calendar.dart`). L'image du site montre donc le lien avec son jeton, alors que l'aide dit que l'app le masque. [mineur]

### create-ride

- `create-ride-base (les deux)`
  - Modèle « Sortie du samedi », départ 08:30, mais jour proposé « dim. 6 juin » et « Départ à 08:00 ». C'est conforme à la règle de l'aide (aucune sortie passée, donc dimanche 8 h), mais l'image paraît incohérente. [image, données] [net]
  - « Ce sera la sortie #24 » alors qu'aucune sortie récente n'est listée. L'option « une sortie récente à refaire » manque dans l'image. [image] [mineur]
  - La carte du modèle occupe la moitié de la largeur, « Sortie vierge » toute la largeur. [interface] [mineur]
  - En : heures au format « 08:30 » / « 08:00 », alors que le calendrier et les annonces affichent « 6:15 PM » / « 11:36 PM ». [interface] [mineur]
- `create-ride-route-panel (les deux)`
  - La deuxième carte, celle de l'anneau, est coupée en bas. [image] [net]
  - À gauche, une bande sombre avec une icône de boussole coupée. [image] [mineur]
  - Les « nouveaux parcours » (**Proposer 3 parcours**, **Tracer sur la carte**, **Importer un fichier GPX**) et la limite mensuelle, décrits juste avant, ne se voient pas. [image] [mineur]
  - « Parcours de Groupe rapide » : tournure sans article. [interface] [mineur]
  - « Autre » / « Other » passe seul à la ligne. [interface] [mineur]
- `create-ride-sheet (les deux)`
  - Aucun anneau, alors que les étapes nomment **Modifier le groupe** et **Ajouter un groupe**. [image] [mineur]
  - Grand vide sous « Groupe découverte ». [interface] [mineur]
  - Vignettes : noms coupés ou masqués par le tracé (« An », « nilly »), image un peu floue. [interface] [mineur]
  - En : heures sur 24 h, comme ci-dessus. [mineur]

### create-team

- `create-team-form (site, les deux)`
  - Le sous-titre est collé au libellé « Nom de l'équipe ». [interface] [mineur]
  - L'anneau mord le bas des lettres de ce libellé (« q », « p »). [image] [mineur]
  - Le champ est resté en focus (bordure bleue sous l'anneau). [image] [mineur]
  - Fr : « 0/2000 caractère » au singulier (`form.charCount_one`, accordé sur 0). [interface] [mineur]
  - Le bouton **Créer l'équipe** (étape 3) est hors cadre. L'app le montre avec un anneau. [image] [mineur]
  - En : « Create a Team », « Team Name », « Team Visibility », devenus « Create a team », « Team name », « Team visibility ». [image périmée] [net]
- `create-team-form (app, les deux)`
  - L'anneau coupe le libellé flottant « Nom de l'équipe » / « Team name » en deux. [image] [net]
  - Options de « Fonctionnalités » trop serrées : le titre suivant colle au texte précédent, avec un espacement irrégulier selon le nombre de lignes. [interface] [mineur]
  - La liste est coupée par la barre du bas (texte de « Enable posts » tranché en en). [image] [mineur]
- `create-team-settings (site, les deux)`
  - Dernière ligne coupée à mi-hauteur sous « Activer les publications » / « Enable Posts ». [image] [net]
  - **Activer les annonces** et les réglages suivants ne sont pas visibles, et il n'y a pas d'anneau. [image] [mineur]
  - En : « Enable Routes / Rides / Trips / Posts » et « Team Visibility » : majuscules abandonnées depuis. [image périmée] [net]
- `create-team-settings (app, les deux)`
  - Sous la barre de titre, reste d'une ligne coupée (« de départ suivent ce fuseau. » / « follow this time zone. »). [image] [net]
  - Le bas coupe « Gérer la taille des groupes » (fr) et « Name a captain per group » (en). [image] [mineur]
  - Même espacement trop serré des options. [interface] [mineur]
  - En : « Enable classifieds », alors que l'aide et l'app actuelle disent « Enable ads ». [image périmée] [net]

### data-account

- `data-account-delete (site, en)` — « Danger Zone » et « Delete Account », devenus « Danger zone » et « Delete account ». [image périmée] [net]
- `data-account-delete (site et app, en)` — « credited to "Ancien membre" » : du français dans l'interface anglaise, alors que l'aide dit « a former member ». [interface] [net]
- `data-account-delete (app, les deux)` — L'anneau orange entoure un bouton à bord rouge, peu de contraste entre les deux. [image] [mineur]
- `data-account-export (app, les deux)`
  - « Personnes bloquées » est à la fois le titre de section et le libellé de la ligne. [interface] [mineur]
  - Texte gris sous cette carte décalé de quelques pixels par rapport au titre. [interface] [mineur]
- Sans défaut : `data-account-export (site, les deux)`.

### device-apps

- `device-apps-authorize (site, les deux)`
  - Icône d'écran d'ordinateur pour autoriser un compteur. [interface] [mineur]
  - Nom coupé sur deux lignes (« Camille / Martin ? », « Alex / Morgan? »). [interface] [mineur]
  - Le haut de la carte n'a pas de bord visible, seules les ombres du bas et des côtés se voient. [image] [incertain]
- `device-apps-authorize (app, les deux)`
  - Avertissement en rouge centré, alors qu'il est en orange aligné à gauche sur le site. [interface] [mineur]
  - Titre de barre centré, alors qu'il est à gauche sur les autres écrans. [interface] [mineur]
  - Icône d'ordinateur et téléphone. Nom coupé en fr. Grands vides en haut et en bas. [interface] [mineur]
- `device-apps-paired (site et app, les deux)`
  - L'aide dit « touchez **Délier** », mais on ne voit qu'une icône (maillon rompu sur le site, « × » gris dans l'app). Le libellé n'est écrit nulle part. [texte d'aide ou interface] [net]
- `device-apps-paired (app, les deux)`
  - Haut coupé : ligne « Garmin Connect » tranchée en fr, bord de carte coupé en en. [image] [net en fr, mineur en en]
  - « Comment appairer un appareil » reprend mot pour mot la description d'« Appareils appairés ». [interface] [mineur]
- Sans défaut de cadrage ni d'anneau : `device-apps-paired (site, les deux)`.

### edit-ride

- `edit-ride-menu` (site, les deux) — La ligne « Arrivée : / End: » est tranchée en bas du cadre : le bas des lettres manque. — [image] — [net]
- `edit-ride-menu` (site, les deux) — « Dépublier » et « Annuler la sortie » sont en jaune clair sur blanc, peu lisibles. Or c'est la commande que l'étape nomme. — [interface] — [net]
- `edit-ride-menu` (site et app) — L'anneau entoure tout le menu sur le site, mais la seule ligne « Annuler la sortie » dans l'app. — [image] — [mineur]
- `edit-ride-menu` (site, les deux) — Seul « Enregistrer comme modèle » a une icône, donc les libellés ne sont pas alignés. — [interface] — [mineur]
- `edit-ride-menu` (site, en) — L'image dit « Cancel Ride », l'aide « Cancel ride ». — [interface ou texte d'aide] — [mineur]
- `edit-ride-menu` (app, les deux) — L'anneau touche presque les deux bords de l'écran. — [image] — [mineur]
- Sans défaut : `edit-ride-sheet` (site, fr et en).

### external-apps

- `external-apps-consent` (site, les deux) — La légende annonce « L'écran "Autoriser cette application ?" ». L'image commence à la liste des autorisations : on ne voit ni ce titre, ni le nom, l'identifiant et l'adresse de retour que le texte décrit, ni le bouton **Refuser**. Cause : la région va de `oauth-scope-list` au bouton Autoriser (`frontend/e2e/help/external-apps.help.ts`). — [image] — [net]
- `external-apps-consent` (site, les deux) — L'anneau des pastilles « Nouveau » touche la ligne de description juste dessous. — [image] — [mineur]
- `external-apps-consent` (site, fr) — Phrase bancale : « gérer votre compte (…), vos appareils ni vos autres applications, les invitations, les rôles… ». — [interface] — [mineur]
- `external-apps-consent` (site, les deux) — L'écran exclut aussi les invitations, les rôles et le canal de discussion ; l'aide ne les cite pas. — [texte d'aide] — [mineur]
- `external-apps-consent` (site, en) — « Recognise you » (britannique) côtoie « Authorize » (américain) ; l'aide écrit « recognize ». — [interface] — [mineur]
- `external-apps-authorized` (site, les deux) — Le bouton entouré n'est qu'une icône de prise barrée. L'aide dit de choisir **Retirer l'accès**, libellé absent de l'image. — [texte d'aide ou interface] — [net]
- `external-apps-authorized` (site, les deux) — « Dernière utilisation à l'instant · 0 connexion active » semble contradictoire. C'est un effet du scénario, qui autorise sans ouvrir de connexion. — [image] — [mineur]
- `external-apps-authorized` (site, en) — Le nom de l'application reste en français, « Tableau du club » (constante `APP_NAME` unique dans le scénario). — [image] — [net]

### find-route

- `find-route-list` (site, fr) — Dans le menu de tri, « Date de modification » est coupé en pleine lettre (« modificatior »), sans points de suspension. — [interface] — [net]
- `find-route-list` (app, les deux) — L'anneau n'entoure que le bouton central (Lignes), alors que la légende parle du sélecteur et que le site l'entoure en entier. — [image] — [net]
- `find-route-list` (app, les deux) — Les anneaux de la recherche et des filtres sont tracés à l'intérieur de la bordure, d'où un double trait. Sur le site, ils sont à l'extérieur. — [image] — [mineur]
- `find-route-list` (app, les deux) — La vignette est floue et très agrandie : tracé épais, « Bourg-Saint-Maurice » coupé au bord et masqué par le trait. — [interface] — [mineur]
- `find-route-list` (app, en) — Le champ affiche « Search for a route… », l'aide et le site disent « Search routes… ». — [texte d'aide ou interface] — [mineur]
- `find-route-list` (app, en) — Le nom de l'équipe est tronqué (« Annecy Lakeside Cyc… ») par le bouton Leave. — [interface] — [mineur]
- `find-route-detail` (app, les deux) — L'anneau couvre toute la largeur alors que « Pente / Revêtement » en occupe environ 60 %, d'où un grand vide à droite. — [image] — [net]
- `find-route-detail` (app, les deux) — Les distances intermédiaires sous le profil ne sont pas à leur place : « 30,7 » est placé vers 28,4 km et le sommet, vers 30 km, apparaît à sa droite. Cause : `spaceBetween`, `mobile/lib/core/pdl/elevation/pdl_elevation_profile.dart:413`. — [interface] — [net]
- `find-route-detail` (app, fr) — La répartition du revêtement est coupée : « Ser… ». En anglais, « Path 24% » tient. — [interface] — [net]
- `find-route-detail` (app, fr) — Le bouton « Agrandir » cache un morceau du tracé, au sud-est du lac. — [interface] — [mineur]
- `find-route-detail` (app, les deux) — Le bouton ⓘ recouvre « Saint-Fe… ». — [interface] — [mineur]
- `find-route-climbs-layer` (site, les deux) — En bas, une mince bande du bloc suivant (le haut de l'échelle de pente) dépasse sous la carte. — [image] — [net]
- `find-route-climb-detail` (site, fr) — La dernière ligne du panneau, « © contributeurs OpenStreetMap », est coupée à mi-hauteur. Elle est entière en anglais, où la phrase sous le profil tient sur une ligne. — [interface ou image] — [net]
- `find-route-climb-detail` (site, les deux) — « Passages raides : 19 % sur 256 m » mais « Pente maximale 17,8 % ». Une moyenne sur 256 m dépasse donc le maximum affiché ; probablement deux calculs différents, non vérifié. — [interface] — [net]
- `find-route-climb-detail` (site, les deux) — La montée s'appelle « Montée 3 / Climb 3 », alors que l'aide met en avant les noms de cols et que le parcours passe par la Forclaz. L'exemple illustre le cas par défaut. — [image] — [mineur]
- `find-route-climb-detail` (site, en) — Espacement mêlé : « 8.0 % » et « 17.8 % » contre « 7% », « 19% », « 100% ». — [interface] — [mineur]
- `find-route-climb-detail` (site, fr) — « 1ÈRE CATÉGORIE » : l'abréviation correcte est « 1RE ». — [interface] — [mineur]
- `find-route-climb-detail` (site, les deux) — « Montmin » est en partie caché par l'attribution OpenStreetMap. — [interface] — [mineur]
- Sans défaut : `find-route-detail` (site, fr et en), `find-route-list` (site, en).

### generate-route

- `generate-route-form` (site, les deux) — En bas à gauche, le haut d'une carte vide dépasse sous « Générer » et est coupé par le cadre. — [image] — [net]
- `generate-route-form` (app, les deux) — L'image s'arrête sur le titre « Direction », sans son contenu. Le curseur **Routes de l'équipe ↔ Découverte** n'est pas visible non plus. — [image] — [mineur]
- `generate-route-form` (site et app) — Le départ par défaut diffère : « Le Pâquier, Annecy » sur le site, « Localisation de l'équipe » dans l'app. — [interface] — [incertain, peut-être voulu]
- `generate-route-form` (site et app) — La distance s'écrit « 50,0 km » sur le site et « 50 km » dans l'app. — [interface] — [mineur]
- `generate-route-form` (site, les deux) — L'aide nomme **Peu importe / Any** ; l'image ne montre qu'un bouton central avec un rond pointé, sans libellé. — [texte d'aide ou interface] — [mineur]
- `generate-route-proposals` (site, les deux) — La légende dit « Trois propositions sur la carte ». Les trois tracés y sont, mais une seule carte de proposition est visible, et **Autres propositions** est hors cadre. Cause : région limitée à la première carte (`frontend/e2e/help/generate-route.help.ts`). — [image] — [net]
- `generate-route-proposals` (site, les deux) — Vide blanc à droite, sous la carte. — [image] — [mineur]
- `generate-route-proposals` (site, les deux) — La barre de recherche mord sur le tracé bleu près du départ. — [interface] — [mineur]
- `generate-route-proposals` (site, les deux) — L'aide annonce la « part non revêtue » pour chaque proposition. Le site ne l'affiche pas pour un parcours Route : c'est voulu, un test le vérifie (`RouteGeneratorPanel.test.tsx:450`). L'app affiche « Non revêtu : 0 % ». — [texte d'aide] — [net]
- `generate-route-proposals` (app, les deux) — La carte « Proposition 1 » est vide sur sa moitié basse. — [interface] — [net]
- `generate-route-proposals` (app, les deux) — Le bouton s'appelle « Autres / Others », l'aide dit **Autres propositions / Other proposals**. — [texte d'aide] — [net]
- `generate-route-proposals` (app, les deux) — L'échelle « 5 km » recouvre le tracé vert. — [interface] — [mineur]
- `generate-route-proposals` (app, en) — « D+ » reste dans l'interface anglaise, et « 82 % » / « 0 % » gardent l'espace française. — [interface] — [mineur]

### gpx-tools

- `gpx-tools-home` (app, les deux) — Grand vide sous la liste : environ un quart de l'image en fr, un tiers en en. — [image] — [mineur]
- `gpx-tools-home` (app, les deux) — « Voir tout » est proposé alors que la liste dit « aucun fichier disponible ». — [interface] — [mineur]
- `gpx-tools-home` (app, les deux) — L'aide fait ouvrir l'onglet **Outils GPX** d'**Explorer**. L'image montre une page à part, avec flèche retour et sans onglets, car le scénario ouvre l'adresse directement. — [image] — [incertain : chemin dans l'app non vérifié]
- `gpx-tools-home` (site et app) — Aucun anneau, alors que les quatre outils sont nommés ; peut-être voulu. — [image] — [incertain]
- `gpx-tools-file` (site, les deux) — En bas, même mince bande du bloc suivant sous la carte que dans `find-route-climbs-layer`. — [image] — [net]
- `gpx-tools-file` (app, les deux) — Le profil est coupé : seule la pointe du sommet dépasse en bas. — [image] — [net]
- `gpx-tools-file` (app, les deux) — Mention « Profil d'altitude provisoire » : état transitoire saisi avant la fin de l'affinage. — [image] — [mineur]
- `gpx-tools-file` (app, fr) — « Agrandir » cache un morceau du tracé. — [interface] — [mineur]
- `gpx-tools-file` (app, les deux) — La légende annonce « les boutons pour le partager et le garder », mais **Enregistrer comme parcours** n'est pas visible : il est sans doute derrière ⋯, qui est entouré, et l'aide ne le dit pas. — [texte d'aide] — [mineur]
- Sans défaut : `gpx-tools-home` (site, fr et en), hors la question de l'anneau.

### handle-report

- `handle-report-hidden` (site, les deux) — L'anneau entoure le texte seul : il coupe la pastille jaune, laisse l'icône de l'œil dehors et dépasse du fond. Dans l'app, la pastille entière est entourée. Cause : `getByText` vise le libellé, pas la pastille (`frontend/e2e/help/handle-report.help.ts`). — [image] — [net]
- `handle-report-queue` (app, fr) — Le haut de la première carte est coupé sous la barre de titre, et les onglets **À traiter** / **Traités** ne sont pas visibles. — [image] — [net]
- `handle-report-queue` et `handle-report-hidden` (app, en) — Les onglets « To review / Resolved » sont coupés à mi-hauteur sous la barre de titre. — [image] — [net]
- `handle-report-queue` et `handle-report-hidden` (app) — Le défilement diffère donc entre fr et en. — [image] — [net]
- `handle-report-hidden` (app, les deux) — La légende annonce une carte ; l'image en montre deux, et en fr la seconde est coupée en bas. — [image] — [mineur]
- `handle-report-hidden` (app, les deux) — L'anneau touche les pastilles voisines (« Commentaire » et « 3 signalements » en fr, « 3 reports » en en). — [image] — [mineur]
- `handle-report-queue` (app, les deux) — Les anneaux sont tracés à l'intérieur des boutons (double bordure), à l'extérieur sur le site. — [image] — [mineur]
- `handle-report-queue` et `handle-report-hidden` (app, fr) — Retour à la ligne laid : « … 13 décembre 2026 à / 08:36 ». — [interface] — [mineur]
- `handle-report-queue` et `handle-report-hidden` (site et app) — Le motif diffère : « Harcèlement » (site) contre « Harcèlement ou intimidation » (app), et de même en anglais. — [interface] — [mineur]
- `handle-report-queue` et `handle-report-hidden` (site et app, les deux) — « Masqué aux membres » est orange sur jaune pâle, peu contrasté. — [interface] — [mineur]
- `handle-report-queue` (site, les deux) — Le sous-titre parle des contenus signalés « par les membres de l'équipe ». L'aide précise que toute personne connectée qui peut lire le contenu peut aussi signaler. — [interface] — [mineur]
- `handle-report-queue` (site et app, les deux) — L'aide fait lire « les précisions des signalements » ; aucune carte n'en montre. — [image] — [mineur]
- Image sans défaut propre : `handle-report-queue` (site, fr et en) ; cadrage et anneaux y sont corrects, seules les remarques d'interface et de données ci-dessus la concernent.

### install-app

- `install-app-apps` (site, les deux) — Le texte de la carte mobile dit « La version Android du Play Store arrive bientôt » / « is coming soon », juste au-dessus d'un bouton « Télécharger sur le Play Store » et d'une note « en test sur le Play Store ». Le message est contradictoire (fr/common.json:390). [interface] [mineur]
- `install-app-apps` (site, les deux) — Icônes placées différemment d'un bouton à l'autre : à droite pour App Store et APK, à gauche pour Play Store. [interface] [mineur]
- `install-app-banner` (site, les deux) — Un trait gris horizontal traverse tout le haut du cadre, sans doute le bas de l'en-tête du site pris dans la marge. [image] [mineur]

### invite-members

- `invite-members-pending` (app, les deux) — Les anneaux de « Renvoyer » et « Annuler l'invitation » sont dessinés à l'intérieur du bouton : double bord gris/orange et rouge/orange. Partout ailleurs, l'anneau entoure le bouton. [image] [net]
- `invite-members-pending` (app, les deux) — La page est défilée : « Inviter par e-mail » est collé sous la barre de titre, sans marge, et le compteur « 9 / 25 membres » est hors cadre. [image] [mineur]
- `invite-members-pending` (site et app) — La même invitation expire le 26 décembre 2026 sur le site et le 22 décembre dans l'app (captures prises à des jours différents). [image] [mineur]
- `invite-members-form` (site, les deux) — Coins gris foncé aux quatre angles : le fond assombri de la page dépasse derrière l'arrondi de la fenêtre (`padding: 0`). [image] [mineur]
- `invite-members-form` (site, les deux) — Bordure bleue de focus sur le champ e-mail ; absente dans l'app. [image] [mineur]
- `invite-members-form` et `invite-members-pending` (app, en) — « Organiser » à l'image, « Organizer » dans l'aide et sur le site (mobile/assets/l10n/en.json:209 et 627). [interface] [net]

### join-ride

- `join-ride-climb-detail` (site, les deux) — « Passages raides : 19 % sur 256 m », mais « Pente maximale 17,8 % » plus bas dans le même panneau. Les deux valeurs ont des sources différentes : `r.maxGrade`, recalculé, et `climb.maxGradient`, de l'API (ClimbDetail.tsx:128 et 145). [interface] [net]
- `join-ride-climb-detail` (site, fr) — Badge « 1ÈRE CATÉGORIE » : l'abréviation correcte est « 1re » (fr/common.json:3062). [interface] [net]
- `join-ride-climb-detail` (site, les deux) — L'aide annonce que le détail donne aussi le revêtement ; le panneau s'arrête aux chiffres. Ce bloc ne s'affiche que si la donnée est prête ou en calcul (ClimbDetail.tsx:156). [image] [net]
- `join-ride-climb-detail` (site, en) — Pourcentages écrits de deux façons : « 19% », « 7% », mais « 8.0 % », « 17.8 % ». [interface] [mineur]
- `join-ride-climb-detail` (site, les deux) — Noms de lieux masqués ou coupés sur la carte : « Talloires » et « Montmin » sous le tracé, « Saint-…nard » au bord haut, nom du lac au bord gauche. Une borne kilométrique est aussi coupée en bas. [image] [mineur]
- `join-ride-climbs-all` (site, les deux) — La légende promet « une colonne par parcours », mais les trois groupes roulent le même parcours : une seule colonne, moitié droite vide, et aucune comparaison visible. [image] [net]
- `join-ride-climbs-all` (site, en) — « 3.1 % » avec espace à l'image, « 5.6% » sans espace dans l'aide. [interface] [mineur]
- `join-ride-groups` (app, les deux) — Ligne de texte bleue tranchée au bord bas (« Voir les 7 personnes… » / « View the 7 participants », lecture incertaine) : seul le haut des lettres se voit. [image] [net]
- `join-ride-groups` et `join-ride-joined` (app, les deux) — La première carte touche la barre des groupes, sans marge. [image] [mineur]
- `join-ride-joined` (app, les deux) — L'anneau de « Quitter le groupe » touche la jauge au-dessus et serre le texte à gauche et à droite. Sur le site, il serre aussi le texte. [image] [mineur]
- `join-ride-joined` (app, les deux) — La carte « Groupe découverte » est coupée en bas, au milieu de la ligne « 2/12 ». [image] [mineur]
- `join-ride-joined` (app, les deux) — Toutes les cartes ont le même contour bleu, donc son propre groupe ne ressort que par le badge ; sur le site, seul le sien est entouré. [interface] [mineur]
- `join-ride-groups` et `join-ride-joined` (site et app) — « 3/12 personnes » avec deux pastilles seulement ; le capitaine est sans doute compté, mais montré à part. [interface] [incertain]
- `join-ride-joined` (site et app) — La pastille de Camille Martin est bleue ici et verte dans les listes de membres ; Alex Morgan est bleu ici et rouge là-bas. [interface] [mineur]
- `join-ride-groups` (site) : rien d'autre que le point des pastilles.

### join-team

- `join-team-list` (site, en) — Bouton « Join Team » à l'image ; l'aide et le catalogue actuel disent « Join team ». Le libellé a changé le 18/12 (9f4e503fe), après la capture du 12/12. [image] [net]
- `join-team-list` (site, les deux) — La carte est coupée juste sous le bouton, sans bord bas ; l'anneau touche presque le bord de l'image. [image] [net]
- `join-team-list` (site, les deux) — La pastille « Ouvertes à l'adhésion » est un peu plus haute que le champ et la liste voisins. [interface] [mineur]
- `join-team-list` (site et app, fr) et `join-team-invitation` (app, fr) — « 1 équipe · triées par… » : pluriel avec une seule équipe (fr/common.json:3593-3594 pour le site). [interface] [net]
- `join-team-list` (app, les deux) — Le filtre actif est « Toutes » alors que le site montre « Ouvertes à l'adhésion », le filtre que nomme l'étape 2. Grand vide sous la carte. [image] [mineur]
- `join-team-invitation` (app, les deux) — Description de l'équipe tronquée en plein mot : « d'allu… » / « per s… ». [interface] [mineur]
- Sans défaut : `join-team-invitation` (site, fr et en).

### join-trip

- `join-trip-detail` (site, en) — Bouton « Join Trip » à l'image ; l'étape 3 et le catalogue actuel disent « Join trip » (même changement du 18/12, capture du 16/12). [image] [net]
- join-trip.en.md, lignes 9 et 47 — La légende de l'image et le titre « Join Trip is missing » gardent l'ancienne casse. [texte d'aide] [net]
- `join-trip-detail` (site et app) — Totaux différents pour le même voyage : 107,8 km et 2 305 m sur le site, 106,9 km et 2 229 m dans l'app. [image : graine retracée entre deux passes, voir plus haut] [net]
- `join-trip-stages` (site et app) — Même écart sur l'étape 2 : 42,0 km et 1 452 m sur le site, 41,8 km et 1 440 m dans l'app. [image : graine retracée entre deux passes, voir plus haut] [net]
- `join-trip-detail` (site, les deux) — La carte est coupée en bas : borne « 40 », arrivée et « Bourg-Saint-Maurice » au ras du bord, sans échelle ni attribution. [image] [net]
- `join-trip-detail` (app, les deux) — Ni les étapes ni leur liste ne sont visibles, seulement la barre « 1 · sam. 26 » ; la légende annonce « avec ses étapes ». La carte est coupée en bas. [image] [mineur]
- `join-trip-detail` (app, fr) — « sam. 26 → dim. 27 juin / 2027 » : l'année passe seule à la ligne. [interface] [mineur]
- `join-trip-stages` (site, les deux) — La légende ouverte recouvre le milieu du tracé, environ du km 15 au km 35, dont le col. [image] [net]
- `join-trip-stages` (site, les deux) — « Annecy – Beaufort » n'a pas le même bleu dans la barre (60,94,219) et dans la légende de la carte (29,125,218). L'aide dit que la couleur est la même sous « Tous » ; ici une étape est choisie. [interface] [mineur]
- `join-trip-stages` (site, les deux) — La liste des personnes est coupée en bas : on voit seulement le haut de la cinquième pastille. [image] [net]
- `join-trip-stages` (site et app) — Bloc de date bleu sur le site, vert dans l'app ; sur le site, il est vert sous « Tous ». [interface] [incertain]
- `join-trip-stages` (app, les deux) — Le bouton « Agrandir » / « Expand » recouvre l'arrivée, le bas de la borne « 40 » et le nom de la ville. [interface] [net]
- `join-trip-stages` (app, les deux) — La légende dit « un voyage auquel vous participez », mais rien ne le montre dans le cadre (ni badge, ni « Quitter »). Sur le site, la cinquième personne coupée n'aide pas non plus. [image] [mineur]
- `join-trip-climbs-all` (site, les deux) — Dans les cartes, les montées sont en retrait par rapport au titre et aux chiffres de l'étape. Un trait séparateur reste aussi sous la dernière montée. [interface] [mineur]
- `join-trip-climbs-all` (site, les deux) — Aucun anneau, alors que l'image équivalente de la sortie (`join-ride-climbs-all`) en a un sur une montée. [image] [mineur]

### manage-roles

- `manage-roles-members` et `manage-roles-edit` (site, les deux) — Le cadre coupe le tableau juste sous la ligne de Julien Berthet, sans bord bas ; la pastille touche presque le bord. [image] [mineur]
- `manage-roles-edit` (site, les deux) — La légende dit « Le choix du rôle », mais la liste est fermée et l'anneau porte sur « Enregistrer » : les rôles proposés ne se voient pas. [image] [mineur]
- `manage-roles-edit` (app, les deux) — L'image montre le menu d'actions du membre, pas le choix du rôle. L'anneau porte aussi sur « Retirer de l'équipe », étranger à cette étape. [image] [net]
- `manage-roles-edit` (app, les deux) — Les deux anneaux vont presque jusqu'aux bords de l'écran et se touchent presque. [image] [mineur]
- `manage-roles-members` (app, les deux) — L'anneau est sur « … », alors que l'aide dit « touchez la personne ». [image ou texte d'aide] [mineur]
- `manage-roles-members` et `manage-roles-edit` (app, en) — « Organiser » au lieu de « Organizer », comme dans invite-members. [interface] [net]
- manage-roles.en.md, étape 2 — « then save » ne nomme pas le bouton, qui s'appelle « Save changes » à l'image ; le français nomme **Enregistrer**. [texte d'aide] [mineur]
- `manage-roles-members` (site et app) — La pastille de Julien Berthet n'a pas le même bleu sur le site et dans l'app. [interface] [mineur]

Non vérifié : je n'ai pas lancé `help-captures.mjs check` (interdit par le brief). Il dirait si d'autres captures datent d'avant le changement de libellés du 18/12 (9f4e503fe).

### notifications

- `notifications-settings` (app, les deux) — L'aide dit « Sous **Par type et par canal** ». L'app n'a pas ce titre : la liste commence directement par « Sorties ». La chaîne est absente de `mobile/assets/l10n/fr.json`. [texte d'aide] [net]
- `notifications-settings` (site/app, en) — Même ligne, deux libellés : « Someone joined your ride » (site), « Someone joins your ride » (app). [interface] [mineur]
- `notifications-settings` (site, les deux) — Le cadre s'arrête juste après l'en-tête « VOYAGES / TRIPS », sans aucune de ses lignes. [image] [mineur]
- `notifications-settings` (site/app) — Anneaux différents : le site entoure aussi « Activer », l'app seulement la pastille Push. [image] [mineur]
- `notifications-inbox` (app, fr) — En bas, la ligne « VC du Lac d'Annecy · il y a 18 minutes » est coupée à mi-hauteur par la barre d'onglets. L'en tombe juste. [image] [mineur]
- `notifications-inbox` (app, les deux) — « équipe · il y a N minutes » en gris très clair, peu contrasté. Le site est plus foncé. [interface] [mineur]
- `notifications-inbox` (site, les deux) — Sans défaut, hormis la carte coupée en bas, sans doute voulu.

### organize-trip

- `organize-trip-form` site et `organize-trip-stage` app (les deux langues) — Même parcours « Annecy – Beaufort », chiffres différents : 65,1 km et 789 m sur le site, 65,8 km et 855 m D+ dans l'app. Images app du 13/12, site du 19/12 ; graine retracée entre deux passes, voir plus haut. [image] [net]
- `organize-trip-form` (app, les deux) — La légende annonce « la première étape avec son parcours ». L'app ne montre aucune étape : elle s'arrête à la date. [image / texte d'aide] [net]
- `organize-trip-form` (app, les deux) — L'anneau coupe le haut de l'étiquette flottante « Nom » / « Name ». [image] [net]
- `organize-trip-form` (app, les deux) — « Heure » / « Time » coupé à mi-hauteur au-dessus du bouton Enregistrer. [image] [net]
- `organize-trip-form` (app, les deux) — Image périmée : bouton « Ajouter un fichier » / « Add a file », devenu « Ajouter une pièce jointe » en fr (9f4e503fe). « Add a file » n'existe plus non plus dans `en.json`. [image] [net]
- `organize-trip-form` (app, les deux) — L'écran est « Modifier le voyage » avec « Enregistrer », alors que l'étape parle de créer et de toucher « Créer le voyage ». [image] [mineur]
- `organize-trip-form` (site, fr) — « URL: » sans espace avant les deux-points. [interface] [mineur]
- `organize-trip-form` et `-stage` (site, en) — Formats de date mélangés : champ « 26/06/2027 08:00 », bloc de l'étape « Sat, Jun 26, 2027 · 8:00 AM ». [interface] [mineur]
- `organize-trip-form` (site, les deux) — La vignette est floue et grossie, et le tracé couvre les noms : « An•cy », « Albe•ville », « Bains » coupé au bord. Même flou sur `organize-trip-stage` (« Bourg-Sa•-Maurice »). [interface] [mineur]
- `organize-trip-stage` (site, les deux) — La légende annonce « ses lieux », mais départ et arrivée sont vides (« Choisir un lieu »). C'est l'étape 2 ; l'app montre l'étape 1, avec un lieu de départ. [image] [net]
- `organize-trip-stage` (site, les deux) — Anneau sur « Changer », alors que l'aide nomme « Choisir un parcours ». L'aide ne cite pas « Changer », affiché quand un parcours est déjà choisi. [texte d'aide] [mineur]
- `organize-trip-stage` (site, les deux) — Le parcours « Beaufort – Cormet de Roselend » descend jusqu'à Bourg-Saint-Maurice sur la carte et dans la description (« Retour en train depuis Bourg-Saint-Maurice »). Le nom ne dit pas la vraie arrivée. [image, données] [mineur]
- `organize-trip-stage` (site, les deux) — L'éditeur de description a des coins beaucoup plus arrondis que les cadres voisins (Logo, Pièces jointes). [interface] [mineur]
- `organize-trip-stage` (app, les deux) — Reste de texte coupé sous la barre de titre : « départ et d'arrivée. » / « end places. ». [image] [net]
- `organize-trip-stage` (app, les deux) — « 855 m / D+ » passe à la ligne entre le nombre et « D+ ». [interface] [mineur]
- `organize-trip-stage` (app, en) — « D+ » n'est pas traduit (`mobile/assets/l10n/en.json:2884`) ; ailleurs l'anglais dit « Gain ». [interface] [mineur]
- `organize-trip-stage` (app, les deux) — Anneau sur la date et le lieu de départ, pas sur le parcours que la légende cite. Le site entoure la date et le parcours. [image] [mineur]

### places-tags-pages

- `places-tags-pages-tags` (site, fr/en) — Le fr ouvre « Montagne » (orange, 3 contenus), l'en « Winter » (bleu, inutilisé). Cause : `edit.last()` sur une liste triée par ordre alphabétique (`places-tags-pages.help.ts`). L'app montre bien Montagne / Mountain. [image] [net]
- `places-tags-pages-tags` (site, les deux) — Image périmée : le menu de gestion n'a pas « Programme » entre « Modèles de sortie » et « Lieux », alors que `-places` l'a. Image du 13/12, « Programme » livré le 15/12 (6453ed5aa). [image] [net]
- `places-tags-pages-places` et `-tags` (site, en) — Libellés périmés : « Save changes » (l'aide dit **Save**, libellé actuel), « Edit Place » (maintenant « Edit place »), « Ride Templates » (maintenant « Ride templates »). Changés par 9f4e503fe. [image] [net]
- `places-tags-pages-places` et `-tags` (site, les deux) — Restes de l'en-tête coupés tout en haut ; fil d'Ariane coupé à gauche (« quipes », « eams »). [image] [net]
- `places-tags-pages-places` (site, les deux) — Le champ **Adresse** montre des coordonnées brutes « 45.900300, 6.130200 », alors que l'aide parle d'une adresse choisie dans une liste. L'app dit « Localisation enregistrée ». [interface] [mineur]
- `places-tags-pages-places` (app, les deux) — L'anneau des deux interrupteurs est trop étroit : il les coupe à gauche et à droite, mais laisse du vide en haut et en bas. [image] [net]
- `places-tags-pages-places` (app, les deux) — La feuille cache toute la liste, que la légende annonce. [image] [mineur]
- `places-tags-pages-places` (app, fr) — « les admins » abrégé, contre « les administrateurs » sur le site. [interface] [mineur]
- `places-tags-pages-tags` (site, les deux) — Champ **Libellé** avec sa bordure de focus bleue. [image] [mineur]
- `places-tags-pages-tags` (site/app) — Anneau différent : onglet « Sorties » sur le site, champ « Libellé » dans l'app. [image] [mineur]
- `places-tags-pages-tags` (app, les deux) — L'anneau coupe le haut de l'étiquette « Libellé » / « Label ». [image] [net]
- `places-tags-pages-tags` (app, les deux) — « Créer un tag » apparaît grisé derrière la feuille ; sur l'écran Lieux, « Créer un lieu » reste bleu. [interface] [incertain]
- `places-tags-pages-tags` (app, les deux) — La neuvième couleur (gris) est seule sur une seconde ligne. [interface] [mineur]
- `places-tags-pages-pages` (app, les deux) — Plus de la moitié basse de l'image est vide. [image] [mineur]
- `places-tags-pages-pages` (app, les deux) — Les actions sont sur une ligne à part, sous chaque titre, ce qui laisse un creux à gauche. [interface] [mineur]
- `places-tags-pages-pages` (site, les deux) — Sans défaut.

### plans

- `plans-members` (site, les deux) — Anneau très serré : il frôle le « 9 » et le « s » de « membres ». Même chose dans l'app. [image] [mineur]
- `plans-members` (site, les deux) — La ligne de Julien Berthet est rognée au ras du bas de l'avatar. [image] [mineur]
- `plans-members` (site et app) — Le nombre est répété : « 9 / 25 membres », puis « 9 membres » juste dessous. [interface] [mineur]
- `plans-members` (en) — Vocabulaire différent : badge « ADMIN » sur le site, « ADMINISTRATOR » dans l'app. « Organiser » dans l'app, « Organizer » dans l'aide et sur le site ; l'app elle-même mélange les deux (`en.json:209` et `:308`). [interface] [net]
- `plans-members` (app, fr) — La puce « Administrateur » sort du cadre à droite, en fondu : défilement normal.

### report-block

- `report-block-menu` (site, les deux) — En bas à gauche, morceau d'avatar rouge et trait de la réponse suivante, coupés. L'avatar de Thomas Girod, lui, est hors cadre. [image] [net]
- `report-block-menu` (site/app) — Anneau différent : « ⋯ » sur le site, les deux lignes « Signaler » et « Bloquer » dans l'app. [image] [mineur]
- `report-block-menu` (app, les deux) — La feuille cache le commentaire visé et son « ⋯ ». On voit surtout la page de sortie (profil, inscrits, météo), et le seul « ⋯ » visible est celui de la sortie, ce qui peut tromper. [image] [net]
- `report-block-menu` (les deux) — L'aide écrit **Bloquer…**, l'écran affiche « Bloquer Thomas Girod ». [texte d'aide] [mineur]
- `report-block-menu` (app, fr) — « pour ceux qui veulent » dans la description de la sortie de démonstration : pas épicène. [image, données] [mineur]
- `report-block-menu` (site, fr/en) — Sens différent : « Je prends le groupe rapide » / « I'll lead the fast group ». [image, données] [mineur]
- `report-block-form` (site, les deux) — Petits triangles sombres aux quatre coins : le fond assombri dépasse des coins arrondis (`padding: 0` dans `report-block.help.ts`). [image] [net]
- `report-block-form` (site, les deux) — Anneau orange peu distinct autour du bouton rouge « Envoyer ». [image] [mineur]
- `report-block-form` (site/app) — Mêmes motifs, libellés différents : « Harcèlement » / « Harcèlement ou intimidation », « Violence ou menace » / « Violence ou menaces », « Autre » / « Autre raison ». Bouton rouge sur le site, bleu dans l'app. [interface] [mineur]
- `report-block-form` (app, les deux) — Sans autre défaut.

### retouch-route

- `retouch-route-proposals` (app, les deux) — Les flèches se contredisent sur un même tracé : sur les deux rives, les flèches bleues pointent tantôt vers le nord, tantôt vers le sud. Cause probable : la réponse simulée. La boucle de la Forclaz est parcourue à l'envers de celle du lac (`frontend/e2e/help/retouch.ts`, commentaire « The lake's loop runs the other way round »), et l'app semble flécher l'original et la proposition. [image] [net]
- `retouch-route-resize` app et images site (les deux) — Conséquence du même montage : avant la proposition, le tour va vers le sud par la rive ouest ; dans la proposition, par la rive est. « Le reste ne bouge pas » est donc contredit. [image] [net]
- `retouch-route-resize` (app, les deux) — La légende annonce « la carte avec les propositions » ; l'app est prise avant de toucher Proposer et n'en montre aucune. [image / texte d'aide] [net]
- `retouch-route-resize` (app, les deux) — L'anneau de la distance déborde sur les boutons « − » et « + ». Il entoure la valeur, pas le curseur dont parle l'aide. [image] [mineur]
- `retouch-route-resize` (site/app) — 55 km visés sur le site, 54,9 dans l'app (14 pas de 1 km depuis 40,9). [image] [mineur]
- `retouch-route-resize` et `-proposals` (site, les deux) — Le départ et le nom « Annecy » sont cachés sous les boutons de zoom (il reste « cy »). « La Balme-de-… » est caché sous le bouton de légende. [interface] [net]
- `retouch-route-proposals` (site, les deux) — L'aide nomme **Tracé actuel**, **Gardé** et **Nouveau tronçon**, mais le site ne les affiche pas : la légende de la carte est repliée. L'app les montre. [image] [net]
- `retouch-route-resize` et `-proposals` (site, les deux) — Les deux images sont presque identiques : même état, la seconde est un recadrage de la première. [image] [mineur]
- `retouch-route-resize` (site, les deux) — Restes de la page derrière la fenêtre : lettres coupées à gauche et à droite, fragments d'en-tête en haut, étiquette de carte en bas. [image] [mineur]
- `retouch-route-proposals` (site et app, les deux) — Une seule proposition, alors que le texte en annonce jusqu'à trois et invite à passer de l'une à l'autre. [image] [mineur]
- `retouch-route-proposals` (app, en) — « 1 proposal » juste au-dessus de « Suggestion 1 » et « Other suggestions » (`mobile/assets/l10n/en.json:3364` ou `:3435`). [interface] [net]
- `retouch-route-proposals` (app, les deux) — Vide en bas de la carte de proposition, plus grand en en. [interface] [mineur]
- `retouch-route-proposals` (app, fr) — Le texte « Rien n'est enregistré… » est tassé en six lignes contre le bouton « Modifier les réglages ». [interface] [mineur]
- `retouch-route-proposals` (site/app) — Bouton principal inversé : « Ouvrir dans l'éditeur » en bleu sur le site, « Remplacer le tracé » en bleu dans l'app. [interface] [net]
- `retouch-route-*` (en, site et app) — « 55 % of the route » : espace avant « % » à la française. [interface] [mineur]

### ride-templates

- `ride-templates-form` (app, les deux)
  - Le trait haut de l'anneau barre le libellé flottant « Numéro de la prochaine sortie » / « Next ride number », illisible en partie — [image] — [net].
  - La légende annonce « le numéro de la prochaine sortie et ses groupes », mais aucun groupe n'est visible : l'écran s'arrête à la visibilité — [image / texte d'aide] — [net].
  - En bas, le sélecteur de visibilité n'apparaît que par une tranche de quelques pixels au-dessus d'Enregistrer — [image] — [mineur].
- `ride-templates-form` (site, les deux)
  - Dans la carte du groupe, nom, heure, vitesse et places n'ont pas de libellé ; seule « Pratique » en a un. Le « 12 » seul ne se comprend pas — [interface] — [mineur].
  - La croix du champ heure flotte au milieu du champ, en bleu, alors que les autres sont noires et à droite — [interface] — [mineur].
  - Le nom du modèle, les lieux et le texte (étape 3) sont hors cadre — [image] — [mineur, cadrage voulu par le scénario].
- `ride-templates-base` (site, les deux) : sans défaut.

### ride-weather

- `ride-weather-route` (app, les deux)
  - La légende annonce « les quatre repères et le tableau heure par heure ». L'app montre « Exposition au vent » et une frise de points, sans les quatre repères — [texte d'aide] — [net].
  - Le vent et les rafales sont tantôt à côté de la pastille (FACE, DOS), tantôt à la ligne (TRAVERS) ; en anglais, HEAD passe aussi à la ligne — [interface] — [mineur].
- `ride-weather-route` (app, en) : la dernière ligne « Rain 12 % » est coupée par le bord bas ; en français elle est entière — [image] — [mineur].
- `ride-weather-route` (site, en)
  - Ligne « Time » : « 8:30 / AM » passe sur deux lignes et touche le haut du cadre bleu, malgré des colonnes larges — [interface] — [mineur].
  - Pourcentages écrits de deux façons : « 5% » dans le tableau, « 5 % » et « 12 % » dans les cartes — [interface] — [mineur].
- `ride-weather-route` (site, fr) : « (km / 55) » et « km / 30 » coupés en fin de ligne, il manque une espace insécable — [interface] — [mineur].
- `ride-weather-groups` (site, les deux) : sans défaut. Les trois pastilles du même bleu sont normales, les groupes font le même parcours.

### send-to-gps

- `send-to-gps-menu` (site, les deux) — [image] — [net]
  - Cadrage trop serré à droite : en français « Modifier une cop » est coupé ; en anglais c'est le bouton Partager.
  - Des bouts de carte et de noms de lieux dépassent autour du menu (« La Balme-de-Thuy » à demi caché en français).
- `send-to-gps-menu` (site, en) : « FIT file, for a bike computer » passe sur deux lignes — [interface] — [mineur].
- `send-to-gps-menu` (app, les deux)
  - L'anneau entoure « Vers un appareil », un simple intitulé de section, et pas Garmin Connect, la ligne à toucher. Sur le site, il entoure le bouton GPS — [image] — [net].
  - L'étape 2 dit « Touchez Vers un appareil, puis le service » : sur le site comme dans l'app, c'est un intitulé ; on touche directement le service — [texte d'aide] — [net].
- `send-to-gps-menu` (app, en) : « FIT file, for bike computers », alors que l'aide et le site disent « for a bike computer » — [interface / texte d'aide] — [mineur].
- `send-to-gps-button` (app, les deux) : l'aide dit « touchez **GPS** », mais le bouton est une icône de flèche sans texte — [texte d'aide] — [mineur].
- `send-to-gps-services` (site, les deux) : l'anneau n'entoure que le libellé et coupe le bord droit de l'interrupteur, qu'il faudrait entourer — [image] — [net]. Cause : `getByText(gps.autoSync.label)` dans send-to-gps.help.ts.
- `send-to-gps-services` (app, les deux)
  - Le haut de l'anneau touche « Envoi automatique des parcours » / « Send routes automatically » — [image] — [mineur].
  - L'anneau de « Connecter » est dessiné à l'intérieur du bouton, dont la bordure dépasse — [image] — [mineur].
- `send-to-gps-services` (app, fr) : la dernière section est coupée à mi-hauteur du texte par la barre de navigation — [image] — [mineur].
- `send-to-gps-services` (fr, site et app) : « 1 juin 2026 » au lieu de « 1er juin » — [interface] — [mineur]. Même défaut dans les images webhook françaises : « lun. 1 juin », « lundi 1 juin 2026 ».
- `send-to-gps-services` (site et app) : « Hammerhead » sur le site, « Hammerhead Karoo » dans l'app — [interface] — [mineur].
- `send-to-gps-button` (site, les deux) : sans défaut.

### sign-in

- `sign-in-login` (app, les deux)
  - Le lien s'affiche « Mot de passe oublié » / « Forgot password » ; l'aide écrit « Mot de passe oublié ? » — [interface / texte d'aide] — [mineur].
  - « Se connecter avec une clé d'accès », cité par l'aide, est absent — [image] — [incertain : l'aide précise « si l'appareil en gère »].
  - L'anneau n'entoure que « Créer un compte » ; la légende cite aussi les boutons pour se connecter — [image] — [mineur].
- `sign-in-login` (site, les deux)
  - L'anneau de « Créer un compte » colle au texte et au « ? » qui précède — [image] — [mineur].
  - Le bouton « Se connecter » n'est pas entouré, les trois autres commandes le sont — [image] — [mineur].
- `sign-in-register` (app, les deux) : le titre de l'écran reste « Connexion » / « Login » sur le formulaire d'inscription — [interface] — [net].
- `sign-in-register` (site et app, en) : « Camille Martin » sert aussi en anglais, alors que sign-in-continue-as montre « Alex Morgan » — [image] — [mineur].
- `sign-in-continue-as`, `sign-in-team-site` (site, les deux) : le nom de domaine est coupé au trait d'union dans continue-as (« vc-lac- / annecy.example.com ») — [interface] — [mineur]. Rien d'autre en français ; en anglais, team-site a le libellé périmé du tableau.
- Toutes les cartes du site : un léger reste gris aux coins bas arrondis — [image] — [mineur, à peine visible].

### webhook

- `webhook-form` (app, fr) : « Envoyer un message de test » est coupé à mi-lettres par la barre d'Enregistrer ; en anglais le bouton est entier — [image] — [net].
- `webhook-form`, `webhook-test` (app) : derrière la feuille, le fond n'est pas au même endroit en français (« Activer les publications ») et en anglais (« Enable rides ») — [image] — [mineur].
- `webhook-test` (app, les deux)
  - Réussite affichée en bleu (en vert sur le site). Le texte est en haut du bandeau, la croix plus bas, avec un vide dessous — [interface] — [mineur].
  - Le texte d'introduction est coupé à mi-lettres sous le titre — [image] — [mineur].
  - Le bouton « Envoyer un message de test » n'est pas visible — [image] — [mineur].
  - « Dernier envoi » reste au 1er juin après le test — [image] — [incertain : réponse simulée].
- `webhook-comments-form` (site, fr) : « Le texte part tel quel, environ deux minutes après avoir été écrit, même pour une équipe privée » : ordre maladroit, « même pour… » semble porter sur le délai — [interface] — [mineur].
- `webhook-form`, `webhook-test` (site, fr) : sans autre défaut que « 1 juin » dans la première.

### write-post

- `write-post-menu` (site, les deux) : « Dépublier » et « Annuler la publication » en jaune clair sur blanc, contraste nettement insuffisant — [interface] — [net]. Cause : `color="warning"`, PostDetailPage.tsx:225 et 228 ; même couleur dans PublicationHeader.tsx:121 et 124 et AdDetailPage.tsx:268.
- `write-post-menu` (site, les deux) : la légende annonce « modifier, dépublier, annuler, supprimer », mais l'anneau laisse Modifier dehors, car c'est le bouton au-dessus — [image] — [mineur].
- `write-post-menu` (app, les deux)
  - « Modifier » n'est pas dans le menu : c'est le crayon de la barre du haut, sans anneau et assombri — [texte d'aide / image] — [mineur].
  - Le programme de juin est daté du « jeudi 10 décembre à 23:36 », la vraie date de prise de vue — [image] — [net].
- `write-post-menu` (app, en) : « On behalf of the t… » est tronqué — [interface] — [net].
- `write-post-menu` (app, les deux) : « samedi 12 : Tour du lac d'Annecy », alors que la sortie du samedi 12 juin de ride-weather suit la boucle de la Forclaz (55,4 km), que ce programme place le 19 — [image, données] — [net, mais visible seulement en comparant deux pages]. Les jours de la semaine sont justes pour 2027.
- `write-post-media` (site, les deux) : le bas de la carte « Pièces jointes » est coupé juste sous le bouton, sans bordure basse — [image] — [mineur].
- `write-post-media` (app, les deux)
  - L'anneau entoure tout le texte, au lieu de « Ajouter une image » comme sur le site — [image] — [net].
  - Le bas est coupé : en français à travers « 649 o », en anglais sur une tranche du bouton d'ajout. Ce bouton, nommé par l'aide, n'est donc pas visible — [image] — [net].
  - Le titre « Texte » colle à la barre du haut — [image] — [mineur].
- `write-post-media` (site et app, en) : le maillot porte « VC », initiales du club français, alors que le club anglais est Annecy Lakeside Cycling — [image] — [mineur].
- `write-post-editor` (app, les deux) : une tranche bleue de la vignette du maillot dépasse sous la barre du haut — [image] — [mineur].
- `write-post-editor` (site et app, fr) : « Le public voit la signature de l'équipe », alors que la visibilité choisie est « Équipe uniquement » et que l'aide parle des membres — [interface] — [mineur].
- `write-post-editor` (site, les deux) : pas de défaut d'image.
