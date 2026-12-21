import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../../api/generated/export.dart';
import '../../../../../core/pdl/pdl.dart';
import '../../../../../core/preferences/user_preferences_provider.dart';
import '../../../../../core/theme/pdl_colors.dart';
import '../../../../../core/theme/pdl_icons.dart';
import '../../../../../core/theme/pdl_tokens.dart';
import '../../../../../core/theme/pdl_typography.dart';
import '../../../../../core/widgets/zone_mention_line.dart';
import '../../../../../core/units/unit_system.dart';
import '../../../../../core/utils/formatters.dart';
import '../../../../../keys.dart';
import '../../../../rides/domain/ride_form.dart';
import '../../../../rides/presentation/widgets/editor/editor_media_actions.dart';
import '../../../../rides/presentation/widgets/editor/place_picker.dart';
import '../../../../rides/presentation/widgets/editor/rich_markdown_editor_field.dart';
import '../../../../rides/presentation/widgets/editor/ride_group_editor.dart';
import '../../../domain/trip_form.dart';
import '../../../keys.dart';

/// La carte d'une étape dans l'éditeur de voyage (docs/LEDGER_*.md MOB-162) :
/// rang, nom, date et heure, vitesse, lieux de départ et d'arrivée, parcours,
/// description, et ses trois gestes — monter, descendre, retirer. Le pendant
/// d'un onglet d'étape de `TripEditor` au site, posé dans la page : un
/// formulaire à onglets ne tient pas sur un téléphone.
///
/// La description s'écrit dans l'éditeur riche, comme celle du voyage, images
/// comprises (`StageRequest.media` les porte, comme au site ; ledger `MOB-231`) :
/// elles s'envoient à l'équipe et rejoignent [TripStageForm.media].
class TripStageEditor extends ConsumerStatefulWidget {
  const TripStageEditor({
    super.key,
    required this.teamSlug,
    required this.index,
    required this.stage,
    required this.isFirst,
    required this.isLast,
    required this.enabled,
    required this.showErrors,
    this.zone,
    this.startPlaceName,
    this.endPlaceName,
    this.routeName,
    this.routeStats,
    required this.onChanged,
    required this.onUploading,
    required this.onPickDate,
    required this.onPickTime,
    required this.onPickStartPlace,
    required this.onPickEndPlace,
    required this.onPickRoute,
    required this.onMoveUp,
    required this.onMoveDown,
    required this.onRemove,
  });

  final String teamSlug;
  final int index;
  final TripStageForm stage;
  final bool isFirst;
  final bool isLast;
  final bool enabled;
  final bool showErrors;

  /// Le fuseau de l'étape, que l'écran résout : sa date et son heure se
  /// lisent dedans. Quand il diffère de celui du lecteur, « heure de … » le
  /// dit sous l'heure, comme pour le départ du voyage (ledger `MOB-231`).
  final String? zone;

  /// Les noms résolus par l'écran ; nuls tant qu'ils chargent.
  final String? startPlaceName;
  final String? endPlaceName;
  final String? routeName;
  final String? routeStats;

  final ValueChanged<TripStageForm> onChanged;

  /// Un envoi d'image commence ou finit : l'écran bloque l'enregistrement,
  /// qui partirait sans l'image.
  final ValueChanged<bool> onUploading;
  final VoidCallback onPickDate;
  final VoidCallback onPickTime;
  final VoidCallback onPickStartPlace;
  final VoidCallback onPickEndPlace;
  final VoidCallback onPickRoute;
  final VoidCallback onMoveUp;
  final VoidCallback onMoveDown;
  final VoidCallback onRemove;

  @override
  ConsumerState<TripStageEditor> createState() => _TripStageEditorState();
}

