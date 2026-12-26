# Messagerie interne (`MSG`)

> **État au 2026-12-26** : conception validée par le propriétaire, neuf décisions sur neuf (§1). Lot 0 en production (`MSG-1`). Lot 1 (`MSG-2`) : serveur et site codés, app à écrire, aucune équipe activée. Un lot, une entrée du
> ledger : `MSG-1` à `MSG-8`, et `LEGAL-36` pour les textes légaux.

Écrit le 26 décembre 2026 depuis le [document de conception](https://claude.ai/artifact/LKiN2sxjm4D97ppA8rxdKq), qui garde les deux
schémas. Maquettes du site et de l'app : [Messagerie Pédalons](https://claude.ai/artifact/JavgvQf4Zn6jzyUFHYDAYn). Ce fichier fait foi
pour le code.

Une seule brique, la conversation, sert les sorties, les équipes, les canaux généraux et les échanges privés. Seule son audience change, et elle se calcule à partir des droits existants.

## 1. Décisions

Prises par le propriétaire le 26 décembre 2026. Ne pas les rouvrir sans lui.

| N° | Question | Décidé | Pourquoi |
| --- | --- | --- | --- |
| D1 | Le chat remplace-t-il les commentaires ? | Oui sur les sorties, voyages et étapes ; non sur les parcours et publications | Deux champs de saisie sur une même page se concurrencent. Une remarque sur un parcours doit rester lisible dans deux ans, pas défiler |
| D2 | Quel chiffrement ? | Texte chiffré en base par l'application, pas de bout en bout | Protège sauvegardes et exports de base. Le bout en bout empêcherait la modération et compliquerait le site et les changements d'appareil |
| D3 | Le push montre-t-il le texte ? | Non : nom et conversation seulement | Le texte passerait par Google et Apple et s'afficherait écran verrouillé |
| D4 | L'administration de la plateforme peut-elle lire les conversations ? | Non, seulement un message signalé et son contexte | Aujourd'hui elle voit tout le contenu d'équipe. Ce contournement ne doit pas s'étendre aux messages |
| D5 | Qui lit le canal d'un groupe ? | Les personnes inscrites au groupe, son capitaine et l'organisation | La discussion de la sortie, elle, reste ouverte à toute l'équipe |
| D6 | Qui peut écrire en privé à qui ? | Membres d'une même équipe ; entre équipes, par demande à accepter | Évite le démarchage et le harcèlement |
| D7 | Quand ouvrir les canaux généraux ? | Après les équipes, par adhésion explicite | Ils montrent un nom hors de l'équipe, ce que Pédalons s'interdit partout ailleurs |
| D8 | Combien de temps garder les messages ? | 24 mois pour les canaux ; jusqu'à suppression pour les privés | Une règle courte se tient et se dit dans la politique de confidentialité |
| D9 | Comment l'activer ? | Une équipe pilote, puis au choix de chaque équipe, puis par défaut pour les nouvelles | Une équipe déjà sur WhatsApp ne doit pas hériter d'un second lieu sans le vouloir |

## 2. Le modèle

Un nouveau contexte ne demande qu'une chose : dire qui en fait partie. Stockage, livraison, écrans et notifications sont communs.

```text
Contexte (sortie, groupe, voyage, étape)  ┐
Équipe (ouvert, sur invitation, lecture)  ├─►  Conversation  ──►  Messages
Privé (à deux, petit groupe)              │      règle de lecture, règle d'écriture, seq, rev
Pédalons (annonces, entraide)             ┘      audience calculée ; état par personne à part
```

- **L'audience d'un canal de sortie ou d'équipe n'est jamais recopiée.** Quitter l'équipe ou le groupe coupe la lecture à la requête suivante, sans liste à synchroniser.
- **Seuls les canaux sur invitation et les échanges privés ont une vraie liste de membres.**
- **La discussion d'une sortie ou d'un voyage existe d'office**, créée au premier message. Le canal d'un groupe ou d'une étape s'ouvre à la main, par l'organisation ou le capitaine, pour ne pas éparpiller dix messages dans cinq salons vides.
- **L'historique est visible en entier** dans un canal d'équipe ou de sortie. Dans un canal sur invitation ou un petit groupe, il commence à l'arrivée de la personne.

## 3. Qui lit, qui écrit

Personne sans compte ne voit rien, ni un compteur ni l'existence d'un canal. Un canal invisible répond comme un canal qui n'existe pas.

| Conversation | Qui lit | Qui écrit | Qui la crée ou la règle |
| --- | --- | --- | --- |
| Sortie, voyage, étape | Tous les membres de l'équipe | Les mêmes | Automatique ; l'organisation la ferme ou la met en lecture seule |
| Groupe d'une sortie | Inscrits au groupe, capitaine, organisation | Les mêmes | Organisation ou capitaine |
| Inscrits d'un voyage | Inscrits au voyage, organisation | Les mêmes | Organisation |
| Canal d'équipe ouvert | Tous les membres | Les mêmes | Administration, ou organisation si l'équipe l'autorise |
| Canal d'équipe en lecture seule | Tous les membres | Administration, ou administration et organisation | Administration |
| Canal réservé | Organisation et administration, ou administration seule | Les mêmes | Administration |
| Canal sur invitation | Les personnes invitées | Les mêmes, ou ses responsables | La personne qui le crée, si l'équipe l'autorise |
| Général Pédalons | Toute personne qui l'a rejoint, sur le même domaine | Tout le monde, ou la plateforme seule | Administration de la plateforme |
| Privé, à deux ou en petit groupe (20 au plus) | Les participants | Les participants | Un membre |

- **Canal sur invitation, deux variantes** : listé avec un cadenas et « Demander à rejoindre », ou masqué. L'administration de l'équipe voit qu'un canal masqué existe et peut le fermer, sans pouvoir le lire.
- **Lecture et écriture sont deux réglages séparés.** « Visible », « sur invitation » et « lecture seule » se combinent donc librement.
- **Une sortie en brouillon ou supprimée ferme l'accès à ses canaux**, comme pour la sortie. Une sortie annulée garde les siens ouverts : c'est là qu'on s'organise autrement.
- **Un groupe supprimé** laisse son canal en lecture seule à l'organisation, jusqu'à la purge. La règle de lecture d'une conversation ne s'élargit jamais après le premier message : on en ouvre une autre.

## 4. Sécurité

Trois mécanismes existants laisseraient fuiter des messages s'ils étaient repris tels quels : le contournement de l'administration, les aperçus GPX publics par lien et le relais des commentaires vers Slack ou Discord.

| Par où ça pourrait fuiter | Aujourd'hui | Pour les messages |
| --- | --- | --- |
| Une requête qui oublie le contrôle d'accès | `@CheckAccess` par méthode | Le dépôt des messages n'accepte qu'un objet `ReadableConversation`, que seul le contrôleur d'accès sait fabriquer. Oublier le contrôle ne compile pas |
| Deviner un identifiant | Identifiants ordonnés dans le temps | Un 404 à qui ne peut pas lire, jamais un 403 ; le 403 reste à qui lit sans pouvoir écrire. Le contrôle porte sur la conversation, pas sur le message |
| Administration de la plateforme | Passe outre partout | Aucun passe-droit ; seul un message signalé est lisible, et l'accès est journalisé |
| Flux SSE | L'administration reçoit les signaux de toutes les équipes | Signal sans texte ni nom, envoyé aux seules personnes qui peuvent lire |
| Notification push | Titre et extrait du commentaire | Nom et conversation, jamais le texte |
| Webhook Slack, Discord, Mattermost | Relaie les commentaires de sorties et voyages | Aucun relais de message |
| Applications OAuth, serveur MCP, compteurs | Lisent et écrivent les commentaires | Fermé (`@MemberSessionOnly`) ; seule la façade des commentaires d'une sortie reste |
| Fichier GPX partagé | Aperçu lisible par toute personne qui a le lien | L'aperçu rattaché à un message suit les droits de la conversation |
| Images et fichiers | Contrôlés à chaque téléchargement | Même principe, contrôle sur la conversation ; aucune adresse signée durable |
| Sauvegarde ou copie de la base | Texte en clair | Texte chiffré, clé hors de la base et sauvegardée à part |
| Journaux, rapports de plantage envoyés sur GitHub | Masquent e-mails, téléphones, adresses | Aucun corps de message, ni au serveur ni dans les clients |
| Page rendue par le serveur | Données dans le HTML | Messages jamais dans le HTML initial, page exclue des moteurs |
| Aperçu d'un lien collé | Sans objet | Seuls les liens Pédalons s'affichent en carte, avec les droits de qui lit. Le serveur ne visite aucun site externe |
| Alias de domaine d'une équipe | Session limitée | Seulement les conversations de cette équipe ; privé et général restent sur le site principal |

**Chiffrement.** AES-256-GCM, comme les jetons GPS, avec une clé dédiée et sa rotation. L'identifiant du message et celui de la conversation sont liés au texte chiffré : une ligne déplacée ailleurs devient illisible. Ce chiffrement ne protège pas d'une prise de contrôle du serveur, qui détient la clé. Les fichiers restent protégés par le contrôle d'accès seul.

**Savoir à qui on parle.** Le champ de saisie rappelle toujours qui peut lire : « Toute l'équipe peut lire » ou « 12 personnes peuvent lire ». Une erreur de destinataire est la fuite la plus probable.

**Preuves.** Une matrice de tests croise chaque type de conversation avec chaque rôle, dont : ancien membre, autre équipe, autre domaine, alias, application tierce, administration de la plateforme. Un test d'inventaire échoue si un nouvel endpoint de messagerie n'y figure pas.

## 5. Données

Six tables, et aucune ligne écrite par destinataire quand un message part. Une équipe de 300 membres et 100 sorties par an créerait sinon 30 000 lignes d'adhésion pour rien.

```sql
create table conversations (
  id             bigint primary key,           -- TSID
  domain_id      bigint not null,
  kind           varchar(16) not null,         -- CONTEXT, TEAM, PLATFORM, PRIVATE
  team_id        bigint,                       -- null : PLATFORM, PRIVATE
  team_entity_id bigint,                       -- sortie, voyage, étape
  ride_group_id  bigint,                       -- un groupe n'est pas une TeamEntity ; pas de clé étrangère
  title          varchar(80),
  read_policy    varchar(16) not null,         -- DOMAIN, TEAM, ORGANIZERS, ADMINS, REGISTERED, MEMBERS
  write_policy   varchar(16) not null,         -- READERS, ORGANIZERS, ADMINS, MANAGERS
  listed         boolean not null default true,
  state          varchar(12) not null,         -- OPEN, LOCKED, ARCHIVED
  natural_key    varchar(80),                  -- « entity:…:group:…:REGISTERED », « direct:petitId:grandId » ; null sinon
  first_seq      bigint not null default 1,    -- avance à la purge
  last_seq       bigint not null default 0,    -- numéro du dernier message
  last_rev       bigint not null default 0,    -- numéro du dernier changement
  last_message_at timestamptz, created_at timestamptz not null,
  unique (domain_id, natural_key)
);

create table messages (
  id              bigint primary key,
  conversation_id bigint not null,
  seq             bigint not null,             -- position, sans trou
  rev             bigint not null,             -- dernier changement
  author_id       bigint,                      -- null : ligne système
  client_id       uuid not null,               -- anti-doublon
  kind            varchar(12) not null,        -- TEXT, SYSTEM, ANNOUNCEMENT
  body            bytea,                       -- chiffré ; null une fois supprimé
  reply_to_seq    bigint,
  edited_at timestamptz, deleted_at timestamptz,
  moderation_hidden_at timestamptz, created_at timestamptz not null,
  unique (conversation_id, seq),
  unique (conversation_id, author_id, client_id)
);
create index idx_messages_rev on messages (conversation_id, rev);

create table conversation_members (            -- état personnel, pas un droit
  id bigint primary key,
  conversation_id bigint not null, user_id bigint not null,
  membership       varchar(12),                -- MEMBER, MANAGER, INVITED, REQUESTED ; null si l'audience est calculée
  last_read_seq    bigint not null default 0,
  visible_from_seq bigint not null default 1,
  notify_level     varchar(10),                -- ALL, MENTIONS, NONE ; null = défaut
  muted_until      timestamptz,
  unique (conversation_id, user_id)
);

-- message_attachments (image, fichier, GPX, carte de contenu)
-- message_mentions    (message_id, user_id)
-- message_reactions   (message_id, user_id, emoji)
```

- **`seq` numérote, `rev` synchronise.** Les deux avancent dans le même `UPDATE … RETURNING` sur la conversation. Ce verrou de ligne garantit que l'ordre des numéros est celui des validations, même avec plusieurs backends. Un TSID ne le garantit pas : un message validé en retard serait manqué.
- **Non lus = `last_seq − last_read_seq`.** Aucun comptage de lignes.
- **`conversation_members` ne donne un droit que si `read_policy` vaut `MEMBERS` ou `DOMAIN`.** Partout ailleurs c'est un marque-page.
- **La recherche reste possible malgré le chiffrement** : déchiffrer puis filtrer les messages d'une conversation. Elle vient dans un lot ultérieur, conversation par conversation.
- **Pas de partitionnement ni de moteur dédié** : le volume attendu reste modeste pour PostgreSQL. Le nombre de commentaires en production est à relever avant le lot 1 pour calibrer la reprise.

## 6. Livraison

Le flux SSE existant (`GET /api/me/changes`) suffit : un nouvel événement `message` y prévient qu'une conversation a changé. Les applications déjà installées l'ignorent.

```text
Léa ── texte + clientId ──► backend A ── seq 58, rev 91, message, NOTIFY ──► PostgreSQL
Léa ◄── envoyé ──────────── backend A ◄── validé ──────────────────────────── PostgreSQL
                                          PostgreSQL ── conversation, rev 91 ──► backend B
Tom ◄── signal sans texte ─ backend B
Tom ── sinceRev=88 ───────► backend B ── droits vérifiés, lecture en base
Tom ◄── les 3 changements ─ backend B
```

- **Un seul curseur par conversation.** `GET …/messages?sinceRev=88` rend tout ce qui a changé depuis : nouveaux messages, corrections, suppressions, réactions. Appliquer deux fois la même réponse ne change rien.
- **Démarrage à froid.** L'app lit la liste de ses conversations (`last_seq`, `last_rev`, non lus), compare à ce qu'elle a, et ne recharge que celle qui s'ouvre. Un push ouvre directement la conversation, sans dépendre de son contenu.
- **Après une coupure**, le même appel sert de rattrapage. Au-delà de 200 changements, le serveur répond `reset` et le client repart de la dernière page.
- **Sans SSE** (proxy, plafond de flux atteint), l'app relit la liste toutes les 30 secondes, écran visible seulement.
- **Envoi hors réseau.** Le message attend sur l'appareil et repart avec le même `clientId` : aucun doublon, même si la première réponse s'est perdue.
- **Lecture sur plusieurs appareils.** Lire sur le téléphone éteint la pastille du site, par le même flux.
- **Perte d'accès.** Le serveur répond 404 et le client efface sa copie locale.
- **Plusieurs backends.** Rien n'est gardé en mémoire d'un seul serveur, ce qui convient au projet d'un backend par serveur physique. `NOTIFY` prend un verrou global à la validation ; [DBOS mesure environ 2 900 écritures par seconde](https://dbos.dev/blog/postgres-listen-notify-scalability) avant qu'il ne bride. Le regroupement des signaux est le remède prévu si on s'en approche.

Présence en ligne et « en train d'écrire » sont écartés : ils coûtent un flux montant et en disent trop sur chacun.

## 7. Notifications et messages

La cloche dit ce qui s'est passé, les messages disent ce que quelqu'un a écrit. Un message ne crée jamais de ligne dans la boîte de notifications.

| Fait | Cloche | Conversation | Push |
| --- | --- | --- | --- |
| Sortie modifiée, annulée, rappel | Oui, inchangé | Ligne système dans la discussion de la sortie, sans push propre | Celui de la notification |
| Message ordinaire | Non | Oui | Selon le réglage de la conversation |
| Mention ou réponse | Non | Oui, mise en avant | Oui, sauf conversation coupée |
| Annonce de l'organisation aux inscrits | Oui | Oui, message mis en avant | Oui |
| Demande de message privé, invitation à un canal | Non | Rubrique « Demandes » | Invitation d'équipe seulement |
| Message signalé | Oui, pour qui modère | Non | Oui |

L'annonce est le seul pont entre les deux. Elle prolonge « Écrire aux personnes inscrites », livré le 24 décembre ; l'ouvrir d'un côté la marque lue de l'autre.

**Push par défaut**

| Conversation | Par défaut |
| --- | --- |
| Privé, canal sur invitation, groupe où l'on est inscrit | Tous les messages |
| Sortie ou voyage où l'on est inscrit, canal d'équipe ouvert | Mentions et réponses |
| Canal d'équipe en lecture seule | Tous les messages |
| Sortie où l'on n'est pas inscrit, canal général | Aucun |

- **Un push par conversation, pas par message.** Une file `(conversation, personne)` attend dix secondes, puis abandonne si le message a été lu entre-temps. Les messages suivants remplacent le push affiché : « 4 nouveaux messages ».
- **Le compteur ne compte que les conversations suivies** : privées, sur invitation, ou d'une sortie où l'on est inscrit. Les autres montrent un simple point.
- **Aucun type de notification ajouté pour les messages.** L'app installée ne sait pas afficher un type inconnu dans sa boîte de réception.
- **Aucun e-mail** pour les messages, même si le canal e-mail est un jour activé.

## 8. Fichiers et GPX

Un GPX déposé dans une conversation s'affiche comme un parcours : carte, distance, dénivelé, profil. L'analyse réutilise celle des outils GPX.

- **Deux règles des aperçus GPX changent quand l'aperçu vient d'un message.** Aujourd'hui, un aperçu est lisible par toute personne qui a le lien et disparaît après 30 jours. Rattaché à un message, il suit les droits et la durée de la conversation.
- **Actions sur la carte** : ouvrir en plein écran, télécharger, envoyer au compteur. L'organisation peut aussi l'ajouter aux parcours de l'équipe ou l'attribuer au groupe.
- **La détection se fait sur le contenu**, pas sur l'extension. Un GPX illisible reste un fichier joint, avec un avertissement.
- **Un GPX d'activité révèle souvent le domicile.** Les horodatages et capteurs sont déjà retirés à l'import ; un rappel s'affiche avant l'envoi dans un canal de plus de deux personnes.
- **Autres fichiers** : images et PDF, 20 Mo et 5 par message. Les images sont réencodées sans métadonnées, comme aujourd'hui. HTML, SVG et exécutables sont refusés, et tout fichier se télécharge au lieu de s'ouvrir dans le site.
- **Le fichier est envoyé avant le message.** Un envoi abandonné est nettoyé après 24 heures.
- **Une table à part**, `message_attachments` : la table `assets` impose une équipe, ce qu'un message privé n'a pas.

## 9. Écrans

La discussion se trouve là où l'on regarde déjà le contenu. La page Messages rassemble tout pour qui veut suivre plusieurs conversations. Les [maquettes du site et de l'application](https://claude.ai/artifact/JavgvQf4Zn6jzyUFHYDAYn) montrent les deux.

| Écran | Site | Application |
| --- | --- | --- |
| Sortie, voyage | La discussion est à droite du contenu et suit le groupe ou l'étape choisi en haut de page | Une carte montre le dernier message et ouvre la discussion en plein écran |
| Messages | Liste à gauche, conversation à droite | Liste, puis conversation |
| Accès | Icône à côté de la cloche | Icône à côté de la cloche ; pas de sixième onglet |
| Réglages d'une conversation | Menu « ⋯ » | Écran à part, avec qui peut lire, le push et le signalement |
| Nouveau canal | Formulaire : qui lit, qui écrit, et le nombre de personnes concernées | Même formulaire |

- **La liste se range par lieu** : mes sorties et voyages, chaque équipe, messages privés, Pédalons. Une sortie passée quitte la liste après 15 jours sans message et reste lisible depuis sa page.
- **Le champ de saisie dit toujours qui va lire** : « Lisible par le groupe B et l'organisation ». C'est la protection la plus simple contre le message envoyé au mauvais endroit.
- **Un groupe dont on ne fait pas partie** affiche une explication et le bouton pour le rejoindre, jamais un extrait ni un nombre de messages.
- **Sur un petit écran**, le site montre lui aussi la discussion en plein écran.
- **Karoo et Garmin** n'affichent pas les messages : écrire en roulant n'est pas souhaitable.

## 10. Réglages

Le réglage le plus strict l'emporte : la plateforme borne, l'équipe choisit, chaque membre décide pour soi.

| Qui | Où | Quoi |
| --- | --- | --- |
| Membre | Conversation, puis « ⋯ » | Tous les messages, mentions, aucun ; couper 1 h, 8 h ou jusqu'à réactivation |
| Membre | Profil, Messages | Qui peut m'écrire (mes équipes, tout le monde sur demande, personne) ; détail affiché dans le push ; heures calmes |
| Administration de l'équipe | Paramètres, page « Fonctions » | Messagerie active ; messages privés entre membres ; qui crée des canaux ; canaux de groupe automatiques ou à la demande ; fichiers autorisés |
| Administration de la plateforme | Administration | Coupure d'urgence globale ou par fonction ; canaux généraux ; plafonds (messages par minute, taille, conservation) |

- **La page « Fonctions » est celle de `WEB-414`**, décidée le 26 décembre et en cours de code. La messagerie s'y ajoute comme une ligne de plus.
- **Couper la messagerie d'une équipe** masque les conversations sans les effacer. La réactiver les rend.
- **Messages privés coupés par l'équipe** : cette équipe n'ouvre plus le droit de s'écrire. Deux personnes qui partagent une autre équipe le gardent.
- **Les offres Essentielle et Illimitée ne diffèrent pas sur les messages.** Seul le volume de fichiers pourrait un jour les distinguer.

## 11. Modération et conservation

Oui, la modération est nécessaire dès le premier lot : les règles d'Apple sur les contenus de membres l'exigent, et le signalement, le blocage et le filtre de termes existent déjà.

- **Signaler un message** copie son texte et les cinq messages précédents, ce que l'écran annonce avant l'envoi. C'est la seule façon pour qui modère de lire un échange privé.
- **Qui traite** : l'organisation de l'équipe pour ses canaux et sorties ; la plateforme pour le privé, le général et les canaux masqués.
- **Trois signalements** masquent le message, comme pour les commentaires. `MOD-7` (un second signalement perdu) est à corriger avant.
- **Bloquer quelqu'un** ferme l'échange privé et replie ses messages ailleurs. La personne bloquée n'en est jamais informée.
- **Outils d'organisation** : supprimer un message, fermer un canal, suspendre une personne d'un canal pour un temps. Un message supprimé laisse « Message supprimé ».
- **Corriger** son message pendant 15 minutes, avec la mention « modifié » ; le supprimer à tout moment.
- **Anti-abus** : 20 messages par minute et 10 nouveaux échanges privés par jour et par personne. Une demande hors équipe se limite à un message, sans lien ni fichier.
- **Conservation** : canal de sortie en lecture seule 30 jours après l'arrivée, puis effacé avec les autres messages de plus de 24 mois. Une équipe peut raccourcir ce délai.
- **Compte supprimé** : ses messages sont vidés et signés « Ancien membre ». L'export personnel contient ses propres messages, pas ceux des autres.
- **Obligations** : le règlement européen sur les services numériques demande un mécanisme de signalement et une décision motivée, [même à une micro-entreprise qui héberge](https://concurrence.public.lu/dam-assets/fr/publications/documents-information/digital-services-act/guide-dsa-micro-et-petites-entreprises.pdf). CGU, politique de confidentialité et fiches des stores sont à mettre à jour (`LEGAL-36`), et le secret des correspondances privées à faire relire par un juriste.

## 12. Commentaires

La discussion remplace les commentaires des sorties, voyages et étapes, équipe par équipe, quand la messagerie y est activée. Les parcours et publications gardent les leurs.

1. **Reprise.** À l'activation, chaque commentaire devient un message, avec sa date et son auteur. Une réponse devient une réponse citée. Les abonnés ne reçoivent aucun push.
2. **Compatibilité.** Les applications installées et le serveur MCP continuent d'appeler l'API des commentaires. Elle lit et écrit alors dans la conversation de la sortie, sans jamais montrer le canal d'un groupe.
3. **Webhook des commentaires.** Il s'arrête pour une équipe qui active la messagerie. Au 22 décembre, aucune équipe ne l'avait réglé en production.
4. **Retrait.** La façade disparaît quand la version minimale de l'app sait afficher une conversation.

Le retour en arrière reste possible pendant le pilote : les commentaires d'origine sont conservés, et les messages écrits depuis sont recopiés en commentaires.

## 13. Points absents de la demande

**À traiter dans les lots**

- **L'annuaire est fermé par défaut.** « Nouveau message » ne doit pas devenir un moyen de lister les membres. On écrit à quelqu'un depuis un endroit où son nom est déjà visible, ou depuis l'annuaire s'il est ouvert.
- **Des mineurs de 16 et 17 ans** peuvent avoir un compte. Une équipe doit pouvoir couper les messages privés. À titre de repère, [Strava ferme sa messagerie de club aux moins de 18 ans](https://support.strava.com/en-us/articles/15401541-club-messages).
- **La vie de la sortie** : dupliquée, annulée, supprimée, restaurée, groupe retiré. Chaque cas a sa règle plus haut ; une sortie dupliquée ne reprend aucun message.
- **L'effacement** : compte supprimé, équipe supprimée, export des données.
- **L'accessibilité** : nouveaux messages annoncés sans couper la lecture, saisie au clavier, agrandissement du texte.
- **La preuve formelle** : `seq`, `rev` et la reprise après coupure se prêtent à un modèle TLA+, comme ceux d'octobre.

**À forte valeur, peu coûteux une fois la brique posée**

- **Réponses rapides le jour J** : « Je pars », « 5 min de retard », « Je vous rejoins au regroupement ».
- **Lignes système** : départ avancé, parcours changé, nouvelle personne dans le groupe.
- **Partager un contenu Pédalons** en carte vivante : sortie, parcours, montée, avec les droits de qui lit.
- **Du message au parcours** : un GPX proposé en discussion devient le parcours du groupe en un geste.
- **Sondage court** : « 8 h ou 9 h ? », « Café avant ou après ? ».
- **Message épinglé**, un par conversation : lieu précis, code du portail, numéro du gîte.
- **Petites annonces** : répondre par message privé plutôt que par e-mail, qui révèle aujourd'hui l'adresse de la personne qui écrit.

**Écarté**

- Messages vocaux, vidéo et appels : coût de stockage et de modération, et le marché les couvre déjà.
- Position en direct : la politique de confidentialité promet de ne pas suivre les déplacements.
- Accusé de lecture nominatif : le nombre de lectures d'une annonce suffit à l'organisation.
- Un moteur externe (Matrix, Mattermost, service hébergé) : il faudrait y recopier les droits d'équipe, de groupe et de domaine, donc accepter des écarts.

## 14. Lots de réalisation

Le lot 1 suffit à un pilote. Chaque lot est livrable seul, site et app ensemble.

| Lot | Ledger | Contenu | Taille | Dépend de |
| --- | --- | --- | --- | --- |
| 0 | `MSG-1` | Tables, contrôle d'accès, chiffrement, curseurs, modèle TLA+, matrice de tests ; rien de visible | L | D2, D4 |
| 1 | `MSG-2` | Discussion d'une sortie et canal de groupe, liste des messages, non lus, SSE, push, signalement, reprise des commentaires, équipe pilote | L | 0, `MOD-7`, D1, D3, D5 |
| 2 | `MSG-3` | Voyages et étapes, annonces, lignes système, réponses rapides | M | 1 |
| 3 | `MSG-4` | Images, fichiers, GPX avec carte, partage d'un contenu | L | 1 |
| 4 | `MSG-5` | Canaux d'équipe (ouvert, sur invitation, lecture seule), mentions, réactions, épingle, réglages d'équipe | L | 1, `WEB-414` |
| 5 | `MSG-6` | Messages privés entre membres, réglages du membre, réponse aux annonces | M | 4, D6 |
| 6 | `MSG-7` | Canaux généraux, demandes entre équipes, outils de la plateforme | M | 5, D7 |
| 7 | `MSG-8` | Recherche, sondages, aperçu du texte dans le push construit sur l'appareil | M | 1 |

Le lot 7 rend l'aperçu sans passer le texte par Google ni Apple : le push réveille l'app, qui lit le message avec ses droits. Il rouvre `NOTIF-6`, écarté faute d'usage.

Les tables et colonnes s'ajoutent sans toucher à l'existant : l'ancienne version du backend continue de tourner pendant un déploiement progressif.

## 15. À régler pendant les lots

Relevé en écrivant ce plan ; aucun de ces points ne remet en cause une décision.

- **Lignes système et non lus** (lot 2) : une ligne système prend un `seq`, donc `last_seq − last_read_seq` la compterait. Elle ne doit ni allumer la pastille ni déclencher de push. Envoyer un message avance son propre `last_read_seq`.
- **Sans mentions avant le lot 4**, « Mentions et réponses » ne vaut que pour les réponses au lot 1.
- **Le lot 1 ne reprend que les commentaires des sorties.** Voyages et étapes gardent les leurs jusqu'au lot 2 ; ceux d'une étape vont dans la discussion de cette étape, ouverte à toute l'équipe comme aujourd'hui.
- **Façade des commentaires** : le commentaire garde un identifiant stable après la reprise, car une app installée peut répondre à un commentaire ou le supprimer par son ancien identifiant.
- **Pendant le pilote, les commentaires d'origine restent en clair** en base, pour permettre le retour en arrière. Les effacer fait partie de la fin du pilote.
- **Clé de chiffrement** : à sauvegarder hors de la base et à inscrire dans la procédure de restauration de `docs/OPERATIONS.md`. Une base restaurée sans sa clé rend les messages illisibles.
- **Déploiement progressif** : tables et code d'abord, activation dans une version suivante. L'ancien backend écrirait sinon un commentaire dans une équipe déjà passée aux messages.
- **Épingle, sondage, lectures d'une annonce** : absents du schéma ci-dessus, ajoutés par leur lot.
- **Textes légaux** (`LEGAL-36`) : avant d'ouvrir au-delà de l'équipe pilote.

## 16. Sources

**Code relu** au commit `b38f308` : `ChangeHub`, `ContentChanges`, `ChangeListener` (SSE), `CommentService`, `CommentAccessChecker`, `NotificationDispatchService`, `PushNotificationSender`, `NotificationType`, `ReportService`, `GpxPreview`, `AssetAccessChecker`, `TokenEncryptionService`, `AccountErasureService` ; ledger `API-243`, `NOTIF-6`, `NOTIF-7`, `NOTIF-23`, `NOTIF-33`, `NOTIF-34`, `MOD-7`, `WEB-414`.

**Marché**

| Produit | Ce que la conception en retient |
| --- | --- |
| [Strava, messages de club](https://support.strava.com/en-us/articles/15401541-club-messages) | Canaux par sujet, « membres » ou « administration » pour écrire, canal d'annonces, sondages, message épinglé. Aucun canal sur invitation |
| [SportEasy](https://sporteasy.zendesk.com/hc/en-gb/articles/360013955980-Messages-direct-messages-event-thread-etc-) | Une discussion créée avec chaque événement, ouverte à toute l'équipe, archivée après 15 jours sans message. Impossible de la limiter aux personnes retenues |
| [Spond](https://www.spond.com/news-and-blog/grassroots-team-app-with-built-in-messaging/) | L'administration choisit qui peut écrire ; surveillance parentale pour les mineurs |

Le canal de groupe réservé aux inscrits et la discussion liée au parcours sont ce que ces trois produits n'offrent pas dans les pages consultées.
