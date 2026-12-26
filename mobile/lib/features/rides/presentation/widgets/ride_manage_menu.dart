import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../keys.dart';
import '../../../moderation/presentation/moderation_menu.dart';
import '../../../profile/presentation/widgets/confirm_sheet.dart';
import '../../../visibility/domain/incompatible_visibility.dart';
import '../../../visibility/presentation/visibility_refusal.dart';
import '../../data/ride_repository.dart';
import '../../providers/ride_changes.dart';
import '../../providers/ride_detail_provider.dart';
import '../../domain/ride_removal.dart';
import 'ride_cancel_reach.dart';
import 'ride_message_sheet.dart';
import 'ride_removal_confirm.dart';

/// Les gestes d'un organisateur sur une sortie, selon son statut — ceux du
/// menu de la fiche au site (`RideDetailPage`) : publier un brouillon,
/// dépublier ou annuler une sortie publiée, rétablir une sortie annulée,
/// supprimer, restaurer une sortie supprimée (ledger `MOB-80`).
enum RideManageAction {
  publish,
  message,
  unpublish,
  cancel,
  reinstate,
  delete,
  restore,
  purge,
  report,
}

/// Les gestes offerts pour [ride], dans l'ordre du menu. Une sortie
/// supprimée n'offre que sa restauration ou sa suppression définitive.
///
/// Chaque geste suit le droit que le backend calcule pour **cette** sortie
/// (`permissions`, docs/LEDGER_*.md MOB-137) : changer le statut demande
/// `canEdit`, supprimer et restaurer `canDelete`. Écrire aux personnes
/// inscrites (ledger `NOTIF-33`) demande `canEdit`, et quelqu'un d'inscrit à
/// un groupe pas encore parti d'une sortie publiée. Signaler suit `canReport` : jamais
/// sur sa propre sortie ni son propre voyage (ledger `API-256`).
List<RideManageAction> rideManageActions(RideDto ride) {
  final bool edit = ride.permissions.canEdit;
  final bool delete = ride.permissions.canDelete;
  if (ride.deleted) {
    return <RideManageAction>[
      if (delete) ...<RideManageAction>[
        RideManageAction.restore,
        RideManageAction.purge,
      ],
    ];
  }
  return <RideManageAction>[
    if (edit && ride.status == Status.draft.json) RideManageAction.publish,
    if (edit && rideRegisteredToWarn(ride) > 0) RideManageAction.message,
    if (edit && ride.status == Status.published.json) ...<RideManageAction>[
      RideManageAction.unpublish,
      RideManageAction.cancel,
    ],
    if (edit && ride.status == Status.cancelled.json)
      RideManageAction.reinstate,
    if (delete) RideManageAction.delete,
    if (ride.permissions.canReport == true) RideManageAction.report,
  ];
}

/// Le menu « Gérer la sortie » a-t-il un geste de gestion à offrir ? Sinon
/// la fiche n'ouvre que le signalement.
bool rideHasManageActions(RideDto ride) =>
    ride.permissions.canEdit || ride.permissions.canDelete;

/// Ouvre le menu « Gérer la sortie » et exécute le geste choisi.
Future<void> showRideManageMenu(
  BuildContext context,
  WidgetRef ref,
  RideDto ride,
) async {
  final RideManageAction? action = await PdlSheet.show<RideManageAction>(
    context: context,
    builder: (BuildContext sheetContext) => PdlSheet(
      title: 'rides.manage.menuTitle'.tr(),
      bodyPadding: EdgeInsets.zero,
      footer: const SafeArea(top: false, child: SizedBox(height: 8)),
      children: <Widget>[
        for (final RideManageAction a in rideManageActions(ride))
          PdlSettingRow(
            key: _key(a),
            icon: _icon(a),
            title: 'rides.manage.${_label(a)}'.tr(),
            destructive:
                a == RideManageAction.delete || a == RideManageAction.purge,
            trailing: const SizedBox.shrink(),
            onTap: () => Navigator.of(sheetContext).pop(a),
          ),
      ],
    ),
  );
  if (action == null || !context.mounted) return;
  await runRideManageAction(context, ref, ride, action);
}

