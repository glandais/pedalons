# Évaluation de Pédalons

Site évalué : https://staging.pedalons.fr/, le 23 décembre 2026 au soir.
Point de vue : un cycliste investi dans un groupe local, tour à tour participant, organisateur et administrateur.

## 1. Synthèse

Pédalons est un très bon outil pour **préparer** une sortie : plusieurs groupes, parcours générés, météo à l'heure de passage. Il est plus faible **après la publication**, quand il faut prévenir les inscrits, et pour **faire entrer un club entier**.

| Rôle | Note | Point fort | Frein principal |
|---|---|---|---|
| Cycliste | 7/10 | Groupes et météo le long du parcours | Changements et annulations mal signalés |
| Organisateur | 7,5/10 | Générateur et feuille de sortie | Peu d'outils après publication |
| Administrateur | 6,5/10 | Démarrage simple, vie privée | Faire entrer et suivre les membres |

**Deux priorités ressortent :**

1. Être sûr que l'information arrive : changement de parcours, annulation, membres joignables.
2. Inviter plusieurs personnes d'un coup. Sans membres, le reste ne sert pas.

## 2. Méthode et limites

- Navigation dans Chrome avec un compte administrateur de N-Peloton et de Recette app, puis lecture de pages sans compte.
- Lecture seule : rien n'a été créé, modifié, publié, rejoint, invité ni supprimé. Le générateur a été lancé une fois, sans garder de proposition.
- Le code source n'a pas été regardé. Aucune cause technique n'est affirmée.
- L'affichage mobile a été vu dans une fenêtre de 500 px, pas sur un téléphone.

**Non testé :**

- l'inscription, la création, la publication et l'annulation réelles
- la réception des notifications et l'envoi vers un GPS
- les invitations, les changements de rôle, la modération, les webhooks et la suppression
- les applications mobiles et compteur
- le rôle Organisateur seul
- la vie d'une équipe peuplée : N-Peloton n'a qu'un membre sur staging

**Origine des constats :**

- **[Vu]** : observé à l'écran.
- **[Aide]** : lu dans les pages d'aide ou de présentation, non testé.
- **[Non trouvé]** : absent des écrans vus et de l'aide. Ce n'est pas une preuve d'absence dans le produit.

## 3. Anomalies à vérifier en premier

### A1. Le programme propose la mauvaise heure [Vu]

- **Où :** `/equipes/n-peloton/admin/programme-sorties?template=raymond-ride`
- **Constat :** les 8 dates sont proposées à 08:00, à partir du 27/12/2026.
- **Attendu :** l'écran « Créer une sortie » annonce ce modèle à 08:30. La dernière sortie, Raymond Ride #309, partait à 09:00.
- **Conséquence :** jusqu'à 26 brouillons à corriger si l'erreur passe inaperçue.
- **Piste non vérifiée :** l'aide décrit un repli « prochain dimanche à 8 h » quand aucune sortie n'est connue pour le modèle.
- **Limite :** les brouillons n'ont pas été créés, donc l'heure finale de chaque groupe n'est pas connue.

### A2. Une sortie publiée semble modifiée dès l'ouverture [Vu]

- **Où :** `/equipes/n-peloton/sorties/n-peloton-dimanche-27-decembre/modifier`
- **Constat :** sans aucune saisie, le pied de page affiche « Modifications non publiées » et le bouton « Publier les modifications » est actif.
- **Reproduit :** à deux ouvertures. En quittant la seconde, le navigateur a signalé des modifications non enregistrées ; seul un panneau de choix de parcours avait été ouvert, sans choix.
- **Limite :** une seule sortie publiée vérifiée.

### A3. La météo se contredit sur une même page [Vu]

- **Où :** sortie du 27 décembre, Groupe G1, départ 20:30.

| | Résumé | Tableau horaire à 20:30 |
|---|---|---|
| Température | 9 °C | 6 °C |
| Ressenti | 7 °C | 3 °C |
| Vent | Ouest dominant, 6 km/h | Nord, 8 km/h |

Les températures du tableau oscillent aussi :

| Heure | 20:30 | 20:53 | 21:17 | 21:41 | 22:04 | 22:28 | 22:42 |
|---|---|---|---|---|---|---|---|
| °C | 6 | 8 | 8 | 4 | 8 | 8 | 4 |

Sur la page générale, le départ de 19:30 est annoncé à 9 °C, mais CHILLax, qui part à 19:30, affiche 5 à 8 °C.

### A4. Le statut change selon la page [Vu]

- **Où :** sortie `n-peloton-3` du 23 décembre.
- **Constat :** à 23:08, à quelques secondes d'écart, elle est « Terminée » sur sa page et « En cours » à l'accueil.
- **Repère :** la dernière arrivée estimée était 23:09 (groupe G2).

### A5. L'heure de départ affichée n'est pas la première [Vu]

- **Où :** même sortie du 23 décembre.
- **Constat :** l'en-tête dit 20:30, alors que CHILLax part à 19:30 et Gravel à 20:00.
- **Comparaison :** la sortie du 27 décembre affiche bien le premier départ, 19:30.

