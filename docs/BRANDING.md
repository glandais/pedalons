# Pédalons — Identité visuelle et thème

La charte de Pédalons : logo et icônes générées, palette et code couleur métier, typographie,
rayons, espacements, iconographie, composants signature, ton éditorial. Deux sources portent ces
valeurs ; elles s'accordent sur le code couleur métier — et doivent continuer à s'accorder — mais
chacune fait foi sur autre chose. À lire avant de changer une couleur dans l'une d'elles :

| Source | Fait foi sur | Ne fait pas foi sur |
|---|---|---|
| **Ce fichier** | Icônes et fichiers générés, méta/SEO, le thème **web** tel que Mantine le rend (variables CSS, échelles de nuances, valeurs par défaut des composants), et tout ce qu'aucun code ne porte : typographie, rayons, ombres, espacements, iconographie, composants signature, lexique français | Les valeurs Flutter |
| [`mobile/lib/core/theme/`](../mobile/lib/core/theme/) (`pdl_colors.dart`, `pdl_tokens.dart`, `pdl_typography.dart`) | Les jetons de l'app **Flutter** — et le *seul* endroit où vivent les **paires sombres dérivées des fonds doux de badge**, puisqu'aucune maquette ne fournissait de mode sombre. `pdl_colors.dart` documente la règle de dérivation et la vérifie sur les cinq paires que ce fichier publie | Le web |

Pour le web, le code reste la référence :
[`frontend/src/lib/theme.ts`](../frontend/src/lib/theme.ts). Quand un tableau de ce fichier le
contredit, c'est `theme.ts` qui a raison — et ce fichier qu'il faut corriger.

Le **design system « Pédalons »** de claude.ai, que lisent `/design` et les maquettes
(https://claude.ai/artifact/JrjsweYBAcFdevAGV7guVD), n'est **pas** une troisième source : c'est
une copie dérivée de ce fichier et des deux codes ci-dessus. Changer une valeur ici, dans
`theme.ts`, `pdl_colors.dart` ou `brand-colors.yaml`, c'est aussi mettre à jour
[`docs/design-system/project/`](design-system/README.md) et republier l'artefact (ledger `BRAND-11`).

**Le code couleur métier est sémantique, jamais esthétique** : une couleur = un type d'entité, un
statut, un rôle, un revêtement ou une catégorie de col. Il a **une source unique**,
[`contracts/brand-colors.yaml`](../contracts/brand-colors.yaml) (§3.6), dont `pnpm generate-brand-colors`
tire `badgeColors.generated.ts` au web et `enum_colors.generated.dart` au mobile : le changer
ailleurs n'est pas possible, et le changer là change les deux clients.

Trois pièges à connaître :

- **Le minimum de 44 px est une règle tactile.** Le web descend volontairement à 36 px au-delà de
  48 em. Ne pas lire la feuille de style des maquettes comme une spécification web sur ce point.
- **Ne jamais introduire les variables CSS `--pdl-*` dans le site.** Ce sont les variables du moteur
  de maquettage (le §9 en donne le jeu complet, clair et sombre ; [`pedalons.css`](pedalons.css)
  est le sous-ensemble en mode clair qu'ont chargé les écrans mobile v2, et fait foi sur leurs
  métriques). Le site exprime déjà la même
  charte en thème Mantine : une seconde couche de variables créerait deux sources de vérité. Les
  classes de jetons Flutter `Pdl*` sont une autre affaire — c'est le vrai thème de l'app, et elles
  sont justes.
- **Le mode sombre des fonds doux de badge n'est pas ici en entier.** Ce fichier n'en publie que
  cinq paires ; les autres ont été **dérivées** pour la v2 par la règle
  `soft(sombre) = nuance 9 × 0,5`, `on-soft(sombre) = nuance 0`. La table complète vit dans
  [`pdl_colors.dart`](../mobile/lib/core/theme/pdl_colors.dart), qui fait foi là-dessus.

Les §1 et §4 à §9 viennent de la charte écrite le 25 juillet 2026 pour produire les maquettes de la
v2, à partir du code de l'époque (`theme.ts`, `index.css`, les composants, les jetons Flutter,
`locales/fr/common.json`). Son périmètre est celui d'un membre : consultation et participation ;
l'administration, la création et l'édition n'y sont pas décrites.

---

## 1. Essence de marque

Pédalons est une **plateforme de club cycliste multi-tenant**. L'identité visuelle est
délibérément **sobre, utilitaire et dense en information** : elle ne cherche pas l'effet, elle
sert la lecture rapide d'un contenu très structuré (une sortie a une date, des groupes, des
places, un parcours ; un parcours a une distance, un dénivelé, un revêtement, un profil).

Trois principes :

1. **La donnée avant la décoration.** Chaque carte affiche des statistiques chiffrées avec icône.
   Pas d'illustration gratuite : quand il n'y a pas de photo, on met un dégradé porteur de sens
   (couleur du type de contenu) et l'icône du type.
2. **Le code couleur est sémantique, jamais esthétique.** Une couleur = un type d'entité, un
   statut, un rôle, un revêtement ou une catégorie de col. Ne jamais recolorer une carte « pour
   varier ».
3. **Parité clair / sombre stricte.** Le produit suit la préférence système (`auto`). Tout écran
   existe dans les deux modes ; les vignettes cartographiques elles-mêmes existent en deux versions
   (`thumbnailLight` / `thumbnailDark`).

**Par défaut, le produit est en mode clair** (fond blanc ; `useResolvedColorScheme`, le remplaçant de
`useComputedColorScheme('light')` qui tient compte du SSR, retombe sur `light` partout dans le code), mais le mode sombre est un citoyen de première classe, pas une
option dégradée.

---

## 2. Logo & icône

| Élément | Valeur |
|---|---|
| Concept | Lettre « P » stylisée en cadre de vélo (tube, guidon, fourche), dessinée dans Inkscape |
| Fond de l'icône | `#228be6` (bleu de marque, Mantine `blue-6`) |
| Forme du « P » | `#fd7e14` (orange de marque, Mantine `orange-6`) |
| Support | Carré arrondi, rayon 96 px sur canevas 512×512 (≈ 18,75 % du côté) |

Le bleu `#228be6` et l'orange `#fd7e14` sont **les couleurs de l'icône**, pas la couleur primaire
de l'interface. L'interface est **indigo**. Cette dissociation est volontaire et doit être
conservée : le logo reste bleu/orange, les boutons restent indigo.

Dans l'en-tête web, le nom du produit est écrit en texte, pas en logotype :
`Text size="xl" fw={700} c="primary"` → **« Pédalons » en indigo, 20 px, graisse 700**.

L'accent aigu est significatif : le produit s'écrit **Pédalons** dans toute l'interface (le
dépôt s'appelle `tribly`, ce n'est pas un nom de marque).

### 2.1 Fichiers d'icône

Toutes les icônes sont générées depuis `assets/icon.svg` par `scripts/generate-icons.sh` (options
`--web`, `--mobile`, `--karoo`, `--garmin`, `--all`).

**Source** (`assets/`) :

| Fichier | Taille | Rôle |
|---|---|---|
| `inkscape.svg` | 512×512 | Source maîtresse (éditable dans Inkscape) |
| `icon.svg` | 512×512 | SVG nettoyé (entrée de la génération) |
| `icon-1024.png` | 1024×1024 | Intermédiaire rastérisé (généré) |

**Web** (`frontend/public/`, via `--web` / `pnpm generate-icons`) :

| Fichier | Taille | Rôle |
|---|---|---|
| `icon.svg` | 512×512 | Favicon SVG (copie de la source) |
| `favicon.ico` | multiple | Favicon navigateur |
| `pwa-64x64.png` | 64×64 | Petite icône PWA |
| `pwa-192x192.png` | 192×192 | Icône PWA |
| `pwa-512x512.png` | 512×512 | Grande icône PWA |
| `apple-touch-icon-180x180.png` | 180×180 | Écran d'accueil iOS |
| `maskable-icon-512x512.png` | 512×512 | PWA *maskable* (zone de sécurité) |

**Mobile** (`mobile/`, via `--mobile` / `dart run flutter_launcher_icons`) :

| Fichier | Taille | Rôle |
|---|---|---|
| Icônes de lancement Android/iOS | variables | Générées par flutter_launcher_icons depuis `icon-1024.png` |
| `ios/Runner/Assets.xcassets/LaunchImage.imageset/LaunchImage.png` | 168×168 | Image de lancement iOS @1x |
| `ios/Runner/Assets.xcassets/LaunchImage.imageset/LaunchImage@2x.png` | 336×336 | Image de lancement iOS @2x |
| `ios/Runner/Assets.xcassets/LaunchImage.imageset/LaunchImage@3x.png` | 504×504 | Image de lancement iOS @3x |
| `android/app/src/main/res/drawable-{m,h,xh,xxh,xxxh}dpi/ic_stat_notification.png` | 24→96 | Petite icône de notification Android |

L'icône de notification n'est **pas** l'icône de lancement : Android n'en garde que le canal alpha
et peint en blanc tout pixel restant, si bien que l'icône de lancement s'afficherait en carré blanc,
le P avalé par son propre fond. `generate_android_notification_icon` garde donc ce qui est *orange*
dans `icon.svg` — le P vélo — et jette tout le reste, bordure comprise.

**Karoo** (`karoo/app/src/main/res/`, via `--karoo`) : `mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher.png`,
de 48×48 à 192×192, alpha aplati sur fond `#228be6`.

**Garmin** (`garmin-app/resources/drawables/`, via `--garmin`) : `launcher_icon.png`, 60×60, RGB
16 bits, alpha aplati sur fond `#228be6`.

### 2.2 Méta / SEO

| Propriété | Valeur |
|---|---|
| Theme-color navigateur / splash | `#228be6` |
| Titre | Par page, construit par `src/lib/seo.ts` à partir du `meta()` de la route ; à défaut, le nom d'application du domaine (`appName` de `/api/config`, sinon `Pédalons`) |
| Description | Par page ; à défaut, la clé i18n `home.subtitle` (« Votre plateforme pour organiser vos sorties cyclistes ») |
| Image Open Graph | `/og-image.png`, 1200×630 — défaut du site ; une page qui a sa propre image l'utilise (voir [frontend/docs/LINK_PREVIEW.md](../frontend/docs/LINK_PREVIEW.md)) |
| `<title>` statique | `Pédalons` dans `index.html` — repli pour la SPA de dev sans JS uniquement, retiré par le serveur SSR |

---

## 3. Palette

### 3.1 Thème web

| Propriété | Valeur |
|---|---|
| Couleur primaire | `primary`, couleur virtuelle associée à Mantine `indigo` |
| Police | Inter, system-ui, sans-serif (pile complète au §4.1) |
| Rayon par défaut | `md` (8 px) |
| Schéma de couleurs | `auto` (suit la préférence système) |
| Contraste automatique | Activé (`autoContrast: true`, `luminanceThreshold: 0.3`) |
| Surcharges de contraste | `cssVariablesResolver` (`theme.ts`) : `primary` une nuance plus foncée en clair (aplat 7, liens 8), `dimmed` hors palette, liens en `primary-3` en sombre — pour tenir 4,5:1 (WCAG 1.4.3) |

**Couleurs virtuelles** — à employer plutôt que les couleurs brutes pour tout ce qui porte un sens :

| Jeton | Associé à | Aplat clair | Aplat sombre | Emploi |
|---|---|---|---|---|
| `primary` | `indigo` | `#4263eb` (7) | `#3b5bdb` (8) | Boutons, liens, états actifs |
| `success` | `green` | `#40c057` (6) | `#2f9e44` (8) | Actions positives, publié |
| `warning` | `yellow` | `#fab005` (6) | `#f08c00` (8) | États de vigilance |
| `danger` | `red` | `#fa5252` (6) | `#e03131` (8) | Actions destructrices, erreurs |

### 3.2 Jetons sémantiques — mode clair et mode sombre

Valeurs exactes issues de Mantine 9 (palettes par défaut inchangées depuis Mantine 8).

| Rôle | Clair | Sombre | Jeton Mantine |
|---|---|---|---|
| Fond de page | `#ffffff` | `#242424` | `--mantine-color-body` |
| Surface (carte, panneau) | `#ffffff` | `#242424` | `Paper` = fond du body + bordure |
| Surface alternée / champs | `#f8f9fa` | `#2e2e2e` | `gray-0` / `dark-6` |
| Surface élevée (menu, modale, popover) | `#ffffff` + ombre `md` | `#2e2e2e` + ombre `md` | `--mantine-color-default` |
| Survol de surface | `#f8f9fa` | `#3b3b3b` | `--mantine-color-default-hover` |
| Texte sur surface par défaut | `#000000` | `#ffffff` | `--mantine-color-default-color` |
| Bordure standard | `#ced4da` | `#424242` | `--mantine-color-default-border` |
| Bordure discrète (séparateur) | `#dee2e6` | `#2e2e2e` | `gray-3` / `dark-6` |
| Texte primaire | `#000000` | `#c9c9c9` | `--mantine-color-text` |
| Texte accentué (titres) | `#000000` | `#ffffff` | `--mantine-color-bright` |
| Texte secondaire / atténué | `#666d75` | `#9a9a9a` | `--mantine-color-dimmed` — hors palette : 4,71:1 sur `gray-1`, 4,83:1 sur `#2e2e2e` |
| Texte orange (écart, réglage modifié) | `#c2410c` | `orange` de Mantine | `--mantine-color-orange-text` — hors palette en clair : 5,18:1 sur blanc, `orange-9` n'y fait que 4,3:1 |
| Texte d'avertissement (« Dépublier », « Annuler », badge « Masqué aux membres ») | `#a35200` | `yellow` de Mantine | `--mantine-color-warning-text` — hors palette en clair : 5,58:1 sur blanc, 5,0:1 sur `yellow-1` ; pour un `Menu.Item`, `c={WARNING_TEXT}` (`theme.ts`) et non `color="warning"` |
| Texte d'espace réservé | `#adb5bd` | `#696969` | `--mantine-color-placeholder` |
| Lien / ancre | `#3b5bdb` | `#91a7ff` | `--mantine-color-anchor` (`primary-8` / `primary-3`) |
| Texte d'erreur | `#fa5252` | `#e03131` | `--mantine-color-error` |
| **Primaire de marque (indigo)** | `#4263eb` | `#3b5bdb` | `primary` rempli |
| Primaire — survol | `#3b5bdb` | `#364fc7` | `primary` rempli survol |
| Primaire — fond doux | `#dbe4ff` | `#1b2864` | `primary` variante *light* |
| Primaire — texte sur fond doux | `#364fc7` | `#edf2ff` | `primary-light-color` |
| Anneau de focus | `#4263eb` | `#748ffc` | `primary-text` (`index.css`) — 4,98:1 sur blanc, 5,23:1 sur `#242424`, 4,58:1 sur `#2e2e2e` |
| Succès | `#40c057` | `#2f9e44` | `success` → green |
| Succès — fond doux | `#d3f9d8` | `#16451f` | green variante *light* |
| Alerte / avertissement | `#fab005` | `#f08c00` | `warning` → yellow |
| Alerte — fond doux | `#fff3bf` | `#733c00` | yellow variante *light* |
| Erreur / danger | `#fa5252` | `#e03131` | `danger` → red |
| Erreur — fond doux | `#ffe3e3` | `#651515` | red variante *light* |
| Neutre / inactif | `#868e96` | `#343a40` | gray |
| Neutre — fond doux | `#f1f3f5` | `#111315` | gray variante *light* |
| Désactivé (fond) | `#e9ecef` | `#2e2e2e` | `--mantine-color-disabled` |
| Désactivé (texte) | `#adb5bd` | `#696969` | `--mantine-color-disabled-color` |
| Désactivé (bordure) | `#dee2e6` | `#424242` | `--mantine-color-disabled-border` |
| Voile / superposition | `rgba(255,255,255,0.9)` | `rgba(36,36,36,0.9)` | `OVERLAY_BG` |
| Voile opaque | `rgba(255,255,255,0.95)` | `rgba(36,36,36,0.95)` | `OVERLAY_BG_SOLID` |

### 3.3 Couleurs d'accent

