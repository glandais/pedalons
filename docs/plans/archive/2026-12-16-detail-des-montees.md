# Le détail d'une montée, et les montées sur la carte

> **Archivé le 18 décembre 2026.** Exécuté, recette faite le 16 décembre 2026 — `WEB-339`, `MOB-264` ; reste la recette de `MOB-265` (parcours à plusieurs pistes).

Plan du 2026-12-16, sur une demande du même jour arbitrée le même jour (§2). Ledger `WEB-339` (site) et
`MOB-264` (app). Ni contrat d'API ni backend : tout se lit dans `ClimbDto` tel qu'il est
servi ; seul `contracts/map-colors.yaml` gagne deux traits et deux rôles (§4.1).

**Avancement (2026-12-16)** : les lots 0, 1 et 2 sont codés, les défauts de la revue du même jour corrigés
sur les deux clients ; Vitest, typecheck, lint et i18n verts au site, `flutter test` vert à l'app. L'e2e
`frontend/e2e/route-climbs.e2e.ts` et le Patrol `mobile/patrol_test/route_climbs_test.dart` sont verts.
Reste la recette (§7). Points ouverts : à l'app, un même lien `?montee=N` rouvert sur la même
page ne rouvre pas la feuille. Le réticule et les km d'une montée sur un parcours à plusieurs pistes, défaut
antérieur, sont corrigés depuis le même jour sur les deux clients (`MOB-265`, recette à faire).

> Sur la page d'un parcours, une couche activable dans la légende affiche les montées. Un clic sur une
> montée, sur la carte ou dans la liste, ouvre le détail de la montée.

## 1. Constat

Lecture du code du 2026-12-16, sans passage à l'écran.

- **Site** (`RouteDetailView.tsx`) : « Cols et montées (N) » est une liste de lignes inertes — badge de
  catégorie, nom, « De 12,4 km à 18,1 km », dénivelé, pente moyenne, pente maximale. Rien ne montre une
  montée sur la carte ni sur le profil ; `ClimbDto.parts` n'est lu nulle part.
- **App** (`RouteClimbsSection`, `PdlClimbRow`) : toucher une ligne amène le réticule au pied de la montée
  (`cursor.moveTo(startDistance)`), rien de plus. `parts` n'est pas lu non plus.
- **Ce que le contrat sert déjà** : `ClimbDto.startDistance`, `endDistance` (mètres, dans le repère de la
  mesure `M` des points du tracé qui porte la montée), `elevationGain`, `averageGradient`, `maxGradient`,
  `category` (`HC`, `CAT1`…`CAT4`, nulle si non catégorisée), `name`, et `parts[]` : des tronçons
  `{startDistance, endDistance, elevationGain, grade}` contigus, en mètres absolus (`ClimbPartDto.from`
  remet le début de la montée), `grade` en %. `ClimbPartDto.elevationGain` est arrondi au mètre et peut être
  négatif (fin moins début) : on ne s'en sert pas pour une pente.
- **La pente lissée existe des deux côtés** (`smoothedGrades`, ±150 m : `frontend/src/lib/routeDifficulty.ts`,
  `mobile/lib/features/routes/domain/route_difficulty.dart`), comme la rampe de couleurs (`slopeColor` /
  `MapPalette.slopeColor`) et la répartition du revêtement (`RouteSurfaceSummary` /
  `RouteSurfaceSection`, sur toute la longueur seulement).
- **La légende** est unifiée depuis `WEB-282` / `MOB-223` (plan
  [`2026-12-07-legende-unifiee-des-traces.md`](2026-12-07-legende-unifiee-des-traces.md)) : panneau
  derrière « Légende » sur toutes les cartes du site, en plein écran seulement dans l'app. Elle sait déjà
  porter des cases (une par tracé, `TraceList`) ; aucune couche ne s'y active.
- **Références** (fiches de cols, Garmin ClimbPro, Hammerhead Climber, Komoot, VeloViewer) : un profil 2D de
  la montée seule, coloré par tranche, avec la pente écrite sur chaque tranche. Trop fin (100 m), le modèle
  de terrain bruité invente des pourcentages ; la couleur seule ne suffit pas à une personne daltonienne.

## 2. Décisions (arbitrées le 2026-12-16)

### Les deux clients

Site (`frontend/`) et app (`mobile/`). L'app pose sa légende dans la carte plein écran, comme toutes ses
légendes (`MOB-223`) ; la vignette de la fiche montre la couche dès qu'elle est cochée.

### La couche « Cols et montées »

- Une **case dans le panneau Légende**, sous la légende du mode : « Cols et montées (N) ». **Décochée à
  l'arrivée**, sur les deux clients ; l'état vit le temps de la page (site) ou de la fiche et de son plein
  écran (app), il ne se mémorise pas.
