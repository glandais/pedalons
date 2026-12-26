# Bouton « Rejoindre » au téléphone, vue « Tous » : trois options comparées

Note du 2026-12-26, ledger `WEB-407`. **Rien n'est décidé ni fusionné** : la fiche attend votre choix.

## 1. Recommandation et décision demandée

**Option 2 : un bouton collé « Choisir un groupe »**, qui descend aux cartes des groupes. C'est l'état de cette PR.

- Une action est visible à l'arrivée aux trois largeurs de téléphone, même avec de longues consignes.
- L'ordre de la page ne change pas : la carte reste en haut, à la même place sous « Tous » et sur un groupe.
- Son coût : deux touchers pour s'inscrire au lieu d'un.

L'option 3 (les cartes avant la carte) s'inscrit en un toucher, mais échoue de peu sur deux points :
- à 360×740, le premier « Rejoindre » est à 751 px, juste sous l'écran. Un titre de sortie sur deux lignes le pousserait aussi plus bas aux autres largeurs ;
- sous « Tous », toucher un calque de la carte (« Pente ») fait remonter la page de 826 px, contre 14 px de mouvement
  aujourd'hui, parce que la carte n'est pas à la même place dans les deux vues.

**Si un seul toucher compte plus que la place de la carte, l'option 3 se défend.** À trancher aussi : l'app (§6) et la
sortie à un seul groupe (§4).

## 2. Distances

Du haut de la page au haut du premier « Rejoindre » d'une carte, page non défilée, personne membre sans inscription.

| Écran | Consignes | Aujourd'hui | Option 2 | Option 3 |
|---|---|---|---|---|
| 360×740 | courtes | 1 418 px (1,92 écran) | 1 418 px | 751 px (1,01) |
| 360×740 | longues | 2 055 px (2,78) | 2 055 px | 751 px (1,01) |
| 390×844 | courtes | 1 433 px (1,70) | 1 433 px | 727 px (0,86) |
| 390×844 | longues | 2 019 px (2,39) | 2 019 px | 727 px (0,86) |
| 500×844 | courtes | 1 381 px (1,64) | 1 381 px | 675 px (0,80) |
| 500×844 | longues | 1 864 px (2,21) | 1 864 px | 675 px (0,80) |

| | Aujourd'hui | Option 2 | Option 3 |
|---|---|---|---|
| Action visible à l'arrivée | aucune | « Choisir un groupe », partout | « Rejoindre » à 390 et 500, aucune à 360 |
| Touchers jusqu'à l'inscription | 1, après défilement à la main | 2, sans défilement à la main | 1, avec défilement à 360 |
| Haut de la carte à 390 px | 670 px | 670 px | 1 511 px |

Les 2 360 px de la fiche, à 500 px de large, n'ont pas été retrouvés : le contenu de la sortie du rapport n'est pas connu,
et la distance dépend surtout de la longueur des consignes. Le défaut est bien là, plus près de deux écrans que de trois.

## 3. Captures à 390×844

La carte est grise à l'arrivée : elle ne se charge qu'une fois à moitié visible (`WEB-96`).

| Aujourd'hui | Option 2, à l'arrivée | Option 2, après le toucher | Option 3 |
|---|---|---|---|
| ![Aujourd'hui](captures/aujourdhui-arrivee.png) | ![Option 2 à l'arrivée](captures/option-2-arrivee.png) | ![Option 2 après le toucher](captures/option-2-apres-le-toucher.png) | ![Option 3](captures/option-3-arrivee.png) |

## 4. Cas limites, à 390 px

| Cas | Option 2 | Option 3 |
|---|---|---|
| Déjà inscrit, adresse nue | s'ouvre sur son groupe, rien ne change | idem |
| Déjà inscrit, `?vue=tous` | pas de bouton collé ; « Changer pour… » sur la carte de l'autre groupe ouvert | les cartes passent avant la carte |
| Sans compte, sortie annulée ou finie | pas de bouton | les cartes montent sans rien à y toucher, la carte descend vers 1 400 px |
| Tous les groupes complets | pas de bouton | idem, carte à 1 453 px |
| Un groupe complet, un autre ouvert | bouton présent (cas des mesures du §2) | « Complet » et « Rejoindre » sur les cartes |
| Aucun parcours, donc pas de carte | bouton présent (« Rejoindre » à 851 px) | « Rejoindre » à 727 px |
| **Un seul groupe** | **ne s'applique pas : « Rejoindre » à 1 318 px (1,56 écran), rien de collé** | **idem** |

La sortie à un seul groupe a donc le même défaut, et aucune des deux options ne le corrige. Il suffirait sans doute d'y
coller « Rejoindre », comme sur un groupe choisi. Non fait : hors du sujet de la fiche.

## 5. Ce que chaque option coûte

- **Option 2** : un composant (`ChooseGroupBar`), un texte en deux langues, un observateur de défilement. Elle revient sur une
  ligne de `WEB-310` : le bouton collé n'existait que sur un groupe choisi. Il s'efface quand les cartes sont à l'écran.
- **Option 3** : une trentaine de lignes de CSS et des classes sur la page. Elle revient sur « Consignes : en haut de la
  colonne » sous « Tous », et l'ordre à l'écran s'écarte de celui du document.
- **Les deux** : la carte garde le même canvas de « Tous » à un groupe, et à 1280×900 aucun bloc ne bouge.

## 6. L'app (`MOB-244`)

**Recommandation : le même bouton « Choisir un groupe »**, si vous retenez l'option 2 ici. Lu dans le code, **non mesuré** : sous
« Tous », la carte et la description passent aussi avant les groupes dans `ride_detail_page.dart`.

Il faut le décider explicitement : `MOB-244` range « pas de « Rejoindre » collé en bas » dans « À ne pas défaire ». L'option 3
y serait plus risquée : elle déplacerait la vue native de la carte entre deux vues. Aucun code n'a été écrit dans `mobile/`.

## 7. Limites

- Données inventées et API simulée ; Chromium qui imite un téléphone, pas un vrai appareil. Ni Safari, ni thème sombre.
- L'e2e ajouté à `ride-groups.e2e.ts` est vert sur la pile e2e le 2026-12-26, au format téléphone de Playwright.
- Si l'option 2 est retenue : la voir sur un vrai téléphone, mettre à jour la page d'aide « Rejoindre une
  sortie » et ses captures.

## 8. Reprendre une option

Cette PR ne contient que l'option 2. Les commits d'origine n'existent que dans le dépôt local, sur la branche
`sleepytoken/2026-12-25-web-comparer-les-options-du-bouton-rejoi` : ne pas la supprimer avant d'avoir choisi.

| Commit local | Contenu |
|---|---|
| `1148410d1` | option 3, annulée par le commit suivant |
| `5bd0895b1` | option 2 et ses tests |

- **Garder l'option 2** : fusionner la PR.
- **Prendre l'option 3** : fermer la PR et repartir de `1148410d1` ; ses tests restent à écrire.
- **Ne rien changer (option 1)** : fermer la PR.

Refaire les mesures, depuis la racine, dépendances de `frontend/` installées :

```bash
node docs/plans/2026-12-26-bouton-rejoindre-telephone/mesure.mjs
```

Le script lit les deux options dans ces commits locaux. Tous les chiffres viennent de `mesures.json`.