| Accent | Clair (nuance 6) | Sombre (nuance 8) | Emploi |
|---|---|---|---|
| Bleu de marque | `#228be6` | `#1971c2` | Logo, sorties, liens, tracé de parcours |
| Orange de marque | `#fd7e14` | `#e8590c` | Logo, gravel, annonces « recherche », bannières |
| Raisin (grape) | `#be4bdb` | `#9c36b5` | Publications (posts), rôle administrateur, col HC |
| Turquoise (teal) | `#12b886` | `#099268` | Voyages, revêtement mixte |
| Violet | `#7950f2` | `#6741d9` | Dégradé des cartes d'équipe |
| Cyan | `#15aabf` | `#0c8599` | Fin du dégradé « sortie » |
| Rose (pink) | `#e64980` | `#c2255c` | Fin du dégradé « publication » |
| Citron vert (lime) | `#82c91e` | `#66a80f` | Avatars d'équipe (rotation par hachage) |

### 3.4 Variantes Mantine : aplat et fond doux

Règle générale du produit : **les aplats (`filled`) utilisent la nuance 6 en clair et la nuance 8
en sombre** (plus foncée, plus contrastée ; codifié côté Flutter dans
`BrandColors.resolve(light, dark, brightness)`).

| Couleur | Aplat clair (6) | Aplat sombre (8) |
|---|---|---|
| indigo | `#4c6ef5` | `#3b5bdb` |
| blue | `#228be6` | `#1971c2` |
| green | `#40c057` | `#2f9e44` |
| red | `#fa5252` | `#e03131` |
| yellow | `#fab005` | `#f08c00` |
| orange | `#fd7e14` | `#e8590c` |
| grape | `#be4bdb` | `#9c36b5` |
| teal | `#12b886` | `#099268` |
| gray | `#868e96` | `#343a40` |
| violet | `#7950f2` | `#6741d9` |
| cyan | `#15aabf` | `#0c8599` |
| pink | `#e64980` | `#c2255c` |
| dark | `#2e2e2e` | `#1f1f1f` |
| lime | `#82c91e` | `#66a80f` |

La variante **`light`** (fond doux) pose un fond teinté qui change aussi avec le mode. En clair,
c'est la **nuance 1**, pas la nuance 0 — cela a changé avec Mantine 8, et les valeurs ci-dessous
sont celles réellement rendues (les jetons Flutter portent bien `#DBE4FF` pour indigo). Elle se voit
sur tous les badges du produit ; le *texte* posé dessus est en nuance 9 en clair et en nuance 0 en
sombre.

| Couleur | Fond clair (nuance 1) | Fond sombre |
|---|---|---|
| indigo | `#dbe4ff` | `rgba(27, 40, 100, 1)` |
| blue | `#d0ebff` | `rgba(12, 50, 86, 1)` |
| green | `#d3f9d8` | `rgba(22, 69, 31, 1)` |
| red | `#ffe3e3` | `rgba(101, 21, 21, 1)` |
| grape | `#f3d9fa` | `rgba(67, 23, 78, 1)` |
| orange | `#ffe8cc` | `rgba(109, 36, 8, 1)` |
| yellow | `#fff3bf` | `rgba(115, 60, 0, 1)` |
| gray | `#f1f3f5` | `rgba(17, 19, 21, 1)` |

### 3.5 Échelles complètes (référence Mantine)

| Couleur | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|---|
| dark | `#C9C9C9` | `#b8b8b8` | `#828282` | `#696969` | `#424242` | `#3b3b3b` | `#2e2e2e` | `#242424` | `#1f1f1f` | `#141414` |
| gray | `#f8f9fa` | `#f1f3f5` | `#e9ecef` | `#dee2e6` | `#ced4da` | `#adb5bd` | `#868e96` | `#495057` | `#343a40` | `#212529` |
| red | `#fff5f5` | `#ffe3e3` | `#ffc9c9` | `#ffa8a8` | `#ff8787` | `#ff6b6b` | `#fa5252` | `#f03e3e` | `#e03131` | `#c92a2a` |
| pink | `#fff0f6` | `#ffdeeb` | `#fcc2d7` | `#faa2c1` | `#f783ac` | `#f06595` | `#e64980` | `#d6336c` | `#c2255c` | `#a61e4d` |
| grape | `#f8f0fc` | `#f3d9fa` | `#eebefa` | `#e599f7` | `#da77f2` | `#cc5de8` | `#be4bdb` | `#ae3ec9` | `#9c36b5` | `#862e9c` |
| violet | `#f3f0ff` | `#e5dbff` | `#d0bfff` | `#b197fc` | `#9775fa` | `#845ef7` | `#7950f2` | `#7048e8` | `#6741d9` | `#5f3dc4` |
| **indigo** | `#edf2ff` | `#dbe4ff` | `#bac8ff` | `#91a7ff` | `#748ffc` | `#5c7cfa` | **`#4c6ef5`** | `#4263eb` | `#3b5bdb` | `#364fc7` |
| blue | `#e7f5ff` | `#d0ebff` | `#a5d8ff` | `#74c0fc` | `#4dabf7` | `#339af0` | `#228be6` | `#1c7ed6` | `#1971c2` | `#1864ab` |
| cyan | `#e3fafc` | `#c5f6fa` | `#99e9f2` | `#66d9e8` | `#3bc9db` | `#22b8cf` | `#15aabf` | `#1098ad` | `#0c8599` | `#0b7285` |
| teal | `#e6fcf5` | `#c3fae8` | `#96f2d7` | `#63e6be` | `#38d9a9` | `#20c997` | `#12b886` | `#0ca678` | `#099268` | `#087f5b` |
| green | `#ebfbee` | `#d3f9d8` | `#b2f2bb` | `#8ce99a` | `#69db7c` | `#51cf66` | `#40c057` | `#37b24d` | `#2f9e44` | `#2b8a3e` |
| lime | `#f4fce3` | `#e9fac8` | `#d8f5a2` | `#c0eb75` | `#a9e34b` | `#94d82d` | `#82c91e` | `#74b816` | `#66a80f` | `#5c940d` |
| yellow | `#fff9db` | `#fff3bf` | `#ffec99` | `#ffe066` | `#ffd43b` | `#fcc419` | `#fab005` | `#f59f00` | `#f08c00` | `#e67700` |
| orange | `#fff4e6` | `#ffe8cc` | `#ffd8a8` | `#ffc078` | `#ffa94d` | `#ff922b` | `#fd7e14` | `#f76707` | `#e8590c` | `#d9480f` |

### 3.6 Code couleur métier (à respecter à la lettre)

La table fait foi dans [`contracts/brand-colors.yaml`](../contracts/brand-colors.yaml), et nulle
part ailleurs : pour chaque énumération du contrat, la **famille** de chaque valeur, le **style** de
la série, et les dégradés de repli. Après l'avoir éditée, `pnpm generate-brand-colors` (depuis
`frontend/`) régénère `frontend/src/lib/badgeColors.generated.ts` et
`mobile/lib/core/theme/enum_colors.generated.dart` ; le générateur refuse une valeur absente du
contrat, une valeur du contrat sans famille et une famille hors liste. Seul le choix de la famille
est partagé : le web la rend en nuances Mantine (nuance 6 en aplat, 8 en sombre, fond doux du §3.4),
le mobile par `PdlFamilyTone` dans `enum_colors.dart`.

Ce que la table ne dit pas d'elle-même :

- **Doux par défaut, aplat pour les catégories de col et les types de point de parcours** (`style: filled`). En aplat, le jaune
  de `CAT3` porte un texte foncé (`#212529`), les autres du blanc — `autoContrast` au web, `onFill`
  au mobile.
- **`WaypointType`** (points de parcours d'auteur, `WEB-100` C3d) : un pictogramme Tabler (§6) sur
  un disque de la famille du type. Sur la carte et le profil, nuance 6 dans les deux thèmes
  (les aplats sombres s'éteignent sur un fond de carte sombre), anneau blanc de
  2 px, pictogramme `#212529` si la luminance du disque dépasse 0,3 (jaune, orange, teal et vert),
  blanc sinon — même règle au web (`isLightColor`) et au mobile (`Color.computeLuminance`) ;
  dans la liste et la popup, `ThemeIcon` en aplat (nuance du thème, §3.4). Rouge réservé au
  `DANGER`, vert au `REAL_START` comme le départ (§3.7), raisin au `SUMMIT` comme `HC`.
- **`ROAD` est gris doux partout**, badge comme trait de rappel. Le near-black `dark` qu'il portait
  au web (et en trait de rappel au mobile) n'est plus une famille de badge : sa famille est `gray`,
  comme `DRAFT`, `MEMBER` et `TEAM`.
- **La pratique d'un groupe** (`Practice`, `WEB-232`) reprend les familles du type de revêtement du même nom
  (`ROAD` gris, `GRAVEL` orange, `MTB` vert), en doux : « Gravel » a une seule couleur, qu'il dise le
  groupe ou le parcours. La pastille s'affiche dans le formulaire de sortie ou de modèle et sur le
  détail d'une sortie ou d'un groupe, pas sur les cartes de liste ni dans l'agenda.
- **Une valeur inconnue** d'un client en retard sur le contrat se rend en `gray`.
- **Le revêtement d'une piste (`TrackSurface`) n'est jamais un badge** : absent de `brand-colors.yaml`, il se rend en
  trait, dans la palette « carte routière » (`WEB-403`, choisie le 2026-12-24), dont la nuance dépend du **ton du fond
  de carte** (`MapPalette.surface` / `MAP_PALETTE`, générés de `contracts/map-colors.yaml`, §3.7). **Plein pour
  l'asphalte, tireté pour le reste** (`dashedSurfaces` : gravier, terre, sentier, inconnu ; un tireté
  serré, `surfaceDash`) : c'est ce qui se lit en premier. Asphalte presque noir (gris clair sur un fond sombre), dégradé gris bleuté, gravier, terre et sentier en
  bruns de plus en plus foncés, inconnu mauve, hors réseau teal. Ces bruns n'existent pas chez Mantine : les
  couleurs y sont en hexadécimal, vérifiées par `scripts/check-map-colors.mjs`.
- **Le trafic à attendre sur l'asphalte** (`TrackTraffic`, `WEB-403`, `MOB-305`) remplace la couleur de `PAVED` quand il est connu, selon
  le code des cartes routières : `CALM` gris (blanc sur un fond sombre), `MODERATE` jaune, `BUSY` orange, `HEAVY` rouge.
  Ce rouge dit une route principale, pas un danger ; **jamais de vert**, qui dirait « allez-y ».
  Toujours en mots (« Asphalte, trafic faible / modéré / soutenu / dense »), avec la mention « Trafic estimé d'après le
  type de route, et non mesuré sur place. »
- **Le verdict du vent d'un parcours** (`RouteWindVerdict`, panneau de choix de la feuille de sortie) :
  `suited` teal, `cross` gray, `unsuited` orange, en doux, les familles du vent relatif. Ce n'est pas
  une énumération de l'API (`local: true` dans `brand-colors.yaml` : le générateur écrit le type
  TypeScript et l'énumération Dart), et il informe sans juger : ni vert ni rouge.
- **Le vent relatif** (`RelativeWind`, météo des sorties) : `TAIL` teal, `CROSS` gray, `HEAD`
  orange, en doux. La couleur n'y porte **jamais seule** : barre d'exposition et points de passage
  la doublent toujours du libellé (« Vent de face », « de travers », « dans le dos ») et d'une
  flèche orientée. **Sur la carte** d'un groupe (mode « Météo »,
  `WEB-115`, `MOB-91`), le vent colore le tracé en trait, pas en badge : la famille du badge, nuance
  du **ton du fond** (`MapPalette.wind` / `MAP_PALETTE`, §3.7). Un tronçon sans vent connu prend le
  **bleu neutre** de la pente (`slope.neutral` du ton — `MOB-105`), **jamais le gris**, qui dirait
  « de travers », ni la couleur d'un groupe ou d'une étape, qui pourrait se lire comme un vent. La carte a toujours sa légende en mots (« Dos 32 km · Travers 18 km · Face
  40 km »), et le mode est exclusif de la pente et du revêtement : le gris du travers s'y confondrait
  avec l'asphalte. Les **conditions météo** (soleil, pluie…) n'ont pas de couleur : leur icône prend
  celle du texte. Leur en donner une passerait par le YAML, jamais par une table dans un client.
- **Les états dérivés côté client** — « J'y vais » (indigo), « Terminée » / « Terminé » (gris
  foncé ; « Terminé » pour un voyage), « Supprimé »
  (rouge **en aplat**, pour se distinguer de `CANCELLED`) — ne sont portés par aucune énumération :
  ils restent hors du YAML (`PdlDerivedTones` au mobile, `DeletedBadge` au web).
