import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../api/generated/export.dart';
import '../../../config/paths.dart';
import '../../../core/theme/pdl_icons.dart';
import '../../../core/utils/formatters.dart';

/// Ce qu'une notification dit, montre, et où elle mène.
///
/// L'API ne transporte **aucun texte rendu** (`docs/plans/archive/2026-09-18-notifications.md`
/// §3) : une notification est un type et des champs structurés, et c'est le
/// client qui la formule dans la langue du lecteur — même principe que les
/// `ErrorCode`. Le libellé, l'icône et la destination vivent donc ici, et pas
/// sur le serveur.
extension NotificationDisplay on NotificationDto {
  NotificationType get typeEnum => NotificationType.fromJson(type);

  NotificationSubjectType get subjectTypeEnum =>
      NotificationSubjectType.fromJson(subjectType);

  /// Non lue au sens de la pastille et du filtre « Non lues » : ni ouverte, ni
  /// **expirée** (docs/LEDGER_*.md NOTIF-17).
  ///
  /// Une notification datée dont le rendez-vous est passé ne compte plus,
  /// qu'on l'ait ouverte ou non. Le serveur le décide (`expired`, calculé à la
  /// réponse) et met déjà `read` à `true` dans ce cas ; on lit tout de même les
  /// deux champs plutôt que de recalculer l'expiration avec l'horloge du
  /// téléphone, qui peut avancer ou retarder.
  bool get isUnread => !read && !expired;

  /// La phrase affichée en titre.
  ///
  /// `actorName` manque pour une publication programmée (aucun acteur humain) :
  /// l'équipe prend alors sa place, plutôt que de laisser un trou dans la
  /// phrase.
  ///
  /// Une modification de sortie dit **ce qui** a changé : « une sortie a été
  /// modifiée » obligerait à l'ouvrir pour savoir s'il faut se lever plus tôt
  /// ou aller ailleurs.
  String title() {
    final String key = switch (joinChange) {
      NotificationChange.joinRequested => 'notifications.join.requested',
      NotificationChange.joinAccepted => 'notifications.join.accepted',
      NotificationChange.joinDeclined => 'notifications.join.declined',
      _ =>
        typeEnum == NotificationType.rideUpdated
            ? 'notifications.rideUpdated.${_rideUpdatedVariant()}'
            : 'notifications.type.$type',
    };
    return key.tr(
      namedArgs: <String, String>{
        'actor': actorName ?? teamName,
        'team': teamName,
      },
    );
  }

  /// La variante du titre d'une modification, selon `changes`. Une liste vide
  /// ou faite de changements qu'une version plus ancienne ne connaît pas
  /// retombe sur la phrase générique plutôt que de ne rien dire.
  String _rideUpdatedVariant() {
    // Un message n'est pas une modification : seul dans `changes`, il passe
    // avant tout.
    if (isRideMessage) return 'message';
    // La sortie a de nouveau lieu (docs/LEDGER_*.md NOTIF-32) : avant tout
    // autre changement.
    if (_isReinstatement) return 'reinstated';
    final bool date = changes.contains(NotificationChange.dateTime);
    final bool place = changes.contains(NotificationChange.startPlace);
    // Le parcours du groupe arrive : seul, il est la nouvelle ; avec une date
    // ou un lieu, ceux-ci priment (la phrase dit ce qui change le plus).
    final bool route = changes.contains(NotificationChange.route);
    // Un parcours remplacé par un autre (docs/LEDGER_*.md NOTIF-31), de même.
    final bool routeChanged = changes.contains(NotificationChange.routeChanged);
    if (routeChanged && !date && !place) return 'routeChanged';
    if (route && !date && !place) return 'route';
    if (date && place) return 'both';
    if (date) return 'dateTime';
    if (place) return 'startPlace';
    return 'other';
  }

  /// Un message écrit aux personnes inscrites à une sortie (ledger
  /// `NOTIF-33`) : porté par le type d'une modification, le texte en
  /// [excerpt].
  bool get isRideMessage =>
      typeEnum == NotificationType.rideUpdated &&
      changes.contains(NotificationChange.message);

  /// Une demande pour rejoindre une équipe, ou sa réponse (ledger
  /// `API-341`) : portées par le type d'une invitation. `null` pour une
  /// invitation ordinaire, ou un changement que l'app ne connaît pas.
  NotificationChange? get joinChange {
    if (typeEnum != NotificationType.teamInvitation) return null;
    for (final NotificationChange change in const <NotificationChange>[
      NotificationChange.joinRequested,
      NotificationChange.joinAccepted,
      NotificationChange.joinDeclined,
    ]) {
      if (changes.contains(change)) return change;
    }
    return null;
  }

  /// Une sortie qui a de nouveau lieu : une modification par son type, mais une
  /// bonne nouvelle, qui ne se lit ni comme une retouche ni comme une
  /// annulation.
  bool get _isReinstatement =>
      typeEnum == NotificationType.rideUpdated &&
      changes.contains(NotificationChange.reinstated);

