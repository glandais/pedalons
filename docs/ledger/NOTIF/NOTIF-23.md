---
id: NOTIF-23
title: "Relayer les commentaires d'une sortie ou d'un voyage vers un canal d'équipe, comme biketeam"
status: open
kind: decision
priority: P3
verified: 2026-12-16
---

## Reste à faire

`NOTIF-23` **Relayer les commentaires d'une sortie ou d'un voyage vers un canal d'équipe, comme biketeam** —
biketeam envoyait chaque message laissé sur une sortie ou un voyage vers un second canal Mattermost
(`mattermostMessageChannelID` : « Nouveau message », le texte, « Pour répondre : » et le lien —
`MattermostService.notify`). Le webhook d'équipe de Pédalons n'annonce que les publications, les
annulations et les changements de date ou de lieu ; aucune décision écrite n'a écarté les
commentaires (plan archivé `2026-09-18-notifications.md`, phase 5), et la migration ne reprend pas
les intégrations (plan de migration biketeam, §14). À décider : un second webhook facultatif pour
les commentaires, ou `status: out` avec sa raison (le canal d'annonces de N-Peloton interdit
justement les commentaires ; le texte d'un commentaire sortirait d'une équipe privée vers un
service tiers). Avant de trancher, savoir quelles équipes biketeam avaient ce second canal.