### A6. Les montées sont mal classées [Vu]

| Montée | Longueur | Dénivelé | Pente | Catégorie affichée |
|---|---|---|---|---|
| Sortie du 27/12, montée 11 | 0,3 km | 10 m | 3,5 % | 4e |
| Voyage « Recette 7 étapes », étape 7, montée 14 | 3,5 km | 263 m | 7,5 % | 4e |

La boucle route de 84,1 km affiche 11 « montées », toutes en 4e catégorie. Il manque un seuil minimal et une échelle plus discriminante.

### A7. Défauts mineurs [Vu]

- Le modèle N-Peloton à 9 groupes annonce « Ce sera la sortie #686 » alors qu'une #686 existe déjà. L'origine de celle-ci n'est pas connue.
- Le bouton « Enregistrer comme modèle » est tronqué en « Enregistrer comme m » sur l'écran de création, même en fenêtre large.
- Le texte de visibilité dit « Public : tout le monde la trouve et peut la rejoindre », alors que l'option suivante peut l'interdire. Même remarque pour « Non répertorié ».
- La page Notifications promet de régler « e-mails et notifications push », mais n'affichait que deux interrupteurs d'équipe dans ce navigateur.

## 4. Point de vue du cycliste : 7/10

### Ce qui convainc

- **[Vu]** Une sortie contient plusieurs groupes, chacun avec son heure, son allure, son parcours et son arrivée estimée.
- **[Vu]** La météo suit l'heure de passage, avec vent de face, de travers ou de dos par tronçon.
- **[Vu]** Le menu GPS réunit Hammerhead, Wahoo, GPX et FIT.
- **[Vu]** Une sortie publique se lit sans compte.
- **[Aide]** Les noms des inscrits restent entre membres. Ce point n'a pas été vérifié sur une sortie avec inscrits.

### Ce qui freine

1. **Un changement de parcours ne prévient personne. [Aide]** Qui a téléchargé le GPX part avec l'ancienne trace. L'envoi automatique au GPS est annoncé comme suivant les changements.
2. **Une annulation peut passer inaperçue. [Aide]** Elle arrive dans la boîte de réception, et en push si on l'a activé. L'e-mail dépend de la configuration du site.
3. **Pas de liste d'attente** quand un groupe est complet. **[Aide]**
4. **Il faut être membre** pour s'inscrire, ce qui complique l'accueil d'un cycliste de passage. **[Aide]**
5. **La météo contradictoire** entame la confiance (A3).

### Ce qui agace

- **[Vu]** Sur mobile, sous « Tous », le premier bouton « Rejoindre » arrive après plus de trois écrans. Sur la page d'un groupe, il reste bien visible en bas.
- **[Vu]** « S'inscrire » sur le tableau de bord, « Rejoindre » sur la sortie.
- **[Vu]** L'application Android est en test sur le Play Store, ou proposée en APK sans notifications push.

## 5. Point de vue de l'organisateur : 7,5/10

### Ce qui fait gagner du temps

- **[Vu]** Le générateur a proposé trois boucles en une dizaine de secondes, pour 50 km demandés depuis les Fonderies : 50,0, 48,9 et 49,4 km, à 100, 100 et 94 % sur les routes de l'équipe.
- **[Vu]** Le choix d'un parcours existant propose le tri « Réutiliser », un filtre sur le vent prévu et le badge « Retour vent de dos ».
- **[Vu]** La feuille de sortie tient en une page et réunit les groupes qui partagent un parcours.
- **[Vu]** Les derniers lieux d'arrivée se choisissent d'un geste, avec une proposition pour recaler la trace.
- **[Aide]** Un programme prépare jusqu'à 26 dates, toutes en brouillon.

### Ce qui bloque

