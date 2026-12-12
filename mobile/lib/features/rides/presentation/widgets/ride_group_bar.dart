import 'package:easy_localization/easy_localization.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/material.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../keys.dart';
import '../../providers/ride_detail_provider.dart';

/// La barre des groupes de la page d'une sortie à plusieurs groupes (ledger
/// `MOB-244`, comme `WEB-310` au site) : « Tous », puis une pastille par
/// groupe — le mien d'abord, puis l'ordre de la sortie —, « A · 8/12 » et une
/// coche sur le mien.
///
/// Un sliver épinglé ([PdlPinnedToolbar]), posé sous l'identité de la sortie :
/// il reste joignable tout au long de la page. La rangée défile seule, et la
/// pastille choisie y est amenée à l'écran ([_RevealWhenSelected]).
///
/// [selectedGroupId] `null` : « Tous ».
class RideGroupBar extends StatelessWidget {
  const RideGroupBar({
    super.key,
    required this.ride,
    required this.selectedGroupId,
    required this.onSelected,
  });

  final RideDto ride;
  final String? selectedGroupId;

  /// Un groupe choisi, ou `null` pour « Tous ».
  final ValueChanged<String?> onSelected;

  /// Les groupes dans l'ordre de la barre : le mien d'abord, puis ceux de la
  /// sortie dans leur ordre.
  static List<RideGroupDto> orderedGroups(RideDto ride) {
    final String? mine = ride.joinedGroup?.id;
    return <RideGroupDto>[
      ...ride.groups.where((RideGroupDto g) => g.id == mine),
      ...ride.groups.where((RideGroupDto g) => g.id != mine),
    ];
  }

  /// « 11/12 », ou « 11 » sans plafond.
  static String fillOf(RideGroupDto g) => g.maxParticipants == null
      ? '${g.countParticipants}'
      : '${g.countParticipants}/${g.maxParticipants}';

  @override
  Widget build(BuildContext context) {
    final String? mine = ride.joinedGroup?.id;
    return PdlPinnedToolbar(
      child: Semantics(
        key: keys.rideGroup.bar,
        label: 'rides.groupPage.groups'.tr(),
        container: true,
        child: PdlChipRow(
          children: <Widget>[
            _RevealWhenSelected(
              selected: selectedGroupId == null,
              child: PdlChip(
                key: keys.rideGroup.allChip,
                label: 'rides.groupBar.all'.tr(),
                selected: selectedGroupId == null,
                onTap: () => onSelected(null),
              ),
            ),
            for (final RideGroupDto g in orderedGroups(ride))
              _RevealWhenSelected(
                selected: g.id == selectedGroupId,
                child: PdlChip(
                  key: keys.rideGroup.groupChip(g.id),
                  label: '${g.name} · ${fillOf(g)}',
                  icon: g.id == mine ? PdlIcons.check : null,
                  selected: g.id == selectedGroupId,
                  onTap: () => onSelected(g.id),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// Amène la pastille choisie dans la rangée qui défile : sans lui, le
/// troisième groupe d'une sortie s'ouvrait avec sa pastille hors de l'écran,
/// à droite (ledger `MOB-175`). Ne fait défiler que la rangée, pas la page.
class _RevealWhenSelected extends StatefulWidget {
  const _RevealWhenSelected({required this.selected, required this.child});

  final bool selected;
  final Widget child;

  @override
  State<_RevealWhenSelected> createState() => _RevealWhenSelectedState();
}

class _RevealWhenSelectedState extends State<_RevealWhenSelected> {
  @override
  void initState() {
    super.initState();
    if (widget.selected) _reveal(animate: false);
  }

  @override
  void didUpdateWidget(_RevealWhenSelected old) {
    super.didUpdateWidget(old);
    if (widget.selected && !old.selected) _reveal(animate: true);
  }

  void _reveal({required bool animate}) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final RenderObject? box = context.findRenderObject();
      final ScrollableState? row = Scrollable.maybeOf(context);
      if (box == null || row == null) return;
      // La rangée, pas la page : la page est un autre `Scrollable`, plus haut.
      if (row.position.axis != Axis.horizontal) return;
      row.position.ensureVisible(
        box,
        alignment: 0.5,
        duration: animate && !PdlMotion.reducedOf(context)
            ? PdlMotion.stateChange
            : Duration.zero,
        alignmentPolicy: ScrollPositionAlignmentPolicy.explicit,
      );
    });
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
