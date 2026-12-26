import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../keys.dart';
import '../../providers/roll_call_controller.dart';

/// Ce que le pointage a à dire de ces groupes : coches en attente, coches
/// perdues, personnes parties (ledger `API-348`). Vide sans rien à dire.
class RollCallNotices extends ConsumerWidget {
  const RollCallNotices({super.key, required this.groupIds});

  final Iterable<String> groupIds;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final RollCallState state = ref.watch(rollCallProvider);
    final RollCallController controller = ref.read(rollCallProvider.notifier);
    final int pending = state.pendingIn(groupIds);
    final List<RollCallGroupState> groups = <RollCallGroupState>[
      for (final String id in groupIds) state.group(id),
    ];
    final int lost = groups.fold(
      0,
      (int n, RollCallGroupState g) => n + g.lost,
    );
    final String? reason = groups
        .map((RollCallGroupState g) => g.lostReason)
        .nonNulls
        .firstOrNull;
    final List<String> gone = <String>[
      for (final RollCallGroupState g in groups) ...g.gone,
    ];

    final List<Widget> banners = <Widget>[
      if (pending > 0)
        PdlBanner(
          key: keys.rollCall.pending,
          tone: PdlBannerTone.warn,
          message: <String>[
            'rides.rollCall.pending'.plural(pending),
            if (!state.persisted) 'rides.rollCall.memoryOnly'.tr(),
          ].join(' '),
          action: PdlButton(
            key: keys.rollCall.sendNow,
            label: 'rides.rollCall.sendNow'.tr(),
            variant: PdlButtonVariant.text,
            size: PdlButtonSize.sm,
            onPressed: () {
              for (final String id in groupIds) {
                unawaited(controller.flush(id));
              }
            },
          ),
        ),
      if (lost > 0 || gone.isNotEmpty)
        PdlBanner(
          key: keys.rollCall.lost,
          tone: PdlBannerTone.danger,
          message: <String>[
            if (lost > 0) 'rides.rollCall.lost'.plural(lost),
            ?reason,
            for (final String name in gone)
              'rides.rollCall.gone'.tr(
                namedArgs: <String, String>{'name': name},
              ),
          ].join(' '),
          onDismiss: () => controller.dismissLost(groupIds),
          dismissSemanticLabel: 'common.close'.tr(),
        ),
    ];
    if (banners.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        PdlSpacing.section,
        0,
        PdlSpacing.section,
        PdlSpacing.section,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        spacing: PdlSpacing.chipGap,
        children: banners,
      ),
    );
  }
}

/// Les messages du pointage sur la page d'une sortie ; l'ouvrir renvoie ce qui
/// attend.
class RideRollCallBanner extends ConsumerStatefulWidget {
  const RideRollCallBanner({super.key, required this.ride});

  final RideDto ride;

  @override
  ConsumerState<RideRollCallBanner> createState() => _RideRollCallBannerState();
}

class _RideRollCallBannerState extends ConsumerState<RideRollCallBanner> {
  List<String> get _groupIds => <String>[
    for (final RideGroupDto g in widget.ride.groups) g.id,
  ];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      unawaited(
        ref
            .read(rollCallProvider.notifier)
            .openRide(widget.ride.team.slug, widget.ride.slug, _groupIds),
      );
    });
  }

  @override
  Widget build(BuildContext context) => RollCallNotices(groupIds: _groupIds);
}
