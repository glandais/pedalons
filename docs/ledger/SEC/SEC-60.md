---
id: SEC-60
title: "Passkeys : exiger la vérification de l'utilisateur"
status: open
size: "S"
group: "Authentification : défauts relevés par l'audit du 2026-12-12"
kind: recette
priority: P2
e2e: web:green
recette: browser:todo android:todo ios:done
verified: 2026-12-23
---

## Reste à faire

`SEC-60` **Passkeys : exiger la vérification de l'utilisateur** — les e2e de passkey existants (`flow-account`, authentificateur virtuel déjà créé avec la vérification) sont verts (2026-12-12). Reste à constater : une passkey créée et utilisée dans un navigateur et sur un téléphone Android, avec une vraie empreinte.

Vu le 2026-12-19 dans Chromium, avec une clé de sécurité virtuelle sans code : le navigateur refuse lui-même l'enregistrement
(`required`), et la fenêtre dit « L'enregistrement a été annulé » ; le message `PASSKEY_USER_VERIFICATION_REQUIRED` du serveur n'est donc
atteint que par un client qui ne respecte pas la demande. 
**iPhone vu par Gabriel le 2026-12-23** sur un iPhone 13 Pro Max (build release 1.4.1, production) : la clé d'accès se crée et sert à se connecter, Face ID ou le code étant
demandé.

## Livré

`SEC-60` **Passkeys : exiger la vérification de l'utilisateur** (12 décembre 2026) — **contrat `19.1.0`**, mineure (`ErrorCode.PASSKEY_USER_VERIFICATION_REQUIRED`). `PasskeyService` demande `userVerification: required` à l'enregistrement et à la connexion, et l'exige aux deux vérifications (`RegistrationParameters` et `AuthenticationParameters`, avant-dernier booléen, signatures de webauthn4j 0.32.1 relues). Un appareil qui n'a pas vérifié la personne reçoit le nouveau code, en 400 à l'enregistrement et en 403 à la connexion. Messages dans les deux langues : sur le site, un texte pour la connexion (`LoginForm`) et un autre pour l'enregistrement (`PasskeyManager`, sans le toast en double) ; dans l'app, un seul texte, sans le code par e-mail qu'elle ne propose pas. Une phrase dans l'aide (`sign-in`), `backend/SECURITY.md` complété. Tests : quatre cas de plus dans `PasskeyServiceTest`, avec un authentificateur logiciel (avec et sans vérification, aux deux étapes). **À ne pas défaire** : le code d'erreur a pu s'ajouter parce que l'app lit `code` comme une chaîne et retombe sur son message générique pour un code inconnu — ce n'est pas le cas de toute enum du contrat (`PairedDeviceType`, `API-199`) ; les apps déjà installées affichent donc le message générique. Suite backend verte le 12 décembre 2026 (`./check.sh --backend-tests`).
