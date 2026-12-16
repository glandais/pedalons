---
id: NOTIF-23
title: "Relayer les commentaires d'une sortie ou d'un voyage vers un canal d'équipe, comme biketeam"
status: open
size: "M"
kind: code
priority: P3
verified: 2026-12-16
---

## Reste à faire

`NOTIF-23` **Relayer les commentaires d'une sortie ou d'un voyage vers un canal d'équipe, comme biketeam** —
biketeam envoyait chaque message laissé sur une sortie ou un voyage vers un second canal Mattermost
(`mattermostMessageChannelID` : « Nouveau message », le texte, « Pour répondre : » et le lien —
`MattermostService.notify`). Le webhook d'équipe de Pédalons n'annonce que les publications, les
annulations et les changements de date ou de lieu (`TeamWebhookMessages`), et la migration ne
reprend pas les intégrations (plan de migration biketeam, §14).

Décidé le 16 décembre 2026 :

- **Un second webhook, facultatif**, propre aux commentaires, à côté de celui des annonces : une
  équipe peut garder son canal d'annonces sans commentaires (celui de N-Peloton les interdit) et
  envoyer la discussion ailleurs. Même règles que le premier (https public, adresse masquée sauf le
  service et les quatre derniers caractères, format déduit de l'adresse, langue, bouton de test,
  dernier envoi, nouvelles tentatives).
- **L'auteur n'est jamais nommé** : le canal est hors de Pédalons et peut être lu par des personnes
  qui ne sont pas membres de l'équipe — même règle que `MemberNamesVisibility` (`API-144`). Le
  message porte le sujet (sortie ou voyage), le texte du commentaire et le lien pour répondre.

À faire : le réglage (contrat, site, application), le relais des types de commentaire depuis la
répartition existante, les textes fr/en épicènes, la page d'aide `webhook`, les tests.