- Cochée : un **liseré épais sous le tracé** de chaque montée (sous le liseré blanc du tracé, qui garde sa
  pente) et une **pastille au sommet** : la catégorie (« HC », « Cat. 1 »… aux couleurs du badge,
  `CLIMB_CATEGORY_COLORS` / `ClimbCategory.tone`), ou le numéro de la montée si elle n'a pas de catégorie.
- La montée **ouverte** est toujours dessinée, case cochée ou non, avec un liseré plus large et d'une autre
  couleur (`climbSelected`).
- Un **clic sur le liseré** (n'importe où sur le tracé d'une montée affichée) **ou sur la pastille** ouvre le
  détail. Un point du parcours touché garde la priorité, comme aujourd'hui.
- Seulement sur **la page d'un parcours** : ni la carte plein écran du site (`routeMap`), ni une étape, ni un
  groupe, ni les outils GPX dans ce plan (ils pourront suivre : les composants le permettent).

### Le détail : un panneau sur la page

- **Ordinateur** (site, `min-width: 62em`) : le panneau s'ouvre **à droite de la carte**, sur la hauteur de
  la carte et de son profil, et la carte se rétrécit ; il remplace, à côté de la carte, la liste des
  montées, qui reste en place plus bas avec la ligne ouverte en évidence. Carte et profil **zooment sur la
  montée** (5 % de marge de chaque côté). Choisi plutôt que le panneau à la place de la liste, sous la
  carte : la liste est sous le pli, et le zoom de la carte n'aurait servi à rien hors de vue.
- **Téléphone** (site, sous 62em) : **feuille du bas** (`Drawer`), 85 % de la hauteur au plus ; ni la carte
  ni le profil ne zooment (la feuille les couvre).
- **App** : **feuille du bas** (`PdlSheet.show`), depuis la liste de la fiche comme depuis la carte plein
  écran ; ouverte depuis la carte, la caméra se cadre sur la montée, au-dessus de la feuille.
- **Adresse partageable** : `?montee=N`, N le numéro de la montée à partir de 1, dans l'ordre de la liste
  (`tracks.flatMap(climbs)`). Un paramètre français, comme `?vue=tous` de la page d'une sortie ; le même au
  site et dans l'app, si bien que le lien partagé ouvre le détail des deux côtés. Un numéro hors liste est
  ignoré. Au site il passe par `useUrlFilters` (écriture en `replace`, comme `?color=` sur la même page).
- **Retour** : « ← Montées » en tête du panneau ou de la feuille. Il ferme le détail, retire `?montee`, rend
  carte et profil à tout le parcours ; à l'ordinateur la liste revient à l'écran, le focus sur la ligne de la
  montée. La croix et Échap de la feuille du bas font de même.

### Le contenu du détail

1. **En-tête** : « ← Montées », badge de catégorie, nom (`name`, sinon « Montée N »), « De 12,4 km à
   18,1 km ».
