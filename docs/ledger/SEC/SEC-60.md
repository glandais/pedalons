---
id: SEC-60
title: "Passkeys : exiger la vérification de l'utilisateur"
status: open
size: "S"
group: "Authentification : défauts relevés par l'audit du 2026-12-12"
kind: code
priority: P2
verified: 2026-12-12
---

## Reste à faire

`SEC-60` **Passkeys : exiger la vérification de l'utilisateur** — une passkey ouvre la session à elle seule, et `PasskeyService` n'exige pas que l'appareil ait vérifié la personne : les options demandent `userVerification: preferred`, et `RegistrationParameters` comme `AuthenticationParameters` passent `false` pour la vérification requise. Une clé de sécurité volée suffit donc. Décision du propriétaire, le 12 décembre 2026 : l'exiger (`required` dans les deux jeux d'options, `true` aux deux vérifications). Les téléphones et les gestionnaires de mots de passe la font déjà ; une clé de sécurité sans code sera refusée, et en production 6 passkeys sur 34 avaient servi au moins une fois ce jour-là. Le message d'un refus doit dire quoi faire (se connecter autrement, recréer la passkey). À constater sur un téléphone et dans un navigateur.
