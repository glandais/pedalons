Un assistant IA comme Claude ou ChatGPT peut lire vos sorties, voyages, publications et parcours. Si vous le lui permettez, il peut aussi vous inscrire, commenter, ou préparer une sortie avec ses parcours. Vous lui parlez normalement : « Quelles sont mes sorties de la semaine ? », « Prépare une sortie dimanche, 80 km, départ et arrivée au même endroit ».

Il agit en votre nom et n'a jamais plus de droits que vous dans chaque équipe.

## L'adresse à donner à l'assistant

```text
{{mcpUrl}}
```

Il n'y a rien à installer : l'assistant se connecte à cette adresse, et vous donnez votre accord sur Pédalons. Selon l'assistant, ajouter un serveur de ce type peut demander un abonnement ou un réglage particulier.

## Brancher Claude

1. Dans les réglages de Claude, ouvrez la page des connecteurs et ajoutez un connecteur personnalisé.
2. Donnez-lui un nom, par exemple « Pédalons », et collez l'adresse ci-dessus.
3. Lancez la connexion. Pédalons s'ouvre et vous demande votre accord.

## Brancher ChatGPT

1. Dans ChatGPT, ouvrez la page des plugins et ajoutez un serveur MCP personnalisé.
2. Donnez-lui un nom, collez l'adresse ci-dessus et choisissez OAuth pour l'authentification.
3. Ouvrez les paramètres OAuth avancés. Dans les portées par défaut, écrivez ce que l'assistant pourra faire :
   - pour lire seulement : `openid profile read`
   - pour participer aussi : `openid profile read participate`
   - pour organiser aussi : `openid profile read participate content`
4. Laissez les autres réglages comme ils sont, créez le plugin, puis connectez-le.

Pour changer ces portées plus tard, supprimez le plugin et ajoutez-le de nouveau.

## Donner votre accord

Pédalons affiche l'écran **Autoriser cette application ?** avec la liste de ce que l'assistant demande :

- **Lire vos équipes** : lire ce que vous pouvez lire, sans rien changer ;
- **Participer en votre nom** : vous inscrire, vous désinscrire, commenter ;
- **Organiser en votre nom** : créer et modifier des sorties, des voyages, des parcours et des publications, là où vous organisez.

Vérifiez que l'application se décrit bien sur le site de votre assistant, par exemple `claude.ai` ou `chatgpt.com` : Pédalons ne vérifie pas ces applications. Puis choisissez **Autoriser** ou **Refuser**. Cet écran revient à chaque connexion.

![L'écran « Autoriser cette application ? » ouvert par Claude, avec les trois accès demandés](ai-assistants-consent)

## Ce qu'il faut savoir

- Ce que l'assistant lit part chez la société qui l'édite, y compris les noms des membres que vous pouvez voir et vos commentaires. Ses propres règles de confidentialité s'appliquent.
- L'assistant ne peut pas supprimer une sortie, un voyage, un parcours ou une publication. Mais en modifiant une sortie ou un voyage, il peut en retirer un groupe ou une étape, avec les inscriptions du groupe.
- Publier une sortie, un voyage ou une publication, ou annuler une sortie ou un voyage, prévient des membres de l'équipe. Demandez un brouillon, relisez-le sur Pédalons, puis publiez.
- Un parcours enregistré compte dans la limite mensuelle de l'équipe, si elle en a une. Supprimez sur le site ceux qui ne servent pas.
- Un assistant peut se tromper : relisez les dates, les lieux et les parcours.

## Retirer l'accès

Dans votre profil, ouvrez **Appareils et services**, puis **Applications autorisées**. Touchez **Retirer l'accès** à côté du nom de l'assistant : l'accès cesse aussitôt. Les données déjà lues restent chez la société qui l'édite. Le principe est le même que pour toute application extérieure : voir [les applications externes](/aide/applications-externes).
