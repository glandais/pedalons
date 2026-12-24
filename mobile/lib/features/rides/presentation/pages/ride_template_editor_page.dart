import 'dart:convert';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart' hide Visibility;

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../core/utils/unsaved_forms.dart';
import '../../../../keys.dart';
import '../../../profile/presentation/widgets/confirm_sheet.dart';
import '../../../routes/providers/route_changes.dart';
import '../../../routes/providers/route_detail_provider.dart';
import '../../../tags/presentation/tag_filter.dart';
import '../../../tags/providers/team_tags_provider.dart';
import '../../../visibility/domain/content_visibility.dart';
import '../../../visibility/domain/incompatible_visibility.dart';
import '../../../visibility/presentation/visibility_field.dart';
import '../../../visibility/presentation/visibility_refusal.dart';
import '../../data/ride_editor_repository.dart';
import '../../data/ride_template_repository.dart';
import '../../providers/ride_editor_providers.dart';
import '../../domain/ride_form.dart';
import '../../domain/ride_template_form.dart';
import '../../providers/ride_template_providers.dart';
import '../widgets/editor/editor_section.dart';
import '../widgets/editor/group_pickers.dart';
import '../widgets/editor/rich_markdown_editor_field.dart';
import '../widgets/editor/ride_group_editor.dart';
import '../widgets/editor/place_picker.dart';
import '../widgets/templates/ride_template_gate.dart';

/// Créer ([templateSlug] nul) ou modifier un modèle de sortie — le pendant
/// mobile de `CreateRideTemplatePage` / `EditRideTemplatePage` du site, au
/// même contrat (docs/LEDGER_*.md MOB-78).
///
/// Mêmes droits que la liste ([RideTemplateAccessGate]) : un modèle ne se
/// lit, ne s'écrit et ne se supprime qu'en organisateur ou administrateur.
/// Un modèle n'a ni date ni médias. Ses groupes peuvent garder un parcours et
/// une personne capitaine, que chaque sortie créée copie (ledger `API-339`).
class RideTemplateEditorPage extends ConsumerWidget {
  const RideTemplateEditorPage({
    super.key,
    required this.teamSlug,
    this.templateSlug,
  });

  final String teamSlug;
  final String? templateSlug;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final String? slug = templateSlug;
    final String title = slug == null
        ? 'rides.templates.createTitle'.tr()
        : 'rides.templates.editTitle'.tr();
    return RideTemplateAccessGate(
      teamSlug: teamSlug,
      title: title,
      template: slug == null ? null : (teamSlug: teamSlug, templateSlug: slug),
      builder:
          (
            BuildContext context,
            TeamDetailDto team,
            RideTemplateDto? template,
          ) => _RideTemplateEditorForm(
            // Un modèle rechargé sous l'écran (slug changé, autre
            // appareil) ne réécrit pas un formulaire en cours : la clé ne
            // suit que son id.
            key: ValueKey<String>(template?.id ?? 'new-$teamSlug'),
            team: team,
            template: template,
            title: title,
          ),
    );
  }
}

class _RideTemplateEditorForm extends ConsumerStatefulWidget {
  const _RideTemplateEditorForm({
    super.key,
    required this.team,
    required this.template,
    required this.title,
  });

  final TeamDetailDto team;
  final RideTemplateDto? template;
  final String title;

  @override
  ConsumerState<_RideTemplateEditorForm> createState() =>
      _RideTemplateEditorFormState();
}