/// Exécute [action] sur [ride] : confirmation d'abord pour ce qui retire la
/// sortie aux membres, puis l'appel, l'invalidation des vues, le message.
Future<void> runRideManageAction(
  BuildContext context,
  WidgetRef ref,
  RideDto ride,
  RideManageAction action,
) async {
  if (action == RideManageAction.report) {
    await showDetailModerationMenu(
      context,
      subject: ModerationSubject(
        teamSlug: ride.team.slug,
        type: ReportTargetType.ride,
        id: ride.id,
        teamName: ride.team.name,
      ),
    );
    return;
  }

  if (action == RideManageAction.message) {
    final ScaffoldMessengerState? messenger = ScaffoldMessenger.maybeOf(
      context,
    );
    final int? count = await showRideMessageSheet(context, ride: ride);
    if (count != null) {
      messenger?.showSnackBar(
        SnackBar(content: Text('rides.message.sent'.plural(count))),
      );
    }
    return;
  }

  final ({String title, String message})? confirm = switch (action) {
    RideManageAction.unpublish => (
      title: 'rides.manage.unpublishTitle'.tr(),
      message: 'rides.manage.unpublishMessage'.tr(),
    ),
    RideManageAction.cancel => (
      title: 'rides.manage.cancelTitle'.tr(),
      message: 'rides.manage.cancelMessage'.tr(),
    ),
    RideManageAction.delete => (
      title: 'rides.manage.deleteTitle'.tr(),
      message: 'rides.manage.deleteMessage'.tr(),
    ),
    RideManageAction.purge => (
      title: 'rides.manage.purgeTitle'.tr(),
      message: 'rides.manage.purgeMessage'.tr(),
    ),
    _ => null,
  };
  // Supprimer ou dépublier peut finir en annulation, choisie à la place dans
  // la confirmation (docs/LEDGER_*.md NOTIF-32).
  RideManageAction effective = action;
  if (action == RideManageAction.delete ||
      action == RideManageAction.unpublish) {
    final ConfirmChoice choice = await confirmRideRemoval(
      context,
      title: confirm!.title,
      message: confirm.message,
      confirmLabel: 'rides.manage.${_label(action)}'.tr(),
      registered: rideRegisteredToWarn(ride),
      canCancel: ride.permissions.canEdit,
    );
    if (choice == ConfirmChoice.keep || !context.mounted) return;
    if (choice == ConfirmChoice.alternative) {
      effective = RideManageAction.cancel;
    }
  } else if (confirm != null) {
    final bool ok = await confirmDestructive(
      context,
      title: confirm.title,
      message: confirm.message,
      confirmLabel: 'rides.manage.${_label(action)}'.tr(),
      // « Annuler » à côté de « Annuler … » : le bouton qui ferme dit ce
      // qu'il garde (docs/LEDGER_*.md MOB-206).
      cancelLabel: action == RideManageAction.cancel
          ? 'rides.manage.cancelKeep'.tr()
          : null,
      // Combien de personnes recevront l'annulation, et de quoi prévenir les
      // autres (ledger `NOTIF-34`) — seulement s'il y a quelqu'un à prévenir.
      details:
          action == RideManageAction.cancel && rideRegisteredToWarn(ride) > 0
          ? RideCancelReach(ride: ride)
          : null,
    );
    if (!ok || !context.mounted) return;
  }

  final RideRepository repo = ref.read(rideRepositoryProvider);
  final String team = ride.team.slug;
  final ScaffoldMessengerState? messenger = ScaffoldMessenger.maybeOf(context);
  final GoRouter router = GoRouter.of(context);
  try {
    switch (effective) {
      case RideManageAction.publish:
        await repo.changeStatus(team, ride.slug, Status.published);
      case RideManageAction.unpublish:
        await repo.changeStatus(team, ride.slug, Status.draft);
      case RideManageAction.cancel:
        await repo.changeStatus(team, ride.slug, Status.cancelled);
      // En brouillon, comme au site : on relit avant de publier de nouveau
      // (docs/LEDGER_*.md MOB-278).
      case RideManageAction.reinstate:
        await repo.changeStatus(team, ride.slug, Status.draft);
      case RideManageAction.delete:
        await repo.deleteRide(team, ride.slug);
      case RideManageAction.restore:
        await repo.undeleteRide(team, ride.slug);
      case RideManageAction.purge:
        await repo.purgeRide(team, ride.slug);
      case RideManageAction.message:
      case RideManageAction.report:
        return;
    }
  } catch (error, stackTrace) {
    // Restaurer une sortie visible hors de l'équipe dont des parcours sont
    // passés en « Équipe » entre-temps : refusé avec leur liste, sans
    // alignement possible (pas de corps de requête, plan §4.4). La feuille
    // le dit, pas le message générique. Un refus sans liste garde le message,
    // qui nomme le code (`errors.api.INCOMPATIBLE_VISIBILITY`).
    final IncompatibleVisibility? incompatible = incompatibleVisibilityOf(
      error,
    );
    if (incompatible != null &&
        incompatible.routes.isNotEmpty &&
        context.mounted) {
      await showRestoreRefusal(
        context,
        teamSlug: team,
        kind: AlignedKind.ride,
        routes: incompatible.routes,
      );
      return;
    }
    messenger?.showSnackBar(
      SnackBar(content: Text(getErrorMessage(error, stackTrace))),
    );
    return;
  }

  notifyRideChanged(
    ref,
    rideKey: RideKey(teamSlug: team, rideSlug: ride.slug),
  );
  messenger?.showSnackBar(
    SnackBar(content: Text('rides.manage.${_done(effective)}'.tr())),
  );
  if (effective == RideManageAction.delete ||
      effective == RideManageAction.purge) {
    // La fiche d'une sortie supprimée n'a plus lieu d'être ouverte : retour
    // à ce qui était dessous, sinon à l'Agenda de l'équipe (comme au site).
    if (router.canPop()) {
      router.pop();
    } else {
      router.go(Paths.teamAgenda(team));
    }
  }
}

