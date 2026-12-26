import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../keys.dart';
import '../../providers/ride_cancel_reach_provider.dart';
import '../../providers/ride_detail_provider.dart';

/// Sous « Annuler la sortie ? » : combien de personnes recevront une
/// notification push, et un message à copier pour prévenir les autres — le
/// pendant de `RideCancelMessage` au site (docs/LEDGER_*.md NOTIF-34).
///
/// Une information, jamais une condition : les boutons de la feuille ne
/// l'attendent pas.
class RideCancelReach extends ConsumerStatefulWidget {
  const RideCancelReach({super.key, required this.ride});

  final RideDto ride;

  @override
  ConsumerState<RideCancelReach> createState() => _RideCancelReachState();
}

class _RideCancelReachState extends ConsumerState<RideCancelReach> {
  /// `null` tant qu'on n'a pas essayé, puis si la copie a réussi.
  bool? _copied;

  Future<void> _copy(String message) async {
    bool copied = true;
    try {
      await Clipboard.setData(ClipboardData(text: message));
    } on Object {
      copied = false;
    }
    // Dans la feuille : une `SnackBar` passerait dessous.
    if (mounted) setState(() => _copied = copied);
  }

  /// Le message à coller ailleurs : le nom de la sortie et son premier départ
  /// encore à venir, dans son fuseau. La date est toujours écrite en entier :
  /// « Demain » ne voudrait plus rien dire relu le lendemain.
  String _message() {
    final RideDto ride = widget.ride;
    final DateTime now = DateTime.now();
    final Iterable<String> starts = ride.groups.isEmpty
        ? ride.groupSummaries.map((g) => g.startAt)
        : ride.groups.map((g) => g.startAt);
    final List<DateTime> ahead = <DateTime>[
      for (final String start in starts)
        if (DateTime.tryParse(start) case final DateTime at
            when at.isAfter(now))
          at,
    ]..sort();
    return 'rides.reach.message'.tr(
      namedArgs: <String, String>{
        'name': ride.name,
        'date': AppFormatters.formatTimestamp(
          ahead.firstOrNull ?? DateTime.parse(ride.dateTime),
          zone: ride.timezone,
        ),
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final AsyncValue<PushReachDto> reach = ref.watch(
      rideCancellationReachProvider(
        RideKey(teamSlug: widget.ride.team.slug, rideSlug: widget.ride.slug),
      ),
    );

    // Les nombres seuls dépendent de la réponse : le message à copier est là
    // dans tous les cas, comme au site. En échec (un serveur plus ancien
    // répond 404), sans push sur le serveur ou sans personne à compter, aucun
    // nombre.
    final PushReachDto? value = reach.hasError ? null : reach.value;
    final bool figures =
        value != null && value.available && value.total > 0 && !reach.isLoading;
    final String message = _message();

    return Padding(
      key: keys.rideManage.cancelReach,
      padding: const EdgeInsets.only(top: PdlSpacing.section),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (reach.isLoading) ...<Widget>[
            const PdlSkeleton(width: double.infinity, height: 80),
            const SizedBox(height: PdlSpacing.section),
          ],
          if (figures) ...<Widget>[
            ..._figures(context, value),
            const SizedBox(height: PdlSpacing.section),
          ],
          Text('rides.reach.elsewhere'.tr(), style: t.cardTitle),
          const SizedBox(height: PdlSpacing.chipGap),
          DecoratedBox(
            decoration: BoxDecoration(
              color: c.neutralSoft,
              borderRadius: PdlRadii.smAll,
            ),
            child: Padding(
              padding: const EdgeInsets.all(PdlSpacing.cardTight),
              // Sélectionnable : il reste copiable à la main.
              child: SelectableText(message, style: t.body),
            ),
          ),
          const SizedBox(height: PdlSpacing.chipGap),
          PdlButton(
            key: keys.rideManage.copyMessage,
            label: _copied == true
                ? 'rides.reach.copied'.tr()
                : 'rides.reach.copy'.tr(),
            icon: _copied == true ? PdlIcons.check : PdlIcons.copy,
            variant: PdlButtonVariant.outline,
            fullWidth: true,
            wrapLabel: true,
            onPressed: () => _copy(message),
          ),
          // Le message, sélectionnable au-dessus, se copie à la main.
          if (_copied == false) ...<Widget>[
            const SizedBox(height: PdlSpacing.chipGap),
            Text('rides.reach.copyFailed'.tr(), style: t.sub),
          ],
        ],
      ),
    );
  }

  /// Les deux nombres, ou la phrase sans eux quand le serveur les retient.
  List<Widget> _figures(BuildContext context, PushReachDto value) {
    final int? reachable = value.reachable;
    if (reachable == null) {
      return <Widget>[
        _line(context, PdlIcons.warning, 'rides.reach.hidden'.tr()),
      ];
    }
    return <Widget>[
      _line(
        context,
        PdlIcons.notifications,
        'rides.reach.push'.tr(
          namedArgs: <String, String>{
            'reachable': '$reachable',
            'total': '${value.total}',
          },
        ),
      ),
      const SizedBox(height: PdlSpacing.chipGap),
      _line(context, PdlIcons.warning, 'rides.reach.others'.tr()),
    ];
  }

  /// Une icône décorative (sans libellé) et sa phrase, qui se suffit.
  Widget _line(BuildContext context, IconData icon, String text) => Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: <Widget>[
      Icon(icon, size: 20, color: context.pdl.textDimmed),
      const SizedBox(width: PdlSpacing.chipGap),
      Expanded(child: Text(text, style: context.pdlText.sub)),
    ],
  );
}