class _RideTemplateEditorFormState
    extends ConsumerState<_RideTemplateEditorForm>
    with UnsavedFormGuard<_RideTemplateEditorForm> {
  late RideTemplateForm _form;
  late final String _initialJson;

  late final TextEditingController _name;
  late final TextEditingController _nextNumber;
  late final TextEditingController _markdown;

  /// Une clé locale par groupe, stable au réordonnancement : c'est elle qui
  /// garde chaque carte (et ses champs) attachée à son groupe.
  final List<int> _groupUids = <int>[];
  int _nextUid = 0;

  final Map<String, String> _pickedNames = <String, String>{};

  /// Les noms des capitaines connus : ceux du modèle, puis ceux choisis ici.
  final Map<String, String> _leaderNames = <String, String>{};

  /// Le modèle et le réglage d'équipe **lus à l'ouverture** : ce qu'un champ
  /// vidé efface se juge sur eux.
  late final RideTemplateDto? _stored;
  late final bool _withLeader;

  bool _saving = false;
  bool _saved = false;
  bool _showErrors = false;
  String? _error;

  RideTemplateDto? get _template => widget.template;
  String get _teamSlug => widget.team.slug;

  @override
  void initState() {
    super.initState();
    final RideTemplateDto? template = _template;
    for (final PlaceDetailDto? p in <PlaceDetailDto?>[
      template?.startPlace,
      template?.endPlace,
    ]) {
      if (p != null) _pickedNames[p.id] = p.name;
    }
    _stored = template;
    _withLeader = widget.team.enableGroupLeader;
    for (final RideTemplateGroupDto g
        in template?.groups ?? const <RideTemplateGroupDto>[]) {
      final PublicUserDto? leader = g.leader;
      if (leader != null) _leaderNames[leader.id] = leader.displayName;
    }
    _form = template == null
        ? RideTemplateForm.initial(
            widget.team,
            firstGroupName: _defaultGroupName(1),
          )
        : RideTemplateForm.fromTemplate(template);
    _initialJson = _json(_form);
    _name = TextEditingController(text: _form.name)
      ..addListener(() => _update(_form.copyWith(name: _name.text)));
    _nextNumber = TextEditingController(
      text: _form.nextNumber?.toString() ?? '',
    )..addListener(_onNextNumberChanged);
    _markdown = TextEditingController(text: _form.markdown)
      ..addListener(() => _update(_form.copyWith(markdown: _markdown.text)));
    for (int i = 0; i < _form.groups.length; i++) {
      _groupUids.add(_nextUid++);
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _nextNumber.dispose();
    _markdown.dispose();
    super.dispose();
  }

  RideTemplateRequest _request(RideTemplateForm form) =>
      form.toRequest(stored: _stored, withLeader: _withLeader);

  String _json(RideTemplateForm form) => jsonEncode(_request(form).toJson());

  static String _defaultGroupName(int number) => 'rides.editor.groupDefaultName'
      .tr(namedArgs: <String, String>{'number': '$number'});

  bool get _dirty => !_saved && _json(_form) != _initialJson;

  @override
  bool get hasUnsavedChanges => _dirty;

  @override
  bool get isFormBusy => !_saved && _saving;

  void _update(RideTemplateForm next) {
    if (identical(next, _form)) return;
    setState(() => _form = next);
  }

  /// Un champ vidé veut dire « ne pas numéroter » : `null`, pas zéro.
  void _onNextNumberChanged() {
    final int? value = int.tryParse(_nextNumber.text.trim());
    if (value == _form.nextNumber) return;
    _update(_form.copyWith(nextNumber: () => value));
  }

  // ── Tags ───────────────────────────────────────────────────────────────

  Future<void> _editTags(List<TagWithUsageDto> vocabulary) async {
    final List<String>? picked = await showTagPickerSheet(
      context,
      vocabulary: vocabulary,
      selected: _form.tagIds,
      title: 'rides.templates.tagsPickerTitle'.tr(),
      hint: 'rides.editor.tagsPickerHint'.tr(),
      maxSelected: kRideMaxTags,
    );
    if (picked == null) return;
    _update(_form.copyWith(tagIds: picked));
  }

  String _tagLabels(List<TagWithUsageDto> vocabulary) {
    final Map<String, String> labels = <String, String>{
      for (final TagWithUsageDto t in vocabulary) t.id: t.label,
    };
    return _form.tagIds
        .map((String id) => labels[id])
        .whereType<String>()
        .join(', ');
  }

  // ── Groupes ────────────────────────────────────────────────────────────

  void _setGroup(int index, RideGroupForm group) {
    final List<RideGroupForm> groups = <RideGroupForm>[..._form.groups];
    groups[index] = group;
    _update(_form.copyWith(groups: groups));
  }

  void _addGroup() {
    setState(() {
      _groupUids.add(_nextUid++);
      _form = _form.copyWith(
        groups: <RideGroupForm>[
          ..._form.groups,
          RideGroupForm(name: _defaultGroupName(_form.groups.length + 1)),
        ],
      );
    });
  }

  void _moveGroup(int index, int delta) {
    final int to = index + delta;
    if (to < 0 || to >= _form.groups.length) return;
    setState(() {
      final List<RideGroupForm> groups = <RideGroupForm>[..._form.groups];
      final RideGroupForm g = groups.removeAt(index);
      groups.insert(to, g);
      final int uid = _groupUids.removeAt(index);
      _groupUids.insert(to, uid);
      _form = _form.copyWith(groups: groups);
    });
  }

  /// Retirer un groupe de modèle ne coûte rien à personne : aucune
  /// inscription n'y est attachée, donc pas de confirmation.
  void _removeGroup(int index) {
    setState(() {
      _groupUids.removeAt(index);
      _form = _form.copyWith(
        groups: <RideGroupForm>[..._form.groups]..removeAt(index),
      );
    });
  }

  Future<void> _editGroupTime(int index) async {
    final String? time = _form.groups[index].time;
    final List<String> parts = time?.split(':') ?? const <String>[];
    final TimeOfDay initial = time == null
        ? const TimeOfDay(hour: kDefaultRideHour, minute: 0)
        : TimeOfDay(
            hour: int.tryParse(parts.first) ?? 0,
            minute: int.tryParse(parts.elementAtOrNull(1) ?? '') ?? 0,
          );
    final TimeOfDay? picked = await showTimePicker(
      context: context,
      initialTime: initial,
    );
    if (picked == null) return;
    final String hhmm =
        '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}';
    _setGroup(index, _form.groups[index].copyWith(time: () => hhmm));
  }

  Future<void> _editGroupLeader(int index) async {
    final MemberDto? member = await showTeamLeaderPicker(
      context,
      repo: ref.read(rideEditorRepositoryProvider),
      teamSlug: _teamSlug,
    );
    if (member == null || !mounted) return;
    _leaderNames[member.user.id] = member.user.displayName;
    _setGroup(
      index,
      _form.groups[index].copyWith(leaderId: () => member.user.id),
    );
  }

  Future<void> _editGroupRoute(int index) async {
    final RouteDto? route = await showTeamRoutePicker(
      context,
      repo: ref.read(rideEditorRepositoryProvider),
      teamSlug: _teamSlug,
      units: ref.read(unitSystemProvider),
    );
    if (route == null || !mounted) return;
    _pickedNames[route.slug] = route.name;
    _setGroup(index, _form.groups[index].copyWith(routeSlug: () => route.slug));
  }

  /// Ce que le modèle gardait et que le serveur dit inutilisable, tant que
  /// rien d'autre n'est choisi à la place.
  List<Widget> _unavailableBanners(int index) {
    final RideGroupForm group = _form.groups[index];
    final RideTemplateGroupDto? stored = _stored?.groups
        .where((RideTemplateGroupDto g) => g.id == group.id)
        .firstOrNull;
    if (stored == null) return const <Widget>[];
    final Map<String, String> args = <String, String>{
      'name': group.hasName ? group.name.trim() : stored.name,
    };
    Widget banner(Key key, IconData icon, String message) => Padding(
      padding: const EdgeInsets.only(top: PdlSpacing.chipGap),
      child: PdlBanner(
        key: key,
        tone: PdlBannerTone.warn,
        icon: icon,
        message: message.tr(namedArgs: args),
      ),
    );
    return <Widget>[
      if (stored.routeUnavailable && group.routeSlug == null)
        banner(
          keys.rideTemplateEditor.routeUnavailable(index),
          PdlIcons.route,
          'rides.templates.routeUnavailable',
        ),
      if (_withLeader && stored.leaderUnavailable && group.leaderId == null)
        banner(
          keys.rideTemplateEditor.leaderUnavailable(index),
          PdlIcons.leader,
          'rides.templates.leaderUnavailable',
        ),
    ];
  }

  // ── Enregistrer ────────────────────────────────────────────────────────

  @override
  Future<bool> askDiscard() => confirmDestructive(
    context,
    title: 'rides.editor.discardTitle'.tr(),
    message: 'rides.editor.discardMessage'.tr(),
    confirmLabel: 'rides.editor.discardConfirm'.tr(),
  );

  Future<void> _save() async {
    if (_saving) return;
    FocusScope.of(context).unfocus();
    if (!_form.isValid) {
      setState(() {
        _showErrors = true;
        _error = 'rides.editor.invalid'.tr();
      });
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    await _send(_request(_form));
  }

  /// Envoie [request] ; sur un refus `INCOMPATIBLE_VISIBILITY` (un modèle
  /// visible hors de l'équipe qui nomme des parcours « Équipe »), demande s'il
  /// faut ouvrir ces parcours, puis rejoue **la même** requête avec
  /// `alignVisibility`, comme l'éditeur de sortie.
  Future<void> _send(
    RideTemplateRequest request, {
    List<IncompatibleRouteDto> aligned = const <IncompatibleRouteDto>[],
  }) async {
    final RideTemplateRepository repo = ref.read(
      rideTemplateRepositoryProvider,
    );
    // Pris avant l'`await` : pendant l'enregistrement le retour est permis, et
    // l'écran peut être démonté avant la réponse.
    final ProviderContainer container = ProviderScope.containerOf(
      context,
      listen: false,
    );
    final RideTemplateDto? template = _template;
    try {
      if (template == null) {
        await repo.create(_teamSlug, request);
      } else {
        await repo.update(_teamSlug, template.slug, request);
      }
      // Le modèle est écrit même si l'écran est parti : les vues dessous
      // (liste, détail, tableau de bord) doivent le savoir.
      notifyRideTemplatesChanged(container);
      // Les parcours ouverts par l'alignement ont changé de visibilité.
      for (final IncompatibleRouteDto route in aligned) {
        invalidateRouteChanged(
          container.invalidate,
          teamSlug: _teamSlug,
          routeKey: RouteKey(teamSlug: _teamSlug, routeSlug: route.slug),
        );
      }
      if (!mounted) return;
      _saved = true;
      ScaffoldMessenger.maybeOf(context)?.showSnackBar(
        SnackBar(
          content: Text(
            template == null
                ? 'rides.templates.created'.tr()
                : 'rides.templates.saved'.tr(),
          ),
        ),
      );
      // La liste est dessous : on y revient ; ouvert par un lien, sans rien
      // dessous, on y va.
      final GoRouter router = GoRouter.of(context);
      if (router.canPop()) {
        router.pop();
      } else {
        router.go(Paths.rideTemplates(_teamSlug));
      }
    } catch (error, stackTrace) {
      if (!mounted) return;
      final IncompatibleVisibility? refusal = incompatibleVisibilityOf(error);
      if (refusal != null &&
          refusal.routes.isNotEmpty &&
          request.alignVisibility != true) {
        final bool align = await confirmVisibilityAlignment(
          context,
          kind: AlignedKind.template,
          routes: refusal.routes,
        );
        if (!mounted) return;
        if (align) {
          await _send(
            request.copyWith(alignVisibility: true),
            aligned: refusal.routes,
          );
          return;
        }
        setState(() => _saving = false);
        return;
      }
      setState(() {
        _saving = false;
        _error = getErrorMessage(error, stackTrace);
      });
    }
  }

  Widget _placeRow({required bool start}) {
    final String? id = start ? _form.startPlaceId : _form.endPlaceId;
    final PlaceDetailDto? place = id == null
        ? null
        : ref.watch(editorPlaceProvider((teamSlug: _teamSlug, id: id))).value;
    return EditorPlaceRow(
      key: start ? keys.rideEditor.startPlaceRow : keys.rideEditor.endPlaceRow,
      teamSlug: _teamSlug,
      start: start,
      placeId: id,
      placeName: id == null ? null : (place?.name ?? _pickedNames[id]),
      onCleared: () => _update(
        start
            ? _form.copyWith(startPlaceId: () => null)
            : _form.copyWith(endPlaceId: () => null),
      ),
      onTap: _saving
          ? null
          : () async {
              final PlaceDetailDto? p = await showTeamPlacePicker(
                context,
                repo: ref.read(rideEditorRepositoryProvider),
                teamSlug: _teamSlug,
                start: start,
              );
              if (p == null || !mounted) return;
              _pickedNames[p.id] = p.name;
              _update(
                start
                    ? _form.copyWith(startPlaceId: () => p.id)
                    : _form.copyWith(endPlaceId: () => p.id),
              );
            },
    );
  }

  // ── Écran ──────────────────────────────────────────────────────────────

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;

    final List<TagWithUsageDto> vocabulary =
        ref
            .watch(
              teamTagsProvider((teamSlug: _teamSlug, type: TagTarget.ride)),
            )
            .value ??
        const <TagWithUsageDto>[];

    final Map<String, RouteDetailDto> groupRoutes =
        ref
            .watch(
              editorGroupRoutesProvider((
                teamSlug: _teamSlug,
                slugs: groupRoutesKey(
                  _form.groups.map((RideGroupForm g) => g.routeSlug),
                ),
              )),
            )
            .value ??
        const <String, RouteDetailDto>{};

    return PopScope(
      canPop: !_dirty || _saving,
      onPopInvokedWithResult: (bool didPop, Object? _) async {
        if (didPop) return;
        final NavigatorState navigator = Navigator.of(context);
        if (await confirmDiscard()) {
          _saved = true;
          navigator.pop();
        }
      },
      child: PdlScreenScaffold(
        appBar: PdlAppBar(
          title: widget.title,
          onBack: () => Navigator.of(context).maybePop(),
          backSemanticLabel: 'common.back'.tr(),
        ),
        actionBar: PdlActionBar(
          children: <Widget>[
            PdlButton(
              key: keys.rideTemplateEditor.saveButton,
              label: 'rides.editor.save'.tr(),
              loading: _saving,
              loadingLabel: 'rides.editor.saving'.tr(),
              onPressed: _save,
            ),
          ],
        ),
        slivers: <Widget>[
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(
              PdlSpacing.section,
              PdlSpacing.section,
              PdlSpacing.section,
              PdlSpacing.section * 2,
            ),
            sliver: SliverList.list(
              children: <Widget>[
                if (_error != null) ...<Widget>[
                  PdlBanner(
                    key: keys.rideTemplateEditor.errorBanner,
                    tone: PdlBannerTone.danger,
                    icon: PdlIcons.error,
                    message: _error!,
                    onDismiss: () => setState(() => _error = null),
                    dismissSemanticLabel: 'common.close'.tr(),
                  ),
                  const SizedBox(height: PdlSpacing.section),
                ],

                // ── Nom et numérotation ──
                TextField(
                  key: keys.rideTemplateEditor.nameField,
                  controller: _name,
                  enabled: !_saving,
                  textCapitalization: TextCapitalization.sentences,
                  inputFormatters: <TextInputFormatter>[
                    LengthLimitingTextInputFormatter(
                      kRideTemplateNameMaxLength,
                    ),
                  ],
                  style: t.bodyStrong,
                  decoration: InputDecoration(
                    labelText: 'rides.templates.name'.tr(),
                    hintText: 'rides.templates.namePlaceholder'.tr(),
                    errorText: _showErrors && !_form.nameValid
                        ? 'rides.templates.nameError'.tr()
                        : null,
                  ),
                ),
                const SizedBox(height: PdlSpacing.section),
                TextField(
                  key: keys.rideTemplateEditor.nextNumberField,
                  controller: _nextNumber,
                  enabled: !_saving,
                  keyboardType: TextInputType.number,
                  inputFormatters: <TextInputFormatter>[
                    FilteringTextInputFormatter.digitsOnly,
                    LengthLimitingTextInputFormatter(
                      kRideTemplateNextNumberMaxDigits,
                    ),
                  ],
                  decoration: InputDecoration(
                    labelText: 'rides.templates.nextNumber'.tr(),
                    hintText: 'rides.templates.nextNumberNone'.tr(),
                    helperText: 'rides.templates.nextNumberHint'.tr(),
                    helperMaxLines: 4,
                    helperStyle: t.xs.copyWith(color: c.textDimmed),
                  ),
                ),
                const SizedBox(height: PdlSpacing.section),

                // ── Description ── Pas d'image : le modèle n'a pas de médias.
                EditorSection(
                  title: 'rides.editor.description'.tr(),
                  child: RichMarkdownEditorField(
                    title: 'rides.editor.description'.tr(),
                    controller: _markdown,
                    fieldKey: keys.rideTemplateEditor.markdownField,
                    // « Description », comme sur le site.
                    hintText: 'routes.editor.markdownPlaceholder'.tr(),
                    enabled: !_saving,
                    errorText: _form.markdownValid
                        ? null
                        : 'rides.editor.markdownTooLong'.tr(),
                  ),
                ),

                // ── Lieux ──
                EditorSection(
                  title: 'rides.editor.places'.tr(),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      _placeRow(start: true),
                      _placeRow(start: false),
                    ],
                  ),
                ),

                // ── Tags ── Rien à proposer sans vocabulaire, sauf à garder
                // des tags déjà posés.
                if (vocabulary.isNotEmpty || _form.tagIds.isNotEmpty)
                  EditorSection(
                    title: 'rides.editor.tags'.tr(),
                    child: PdlSettingRow(
                      key: keys.rideTemplateEditor.tagsRow,
                      padding: EdgeInsets.zero,
                      icon: PdlIcons.tag,
                      title: _form.tagIds.isEmpty
                          ? 'rides.editor.tagsNone'.tr()
                          : _tagLabels(vocabulary),
                      onTap: _saving || vocabulary.isEmpty
                          ? null
                          : () => _editTags(vocabulary),
                    ),
                  ),

                // ── Visibilité et statut des sorties créées ──
                // Le modèle n'a pas de bloc `permissions` : la liste de
                // l'équipe pour les modèles (docs/LEDGER_*.md MOB-137).
                VisibilityField(
                  title: 'rides.templates.visibility'.tr(),
                  selectorKey: keys.rideTemplateEditor.visibility,
                  allowed: allowedVisibilitiesFor(
                    widget.team,
                    VisibilityKind.rideTemplate,
                  ),
                  value: _form.visibility,
                  onChanged: (Visibility v) =>
                      _update(_form.copyWith(visibility: v)),
                  teamPrivate: isPrivateTeam(widget.team),
                  enabled: !_saving,
                ),
                EditorSection(
                  title: 'rides.templates.status'.tr(),
                  child: PdlSegmented<Status>(
                    key: keys.rideTemplateEditor.status,
                    value: _form.status,
                    onChanged: (Status s) => _update(_form.copyWith(status: s)),
                    segments: <PdlSegment<Status>>[
                      for (final Status s in Status.$valuesDefined)
                        PdlSegment<Status>(
                          value: s,
                          label: 'status.${s.json!.toLowerCase()}'.tr(),
                        ),
                    ],
                  ),
                ),

                // ── Groupes ──
                EditorSection(
                  title: 'rides.editor.groups'.tr(),
                  hint: _withLeader
                      ? 'rides.templates.groupsHint'.tr()
                      : 'rides.templates.groupsHintNoLeader'.tr(),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      for (int i = 0; i < _form.groups.length; i++) ...<Widget>[
                        RideGroupEditor(
                          key: ValueKey<int>(_groupUids[i]),
                          fieldKeys: keys.rideTemplateEditor,
                          showMax: widget.team.enableGroupCapacity,
                          index: i,
                          group: _form.groups[i],
                          isFirst: i == 0,
                          isLast: i == _form.groups.length - 1,
                          onChanged: (RideGroupForm g) => _setGroup(i, g),
                          onPickTime: () => _editGroupTime(i),
                          leaderName: _leaderNames[_form.groups[i].leaderId],
                          routeName:
                              groupRoutes[_form.groups[i].routeSlug]?.name ??
                              _pickedNames[_form.groups[i].routeSlug],
                          onPickLeader: _withLeader
                              ? () => _editGroupLeader(i)
                              : null,
                          onPickRoute: () => _editGroupRoute(i),
                          onMoveUp: () => _moveGroup(i, -1),
                          onMoveDown: () => _moveGroup(i, 1),
                          onRemove: () => _removeGroup(i),
                        ),
                        ..._unavailableBanners(i),
                        const SizedBox(height: PdlSpacing.chipGap),
                      ],
                      Align(
                        alignment: AlignmentDirectional.centerStart,
                        child: PdlButton(
                          key: keys.rideTemplateEditor.addGroupButton,
                          label: 'rides.editor.groupAdd'.tr(),
                          icon: PdlIcons.add,
                          variant: PdlButtonVariant.outline,
                          size: PdlButtonSize.sm,
                          enabled: !_saving,
                          onPressed: _addGroup,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
