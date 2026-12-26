import 'package:dio/dio.dart';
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
import '../../../../core/utils/api_error_handler.dart';
import '../../../../core/utils/retry_delay.dart';
import '../../../../keys.dart';
import '../../data/ride_repository.dart';
import '../../domain/group_title.dart';
import '../../providers/ride_changes.dart';
import '../../providers/ride_detail_provider.dart';

/// Borne du message, imposée par `RideMessageRequest` au contrat.
const int kRideMessageMaxLength = 280;

/// Ouvre « Écrire aux personnes inscrites » (ledger `NOTIF-33`). Rend le
/// nombre de personnes à qui le message est parti, `null` si rien n'est parti.
/// [groupId] : le groupe choisi à l'ouverture, tout le monde sinon.
Future<int?> showRideMessageSheet(
  BuildContext context, {
  required RideDto ride,
  String? groupId,
}) {
  return PdlSheet.show<int>(
    context: context,
    builder: (BuildContext _) =>
        _RideMessageSheet(ride: ride, groupId: groupId),
  );
}

/// Destinataires, texte, Envoyer.
///
/// Comme la feuille de contact d'une annonce : aucun succès optimiste, et le
/// brouillon survit à l'échec.
class _RideMessageSheet extends ConsumerStatefulWidget {
  const _RideMessageSheet({required this.ride, this.groupId});

  final RideDto ride;
  final String? groupId;

  @override
  ConsumerState<_RideMessageSheet> createState() => _RideMessageSheetState();
}

class _RideMessageSheetState extends ConsumerState<_RideMessageSheet> {
  final TextEditingController _controller = TextEditingController();

  /// Les groupes à qui l'on peut écrire : pas encore partis, avec au moins une
  /// inscription. Lus à l'ouverture.
  late final List<RideGroupDto> _groups = widget.ride.groups
      .where(
        (RideGroupDto g) =>
            g.countParticipants > 0 &&
            (DateTime.tryParse(g.startAt)?.isAfter(DateTime.now()) ?? false),
      )
      .toList();

  /// Le groupe choisi ; `null` : tout le monde.
  late String? _groupId = widget.groupId;

  bool _sending = false;
  String? _error;

  int get _length => _controller.text.trim().length;

