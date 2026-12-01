import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../api/generated/export.dart';
import '../../../../../core/material.dart';
import '../../../../../core/pdl/pdl.dart';
import '../../../../../core/preferences/user_preferences_provider.dart';
import '../../../../../core/theme/enum_colors.dart';
import '../../../../../core/theme/pdl_colors.dart';
import '../../../../../core/theme/pdl_icons.dart';
import '../../../../../core/theme/pdl_tokens.dart';
import '../../../../../core/theme/pdl_typography.dart';
import '../../../../../core/units/unit_system.dart';
import '../../../../../core/utils/formatters.dart';
import '../../../../../keys.dart';
import '../../../domain/ride_form.dart';
import '../../../keys.dart';

/// Une heure « HH:mm[:ss] » du contrat, à l'affichage (12/24 h du téléphone).
/// L'heure est déjà murale : `formatTime` laisse un `DateTime` local intact.
String formatGroupTime(String time) {
  final List<String> parts = time.split(':');
  final DateTime wall = DateTime(
    2000,
    1,
    1,
    int.tryParse(parts.first) ?? 0,
    parts.length > 1 ? int.tryParse(parts[1]) ?? 0 : 0,
  );
  return AppFormatters.formatTime(wall);
}

/// Un nombre saisi au clavier, virgule ou point ; `null` pour un champ vide
/// ou illisible.
double? parseDecimal(String text) {
  final String t = text.trim().replaceAll(',', '.');
  return t.isEmpty ? null : double.tryParse(t);
}

/// La carte d'un groupe dans l'éditeur : nom, vitesse, places, pratique,
/// heure, meneur, parcours, et ses trois gestes — monter, descendre, retirer.
///
/// La pratique (ledger `MOB-199`) est trois puces aux couleurs du revêtement
/// du même nom ; toucher la puce choisie la retire. Choisie, elle se répète
/// en pastille dans l'en-tête de la carte, comme au site (plan
/// 2026-11-29-sortie-choix-du-parcours §9).
///
/// Le meneur est `GroupRequest.leaderId` et rien d'autre : sans meneur, la
/// ligne dit « Aucun meneur », jamais le créateur de la sortie (ledger
/// `API-30`).
///
/// L'éditeur de modèle (ledger `MOB-78`) réutilise la carte **sans** meneur
/// ni parcours : un modèle n'en porte pas. Un [onPickLeader] ou un
/// [onPickRoute] nul **ne rend pas** la ligne correspondante. [fieldKeys]
/// donne les clés de la carte à l'éditeur qui l'héberge.
class RideGroupEditor extends ConsumerStatefulWidget {
  const RideGroupEditor({
    super.key,
    required this.index,
    required this.group,
    this.leaderName,
    this.routeName,
    required this.isFirst,
    required this.isLast,
    required this.onChanged,
    required this.onPickTime,
    this.onPickLeader,
    this.onPickRoute,
    this.showMax = true,
    required this.onMoveUp,
    required this.onMoveDown,
    required this.onRemove,
    this.fieldKeys,
  });

  final int index;
  final RideGroupForm group;

  /// Le nom du meneur, s'il est connu (`null` avec un [RideGroupForm.leaderId]
  /// : « Nom inconnu », comme au site).
  final String? leaderName;
  final String? routeName;
  final bool isFirst;
  final bool isLast;
  final ValueChanged<RideGroupForm> onChanged;
  final VoidCallback onPickTime;
  final VoidCallback? onPickLeader;
  final VoidCallback? onPickRoute;

  /// Faux quand l'équipe ne gère pas la taille des groupes
  /// (`TeamDetailDto.enableGroupCapacity`, ledger `API-237`) : le champ n'est
  /// pas rendu.
  final bool showMax;
  final VoidCallback onMoveUp;
  final VoidCallback onMoveDown;
  final VoidCallback onRemove;

  /// Les clés des champs de la carte ; celles de l'éditeur de sortie par
  /// défaut. Les lignes meneur et parcours gardent `keys.rideEditor`.
  final GroupEditorKeys? fieldKeys;

  @override
  ConsumerState<RideGroupEditor> createState() => _RideGroupEditorState();
}

