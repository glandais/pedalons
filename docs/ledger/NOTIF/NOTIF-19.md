---
id: NOTIF-19
title: "Activation du push proposée seulement dans la boîte de notifications"
status: out
---

## Écarté

| ID | Sujet | Décision | Ce que ça implique |
|---|---|---|---|
| `NOTIF-19` | **Activation du push proposée seulement dans la boîte de notifications** (proposer le bandeau `PushActivationBanner` juste après une première participation à une sortie) | Non (décidé le 1er décembre 2026 par le propriétaire) | L'activation reste proposée dans la boîte de notifications de l'app (`notifications_page.dart`) et dans le profil du site (`WebPushSettings.tsx`), jamais au premier lancement. À rouvrir sous le même identifiant en gardant ces règles : l'invite système ne part que sur un geste dans le bandeau (iOS ne la montre qu'une fois), un bandeau fermé ne revient pas avant deux semaines, et pas de demande hors contexte (recommandation CNIL) |
