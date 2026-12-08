---
id: NOTIF-3
title: "Webhook d'équipe : le *DNS rebinding* n'est pas couvert"
status: done
e2e: none
recette: none
done: 2026-12-08
---

## Livré

`NOTIF-3` **Webhook d'équipe : l'adresse vérifiée est l'adresse appelée** (2026-12-08) — `WebhookHttpClient` résolvait le
nom, vérifiait ses adresses, puis laissait `java.net.http.HttpClient` le résoudre à nouveau : un nom qui change de
réponse entre les deux (*DNS rebinding*) passait. Le client est maintenant celui de Vert.x, dont
`RequestOptions.setServer` reçoit l'adresse vérifiée, tandis que l'hôte de l'URL reste celui du SNI, du certificat et
de l'en-tête `Host`. Tests : `WebhookHttpClientTest` (une seule résolution, une adresse interne parmi plusieurs, corps et
`Host` envoyés, redirection non suivie). Vérifié à la main contre des sites publics : un certificat expiré ou au mauvais
nom est refusé.

À ne pas défaire : pas de connexion gardée ouverte (`setKeepAlive(false)`), chaque envoi résout et vérifie ; pas de
redirection suivie ; `setVerifyHost(true)`.
