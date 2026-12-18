---
id: BRAND-13
title: "Calendrier : une étape verte sur le site, turquoise dans l'app"
status: open
size: "XS"
kind: code
priority: P3
verified: 2026-12-18
---

## Reste à faire

`BRAND-13` **Calendrier : une étape verte sur le site, turquoise dans l'app** — 
vu à l'audit du 2026-12-18. `docs/BRANDING.md` (tableau du §3, « Événement calendrier « Étape » ») dit `green` ; le site s'y tient par un littéral (`CalendarView.tsx`, `EVENT_COLORS.TRIP_STAGE`), hors `contracts/brand-colors.yaml`. L'app donne à l'étape le turquoise du voyage (`calendarEventColor`, `agenda_card.dart`), en citant un « §3.2 » : « une seule couleur de voyage, étapes comprises », le vert restant au marqueur de départ.

Décidé le 2026-12-18 : turquoise, une seule couleur pour le voyage et ses étapes. À faire : corriger le site et le tableau de `docs/BRANDING.md`, et faire passer la couleur par `contracts/brand-colors.yaml` plutôt que par un littéral.
