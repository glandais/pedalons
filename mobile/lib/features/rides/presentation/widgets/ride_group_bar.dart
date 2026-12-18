import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/material.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/map_palette.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../keys.dart';
import '../../domain/ride_route_layers.dart';
import '../../providers/ride_detail_provider.dart';
import 'map_track_palette.dart';

/// La barre des groupes de la page d'une sortie à plusieurs groupes (ledger
/// `MOB-244`, comme `WEB-310` au site) : « Tous », puis une pastille par
/// groupe — le mien d'abord, puis l'ordre de la sortie —, « A · 8/12 » et une
/// coche sur le mien.
///
/// La pastille d'un groupe qui a un parcours s'ouvre sur la couleur de son
/// tracé (ledger `MOB-245`, comme le `TraceSwatch` du site) : l'échantillon
/// vertical de sa carte de groupe, dans la palette du fond de carte — les
/// groupes d'un même parcours portent la même. Ni « Tous » ni un groupe sans
/// parcours n'en ont ; il ne change ni avec la vue ni avec le calque.
///
/// Un sliver épinglé ([PdlPinnedToolbar]), posé sous l'identité de la sortie :
/// il reste joignable tout au long de la page. La rangée défile seule, et la
/// pastille choisie y est amenée à l'écran ([_RevealWhenSelected]).
///
/// [selectedGroupId] `null` : « Tous ».
class RideGroupBar extends ConsumerWidget {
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
  Widget build(BuildContext context, WidgetRef ref) {
    final String? mine = ride.joinedGroup?.id;
    final MapPalette palette = watchMapTrackPalette(context, ref);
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
                  leading: _swatch(g, palette),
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

  /// La couleur du tracé de [g], telle que la carte de « Tous » la dessine ;
  /// rien sans parcours.
  Widget? _swatch(RideGroupDto g, MapPalette palette) {
    final int? index = groupTrackColorIndex(ride, g);
    if (index == null) return null;
    final ({Color color, bool dashed}) stroke = palette.multiTrackStroke(index);
    return PdlColorTrack(
      key: keys.rideGroup.groupChipSwatch(g.id),
      color: stroke.color,
      dashed: stroke.dashed,
      casing: palette.casing,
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