- **Les dégradés de repli** (image d'une carte sans photo, 135°) sont des paires de nuances Mantine
  (`blue-6` → `cyan-5` pour une sortie…) ; le générateur en tire les variables CSS du web et les
  hexadécimaux du mobile.

Les libellés de ces valeurs viennent des traductions de chaque client ; le lexique est au §8.2.

### 3.7 Couleurs cartographiques

**Source unique** : [`contracts/map-colors.yaml`](../contracts/map-colors.yaml). Après l'avoir éditée,
`pnpm generate-map-colors` (depuis `frontend/`) régénère `frontend/src/lib/mapColors.generated.ts`
(`MAP_PALETTE`, `MAP_STROKE`) et `mobile/lib/core/theme/map_colors.generated.dart` (`MapPalette`,
`MapStroke`), plus `contracts/static-map-colors.generated.ts`, la copie des vignettes à reporter dans le
dépôt static-map (ledger `OPS-77`) ; la CI échoue si l'on modifie le YAML sans régénérer, et `node scripts/check-map-colors.mjs`
(dans `pnpm check`) le vérifie contre les fonds mesurés (`contracts/map-basemap-samples.yaml`) :
contraste avec le liseré, part de la carte où le tracé se fond dans le sol, ressemblance avec une route
du fond, séparation des couleurs affichées ensemble (vision normale et daltonisme). Jamais de table
de couleurs de tracé dans un composant.

**Le ton vient du fond de carte, pas du thème.** Deux tons : *clair* (Route, Gravel, OSM, IGN, SCAN 25,
Michelin) et *sombre* (Route sombre, IGN satellite, Esri satellite). Un satellite est sombre en plein
jour et un fond clair le reste en thème sombre : le web le lit par `useMapPalette()`
(`isDarkBasemap` du fond choisi), le mobile par `ResolvedMapStyle.tone`, passé en `tone` à chaque
`PdlMap` et `PdlMapHero`. Règle : **carte = ton du fond ; graphique (profil, bande de vent, échelle
au-dessus du profil, répartition du revêtement) = ton du thème** (`useThemePalette()`,
`toneOfBrightness`) ; **échantillon** (pastille d'une fiche, panneau « Légende » d'une carte,
`TraceSwatch` / `PdlColorTrack`) **= ton du fond**, avec liseré, pour être identique au tracé.

**Un liseré opaque sous chaque tracé** (`casing` du ton : blanc en clair, `#101113` en sombre), et
l'opacité de tous les tracés vaut 1 : un tracé translucide prend la couleur du sol. Géométrie
(`stroke`, px au web, dp au mobile) :

| Trait | Largeur | Liseré (de chaque côté) | Particularité |
|---|---|---|---|
| `track` | 6 | 2 | tracé seul ; au-delà d'un seul tracé, le sélectionné prend `trackSelected` |
| `trackSelected` | 8 | 2 | parmi plusieurs tracés seulement |
| `trackMuted` | 4 | 1,5 | tiretés `[2 ; 1,5]` (multiples de la largeur) |
| `trackMass` | 1 à 4 selon le zoom (6 → 1, 10 → 2,5, 14 → 4) | 1 | carte de tous les parcours |
| `trackHeat` | du premier au dernier palier de la rampe : zoom 6, 1 → 2,5 ; zoom 10, 2 → 4,5 ; zoom 14, 3,5 → 7 | 1 | carte de chaleur d'une équipe |
| `trackGhost` | 3 | 1 | tiretés `[2 ; 2]` : ligne fantôme d'un glissement |
| `trackChanged` | 8 | 2,5 | portion modifiée d'une retouche |
| `trackMini` | 3 | 1 | mini-carte du planificateur |
| `climb` | 16 | 1,5 | liseré épais sous le tracé d'une montée (couche « Cols et montées », décochée par défaut) |
| `climbSelected` | 20 | 2 | la montée dont le détail est ouvert |

| Rôle | Ton clair | Ton sombre |
|---|---|---|
| Tracé seul, proposition retenue (`track`) | `#3b5bdb` | `#ffd43b` |
| Carte de tous les parcours (`trackMass`) ; survol (`trackHover`) | `#3b5bdb` ; `#e64980` | `#ffd43b` ; `#ff6b6b` |
| Origine d'une retouche (`trackMuted`) | `#5c5f66` | `#ced4da` |
| Portion modifiée (`trackChanged`) | `#e64980` | `#ff6b6b` |
| Ligne fantôme (`trackGhost`) | `#3b5bdb` | `#ffd43b` |
| Liseré d'une montée (`climb`) ; montée ouverte (`climbSelected`) | `#495057` ; `#e64980` | `#e9ecef` ; `#ff6b6b` |
| Départ ; arrivée ; curseur (marqueur survolé) | `#2b8a3e` ; `#c92a2a` ; `#1c7ed6` | `#69db7c` ; `#ff8787` ; `#74c0fc` |
| Point de parcours | famille de son type (§3.6) | idem |
| Événement calendrier « Sortie » | `blue`, variante `light` | idem |
| Événement calendrier « Voyage » et « Étape » (`CalendarEventType`, `BRAND-13`) | `teal`, variante `light` | idem |

Au planificateur, la ligne tracée à la main entre deux points (« ligne droite ») garde les couleurs et la
largeur du tracé (`track`) **en tiretés** ; le tracé s'y colore comme son profil, par la pente ou par le
revêtement (`WEB-285`) ; `trackGhost` est réservé à la ligne fantôme d'un glissement.

**Plusieurs parcours** (`multiTrack`, dans cet ordre) : 7 couleurs choisies par recherche exhaustive dans
les nuances Mantine (écart minimal 21 en ΔE00 en clair, 23 en sombre ; 8 et 9 pour un daltonien).
Clair : `#3b5bdb`, `#f76707`, `#087f5b`, `#e64980`, `#212529`, `#1098ad`, `#c92a2a`. Sombre : `#ffd43b`,
`#5c7cfa`, `#ff6b6b`, `#8ce99a`, `#ffffff`, `#e599f7`, `#ff922b`. **Au-delà de 7, on reboucle, un
tour sur deux en tiretés** (8 à 14 tiretés, 15 à 21 pleins ; le trait de `trackMuted`, à la largeur du rôle), sur la carte comme sur la barre ou la pastille
de la fiche. Le 8e parcours d'une carte en mode « Météo » ou « Difficulté » reste plein : la couleur y dit le mode.

**Carte de chaleur d'une équipe** (`heat`, `API-216`) : la couleur **et la largeur** disent
combien de sorties et voyages ont roulé le parcours, à l'opacité 1, les plus roulés au-dessus. Paliers fixes, pour
garder le même sens quels que soient l'équipe et les filtres : 1, 2, 5, 10, 20 et plus — en clair `#f76707`,
`#e03131`, `#a61e4d`, `#862e9c`, `#3b0a57` ; en sombre `#9775fa`, `#f06595`, `#ff922b`, `#ffe066`, `#ffffff`. Plus c'est
roulé, plus ça tranche avec le fond. Au web, le survol y prend `cursor` : le rose de `trackHover` se confondrait avec
la rampe.

**Pente (tracé et profil)** : **tout le tracé** se colore, montées, plats et descentes, de sa pente
lissée à ±150 m (`WEB-281`, `MOB-222`). La couleur est un **dégradé continu** entre cinq repères — 0, 4,
8, 12 et 18 % : en clair `#5c940d`, `#e8590c`, `#c92a2a`, `#a61e4d`, `#5f3dc4` ; en sombre `#d8f5a2`,
`#ffd43b`, `#ff922b`, `#fa5252`, `#cc5de8`, mélangés en OKLab par demi-pour-cent ; une descente tourne vers
le teal du vent dans le dos (`wind.TAIL`), plein à −3 %. C'est la rampe du mode « Difficulté » (`WEB-247`,
`MOB-219`) : 6 % de pente et 6 % de pente équivalente ont la même couleur, et les deux modes ne diffèrent
que par le vent. Le neutre (`slope.neutral`, `#1c7ed6` en clair, `#4dabf7` en sombre) ne dit plus que
l'inconnu : un point sans altitude, un vent sans prévision. Une seule règle pour la carte et le profil, au
web (`slopeColor(palette, grade)` / `pointGrades`) comme au mobile (`MapPalette.slopeColor` /
`gradeSegmentColors`, `gradeBars`). Le tracé d'un groupe, ou d'une sortie solo à un
seul parcours, se colore comme celui d'un parcours ; une carte qui montre plusieurs parcours (plusieurs
groupes, une sortie solo dont le parcours principal diffère de celui du groupe, les étapes d'un voyage)
prend `multiTrack`.

**Infobulle du profil** d'un parcours, la même aux deux clients et dans tous les modes, une ligne par
donnée : « 26,4 km · 392 m · 13,0 % », le revêtement, le vent et « Équivalent 12,5 % » avec une prévision,
le point du parcours à proximité. Une ligne sans donnée ne s'écrit pas ; en Météo et en Difficulté, un
point sans vent connu dit « Vent inconnu ».

**Une seule légende, trois emplois** (`WEB-282`, `MOB-223`) :

- le **panneau** derrière le bouton « Légende » d'une carte (§3.8), au ton du fond : la rampe de la
  pente (≤ −3, 0, 4, 8, 12, ≥ 18 %), la même en Difficulté avec « Comme une pente de » et sa phrase ;
  la rampe Dos · Travers · Face du vent avec ses longueurs ; un échantillon par classe de revêtement
  présente, sans pourcentage. Il porte les crédits OpenStreetMap et Open-Meteo des données affichées.
  Sur une carte de plusieurs parcours, il commence par une ligne par tracé (case de visibilité,
  échantillon, nom, distance) ; en Météo et en Difficulté, l'échantillon suit le tracé : la
  rampe du mode, ou le bleu neutre sans prévision (`WEB-283`, `MOB-224`, `WEB-247`). Sur la carte d'une retouche, il nomme les traits
  dessinés : gardé, nouveau tronçon, tracé actuel en tiretés (`WEB-284`). Fermé à l'arrivée, sauf au site, à la souris, sur une
  carte de plusieurs parcours ;
- l'**échelle** au-dessus du profil, au ton du thème, en Pente, Météo et Difficulté : la rampe et ses
  repères, un curseur au point survolé, aucune valeur écrite (l'infobulle la donne) ;
- la **répartition du revêtement**, au ton du thème, sur le détail d'un parcours, d'un groupe ou d'une
  étape seulement, jamais en plein écran.

**Vent** (`wind`) : la famille du badge (§3.6), la nuance du ton, en `famille.nuance` dans le YAML ; le
vérificateur refuse une famille qui s'écarte de `brand-colors.yaml`. **Revêtement et trafic** (`surface`,
`traffic`) : leur propre palette, en hexadécimal (§3.6).

### 3.8 Contrôles de carte

Une famille de contrôles, une zone, **la même sur toutes les cartes** — un contrôle qui change de
place d'une page à l'autre est un contrôle qu'il faut chercher (ledgers `WEB-157`, `MOB-129`).

| Famille | Contenu, dans cet ordre | Web à la souris | Web au doigt | App mobile |
|---|---|---|---|---|
| Recherche | champ de lieu | haut gauche, au-dessus de la caméra | haut, toute la largeur | — |
| Caméra | zoom et nord, me localiser, plein écran | colonne haut gauche | colonne bas droite (sans zoom ; le nord seulement carte tournée) | « Agrandir » en bas à droite ; « Fermer » en haut à gauche du plein écran |
| Affichage | fond de carte, légende et traces, masquer le tracé | colonne haut droite | même colonne, sous la caméra | en plein écran, « Légende » puis Calques, en bas à droite |
| Outils de la tâche | planificateur : résumé, annuler, rétablir, ligne droite, profil de routage, importer, aide | barre en bas au centre de la carte | barre sous la carte, sur deux lignes (résumé, puis outils) | — |
| Repères | échelle à gauche, crédit à droite | ligne du bas | ligne du bas (crédit sous la colonne) | ligne du bas |

Règles :

- **L'ordre est fixe** et ne dépend pas de l'ordre de montage : au web il est écrit une fois, dans
  `index.css` (un `order` par contrôle), au mobile dans `PdlMapHero`.
- **La ligne du bas flotte** : l'échelle et le crédit se posent *au-dessus* de ce qui occupe le bas
  de la carte — profil en surimpression, barre d'outils, carte flottante, interrupteur de mode —,
  jamais dessous. Web : `--map-inset-bottom-left` / `--map-inset-bottom-right` sur l'enveloppe de la
  carte. Mobile : `PdlMapBottomInset`, que `PdlMapHero` alimente en mesurant son calque du bas.
- **Tailles** : 36 px à la souris, 44 px au doigt (§5.4), rayon de 8 px. Un bouton enfoncé se lit
  par un fond doux en plus de la couleur de son icône ; chaque icône a un nom accessible.
- **Jamais plus de cinq boutons dans une colonne** : au-delà, les outils d'une tâche vont dans une
  barre horizontale.
- **Infobulles et panneaux s'ouvrent vers l'intérieur de la carte** : à droite d'une colonne de
  gauche, à gauche d'une colonne de droite, vers le haut depuis une barre du bas.
- **Mobile, vignette** (carte encastrée qui ne se manipule pas) : repères et « Agrandir », écrit
  en toutes lettres, rien d'autre ; la toucher ailleurs que sur un point ou un autre tracé l'ouvre en
  plein écran (ledger `MOB-227`) ; le fond, l'ombrage, les traces et le mode Météo se règlent en plein écran.
- **Mobile, tiroir « Profil »** : en plein écran, une carte de parcours porte en bas **un**
  tiroir à deux positions, replié à l'arrivée sur sa poignée et l'interrupteur de mode, ouvert avec
  l'échelle et le profil ; il ne se glisse que par sa poignée (`PdlMapDrawer`, ledger `MOB-223`).
  Sur une sortie à plusieurs parcours, c'est le profil de celui en évidence ; sur un voyage, celui de
  toutes les étapes bout à bout (ledger `MOB-224`).
  Sous une carte encastrée, l'interrupteur reste sous la carte. Au web il reste sous la carte dans
  tous les cas.
- **Ordre des couches** : ombrage du relief < liseré des montées (`climb`) < liseré < tracé < chevrons de sens < marqueurs. L'ombrage se
  pose sous le premier tracé (ancre déclarée par fond, `hillshadeBelow`), jamais dessus, et la portion
  modifiée d'une retouche est le dernier des tracés.
- **Pas de « Me localiser » sur les cartes de l'app** : elle ne demande qu'une position
  approximative, une fois, pour « Autour de moi », et n'affiche jamais la position sur la carte.

---

## 4. Typographie

### 4.1 Familles

| Contexte | Famille |
|---|---|
| Web | `Inter, system-ui, sans-serif` (thème Mantine, `frontend/src/lib/theme.ts`) — Inter servie par le site, sans hôte tiers (`frontend/src/fonts.css`, fichiers dans `frontend/src/assets/fonts/inter/`) : la même Inter 4.001 que l'app, en police variable (graisses 100 à 900), sous-ensembles `latin` et `latin-ext`, romain et italique, `font-display: swap`, le latin romain préchargé par `index.html` ; la police du système ne se voit que pendant le chargement |
| Mobile Flutter | `Inter` embarquée dans l'app (`mobile/assets/fonts/inter/`, graisses 400 à 700, déclarée dans `pubspec.yaml`) — plus de `google_fonts` |
| Monospace | Pile monospace système (dénivelés, coordonnées, extraits techniques) |

Réglages de rendu appliqués globalement : `font-synthesis: none`,
`text-rendering: optimizeLegibility`, `-webkit-font-smoothing: antialiased`,
`-moz-osx-font-smoothing: grayscale`. **Inter uniquement** : une seule famille pour tout le
produit, pas de police d'accompagnement, pas de serif.

### 4.2 Titres — échelle fluide

Les titres sont responsives via `clamp()`. Graisse **700** pour tous les niveaux.

| Niveau | Taille | Interligne | Rendu mobile → desktop |
|---|---|---|---|
| h1 | `clamp(1.5rem, 5vw, 2.125rem)` | 1.2 | 24 px → 34 px |
| h2 | `clamp(1.25rem, 4vw, 1.625rem)` | 1.3 | 20 px → 26 px |
| h3 | `clamp(1.125rem, 3vw, 1.375rem)` | 1.4 | 18 px → 22 px |
| h4 | `clamp(1rem, 2.5vw, 1.125rem)` | 1.5 | 16 px → 18 px |

`h4` est le **titre de carte** partout dans le produit (`CardTitle` = `<Title order={4}>`).

### 4.3 Corps de texte

| Jeton | Taille | Interligne | Emploi |
|---|---|---|---|
| `xs` | 12 px (0,75 rem) | 1.4 | Métadonnées, mentions légales, pied de page |
| `sm` | 14 px (0,875 rem) | 1.45 | **Taille de travail** : statistiques de carte, libellés de filtre, secondaire |
| `md` | 16 px (1 rem) | 1.55 | Corps par défaut |
| `lg` | 18 px (1,125 rem) | 1.6 | Chapeau, texte de mise en avant |
| `xl` | 20 px (1,25 rem) | 1.65 | Nom du produit dans l'en-tête |

### 4.4 Graisses

| Graisse | Emploi |
|---|---|
| 400 | Corps de texte, descriptions |
| 500 | Libellés de formulaire, onglets, éléments de navigation |
| 600 | Valeurs chiffrées mises en avant (distance, dénivelé, places restantes), jour de semaine de la boîte du jour (§7.8) |
| 700 | Tous les titres h1–h4, nom du produit, texte des badges, **heure de départ** et chiffre du jour (§7.8, ledger `BRAND-8`) |

**Badges** : 10 px, graisse 700, `text-transform: uppercase`, interlettrage `0.25px`. C'est le
seul endroit du produit où l'on écrit en capitales.

---

## 5. Rayons, ombres, espacements, densité

### 5.1 Rayons

Rayon par défaut du thème : **`md` = 8 px**. C'est le rayon dominant : cartes, boutons, champs,
logos d'entité, vignettes de carte.

| Jeton | Valeur | Emploi |
|---|---|---|
| `xs` | 2 px | — |
| `sm` | 4 px | Petites puces internes |
| **`md`** | **8 px** | **Cartes, boutons, champs, panneaux, vignettes, logos** |
| `lg` | 16 px | Grands blocs de mise en page, feuilles modales mobiles |
| `xl` | 32 px | Rare |
| `xl` / pilule | 1000 px | Badges, chips de filtre, avatars (`radius="xl"`) |

Le mobile Flutter arrondit les cartes à **12 px** (`PdlRadii.card`), et seulement elles ; boutons,
champs et vignettes internes restent à **8 px** (`PdlRadii.md`) — légèrement plus rond que le web, cohérent avec Material 3.

### 5.2 Ombres

Ombres Mantine par défaut, très douces et multi-couches. Les cartes sont **plates au repos** (bordure
seule) et prennent `shadow-md` au survol, avec transition `box-shadow 0.2s, border-color 0.2s` —
voir §7.1.

| Jeton | Valeur |
|---|---|
| `xs` | `0 1px 3px rgba(0,0,0,.05), 0 1px 2px rgba(0,0,0,.1)` |
| `sm` | `0 1px 3px rgba(0,0,0,.05), 0 10px 15px -5px rgba(0,0,0,.05), 0 7px 7px -5px rgba(0,0,0,.04)` |
| **`md`** | `0 1px 3px rgba(0,0,0,.05), 0 20px 25px -5px rgba(0,0,0,.05), 0 10px 10px -5px rgba(0,0,0,.04)` |
| `lg` | `0 1px 3px rgba(0,0,0,.05), 0 28px 23px -7px rgba(0,0,0,.05), 0 12px 12px -7px rgba(0,0,0,.04)` |
| `xl` | `0 1px 3px rgba(0,0,0,.05), 0 36px 28px -7px rgba(0,0,0,.05), 0 17px 17px -7px rgba(0,0,0,.04)` |

