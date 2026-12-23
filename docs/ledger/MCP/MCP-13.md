---
id: MCP-13
title: "Voir la montée de scope de ChatGPT par mcp/www_authenticate"
status: open
size: "XS"
group: "Serveur MCP (plan du 2026-12-20)"
kind: recette
recette: browser:todo
priority: P3
verified: 2026-12-23
---

## Reste à faire

`MCP-13` **Voir la montée de scope de ChatGPT par `mcp/www_authenticate`** — suite de `MCP-2`. Quand il manque un scope à son jeton, ChatGPT reçoit, à la place du `403 insufficient_scope`, un résultat d'outil en erreur qui porte `_meta["mcp/www_authenticate"]` (`stepsUpByToolResult`, `mcp/src/tools/scopes.ts`). Seul `http.test.ts` le couvre : aucun essai avec le vrai client. S'il ne marche pas, une personne connectée en lecture seule voit l'écriture échouer et doit recréer son connecteur avec tous les scopes.

À faire sur staging : recréer le connecteur ChatGPT avec les scopes par défaut `openid profile read` dans ses paramètres OAuth avancés, vérifier qu'une lecture répond, puis lui demander un commentaire sur une sortie. Attendu : ChatGPT redemande une autorisation avec les scopes en plus, le consentement marque les nouveaux, et le commentaire est publié. Rien à changer sur le serveur : `MCP_CHALLENGE_SCOPE=content` ne gêne pas, ChatGPT ne suit pas le `401`.
