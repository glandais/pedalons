import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../data/roll_call_queue.dart';
import '../../providers/roll_call_controller.dart';

/// Le pointage au niveau de l'app (ledger `API-348`) : tant qu'elle vit, le
/// contrôleur existe — ce qui attend part dès la connexion —, les files
/// périmées de tous les comptes sont purgées, et des coches perdues se disent
/// quel que soit l'écran, jusqu'à ce qu'on l'ait lu.
class RollCallAnnouncer extends ConsumerStatefulWidget {
  const RollCallAnnouncer({
    super.key,
    required this.messenger,
    required this.child,
  });

  final GlobalKey<ScaffoldMessengerState> messenger;
  final Widget child;

  @override
  ConsumerState<RollCallAnnouncer> createState() => _RollCallAnnouncerState();
}

class _RollCallAnnouncerState extends ConsumerState<RollCallAnnouncer> {
  /// Le bandeau est posé, à l'écran ou dans la file.
  bool _posted = false;
  bool _visible = false;

  @override
  void initState() {
    super.initState();
    ref.read(rollCallQueueProvider).purge();
    ref.listenManual<int>(
      rollCallProvider.select((RollCallState s) => s.unseenLost),
      (int? _, int count) =>
          WidgetsBinding.instance.addPostFrameCallback((_) => _announce()),
      fireImmediately: true,
    );
  }

  void _announce() {
    if (!mounted) return;
    final ScaffoldMessengerState? messenger = widget.messenger.currentState;
    if (messenger == null) return;
    final int count = ref.read(rollCallProvider).unseenLost;
    if (count == 0) {
      // Vu ailleurs, ou un autre compte : rien à fermer s'il n'est pas là.
      if (_visible) messenger.hideCurrentSnackBar();
      return;
    }
    if (_posted) return;
    _posted = true;
    unawaited(
      messenger
          .showSnackBar(
            SnackBar(
              persist: true,
              // Le compte suit ce qui se perd encore.
              content: Consumer(
                builder: (BuildContext context, WidgetRef ref, Widget? _) =>
                    Text(
                      'rides.rollCall.lost'.plural(
                        ref.watch(
                          rollCallProvider.select(
                            (RollCallState s) => s.unseenLost,
                          ),
                        ),
                      ),
                    ),
              ),
              action: SnackBarAction(
                label: 'common.close'.tr(),
                onPressed: () {},
              ),
              onVisible: () {
                _visible = true;
                if (mounted && ref.read(rollCallProvider).unseenLost == 0) {
                  messenger.hideCurrentSnackBar();
                }
              },
            ),
          )
          .closed
          .then((SnackBarClosedReason reason) {
            _posted = false;
            _visible = false;
            if (!mounted) return;
            if (reason == SnackBarClosedReason.action ||
                reason == SnackBarClosedReason.swipe ||
                reason == SnackBarClosedReason.dismiss) {
              ref.read(rollCallProvider.notifier).dismissAllLost();
            }
          }),
    );
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
