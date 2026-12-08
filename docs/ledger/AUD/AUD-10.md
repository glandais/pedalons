---
id: AUD-10
title: "Aucune procédure de rotation des secrets dans `OPERATIONS.md` (clés JWT, `ENCRYPTION_KEY`, mots de passe…"
status: done
e2e: none
recette: none
done: 2026-12-08
---

## Livré

`AUD-10` **Rotation des secrets : la procédure, et le rechiffrement des jetons GPS** (audit I19, 2026-12-08) —
[`OPERATIONS.md`](../../OPERATIONS.md#rotating-the-secrets), « Rotating the secrets » : un tableau de chaque secret (où il
est, ce que son changement casse, comment), et le détail d'`ENCRYPTION_KEY`, des clés JWT et du mot de passe postgres.

`ENCRYPTION_KEY` ne pouvait pas changer sans perdre toutes les connexions GPS. `TokenEncryptionService` lit maintenant
aussi avec `ENCRYPTION_KEY_PREVIOUS`, posée le temps d'une rotation, et `GpsSecretsReencryption` réécrit sous la clé
courante les jetons des connexions et les secrets client des domaines, une minute après le démarrage puis toutes les dix
minutes ; sans seconde clé, il ne fait rien. Test : `GpsSecretsReencryptionTest`.

À ne pas défaire : les **trois** déploiements de la procédure (la nouvelle clé d'abord acceptée en lecture, puis
échangée, puis l'ancienne retirée), car deux backends partagent la base pendant un déploiement ; l'écriture ne remplace
que la valeur lue, un jeton rafraîchi entre-temps étant déjà sous la bonne clé ; une colonne chiffrée de plus s'ajoute à
`GpsSecretsReencryption.SECRETS`. La procédure n'a pas encore été jouée sur un environnement : la répéter sur staging
avant la production.
