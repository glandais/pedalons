---
id: SEC-59
title: "L'inscription envoie un e-mail à chaque appel, sans limite par adresse"
status: open
size: "S"
group: "Authentification : défauts relevés par l'audit du 2026-12-12"
kind: code
priority: P2
e2e: none
verified: 2026-12-12
---

## Reste à faire

`SEC-59` **L'inscription envoie un e-mail à chaque appel, sans limite par adresse** — `AuthService.createPendingRegistration` n'a aucun compteur : chaque `POST /api/auth/register` invalide le lien précédent et envoie un nouvel e-mail de vérification à l'adresse donnée, qui n'a rien demandé. Seule la limite de Traefik par IP (50 requêtes par seconde, `SEC-28`) borne l'envoi, alors que le code OTP, le mot de passe oublié et le changement d'adresse sont tenus à trois e-mails par cinq minutes et par adresse. Appliquer la même limite, avec la même réponse qu'une inscription acceptée. La réponse `EMAIL_ALREADY_EXISTS`, qui dit qu'une adresse a un compte, reste suivie par `SEC-12`.
