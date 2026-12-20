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

La voie est l'extension `io.modelcontextprotocol/files` ([billet du 10 novembre 2026](https://blog.modelcontextprotocol.io/posts/exploring-file-uploads-and-downloads-in-mcp/), [brouillon](https://github.com/modelcontextprotocol/experimental-ext-file-uploads/blob/main/specification/draft/file-uploads.md)) : un paramètre marqué `x-mcp-file`, un petit fichier dans l'appel, un gros déposé à une adresse que donne le serveur, sans que les octets passent par le modèle. Lue le 2026-12-20, c'est un brouillon sans implémentation de référence, dont le billet et le brouillon ne nomment pas la réponse d'envoi de la même façon ; aucun client compatible n'y est cité.

**À reprendre quand** l'extension est stable, que le SDK la porte, et que Claude ou ChatGPT la prend en charge. Commencer par le GPX (10 Mo au plus, `GpxLimits.MAX_GPX_SIZE_BYTES`), puis les images. Le téléchargement d'un GPX ou d'un FIT attend : c'est la part la moins mûre, et `webUrl` (`MCP-6`) mène à la page du parcours.

Deux contournements écartés d'ici là : faire recopier le GPX par le modèle (37 Ko pour 57 km, lent, et une erreur fausse la trace) ; donner l'adresse d'un GPX que le serveur irait lire (des adresses fournies de l'extérieur, donc un risque de SSRF).
