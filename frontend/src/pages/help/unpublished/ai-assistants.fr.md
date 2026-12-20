Un assistant IA (Claude Desktop, Claude Code ou un autre client compatible MCP) peut lire vos sorties, voyages, publications et parcours, et, si vous le lui permettez, y participer ou en créer. Il agit en votre nom, avec vos droits : jamais plus que vous dans chaque équipe. Il ne gère pas votre compte, vos appareils, vos invitations ni les rôles des membres. Il n'a aucun outil pour supprimer une sortie, un voyage, un parcours ou une publication. En revanche, modifier une sortie ou un voyage peut en retirer un groupe ou une étape (avec les inscriptions du groupe), et l'assistant peut annuler une sortie, ce qui prévient les personnes inscrites : relisez ce qu'il propose avant d'accepter.

## Brancher le paquet local

Il faut Node 22 ou plus récent sur votre ordinateur. Dans la configuration de votre assistant, ajoutez ce serveur :

```json
{ "mcpServers": { "pedalons": { "command": "npx", "args": ["-y", "@glandais/pedalons-mcp"] } } }
```

À la première demande, votre navigateur s'ouvre sur Pédalons pour vous connecter. Pour le faire d'avance, tapez `npx @glandais/pedalons-mcp login` dans un terminal.

## Choisir ce que l'assistant peut faire

Par défaut, l'accès est en lecture seule. Pour qu'il puisse participer (rejoindre ou quitter une sortie, commenter), tapez `npx @glandais/pedalons-mcp login --scope participate`. Pour qu'il puisse aussi créer et modifier des sorties, des voyages et des publications, tapez `login --scope content`. Chaque niveau comprend les précédents. L'assistant ne publie, n'annule et ne commente que si vous le lui demandez.

## L'écran d'autorisation

Pédalons affiche l'écran **Autoriser cette application ?** pour « Pédalons MCP », avec ce que l'assistant demande. Cet écran revient à chaque connexion : votre accord n'est pas retenu. Lisez-le, puis acceptez ou choisissez **Refuser**.

<!-- capture: ai-assistants-consent — l'écran « Autoriser cette application ? » de « Pédalons MCP » -->

## Retirer l'accès

Dans votre profil, ouvrez **Appareils et services**, puis **Applications autorisées**, et touchez **Retirer l'accès** à côté de « Pédalons MCP ». Sur votre ordinateur, `npx @glandais/pedalons-mcp logout` révoque l'accès et efface le jeton gardé. Le principe est le même que pour toute application externe : voir la page sur les [applications externes](/aide/applications-externes).
