---
id: WEB-7
title: "Idées de la liste « P2 (à planifier) » qui n'ont pas été retenues"
status: done
group: "Couverture e2e — ce que l'audit du 27 septembre laisse ouvert"
e2e: web:green
recette: none
done: 2026-11-29
---

## Livré

`WEB-7` **Idées de la liste « P2 (à planifier) » qui n'ont pas été retenues** — couvertes le 29 novembre 2026 par
six specs neuves, sans changement de l'application ; chaque idée a d'abord été cherchée dans les specs existantes.

- `frontend/e2e/p2-rides.e2e.ts` (support `support/p2-rides.ts`) : la mention « Capitaine » dans la modale des
  participants (jusque-là vue sur la carte du groupe seulement), la publication programmée dans le passé refusée, le
  calendrier parcouru à neuf mois (desktop seulement : `openCalendar` ne sait pas changer d'année sur mobile), la
  recherche dans les modèles (liste d'administration et sélecteur).
- `frontend/e2e/p2-content.e2e.ts` : le commentaire d'un compte supprimé, les personnes inscrites à un voyage (une
  section de la page, pas une modale), l'étape d'une équipe dont le module voyages ou parcours est coupé (« Voyage
  introuvable » : la redirection vers l'équipe ne se déclenche pas, voir `WEB-230`).
- `frontend/e2e/p2-ads.e2e.ts` : le brouillon d'autrui introuvable par son URL, les défauts du formulaire (Vente,
  Brouillon) et Annuler, le signalement puis la redirection.
- `frontend/e2e/p2-routes.e2e.ts` : le cul-de-sac (`RouteDeadEnd`), les unités impériales des filtres d'une équipe, la
  liste des équipes proposées par « Enregistrer comme parcours » (sa visibilité restait couverte par
  `flow-gpx-tools`), les tuiles de la carte d'équipe sans les parcours TEAM, le hub GPX face à un fichier illisible.
  Le plein écran reste couvert par `routes-render` (`fullscreenMap`).
- `frontend/e2e/p2-team.e2e.ts` : la promotion en administration et le filtre par rôle, la page d'équipe publique
  supprimée puis restaurée, le plafond de trois pages. **Établi d'après le backend** : les pages supprimées ne comptent
  pas (`TeamPageRepository.countAdditionalPages`), et la restauration est refusée au plafond (`TOO_MANY_TEAM_PAGES`).
  Une page TEAM invisible de l'extérieur reste couverte par `outsider.e2e.ts`.
- `frontend/e2e/p2-navigation.e2e.ts` : le tiroir mobile, l'entrée Administration selon le rôle, le menu « Plus » du
  fil d'Ariane, la restauration du défilement au retour (l'assertion « nouvelle page en haut » dépend de
  l'application ; celle du retour pourrait passer par la restauration native du navigateur).
- Vertes le 29 novembre 2026, desktop et mobile, dans la suite e2e entière.

La liste d'origine :

`WEB-7` **Idées de la liste « P2 (à planifier) » qui n'ont pas été retenues** parmi les
    21 tests P2 écrits — quelques-unes peuvent être couvertes au passage par une autre spec, à
    vérifier avant de les écrire :
- Sorties : modale des participants avec le meneur marqué ; publication programmée dans le passé
  refusée ; calendrier au-delà de la fenêtre préchargée ; recherche dans les modèles.
- Articles et voyages : commentaire d'un compte supprimé ; modale des participants d'un voyage ;
  étape d'une équipe dont le module est coupé.
- Parcours : « cul-de-sac » (`RouteDeadEnd`) ; unités impériales dans les filtres ;
  « Enregistrer comme parcours » limité aux équipes éligibles (la visibilité du bouton est
  couverte par `flow-gpx-tools`, pas la liste des équipes) ; carte d'équipe sans fuite des
  tuiles TEAM ; hub GPX face à un fichier illisible. Le plein écran et son retour sont couverts
  par `routes-render` (`fullscreenMap`).
- Équipe : promotion en ADMIN et filtre par rôle ; page publique, suppression et restauration
  d'une page, plafond de 3 (les pages supprimées comptent-elles ?).
- Annonces : brouillon d'autrui introuvable par son URL ; défauts du formulaire (DRAFT par
  défaut, Annuler) ; signalement puis redirection.
- Transverse : navigation mobile (tiroir, entrée Admin selon le rôle, fil d'Ariane « Plus ») ;
  restauration du défilement au retour.