class _RideGroupEditorState extends ConsumerState<RideGroupEditor> {
  late final TextEditingController _name = TextEditingController(
    text: widget.group.name,
  );
  late final TextEditingController _speed = TextEditingController();
  late final TextEditingController _max = TextEditingController(
    text: widget.group.maxParticipants?.toString() ?? '',
  );
  bool _speedSeeded = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_speedSeeded) return;
    _speedSeeded = true;
    final double? kmh = widget.group.averageSpeed;
    if (kmh != null) {
      final UnitSystem units = ref.read(unitSystemProvider);
      _speed.text = AppFormatters.formatNumber(
        units.speed(kmh),
        fractionDigits: 1,
      ).replaceAll(RegExp(r'[.,]0$'), '');
    }
  }

  @override
  void didUpdateWidget(RideGroupEditor old) {
    super.didUpdateWidget(old);
    // Un modèle chargé remplace les groupes : le nom suit s'il a changé
    // ailleurs que dans ce champ.
    if (widget.group.name != _name.text &&
        old.group.name != widget.group.name) {
      _name.text = widget.group.name;
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _speed.dispose();
    _max.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final UnitSystem units = ref.watch(unitSystemProvider);
    final RideGroupForm g = widget.group;
    final int i = widget.index;
    final GroupEditorKeys k = widget.fieldKeys ?? keys.rideEditor;

    final double? speed = parseDecimal(_speed.text);
    final int? max = int.tryParse(_max.text.trim());
    final bool speedError =
        _speed.text.trim().isNotEmpty && (speed == null || speed <= 0);
    final bool maxError =
        _max.text.trim().isNotEmpty && (max == null || max <= 0);

    return PdlCard(
      key: k.group(i),
      padding: PdlCardPadding.tight,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Row(
            children: <Widget>[
              Expanded(
                child: TextField(
                  key: k.groupName(i),
                  controller: _name,
                  textCapitalization: TextCapitalization.sentences,
                  inputFormatters: <TextInputFormatter>[
                    LengthLimitingTextInputFormatter(kRideGroupNameMaxLength),
                  ],
                  style: t.bodyStrong,
                  decoration: InputDecoration(
                    hintText: 'rides.editor.groupName'.tr(),
                  ),
                  onChanged: (String v) =>
                      widget.onChanged(g.copyWith(name: v)),
                ),
              ),
              if (g.practice != null) ...<Widget>[
                const SizedBox(width: PdlSpacing.chipGap),
                PdlBadge(
                  key: k.groupPracticeBadge(i),
                  label: AppFormatters.practiceName(g.practice!.json!),
                  tone: g.practice!.tone(c),
                ),
              ],
              EditorIconButton(
                icon: PdlIcons.chevronUp,
                label: 'rides.editor.groupUp'.tr(),
                onTap: widget.isFirst ? null : widget.onMoveUp,
              ),
              EditorIconButton(
                icon: PdlIcons.chevronDown,
                label: 'rides.editor.groupDown'.tr(),
                onTap: widget.isLast ? null : widget.onMoveDown,
              ),
              EditorIconButton(
                key: k.groupRemove(i),
                icon: PdlIcons.delete,
                label: 'rides.editor.groupRemove'.tr(),
                color: c.danger,
                onTap: widget.onRemove,
              ),
            ],
          ),
          const SizedBox(height: PdlSpacing.chipGap),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Expanded(
                child: TextField(
                  key: k.groupSpeed(i),
                  controller: _speed,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  decoration: InputDecoration(
                    labelText: 'rides.editor.groupSpeed'.tr(
                      namedArgs: <String, String>{'unit': units.speedSymbol},
                    ),
                    errorText: speedError ? 'rides.editor.positive'.tr() : null,
                  ),
                  onChanged: (String v) {
                    final double? d = parseDecimal(v);
                    setState(() {});
                    widget.onChanged(
                      g.copyWith(
                        averageSpeed: () => d == null
                            ? null
                            : units.speedToKilometersPerHour(d),
                      ),
                    );
                  },
                ),
              ),
              if (widget.showMax) ...<Widget>[
                const SizedBox(width: PdlSpacing.chipGap),
                Expanded(
                  child: TextField(
                    key: k.groupMax(i),
                    controller: _max,
                    keyboardType: TextInputType.number,
                    inputFormatters: <TextInputFormatter>[
                      FilteringTextInputFormatter.digitsOnly,
                    ],
                    decoration: InputDecoration(
                      labelText: 'rides.editor.groupMax'.tr(),
                      errorText: maxError ? 'rides.editor.positive'.tr() : null,
                    ),
                    onChanged: (String v) {
                      setState(() {});
                      widget.onChanged(
                        g.copyWith(
                          maxParticipants: () => int.tryParse(v.trim()),
                        ),
                      );
                    },
                  ),
                ),
              ],
            ],
          ),
          const SizedBox(height: PdlSpacing.chipGap),
          _PracticeField(
            index: i,
            practice: g.practice,
            fieldKeys: k,
            onChanged: (Practice? p) =>
                widget.onChanged(g.copyWith(practice: () => p)),
          ),
          const SizedBox(height: PdlSpacing.badgeGap),
          PdlSettingRow(
            key: k.groupTime(i),
            padding: EdgeInsets.zero,
            icon: PdlIcons.time,
            title: 'rides.editor.groupTime'.tr(),
            subtitle: g.time == null
                ? 'rides.editor.groupTimeNone'.tr()
                : formatGroupTime(g.time!),
            trailing: g.time == null
                ? null
                : _ClearButton(
                    onTap: () => widget.onChanged(g.copyWith(time: () => null)),
                  ),
            onTap: widget.onPickTime,
          ),
          if (widget.onPickLeader != null)
            PdlSettingRow(
              key: keys.rideEditor.groupLeader(i),
              padding: EdgeInsets.zero,
              icon: PdlIcons.leader,
              title: 'rides.editor.groupLeader'.tr(),
              subtitle: g.leaderId == null
                  ? 'rides.editor.groupLeaderNone'.tr()
                  : (widget.leaderName ??
                        'rides.editor.groupLeaderUnknown'.tr()),
              trailing: g.leaderId == null
                  ? null
                  : _ClearButton(
                      onTap: () =>
                          widget.onChanged(g.copyWith(leaderId: () => null)),
                    ),
              onTap: widget.onPickLeader,
            ),
          if (widget.onPickRoute != null)
            PdlSettingRow(
              key: keys.rideEditor.groupRoute(i),
              padding: EdgeInsets.zero,
              icon: PdlIcons.route,
              title: 'rides.editor.groupRoute'.tr(),
              subtitle: g.routeSlug == null
                  ? 'rides.editor.routeNone'.tr()
                  : (widget.routeName ?? g.routeSlug!),
              trailing: g.routeSlug == null
                  ? null
                  : _ClearButton(
                      onTap: () =>
                          widget.onChanged(g.copyWith(routeSlug: () => null)),
                    ),
              onTap: widget.onPickRoute,
            ),
        ],
      ),
    );
  }
}