String _label(RideManageAction a) => switch (a) {
  RideManageAction.publish => 'publish',
  RideManageAction.message => 'message',
  RideManageAction.unpublish => 'unpublish',
  RideManageAction.cancel => 'cancel',
  RideManageAction.reinstate => 'reinstate',
  RideManageAction.delete => 'delete',
  RideManageAction.restore => 'restore',
  RideManageAction.purge => 'purge',
  RideManageAction.report => 'report',
};

String _done(RideManageAction a) => switch (a) {
  RideManageAction.publish => 'published',
  RideManageAction.message => 'message',
  RideManageAction.unpublish => 'unpublished',
  RideManageAction.cancel => 'cancelled',
  RideManageAction.reinstate => 'reinstated',
  RideManageAction.delete => 'deleted',
  RideManageAction.restore => 'restored',
  RideManageAction.purge => 'purged',
  RideManageAction.report => 'report',
};

IconData _icon(RideManageAction a) => switch (a) {
  RideManageAction.publish => PdlIcons.publish,
  RideManageAction.message => PdlIcons.comment,
  RideManageAction.unpublish => PdlIcons.unpublish,
  RideManageAction.cancel => PdlIcons.cancelled,
  RideManageAction.reinstate => PdlIcons.refresh,
  RideManageAction.delete => PdlIcons.delete,
  RideManageAction.restore => PdlIcons.restore,
  RideManageAction.purge => PdlIcons.deleteForever,
  RideManageAction.report => PdlIcons.report,
};

Key _key(RideManageAction a) => switch (a) {
  RideManageAction.publish => keys.rideManage.publish,
  RideManageAction.message => keys.rideManage.message,
  RideManageAction.unpublish => keys.rideManage.unpublish,
  RideManageAction.cancel => keys.rideManage.cancel,
  RideManageAction.reinstate => keys.rideManage.reinstate,
  RideManageAction.delete => keys.rideManage.delete,
  RideManageAction.restore => keys.rideManage.restore,
  RideManageAction.purge => keys.rideManage.purge,
  RideManageAction.report => keys.rideManage.report,
};
