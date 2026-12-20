---
id: MCP-4
title: "Skills servis par io.modelcontextprotocol/skills"
status: done
size: "M"
group: "Serveur MCP (plan du 2026-12-20)"
done: 2026-12-20
---

## Livré

`MCP-4` **Skills servis par io.modelcontextprotocol/skills** — lot 5 du [plan du 2026-12-20](../../plans/2026-12-20-serveur-mcp.md), §5. Six skills sous `mcp/skills/<nom>/SKILL.md` (`organiser-une-sortie`, `trouver-un-parcours`, `programme-de-sorties`, `preparer-un-voyage`, `ma-semaine`, `annoncer-une-sortie`), en anglais (le modèle les lit), publiés avec le paquet (`files`).

- **Service.** `src/skills.ts` charge le dossier une fois au démarrage avec `loadSkills` du SDK (`@modelcontextprotocol/server/ext/skills/node`) en mode `strict` : une skill mal formée arrête le démarrage. Le catalogue est partagé par toutes les instances et passé en `extensions` à chaque `McpServer` (stdio dans `cli.ts`, HTTP par `createApp` : la fabrique tourne à chaque requête). Le SDK déclare l'extension, sert `skills/list`, `skills/get`, la lecture de `skill://<nom>/SKILL.md` et la lecture de répertoire, avec empreinte SHA-256 et taille par fichier. Les skills ne demandent aucun scope et ne passent pas par le filtre de scope des outils.
- **Contenu.** Chaque skill cite les outils par leur nom, dit le scope qu'elle exige, ne publie, n'annule et ne commente qu'à la demande explicite, ne laisse jamais inventer un slug, demande `expectedVersion` avant une mise à jour, tient un `leader` nul pour normal. `trouver-un-parcours` montre les candidats, demande lequel garder, annonce le quota du planificateur (`get_team`) puis enregistre par `save_generated_route` ou `save_retouched_route` (`API-308`) ; `organiser-une-sortie`, `preparer-un-voyage` et `programme-de-sorties` y renvoient. `annoncer-une-sortie` impose un français épicène sans point médian et recopie les exemples de BRANDING.md §8.2 et §8.4 (le paquet publié ne lit pas `docs/`).
- **Tests** (`test/skills.test.ts`) : six dossiers, chargement strict, chaque span de code en snake_case est un nom de `TOOLS` (au moins un par skill), chaque `skill \`x\`` renvoie à une skill existante, pas de point médian ; un client v2 en mémoire fait `SkillsClient.list`, `get` et `read` et compare l'empreinte et la taille au fichier. `binary.test.ts` vérifie que le binaire construit sert les six skills en stdio et en HTTP.

Décisions à ne pas défaire : le SDK est épinglé exactement (l'API d'extension est expérimentale) ; chargement `strict` ; les skills restent un plus, les outils se suffisent chez un client qui ne lit pas l'extension. Les noms de skills sont ceux du plan (français), le texte en anglais sauf les exemples de copie française.