/// « Pratique · facultative » et ses trois puces. Une seule choisie au plus ;
/// la toucher de nouveau la retire, et l'aide sous les puces le dit.
class _PracticeField extends StatelessWidget {
  const _PracticeField({
    required this.index,
    required this.practice,
    required this.fieldKeys,
    required this.onChanged,
  });

  final int index;
  final Practice? practice;
  final GroupEditorKeys fieldKeys;
  final ValueChanged<Practice?> onChanged;

  static const List<Practice> _values = <Practice>[
    Practice.road,
    Practice.gravel,
    Practice.mtb,
  ];

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final String label = 'rides.editor.groupPractice'.tr();
    final String optional = 'rides.editor.groupPracticeOptional'.tr();

    return Semantics(
      container: true,
      label: '$label, $optional',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          ExcludeSemantics(
            child: Text.rich(
              TextSpan(
                text: label,
                style: t.sub.copyWith(
                  color: c.text,
                  fontWeight: FontWeight.w500,
                ),
                children: <InlineSpan>[
                  TextSpan(
                    text: ' · $optional',
                    style: t.sub.copyWith(color: c.textDimmed),
                  ),
                ],
              ),
            ),
          ),
          // Une `Row`, pas un `Wrap` : `PdlChip` centre sa pastille dans sa
          // cible de 44 px, et sous une largeur bornée chaque puce prendrait
          // toute la ligne. Trois mots courts tiennent sur la largeur d'un
          // téléphone.
          Row(
            children: <Widget>[
              for (final Practice p in _values) ...<Widget>[
                if (p != _values.first)
                  const SizedBox(width: PdlSpacing.chipGap),
                PdlChip(
                  key: fieldKeys.groupPractice(index, p),
                  label: AppFormatters.practiceName(p.json!),
                  selected: practice == p,
                  tone: p.tone(c),
                  icon: practice == p ? PdlIcons.check : null,
                  onTap: () => onChanged(practice == p ? null : p),
                ),
              ],
            ],
          ),
          if (practice != null)
            Text(
              'rides.editor.groupPracticeClearHint'.tr(),
              style: t.xs.copyWith(color: c.textDimmed),
            ),
        ],
      ),
    );
  }
}

/// Un bouton-icône de 44 px, libellé lu par le lecteur d'écran : les gestes
/// d'une carte de groupe, le `⋯` d'une carte de modèle.
class EditorIconButton extends StatelessWidget {
  const EditorIconButton({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
    this.color,
  });

  final IconData icon;
  final String label;
  final VoidCallback? onTap;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    return IconButton(
      icon: Icon(icon, size: 22),
      color: color ?? context.pdl.text,
      tooltip: label,
      constraints: const BoxConstraints(
        minWidth: PdlMetrics.tapTarget,
        minHeight: PdlMetrics.tapTarget,
      ),
      onPressed: onTap,
    );
  }
}

/// Le « Retirer » d'une ligne de choix : 44 px, libellé lu par le lecteur
/// d'écran.
class _ClearButton extends StatelessWidget {
  const _ClearButton({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return EditorIconButton(
      icon: PdlIcons.close,
      label: 'rides.editor.clear'.tr(),
      color: context.pdl.textDimmed,
      onTap: onTap,
    );
  }
}

/// Le même bouton, pour les lignes de l'écran.
class EditorClearButton extends StatelessWidget {
  const EditorClearButton({super.key, required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => _ClearButton(onTap: onTap);
}
