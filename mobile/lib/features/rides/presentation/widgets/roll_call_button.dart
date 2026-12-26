import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../keys.dart';
import '../../data/roll_call_queue.dart';
import '../pages/roll_call_page.dart';

/// « Pointer les personnes » (ledger `API-348`). Le serveur seul dit qui peut
/// (`RideGroupDto.rollCall`) ; l'app n'interprète aucun rôle.
class RideRollCallButton extends ConsumerStatefulWidget {
  const RideRollCallButton({
    super.key,
    required this.ride,
    required this.group,
    this.now,
  });

  final RideDto ride;
  final RideGroupDto group;

  /// Un instant figé, pour les tests ; l'horloge sinon.
  final DateTime? now;

  static bool shows(RideGroupDto group, DateTime now) {
    final RollCallWindowDto? window = group.rollCall;
    if (window == null) return false;
    final DateTime? opens = DateTime.tryParse(window.opensAt);
    final DateTime? closes = DateTime.tryParse(window.closesAt);
    return opens != null &&
        closes != null &&
        !now.isBefore(opens) &&
        now.isBefore(closes);
  }

  @override
  ConsumerState<RideRollCallButton> createState() => _RideRollCallButtonState();
}

/// Le bouton apparaît et disparaît aux bords de la fenêtre, page ouverte.
class _RideRollCallButtonState extends ConsumerState<RideRollCallButton> {
  Timer? _timer;

  /// Une minuterie ne court pas app suspendue : on recompte au retour.
  late final AppLifecycleListener _lifecycle;

  DateTime get _now => widget.now ?? ref.read(rollCallClockProvider)();

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(
      onResume: () {
        setState(() {});
        _schedule();
      },
    );
    _schedule();
  }

  @override
  void didUpdateWidget(RideRollCallButton old) {
    super.didUpdateWidget(old);
    if (old.group.rollCall != widget.group.rollCall || old.now != widget.now) {
      _schedule();
    }
  }

  /// Arme la minuterie du prochain bord : l'ouverture, puis la fermeture.
  void _schedule() {
    _timer?.cancel();
    final RollCallWindowDto? window = widget.group.rollCall;
    if (window == null) return;
    final DateTime now = _now;
    for (final String edge in <String>[window.opensAt, window.closesAt]) {
      final DateTime? at = DateTime.tryParse(edge);
      if (at == null || !at.isAfter(now)) continue;
      _timer = Timer(at.difference(now), () {
        if (!mounted) return;
        setState(() {});
        _schedule();
      });
      return;
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _lifecycle.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!RideRollCallButton.shows(widget.group, _now)) {
      return const SizedBox.shrink();
    }
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        PdlSpacing.section,
        PdlSpacing.chipGap,
        PdlSpacing.section,
        0,
      ),
      child: PdlButton(
        key: keys.rollCall.open,
        label: 'rides.rollCall.open'.tr(),
        variant: PdlButtonVariant.outline,
        fullWidth: true,
        onPressed: () => openRollCall(
          context,
          ride: widget.ride,
          groupId: widget.group.id,
          now: widget.now,
        ),
      ),
    );
  }
}
