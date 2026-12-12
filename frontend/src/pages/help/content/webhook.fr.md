Il faut le rôle Administrateur. Le webhook est une adresse que Slack, Discord ou Mattermost vous donne pour recevoir des messages dans un salon : l'équipe y publie ses annonces toute seule. Créez d'abord cette adresse dans votre messagerie (son aide dit comment) et gardez-la sous la main.

Ce qui est annoncé : les nouvelles sorties, les nouveaux voyages et les nouvelles publications, les annulations de sorties et de voyages, et les changements de date ou de point de départ d'une sortie. Rien d'autre n'est envoyé.

## Brancher le webhook

Sur le site, touchez **Gérer** (la roue dentée sur téléphone), puis l'onglet **Paramètres** : la section **Webhook** suit le formulaire de l'équipe. Dans l'application, touchez la roue dentée (**Gérer l'équipe**), puis **Paramètres**, et la ligne **Webhook**, qui ouvre sa propre feuille.

1. Collez l'adresse dans **URL du webhook**. Elle doit commencer par https et pointer vers une adresse publique.
2. Choisissez la **Langue** des messages envoyés.
3. Laissez **Envoyer les annonces** activé.
4. Touchez **Enregistrer**.

<!-- capture: webhook-form — la section Webhook des paramètres de l'équipe, avec l'adresse masquée -->

Le format du message (Slack, Discord, Mattermost ou JSON) se déduit de l'adresse : il s'affiche à côté de l'adresse enregistrée.

## Vérifier que ça marche

Touchez **Envoyer un message de test** : un message part tout de suite vers le salon, et le résultat s'affiche. Le test porte sur l'adresse enregistrée : enregistrez d'abord si vous venez de la changer.

<!-- capture: webhook-test — le résultat d'un message de test réussi -->

La ligne **Dernier envoi** indique l'état du dernier message d'annonce : **Réussi**, **Échec**, **En attente**, **En cours** ou **Ignoré**. En cas d'échec, la cause s'affiche dessous. Un message refusé par une erreur du service (5xx), un délai dépassé (y compris une réponse 408), une limite de débit, une connexion refusée ou une erreur réseau est renvoyé plus tard, jusqu'à 5 tentatives en tout ; les autres refus ne sont pas renvoyés.

## L'adresse reste secrète

Quiconque connaît l'adresse peut écrire dans votre salon : elle n'est donc jamais affichée en entier. Seuls le début (le service) et les quatre derniers caractères le sont, et le champ **URL du webhook** reste vide. Pour garder l'adresse, laissez-le vide en enregistrant ; pour la remplacer, collez la nouvelle.

## Suspendre ou supprimer

- Pour suspendre les annonces, désactivez **Envoyer les annonces**, puis enregistrez : l'adresse est conservée, mais plus rien n'est envoyé. Le tableau de bord de l'équipe indique alors **Désactivé**, sur le site comme dans l'application.
- Pour l'enlever, touchez **Supprimer le webhook**, puis confirmez. Il faudra coller l'adresse de nouveau pour le rétablir.

## Si l'opération est refusée

### L'URL doit être en https et pointer vers une adresse publique

L'adresse doit commencer par https, ne contenir ni identifiant ni mot de passe, et ne pas viser un ordinateur local ou privé. Recopiez l'adresse complète donnée par la messagerie.

### Le message de test a été refusé

Le salon a répondu par une erreur, dont le code HTTP est indiqué : l'adresse a peut-être été supprimée côté messagerie, ou mal copiée. Créez une nouvelle adresse dans la messagerie et collez-la.

### Je ne vois pas la section Webhook

Seul le rôle Administrateur la voit. Voyez [gérer les rôles](/aide/gerer-les-roles).
