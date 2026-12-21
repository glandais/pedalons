---
id: LEGAL-33
title: "Politique de confidentialité : une application externe peut se présenter sans être déclarée"
status: open
size: "XS"
kind: code
priority: P2
verified: 2026-12-21
---

## Reste à faire

`LEGAL-33` **Politique de confidentialité : une application externe peut se présenter sans être déclarée** — la section 4 de `privacy/privacy-policy.fr.md` (l. 244) et
de `.en.md` dit qu'une application externe n'est autorisable que « si une personne inscrite sur Pedalons l'a déclarée », et
que la page d'autorisation montre le nom « enregistré ». Depuis `API-306`, un client MCP distant se présente par l'adresse
d'un document de métadonnées, sans déclaration, et le connecteur claude.ai s'en sert en production (`MCP-6`) ; le client
intégré du paquet MCP (`API-307`) n'est pas déclaré non plus. À faire : décrire les deux cas dans les deux langues, et dire
ce qu'un assistant relié reçoit. Relire aussi la section 4 des conditions d'utilisation, qui parle des applications déclarées.

Relevé le 2026-12-21 en relisant tout le ledger contre le code.
