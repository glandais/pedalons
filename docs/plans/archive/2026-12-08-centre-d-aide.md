# Centre d'aide pour les membres, l'organisation et l'administration d'équipe

Plan du 2026-12-08. Ledger `WEB-289`. L'administration de la plateforme est hors périmètre.

**État au 2026-12-19 : archivé le 2026-12-19, restes suivis au ledger `WEB-289` et `WEB-293`.** Les cinq lots sont
codés : trente et une pages dans les deux langues (les trente du §4, plus `external-apps`, ajoutée par `WEB-316`), toutes
leurs captures prises, aucune marque `<!-- capture: … -->` dans le texte, `node scripts/help-captures.mjs check --git`
sans page périmée. Restent la relecture des textes par une personne et deux points à voir sur un téléphone (`WEB-289`),
l'essai des captures de l'app sur émulateur et deux décisions sur l'outil de capture (`WEB-293`).

## 1. Constat

- L'aide se réduit à la FAQ de `privacy/support.{fr,en}.md`, sept questions. `/profil/aide` ne contient
  que des liens.
- Rien n'explique les tâches longues : créer une sortie à plusieurs groupes, générer un parcours,
  appairer un compteur, régler une équipe.
- La FAQ dérive sans que rien le signale : jusqu'au 2026-12-08, elle disait que rejoindre une équipe en
  offre Illimitée levait la limite des outils GPX, ce qui était faux depuis `BILL-13` (29 novembre).

## 2. Décisions du 2026-12-08

| Sujet | Décision |
|---|---|
| Support | Pages publiques du site, rendues en SSR. L'app ouvre ces pages dans le navigateur : une correction se voit sans nouvelle build |
| Publics | Sans équipe, membres, organisation, administration d'équipe |
| Langues | Français rédigé et relu d'abord, anglais ensuite, avant la publication |
| Images | Texte seul dans la première version ; captures du site et de l'app depuis le même jour, par un script (`WEB-293`) |

## 3. Forme

Décidé le 2026-12-08 :

- **Adresses** : `/aide` (`/help`) pour le sommaire, `/aide/{page}` (`/help/{page}`) pour une page, avec un
  slug par langue.
- **`/support` reste** la page de contact : l'app et les fenêtres de quota y mènent.
- **Première publication** : quinze pages (§4), les autres ensuite, par section.
- **« Créer une sortie » attend** la bascule vers la feuille de sortie (`WEB-256`).

Choisi en codant :

- Le texte vit dans `frontend/src/pages/help/content/<id>.<langue>.md`, sans titre de niveau 1, et le catalogue
  dans `helpCatalog.ts`. Pas de dossier à la racine : seul le site sert ces pages.
- Le titre et le résumé sont des clés `help.pages.<id>.*` des catalogues de traduction.
- Chaque page est une route générée depuis le catalogue : titre d'onglet et fil d'Ariane
  viennent de la configuration, et une adresse inconnue est un vrai 404.
- Les pages sont indexées, au sitemap et dans `llms.txt`.

Entrées : pied de page et `/profil/aide` du site, « Aide et à propos » dans l'app, page de contact. Pas de
recherche dans la première version (ajoutée depuis, WEB-370).

**La FAQ est dans l'aide** (décidé le 2026-12-08) : ses questions sont réparties entre les pages, sans page
« FAQ » qui les répéterait. `/support` s'intitule « Contact » et renvoie vers l'aide.

## 4. Sommaire

Une page répond à une tâche. « Rôle » est le rôle minimal dans l'équipe.