class _TripStageEditorState extends ConsumerState<TripStageEditor>
    with
        AutomaticKeepAliveClientMixin<TripStageEditor>,
        EditorMediaActions<TripStageEditor> {
  late final TextEditingController _name = TextEditingController(
    text: widget.stage.name,
  );
  late final TextEditingController _speed = TextEditingController();
  late final TextEditingController _markdown = TextEditingController(
    text: widget.stage.media.markdown,
  )..addListener(_markdownChanged);
  bool _speedSeeded = false;
  bool _uploading = false;
  String? _mediaError;

  /// Les derniers médias émis. Une image envoyée puis sa directive insérée se
  /// suivent sans attendre un build : lus dans [widget], les médias seraient
  /// encore ceux d'avant l'image, et le texte l'effacerait.
  late MediaDto _media = widget.stage.media;

  /// Une étape défilée hors de l'écran pendant un envoi n'est pas libérée :
  /// l'image serait perdue et l'écran resterait bloqué.
  @override
  bool get wantKeepAlive => _uploading;

  @override
  String get mediaTeamSlug => widget.teamSlug;

  @override
  MediaDto get editedMedia => _media;

  @override
  void applyMedia(MediaDto media) {
    _media = media;
    widget.onChanged(widget.stage.copyWith(media: media));
  }

  @override
  TextEditingController get markdownController => _markdown;

  @override
  void setMediaUploading(bool uploading) {
    setState(() {
      _uploading = uploading;
      if (uploading) _mediaError = null;
    });
    updateKeepAlive();
    widget.onUploading(uploading);
  }

  @override
  void showMediaError(String message) => setState(() => _mediaError = message);

  void _markdownChanged() {
    if (_markdown.text == _media.markdown) return;
    applyMedia(_media.copyWith(markdown: _markdown.text));
  }

  @override
  void didUpdateWidget(TripStageEditor oldWidget) {
    super.didUpdateWidget(oldWidget);
    _media = widget.stage.media;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_speedSeeded) return;
    _speedSeeded = true;
    final double? kmh = widget.stage.averageSpeed;
    if (kmh != null) {
      final UnitSystem units = ref.read(unitSystemProvider);
      _speed.text = AppFormatters.formatNumber(
        units.speed(kmh),
        fractionDigits: 1,
      ).replaceAll(RegExp(r'[.,]0$'), '');
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _speed.dispose();
    _markdown.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final UnitSystem units = ref.watch(unitSystemProvider);
    final TripStageForm s = widget.stage;
    final int i = widget.index;
    final TripEditorKeys k = keys.tripEditor;
    final bool on = widget.enabled;

    final double? speed = parseDecimal(_speed.text);
    final bool speedError =
        _speed.text.trim().isNotEmpty && (speed == null || speed <= 0);
    final DateTime? wall = parseWallTime(s.dateTime);

    return PdlCard(
      key: k.stage(i),
      padding: PdlCardPadding.tight,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Row(
            children: <Widget>[
              Padding(
                padding: const EdgeInsetsDirectional.only(
                  end: PdlSpacing.chipGap,
                ),
                child: Text(
                  '${i + 1}',
                  style: t.bodyStrong.copyWith(color: c.textDimmed),
                ),
              ),
              Expanded(
                child: TextField(
                  key: k.stageName(i),
                  controller: _name,
                  enabled: on,
                  textCapitalization: TextCapitalization.sentences,
                  inputFormatters: <TextInputFormatter>[
                    LengthLimitingTextInputFormatter(kTripStageNameMaxLength),
                  ],
                  style: t.bodyStrong,
                  decoration: InputDecoration(
                    hintText: 'trips.editor.stageName'.tr(),
                    errorText: widget.showErrors && !s.nameValid
                        ? 'trips.editor.stageNameError'.tr()
                        : null,
                  ),
                  onChanged: (String v) =>
                      widget.onChanged(s.copyWith(name: v)),
                ),
              ),
              EditorIconButton(
                key: k.stageUp(i),
                icon: PdlIcons.chevronUp,
                label: 'trips.editor.stageUp'.tr(),
                onTap: widget.isFirst || !on ? null : widget.onMoveUp,
              ),
              EditorIconButton(
                key: k.stageDown(i),
                icon: PdlIcons.chevronDown,
                label: 'trips.editor.stageDown'.tr(),
                onTap: widget.isLast || !on ? null : widget.onMoveDown,
              ),
              EditorIconButton(
                key: k.stageRemove(i),
                icon: PdlIcons.delete,
                label: 'trips.editor.stageRemove'.tr(),
                color: c.danger,
                onTap: on ? widget.onRemove : null,
              ),
            ],
          ),
          const SizedBox(height: PdlSpacing.badgeGap),
          PdlSettingRow(
            key: k.stageDate(i),
            padding: EdgeInsets.zero,
            icon: PdlIcons.date,
            title: 'rides.editor.date'.tr(),
            subtitle: wall == null ? '…' : AppFormatters.formatLongDate(wall),
            onTap: on ? widget.onPickDate : null,
          ),
          PdlSettingRow(
            key: k.stageTime(i),
            padding: EdgeInsets.zero,
            icon: PdlIcons.time,
            title: 'rides.editor.time'.tr(),
            subtitle: wall == null ? '…' : AppFormatters.formatTime(wall),
            onTap: on ? widget.onPickTime : null,
          ),
          if (wall != null && widget.zone != null)
            ZoneMentionLine(
              key: k.stageZoneMention(i),
              instant: AppFormatters.zoneWallClockToUtc(wall, widget.zone!),
              zone: widget.zone,
            ),
          EditorPlaceRow(
            key: k.stageStartPlace(i),
            teamSlug: widget.teamSlug,
            start: true,
            placeId: s.startPlaceId,
            placeName: widget.startPlaceName,
            onCleared: () =>
                widget.onChanged(s.copyWith(startPlaceId: () => null)),
            onTap: on ? widget.onPickStartPlace : null,
          ),
          EditorPlaceRow(
            key: k.stageEndPlace(i),
            teamSlug: widget.teamSlug,
            start: false,
            placeId: s.endPlaceId,
            placeName: widget.endPlaceName,
            onCleared: () =>
                widget.onChanged(s.copyWith(endPlaceId: () => null)),
            onTap: on ? widget.onPickEndPlace : null,
          ),
          PdlSettingRow(
            key: k.stageRoute(i),
            padding: EdgeInsets.zero,
            icon: PdlIcons.route,
            title: 'trips.editor.stageRoute'.tr(),
            subtitle: s.routeSlug == null
                ? 'rides.editor.routeNone'.tr()
                : <String>[
                    widget.routeName ?? s.routeSlug!,
                    ?widget.routeStats,
                  ].join(' · '),
            trailing: s.routeSlug == null
                ? null
                : EditorClearButton(
                    onTap: () =>
                        widget.onChanged(s.copyWith(routeSlug: () => null)),
                  ),
            onTap: on ? widget.onPickRoute : null,
          ),
          const SizedBox(height: PdlSpacing.chipGap),
          TextField(
            key: k.stageSpeed(i),
            controller: _speed,
            enabled: on,
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            decoration: InputDecoration(
              labelText: 'trips.editor.stageSpeed'.tr(
                namedArgs: <String, String>{'unit': units.speedSymbol},
              ),
              errorText: speedError ? 'rides.editor.positive'.tr() : null,
            ),
            onChanged: (String v) {
              final double? d = parseDecimal(v);
              setState(() {});
              widget.onChanged(
                s.copyWith(
                  averageSpeed: () =>
                      d == null ? null : units.speedToKilometersPerHour(d),
                ),
              );
            },
          ),
          const SizedBox(height: PdlSpacing.chipGap),
          RichMarkdownEditorField(
            title: 'trips.editor.stageDescription'.tr(),
            fieldKey: k.stageMarkdown(i),
            controller: _markdown,
            hintText: 'trips.editor.stageMarkdownPlaceholder'.tr(),
            images: s.media.assets.images,
            enabled: on,
            imageBusy: _uploading,
            onInsertImage: addImage,
            errorText: s.media.markdown.length <= kTripMarkdownMaxLength
                ? _mediaError
                : 'rides.editor.markdownTooLong'.tr(),
          ),
        ],
      ),
    );
  }
}
