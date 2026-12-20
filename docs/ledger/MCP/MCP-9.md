---
id: MCP-9
title: "Importer un GPX et joindre une photo depuis le MCP, quand l'extension fichiers sera stable"
status: open
size: "M"
group: "Serveur MCP (plan du 2026-12-20)"
kind: externe
priority: P3
verified: 2026-12-20
---

## Reste à faire

`MCP-9` L'assistant ne peut ni importer un GPX, ni joindre une photo ou un PDF : `createRoute` et `uploadAsset` sont en multipart, que `scripts/generate-mcp-tools.mjs` refuse. Ces gestes se font sur le site.

La voie est l'extension `io.modelcontextprotocol/files` ([billet du 10 novembre 2026](https://blog.modelcontextprotocol.io/posts/exploring-file-uploads-and-downloads-in-mcp/), [brouillon](https://github.com/modelcontextprotocol/experimental-ext-file-uploads/blob/main/specification/draft/file-uploads.md)) : un paramètre marqué `x-mcp-file`, un petit fichier dans l'appel, un gros déposé à une adresse que donne le serveur, sans que les octets passent par le modèle. Lue le 2026-12-20, c'est un brouillon expérimental, dont le billet et le brouillon ne nomment pas la réponse d'envoi de la même façon ; la forme des téléchargements n'a pas été relue par le groupe de travail. Les deux propositions d'intégration au cœur du protocole, [SEP-2356](https://github.com/modelcontextprotocol/modelcontextprotocol/pull/2356) et [SEP-2631](https://github.com/modelcontextprotocol/modelcontextprotocol/pull/2631), sont closes sans fusion : ne pas coder contre leurs champs ni leurs méthodes.

[Claude prend l'extension en charge](https://claude.com/docs/connectors/building/files) (documentation lue le 2026-12-20), mais seulement pour un connecteur ajouté depuis le Connectors Directory, à l'adresse exacte de la fiche, avec des hôtes de fichiers approuvés par Anthropic : un serveur ajouté par URL ne reçoit aucun fichier, sans erreur. Il faut la révision 2026-07-28 en Streamable HTTP et `@modelcontextprotocol/server` (déjà en place ; `@modelcontextprotocol/sdk` ne gère pas les fichiers). L'inscription est `MCP-10`.

Côté code, l'exemple d'Anthropic passe par le `Server` bas niveau du SDK (essayé en 2.4.0, nous avons 2.6.0), pas par le `McpServer` de `mcp/src/server.ts`. Le fichier arrive entre deux appels de l'outil : il faut un dépôt temporaire, que le service, sans état et en lecture seule, n'a pas. Le fichier va dans un outil nouveau, jamais dans un argument ajouté à un outil existant.

ChatGPT a son propre mécanisme, [`_meta["openai/fileParams"]`](https://developers.openai.com/plugins/reference) (référence lue le 2026-12-20, rien d'essayé) : l'outil reçoit une URL temporaire (`download_url`) et un `file_id`. Le serveur irait lire cette URL : à étudier à part, avec les mêmes précautions contre le SSRF que ci-dessous.

**À reprendre quand** l'extension est stable et que le connecteur Pédalons peut y avoir droit chez un client (pour Claude, `MCP-10`). Commencer par le GPX (10 Mo au plus, `GpxLimits.MAX_GPX_SIZE_BYTES`), puis les images. Le téléchargement d'un GPX ou d'un FIT attend : c'est la part la moins mûre, et `webUrl` (`MCP-6`) mène à la page du parcours.

Trois contournements écartés d'ici là : faire recopier le GPX par le modèle (37 Ko pour 57 km, lent, et une erreur fausse la trace) ; donner l'adresse d'un GPX que le serveur irait lire (des adresses fournies de l'extérieur, donc un risque de SSRF) ; ajouter une interface dans le chat (MCP App) pour un simple bouton d'envoi.
