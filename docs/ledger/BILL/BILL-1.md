---
id: BILL-1
title: "Décider, vérifier, puis poser le socle"
status: open
size: "M"
kind: code
priority: P2
e2e: none
recette: none
verified: 2026-12-19
---

## Reste à faire

`BILL-1` **Décider, vérifier, puis poser le socle (M)** — trancher ce qui reste du §11 du plan
(objectif, prix, date de bascule et première période, échéance commune ou non, droits avant
paiement, carte, devis, majeure ou mineure, TVA et mentions avec l'expert-comptable,
rétractation ; le seuil du gratuit et les équipes offertes sont tranchés) ; vérifier dans le
bac à sable Qonto ce que le §9 laisse ouvert (clé d'API suffisante pour les factures et les
webhooks, rapprochement automatique des virements, avoirs) ; puis le lot 1 du §10 : la
prochaine migration Flyway (`team_subscriptions`, `billing_invoices`, `billing_events`),
`TeamSubscription`, `TeamEntitlements` et son résolveur, `entitlements` dans `TeamDetailDto`
(`tier`, `memberLimit` et `plannerQuota` y sont déjà, par `BILL-10`), `AdminTeamDto` et
`PATCH /api/admin/teams/{id}/subscription`, `BILLING_ENABLED=false`, et la migration de
lancement qui pose « Club offert jusqu'au 31 mars 2027 » sur toute équipe existante —
**aucun refus actif à ce stade**. Les lots suivants (numérotés `BILL-2` à `BILL-9` au §10 du
plan, à titre indicatif : ces numéros n'ont jamais été créés, et chaque lot prendra le prochain
numéro libre) ne sont créés qu'une fois `BILL-1` tranché. Prérequis avant le premier euro encaissé :
Open-Meteo en plan payant (`OPS-29`), conditions VersaTiles relues (§8 du plan ; le géocodage
est chez Stadia Maps depuis `OPS-49`, un plan payant déjà, plus rien à relire côté
Nominatim), et aucun environnement hors prod capable d'émettre une facture.

Nommage décidé le 28 novembre 2026 (lexique de BRANDING §8.2) : les offres s'appellent **Essentielle** (aujourd'hui
`FREE`) et **Illimitée** (aujourd'hui `UNLOCKED`, demain l'offre payante, sans renommage) ; jamais « gratuit » ni
« payant ». Les noms « Peloton » et « Club » du plan de monétisation entrent en collision avec ce lexique (« club » et
« peloton » y sont proscrits pour une équipe et un groupe) : à remplacer en tranchant le §11 ; la Fédération peut
rester « Fédération » ou devenir « Sur mesure ».

**Relu contre le code le 19 décembre 2026** (contrat `21.12.0`, migration `V132`) : rien du socle n'est écrit — ni
`team_subscriptions`, ni Qonto, ni `TeamEntitlements`. Ce qui change le point de départ, et que le bandeau du plan
résume : le résolveur à étendre est `PlanLimits` (`service/limits/`), la source « offerte » est `Team.tier =
UNLOCKED` ; les drapeaux de gouvernance que le §5.4 combinait n'existent plus (`API-228`) ; la limite de membres est
déjà active sous le code `TEAM_MEMBER_LIMIT_REACHED` ; l'offre Illimitée porte deux avantages absents du §3.2 du plan,
l'altitude HD dès l'enregistrement (`API-236`) et la météo dès la publication (`API-240`) ; le push GPS et le webhook
restent gratuits « à ce stade » (Q4 ouverte). La « migration de lancement » du lot 1 est à repenser : toutes les
équipes antérieures au 11 novembre 2026 sont déjà Illimitées sans date de fin (Q7 tranchée), seules les équipes
créées depuis sont Essentielles. Le calendrier du §10 (lots 1 à 4 avant fin décembre 2026) n'a pas été tenu.