En mode sombre, l'ombre porte peu : c'est la **bordure `#424242`** qui sépare les surfaces. Ne pas
compenser en assombrissant les ombres.

### 5.3 Espacements

| Jeton | Valeur | Emploi typique |
|---|---|---|
| `xs` | 10 px | Gouttière entre statistiques, groupe de badges |
| `sm` | 12 px | Écart logo ↔ titre, entre chips |
| **`md`** | **16 px** | **Padding intérieur des cartes et panneaux, gouttière de grille** |
| `lg` | 20 px | Séparation entre sections d'une page |
| `xl` | 32 px | Séparation entre grands blocs |

Valeurs fines utilisées ponctuellement dans les cartes : `2`, `4`, `8` px (pile de badges, ligne
icône + valeur).

### 5.4 Mise en page et densité

| Paramètre | Valeur |
|---|---|
| Largeur de conteneur | `Container size="lg"` — 71,25 rem / **1140 px**, centré |
| Hauteur d'en-tête | **56 px** en mobile, **60 px** à partir de `sm` (48 em) |
| Tiroir de navigation mobile | 300 px de large, sous le point de rupture `sm` |
| Hauteur minimale de bouton | **44 px** en mobile, **36 px** à partir de 48 em |
| Taille par défaut d'`ActionIcon` | `lg` (cible tactile confortable) |
| Notifications | Coin supérieur droit. **Jamais par-dessus une liste qui affiche déjà son erreur** (§7.10) |
| Barre de chips de filtre (mobile) | Hauteur mesurée (pastille de 34 px dans une cible de 44), défilement horizontal, padding latéral 16 px |

**Points de rupture** : `xs` 36 em (576 px) · `sm` 48 em (768 px) · `md` 62 em (992 px) ·
`lg` 75 em (1200 px) · `xl` 88 em (1408 px).
Deux ruptures personnalisées existent pour les pages de détail : **64 em (1024 px)** fait passer
la carte en colonne collante (`position: sticky` sous l'en-tête + 16 px), **90 em (1440 px)** lui
fait occuper deux colonnes.

**Densité** : moyenne. Cartes à padding 16 px, listes à 4 statistiques maximum sur une ligne (la 4ᵉ est le
nombre de commentaires, masqué quand l'appelant n'y a pas accès ; tout compteur à zéro est masqué,
§7.1), titres tronqués sur une ligne (`lineClamp`), descriptions coupées à **150 caractères** (extrait
sur 2 lignes sur les cartes d'équipe, de parcours et de modèle, §7.2 et §7.9). Les listes
longues (l'équipe `n-peloton` compte 1999 membres) utilisent le défilement infini côté mobile et
la pagination côté web — prévoir un état de squelette pour chaque type de carte. Ce qui entoure
les cartes d'une liste (barre, filtres, compteur, états) suit le §7.10.

---

## 6. Iconographie

| Plateforme | Bibliothèque |
|---|---|
| Web | **Tabler Icons** (`@tabler/icons-react`) — trait, 24×24, `stroke-width: 2` |
| Mobile | **Material Icons** (Flutter `Icons.*`), style *outlined* privilégié ; ce que Material n'a pas vient de Tabler, par une police réduite aux glyphes employés (`mobile/assets/fonts/tabler/`, aujourd'hui les sept actions d'un tableau, ledger `MOB-304`). Dans les deux cas l'icône se prend dans `PdlIcons` |

**Règle absolue du dépôt** : jamais de SVG dessiné à la main pour une icône, uniquement Tabler.
Les maquettes doivent donc puiser dans le jeu Tabler.

**Tailles employées** :

| Taille | Contexte |
|---|---|
| 14 px | Icônes de menu déroulant |
| **16 px** | **Statistiques de carte, sections gauches de bouton, chips** — la taille dominante |
| 18 px | Icônes de bannière / alerte |
| 24 px | Espace réservé de vignette |
| 48 px | Icône de type sur image de repli en dégradé, en blanc à 80 % d'opacité |

**Icônes récurrentes** (fréquence réelle dans le code, périmètre membre) :

| Icône | Sens |
|---|---|
| `IconCalendar` | Date et heure d'une sortie, d'une étape, du calendrier |
| `IconUsers` | Participants, nombre de membres |
| `IconMapPin` | Lieu de départ, lieu d'arrivée, point de rendez-vous — **jamais sur une annonce**, dont le lieu est un secteur (§7.9) |
| `IconMap` | Distance d'un parcours |
| `IconArrowUp` / `IconArrowDown` | Dénivelé positif / négatif |
| `IconRoute` | Parcours, voyage, vignette de repli |
| `IconBike` | Sortie |
| `IconArticle` | Publication |
| `IconUsersGroup` | Équipe |
| `IconTag` | Petite annonce |
| `IconStack2` | Nombre de groupes d'une sortie, nombre d'étapes d'un voyage |
| `IconDownload` | Téléchargement d'une pièce jointe ; fichiers GPX / FIT dans le choix qu'ouvre « GPS » |
| `IconGps` | Bouton « GPS » (export du parcours : vers un appareil Karoo ou Garmin, GPX, FIT ; §7.7) |
| `IconFilter`, `IconChevronDown` / `IconChevronUp`, `IconX` | Ouverture, repli et effacement des filtres |
| `IconEye` / `IconEyeOff` / `IconUsers` | Visibilité publique / non listée / réservée à l'équipe |
| `IconCheck` | Inscription confirmée |
| `IconMapSearch` | Exploration des parcours |
| `IconCompass` | L'entrée « Explorer » de la navigation principale (`WEB-114`) ; au mobile, l'onglet prend son équivalent `Icons.explore` |
| `IconArrowsMaximize` | Carte en plein écran |
| `IconArrowLeft` | Retour |

**Points de parcours** (`WaypointType`, `WEB-100` C3d ; le mobile prend l'équivalent Material de
chacun en C3f, livré par `MOB-84`). Couleurs : `contracts/brand-colors.yaml` (§3.6).

| Type | Icône Tabler | Mobile (`PdlIcons`) | Libellé |
|---|---|---|---|
| `REGROUP` | `IconUsersGroup` | `waypointRegroup` (`groups_outlined`) | Regroupement |
| `SUPPLY` | `IconToolsKitchen2` | `waypointSupply` (`restaurant`) | Ravitaillement |
| `WATER` | `IconDroplet` | `waypointWater` (`water_drop_outlined`) | Point d'eau |
| `CAFE` | `IconCoffee` | `waypointCafe` (`local_cafe_outlined`) | Café, pause |
| `TOILETS` | `IconToiletPaper` | `waypointToilets` (`wc`) | Toilettes |
| `DANGER` | `IconAlertTriangle` | `waypointDanger` (`warning_amber_outlined`) | Danger |
| `SUMMIT` | `IconMountain` | `waypointSummit` (`landscape_outlined`) | Col, sommet |
| `VIEWPOINT` | `IconBinoculars` | `waypointViewpoint` (`photo_camera_outlined`, pas de jumelles en Material) | Point de vue |
| `BIKE_SHOP` | `IconTool` | `waypointBikeShop` (`build_outlined`) | Magasin de vélo |
| `REAL_START` | `IconPlayerPlay` | `waypointRealStart` (`play_arrow`) | Départ réel |
| `SPLIT` | `IconArrowsSplit2` | `waypointSplit` (`call_split`) | Séparation des groupes |
| `INFO` | `IconInfoSmall` | `waypointInfo` (`info_outline`) | Information |

**Icônes des sections d'équipe** (onglets de l'équipe, menu du fil d'Ariane ; décision du
6 octobre 2026, ledger `BRAND-6`, plan [`2026-10-06-team-agenda.md`](plans/archive/2026-10-06-team-agenda.md)
§2). Ce sont les icônes des *sections* : toutes les pages perso partagent la même. Le mobile prend
l'équivalent de chacune dans `PdlIcons`, jamais une icône Material choisie à part.

| Section | Icône web | Mobile (`PdlIcons`) |
|---|---|---|
| Tableau de bord | `IconLayoutDashboard` | `dashboard` |
| Agenda (sorties et voyages) | `IconCalendarEvent` | `agenda` |
| Publications | `IconArticle` | `post` |
| Parcours | `IconRoute` | `route` |
| Annonces | `IconTag` | `ad` |
| Membres | `IconUsers` | `people` |
| À propos | `IconInfoCircle` | `info` |
| Pages perso | `IconFileText` | `page` |

Les vues d'une liste (`ListViewSwitch`) : `IconLayoutGrid` Vignettes, `IconList` Lignes, `IconMap`
Carte, `IconCalendar` Calendrier — icônes seules, chacune avec son infobulle et son nom accessible.
Au mobile, l'Agenda n'a que Liste (`PdlIcons.list`) et Calendrier (`PdlIcons.calendar`), en
`PdlSegment.iconOnly`.

Style : **trait uniquement, jamais de version pleine**, couleur héritée du texte
(`currentColor`) — donc `#666d75` / `#9a9a9a` dans les statistiques atténuées, couleur du badge
quand l'icône est en `leftSection`.

---

## 7. Composants signature

**Les cartes de l'app et du site suivent les mêmes règles.** Décidées les 11 et 12 novembre 2026
après l'audit d'homogénéité des cartes, elles sont écrites dans
[`KIT.md` §9](plans/archive/2026-11-10-etat-des-lieux-affichage/maquettes/KIT.md) (arbitrages et options
écartées : [`tri.md`](plans/archive/2026-11-10-etat-des-lieux-affichage/audit-cartes/tri.md), R1 à R14) et
mises en œuvre sous les ledgers `MOB-139` et `WEB-167`. Les sections qui suivent les reprennent ;
quand une carte du site ou de l'app s'en écarte encore, c'est la carte qui est en retard.

### 7.1 Carte de sortie (`PublicationCard`, type `RIDE`)

Structure de haut en bas, dans un `Paper withBorder radius="md"` entièrement cliquable :

1. **Image d'en-tête, hauteur 160 px, sans marge, coins supérieurs arrondis à 8 px.**
   Priorité 1 : première photo de la publication, recadrée en `cover`, chargement paresseux.
   Priorité 2 : la **carte du tracé** (`thumbnailLightUrl` / `thumbnailDarkUrl` selon le thème,
   §7.6) : le tracé entier, à l'écart de la boîte du jour, de la carte jusqu'aux bords.
   Jamais de bande vide ni de fond flouté. Le bandeau prend de la hauteur au-delà de 3,5:1.
   Priorité 3 : dégradé 135° `#228be6 → #22b8cf` avec `IconBike` 48 px en blanc à 80 % d'opacité,
   centrée. Même règle pour le voyage (dégradé turquoise) et la publication (KIT §9, R10).
   **Sur l'image, en haut à gauche à 16 px : la boîte du jour** (§7.8, variante posée : fond blanc,
   ombre `sm`). En haut à droite, seulement aujourd'hui ou demain, et jamais sur une sortie annulée
   ou passée : une pastille blanche à 95 % « Aujourd'hui » / « Demain », 12 px/700, texte
   `primary-light-color`.
2. **Padding intérieur 16 px.**
3. Lien d'équipe optionnel (petit, atténué) quand la carte apparaît hors du contexte d'une équipe.
4. **Ligne titre** : logo carré de l'entité 32 px (rayon 8 px) à gauche s'il existe ; à droite,
   `CardTitle` en h4/700 ; juste en dessous, **la ligne de départ** : `IconClock` 18 px indigo
   (`primary`), « Départ 09:00 » en 16 px/700 couleur texte ; un voyage y met « Départ 09:00 »
   puis sa plage, en 14 px atténué, « ven. 20 → dim. 22 nov. ». En dessous, aperçu Markdown de la
   description tronqué à 150 caractères, 14 px, atténué. Tout à droite, **pile verticale de badges alignés à droite, écart 4 px**.
   **Un badge signale une exception** (KIT §9, R1) ; dans l'ordre, et seulement ceux qui
   s'appliquent :
   - « Supprimé » (rouge en aplat, §3.6) ;
   - le type (Sortie, bleu ; Voyage, Publication) ;
   - **un seul** état : « Annulé », « En cours », « Terminée » / « Terminé » (le participe s'accorde
     avec le contenu : « Terminée » pour une sortie, « Terminé » pour un voyage), « Brouillon » ;
   - « J'y vais ».

   **Jamais « Publié »** : c'est l'état normal d'une carte, il ne se signale pas. **La visibilité
   seulement quand elle diffère de celle de l'équipe** : une sortie « Équipe uniquement » d'une
   équipe privée n'a pas de badge de visibilité ; la même sortie lisible par lien porte « Public »,
   parce qu'elle sort du cercle de l'équipe. Une annonce, toujours « Équipe uniquement » par règle
   de l'API, n'en porte jamais. La carte d'une **équipe** privée, elle, porte « Équipe uniquement »
   (§7.9) ; une équipe publique, rien.
5. **Ligne sociale** : grappe d'avatars des personnes inscrites (§7.5 : 26 px, recouvrement 4 px,
   5 visibles puis pastille grise `+N`), et à droite la **vignette du parcours en 160×160** (rayon
   8 px, bordure 1 px `#ced4da` / `#424242`) — **sauf quand le bandeau est déjà la carte du
   tracé** : le même tracé ne se montre pas deux fois. Une sortie n'a pas de maximum de places :
   la carte du fil dit « 31 personnes », **sans barre de places** (la barre est sur la carte de
   groupe et sur « Ma prochaine sortie », §7.7). Pour une personne non membre de l'équipe, le
   compte seul : ni grappe, ni nom, ni avatar (invariant `API-144`).
6. **Ligne météo**, quand la sortie a une prévision (même ligne sur la carte de groupe, d'étape et
   de voyage, sur les deux supports ; KIT §9, R2) : plage de température, vent avec sa flèche
   orientée, probabilité de pluie — « 9–13 °C · ↗ 18 km/h · Pluie 20 % ». En alerte, la pluie dit
   son heure : « Pluie 60 % vers 11:00 ». « Neige » à la place de « Pluie » quand il neige, le seul
   autre mot (`MOB-232`). Avant l'ouverture des prévisions : « Météo dès le
   15 novembre » (l'année hors de l'année en cours). **Ni condition nommée** (« Averses »,
   « Ensoleillé ») **ni badges Face / Dos** sur une carte : le vent relatif et les conditions sont
   sur la page de détail.
7. **Barre de statistiques**, poussée en bas de la carte (`mt="auto"`), écart 16 px, chaque
   statistique = icône 16 px + texte 14 px atténué :
   `👥 31 personnes` · `🗂 3 groupes` · `💬 2 commentaires`. **Un compteur à zéro ne s'affiche
   pas** (KIT §9, R4) : pas de « 0 groupe » ni de « 0 commentaire ». Un voyage montre
   étapes · distance · D+ · personnes, puis les commentaires s'il y en a. Une distance de sortie
   sur une carte de liste est **une seule**, calculée par l'API pour la personne qui lit (celle de
   son groupe si elle est inscrite, sinon celle du parcours commun, sinon rien ; ledger `API-178`) :
   aucune carte ne la recalcule. **La date n'y est plus** (ledger `BRAND-8`, 7 novembre 2026) : elle
   est la boîte du jour et la ligne de départ, en haut.

Au survol : ombre `md`, rien d'autre — aucun soulèvement, aucun agrandissement. Elle est portée
par une classe CSS (`Card.module.css`, mixin `hover` de `postcss-preset-mantine`, donc sans effet
collant sur écran tactile) ; un `'&:hover'` dans la prop `styles` serait rendu en style inline et
ignoré (ledger `WEB-3`).

### 7.2 Carte de parcours (`RouteCard`)

Plus simple et plus horizontale :

1. **Vignette cartographique en pleine largeur** (hauteur naturelle ≈ 200 px), demandée en 400 px
   de large — **la version claire ou sombre selon le thème actif**.
