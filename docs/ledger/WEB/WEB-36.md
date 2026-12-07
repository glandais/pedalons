---
id: WEB-36
title: "Un tap juste après l'affichage d'une page, sous charge, est ignoré"
status: done
size: "M"
group: "Chargement et rendu"
e2e: web:green
recette: phone-web:done
done: 2026-12-07
---

## Livré

`WEB-36` **Un appui sur un bouton avant la fin de l'hydratation n'est plus perdu** (2026-12-07, sans changement
de contrat) — le HTML du SSR est à l'écran avant que React l'ait adopté, et un clic tombé avant le commit
d'hydratation n'atteignait aucun gestionnaire. Un script inline d'`index.html` retient désormais le dernier appui
sur un bouton ; `HydrationMarker` le rejoue une fois le commit fait.

Ce script corrige aussi un défaut plus grave, vu en écrivant l'e2e : validé avant l'hydratation, le formulaire de
connexion partait nativement en GET, adresse et mot de passe dans l'URL. Cet envoi est maintenant arrêté.

Mesuré sur le Pixel 6a (Chrome, page sortie, appui tactile dès que le bouton du menu existe, hydratation finie
vers 0,9 s, 1,5 s avec le processeur ralenti 4 fois) : sur les appuis tombés avant l'hydratation, 0 sur 36
ouvraient le menu sans le script, 35 sur 35 avec lui.

À ne pas défaire :
- l'appui retenu est arrêté (`preventDefault`, `stopImmediatePropagation`) : sans cela il pourrait agir deux
  fois, et un formulaire partirait nativement ;
- seul le **dernier** appui est rejoué : deux appuis d'impatience ouvriraient puis fermeraient le menu ;
- les liens sont laissés au navigateur, qui les suit sans JavaScript ; un appui sur un lien ou un champ oublie le
  bouton retenu ;
- le script reste un `<script>` nu du gabarit : `nonceInlineScripts` lui pose le nonce de la CSP (`SEC-31`).

Limite connue : ce qui est tapé dans un champ avant l'hydratation n'est pas repris par ce correctif.

Tests : `HydrationMarker.test.tsx` (sur le vrai script d'`index.html`), `server/csp.test.js`,
`e2e/early-click.e2e.ts` (scripts retenus : menu, double appui, formulaire, lien).