2. **Profil de la montée seule** : l'altitude des points du tracé entre `startDistance` et `endDistance`,
   remplie par **tranches** (§3.1), chaque tranche de la couleur de sa pente sur la rampe existante
   (`slopeColor` au ton du **thème** — c'est un graphe, comme le profil, BRANDING §3.7), et son
   **pourcentage écrit** au-dessus (« 8 % »), quand la tranche est assez large pour l'écrire (28 px). Une
   liste invisible à l'écran lit les tranches aux lecteurs d'écran. Distance du pied et du sommet sous
   l'axe, altitude du pied et du sommet aux deux bouts.
3. **Passages raides** (§3.2) : sur le profil, un repère ▲ à l'endroit le plus raide et un trait sous l'axe
   sur leur longueur, de la couleur de leur pente ; sous le profil, une ligne par passage : « 12 % sur
   150 m, à 10,6 km ».
4. **Chiffres** : longueur, dénivelé (`elevationGain`), pente moyenne (`averageGradient`), pente maximale
   (`maxGradient`), altitude au pied, altitude au sommet (lues sur le tracé). **Le calcul de catégorie du
   backend ne change pas.**
5. **Revêtement de la seule montée** : la barre, les pourcentages et le crédit OSM de
   `RouteSurfaceSummary` / `RouteSurfaceSection`, restreints à l'intervalle de la montée (§3.3) ; rien si le
   parcours n'a pas son revêtement, « en cours de calcul » tant qu'il se calcule.

## 3. Algorithmes communs au site et à l'app

Écrits une fois ici. Les deux clients les implémentent à l'identique et les testent sur les mêmes cas (§3.4).
Toutes les distances sont des mètres dans le repère de la mesure `M` (`point[3]`) du tracé qui porte la
montée — celui de `startDistance` / `endDistance` ; les pentes sont en %.

### 3.1 Les tranches

```
Constantes : L = endDistance − startDistance
             MIN = max(200, L / 20)      — au plus une vingtaine de tranches sur une longue montée
             MAX = max(500, 2,5 × MIN)

Entrée : climb (S = startDistance, E = endDistance, averageGradient, parts[])
Sortie : sections[] = { from, to, grade }    (length = to − from)

0. parts ← parts triés par startDistance, chacun rogné à [S, E] ; ceux de longueur ≤ 0 retirés.
   Une part garde son `grade` après rognage. Sa montée vaut grade × length / 100 (jamais elevationGain).
   Aucune part : une seule tranche { S, E, averageGradient }, fin.
1. Passe d'accumulation :
     cur ← parts[0]
     pour p dans parts[1…] :
       si cur.length < MIN et cur.length + p.length ≤ MAX : cur ← fusion(cur, p)
       sinon : sortie.push(cur) ; cur ← p
     sortie.push(cur)
2. Passe des orphelines, tant que sortie a plus d'une tranche et qu'une tranche a length < MIN :
     i ← la première de ces tranches
     voisine ← celle de i−1 et i+1 qui existe ; si les deux existent, celle dont |grade − grade(i)| est
               la plus petite, i−1 à égalité
     remplacer i et sa voisine par leur fusion (à la place de la première des deux)

fusion(a, b) = { from: a.from, to: b.to,
                 grade: (a.grade × a.length + b.grade × b.length) / (a.length + b.length) }
```

- Une tranche ne se coupe jamais : une part plus longue que `MAX` reste entière (le découpage du moteur a un
  sens). Seules les parts trop courtes se regroupent.
- **Pourcentage écrit** : l'entier le plus proche, moitiés vers le haut — `Math.round` au site, `jsRound` dans
  l'app (`MOB-219` : `round()` de Dart arrondit −2,5 à −3, `Math.round` à −2) ; `-0` s'écrit `0`. Les calculs
  (fusions, comparaisons du §3.2) se font **avant** arrondi.

### 3.2 Les passages raides

Entrées : les points du tracé de la montée (`d[i]` = `point[3]`), la pente lissée existante de chaque
tronçon `[d[i], d[i+1]]` (`g[i]` = `smoothedGrades(...)[t][i] × 100`, indéfinie sans altitude), les tranches
du §3.1, `S`, `E`.

```
Constantes : EXCESS = 3 (points de %), FLOOR = 6 (%), LENGTH = 100 (m), COUNT = 3

runs ← [] ; run ← aucun
pour chaque tronçon i (0 … n−2) :
  a ← max(d[i], S) ; b ← min(d[i+1], E)
  si b ≤ a : clore run ; continuer                     — hors de la montée
  m ← (a + b) / 2
  k ← la tranche telle que from ≤ m < to (la dernière prend aussi m = to)
  raide ← g[i] définie et g[i] ≥ k.grade + EXCESS et g[i] ≥ FLOOR
  si raide :
    si run : run.end ← b ; si g[i] > run.max : run.max ← g[i], run.at ← m ;
             run.excess ← max(run.excess, g[i] − k.grade)
    sinon  : run ← { start: a, end: b, max: g[i], at: m, excess: g[i] − k.grade }
  sinon : clore run
clore run
clore run = si run : runs.push(run) ; run ← aucun

ramps ← runs dont end − start ≥ LENGTH
        gardés : les COUNT plus grands `excess` (à égalité, le premier `start`), puis triés par `start`
```

- « Nettement plus raide » = 3 points au-dessus de la tranche **et** 6 % au moins : un 5 % dans une tranche à
  1,5 % n'est pas un passage raide.
- Un passage peut chevaucher deux tranches : chaque tronçon se compare à la sienne.
- La pente lissée à ±150 m émousse un raidard de moins de 150 m : c'est la contrepartie de `WEB-281`, et
  l'arbitrage demande cette source plutôt que l'altitude brute, bruitée.
- Valeur écrite : `max` arrondi comme au §3.1 ; longueur `end − start`.

### 3.3 Le revêtement d'un intervalle

Les `SurfaceSpanDto` `{from, to, surface}` du tracé de la montée (état `READY`), chacun rogné à `[S, E]` :
`longueur = max(0, min(to, E) − max(from, S))`, sommée par classe, classes vides retirées, part = longueur /
total, ordre de la légende (`TRACK_SURFACES` / `kTrackSurfaceOrder`). Même arrondi que la répartition du
parcours (« < 1 % » sous 0,5 %).

### 3.4 Cas chiffrés (les mêmes tests des deux côtés)

**T1 — regroupement et orphelines.** S = 10 000, E = 12 000 (L = 2 000 : MIN = 200, MAX = 500). Parts :
`10000–10120 4,0` · `10120–10200 6,0` · `10200–10350 8,0` · `10350–11000 7,0` · `11000–11100 10,0` ·
`11100–11900 6,5` · `11900–12000 3,0`.

- Passe 1 : [10000–10200 **4,8**] (120 + 80 fusionnés), [10200–10350 8,0], [10350–11000 7,0],
  [11000–11100 10,0], [11100–11900 6,5], [11900–12000 3,0].
- Passe 2 : 10200–10350 (150 m) va vers 7,0 (écart 1,0 contre 3,2) → [10200–11000 7,1875] ; 11000–11100
  (100 m) va vers 7,1875 (écart 2,8125 contre 3,5) → [10200–11100 **7,5**] ; 11900–12000 n'a qu'une
  voisine → [11100–12000 **6,111…**].
- **Résultat : `10000–10200 4,8` « 5 % » · `10200–11100 7,5` « 8 % » · `11100–12000 6,1111` « 6 % ».**
  Somme des montées : 9,6 + 67,5 + 55,0 = 132,1 m.

**T2 — une orpheline au pied.** S = 0, E = 1 000. Parts `0–100 5,0` · `100–1000 7,0`. Passe 1 : [0–100]
reste seule (100 + 900 > 500). Passe 2 : une seule voisine. **Résultat : `0–1000 6,8` « 7 % ».**

**T3 — longue montée.** S = 0, E = 10 000 (MIN = 500, MAX = 1 250). 33 parts de 300 m puis une de 100 m,
toutes à 7,0. Passe 1 : 16 paires de 600 m (0–9 600), puis [9600–10000] (300 + 100 = 400). Passe 2 : 400 <
500 rejoint la précédente. **Résultat : 15 tranches de 600 m puis `9000–10000`, 16 tranches à 7,0 « 7 % ».**

**T4 — sans parts.** S = 2 000, E = 2 800, averageGradient 5,4, `parts = []`. **Résultat : `2000–2800 5,4`
« 5 % ».**

**T5 — rognage.** S = 1 000, E = 1 600. Parts `900–1100 4,0` · `1100–1600 6,0` · `1600–1700 9,0`. Après
rognage : `1000–1100 4,0` · `1100–1600 6,0` (la troisième, de longueur 0, disparaît). Passe 1 : 100 + 500 >
500 → deux tranches ; passe 2 : la première rejoint la seconde. **Résultat : `1000–1600 5,6667` « 6 % ».**

**T6 — arrondis.** 7,5 → « 8 % » ; 6,4999 → « 6 % » ; −0,4 → « 0 % » ; −2,5 → « −2 % » ; 0,5 → « 1 % ».

**R1 — passages raides**, sur les tranches de T1. Points tous les 50 m de 9 950 à 12 000 (le premier
tronçon, 9 950–10 000, est hors de la montée : `g = 15` y est ignoré). `g` par début de tronçon :

| Tronçons (début) | g | Seuil de la tranche |
|---|---|---|
| 10000 à 10150 | 5,0 | 7,8 (4,8 + 3) |
| 10200 à 10450 | 7,0 | 10,5 |
| **10500, 10550, 10600** | **11,0 ; 12,0 ; 10,6** | 10,5 |
| 10650 à 11050 | 7,0 | 10,5 |
| 11100, 11150 | 6,0 | 9,1111 |
| **11200** | **9,5** | 9,1111 |
| 11250 à 11550 | 6,0 | 9,1111 |
| **11600, 11650** | **9,2 ; 9,4** | 9,1111 |
| 11700 à 11950 | 5,0 | 9,1111 |

- Passages : 10500–10650 (150 m, max 12,0 à 10 575, excès 4,5) ; 11200–11250 (50 m, **écarté**) ;
  11600–11700 (100 m, max 9,4 à 11 675, excès 3,2889).
- **Résultat : `{10500, 10650, 12,0, at 10575}` « 12 % sur 150 m » · `{11600, 11700, 9,4, at 11675}` « 9 % sur
  100 m ».**

**R2 — plancher.** Une tranche `0–1000 1,5`, points tous les 50 m, `g = 5,5` de 200 à 400 : seuil
max(4,5 ; 6) = 6 → **aucun passage**.

**R3 — pente inconnue.** Comme R1, mais `g` indéfinie au tronçon 11650 : 11600–11650 et rien après → deux
passages de 50 m au plus → **seul 10500–10650 reste**.

**R4 — plus de trois.** Une tranche `0–2000 4,0`, points tous les 50 m, `g = 8,0` sur 100–250, `9,0` sur 500–650, `10,0` sur 900–1050,
`7,5` sur 1300–1450 (ailleurs 4,0) : quatre passages de 150 m, excès 4, 5, 6, 3,5 → on garde 100–250,
500–650, 900–1050 (triés par début), **1300–1450 est écarté**.

**S1 — revêtement d'un intervalle.** Spans `0–10100 PAVED` · `10100–10600 GRAVEL` · `10600–20000 PAVED`,
intervalle 10 000–12 000 → **PAVED 1 500 m (75 %), GRAVEL 500 m (25 %)**.

## 4. Site — `WEB-339`

### 4.1 Contrat des couleurs (`contracts/map-colors.yaml`)

Le liseré d'une montée est un trait de tracé : sa largeur et ses couleurs viennent du contrat, jamais d'un
composant. À ajouter :

```yaml
stroke:
  climb: { width: 16, casing: 1.5, opacity: 1 }         # liseré d'une montée, sous le tracé
  climbSelected: { width: 20, casing: 2, opacity: 1 }   # la montée ouverte
together:
  - name: montées
    members: [climb, climbSelected]
tones.light.roles:  climb: '#495057'   climbSelected: '#e64980'
tones.dark.roles:   climb: '#e9ecef'   climbSelected: '#ff6b6b'
```

Valeurs à confirmer par `node scripts/check-map-colors.mjs` (contraste avec le liseré, fonds mesurés) ;
le trait de 16 px dépasse de 3 px de chaque côté le liseré blanc du tracé (6 + 2 × 2). Puis
`pnpm generate-map-colors` (régénère `mapColors.generated.ts`, `map_colors.generated.dart` et la copie de
static-map ; les vignettes ne dessinent pas les montées : pas de nouvelle image static-map à publier pour ce
plan, la copie suivra la prochaine). BRANDING §3.7 (le rôle), §3.8 (ordre des couches : ombrage < **liseré de
montée** < liseré < tracé…) et `docs/design-system/project/cartographie.md`, puis republication de
l'artefact (`BRAND-11`).

### 4.2 Fichiers

| Fichier | Quoi |
|---|---|
| `src/lib/climbSections.ts` (nouveau) | Le §3 : `CLIMB_SECTION_MIN`, `CLIMB_SECTION_MAX_FACTOR`… (constantes nommées), `climbSections(climb)`, `steepRamps(distances, grades, sections, S, E)`, `roundGrade(g)`, `climbRefs(tracks)`, `climbPoints(track, S, E)`, `elevationAt(points, m)`, `pointAt(points, m)` |
| `src/lib/trackSurface.ts` | `surfaceShares(tracks, range?)` : `range = { trackIndex, from, to }` rogne les spans (§3.3) |
| `src/hooks/filters/climbFilters.ts` (nouveau) | `climbFiltersSchema = z.object({ climb: z.coerce.number().int().min(1).optional().catch(undefined) })`, `climbFiltersAlias = { climb: 'montee' }` |
| `src/hooks/useClimbSelection.ts` (nouveau) | `useClimbSelection(count)` → `{ open: number \| null, openClimb(n, from), close() }` sur `useUrlFilters` ; `open` vaut `null` si le numéro dépasse `count` |
| `src/hooks/useMapChartZoomSync.ts` | `focusRange(min, max)` : `chart.setXRange` puis le cadrage induit de `onChartMoveComplete` (même garde `chartSync`) ; `resetRange()` : `chart.resetXRange()` et cadrage sur tout le tracé |
| `src/components/map/TraceLayers.tsx` | prop `beforeId` transmise aux trois `<Layer>` (le liseré de montée se pose sous `route-line-casing`) |
| `src/components/map/TraceLegend.tsx` | `MapLayerOption { id, label, checked, onChange }` ; `TraceLegendControl` prop `layers?` : séparateur puis un groupe de `Checkbox` (`role="group"`, `aria-label` « Couches », `data-testid="trace-layers"`) sous la légende ; le contrôle s'affiche si `layers` seul est donné |
| `src/components/route/climbs/ClimbLayer.tsx` (nouveau) | Dans la carte : une `Source` `route-climbs` (une `LineString` par montée affichée, `properties: { number, selected }`), deux `TraceLayers` filtrés (`climb` non ouverte, `climbSelected` ouverte), `beforeId="route-line-casing"`, `color` = `palette.roles.climb` / `climbSelected` ; une `Marker` au sommet de chacune (`anchor="bottom"`), un `UnstyledButton` qui porte un `Badge` plein (`CLIMB_CATEGORY_COLORS`, `BADGE_VARIANTS.ClimbCategory` ; gris et le numéro sans catégorie) |
| `src/components/route/climbs/ClimbList.tsx` (nouveau) | La liste actuelle sortie de `RouteDetailView`, chaque ligne un `UnstyledButton` (`data-testid="route-climb-row"`, `aria-current` sur la montée ouverte, chevron à droite), `onOpen(number)` |
| `src/components/route/climbs/ClimbProfile.tsx` (nouveau) | Le profil SVG du §2 (largeur par `useElementSize`, hauteur 180) : une aire par tranche, `slopeColor(useThemePalette(), grade)`, séparateur de 1 px à la couleur du fond, pourcentage au-dessus de la courbe au milieu de la tranche (texte 11 px gras, contour du fond) si la tranche fait 28 px ou plus ; `<title>` par tranche ; repères ▲ et traits des passages raides ; liste `VisuallyHidden` des tranches |
| `src/components/route/climbs/ClimbDetail.tsx` (nouveau) | En-tête, profil, passages raides, chiffres (`SimpleGrid` 2 × 3), `RouteSurfaceSummary` restreint |
| `src/components/route/climbs/ClimbPanel.tsx` (nouveau) | La colonne à droite de la carte (`useMediaMatch('(min-width: 62em)')`) ou le `Drawer` du bas (`size="auto"`, `maxHeight: 85dvh`, `withCloseButton={false}` : l'en-tête du détail porte « ← Montées ») |
| `src/components/route/RouteSurfaceSummary.tsx` | prop `range?` passée à `surfaceShares` ; sans `range`, rien ne change |
| `src/components/route/RouteMapView.tsx` | props `climbLayer?: ClimbLayerProps` (`{ refs, visible, open, onOpen, onToggle }`, transmise à `RouteTrackMap` et à la case de `TraceLegendControl`) et `focus?: { min, max } \| null` (effet : `mapRef.current?.resize()` puis, à l'image suivante, `focusRange` ou `resetRange`) |
| `src/components/route/RouteTrackMap.tsx` | prop `climbLayer` : monte `ClimbLayer` ; `interactiveLayerIds` ajoute `route-climbs` et `route-climbs-selected` ; clic : un point du parcours d'abord, sinon une montée → `onOpen(number)` ; curseur main au survol d'une montée |
| `src/components/route/RouteDetailView.tsx` | État de la couche (`useState(false)`), `useClimbSelection`, la rangée carte + colonne à l'ordinateur, `ClimbList` à la place de la liste en ligne, `ClimbPanel` |
| `src/locales/{fr,en}/common.json` | Les libellés du §4.4 |
| `src/pages/help/content/find-route.{fr,en}.md` | La couche et le détail, une marque `<!-- capture: … -->` pour la capture à prendre |

`RouteDetailView` reste la seule page servie : `RouteDetailPage` ne change pas.

### 4.3 Interactions

- **Ligne de la liste** : `openClimb(n, 'list')` → `?montee=n`. Ordinateur : la colonne s'ouvre, la carte
  remonte à l'écran (`mapBoxRef.scrollIntoView({ block: 'nearest' })`, sans animation en mouvement réduit,
  comme `useWaypointSelection`), puis `focus = { min: S − 0,05 L, max: E + 0,05 L }` borné à
  `[0, route.distance]`. Téléphone : la feuille s'ouvre, pas de zoom.
- **Liseré ou pastille** : `openClimb(n, 'map')`, même suite sans défilement.
- **Arrivée avec `?montee=n`** : ouvert d'emblée, zoom fait après le premier rendu de la carte.
- **« ← Montées »**, Échap, croix de la feuille : `close()` → `?montee` retiré, `focus = null` (carte et
  profil rendus à tout le parcours) ; à l'ordinateur la section « Cols et montées » défile à l'écran
  (`block: 'start'`) et le focus va sur la ligne de la montée.
- **Case de la légende** : `onToggle` → toutes les montées dessinées ou seulement l'ouverte. Le panneau
  Légende reste fermé à l'arrivée (un seul tracé).
- **Changer de mode** (Pente, Revêtement, Météo) ne ferme pas le détail : le profil de la montée reste coloré
  par la pente.

### 4.4 Libellés

| Clé | fr | en |
|---|---|---|
| `routes.climbLayer.label` | Cols et montées ({{count}}) | Climbs ({{count}}) |
| `map.layers.title` | Couches | Layers |
| `routes.climbCategoryShort.HC` … `CAT4` | HC · Cat. 1 · Cat. 2 · Cat. 3 · Cat. 4 | HC · Cat. 1 · Cat. 2 · Cat. 3 · Cat. 4 |
| `routes.climbDetail.open` | Voir le détail : {{name}} | Show details: {{name}} |
| `routes.climbDetail.back` | Montées | Climbs |
| `routes.climbDetail.backLabel` | Revenir à la liste des montées | Back to the list of climbs |
| `routes.climbDetail.profile` | Profil de la montée | Climb profile |
| `routes.climbDetail.profileHint` | Pente moyenne de chaque tranche. ▲ : passage nettement plus raide. | Average gradient of each section. ▲: a markedly steeper stretch. |
| `routes.climbDetail.sectionGrade` | {{grade}} % | {{grade}}% |
| `routes.climbDetail.section` | De {{from}} à {{to}} : {{grade}} | From {{from}} to {{to}}: {{grade}} |
| `routes.climbDetail.ramps` | Passages raides | Steep stretches |
| `routes.climbDetail.ramp` | {{grade}} sur {{length}}, à {{at}} | {{grade}} over {{length}}, at {{at}} |
| `routes.climbDetail.length` | Longueur | Length |
| `routes.climbDetail.foot` | Altitude au pied | Altitude at the foot |
| `routes.climbDetail.top` | Altitude au sommet | Altitude at the top |
| `routes.climbDetail.surface` | Revêtement de la montée | Surface of the climb |

Réutilisés : `routes.detail.climbs.title`, `.unnamed`, `.distance`, `.gain`, `.avgGradient`, `.maxGradient`,
`routes.climbCategory.*` (badge de l'en-tête). `{{from}}`, `{{to}}`, `{{length}}`, `{{at}}` passent par
`useUnits` (distance, unité comprise) ; `{{grade}}` de `routes.climbDetail.ramp` est déjà
`sectionGrade`.

### 4.5 Tests

- `src/lib/climbSections.test.ts` : T1 à T6, R1 à R4, `climbPoints` / `elevationAt` (interpolation aux
  bornes), `climbRefs` (numérotation sur plusieurs tracés).
- `src/lib/trackSurface.test.ts` : S1 ; sans `range`, inchangé.
- `ClimbProfile.test.tsx` : trois aires et « 5 % », « 8 % », « 6 % » pour T1 ; tranche de moins de 28 px sans
  texte mais avec son `<title>` ; les ▲ de R1.
- `ClimbDetail.test.tsx` : chiffres, passages raides écrits, revêtement absent sans surface, « en cours » en
  `PENDING`.
- `RouteDetailView.test.tsx` : clic sur une ligne → `?montee=1`, colonne ouverte (ordinateur) ou feuille
  (téléphone) ; « ← Montées » → paramètre retiré ; arrivée avec `?montee=2` ; `?montee=9` ignoré.
- `TraceLegend.test.tsx` : la case, son libellé, `onChange`. `TraceLayers.test.tsx` : `beforeId`.
  `RouteTrackMap.test.tsx` : la source des montées selon la case et la montée ouverte.
- e2e `route-climbs.e2e.ts` (nouveau, sur la pile e2e) : un parcours de la fixture qui a une montée ; clic sur
  la ligne → adresse et pourcentages ; « ← Montées » ; Légende → case → pastille → détail ; même chose en
  viewport téléphone (feuille).

## 5. App — `MOB-264`

### 5.1 Fichiers

| Fichier | Quoi |
|---|---|
| `lib/features/routes/domain/climb_sections.dart` (nouveau) | Le §3, mêmes noms : `climbSections`, `steepRamps`, `roundGrade` (sur `jsRound`), `ClimbSection`, `SteepRamp`, `climbPoints`, `elevationAtMeasure` |
| `lib/features/routes/domain/route_climbs.dart` (nouveau) | `RouteClimbRef { number, trackIndex, climb }`, `routeClimbRefs(List<TrackDto>)` (même ordre que `allClimbs`) |
| `lib/features/routes/domain/track_surfaces.dart` | `surfaceSharesInRange(TrackDto track, double from, double to)` (§3.3) |
| `lib/features/routes/providers/route_climb_layer_provider.dart` (nouveau) | `routeClimbLayerProvider` : `StateProvider.family<bool, TrackKey>`, faux à l'arrivée (comme `routeColorModeProvider`) |
| `lib/core/pdl/map/pdl_map_controller.dart` | `PdlTrackStroke.climb` et `.climbSelected` (`MapStroke.climb`, `.climbSelected`), rang de dessin 0 (sous `muted`, qui passe à 1, etc.) ; `trackIdsAt(screenPoint)` : tous les tracés sous le doigt |
| `lib/core/pdl/map/pdl_map.dart` | `onHighlightTapped: ValueChanged<String>?` : après les points du parcours, le premier tracé `climb`/`climbSelected` sous le doigt l'emporte et le toucher s'arrête là |
| `lib/features/routes/presentation/widgets/route_map.dart` | `RouteMap.climbs` (bool, transmis au plein écran) : avec la couche ou une montée ouverte, des `PdlMapTrack` `climb-<n>` (sous-lignes de `climbPoints`, `palette.climb` / `climbSelected`) **avant** le tracé ; des `PdlMapMarker` `climb:<n>` au sommet ; `onHighlightTapped` et `onMarkerTapped` (préfixe `climb:`, les marqueurs de la couche de l'écran gardent les leurs) ouvrent `showClimbDetail` ; en plein écran, la caméra se cadre sur la montée (`PdlMapController.fitBox`, la moitié basse réservée à la feuille) ; la montée ouverte est tenue dans l'état le temps de la feuille |
| `lib/features/routes/presentation/widgets/trace_profile.dart` | `traceMapLegend(…, layers: List<TraceLayerOption>)` |
| `lib/features/routes/presentation/widgets/trace_legend.dart` | `TraceLayerOption { id, label, value, onChanged }`, `TraceLayerList` (une case par couche, cible de 44 dp) |
| `lib/features/routes/presentation/widgets/climb_detail_sheet.dart` (nouveau) | `Future<void> showClimbDetail(BuildContext, {required ShownRoute route, required int number})` sur `PdlSheet.show`, `ClimbDetail` : en-tête « ← Montées » (ferme la feuille), badge, nom, plage ; profil ; passages raides ; chiffres (`PdlClimbFigure` en `Wrap`) ; `RouteSurfaceSection(range:)` |
| `lib/features/routes/presentation/widgets/climb_profile.dart` (nouveau) | `ClimbProfile` + `ClimbProfilePainter` : la même figure que le site, `MapPalette.of(toneOfBrightness(theme))`, `TextPainter` pour les pourcentages (28 dp de large au moins), `Semantics` qui lit les tranches |
| `lib/features/routes/presentation/widgets/route_surface_section.dart` | paramètre `range` (`trackIndex`, `from`, `to`) |
| `lib/features/routes/presentation/widgets/route_climbs_section.dart` | `onTapClimb(ClimbDto)` → `onOpenClimb(int number)` ; la page ouvre la feuille (et amène le réticule au pied, comme aujourd'hui) |
| `lib/features/routes/presentation/widgets/route_section.dart` | `climbs: bool` transmis à `RouteMap` |
| `lib/features/routes/presentation/pages/route_detail_page.dart` | `initialClimb` (int ?) : ouvre la feuille une fois, après le premier rendu des données ; `RouteSection(climbs: true)` |
| `lib/config/router.dart` | `initialClimb: int.tryParse(state.uri.queryParameters['montee'] ?? '')` sur la route `route` |
| `lib/features/routes/keys.dart` | `climbLayerToggle`, `climbDetailSheet`, `climbDetailBack`, `climbProfile`, `climbRow(n)` |
| `assets/l10n/{fr,en}.json` | Les libellés du §5.3 |

Le contrat des couleurs est celui du §4.1 (un seul `pnpm generate-map-colors` pour les deux clients).

### 5.2 Interactions

- **Ligne de la liste** : réticule au pied (comme aujourd'hui), puis la feuille.
- **Vignette** : la couche s'y dessine si elle est cochée ; un toucher ouvre le plein écran (`MOB-227`), pas
  le détail.
- **Plein écran** : « Légende » → « Cols et montées (N) » ; toucher un liseré ou une pastille → cadrage
  sur la montée, puis la feuille ; la fermer laisse la caméra où elle est.
- **Lien `?montee=n`** : la fiche s'ouvre puis la feuille ; numéro hors liste ignoré.

### 5.3 Libellés (`routes.climbDetail.*`, `routes.climbLayer`)

Les textes du §4.4, en clés imbriquées : `routes.climbLayer` « Cols et montées ({}) » / « Climbs ({}) »,
`routes.climbDetail.back` « Montées » / « Climbs », `.backLabel`, `.profile`, `.profileHint`,
`.sectionGrade` « {grade} % » / « {grade}% », `.section`, `.ramps`, `.ramp`, `.length`, `.foot`, `.top`,
`.surface`, `.mapMarker` « {name}, voir le détail » / « {name}, show details » (étiquette du marqueur).
Réutilisés : `routes.climbsTitle`, `routes.climbNumber`, `routes.climbRange`, `routes.climbCategory.*`,
`units.elevationGain`, `routes.gradeAverage`, `routes.gradeMax`.

### 5.4 Tests

- `test/features/routes/domain/climb_sections_test.dart` : T1 à T6, R1 à R4 (mêmes valeurs qu'au site).
- `test/features/routes/domain/track_surfaces_test.dart` : S1.
- `climb_profile_test.dart` (widget) : pourcentages de T1, tranche étroite sans texte, `Semantics`.
- `climb_detail_sheet_test.dart` : contenu, « ← Montées » ferme, revêtement absent sans surface.
- `route_map_test.dart` (avec `RouteMap.debugSkipNativeMap`) : couche décochée → aucun `climb-*` ; cochée →
  un `PdlMapTrack` `climb` par montée avant le tracé et un marqueur `climb:n` ; montée ouverte →
  `climbSelected`.
- `pdl_map_controller_test.dart` : rang de dessin des nouveaux traits.
- Patrol `patrol_test/route_climbs_test.dart` : toucher une montée de la fiche → feuille et pourcentages ;
  plein écran → Légende → case → pastille → feuille.

## 6. Lots

| Lot | Ledger | Contenu |
|---|---|---|
| 0 | `WEB-339` | Le contrat des couleurs (§4.1), régénéré pour les deux clients, et la doc de marque |
| 1 | `WEB-339` | Le site (§4) |
| 2 | `MOB-264` | L'app (§5), sur les mêmes cas chiffrés |

Les lots 1 et 2 avancent en parallèle une fois le lot 0 fait. Aucun backend, aucun test backend.

## 7. Recette

- Site, ordinateur : satellite en thème clair (liseré de montée sur fond sombre, profil au ton du thème),
  une longue montée (T3 : pourcentages qui tiennent), un parcours sans revêtement, la colonne qui rétrécit la
  carte puis la rend.
- Site, Chrome sur téléphone : la feuille, le lien `?montee=` partagé.
- App, Android et iPhone : la case dans la légende du plein écran, toucher le liseré à côté du tracé, la
  feuille à 130 % de texte, le lien `?montee=` ouvert depuis un message.