  /// La date du sujet, quand elle dit quelque chose : « Départ : samedi 11
  /// octobre à 08:00 » pour un rappel, « Nouvelle date : … » pour une sortie
  /// qui en change ; `null` sinon.
  ///
  /// `subjectDateTime` est un **rendez-vous** figé à l'envoi : il se lit dans
  /// le fuseau du sujet (`subjectTimezone`), avec la mention « heure de Tokyo
  /// (ven. 01:00 chez vous) » quand son décalage diffère de celui du lecteur
  /// (docs/LEDGER_*.md API-60). Une notification envoyée avant que le serveur
  /// ne fige ce fuseau n'en porte pas : elle se lit alors chez le lecteur, sans
  /// mention. `createdAt`, lui, reste un horodatage.
  String? subjectDateLine() {
    final String? iso = subjectDateTime;
    if (iso == null) return null;
    final String key;
    if (typeEnum == NotificationType.rideReminder || _isReinstatement) {
      key = 'notifications.startsAt';
    } else if (typeEnum == NotificationType.rideUpdated &&
        changes.contains(NotificationChange.dateTime)) {
      key = 'notifications.newDate';
    } else {
      return null;
    }
    final DateTime? at = DateTime.tryParse(iso);
    if (at == null) return null;
    return key.tr(
      namedArgs: <String, String>{
        'date': AppFormatters.formatRendezvous(at, subjectTimezone),
      },
    );
  }

  /// La ligne sous le sujet, ou `null` s'il n'y a rien à ajouter.
  ///
  /// L'`excerpt` est une citation — le commentaire — sauf pour une
  /// inscription ou un groupe retiré, où il porte le nom du groupe : le citer
  /// en italique tel quel le ferait passer pour un message.
  String? detail() {
    final String? text = excerpt;
    if (text == null || text.isEmpty) return null;
    if (_namesAGroup) {
      return 'notifications.joinedGroup'.tr(
        namedArgs: <String, String>{'group': text},
      );
    }
    return text;
  }

  /// `true` quand [detail] est une citation, rendue en italique.
  bool get detailIsQuote => !_namesAGroup;

  bool get _namesAGroup =>
      typeEnum == NotificationType.rideJoined ||
      typeEnum == NotificationType.rideGroupRemoved;

  /// L'icône du type. Une annulation se lit comme une annulation d'un coup
  /// d'œil, quel que soit le sujet.
  IconData icon() => switch (typeEnum) {
    NotificationType.rideUpdated when isRideMessage => PdlIcons.comment,
    NotificationType.rideUpdated when _isReinstatement => PdlIcons.reinstated,
    NotificationType.ridePublished => PdlIcons.ride,
    NotificationType.rideCancelled => PdlIcons.cancelled,
    NotificationType.tripPublished => PdlIcons.trip,
    NotificationType.tripCancelled => PdlIcons.cancelled,
    NotificationType.postPublished => PdlIcons.post,
    NotificationType.commentReply => PdlIcons.comment,
    NotificationType.rideReminder => PdlIcons.reminder,
    NotificationType.rideUpdated => PdlIcons.edit,
    NotificationType.rideGroupRemoved => PdlIcons.personRemove,
    NotificationType.rideJoined => PdlIcons.personAdd,
    NotificationType.commentOnMyPublication => PdlIcons.comment,
    NotificationType.teamInvitation => switch (joinChange) {
      NotificationChange.joinRequested => PdlIcons.personAdd,
      NotificationChange.joinDeclined => PdlIcons.notifications,
      _ => PdlIcons.invitation,
    },
    NotificationType.contentReported => PdlIcons.report,
    NotificationType.$unknown => PdlIcons.notifications,
  };

  /// L'écran que la notification ouvre, déduit du **sujet** et jamais du type :
  /// un type de plus sur un sujet existant n'a donc rien à ajouter ici.
  ///
  /// `null` pour un sujet qu'une version plus ancienne de l'app ne connaît pas
  /// — la ligne reste lisible, elle n'est simplement pas cliquable, ce qui vaut
  /// mieux qu'un `go` vers une route inexistante.
  String? path() => switch (subjectTypeEnum) {
    NotificationSubjectType.ride => Paths.ride(teamSlug, subjectSlug),
    // Un commentaire d'étape vit dans le fil de l'étape, que la vue du voyage
    // ne montre pas (docs/LEDGER_*.md MOB-273).
    NotificationSubjectType.trip => switch (stageSlug) {
      final String stage => Paths.stage(teamSlug, subjectSlug, stage),
      null => Paths.trip(teamSlug, subjectSlug),
    },
    NotificationSubjectType.post => Paths.post(teamSlug, subjectSlug),
    NotificationSubjectType.route => Paths.route(teamSlug, subjectSlug),
    // Une annulation portée par l'équipe est une sortie supprimée ou
    // dépubliée, dont la page n'existe plus : l'agenda (ledger `NOTIF-32`).
    NotificationSubjectType.team
        when typeEnum == NotificationType.rideCancelled =>
      Paths.teamAgenda(teamSlug),
    // Une demande d'adhésion se décide en tête de « Membres » ; sa réponse
    // ouvre l'équipe (ledger `API-341`).
    NotificationSubjectType.team
        when joinChange == NotificationChange.joinRequested =>
      Paths.teamAdminMembers(teamSlug),
    NotificationSubjectType.team when joinChange != null => Paths.team(
      teamSlug,
    ),
    // Une invitation mène à la liste des équipes : c'est là que les
    // invitations en attente s'acceptent, et la page de l'équipe elle-même
    // peut être fermée à qui n'en est pas encore membre.
    NotificationSubjectType.team => Paths.teams(),
    // Un signalement se décide dans la file de l'équipe, un écran de l'app
    // depuis `MOB-168` : c'est aussi le lien que le serveur met dans le push.
    NotificationSubjectType.report => Paths.teamAdminReports(teamSlug),
    NotificationSubjectType.$unknown => null,
  };
}