2. Padding 16 px, lien d'équipe optionnel.
3. Logo d'entité 40 px + titre h4 + extrait sur 2 lignes (app et site, KIT §9, R12).
4. **Deux statistiques, plus le nombre de commentaires quand il est visible et non nul** : `IconMap` +
   distance (`68 km`), `IconArrowUp` + dénivelé (`1 240 m`), `IconMessageCircle` + commentaires. Les unités suivent la préférence de l'utilisateur (métrique / impérial).
5. **Rangée de badges en bas**, écart 10 px : badge de revêtement (Route / Gravel / VTT / Mixte)
   + badge de visibilité, seulement quand elle diffère de celle de l'équipe (§7.1).

Sans vignette, la carte de parcours prend le dégradé de repli et l'icône du type, comme la carte
de sortie (§7.1, priorité 3). Dans « Utilisé dans » (les sorties et voyages qui reprennent un
parcours), la plage d'un voyage s'écrit comme sur la carte du fil, « ven. 20 → dim. 22 nov. ».

### 7.3 Filtres : bouton, panneau, chips

Deux implémentations, à maquetter différemment ; les règles communes sont au §7.10.

**Web** — la recherche et le tri sont **toujours visibles**, en tête de liste (champ de recherche,
puis `Select` de tri et son bouton de sens). Un bouton « Filtres » avec `IconFilter` à gauche et un
chevron à droite déplie un `Paper withBorder p="md"` qui ne contient que les **critères** : grille
de `Select` et de plages min/max (`1 colonne → 2 (sm) → 3 (lg) → 4 (xl)`, gouttière 16 px). Quand
un filtre est actif, le bouton est teinté et porte un **badge de compte** (nom accessible
« Filtres, 2 actifs »), et un second bouton `variant="subtle"` « Effacer les filtres » avec `IconX`
apparaît à sa droite. Une liste sans critère à replier (agenda, annonces) n'a pas de bouton
« Filtres ». Un critère de type est un **segmenté** (« Tout / Sorties / Voyages »).

**Mobile** — champ de recherche épinglé en tête, puis une rangée de chips (`PdlChipRow`), alignée à
gauche, hauteur mesurée, fondu sur les 28 derniers pixels ; chaque `PdlChip` est une pastille de
34 px dans une cible tactile de 44 :
- **1ʳᵉ position, quand la liste trie** : chip de tri (bordure `text`), avec chevron haut/bas
  16 px + libellé du critère.
- Ensuite les **filtres actifs** : fond `primarySoft`, texte `primaryOnSoft` en 600, pas de
  coche, **croix de suppression à droite**, et **toute la pastille retire le filtre**. Une puce
  **exclusive** (un type, un rôle) ne se lève pas en la retouchant : c'est le rôle de « Tout ».
- Enfin les **filtres disponibles non renseignés** : fond transparent, bordure `border`, texte
  `textDimmed`.
- Quand une feuille de critères existe (parcours), son bouton porte une **pastille de compte**.

Forme dans les deux cas : **pilule**, 14 px de texte, 12 px de padding horizontal.

### 7.4 Badge de statut

`Badge` Mantine, `variant="light"`, `size="sm"` :
hauteur **18 px**, texte **10 px / 700 / CAPITALES / interlettrage 0,25 px**, padding horizontal
**8 px**, **rayon pilule**, fond = nuance 1 de la couleur en clair / teinte sombre dédiée en
sombre, texte = nuance 9 en clair / nuance 0 en sombre.

Exemples rendus : `BROUILLON` sur `#f1f3f5` texte `#212529` · `ANNULÉ` sur `#ffe3e3` texte
`#c92a2a`. `PUBLIÉ` garde sa couleur (vert doux, `#d3f9d8` texte `#2b8a3e`) là où un statut se
choisit ou se filtre, mais **ne s'affiche jamais sur une carte** : sur une carte, un badge signale une exception, dans
l'ordre fixé au §7.1 (KIT §9, R1).
Une icône optionnelle de 12 px peut être placée en section gauche.

### 7.5 Avatars (`TeamAvatar`, avatar d'une personne)

**Avatar d'équipe** (`TeamAvatar`) :

- **Cercle** (`radius="xl"`), tailles 16 / 26 / 38 / 56 / 84 px (xs → xl).
- Avec logo : image recadrée `cover`, demandée en 128 px.
- Sans logo : **initiales** (première lettre du premier mot + première lettre du deuxième mot,
  en capitales ; une seule lettre si le nom est en un mot) sur un aplat dont la couleur est
  **déterminée par un hachage du nom d'équipe** parmi 12 teintes, dans cet ordre :
  `red, orange, yellow, lime, green, teal, cyan, blue, indigo, violet, grape, pink`.
- Info-bulle avec flèche au survol, contenant le nom complet de l'équipe.

**Avatar d'une personne** (décidé le 12 novembre 2026, KIT §9, R5) — **une couleur par personne,
la même sur les deux supports**. Sans photo : deux initiales au plus (premier mot, deuxième mot),
en blanc, sur une teinte tirée de son nom affiché : hachage `hash × 31 + unité`, gardé sur 31 bits,
sur les unités UTF-16 du nom, modulo 11. Les onze teintes sont **foncées et identiques en clair et
en sombre**, pour que les initiales blanches restent lisibles ; dans cet ordre :

| # | Teinte | Valeur | | # | Teinte | Valeur |
|---|---|---|---|---|---|---|
| 0 | turquoise 9 | `#087f5b` | | 6 | rose 8 | `#c2255c` |
| 1 | violet 8 | `#6741d9` | | 7 | ocre (hors palette : le jaune 9 n'atteint pas 3:1 sur blanc) | `#a16207` |
| 2 | cyan 9 | `#0b7285` | | 8 | rouge 9 | `#c92a2a` |
| 3 | bleu 8 | `#1971c2` | | 9 | vert 8 | `#2f9e44` |
| 4 | citron 9 | `#5c940d` | | 10 | orange 8 | `#e8590c` |
| 5 | raisin 7 | `#ae3ec9` | | | | |

**La personne qui lit est toujours en couleur primaire** (aplat `primary`), quelle que soit la
teinte de son nom ; **l'indigo lui est réservé** et ne figure donc pas dans la table (complément du
12 novembre 2026). La table et le hachage vivent en deux endroits qui doivent rester identiques,
valeur pour valeur et dans le même ordre : `_avatarTints` / `avatarAccents` de
[`pdl_colors.dart`](../mobile/lib/core/theme/pdl_colors.dart) (lu par `PdlAvatar.tintFor`) et
`AVATAR_ACCENTS` de [`avatarTint.ts`](../frontend/src/lib/avatarTint.ts) — en changer un, c'est
changer l'autre.

**En grappe** (cartes de sortie, de groupe, de voyage, « Ma prochaine sortie ») : pastilles de
**26 px**, **recouvrement de 4 px**, 5 visibles puis une pastille grise `+N`, « Voir tout » dès que
la grappe affiche `+N`. La grappe reste même quand le groupe est plein. **La personne capitaine n'y
figure pas quand une ligne de la carte la nomme** (carte de groupe) ; sur la carte du fil, qu'aucune
ligne de capitaine n'accompagne, elle reste dans la grappe. Une personne non membre ne voit pas de
grappe : le compte seul (invariant `API-144`).

### 7.6 Vignette de carte GPX (`RouteThumbnail`)

- **Carré strict** : 80 px (`sm`), 120 px (`md`), 160 px (`lg`). Image demandée en **2× la taille
  d'affichage** pour les écrans à haute densité.
- Rayon **8 px**, `overflow: hidden`, bordure 1 px `#ced4da` en clair / `#424242` en sombre
  (`--mantine-color-default-border`).
- **Deux fichiers distincts, un par thème** (`thumbnailLightUrl` / `thumbnailDarkUrl`, fond
  « Route » de cycling-style en clair et en sombre, celui des cartes par défaut) : seul le fond cartographique change avec le mode. Le tracé d'un
  parcours est rouge dans les deux ; ceux d'une sortie ou d'un voyage suivent la palette
  multi-parcours (§3.7).
- **Cadrage** : l'image est un carré avec de la carte autour du tracé, et l'API dit quelle part il
  en occupe (`thumbnailExtent`, `trackExtent`). Dans toute boîte de 1:1 à 3,5:1, tous les tracés se
  voient en entier et la carte remplit la boîte. Un seul composant par client : `MapThumbnail` sur
  le site, `mapExtent` de `PdlThumb` et `PdlCardMedia` dans l'app. Une boîte plus large que 3,5:1
  demande de changer `MapThumbnailRenderer.MAX_RATIO` et de redessiner les vignettes.
- Pas de marqueurs de départ ni d'arrivée.
- État de chargement : carré de même taille, fond `#f8f9fa` / `#3b3b3b` (`default-hover`),
  `IconRoute` 24 px centrée en couleur atténuée (`#666d75` / `#9a9a9a`). En l'absence de
  vignette, rien n'est affiché.

Sur la page de détail d'un parcours ou d'une sortie, la carte interactive n'est plus une vignette
mais un panneau **collant** en colonne de droite à partir de 1024 px, sur deux colonnes à partir
de 1440 px, avec les superpositions (info-bulles, profil altimétrique) posées sur
`rgba(255,255,255,0.9)` / `rgba(36,36,36,0.9)`.

### 7.7 Groupe de sortie (inscription)

Bloc listé sous la sortie, une carte par groupe. Règles décidées le 12 novembre 2026 (KIT §9, R5
à R8), les mêmes sur les deux supports.

**Contenu d'une carte de groupe** : nom, capitaine quand le groupe en a une (`RideGroupDto.leader`,
nul le plus souvent : rien alors), chiffres dans l'ordre distance · D+ · vitesse, ligne météo
(§7.1), lien vers le parcours, puis les personnes inscrites :

- **Compte** « 11/12 personnes » (« 11 personnes » sans maximum), en 14 px couleur texte ;
- **grappe** d'avatars (§7.5), gardée même quand le groupe est plein, sans la capitaine ;
- **barre de places** sous la grappe, **indigo (`primary`), rouge (`danger`) quand le groupe est
  plein** — plus de vert ni d'orange ; pas de barre sans maximum.

Une personne non membre voit le compte, jamais les noms.

**Contrôles d'inscription** :

| État de la carte, pour la personne qui lit | Contrôle |
|---|---|
| Aucune inscription à cette sortie | **« Rejoindre »**, bouton plein indigo ; pendant l'appel, « Inscription… » |
| Son groupe | **« J'y vais »** (badge indigo doux) **en haut de la carte**, contour indigo sur la carte ; **lien rouge « Quitter le groupe » au pied** |
| Un autre groupe, avec une inscription ailleurs | **« Changer pour {groupe} »**, bouton plein au pied de la carte, en un seul appel |
| Groupe plein | **« Complet »**, bouton désactivé — **même avec une inscription ailleurs** |
| Sortie annulée | **Aucun contrôle** ; le badge « J'y vais » reste sur son groupe |

- **Jamais de confirmation** pour rejoindre, changer ou quitter : ce sont des actions réversibles
  (§8.3). Supprimer, à l'inverse, se confirme toujours.
- **Quitter reste possible jusqu'à la fin de la sortie**, départ passé compris.
- **Une erreur s'affiche dans la carte concernée**, pas en bandeau de section.
- **Un seul bouton plein par carte** : c'est l'appel à l'action du parcours membre.

**Export du parcours** : **un seul bouton « GPS »** (icône d'appareil), qui ouvre le choix
« Vers un appareil » / « Fichier GPX » / « Fichier FIT » — plus de boutons `GPX`, `FIT` ou
« Envoyer vers l'appareil » côte à côte. **Sur le site**, c'est un bouton neutre
(`variant="default"`) et il n'y en a **qu'un par page** : sur une sortie, **dans l'en-tête de la
page**, en tête des actions, pour le groupe de la personne qui lit (rien pour qui n'est inscrit
dans aucun groupe), ou, quand la sortie n'a qu'un groupe, dès qu'il a un parcours, inscription ou
pas, même terminée ou annulée : sa page est celle du groupe (ledger `WEB-286`) ;
sur un voyage dont une étape est choisie dans la barre, à côté du nom de cette étape ; dans l'en-tête d'un voyage qui n'a qu'un parcours (sans étapes avec son propre parcours, ou d'une seule étape) ; sur une sortie dont un groupe est choisi dans la barre, à côté du nom de ce groupe (et non plus dans l'en-tête, qui garde celui de « Tous ») ; plus sur la carte d'un groupe (ledger `WEB-203`). **Dans l'application**, il est en
contour, sur une ligne sous les badges de l'en-tête (en tête du corps sur la page d'un groupe, qui
n'a pas de bloc d'identité), avec les mêmes règles : sur une sortie, pour le groupe de la personne
qui lit, le groupe en sous-titre quand la sortie en a plusieurs ; sur un groupe et une étape, dès
qu'il y a un parcours ; plus sur la carte d'un groupe ni sous le profil (ledger `MOB-184`). Sur les deux supports, il reste sur « Ma prochaine sortie » ; dans l'application, aussi
sur les étapes d'un voyage auquel la personne qui lit participe ; nulle part ailleurs sur une carte.
**Pour le groupe de la personne qui lit, il reste visible jusqu'à la fin de la sortie.**

**« Ma prochaine sortie »** (accueil) : mêmes règles. Compte, grappe et barre de places de son
groupe (le site garde le groupe devant le compte : « B · 11/12 personnes ») ; « GPS » ;
« **Se désinscrire** » en **lien rouge**, sans confirmation.

### 7.8 Départ : boîte du jour et bloc de départ

Le départ est une information primaire, jamais une statistique parmi d'autres (ledger `BRAND-8`,
décidé le 7 novembre 2026, maquette « BRAND-8 — date et heure de départ »). Pour une personne
inscrite, **l'heure affichée est celle de son groupe** (`group.startAt ?? ride.dateTime`), partout,
détail d'une sortie compris (ledger `WEB-165`).

- **Boîte du jour** (`DayBox` sur le web, `_DateBlock` / `_DayTile` sur mobile) : 56–72 px de
  large, rayon 8 px, trois lignes centrées — jour abrégé (« sam. », 12–13 px/600,
  `primary-light-color`), chiffre (22–30 px/700, couleur texte), mois abrégé (« avr. », 12–13 px/500).
  **Hors de l'année en cours, une quatrième ligne donne l'année** (« 2027 », au style du mois) : sur
  une carte, la boîte est la seule date, et une sortie de l'an prochain ne doit pas se lire comme
  celle de cette année. La boîte grandit alors en hauteur, jamais en largeur ; l'année en cours
  garde trois lignes. La boîte compacte de « Cette semaine » (mobile, sans mois) n'en a pas.
  Variante **à plat** (listes, agenda, bloc de départ) : fond `primary` doux (`#dbe4ff`) ; un voyage
  prend le turquoise doux. Variante **posée** (sur une image de carte) : fond blanc, ombre `sm`.
- **Ligne de départ** (cartes) : `IconClock` indigo + « Départ 09:00 » en 16 px/700 (20 px/700 sur
  la carte « Ma prochaine sortie » mobile), sous le titre. Un voyage : « Départ 09:00 » puis sa
  plage, « ven. 20 → dim. 22 nov. ».
- **Lieu et groupe** (cartes et lignes de liste, KIT §9, R11) : une ligne compacte (« Les 7
  prochains jours », calendrier, agenda) commence par **heure · équipe · groupe** — « 09:30 · Vélo
  Club des Monts · Groupe B » ; le **lieu de départ va sur sa propre ligne, nom seul**, sans
  adresse (comme sur les écrans de détail, `MOB-136`). Sur « Ma prochaine sortie », sous
  « Départ 09:30 » : « Groupe B · Place de la Mairie ». La **carte d'étape** donne son titre, la
  date dessous, puis départ → arrivée ; un trait de la couleur de son tracé suit le titre.
