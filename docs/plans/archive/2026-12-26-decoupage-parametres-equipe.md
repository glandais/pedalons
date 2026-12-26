# Découper la page Paramètres d'une équipe

Proposition du 26 décembre 2026. Ledger `WEB-414`.

**Décidé le 26 décembre 2026 : A**, codée le même jour.

**Choix revu le même jour** : un sommaire et une page par sujet, une piste absente de ce plan (ledger `WEB-414`, qui fait foi).

## La page aujourd'hui

Elle réunit identité, lieux, visibilité, fonctions, offre, deux webhooks et suppression, avec trois boutons
« Enregistrer ». Hauteur totale, pied de page compris, avec une équipe fictive et l'API simulée :

| | 1280 px de large | 390 px de large |
|---|---|---|
| Avant les trois corrections | 3 892 px | 4 975 px |
| Après, lieu sans nom (avec la carte) | 4 059 px | 5 147 px |
| Après, lieu nommé (sans carte) | 3 887 px | non mesuré |
| Option A | 3 028 px | 3 788 px |
| Option B, page Paramètres | 2 820 px | 3 515 px |
| Option B, page Avancé | 1 989 px | non mesuré |
| Option C, onglet Identité | 1 921 px | 2 362 px |

Les options sont mesurées avec la carte. Les trois corrections livrées ne raccourcissent donc pas la page.

## Les trois options

Les images viennent de la vraie page, modifiée dans le navigateur.

| | Principe | Pour | Contre |
|---|---|---|---|
| **A** (recommandée) | Une seule page ; webhooks et zone de danger repliés | aucune nouvelle adresse, petit changement, facile à défaire | le formulaire lui-même reste long |
| **B** | Webhooks et suppression sur une page « Avancé » | Paramètres n'a plus qu'un « Enregistrer » | nouvelle route dans `routes.yaml`, un neuvième bouton dans la gestion, aide et liens à revoir |
| **C** | Quatre onglets dans Paramètres | l'écran le plus court | deuxième rangée d'onglets sous celle de la gestion ; au téléphone, le quatrième onglet sort de l'écran ; une saisie non enregistrée peut se cacher dans un autre onglet |

### A. Sections repliées

Chaque ligne repliée dit son état. Un webhook dont le dernier envoi a échoué s'ouvrirait tout seul.

![Option A, au bureau et au téléphone](2026-12-26-decoupage-parametres-equipe/option-a.webp)

### B. Pages séparées

![Option B, les pages Paramètres et Avancé](2026-12-26-decoupage-parametres-equipe/option-b.webp)

### C. Onglets

![Option C, onglet Identité, au bureau et au téléphone](2026-12-26-decoupage-parametres-equipe/option-c.webp)

Dans les trois cas, le bouton des webhooks deviendrait « Enregistrer le webhook ». On ne fusionne pas les
« Enregistrer » : chaque webhook a son propre appel, et son URL est secrète.

## Les trois corrections déjà livrées

| Sujet | Choix | Raison |
|---|---|---|
| Logo | sous le nom de l'équipe, avant son adresse | nom, logo et adresse forment l'identité ; les autres formulaires ne changent pas |
| Lieu | nom de l'adresse choisie, sinon du lieu de départ par défaut au même point, sinon « Position enregistrée » et une petite carte | l'API n'enregistre pas de nom et ne sait pas en chercher un depuis un point |
| Offre | une ligne à lire, l'explication et le lien vers le support | seule l'administration de la plateforme change l'offre ; elle garde son sélecteur |

Avant à gauche, après à droite. Le fond de carte est simulé.

![La page avant et après, au bureau](2026-12-26-decoupage-parametres-equipe/avant-apres-1280.webp)

![La page avant et après, au téléphone](2026-12-26-decoupage-parametres-equipe/avant-apres-390.webp)

L'offre avec des places libres, complète, puis illimitée :

![Les trois cas de l'offre](2026-12-26-decoupage-parametres-equipe/offre-trois-cas.webp)

## Non vérifié

- La carte et le thème sombre, à l'œil, sur un vrai fond de carte.
- Les captures du centre d'aide : `help-captures.mjs check` demande la pile e2e. À la lecture, le cadrage de
  `create-team-settings` (visibilité et fonctions) ne contient aucune des parties modifiées.
