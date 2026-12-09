---
id: API-18
title: "Voyage comme événement multi-jour au calendrier (`CalendarEventType.TRIP`)"
status: open
group: "Petites évolutions d'API qui suppriment chacune une dégradation nommée"
kind: recette
priority: P2
e2e: web:green mobile:green
recette: browser:done phone-web:done android:done ios:done prod:todo
verified: 2026-12-09
---

## Reste à faire

- Recette : le flux iCal d'un voyage en production.

Vu le 9 décembre 2026 dans Google Agenda et dans Apple Calendar (Mac), abonnés au flux global de staging (`18.8.0`) : le voyage
« Recette 7 étapes » est une barre « journée entière » du 10 au 16 décembre, sur deux semaines, avec
le nom de l'équipe en description, et ses sept étapes restent chacune sur leur jour, comme au calendrier du site.

Vu le 8 décembre 2026 : un voyage du 28 décembre au 5 janvier, à cheval sur deux semaines et deux mois, au calendrier du site (bureau)
et de l'app (Pixel 6a, simulateur iPhone 17 Pro Max), et ses jours de décembre au téléphone. Corrigé au passage : l'agenda du
site au téléphone titrait « Mardi, Décembre 8 », à l'anglaise.

## Livré

`API-18` **Le voyage est un événement du calendrier** (2026-12-08, contrat `18.3.0`) — un voyage sans
étape était absent du calendrier, et un voyage avec étapes n'y figurait que par elles.
`CalendarEventType` gagne `TRIP` : `CalendarService` rend un événement « journée entière » par voyage,
de `TripDto.dateTime` à `endDateTime`, **en plus** d'un `TRIP_STAGE` par étape, avec la distance et le
D+ cumulés de ses étapes. Les deux flux iCal le portent aussi, comme l'export `.ics` d'un voyage, vide
jusque-là pour un voyage sans étape.

- **Site** : une barre sur tous les jours du voyage, en tête de la case (`tripsFirst`, `tripDays`) ; trois
  lignes par jour au lieu de deux dans la vue mois, pour que la barre ne repousse pas l'étape et la
  sortie du jour sous « +1 autre ». La vue jour le montre chaque jour.
- **App** : la grille marque chaque jour du voyage (`CalendarMonth.eventsOn`), l'agenda ne le liste
  qu'une fois, à son premier jour du mois affiché, avec ses dates. La légende dit « Voyage ».
- **« Les 7 prochains jours »** (site et app) : un voyage dont une étape est déjà dans la liste n'a pas
  sa ligne en plus.

**À ne pas défaire** : le voyage et ses étapes sont tous deux au calendrier, le voyage ne remplace pas
les étapes ; le filtre « Voyages » garde les deux types. Une app d'avant `18.3.0` montre l'événement en
gris, sans lien. Couvert par `CalendarEventFieldsTest`
(`getEvents_forATrip_spansItsDays_withTheTotalsOfItsStages`, `getEvents_forATripWithoutStages_shouldReturnTheTrip`),
`CalendarServiceTest#generateIcs_writesATripWithoutStages`, `calendarMonth.test.ts`,
`WeekAgenda.test.tsx`, `calendar_month_test.dart`, `home_member_sections_test.dart` et
`flow-trips.e2e.ts` (vert le 2026-12-08, ordinateur et téléphone) ; tests backend
du calendrier, de l'iCal et des voyages verts le même jour.
