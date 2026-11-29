---
id: MOB-15
title: "Profil (33)"
status: open
group: "Recette sur une application qui tourne"
kind: recette
priority: P2
e2e: mobile:green
recette: android:todo ios:todo
verified: 2026-11-29
---

## Reste à faire

`MOB-15` **Profil (33)** — la recette sur appareil du profil refondu (`MOB-48` : vue
d'ensemble puis sous-pages `/profil/<sujet>`), seule entrée qui la décrit ; `MOB-62` n'en
garde que les finitions. **Vue d'ensemble** : ligne Mon compte, tirer pour rafraîchir,
ouverture de chaque sous-page et retour ; la cible de 44 px de `PdlChip` vaut pour toutes les
puces de filtre de l'app. **Préférences** : les quatre réglages (unités, fuseau horaire,
thème, langue) s'appliquent **immédiatement, sans bouton**, et la ligne d'état de la vue
d'ensemble suit au retour ; un échec revient à la valeur précédente. **Confidentialité** :
« Être contacté par les membres », même règle ; Utilisateurs bloqués s'ouvre en
Profil › Confidentialité › Bloqués, y compris par lien profond, et le retour ramène à
Confidentialité. **Connexion et sécurité** : ajouter une seconde clé d'accès **n'écrase plus
les autres**, « Déconnecter tous les appareils » est câblé. **Notifications** : une ligne par
type, une puce par canal déclaré par le serveur — à recetter dans les deux états, aucun canal
configurable (le défaut en dev ; la ligne d'état dit alors que tout reste dans l'app) et push
actif (le cas en prod). La cloche reste sur l'Accueil (`MOB-50`). Les mêmes parcours sont
automatisés dans Patrol, verts depuis le 6 octobre 2026 (`MOB-49`).

**Recette Android du 29 novembre 2026** (Pixel 6a, app debug 1.3.0 build 116, pile e2e d'optiplex, `organisation@recette.test` sauf mention) — conformes : la ligne d'état de la vue d'ensemble suit (« Impérial · Africa/Juba · Clair · Français ») ; Préférences
et Confidentialité s'appliquent sans bouton ; Bloqués par `…/profil/vie-privee/bloques`, retour vers Confidentialité ;
Notifications avec le seul canal E-mail de la pile (une puce par ligne, qui bascule) ; « Déconnecter tous les
appareils » ramène à la connexion. **Défaut** : un fuseau choisi, on ne peut plus revenir à « Fuseau de l'appareil »
(absent de la liste, introuvable à la recherche) — le compte de recette est resté en Europe/Paris. Mineurs : la
description du fuseau s'écrase sur cinq lignes à côté de la valeur ; l'intro des notifications dit « touchez E-mail ou
Push » sans Push ; « Déconnecter tous … » tronqué. Pas vus : l'ajout d'une clé d'accès (pour ne pas en créer dans le
compte Google du téléphone), « tirer pour rafraîchir » (aucun indicateur visible), l'état push actif. Reste iOS.