1. **L'heure proposée par le programme** (A1).
2. **Les fausses modifications en attente** (A2).
3. **Qui est prévenu ? [Aide]** Personne ne l'est quand on :
   - change un parcours déjà choisi, l'allure, l'arrivée ou le capitaine
   - dépublie ou supprime une sortie (l'aide conseille d'annuler s'il y a des inscrits)
   - rétablit une sortie annulée
4. **Écrire aux inscrits. [Non trouvé]** Aucun message direct à tous les inscrits ou à un groupe, hors commentaires et publications.
5. **La fin du programme est manuelle. [Aide]** Chaque sortie s'ouvre une à une pour être publiée ou programmée. Les capitaines ne sont gardés ni par le modèle ni par le programme.
6. **Le jour J. [Non trouvé]** Ni pointage, ni liste à imprimer ou exporter, ni contact d'urgence.

### Ce qui agace

- **[Vu]** Deux modèles « N-Peloton » ne se distinguent que par leur numéro sur la page Programme.
- **[Vu]** Le modèle présélectionné à la création est « MMH NANTES <> RENNES », pas l'habituel.
- **[Vu]** L'annonce recopie allures, distances et dénivelés. Elle devient fausse si le parcours change.
- **[Vu]** « Boucle générée – 85 km » sera difficile à retrouver parmi plus de 3 300 parcours.
- **[Aide]** L'application ne propose ni copie de sortie, ni programme, ni tracé depuis l'éditeur de sortie.
- **[Aide]** L'offre gratuite limite à 20 les parcours tracés, générés ou retouchés par mois. L'import GPX ne compte pas.

**À noter :** les capitaines et la taille des groupes sont désactivés dans N-Peloton, mais cochés par défaut pour une nouvelle équipe. Les remarques sur ces fonctions viennent de l'aide.

## 6. Point de vue de l'administrateur : 6,5/10

### Ce qui rassure

- **[Vu]** Seul le nom est obligatoire pour créer une équipe, privée par défaut.
- **[Vu]** La liste des membres est fermée par défaut et inaccessible sans compte.
- **[Aide]** Les signalements sont anonymes, et un contenu est masqué après trois signalements.
- **[Aide]** Le dernier administrateur ne peut pas quitter l'équipe, et une sortie supprimée est restaurable.
- **[Aide]** Les lieux acceptent des notes internes, réservées aux organisateurs et administrateurs.

### Ce qui bloque

1. **Faire entrer un club est laborieux.** Une adresse à la fois **[Vu]**, 20 invitations par heure et 50 par jour **[Aide]**. Ni import de liste, ni lien d'invitation pour une équipe privée **[Non trouvé]**.
2. **L'adhésion est tout ou rien.** Sur invitation, ou libre sans validation. Pas de demande à accepter ou refuser. **[Non trouvé]**
3. **Pas de suivi des adhérents. [Non trouvé]** Ni licence, ni cotisation, ni certificat, ni contact d'urgence, ni export. Si c'est hors du périmètre voulu, il faut le dire.
4. **La joignabilité est inconnue. [Non trouvé]** Rien n'indique combien de membres recevront une annulation.
5. **Deux gestes sont lourds de conséquences. [Aide]**
   - Supprimer une équipe est irréversible après une confirmation. Les équipes transférées depuis biketeam ne sont pas supprimables ; le cas de N-Peloton n'a pas été vérifié.
   - Rendre une équipe privée ferme tout son contenu, à rouvrir ensuite un élément après l'autre.
6. **L'offre gratuite s'arrête à 25 membres. [Aide]** Il faut écrire pour aller au-delà, et aucun tarif n'est affiché.

### Ce qui agace

- **[Vu]** La page Paramètres mélange identité, visibilité, fonctions, offre, webhooks et suppression, avec trois boutons « Enregistrer ».
- **[Vu]** Le logo est rangé sous « Description », et la localisation s'affiche en coordonnées.
- **[Vu]** L'offre est grisée, sans consommation, prix ni lien de contact à cet endroit.
- **[Aide]** Trois rôles seulement : pas de modérateur ni de responsable d'un seul groupe.
- **[Vu]** Slack, Discord et Mattermost sont prévus, mais rien de prêt pour WhatsApp, Signal ou Telegram.

## 7. Plan d'action suggéré

L'ordre reflète l'effet pour un club. L'effort de réalisation n'est pas estimé.

### D'abord : corriger ce qui trompe

| Action | Réf. | Vérification |
|---|---|---|
| Reprendre l'heure du modèle ou de la dernière sortie | A1 | Raymond Ride n'est plus proposé à 08:00 |
| Signaler des modifications seulement s'il y en a | A2 | Ouvrir puis fermer une sortie publiée sans alerte |
| Rendre la météo cohérente sur une page | A3 | Résumé et tableau donnent la même valeur au départ |
| Unifier le statut et l'heure de départ | A4, A5 | Même information à l'accueil et sur la sortie |

### Ensuite : faire arriver l'information

1. Prévenir les inscrits d'un changement de parcours.
2. Ajouter « Prévenir les inscrits », avec un mot libre, à chaque modification.
3. Garantir un second canal pour les annulations.
4. Montrer aux administrateurs combien de membres sont joignables.
5. Permettre un message à un groupe.

### Puis : accueillir un club entier

1. Inviter par liste collée et par lien révocable.
2. Ajouter la demande d'adhésion avec validation.
3. Revoir la limite de 25 membres, ou afficher un prix.
4. Exporter les membres, avec une note libre.

### Enfin : confort et sécurité

1. Ajouter une liste d'attente.
2. Publier ou programmer tout un programme d'un coup.
3. Garder les capitaines habituels dans le modèle.
4. Créer une vue « jour J » : inscrits par groupe, pointage, contacts.
5. Donner un délai de récupération avant l'effacement d'une équipe.
6. Fixer un seuil minimal et revoir les catégories des montées.
7. Découper la page Paramètres.

## 8. Décisions à prendre

- Pédalons vise-t-il les groupes informels, ou aussi les associations avec licences et cotisations ?
- L'offre gratuite doit-elle couvrir un vrai club, ou servir d'essai ?
- Qui décide de prévenir les inscrits : l'outil, automatiquement, ou l'organisateur ?

## 9. Pour compléter l'évaluation

Il faudrait une équipe de test d'au moins une dizaine de comptes, avec des inscrits dans plusieurs groupes. Elle permettrait de vérifier la réception d'une annulation, l'envoi au GPS, le rôle Organisateur seul et l'application mobile.