| Section | Page | Contenu | Rôle |
|---|---|---|---|
| Premiers pas | Créer un compte et se connecter | vérification, mot de passe, code par e-mail, clés d'accès | — |
| | Trouver et rejoindre une équipe | équipes ouvertes, invitation, équipe complète | — |
| | Installer l'application | iOS, Android, site installé | — |
| | Utiliser les outils GPX sans équipe | aperçu, fusion, tracé, partage, météo, limite mensuelle | — |
| Participer | **Participer à une sortie** (pilote) | rejoindre, changer, quitter un groupe | Membre |
| | Participer à un voyage | inscription, étapes | Membre |
| | Lire la météo d'une sortie | prévision, vent, heure d'arrivée estimée | Membre |
| | Suivre l'agenda et s'abonner au calendrier | portée, flux iCal | Membre |
| | Commenter, signaler, bloquer | réponses, signalement, personnes bloquées | Membre |
| | Publier une annonce ou y répondre | secteur approximatif, relais par e-mail | Membre |
| Parcours et GPS | Trouver et lire un parcours | filtres, carte, profil, revêtement, montées | — |
| | Envoyer un parcours vers un compteur | connexion d'un service, envoi manuel et automatique, fichiers | Membre |
| | Installer Pédalons sur un Karoo ou un Garmin | installation, appairage par code | Membre |
| Organiser | Créer une sortie | groupes, parcours, lieux, brouillon, publication | Organisateur |
| | Modifier ou annuler une sortie | qui est prévenu | Organisateur |
| | Utiliser les modèles de sortie | création, numérotation | Organisateur |
| | Organiser un voyage | étapes, parcours, lieux | Organisateur |
| | Écrire une publication | images, pièces jointes, visibilité | Organisateur |
| | Ajouter un parcours | import GPX, tracé sur la carte, points de parcours | Organisateur |
| | Générer un parcours | départ, direction, distance, habitudes de l'équipe | Organisateur |
| | Retoucher un parcours | nouvelle distance, autre arrivée | Organisateur |
| Administrer une équipe | Créer et régler une équipe | fonctionnalités, fuseau, lieux par défaut, visibilité | Administrateur |
| | **Inviter des membres** (pilote) | envoi, suivi, refus | Administrateur |
| | Gérer les rôles | ce que permet chaque rôle, départ du dernier administrateur | Administrateur |
| | Gérer les lieux, les tags et les pages | | Organisateur pour les lieux, Administrateur sinon |
| | Traiter un signalement | | Organisateur |
| | Annoncer dans Slack, Discord ou Mattermost | webhook, états | Administrateur |
| | Comprendre les offres | Essentielle, Illimitée, ce qui compte | Administrateur |
| Mon compte | Régler ses notifications | types, push, navigateur | — |
| | Exporter ses données ou supprimer son compte | | — |

Ajoutée depuis, hors de ce sommaire : « Autoriser une application externe » (`external-apps`, `WEB-316`).

**Première publication** (quinze pages) : créer un compte et se connecter ; trouver et rejoindre une équipe ;
utiliser les outils GPX sans équipe ; participer à une sortie ; envoyer un parcours vers un compteur ; installer
Pédalons sur un Karoo ou un Garmin ; ajouter un parcours ; générer un parcours ; créer et régler une équipe ;
inviter des membres ; gérer les rôles ; régler ses notifications ; et, pour remplacer la FAQ, signaler un contenu ou
bloquer un membre, comprendre les offres, exporter ses données ou supprimer son compte.

Les rôles du tableau viennent de la fiche produit ; chacun se vérifie dans le code à la rédaction.

## 5. Règles de rédaction

- BRANDING.md §8 : vouvoiement, lexique imposé, écriture épicène.
- Le titre est la tâche, à l'infinitif. La page commence par ce qu'il faut pour y arriver (rôle, réglage),
  puis les étapes, puis « Si… » pour les refus réels.
- Les libellés d'interface sont en gras et recopiés des catalogues. Quand le site et l'app diffèrent, on
  dit les deux.
- Chaque règle est vérifiée dans le code, pas dans une autre doc. Un nombre vient de la configuration.
- Pas de promesse : seul ce qui est en production est décrit. « Créer une sortie » attendait la bascule
  vers la feuille de sortie (`WEB-256`), faite le 2026-12-09 : la page est écrite au lot 5.

## 6. Contre la dérive

`helpPages.test.ts` échoue si :

- un libellé en gras n'est une valeur ni du catalogue du site (hors clés `help.*`, les titres de l'aide) ni de celui de l'app, dans la langue de la page
  (« Changer pour… » compare ce qui précède la variable) ;
- une page du catalogue n'a pas son texte dans les deux langues, ou un fichier n'est pas au catalogue ;
- un lien interne ne correspond à aucune route.

Le gras est donc réservé aux libellés d'interface ; les cas de « Si… » sont des titres `###`.
Le contrôle plus large (documents reliés aux fichiers de code
qu'ils décrivent) n'est pas dans ce plan.

## 7. Lots

1. **Pilotes** : deux pages en français. Fait, ton et longueur validés le 2026-12-08.
2. **Site** : routes, catalogue, sommaire, page, métadonnées, test du §6. Codé ; e2e verts le 2026-12-08.
3. **Contenu français** des quinze pages. Écrit et vérifié contre le code ; douze pages validées, les trois qui
   remplacent la FAQ à relire.
4. **Anglais et publication** : codé (indexation, sitemap, `llms.txt`, liens, page de contact). Effectif au
   déploiement ; dans l'app, à la build suivante. L'anglais reste à relire.
5. **Les autres pages** du §4, par section. Quinze pages écrites le 2026-12-12 dans les deux langues, vérifiées
   contre le code de la branche par une seconde lecture ; le français à relire, puis l'anglais. Leurs captures sont
   marquées à leur place (`<!-- capture: … -->`, retiré du rendu), puis prises le 2026-12-13 (`WEB-293`). La ligne
   « Commenter, signaler, bloquer » reste servie par « Signaler un contenu ou bloquer un membre ».
