---
id: WEB-56
title: "Profil refondu (`WEB-55`, `WEB-57`) : recette navigateur"
status: done
size: "S"
group: "Refontes d'interface : ce que la recette du 16 novembre 2026 n'a pas vu"
e2e: web:green
recette: browser:done phone-web:done
done: 2026-12-09
---

## Livré

Recette finie le 9 décembre 2026 (pile e2e `d7ad50f`) : un compte neuf, sans fuseau enregistré, voit dans Préférences celui du navigateur
(Tokyo, puis Paris). Le reste avait été vu les 16 et 29 novembre (dix écrans, mode sombre, cibles de 44 px de la matrice des
notifications).

### `WEB-56` Profil refondu : les e2e passés (constaté le 16 octobre 2026, contrat inchangé)

`WEB-56` **Les e2e du profil refondu (`WEB-55`) et du lexique commun (`WEB-57`), écrits le
4 octobre 2026 sans être lancés, sont passés** — constaté à la relecture du ledger du 16 octobre
2026 : toute la suite Playwright est verte, sur les deux projets, et la prod tourne sur
`ac130fc5`. Specs concernées : `profile-navigation` (bascule bureau / téléphone en CSS,
`aria-current`, fil d'Ariane masqué sous `sm`, nouvelle URL des bloqués
`/profil/vie-privee/bloques`), `flow-account` (libellés « Adresse e-mail », « Nom affiché »,
« Clé d'accès »), `routes-render` (les dix routes du profil et l'audit de préchargement),
`ssr-session`, `auth`, `flow-moderation`, `flow-device`, `flow-notifications`, `pwa`,
`invitations`, `flow-platform-admin`, `ad-contact`. **À ne pas défaire** : « Adresse e-mail »
reste unique sur la connexion, l'inscription et l'inscription bêta (Playwright compare `name` en
sous-chaîne insensible à la casse) ; les états d'un compte neuf que suppose `profile-navigation`
(« Métrique », « Aucun service ni appareil », « Aucune clé d'accès ») sont à ajuster avec la spec
si le backend change ses défauts. La recette à l'œil (mise en page, `md`, mode sombre, cible des
cases sur téléphone, fuseau non enregistré) reste ouverte sous le même identifiant.