- **Bloc de départ** (détail d'une sortie, web et mobile) : **juste sous le titre et les badges,
  avant la description**. Surface alternée (`gray-0`) bordée, rayon 8 px (12 px sur mobile) ; à
  gauche la boîte du jour à plat ; au centre « Départ 09:00 » en 24 px/700 (22 px sur mobile), la
  pastille « Demain » et le lieu de départ — **la date n'est pas répétée en toutes lettres**, la
  boîte du jour la dit (seule la plage d'un voyage, « ven. 16 → dim. 18 mai », s'y ajoute, puisqu'elle
  nomme aussi le dernier jour). Quand le groupe de la personne part à son heure, « Départ 09:30 » est
  la sienne, et une ligne dessous nomme le groupe et le premier départ : « **Groupe B** · premier
  départ 09:00 » (nom en 600, la suite atténuée).
- **Horaires de groupes différents** (carte de groupe du détail d'une sortie) : sous le nom, un bandeau
  indigo très doux (`primary-0` `#edf2ff` en clair, surface alternée en sombre — pas l'indigo
  « light », sur lequel le gris atténué tombe sous 4,5:1), rayon 8 px, contenant la ligne de départ
  « Départ 20:30 » en 16 px/700. Dès qu'un groupe part à une autre heure que la sortie, **chaque**
  groupe affiche la sienne ; rien quand tous partent avec la sortie.

### 7.9 Cartes d'équipe, de modèle de sortie, d'annonce, de commentaire

Mêmes règles sur l'app et le site (KIT §9, R12 et R13 ; décidé le 12 novembre 2026).

- **Carte d'équipe** : une seule forme dans l'app, celle de la découverte, pareille à celle du
  site — bandeau (la photo de l'équipe, sinon le dégradé violet), extrait sur
  2 lignes, **le rôle réel** de la personne qui lit (« Membre », « Organisateur »,
  « Administrateur »), le nombre de membres (« 24 membres », pluralisé). Une équipe privée porte
  « Équipe uniquement » ; une équipe publique, aucun badge de visibilité. Hors de l'équipe :
  **« Rejoindre l'équipe »** sur la carte même.
- **Carte de modèle de sortie** : nom et statut ; « 3 groupes · prochaine sortie #12 » ; les
  groupes avec leur vitesse, « A 28 km/h · B 25 km/h » ; la description sur 2 lignes si elle
  existe. Ni visibilité ni tags. Action **« Créer une sortie »** sur la carte.
- **Carte d'annonce** : le lieu s'écrit « **Secteur {lieu}** », **sans icône d'épingle** : la
  position est floutée à ~1 km, une épingle prétendrait une précision qu'elle n'a pas (invariant
  `API-31`). La date de publication, courte avec l'heure (§8.3). Badges : le type, puis
  « Brouillon » si elle n'est pas publiée ; jamais de visibilité.
- **Commentaire** : **texte brut**, sans rendu Markdown, sur les deux supports. Date relative
  (§8.3). Supprimer un commentaire se confirme.
- **Ligne de membre, ligne de personne inscrite** : un menu ⋯ « Signaler / Bloquer ». Ancienneté :
  « Membre depuis mars 2024 ». Pas de chevron si la ligne ne s'ouvre pas.

### 7.10 Pages de liste

**Les listes de l'app et du site suivent les mêmes règles.** Décidées le 12 novembre 2026 après
l'audit d'homogénéité des listes et de leurs filtres, elles sont écrites sous leur forme vérifiable
dans [`KIT.md` §10](plans/archive/2026-11-10-etat-des-lieux-affichage/maquettes/KIT.md) (arbitrages et
options écartées : [`tri.md`](plans/archive/2026-11-10-etat-des-lieux-affichage/audit-listes/tri.md), RL1 à
RL15 ; planches `cible-listes-rl*`) et mises en œuvre sous les ledgers `MOB-143`, `WEB-175` et
`API-185`. Ce qui tient au support reste différent : feuille dans l'app et panneau sur le site,
défilement infini et numéros de page, filtres en mémoire et filtres dans l'adresse.

Une page de liste se lit de haut en bas :

1. **Recherche**, toujours visible, en tête ; dans l'app, le bouton court **« Créer »** à sa
   droite pour qui a le droit (agenda, parcours, modèles) ; sur le site, le bouton d'en-tête
   « Créer {un objet} ».
2. **Portée**, sur les listes inter-équipes seulement (fil d'accueil, Explorer, équipes) : un seul
   contrôle par support, « Toutes les équipes / Membre / Organisateur / Administrateur », ouvert
   sur « Membre ». Une puce neutre au défaut et teintée sinon dans l'app ; un sélecteur sur le
   site. On ne choisit **une équipe** qu'au calendrier global (« Toutes mes équipes / {équipe} »).
3. **Critères** : période (« Toutes les dates / Je participe / Plus tôt » à l'agenda, « Tout /
   Je participe / Plus tôt » au fil), type, tri, « Filtres » (§7.3).
4. **Compteur** à gauche, **contrôle de vue** à droite, sur la même ligne. Le compteur est formaté
   et accordé, dit le total filtré seul (« 2 parcours »), et **disparaît à zéro**. Le contrôle de
   vue est unique, à icônes, avec les mêmes noms des deux côtés : « Vignettes · Lignes · Carte »
   (parcours), « Vignettes · Lignes · Calendrier » (agenda). Pas de compteur en vue carte.
5. **La liste**, puis son pied : numéros de page sur le site ; dans l'app, « {N} {objets} sur
   {M} · Vous avez tout vu ».

**Deux sections pour les événements datés.** Une liste qui montre des sorties ou des voyages sans
filtre de période est une seule liste paginée à deux sections : **« À venir »**, du plus proche au
plus lointain (une sortie en cours y reste), puis **« Plus tôt »**, du plus récent au plus ancien.
Dans un fil, les publications sont dans « Plus tôt », à leur date de parution. Chaque en-tête
porte son compteur ; sur le site, il se répète en haut d'une page qui s'ouvre au milieu d'une
section. Le choix **« Plus tôt »** montre la seconde section seule, en un geste : une équipe qui
planifie un an à l'avance la repousserait sinon de plusieurs pages.

**États**, les mêmes sur toutes les listes :

| État | Ce qu'on lit |
|---|---|
| Vide simple | Ce qui apparaîtra ici, et l'action de création pour qui en a le droit |
| Vide filtré | « Aucun parcours pour ces filtres » · « Rien ne correspond à : 50 km – 100 km · vallonné. » · bouton « Effacer les filtres » |
| Erreur du serveur | « Chargement impossible » · « Le serveur n'a pas pu répondre. Réessayez dans un instant. » · « Réessayer » (et « Signaler un problème » dans l'app) |
| Pas de réseau | « Pas de connexion » · « Vérifiez votre connexion internet, puis réessayez. » · « Réessayer » |
| Accès refusé | Un message propre, **sans rouge** (« Réservées aux membres »), avec une issue (« À propos de l'équipe ») — ce n'est pas une erreur |
| Changement de filtre | Squelettes dans l'app ; liste précédente estompée sur le site |

**« Effacer les filtres » et le compteur du bouton « Filtres » disent la même chose** : le compteur
compte exactement ce que le bouton lève — la recherche, les critères, les tags, la période et la
portée hors de leur défaut. **Le tri n'est pas un filtre** : il n'est ni compté ni effacé.

**Ordres par défaut** : membres par nom ; commentaires du plus ancien au plus récent ; équipes par
nom sous « Membre », par nombre de membres sous « Toutes les équipes », et l'ordre est dit à côté
du compteur (« 47 équipes · triées par nombre de membres »).

L'app crée une annonce (ledger `MOB-158`) et une équipe (ledger `MOB-165`) : la liste des annonces
porte « Créer », « Mes équipes » porte « Créer une équipe » dans sa barre et dans son état vide —
la décision contraire du 12 novembre 2026 (ledger `MOB-144`) a été rouverte.

---

## 8. Ton éditorial des libellés français

### 8.1 Registre

**Vouvoiement, phrases courtes, vocabulaire cycliste français.** Le ton est celui d'un club : net,
factuel, jamais publicitaire ni familier. Aucune exclamation, aucun emoji dans les libellés,
aucune formule enthousiaste (« Génial ! », « C'est parti ! » sont hors marque).

### 8.2 Lexique imposé

| Concept | Terme français officiel | À ne pas écrire |
|---|---|---|
| Ride | **sortie** | « ride », « run », « balade » |
| Route | **parcours** | « itinéraire », « trace » |
| Routes of every team (global page) | **Explorer** (entrée de navigation et titre ; elle ouvre la carte). « Parcours » reste la section d'une équipe (`WEB-114`) | « Parcours » pour la page globale |
| Post | **publication**, notifications comprises | « article », « news », « post » |
| Trip | **voyage** ; ses composants sont des **étapes** | « séjour », « tour » |
| Rides + trips of a team | **Agenda** (section : sorties et voyages ; période « Toutes les dates », « Je participe », « Plus tôt ») ; état vide « Rien à l'agenda pour le moment » | « événements », « programme », « activités » |
| Sections of a dated list | **À venir**, puis **Plus tôt** (sans accord : juste pour une sortie, un voyage, une publication) | « Passées », « Historique », « Terminé(e)s » en en-tête |
| Neutral option of a type filter | **Tout** | « Tous », « Tous les types » |
| Reset filters | **Effacer les filtres** (un seul libellé ; garde le tri) | « Effacer », « Réinitialiser », « Tout réinitialiser », « Voir toutes les notifications » |
| Scope of a cross-team list | **Portée** : « Toutes les équipes », « Membre », « Organisateur », « Administrateur » ; au calendrier, « Toutes mes équipes » | « Toutes » seul, « Rôle minimum » |
| Create from a list | **Créer une sortie / un voyage / un parcours / une publication / une annonce / une équipe / un modèle** ; dans la barre de l'app, **Créer** | « Nouvelle publication », « Créer un nouveau parcours », « Ajouter », « Rédiger une publication » |
| List views | **Vignettes**, **Lignes**, **Carte**, **Calendrier** | « Compact », « Liste » pour une vue |
| Unread filter | **Toutes** / **Non lues** | « Non lues uniquement » |
| Teams open to join | **Ouvertes à l'adhésion** | « Publiques », « Ouvertes » seul |
| Team plan (`TeamTier`), everywhere — people and administration alike | **l'offre Essentielle** (`FREE`) / **l'offre Illimitée** (`UNLOCKED`, et demain l'offre payante) ; en sélecteur ou en colonne, **Offre** : **Essentielle** / **Illimitée** ; l'adjectif s'accorde avec « offre », jamais avec une personne ; en anglais **Essential** / **Unlimited plan** | « gratuit », « offre gratuite », « payant », « débloquée » (le mot d'une personne qu'on débloque), « Palier », « Tier », « premium », « pro » |
| A plan's limit reached | dire ce qui est atteint, **pourquoi** (l'offre de l'équipe, ou aucune équipe en offre Illimitée) et **quand le compteur repart** : « {limite} enregistrements par mois, tous utilisés ce mois-ci » | « quota dépassé », « limite atteinte » seul |
| Lifting a limit | **une personne qui administre l'équipe peut nous contacter** | « passez à l'offre supérieure », toute mention de prix avant `BILL-1` |
| Team at its member limit | **Équipe complète** | « Pleine » |
| Load failure of a list | **Chargement impossible** (serveur), **Pas de connexion** (réseau), **Réessayer** | « Erreur », « Erreur de chargement », « Fil indisponible » |
| Ride or trip under way | **En cours** (badge dérivé, comme « J'y vais ») | « en direct », « live » |
| Ad | **annonce** (rubrique : **Annonces**) | « petite annonce » dans l'UI |
| Team | **équipe** | « club », « groupe » |
| Group (dans une sortie) | **groupe** | « niveau », « peloton » |
| Elevation gain | **dénivelé positif** | « D+ » dans un libellé long |
| Surface type | **type de revêtement** | « terrain » |
| Hilliness | **relief** (Plat / Vallonné / Montagneux) | « difficulté » |
| Climb | **montée** ; section **Cols et montées** | « ascension » |
| Waypoint | **point de parcours** ; section **Points du parcours** | « waypoint », « POI », « point d'intérêt » |
| Member | **membre** ; hors équipe, **compte** ou **personne** | « utilisateur » |
| Group leader | **capitaine** | « meneur », « leader » |
| Registered people | **personnes inscrites** ; compteur « 12 personnes », « 3 inscriptions » | « participants », « inscrits » |
| Registered (badge) | **J'y vais** | « Inscrit » |
| Ride or trip over (badge) | **Terminée** (sortie), **Terminé** (voyage) — l'accord porte sur le contenu | « Passée », « Fini » |
| Join a ride group (pending state) | **Inscription…** | « Adhésion… », qui est le mot d'une équipe |
| Leave a ride group | **Quitter le groupe** (lien rouge) ; sur « Ma prochaine sortie », **Se désinscrire** | « Quitter » seul sur une carte de groupe |
| Move to another group | **Changer pour {groupe}** | « Changer de groupe », « Rejoindre B » |
| Leave a trip | **Quitter le voyage**, site et app | « Se désinscrire » |
| Reopen a cancelled ride, trip or post | **Rétablir** : elle repasse en **brouillon**, à publier de nouveau, site et app (`WEB-348`, `MOB-278`) | « Restaurer » (réservé à ce qui a été supprimé), « Réactiver » |
| Bring back something deleted | **Restaurer** | « Rétablir » |
| Route of a whole trip | **parcours d'ensemble** | « parcours global » |
| Open a map full size | **Agrandir** | « Carte plein écran » |
| Full group | **Complet** (bouton désactivé) | « Plein », « Liste d'attente » |
| Route export | **GPS** — un seul bouton sur une carte ; il ouvre « Vers un appareil », « Fichier GPX », « Fichier FIT » | « Envoyer vers l'appareil », « Télécharger GPX » en boutons de carte |
| Edit a route (its form) | **Modifier** — et rien d'autre ne s'appelle « Modifier » autour d'un parcours (`WEB-215`) | « Modifier » pour remplacer un tracé ou changer le parcours d'une sortie |
| Retouch applied to the route itself | **Remplacer le tracé** (l'éditeur de ce parcours s'ouvre avec le tracé proposé) | « Modifier », « Appliquer » |
| A proposal (generator, retouch) opened as a new route | **Ouvrir dans l'éditeur** — partout, site et app ; dans le formulaire de création, le générateur garde **Utiliser ce parcours** (on y est déjà) | « Ouvrir dans le planificateur », « Nouveau parcours », « Utiliser ce parcours » hors du formulaire |
| Back to a calculation's settings | **Modifier les réglages** (générateur et retouche) | « Modifier la demande » |
| GPX files | **Importer des GPX** (un ou plusieurs, depuis un menu « Créer ») ; **Importer un fichier GPX** (un seul, dans un formulaire) ; **Remplacer le fichier GPX** | « Envoyer un fichier GPX », « Remplacer le GPX », « Choisir un fichier GPX » en titre |
| Pick another route for a ride or trip | **Changer de parcours** | « Modifier » |
| Team-only visibility | **Équipe uniquement** | « Équipe » seul, « Privé » |
| Role `ADMIN` | **Administrateur** | « Admin » |
| Member since | **Membre depuis mars 2024** (mois et année) | « A rejoint le 3 mars 2024 » |
| Rides and trips using a route | **Utilisé dans** (le sujet est le parcours) | « Utilisée dans » |
| Someone registered (notification) | **{nom} a rejoint votre sortie** | « a rejoint une sortie », « s'est inscrit » |
| Ride changed (notification) | le titre dit ce qui change : **Une sortie change de date** | « Sortie modifiée » |
| Webhook state | un seul badge **Actif** / **Échec** / **Désactivé** ; dernier envoi **Réussi** ; format **JSON** | « Inactif », « Envoyé », « générique » |
| Ad author | **la personne qui a publié l'annonce** ; libellé « Publiée par » ; bouton « Répondre à l'annonce » | « vendeur », « annonceur » |
| Headwind / crosswind / tailwind | **vent de face** / **de travers** / **dans le dos** (court : Face, Travers, Dos) | « vent contraire », « vent latéral » |
| Stale forecast | **prévision ancienne** | « météo périmée », « obsolète » |

### 8.3 Règles d'écriture

- **Titres de page et de section : nom sans article**, capitale initiale seule.
  → « Parcours », « Annonces », « Groupes », « Cols et montées », « À propos de l'équipe ».
- **Exception : le titre d'un formulaire reprend le bouton qui l'a ouvert** (décision D1 du
  25 novembre 2026, plan `2026-11-25-en-tetes-de-pages.md`) — page ou fenêtre, à l'infinitif :
  « Créer une publication », « Créer un parcours », « Créer un lieu », « Modifier la publication »,
  « Modifier la sortie », « Tracer un fichier GPX ». Le fil d'Ariane d'une page de création reprend ce texte ; celui d'une modification peut garder le nom de l'entité modifiée.
  Les autres pages gardent un nom, y compris dans le fil d'Ariane de l'authentification
  (« Connexion », « Nouveau mot de passe », « Autorisation d'une application »), dont les boutons
  restent à l'infinitif (« Se connecter »).
- **Boutons : verbe à l'infinitif**, court.
  → « Rejoindre », « Quitter le groupe », « Changer pour B », « Enregistrer », « Annuler »,
  « Retour », « Filtres », « Effacer les filtres », « Créer », « S'abonner ». L'export d'un parcours n'a qu'un bouton,
  « GPS » (§7.7) : un nom d'outil, pas un verbe.
- **États en cours : verbe substantivé + points de suspension.**
  → « Création... », « Enregistrement... », « Adhésion... » (une équipe), « Inscription… » (un
  groupe de sortie, un voyage), « Préparation en cours ».
- **États vides : un titre nominal + une phrase explicative.**
  → « Aucun parcours » / « Aucun parcours n'est disponible pour le moment. »
  → « Aucune publication pour le moment »
  Distinguer toujours *vide simple* (« Aucun X ») de *vide filtré* : « Aucun X pour ces filtres »,
  puis « Rien ne correspond à : {filtres actifs}. », la recherche entre guillemets, les filtres
  séparés par « · », et « Effacer les filtres » (§7.10).
- **Champs de recherche : l'invite nomme l'objet cherché**, « Rechercher {un objet}… », avec le
  caractère « … » (U+2026), et le même texte dans l'app et sur le site.
  → « Rechercher un parcours… », « Rechercher une annonce… », « Rechercher un membre… »,
  « Rechercher dans l'agenda… ». Seule exception : « Rechercher par nom ou e-mail… », pour qui
  administre les membres. Jamais « Rechercher par titre ou description... ».
- **Confirmations : question fermée + conséquence.**
  → « Voulez-vous vraiment quitter cette équipe ? »
  → « Voulez-vous vraiment supprimer cette annonce ? Cette action est irréversible. »
  **Supprimer se confirme toujours** (une annonce, un commentaire, un modèle…) ; **rejoindre,
  changer de groupe ou quitter un groupe de sortie ne se confirme jamais** (« Se désinscrire » de
  « Ma prochaine sortie » compris) : l'action est réversible d'un geste (KIT §9, R8).
- **Notifications de succès : nom + participe passé + « avec succès ».**
  → « Annonce créée avec succès », « Annonce mise à jour avec succès ».
- **Erreurs : constat neutre, puis action possible.** Jamais de blâme.
  → « Email ou mot de passe incorrect », « Échec de l'ajout du membre. Veuillez réessayer. »
- **Erreur d'une liste** : « Chargement impossible » ou « Pas de connexion », un message, « Réessayer »
  (§7.10). Un refus d'accès n'est pas une erreur.
- **Compteurs : toujours pluralisés** (`_one` / `_many` / `_other`).
  → « 1 groupe » / « 3 groupes », « 1 étape » / « 4 étapes », « 12 personnes », « 1 membre ».
  **Sur une carte, un compteur à zéro ne s'écrit pas** (ni « 0 groupe » ni « 0 commentaire » ;
  KIT §9, R4). Le compte des personnes d'un groupe s'écrit « 11/12 personnes », « 11 personnes »
  sans maximum — jamais « 11/12 » nu ni « 8/12 places ». **Le compteur d'une liste est formaté**
  (« 2 585 annonces »), dit le total filtré seul, et ne s'écrit pas à zéro (§7.10).
- **Ligne météo d'une carte** : « 9–13 °C · ↗ 18 km/h · Pluie 20 % » (plage avec un tiret
  demi-cadratin, vent précédé de sa flèche, pluie toujours) ; en alerte « Pluie 60 % vers 11:00 » ;
  avant l'ouverture des prévisions « Météo dès le 15 novembre ». Pas de condition nommée sur une
  carte (§7.1).
- **Départ (format unique, ledger `BRAND-8`)** : heure avec deux-points (« 09:00 », jamais « 09h00 »),
  sur 24 h en français et 12 h en anglais (« 9:00 AM »), **sur le web comme dans l'app : l'heure
  suit la langue, pas le réglage du téléphone** (décision du 10 novembre 2026) ; jour de semaine et
  mois abrégés, séparés de l'heure par « · » :
  « sam. 12 avr. · 09:00 » ; **l'année seulement si elle n'est pas l'année en cours**
  (« sam. 10 avr. 2027 · 09:00 », et la quatrième ligne de la boîte du jour, §7.8) ; relatif seulement pour « Aujourd'hui · 09:00 » et
  « Demain · 09:00 » ; pas d'heure de retour ; titre de push et objet d'e-mail
  « Demain 09:00 : Boucle de la vallée ». §7.8 pour la mise en forme.
- **Dates** : format français long abrégé, heure sur 24 h en français, 12 h en anglais, sur les
  deux supports (ledger `API-60` pour les fuseaux). Un rendez-vous lu d'un autre
  fuseau porte la mention « heure de Tokyo (ven. 01:00 chez vous) » — même texte, deux formes : une
  ligne visible dans l'app, une infobulle sur une icône au site (ledger `WEB-171`). Le calendrier
  propose « Jour / Semaine / Mois », « Toute la journée », « +{{count}} autres ».
  Sur une carte (KIT §9, R9) :
  - **date d'une publication ou d'une annonce** : courte, avec l'heure, « dim. 8 nov. · 18:30 » ;
    l'année seulement hors de l'année en cours ;
  - **date relative** (commentaire, notification) : « il y a 2 heures », **sans « environ »** ;
    au-delà de 7 jours, la date, « 3 novembre 2026 » ;
  - **ancienneté d'un membre** : « Membre depuis mars 2024 ».
- **Unités** : `km` / `m` / `°C` en métrique, `mi` / `ft` / `°F` en impérial, `mi` / `ft` / `°C`
  (et `mm`) au Royaume-Uni (ledger `API-103`) — l'utilisateur choisit dans ses préférences. Espace insécable entre le nombre et l'unité ; séparateur de milliers = **espace
  insécable normale (U+00A0)**, pas l'espace fine (U+202F), que la police du site ne dessine pas
  (`1 240 m`, « 2 585 annonces » ; complément du 12 novembre 2026, jeu de cas
  `contracts/format-cases.json`).
- **Apostrophe typographique** : le corpus existant utilise l'apostrophe droite (`'`). Rester
  cohérent avec l'existant plutôt que d'introduire `’`.
- **Accessibilité** : chaque contrôle porte un libellé explicite (« Ouvrir le menu »,
  « Fermer la fenêtre », « Aller au contenu principal », « Fil d'Ariane », « Changer le thème »).
  Les maquettes doivent prévoir ces textes, même invisibles.

### 8.4 Écriture inclusive : épicène d'abord

Pédalons s'adresse à tout le monde : aucun libellé ne suppose le genre de la personne qui le lit,
ni de celle dont il parle. L'API ne connaît pas le genre des membres, on ne peut donc pas accorder
au cas par cas : **on reformule de façon épicène**, sans point médian. Le point médian
(« inscrit·e·s ») allonge les badges et se lit mal aux lecteurs d'écran — il n'est pas employé.

- **Accords avec « vous » : tourner la phrase vers l'action ou l'objet.**
  → « Vous participez à 2 d'entre elles » (pas « Vous êtes inscrit »), « Votre inscription est dans
  le groupe A », « Votre session est ouverte en tant que… », « Connectez-vous pour… »,
  « Vous êtes la seule personne à administrer cette équipe », « Vous êtes l'unique membre ».
- **Confirmations** : « Voulez-vous vraiment… ? », jamais « Êtes-vous sûr… ? ».
- **Une personne nommée : verbe actif.** → « Léa a rejoint votre sortie », « Vous avez bloqué
  Léa » (pas « Léa s'est inscrit », « Léa est bloqué »).
- **Groupes de personnes : noms épicènes ou collectifs.** → *personne(s)*, *membre(s)*, *compte(s)*,
  *capitaine*, *inscription(s)*, *tout le monde* (pas « tous »), « qui organise {équipe} »,
  « l'administration de la plateforme », « Confiez l'administration à un autre membre ».
- **Les rôles gardent leur nom.** `ADMIN` et `ORGANIZER` s'affichent « Administrateur » et
  « Organisateur » (filtres, badges, compteurs « 3 administrateurs »), jamais abrégés
  (« Admin ») : ce sont des noms de
  fonction, partagés par le web, le mobile et la documentation. Dans une phrase qui décrit un
  droit, on cite le rôle plutôt que les personnes : « Le rôle Organisateur peut créer des
  sorties », « Visible des rôles Organisateur et Administrateur ».
- **Exceptions tolérées** : les formules figées (« © contributeurs OpenStreetMap », « Tous droits
  réservés ») et les accords qui portent sur une chose (« service connecté », « export prêt »,
  le badge « Terminée » d'une sortie et « Terminé » d'un voyage, « Utilisé dans » d'un parcours).
- **Ancienneté, inscription** : « Membre depuis mars 2024 » (pas « Inscrit depuis »), « Vous
  participez », « Votre inscription est dans le groupe B ».

### 8.5 Micro-copie de référence (extraits réels)

> « Votre plateforme pour organiser vos sorties cyclistes »
> « Dernières publications »
> « Parcourez les équipes cyclistes ou créez la vôtre »
> « Rejoindre l'équipe » · « Quitter l'équipe » · « Complet » · « J'y vais »
> « Quitter le groupe » · « Changer pour B » · « Inscription… » · « GPS » · « Équipe uniquement »
> « 11/12 personnes » · « Pluie 60 % vers 11:00 » · « Météo dès le 15 novembre » · « Secteur Brest »
> « Voir le parcours » · « Voir toutes les personnes inscrites » · « Voir tout »
> « Filtres » · « Effacer les filtres » · « Tout » · « Toutes les dates » · « Je participe »
> « À venir » · « Plus tôt » · « 2 parcours » · « 47 équipes · triées par nombre de membres »
> « Rechercher un parcours… » · « Créer une sortie » · « Vignettes » · « Lignes »
> « Aucun parcours pour ces filtres » · « Rien ne correspond à : Je participe · Sorties. »
> « Chargement impossible » · « Pas de connexion » · « Réessayer »
> « Tous les niveaux » · « Prix à négocier »
> « Aucun groupe défini pour cette sortie. »
> « Parcours introuvable » · « Le parcours que vous recherchez n'existe pas. »

---

## 9. Annexe — jetons CSS des maquettes (`--pdl-*`)

Les variables du moteur de maquettage, pour **lire** les maquettes — pas pour produire du CSS de
production (voir l'en-tête). [`pedalons.css`](pedalons.css) en est la version chargée par les
écrans du projet Claude Design et fait autorité sur leurs métriques.

```css
/* ============================================================
   Pédalons — jetons de design
   Mode clair par défaut ; mode sombre via [data-theme="dark"]
   ou la préférence système.
   ============================================================ */

:root {
  /* ---- Marque ---- */
  --pdl-brand-blue: #228be6;
  --pdl-brand-orange: #fd7e14;
  --pdl-logo-radius-ratio: 0.1875; /* 96 / 512 */

  /* ---- Typographie ---- */
  --pdl-font-family: Inter, system-ui, sans-serif;
  --pdl-font-mono: ui-monospace, SFMono-Regular, Menlo, monospace;

  --pdl-font-size-xs: 0.75rem;   /* 12 */
  --pdl-font-size-sm: 0.875rem;  /* 14 */
  --pdl-font-size-md: 1rem;      /* 16 */
  --pdl-font-size-lg: 1.125rem;  /* 18 */
  --pdl-font-size-xl: 1.25rem;   /* 20 */

  --pdl-line-height-xs: 1.4;
  --pdl-line-height-sm: 1.45;
  --pdl-line-height-md: 1.55;
  --pdl-line-height-lg: 1.6;
  --pdl-line-height-xl: 1.65;

  --pdl-font-weight-regular: 400;
  --pdl-font-weight-medium: 500;
  --pdl-font-weight-semibold: 600;
  --pdl-font-weight-bold: 700;

  --pdl-h1-size: clamp(1.5rem, 5vw, 2.125rem);
  --pdl-h1-line-height: 1.2;
  --pdl-h2-size: clamp(1.25rem, 4vw, 1.625rem);
  --pdl-h2-line-height: 1.3;
  --pdl-h3-size: clamp(1.125rem, 3vw, 1.375rem);
  --pdl-h3-line-height: 1.4;
  --pdl-h4-size: clamp(1rem, 2.5vw, 1.125rem);
  --pdl-h4-line-height: 1.5;
  --pdl-heading-weight: 700;

  --pdl-badge-font-size: 0.625rem; /* 10 */
  --pdl-badge-weight: 700;
  --pdl-badge-letter-spacing: 0.25px;
  --pdl-badge-transform: uppercase;

  /* ---- Rayons ---- */
  --pdl-radius-xs: 2px;
  --pdl-radius-sm: 4px;
  --pdl-radius-md: 8px;   /* dominant */
  --pdl-radius-lg: 16px;
  --pdl-radius-xl: 32px;
  --pdl-radius-pill: 1000px;
  --pdl-radius-default: var(--pdl-radius-md);
  --pdl-radius-mobile-card: 12px; /* Flutter */

  /* ---- Espacements ---- */
  --pdl-space-2: 2px;
  --pdl-space-4: 4px;
  --pdl-space-8: 8px;
  --pdl-space-xs: 10px;
  --pdl-space-sm: 12px;
  --pdl-space-md: 16px;  /* padding de carte */
  --pdl-space-lg: 20px;
  --pdl-space-xl: 32px;

  /* ---- Mise en page ---- */
  --pdl-container-max: 1140px;      /* Container size="lg" */
  --pdl-header-height: 56px;
  --pdl-header-height-sm: 60px;
  --pdl-navbar-width: 300px;
  --pdl-touch-target: 44px;
  --pdl-button-min-height: 44px;
  --pdl-button-min-height-desktop: 36px;
  --pdl-chip-bar-height: 40px;
  --pdl-card-image-height: 160px;
  --pdl-thumbnail-sm: 80px;
  --pdl-thumbnail-md: 120px;
  --pdl-thumbnail-lg: 160px;

  --pdl-breakpoint-xs: 36em;  /* 576 */
  --pdl-breakpoint-sm: 48em;  /* 768 */
  --pdl-breakpoint-md: 62em;  /* 992 */
  --pdl-breakpoint-detail: 64em; /* 1024 — carte collante */
  --pdl-breakpoint-lg: 75em;  /* 1200 */
  --pdl-breakpoint-xl: 88em;  /* 1408 */
  --pdl-breakpoint-map-wide: 90em; /* 1440 — carte sur 2 colonnes */

  /* ---- Ombres ---- */
  --pdl-shadow-xs: 0 1px 3px rgba(0, 0, 0, 0.05), 0 1px 2px rgba(0, 0, 0, 0.1);
  --pdl-shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.05), 0 10px 15px -5px rgba(0, 0, 0, 0.05),
    0 7px 7px -5px rgba(0, 0, 0, 0.04);
  --pdl-shadow-md: 0 1px 3px rgba(0, 0, 0, 0.05), 0 20px 25px -5px rgba(0, 0, 0, 0.05),
    0 10px 10px -5px rgba(0, 0, 0, 0.04);
  --pdl-shadow-lg: 0 1px 3px rgba(0, 0, 0, 0.05), 0 28px 23px -7px rgba(0, 0, 0, 0.05),
    0 12px 12px -7px rgba(0, 0, 0, 0.04);
  --pdl-shadow-xl: 0 1px 3px rgba(0, 0, 0, 0.05), 0 36px 28px -7px rgba(0, 0, 0, 0.05),
    0 17px 17px -7px rgba(0, 0, 0, 0.04);

  --pdl-transition-card: box-shadow 0.2s, border-color 0.2s;

  /* ---- Dégradés de repli par type ---- */
  --pdl-gradient-ride: linear-gradient(135deg, #228be6 0%, #22b8cf 100%);
  --pdl-gradient-post: linear-gradient(135deg, #be4bdb 0%, #f06595 100%);
  --pdl-gradient-trip: linear-gradient(135deg, #12b886 0%, #51cf66 100%);
  --pdl-gradient-team: linear-gradient(135deg, #7950f2 0%, #5c7cfa 100%);
  --pdl-gradient-ad: linear-gradient(135deg, #ff922b 0%, #ffd43b 100%);

  /* ---- Palette multi-parcours ---- */
  --pdl-route-1: #566b13;
  --pdl-route-2: #1d32a8;
  --pdl-route-3: #732c7b;
  --pdl-route-4: #bdbd22;
  --pdl-route-5: #c90808;
  --pdl-route-6: #b81491;
  --pdl-route-7: #628de3;
  --pdl-route-8: #6dcc5c;
  --pdl-route-9: #c694d4;
  --pdl-route-10: #e3a209;

  /* ============ MODE CLAIR (défaut) ============ */

  /* Surfaces */
  --pdl-bg: #ffffff;
  --pdl-surface: #ffffff;
  --pdl-surface-alt: #f8f9fa;
  --pdl-surface-raised: #ffffff;
  --pdl-surface-hover: #f8f9fa;
  --pdl-overlay: rgba(255, 255, 255, 0.9);
  --pdl-overlay-solid: rgba(255, 255, 255, 0.95);

  /* Bordures */
  --pdl-border: #ced4da;
  --pdl-border-subtle: #dee2e6;

  /* Texte */
  --pdl-text: #000000;
  --pdl-text-bright: #000000;
  --pdl-text-dimmed: #666d75;
  --pdl-text-placeholder: #adb5bd;
  --pdl-link: #3b5bdb;

  /* Primaire de marque — indigo */
  --pdl-primary: #4263eb;
  --pdl-primary-hover: #3b5bdb;
  --pdl-primary-soft: #dbe4ff;
  --pdl-primary-soft-hover: #bac8ff;
  --pdl-primary-on-soft: #364fc7;
  --pdl-on-primary: #ffffff;

  /* États */
  --pdl-success: #40c057;
  --pdl-success-soft: #d3f9d8;
  --pdl-success-on-soft: #2b8a3e;
  --pdl-warning: #fab005;
  --pdl-warning-soft: #fff3bf;
  --pdl-warning-on-soft: #e67700;
  --pdl-danger: #fa5252;
  --pdl-danger-soft: #ffe3e3;
  --pdl-danger-on-soft: #c92a2a;
  --pdl-neutral: #868e96;
  --pdl-neutral-soft: #f1f3f5;
  --pdl-neutral-on-soft: #212529;

  --pdl-disabled-bg: #e9ecef;
  --pdl-disabled-text: #adb5bd;
  --pdl-disabled-border: #dee2e6;

  /* Accents */
  --pdl-accent-blue: #228be6;
  --pdl-accent-orange: #fd7e14;
  --pdl-accent-grape: #be4bdb;
  --pdl-accent-teal: #12b886;
  --pdl-accent-violet: #7950f2;
  --pdl-accent-cyan: #15aabf;
  --pdl-accent-pink: #e64980;
  --pdl-accent-lime: #82c91e;
  --pdl-accent-yellow: #fab005;
  --pdl-accent-red: #fa5252;
  --pdl-accent-indigo: #4c6ef5;
  --pdl-accent-dark: #2e2e2e;

  /* Sémantique métier */
  --pdl-type-ride: #228be6;
  --pdl-type-post: #be4bdb;
  --pdl-type-trip: #12b886;
  --pdl-type-team: #7950f2;
  --pdl-type-ad: #fd7e14;

  --pdl-status-draft: #868e96;
  --pdl-status-published: #40c057;
  --pdl-status-cancelled: #fa5252;

  --pdl-role-admin: #be4bdb;
  --pdl-role-organizer: #228be6;
  --pdl-role-member: #868e96;

  --pdl-ad-sale: #40c057;
  --pdl-ad-rental: #4c6ef5;
  --pdl-ad-wanted: #fd7e14;

  --pdl-surface-road: #868e96;
  --pdl-surface-gravel: #fd7e14;
  --pdl-surface-mtb: #40c057;
  --pdl-surface-mixed: #12b886;

  --pdl-visibility-public: #228be6;
  --pdl-visibility-unlisted: #fd7e14;
  --pdl-visibility-team: #868e96;

  --pdl-climb-hc: #be4bdb;
  --pdl-climb-cat1: #fa5252;
  --pdl-climb-cat2: #fd7e14;
  --pdl-climb-cat3: #fab005;
  --pdl-climb-cat4: #40c057;

  /* Carte : ton clair du fond (§3.7). Le ton sombre (satellites, Route sombre) ne suit pas le thème de
     la page : il se pose par le fond de carte, jamais par prefers-color-scheme. */
  --pdl-map-casing: #ffffff;
  --pdl-map-track: #3b5bdb;
  --pdl-map-track-muted: #5c5f66;
  --pdl-map-track-changed: #e64980;
  --pdl-map-marker-start: #2b8a3e;
  --pdl-map-marker-end: #c92a2a;
  --pdl-map-marker-hover: #1c7ed6;
  --pdl-map-event-ride: #228be6;
  --pdl-map-event-stage: #40c057;
  --pdl-elevation-flat: hsl(85, 86%, 62%); /* début de montée */
  --pdl-elevation-steep: hsl(255, 86%, 62%); /* 18 % : la teinte descend de 85 à −105, enroulée */
  --pdl-elevation-neutral: hsl(210, 86%, 62%);
}

/* ============ MODE SOMBRE ============ */

@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) {
    --pdl-bg: #242424;
    --pdl-surface: #242424;
    --pdl-surface-alt: #2e2e2e;
    --pdl-surface-raised: #2e2e2e;
    --pdl-surface-hover: #3b3b3b;
    --pdl-overlay: rgba(36, 36, 36, 0.9);
    --pdl-overlay-solid: rgba(36, 36, 36, 0.95);

    --pdl-border: #424242;
    --pdl-border-subtle: #2e2e2e;

    --pdl-text: #c9c9c9;
    --pdl-text-bright: #ffffff;
    --pdl-text-dimmed: #9a9a9a;
    --pdl-text-placeholder: #696969;
    --pdl-link: #91a7ff;

    --pdl-primary: #3b5bdb;
    --pdl-primary-hover: #364fc7;
    --pdl-primary-soft: #1b2864;
    --pdl-primary-soft-hover: #26378b;
    --pdl-primary-on-soft: #edf2ff;
    --pdl-on-primary: #ffffff;

    --pdl-success: #2f9e44;
    --pdl-success-soft: #16451f;
    --pdl-success-on-soft: #ebfbee;
    --pdl-warning: #f08c00;
    --pdl-warning-soft: #733c00;
    --pdl-warning-on-soft: #fff9db;
    --pdl-danger: #e03131;
    --pdl-danger-soft: #651515;
    --pdl-danger-on-soft: #fff5f5;
    --pdl-neutral: #343a40;
    --pdl-neutral-soft: #111315;
    --pdl-neutral-on-soft: #f8f9fa;

    --pdl-disabled-bg: #2e2e2e;
    --pdl-disabled-text: #696969;
    --pdl-disabled-border: #424242;

    --pdl-accent-blue: #1971c2;
    --pdl-accent-orange: #e8590c;
    --pdl-accent-grape: #9c36b5;
    --pdl-accent-teal: #099268;
    --pdl-accent-violet: #6741d9;
    --pdl-accent-cyan: #0c8599;
    --pdl-accent-pink: #c2255c;
    --pdl-accent-lime: #66a80f;
    --pdl-accent-yellow: #f08c00;
    --pdl-accent-red: #e03131;
    --pdl-accent-indigo: #3b5bdb;
    --pdl-accent-dark: #828282;

    --pdl-type-ride: #1971c2;
    --pdl-type-post: #9c36b5;
    --pdl-type-trip: #099268;
    --pdl-type-team: #6741d9;
    --pdl-type-ad: #e8590c;

    --pdl-status-draft: #343a40;
    --pdl-status-published: #2f9e44;
    --pdl-status-cancelled: #e03131;

    --pdl-role-admin: #9c36b5;
    --pdl-role-organizer: #1971c2;
    --pdl-role-member: #343a40;

    --pdl-ad-sale: #2f9e44;
    --pdl-ad-rental: #3b5bdb;
    --pdl-ad-wanted: #e8590c;

    --pdl-surface-road: #343a40;
    --pdl-surface-gravel: #e8590c;
    --pdl-surface-mtb: #2f9e44;
    --pdl-surface-mixed: #099268;

    --pdl-visibility-public: #1971c2;
    --pdl-visibility-unlisted: #e8590c;
    --pdl-visibility-team: #343a40;

    --pdl-climb-hc: #9c36b5;
    --pdl-climb-cat1: #e03131;
    --pdl-climb-cat2: #e8590c;
    --pdl-climb-cat3: #f08c00;
    --pdl-climb-cat4: #2f9e44;
  }
}

/* Bascule explicite du thème (prioritaire sur la préférence système) */
:root[data-theme='dark'] {
  --pdl-bg: #242424;
  --pdl-surface: #242424;
  --pdl-surface-alt: #2e2e2e;
  --pdl-surface-raised: #2e2e2e;
  --pdl-surface-hover: #3b3b3b;
  --pdl-overlay: rgba(36, 36, 36, 0.9);
  --pdl-overlay-solid: rgba(36, 36, 36, 0.95);

  --pdl-border: #424242;
  --pdl-border-subtle: #2e2e2e;

  --pdl-text: #c9c9c9;
  --pdl-text-bright: #ffffff;
  --pdl-text-dimmed: #9a9a9a;
  --pdl-text-placeholder: #696969;
  --pdl-link: #91a7ff;

  --pdl-primary: #3b5bdb;
  --pdl-primary-hover: #364fc7;
  --pdl-primary-soft: #1b2864;
  --pdl-primary-soft-hover: #26378b;
  --pdl-primary-on-soft: #edf2ff;

  --pdl-success: #2f9e44;
  --pdl-success-soft: #16451f;
  --pdl-success-on-soft: #ebfbee;
  --pdl-warning: #f08c00;
  --pdl-warning-soft: #733c00;
  --pdl-warning-on-soft: #fff9db;
  --pdl-danger: #e03131;
  --pdl-danger-soft: #651515;
  --pdl-danger-on-soft: #fff5f5;
  --pdl-neutral: #343a40;
  --pdl-neutral-soft: #111315;
  --pdl-neutral-on-soft: #f8f9fa;

  --pdl-disabled-bg: #2e2e2e;
  --pdl-disabled-text: #696969;
  --pdl-disabled-border: #424242;

  --pdl-accent-blue: #1971c2;
  --pdl-accent-orange: #e8590c;
  --pdl-accent-grape: #9c36b5;
  --pdl-accent-teal: #099268;
  --pdl-accent-violet: #6741d9;
  --pdl-accent-cyan: #0c8599;
  --pdl-accent-pink: #c2255c;
  --pdl-accent-lime: #66a80f;
  --pdl-accent-yellow: #f08c00;
  --pdl-accent-red: #e03131;
  --pdl-accent-indigo: #3b5bdb;
  --pdl-accent-dark: #828282;

  --pdl-type-ride: #1971c2;
  --pdl-type-post: #9c36b5;
  --pdl-type-trip: #099268;
  --pdl-type-team: #6741d9;
  --pdl-type-ad: #e8590c;

  --pdl-status-draft: #343a40;
  --pdl-status-published: #2f9e44;
  --pdl-status-cancelled: #e03131;

  --pdl-role-admin: #9c36b5;
  --pdl-role-organizer: #1971c2;
  --pdl-role-member: #343a40;

  --pdl-ad-sale: #2f9e44;
  --pdl-ad-rental: #3b5bdb;
  --pdl-ad-wanted: #e8590c;

  --pdl-surface-road: #343a40;
  --pdl-surface-gravel: #e8590c;
  --pdl-surface-mtb: #2f9e44;
  --pdl-surface-mixed: #099268;

  --pdl-visibility-public: #1971c2;
  --pdl-visibility-unlisted: #e8590c;
  --pdl-visibility-team: #343a40;

  --pdl-climb-hc: #9c36b5;
  --pdl-climb-cat1: #e03131;
  --pdl-climb-cat2: #e8590c;
  --pdl-climb-cat3: #f08c00;
  --pdl-climb-cat4: #2f9e44;
}

/* Le mode clair reste disponible en bascule explicite : les valeurs
   de :root ci-dessus s'appliquent déjà, aucune surcharge nécessaire. */
```

### Recettes de composants (application des jetons)

```css
/* Carte (sortie, parcours, voyage, annonce, équipe) */
.pdl-card {
  background: var(--pdl-surface);
  border: 1px solid var(--pdl-border);
  border-radius: var(--pdl-radius-md);
  color: var(--pdl-text);
  text-decoration: none;
  display: block;
  overflow: hidden;
  transition: var(--pdl-transition-card);
}
.pdl-card:hover {
  box-shadow: var(--pdl-shadow-md);
}
.pdl-card__body { padding: var(--pdl-space-md); }
.pdl-card__media { height: var(--pdl-card-image-height); object-fit: cover; width: 100%; }
.pdl-card__media--ride-fallback {
  background: var(--pdl-gradient-ride);
  display: grid; place-items: center;
}

/* Badge de statut / type / rôle */
.pdl-badge {
  display: inline-flex;
  align-items: center;
  gap: var(--pdl-space-4);
  height: 18px;
  padding: 0 var(--pdl-space-8);
  border-radius: var(--pdl-radius-pill);
  font-size: var(--pdl-badge-font-size);
  font-weight: var(--pdl-badge-weight);
  letter-spacing: var(--pdl-badge-letter-spacing);
  text-transform: var(--pdl-badge-transform);
  background: var(--pdl-success-soft);
  color: var(--pdl-success-on-soft);
}

/* Chip de filtre (mobile) */
.pdl-chip {
  height: 32px;
  padding: 0 var(--pdl-space-sm);
  border-radius: var(--pdl-radius-pill);
  font-size: var(--pdl-font-size-sm);
  background: transparent;
  border: 1px solid var(--pdl-border);
  color: var(--pdl-text-dimmed);
}
.pdl-chip[aria-pressed='true'] {
  background: var(--pdl-primary-soft);
  color: var(--pdl-primary-on-soft);
  border-color: transparent;
}

/* Statistique de carte */
.pdl-stat {
  display: inline-flex;
  align-items: center;
  gap: var(--pdl-space-4);
  font-size: var(--pdl-font-size-sm);
  color: var(--pdl-text-dimmed);
}
.pdl-stat svg { width: 16px; height: 16px; }

/* Vignette de carte GPX */
.pdl-thumb {
  width: var(--pdl-thumbnail-lg);
  height: var(--pdl-thumbnail-lg);
  border-radius: var(--pdl-radius-md);
  border: 1px solid var(--pdl-border-subtle);
  overflow: hidden;
  flex-shrink: 0;
}

/* Avatar */
.pdl-avatar {
  border-radius: var(--pdl-radius-pill);
  width: 38px; height: 38px;
  display: grid; place-items: center;
  font-weight: var(--pdl-font-weight-bold);
  color: #fff;
  background: var(--pdl-primary);
}

/* Bouton primaire (Rejoindre) */
.pdl-button {
  min-height: var(--pdl-button-min-height);
  padding: 0 var(--pdl-space-md);
  border-radius: var(--pdl-radius-md);
  font-size: var(--pdl-font-size-sm);
  font-weight: var(--pdl-font-weight-medium);
  background: var(--pdl-primary);
  color: var(--pdl-on-primary);
  border: none;
}
.pdl-button:hover { background: var(--pdl-primary-hover); }
.pdl-button:disabled {
  background: var(--pdl-disabled-bg);
  color: var(--pdl-disabled-text);
}
@media (min-width: 48em) {
  .pdl-button { min-height: var(--pdl-button-min-height-desktop); }
}
```