  bool get _withinBounds => _length > 0 && _length <= kRideMessageMaxLength;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (!_withinBounds || _sending) return;
    setState(() {
      _sending = true;
      _error = null;
    });
    final String team = widget.ride.team.slug;
    try {
      final int count = await ref
          .read(rideRepositoryProvider)
          .sendMessage(
            team,
            widget.ride.slug,
            _controller.text.trim(),
            groupId: _groupId,
          );
      if (!mounted) return;
      Navigator.of(context).pop(count);
    } catch (error, stackTrace) {
      if (!mounted) return;
      final ApiError resolved = resolveApiError(error, stackTrace);
      // La fiche derrière la feuille n'est plus à jour : la relire.
      if (resolved.code == 'RIDE_MESSAGE_CLOSED' ||
          resolved.code == 'RIDE_MESSAGE_NO_RECIPIENT') {
        notifyRideChanged(
          ref,
          rideKey: RideKey(teamSlug: team, rideSlug: widget.ride.slug),
        );
      }
      setState(() {
        _sending = false;
        _error = resolved.code == 'RIDE_MESSAGE_RATE_LIMITED'
            ? _rateLimited(error)
            : resolved.message;
      });
    }
  }

  /// Le quota, avec le délai que `Retry-After` annonce en secondes.
  String _rateLimited(Object error) {
    final String? header = error is DioException
        ? error.response?.headers.value('retry-after')
        : null;
    final int? seconds = header == null ? null : int.tryParse(header.trim());
    if (seconds == null || seconds <= 0) {
      return 'rides.message.rateLimited'.tr();
    }
    return 'rides.message.rateLimitedIn'.tr(
      namedArgs: <String, String>{
        // Les délais sont ceux de la feuille de contact, mot pour mot.
        'delay': humanRetryDelay(Duration(seconds: seconds), 'ads.contact'),
      },
    );
  }

  Widget _choice({
    required Key key,
    required String title,
    required String? groupId,
  }) => PdlSettingRow(
    key: key,
    title: title,
    trailing: groupId == _groupId
        ? Icon(PdlIcons.check, size: 20, color: context.pdl.primary)
        : const SizedBox.shrink(),
    onTap: _sending ? null : () => setState(() => _groupId = groupId),
  );

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final bool tooLong = _length > kRideMessageMaxLength;
    OutlineInputBorder border(Color color, [double width = 1]) =>
        OutlineInputBorder(
          borderRadius: PdlRadii.mdAll,
          borderSide: BorderSide(color: color, width: width),
        );

    // Pas de fermeture pendant l'envoi : son issue ne serait jamais dite, et
    // le message serait écrit une seconde fois.
    return PopScope(
      canPop: !_sending,
      child: PdlSheet(
        title: 'rides.message.title'.tr(),
        body: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              // Un seul groupe à qui écrire : rien à choisir.
              if (_groups.length > 1) ...<Widget>[
                Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: PdlSpacing.section,
                  ),
                  child: Text('rides.message.recipients'.tr(), style: t.sub),
                ),
                _choice(
                  key: keys.rideMessage.everyone,
                  title: 'rides.message.everyone'.tr(
                    namedArgs: <String, String>{
                      'count':
                          '${_groups.fold(0, (int n, RideGroupDto g) => n + g.countParticipants)}',
                    },
                  ),
                  groupId: null,
                ),
                for (final RideGroupDto g in _groups)
                  _choice(
                    key: keys.rideMessage.group(g.id),
                    title: 'rides.message.group'.tr(
                      namedArgs: <String, String>{
                        'group': groupLabel(g.name),
                        'count': '${g.countParticipants}',
                      },
                    ),
                    groupId: g.id,
                  ),
                const SizedBox(height: PdlSpacing.cardTight),
              ],
              Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: PdlSpacing.section,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    TextField(
                      key: keys.rideMessage.messageField,
                      controller: _controller,
                      onChanged: (_) => setState(() {}),
                      minLines: 3,
                      maxLines: 6,
                      enabled: !_sending,
                      textCapitalization: TextCapitalization.sentences,
                      // Comme au contact d'une annonce : la frappe n'est pas
                      // coupée à la borne, le compteur le dit et l'envoi
                      // s'arrête.
                      inputFormatters: <TextInputFormatter>[
                        LengthLimitingTextInputFormatter(
                          kRideMessageMaxLength + 100,
                        ),
                      ],
                      style: t.body,
                      decoration: InputDecoration(
                        labelText: 'rides.message.label'.tr(),
                        alignLabelWithHint: true,
                        hintText: 'rides.message.placeholder'.tr(),
                        hintStyle: t.body.copyWith(color: c.textPlaceholder),
                        filled: true,
                        fillColor: c.surfaceAlt,
                        border: border(c.border),
                        enabledBorder: border(tooLong ? c.danger : c.border),
                        focusedBorder: border(
                          tooLong ? c.danger : c.primary,
                          2,
                        ),
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      '$_length / $kRideMessageMaxLength',
                      textAlign: TextAlign.end,
                      style: t.xs.copyWith(
                        color: tooLong ? c.dangerOnSoft : c.textDimmed,
                      ),
                    ),
                    const SizedBox(height: PdlSpacing.cardTight),
                    PdlBanner(
                      tone: PdlBannerTone.info,
                      icon: PdlIcons.notifications,
                      message: 'rides.message.notice'.tr(),
                    ),
                    if (_error != null) ...<Widget>[
                      const SizedBox(height: PdlSpacing.cardTight),
                      PdlBanner(
                        key: keys.rideMessage.error,
                        tone: PdlBannerTone.danger,
                        message: _error!,
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
        footer: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(
              PdlSpacing.section,
              PdlSpacing.chipGap,
              PdlSpacing.section,
              PdlSpacing.chipGap,
            ),
            child: PdlButton(
              key: keys.rideMessage.sendButton,
              label: _error == null
                  ? 'rides.message.send'.tr()
                  : 'common.retry'.tr(),
              loadingLabel: 'rides.message.sending'.tr(),
              loading: _sending,
              enabled: _withinBounds,
              fullWidth: true,
              onPressed: _send,
            ),
          ),
        ),
      ),
    );
  }
}
