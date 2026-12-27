Il faut le rôle Administrateur. Le webhook est une adresse que Slack, Discord ou Mattermost vous donne pour recevoir des messages dans un salon : l'équipe y publie ses annonces toute seule. Créez d'abord cette adresse dans votre messagerie (son aide dit comment) et gardez-la sous la main.

Ce qui est annoncé : les nouvelles sorties, les nouveaux voyages et les nouvelles publications, les annulations de sorties et de voyages, et les changements de date ou de point de départ d'une sortie. Rien d'autre n'est envoyé. Les commentaires ont leur propre webhook, facultatif : voir plus bas.

## Brancher le webhook

Sur le site, touchez **Gérer** (la roue dentée sur téléphone), puis l'onglet **Paramètres**, et ouvrez **Webhooks**. Dans l'application, touchez la roue dentée (**Gérer l'équipe**), puis **Paramètres**, et la ligne **Webhook**, qui ouvre sa propre feuille.

1. Collez l'adresse dans **URL du webhook**. Elle doit commencer par https et pointer vers une adresse publique.
2. Choisissez la **Langue** des messages envoyés.
3. Laissez **Envoyer les annonces** activé.
4. Touchez **Enregistrer le webhook** (dans l'application, **Enregistrer**).

![la section Webhook des paramètres de l'équipe, avec l'adresse masquée](webhook-form)

Le format du message (Slack, Discord, Mattermost ou JSON) se déduit de l'adresse : il s'affiche à côté de l'adresse enregistrée.

## Vérifier que ça marche

Touchez **Envoyer un message de test** : un message part tout de suite vers le salon, et le résultat s'affiche. Le test porte sur l'adresse enregistrée : enregistrez d'abord si vous venez de la changer.

![le résultat d'un message de test réussi](webhook-test)

La ligne **Dernier envoi** indique l'état du dernier message envoyé par ce webhook : **Réussi**, **Échec** ou **En attente** (une nouvelle tentative est prévue). En cas d'échec, la cause s'affiche dessous. Sur le site, l'état se lit aussi dans le sommaire de **Paramètres**, à la ligne **Webhooks**. Un message refusé par une erreur du service (5xx), un délai dépassé (y compris une réponse 408), une limite de débit, une connexion refusée ou une erreur réseau est renvoyé plus tard, jusqu'à 5 tentatives en tout ; les autres refus ne sont pas renvoyés.

## Relayer les commentaires dans un autre salon

Un second webhook, facultatif, publie les commentaires dans un salon à part. Il se règle comme le premier : sur le site, la section **Webhook des commentaires** suit la section **Webhook** ; dans l'application, c'est la ligne **Webhook des commentaires**. Les réglages sont les mêmes : **URL du webhook**, **Langue**, **Envoyer les commentaires**, **Enregistrer le webhook** (**Enregistrer** dans l'application) et **Envoyer un message de test**.

- Sont relayés les commentaires des sorties, des voyages et de leurs étapes, réponses comprises. Les publications, les parcours et les brouillons ne le sont pas.
- Si la messagerie est active dans l'équipe, les [discussions des sorties](/aide/discuter-d-une-sortie) ne sont pas relayées ; les commentaires des voyages le restent.
- Chaque message donne la sortie ou le voyage (avec sa date), le texte du commentaire et un lien pour y répondre. Le nom de la personne qui a écrit n'est jamais envoyé : le salon peut être lu hors de l'équipe.
- Le texte part tel quel, même pour une équipe privée, coupé à 1 500 caractères au plus ; au format JSON, il part en entier.
- Le message part environ deux minutes après l'écriture : un commentaire supprimé avant ne part pas. Une fois parti, il reste dans le salon, même supprimé ou masqué ensuite par la modération.

![La section Webhook des commentaires, avec l'adresse masquée](webhook-comments-form)

## L'adresse reste secrète

Quiconque connaît l'adresse peut écrire dans votre salon : elle n'est donc jamais affichée en entier. Seuls le début (le service) et les quatre derniers caractères le sont, et le champ **URL du webhook** reste vide. Pour garder l'adresse, laissez-le vide en enregistrant ; pour la remplacer, collez la nouvelle.

## Suspendre ou supprimer

- Pour suspendre un webhook, désactivez **Envoyer les annonces** ou **Envoyer les commentaires**, puis enregistrez : l'adresse est conservée, mais plus rien n'est envoyé. Le tableau de bord de l'équipe indique alors **Désactivé**, sur le site comme dans l'application.
- Chaque webhook se supprime de son côté : touchez **Supprimer le webhook**, puis confirmez. Il faudra coller l'adresse de nouveau pour le rétablir.

## Si l'opération est refusée

### L'URL doit être en https et pointer vers une adresse publique

L'adresse doit commencer par https, ne contenir ni identifiant ni mot de passe, et ne pas viser un ordinateur local ou privé. Recopiez l'adresse complète donnée par la messagerie.

### Le message de test a été refusé

Le salon a répondu par une erreur, dont le code HTTP est indiqué : l'adresse a peut-être été supprimée côté messagerie, ou mal copiée. Créez une nouvelle adresse dans la messagerie et collez-la.

### Je ne vois pas la section Webhook

Seul le rôle Administrateur voit les sections **Webhook** et **Webhook des commentaires**. Voyez [gérer les rôles](/aide/gerer-les-roles).
