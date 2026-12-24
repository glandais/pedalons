import 'dart:convert';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart' hide Visibility;

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../core/widgets/stale_editor_banner.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/utils/unsaved_forms.dart';
import '../../../../core/widgets/zone_mention_line.dart';
import '../../../../keys.dart';
import '../../../profile/presentation/widgets/confirm_sheet.dart';
import '../../../routes/providers/route_changes.dart';
import '../../../routes/providers/route_detail_provider.dart';
import '../../../tags/presentation/tag_filter.dart';
import '../../../tags/providers/team_tags_provider.dart';
import '../../../teams/providers/team_providers.dart';
import '../../../visibility/domain/content_visibility.dart';
import '../../../visibility/domain/incompatible_visibility.dart';
import '../../../visibility/presentation/visibility_field.dart';
import '../../../visibility/presentation/visibility_refusal.dart';
import '../../data/ride_editor_repository.dart';
import '../../data/ride_repository.dart';
import '../../domain/ride_form.dart';
import '../../domain/ride_removal.dart';
import '../widgets/ride_removal_confirm.dart';
import '../../providers/ride_changes.dart';
import '../../providers/ride_detail_provider.dart';
import '../../providers/ride_editor_providers.dart';
import '../widgets/editor/editor_media_actions.dart';
import '../widgets/editor/early_group_notice.dart';
import '../widgets/editor/editor_section.dart';
import '../widgets/editor/rich_markdown_editor_field.dart';
import '../widgets/editor/ride_group_editor.dart';
import '../widgets/editor/ride_media_section.dart';
import '../widgets/editor/place_picker.dart';
import '../widgets/editor/publish_at_field.dart';
import '../widgets/editor/search_picker_sheet.dart';
import '../widgets/editor/slug_edit_sheet.dart';
import '../widgets/templates/ride_template_summary.dart';

/// Créer ([rideSlug] nul) ou modifier une sortie — le pendant mobile de
/// `CreateRidePage` / `EditRidePage` du site, au même contrat
/// (docs/LEDGER_*.md MOB-80).
///
/// Ouvert aux organisateurs et administrateurs de l'équipe (et à l'admin de
/// plateforme), modules sorties **et** parcours actifs : la règle de
/// `RideAccessChecker`. Quelqu'un d'autre arrivé ici par un lien lit un refus
/// plutôt qu'un formulaire qui finirait en 403.
///
/// [templateSlug] (`?template=` à la création) pré-remplit le formulaire
/// depuis un modèle, comme « Créer depuis un modèle » au tableau de bord.
class RideEditorPage extends ConsumerStatefulWidget {
  const RideEditorPage({
    super.key,
    required this.teamSlug,
    this.rideSlug,
    this.templateSlug,
  });

  final String teamSlug;
  final String? rideSlug;
  final String? templateSlug;

  @override
  ConsumerState<RideEditorPage> createState() => _RideEditorPageState();
}

class _RideEditorPageState extends ConsumerState<RideEditorPage> {
  /// Le formulaire a été construit au moins une fois (ledger `MOB-279`).
  bool _formShown = false;

  bool get _isEdit => widget.rideSlug != null;

  @override
  Widget build(BuildContext context) {
    final AsyncValue<TeamDetailDto> team = ref.watch(
      teamDetailProvider(widget.teamSlug),
    );
    final RideKey? rideKey = _isEdit
        ? RideKey(teamSlug: widget.teamSlug, rideSlug: widget.rideSlug!)
        : null;
    final AsyncValue<RideDto>? ride = rideKey == null
        ? null
        : ref.watch(rideDetailProvider(rideKey));
    // La modification lit le droit que le backend calcule pour **cette**
    // sortie ; la création, qui n'a pas d'entité, garde la règle de rôle
    // (docs/LEDGER_*.md MOB-137 : aucun champ calculé ne la porte).
    final bool? canManage = _isEdit
        ? ride?.value?.permissions.canEdit
        : ref.watch(canManageRidesProvider(widget.teamSlug));

    final String title = _isEdit
        ? 'rides.editor.editTitle'.tr()
        : 'rides.editor.createTitle'.tr();

    Widget shell(Widget body) => PdlScreenScaffold(
      appBar: PdlAppBar(
        title: title,
        onBack: () => context.pop(),
        backSemanticLabel: 'common.back'.tr(),
      ),
      body: body,
    );

    // Une relecture qui échoue sous un formulaire ouvert (le canal de
    // changements, une autre personne qui supprime la sortie) ne le démonte
    // pas : la saisie reste, un bandeau prévient (ledger `MOB-239`).
    final Object? error =
        (team.hasValue ? null : team.error) ??
        (ride == null || ride.hasValue ? null : ride.error);
    final Object? staleError = ride != null && ride.hasValue
        ? ride.error
        : null;
    if (error != null) {
      return shell(
        PdlEmptyState(
          key: keys.rideEditor.loadError,
          variant: PdlEmptyVariant.error,
          title: 'common.loadError'.tr(),
          message: getErrorMessage(error),
          actions: <Widget>[
            PdlButton(
              label: 'common.retry'.tr(),
              onPressed: () {
                ref.invalidate(teamDetailProvider(widget.teamSlug));
                if (rideKey != null) {
                  ref.invalidate(rideDetailProvider(rideKey));
                }
              },
            ),
          ],
        ),
      );
    }

    final TeamDetailDto? teamValue = team.value;
    final RideDto? rideValue = ride?.value;
    // Tant que la sortie se relit (un enregistrement vient de l'invalider),
    // sa valeur précédente n'est pas celle à éditer : le formulaire, qui ne se
    // met plus à jour ensuite, ne se construit pas dessus la première fois.
    // Une relecture sous un formulaire déjà ouvert ne le démonte pas
    // (ledger `MOB-279`, `MOB-239`).
    final bool readingAgain = !_formShown && (ride?.isLoading ?? false);
    if (teamValue == null ||
        (_isEdit && rideValue == null) ||
        readingAgain ||
        canManage == null) {
      return shell(const Center(child: CircularProgressIndicator.adaptive()));
    }

    final bool modulesOn = teamValue.enableRides && teamValue.enableRoutes;
    if (!canManage || !modulesOn) {
      return shell(
        PdlEmptyState(
          key: keys.rideEditor.forbidden,
          variant: PdlEmptyVariant.empty,
          icon: PdlIcons.admin,
          title: 'rides.editor.forbiddenTitle'.tr(),
          message: canManage
              ? 'rides.editor.modulesOffMessage'.tr()
              : 'rides.editor.forbiddenMessage'.tr(),
          actions: <Widget>[
            PdlButton(
              label: 'common.back'.tr(),
              variant: PdlButtonVariant.outline,
              onPressed: () => context.pop(),
            ),
          ],
        ),
      );
    }

    _formShown = true;
    return _RideEditorForm(
      // Une sortie rechargée sous l'écran (slug changé, autre appareil) ne
      // réécrit pas un formulaire en cours : la clé ne suit que son id.
      key: ValueKey<String>(rideValue?.id ?? 'new-${widget.teamSlug}'),
      team: teamValue,
      ride: rideValue,
      templateSlug: widget.templateSlug,
      title: title,
      staleError: staleError,
    );
  }
}

class _RideEditorForm extends ConsumerStatefulWidget {
  const _RideEditorForm({
    super.key,
    required this.team,
    required this.ride,
    required this.templateSlug,
    required this.title,
    this.staleError,
  });

  final TeamDetailDto team;
  final RideDto? ride;
  final String? templateSlug;
  final String title;

  /// La relecture de la sortie a échoué, le formulaire reste (`MOB-239`).
  final Object? staleError;

  @override
  ConsumerState<_RideEditorForm> createState() => _RideEditorFormState();
}

class _RideEditorFormState extends ConsumerState<_RideEditorForm>
    with
        EditorMediaActions<_RideEditorForm>,
        UnsavedFormGuard<_RideEditorForm> {
  late RideForm _form;
  late final RideForm _initial;
  late String _initialJson;

  late final TextEditingController _name;
  late final TextEditingController _markdown;

  /// Une clé locale par groupe, stable au réordonnancement : c'est elle qui
  /// garde chaque carte (et ses champs) attachée à son groupe.
  final List<int> _groupUids = <int>[];
  int _nextUid = 0;

  /// Les noms des meneurs connus : ceux de la sortie, puis ceux choisis ici.
  final Map<String, String> _leaderNames = <String, String>{};

  /// Les noms des parcours et des lieux choisis dans une feuille : affichés
  /// tout de suite, le temps que leur détail se charge (sinon la ligne montre
  /// un slug ou « … » pendant l'aller-retour).
  final Map<String, String> _pickedNames = <String, String>{};

  /// Le dernier fuseau résolu, gardé pendant qu'un nouveau se calcule.
  late String _lastZone;

  bool _uploading = false;

  /// Un modèle se charge : ni second chargement ni enregistrement d'ici là, ni
  /// saisie, qu'il écraserait en arrivant.
  bool _loadingTemplate = false;

  /// Le jour et l'heure choisis à la main, qu'aucun modèle ne déplace
  /// (docs/LEDGER_*.md MOB-306).
  bool _dayPicked = false;
  bool _timePicked = false;
  bool _saving = false;
  bool _saved = false;
  bool _showErrors = false;
  String? _error;

  RideDto? get _ride => widget.ride;

  /// La version lue à l'ouverture du formulaire, et non celle de `widget.ride` :
  /// le canal de changements recharge la fiche quand quelqu'un d'autre
  /// enregistre, et envoyer sa version ferait passer l'écrasement sans 409
  /// (docs/LEDGER_*.md WEB-262).
  int? _loadedVersion;
  String get _teamSlug => widget.team.slug;
  RideEditorRepository get _repo => ref.read(rideEditorRepositoryProvider);

  @override
  void initState() {
    super.initState();
    final RideDto? ride = _ride;
    _loadedVersion = ride?.version;
    _initial = ride == null
        ? RideForm.initial(widget.team, firstGroupName: _defaultGroupName(1))
        : RideForm.fromRide(ride);
    _form = _initial;
    _initialJson = _json(_initial);
    _name = TextEditingController(text: _form.name)
      ..addListener(() => _update(_form.copyWith(name: _name.text)));
    _markdown = TextEditingController(text: _form.media.markdown)
      ..addListener(
        () => _update(
          _form.copyWith(media: _form.media.copyWith(markdown: _markdown.text)),
        ),
      );
    for (int i = 0; i < _form.groups.length; i++) {
      _groupUids.add(_nextUid++);
    }
    if (ride != null) {
      for (final RideGroupDto g in ride.groups) {
        final PublicUserDto? leader = g.leader;
        if (leader != null) _leaderNames[leader.id] = leader.displayName;
      }
    }
    if (ride == null) {
      for (final PlaceDetailDto? p in <PlaceDetailDto?>[
        widget.team.defaultStartPlace,
        widget.team.defaultEndPlace,
      ]) {
        if (p != null) _pickedNames[p.id] = p.name;
      }
    }
    _lastZone = ride?.timezone ?? widget.team.timezone;
    final String? template = widget.templateSlug;
    if (ride == null && template != null) _loadTemplateSlug(template);
  }

  @override
  void dispose() {
    _name.dispose();
    _markdown.dispose();
    super.dispose();
  }

  static String _json(RideForm form) => jsonEncode(form.toRequest().toJson());

  static String _defaultGroupName(int number) => 'rides.editor.groupDefaultName'
      .tr(namedArgs: <String, String>{'number': '$number'});

  bool get _dirty => !_saved && _json(_form) != _initialJson;

  @override
  bool get hasUnsavedChanges => _dirty;

  @override
  bool get isFormBusy => !_saved && _saving;

  void _update(RideForm next) {
    if (identical(next, _form)) return;
    setState(() => _form = next);
  }

  // ── Fuseau de la sortie ────────────────────────────────────────────────
  //
  // Lieu de départ, sinon départ du parcours du premier groupe qui en a un,
  // sinon équipe (ledger `API-60`). Une sortie modifiée dont ni le lieu ni ce
  // parcours n'ont bougé garde le fuseau que le serveur lui a donné, sans
  // appel.

  /// Le parcours du premier groupe qui en a un : la sortie n'a pas de parcours
  /// propre, son fuseau se lit sur celui-ci.
  static String? _firstRouteSlug(RideForm form) {
    for (final RideGroupForm g in form.groups) {
      final String? slug = g.routeSlug;
      if (slug != null) return slug;
    }
    return null;
  }

  String _zone() {
    final RideDto? ride = _ride;
    if (ride != null &&
        _form.startPlaceId == _initial.startPlaceId &&
        _firstRouteSlug(_form) == _firstRouteSlug(_initial)) {
      return _lastZone = ride.timezone;
    }
    bool pending = false;

    String? fromPoint(GeoJsonPoint? point) {
      if (point == null || point.coordinates.length < 2) return null;
      final AsyncValue<String> zone = ref.watch(
        editorTimezoneProvider(timezoneKey(_teamSlug, point)),
      );
      if (zone.isLoading) pending = true;
      return zone.value;
    }

    final String? placeId = _form.startPlaceId;
    if (placeId != null) {
      final AsyncValue<PlaceDetailDto> place = ref.watch(
        editorPlaceProvider((teamSlug: _teamSlug, id: placeId)),
      );
      if (place.isLoading) pending = true;
      final String? zone = fromPoint(place.value?.geometry);
      if (zone != null) return _lastZone = zone;
    }
    final String? routeSlug = _firstRouteSlug(_form);
    if (!pending && routeSlug != null) {
      final AsyncValue<RouteDetailDto> route = ref.watch(
        editorRouteProvider((teamSlug: _teamSlug, id: routeSlug)),
      );
      if (route.isLoading) pending = true;
      final String? zone = fromPoint(route.value?.start);
      if (zone != null) return _lastZone = zone;
    }
    if (pending) return _lastZone;
    return _lastZone = widget.team.timezone;
  }

  // ── Modèle ─────────────────────────────────────────────────────────────

  Future<void> _loadTemplateSlug(String slug) async {
    _loadingTemplate = true;
    try {
      final RideTemplateDto template = await _repo.getTemplate(_teamSlug, slug);
      if (!mounted) return;
      await _applyTemplate(template);
    } catch (_) {
      // Un modèle illisible (supprimé, renommé) laisse le formulaire vide,
      // comme au site.
    } finally {
      if (mounted) setState(() => _loadingTemplate = false);
    }
  }

  Future<void> _applyTemplate(RideTemplateDto template) async {
    List<PublicationDtoRide> pastRides = const <PublicationDtoRide>[];
    try {
      pastRides = await _repo
          .templatePastRides(_teamSlug, template.id)
          .timeout(const Duration(seconds: 5));
    } catch (_) {
      // Hors ligne ou en erreur : l'heure du premier groupe du modèle.
    }
    if (!mounted) return;
    final DateTime current = _wall;
    final DateTime proposed = parseWallTime(
      defaultDepartureFor(template, pastRides, teamZone: widget.team.timezone),
    )!;
    final DateTime day = _dayPicked ? current : proposed;
    final DateTime time = _timePicked ? current : proposed;
    final RideForm next = _form
        .applyTemplate(
          template,
          teamStartPlaceId: widget.team.defaultStartPlace?.id,
          teamEndPlaceId: widget.team.defaultEndPlace?.id,
        )
        .copyWith(
          dateTime: wallTimeOf(
            DateTime(day.year, day.month, day.day, time.hour, time.minute),
          ),
        );
    setState(() {
      _form = next;
      _groupUids
        ..clear()
        ..addAll(<int>[for (final RideGroupForm _ in next.groups) _nextUid++]);
    });
    _name.text = next.name;
    _markdown.text = next.media.markdown;
    ScaffoldMessenger.maybeOf(context)?.showSnackBar(
      SnackBar(
        content: Text(
          'rides.editor.templateApplied'.tr(
            namedArgs: <String, String>{'name': template.name},
          ),
        ),
      ),
    );
  }

  Future<void> _pickTemplate() async {
    // Sans quoi la feuille refermée rendrait le clavier au champ d'avant.
    FocusScope.of(context).unfocus();
    final RideTemplateDto? template =
        await showSearchPickerSheet<RideTemplateDto>(
          context,
          title: 'rides.editor.templateTitle'.tr(),
          searchHint: 'rides.editor.templateSearch'.tr(),
          emptyMessage: 'rides.editor.templateEmpty'.tr(),
          idOf: (RideTemplateDto t) => t.id,
          load: (String? search, int page) async {
            final RideTemplateListResponse r = await _repo.searchTemplates(
              _teamSlug,
              search: search,
              page: page,
            );
            return (items: r.templates, total: r.total);
          },
          itemBuilder:
              (BuildContext _, RideTemplateDto t, VoidCallback onTap) =>
                  PdlSettingRow(
                    title: t.name,
                    icon: PdlIcons.template,
                    subtitle: rideTemplateSummary(t),
                    onTap: onTap,
                  ),
          footerBuilder: (BuildContext sheetContext) => SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.all(PdlSpacing.section),
              child: PdlButton(
                key: keys.rideEditor.manageTemplatesButton,
                label: 'rides.templates.manage'.tr(),
                icon: PdlIcons.template,
                variant: PdlButtonVariant.outline,
                fullWidth: true,
                onPressed: () {
                  Navigator.of(sheetContext).pop();
                  context.push(Paths.rideTemplates(_teamSlug));
                },
              ),
            ),
          ),
        );
    if (template == null || !mounted) return;
    // La liste ne porte pas forcément les groupes : on relit le modèle.
    setState(() => _loadingTemplate = true);
    try {
      final RideTemplateDto full = await _repo.getTemplate(
        _teamSlug,
        template.slug,
      );
      if (mounted) await _applyTemplate(full);
    } catch (error, stackTrace) {
      if (mounted) setState(() => _error = getErrorMessage(error, stackTrace));
    } finally {
      if (mounted) setState(() => _loadingTemplate = false);
    }
  }

  // ── Dates ──────────────────────────────────────────────────────────────

  DateTime get _wall =>
      parseWallTime(_form.dateTime) ??
      parseWallTime(
        nextWeekdayWallTime(
          kDefaultRideWeekday,
          kDefaultRideHour,
          widget.team.timezone,
        ),
      )!;

  Future<DateTime?> _pickDate(DateTime initial) {
    return showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(initial.year - 1),
      lastDate: DateTime(initial.year + 5),
    );
  }

  Future<TimeOfDay?> _pickTime(TimeOfDay initial) {
    return showTimePicker(context: context, initialTime: initial);
  }

  Future<void> _editDate() async {
    final DateTime wall = _wall;
    final DateTime? day = await _pickDate(wall);
    if (day == null) return;
    _dayPicked = true;
    _update(
      _form.copyWith(
        dateTime: wallTimeOf(
          DateTime(day.year, day.month, day.day, wall.hour, wall.minute),
        ),
      ),
    );
  }

  Future<void> _editTime() async {
    final DateTime wall = _wall;
    final TimeOfDay? time = await _pickTime(TimeOfDay.fromDateTime(wall));
    if (time == null) return;
    _timePicked = true;
    _update(
      _form.copyWith(
        dateTime: wallTimeOf(
          DateTime(wall.year, wall.month, wall.day, time.hour, time.minute),
        ),
      ),
    );
  }

  Future<void> _editPublishAt() async {
    final DateTime start =
        parseWallTime(_form.publishAt) ??
        AppFormatters.toZoneTime(
          DateTime.now().toUtc(),
          _lastZone,
        ).add(const Duration(hours: 1));
    final DateTime? day = await _pickDate(start);
    if (day == null || !mounted) return;
    final TimeOfDay? time = await _pickTime(TimeOfDay.fromDateTime(start));
    if (time == null) return;
    _update(
      _form.copyWith(
        publishAt: () => wallTimeOf(
          DateTime(day.year, day.month, day.day, time.hour, time.minute),
        ),
      ),
    );
  }

  /// Avance la sortie à l'heure [hhmm] du premier groupe — seulement par le
  /// bouton du bandeau, jamais de soi-même.
  void _moveRideTo(String hhmm) {
    _timePicked = true;
    _update(
      _form.copyWith(dateTime: '${_form.dateTime.substring(0, 11)}$hhmm:00'),
    );
  }

  // ── Lieux, parcours, meneurs, tags ─────────────────────────────────────

  Future<RouteDto?> _chooseRoute() {
    final UnitSystem units = ref.read(unitSystemProvider);
    return showSearchPickerSheet<RouteDto>(
      context,
      title: 'rides.editor.routePick'.tr(),
      searchHint: 'rides.editor.routeSearch'.tr(),
      emptyMessage: 'rides.editor.routeEmpty'.tr(),
      idOf: (RouteDto r) => r.slug,
      load: (String? search, int page) async {
        final RouteListResponse r = await _repo.searchRoutes(
          _teamSlug,
          search: search,
          page: page,
        );
        return (items: r.routes, total: r.total);
      },
      itemBuilder: (BuildContext _, RouteDto r, VoidCallback onTap) =>
          PdlSettingRow(
            icon: PdlIcons.route,
            title: r.name,
            subtitle: _routeStats(r.distance, r.elevationGain, units),
            onTap: onTap,
          ),
    );
  }

  static String _routeStats(double distance, double gain, UnitSystem units) =>
      '${AppFormatters.formatDistance(distance, units)} · '
      '${AppFormatters.formatElevationGain(gain, units)}';

  Future<MemberDto?> _chooseLeader() {
    return showSearchPickerSheet<MemberDto>(
      context,
      title: 'rides.editor.groupLeader'.tr(),
      searchHint: 'rides.editor.groupLeaderSearch'.tr(),
      emptyMessage: 'rides.editor.groupLeaderEmpty'.tr(),
      idOf: (MemberDto m) => m.user.id,
      load: (String? search, int page) async {
        final MemberListResponse r = await _repo.searchMembers(
          _teamSlug,
          search: search,
          page: page,
        );
        return (items: r.members, total: r.total);
      },
      itemBuilder: (BuildContext _, MemberDto m, VoidCallback onTap) => Padding(
        // La rangée n'a pas de marge à elle : l'avatar touchait le bord.
        padding: const EdgeInsets.symmetric(horizontal: PdlSpacing.section),
        child: PdlPersonRow(
          name: m.user.displayName,
          imageUrl: m.user.avatarUrl,
          onTap: onTap,
        ),
      ),
    );
  }

  Future<void> _editTags(List<TagWithUsageDto> vocabulary) async {
    final List<String>? picked = await showTagPickerSheet(
      context,
      vocabulary: vocabulary,
      selected: _form.tagIds,
      title: 'rides.editor.tagsPickerTitle'.tr(),
      hint: 'rides.editor.tagsPickerHint'.tr(),
      maxSelected: kRideMaxTags,
    );
    if (picked == null) return;
    _update(_form.copyWith(tagIds: picked));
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

  Future<void> _removeGroup(int index) async {
    final String? id = _form.groups[index].id;
    final int registered = id == null
        ? 0
        : (_ride?.groups
                  .where((RideGroupDto g) => g.id == id)
                  .firstOrNull
                  ?.countParticipants ??
              0);
    if (registered > 0) {
      // Le serveur supprimera les inscriptions et préviendra les inscrits :
      // on le dit avant, comme au site.
      final bool ok = await confirmDestructive(
        context,
        title: 'rides.editor.groupRemoveRegisteredTitle'.tr(),
        message: 'rides.editor.groupRemoveRegisteredMessage'.plural(registered),
        confirmLabel: 'rides.editor.groupRemoveConfirm'.tr(),
      );
      if (!ok || !mounted) return;
    }
    setState(() {
      _groupUids.removeAt(index);
      _form = _form.copyWith(
        groups: <RideGroupForm>[..._form.groups]..removeAt(index),
      );
    });
  }

  Future<void> _editGroupTime(int index) async {
    final RideGroupForm g = _form.groups[index];
    final TimeOfDay initial = g.time == null
        ? TimeOfDay.fromDateTime(_wall)
        : TimeOfDay(
            hour: int.tryParse(g.time!.split(':').first) ?? 0,
            minute:
                int.tryParse(g.time!.split(':').elementAtOrNull(1) ?? '') ?? 0,
          );
    final TimeOfDay? time = await _pickTime(initial);
    if (time == null) return;
    final String hhmm =
        '${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}';
    _setGroup(index, _form.groups[index].copyWith(time: () => hhmm));
  }

  Future<void> _editGroupLeader(int index) async {
    final MemberDto? member = await _chooseLeader();
    if (member == null || !mounted) return;
    _leaderNames[member.user.id] = member.user.displayName;
    _setGroup(
      index,
      _form.groups[index].copyWith(leaderId: () => member.user.id),
    );
  }

  Future<void> _editGroupRoute(int index) async {
    final RouteDto? route = await _chooseRoute();
    if (route == null || !mounted) return;
    _pickedNames[route.slug] = route.name;
    _setGroup(index, _form.groups[index].copyWith(routeSlug: () => route.slug));
  }

  // ── Médias ─────────────────────────────────────────────────────────────
  //
  // Les gestes sont ceux de [EditorMediaActions] ; l'écran dit où vivent le
  // formulaire et le texte.

  @override
  String get mediaTeamSlug => _teamSlug;

  @override
  MediaDto get editedMedia => _form.media;

  @override
  void applyMedia(MediaDto media) => _update(_form.copyWith(media: media));

  @override
  TextEditingController get markdownController => _markdown;

  @override
  void setMediaUploading(bool uploading) => setState(() {
    _uploading = uploading;
    if (uploading) _error = null;
  });

  @override
  void showMediaError(String message) => setState(() => _error = message);

  // ── Adresse (slug) ─────────────────────────────────────────────────────

  Future<void> _editSlug() async {
    final RideDto ride = _ride!;
    if (_dirty && !await confirmDiscard()) return;
    if (!mounted) return;
    final String? slug = await showSlugEditSheet(context, ride.slug);
    if (slug == null || slug == ride.slug || !mounted) return;
    try {
      final RideDto updated = await ref
          .read(rideRepositoryProvider)
          .changeSlug(_teamSlug, ride.slug, slug);
      if (!mounted) return;
      notifyRideChanged(
        ref,
        rideKey: RideKey(teamSlug: _teamSlug, rideSlug: ride.slug),
      );
      _saved = true;
      ScaffoldMessenger.maybeOf(
        context,
      )?.showSnackBar(SnackBar(content: Text('rides.editor.slugSaved'.tr())));
      // L'ancienne adresse ne mène plus nulle part : la pile repart de la
      // nouvelle, détail dessous.
      context.go(Paths.rideEdit(_teamSlug, updated.slug));
    } catch (error, stackTrace) {
      if (mounted) setState(() => _error = getErrorMessage(error, stackTrace));
    }
  }

  // ── Enregistrer ────────────────────────────────────────────────────────

  @override
  Future<bool> askDiscard() => confirmDestructive(
    context,
    title: 'rides.editor.discardTitle'.tr(),
    message: 'rides.editor.discardMessage'.tr(),
    confirmLabel: 'rides.editor.discardConfirm'.tr(),
  );

  /// Quelqu'un a modifié la sortie pendant la saisie : rien n'est écrasé. On
  /// propose de recharger la sortie (les saisies d'ici sont alors perdues) ou
  /// de rester sur le formulaire.
  ///
  /// `_saving` reste vrai le temps de la feuille : un lien en attente poserait
  /// sinon sa question par-dessus (docs/LEDGER_*.md MOB-294).
  Future<void> _offerReloadAfterConflict() async {
    final bool reload = await confirmDestructive(
      context,
      title: 'rides.editor.conflictTitle'.tr(),
      message: 'rides.editor.conflictMessage'.tr(),
      confirmLabel: 'rides.editor.conflictReload'.tr(),
    );
    if (!mounted) return;
    if (!reload) {
      setState(() => _saving = false);
      return;
    }
    final RideDto ride = _ride!;
    notifyRideChanged(
      ref,
      rideKey: RideKey(teamSlug: _teamSlug, rideSlug: ride.slug),
    );
    _saved = true;
    final GoRouter router = GoRouter.of(context);
    if (router.canPop()) {
      router.pop();
    } else {
      router.go(Paths.ride(_teamSlug, ride.slug));
    }
  }

  Future<void> _save(String zone) async {
    if (_saving || _uploading) return;
    FocusScope.of(context).unfocus();
    if (!_form.isValid(zone)) {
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
    RideRequest request = _form.toRequest();
    // Repasser en brouillon par le statut, c'est dépublier : la même
    // confirmation que la fiche (docs/LEDGER_*.md NOTIF-32). `_saving` reste
    // vrai le temps de la feuille, comme pour le conflit (MOB-294).
    final RideDto? ride = _ride;
    final int registered = ride == null ? 0 : rideRegisteredToWarn(ride);
    if (registered > 0 && request.status == Status.draft.json) {
      final ConfirmChoice choice = await confirmRideRemoval(
        context,
        title: 'rides.manage.unpublishTitle'.tr(),
        message: 'rides.manage.unpublishMessage'.tr(),
        confirmLabel: 'rides.manage.unpublish'.tr(),
        registered: registered,
        canCancel: ride!.permissions.canEdit,
      );
      if (!mounted) return;
      if (choice == ConfirmChoice.keep) {
        setState(() => _saving = false);
        return;
      }
      if (choice == ConfirmChoice.alternative) {
        request = request.copyWith(
          status: Status.cancelled.json!,
          publishAt: null,
        );
      }
    }
    await _send(request);
  }

  /// Envoie [request] ; sur un refus `INCOMPATIBLE_VISIBILITY` (une sortie
  /// visible hors de l'équipe dont des parcours sont « Équipe », décision
  /// D5), demande s'il faut ouvrir ces parcours, puis rejoue **la même**
  /// requête avec `alignVisibility` — le formulaire n'a pas bougé entre-temps,
  /// la feuille le recouvre (docs/LEDGER_*.md MOB-137).
  Future<void> _send(
    RideRequest request, {
    List<IncompatibleRouteDto> aligned = const <IncompatibleRouteDto>[],
  }) async {
    final RideRepository rides = ref.read(rideRepositoryProvider);
    final RideDto? ride = _ride;
    try {
      // La version lue à l'ouverture : si quelqu'un a modifié la sortie
      // depuis, le serveur refuse (409 `RIDE_VERSION_CONFLICT`) plutôt que
      // d'écraser (docs/LEDGER_*.md WEB-262).
      final RideDto saved = ride == null
          ? await rides.createRide(_teamSlug, request)
          : await rides.updateRide(
              _teamSlug,
              ride.slug,
              request.copyWith(expectedVersion: _loadedVersion),
            );
      if (!mounted) return;
      final RideKey key = RideKey(teamSlug: _teamSlug, rideSlug: saved.slug);
      notifyRideChanged(ref, rideKey: key);
      // Les parcours ouverts par l'alignement ont changé de visibilité.
      for (final IncompatibleRouteDto route in aligned) {
        notifyRouteChanged(
          ref,
          teamSlug: _teamSlug,
          routeKey: RouteKey(teamSlug: _teamSlug, routeSlug: route.slug),
        );
      }
      _saved = true;
      final ScaffoldMessengerState? messenger = ScaffoldMessenger.maybeOf(
        context,
      );
      messenger?.showSnackBar(
        SnackBar(
          content: Text(
            ride == null
                ? 'rides.editor.created'.tr()
                : 'rides.editor.saved'.tr(),
          ),
        ),
      );
      final GoRouter router = GoRouter.of(context);
      if (ride == null) {
        // La création laisse place à la fiche de la sortie créée.
        router.pushReplacement(Paths.ride(_teamSlug, saved.slug));
      } else if (router.canPop()) {
        router.pop();
      } else {
        router.go(Paths.ride(_teamSlug, saved.slug));
      }
    } catch (error, stackTrace) {
      if (!mounted) return;
      if (isRideVersionConflict(error)) {
        await _offerReloadAfterConflict();
        return;
      }
      final IncompatibleVisibility? refusal = incompatibleVisibilityOf(error);
      // Le refus liste les parcours : c'est la feuille qui le dit, pas le
      // message générique. Déjà rejouée, ou sans liste, la requête finit en
      // erreur de l'écran.
      if (refusal != null &&
          refusal.routes.isNotEmpty &&
          request.alignVisibility != true) {
        final bool align = await confirmVisibilityAlignment(
          context,
          kind: AlignedKind.ride,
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

  // ── Écran ──────────────────────────────────────────────────────────────

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final String zone = _zone();
    final DateTime wall = _wall;
    final DateTime instant = AppFormatters.zoneWallClockToUtc(wall, zone);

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

    final String? startPlaceId = _form.startPlaceId;
    final String? endPlaceId = _form.endPlaceId;
    final PlaceDetailDto? startPlace = startPlaceId == null
        ? null
        : ref
              .watch(
                editorPlaceProvider((teamSlug: _teamSlug, id: startPlaceId)),
              )
              .value;
    final PlaceDetailDto? endPlace = endPlaceId == null
        ? null
        : ref
              .watch(editorPlaceProvider((teamSlug: _teamSlug, id: endPlaceId)))
              .value;
    final bool busy = _saving || _uploading || _loadingTemplate;
    final EarlyGroups? earlyGroups = _form.earlyGroups;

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
              key: keys.rideEditor.saveButton,
              label: _ride == null
                  ? 'rides.editor.create'.tr()
                  : 'rides.editor.save'.tr(),
              loading: _saving,
              loadingLabel: 'rides.editor.saving'.tr(),
              enabled: !_uploading && !_loadingTemplate,
              onPressed: () => _save(zone),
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
            sliver: SliverIgnorePointer(
              ignoring: _loadingTemplate,
              sliver: SliverList.list(
                children: <Widget>[
                  if (widget.staleError != null) ...<Widget>[
                    StaleEditorBanner(
                      key: keys.rideEditor.staleBanner,
                      error: widget.staleError!,
                    ),
                    const SizedBox(height: PdlSpacing.section),
                  ],
                  if (_error != null) ...<Widget>[
                    PdlBanner(
                      key: keys.rideEditor.errorBanner,
                      tone: PdlBannerTone.danger,
                      icon: PdlIcons.error,
                      message: _error!,
                      onDismiss: () => setState(() => _error = null),
                      dismissSemanticLabel: 'common.close'.tr(),
                    ),
                    const SizedBox(height: PdlSpacing.section),
                  ],
                  if (_ride == null) ...<Widget>[
                    Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: PdlButton(
                        key: keys.rideEditor.templateButton,
                        label: 'rides.editor.loadTemplate'.tr(),
                        icon: PdlIcons.template,
                        variant: PdlButtonVariant.outline,
                        size: PdlButtonSize.sm,
                        enabled: !busy,
                        onPressed: _pickTemplate,
                      ),
                    ),
                    const SizedBox(height: PdlSpacing.section),
                  ],

                  // ── Nom et adresse ──
                  TextField(
                    key: keys.rideEditor.nameField,
                    controller: _name,
                    enabled: !_saving && !_loadingTemplate,
                    textCapitalization: TextCapitalization.sentences,
                    inputFormatters: <TextInputFormatter>[
                      LengthLimitingTextInputFormatter(kRideNameMaxLength),
                    ],
                    style: t.bodyStrong,
                    decoration: InputDecoration(
                      labelText: 'rides.editor.name'.tr(),
                      hintText: 'rides.editor.namePlaceholder'.tr(),
                      errorText: _showErrors && !_form.nameValid
                          ? 'rides.editor.nameError'.tr()
                          : null,
                    ),
                  ),
                  if (_ride != null)
                    PdlSettingRow(
                      key: keys.rideEditor.slugRow,
                      padding: EdgeInsets.zero,
                      icon: PdlIcons.link,
                      title: 'rides.editor.slug'.tr(),
                      subtitle: _ride!.slug,
                      onTap: busy ? null : _editSlug,
                    ),
                  const SizedBox(height: PdlSpacing.section),

                  // ── Description ──
                  EditorSection(
                    title: 'rides.editor.description'.tr(),
                    child: RichMarkdownEditorField(
                      title: 'rides.editor.description'.tr(),
                      fieldKey: keys.rideEditor.markdownField,
                      controller: _markdown,
                      hintText: 'rides.editor.markdownPlaceholder'.tr(),
                      images: _form.media.assets.images,
                      enabled: !_saving && !_loadingTemplate,
                      imageBusy: _uploading,
                      onInsertImage: addImage,
                      errorText: _form.markdownValid
                          ? null
                          : 'rides.editor.markdownTooLong'.tr(),
                    ),
                  ),
                  EditorSection(
                    title: 'rides.editor.media'.tr(),
                    child: RideMediaSection(
                      assets: _form.media.assets,
                      busy: busy,
                      onPickLogo: pickLogo,
                      onRemoveLogo: removeLogo,
                      onAddImage: addImageFromSection,
                      onRemoveImage: removeImage,
                      onAddAttachment: addAttachments,
                      onRemoveAttachment: removeAttachment,
                    ),
                  ),

                  // ── Date ──
                  EditorSection(
                    title: 'rides.editor.when'.tr(),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        PdlSettingRow(
                          key: keys.rideEditor.dateRow,
                          padding: EdgeInsets.zero,
                          icon: PdlIcons.date,
                          title: 'rides.editor.date'.tr(),
                          subtitle: AppFormatters.formatLongDate(wall),
                          onTap: busy ? null : _editDate,
                        ),
                        PdlSettingRow(
                          key: keys.rideEditor.timeRow,
                          padding: EdgeInsets.zero,
                          icon: PdlIcons.time,
                          title: 'rides.editor.time'.tr(),
                          subtitle: AppFormatters.formatTime(wall),
                          onTap: busy ? null : _editTime,
                        ),
                        ZoneMentionLine(instant: instant, zone: zone),
                        if (earlyGroups != null) ...<Widget>[
                          const SizedBox(height: PdlSpacing.chipGap),
                          EarlyGroupNotice(
                            groups: earlyGroups,
                            names: <String>[
                              for (int i = 0; i < _form.groups.length; i++)
                                _form.groups[i].hasName
                                    ? _form.groups[i].name.trim()
                                    : _defaultGroupName(i + 1),
                            ],
                            onMove: busy ? null : _moveRideTo,
                          ),
                        ],
                      ],
                    ),
                  ),

                  // ── Lieux ──
                  EditorSection(
                    title: 'rides.editor.places'.tr(),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        EditorPlaceRow(
                          key: keys.rideEditor.startPlaceRow,
                          teamSlug: _teamSlug,
                          start: true,
                          placeId: startPlaceId,
                          placeName: startPlaceId == null
                              ? null
                              : (startPlace?.name ??
                                    _pickedNames[startPlaceId]),
                          onCleared: () =>
                              _update(_form.copyWith(startPlaceId: () => null)),
                          onTap: busy
                              ? null
                              : () async {
                                  final PlaceDetailDto? p =
                                      await showTeamPlacePicker(
                                        context,
                                        repo: _repo,
                                        teamSlug: _teamSlug,
                                        start: true,
                                      );
                                  if (p == null || !mounted) return;
                                  _pickedNames[p.id] = p.name;
                                  _update(
                                    _form.copyWith(startPlaceId: () => p.id),
                                  );
                                },
                        ),
                        EditorPlaceRow(
                          key: keys.rideEditor.endPlaceRow,
                          teamSlug: _teamSlug,
                          start: false,
                          placeId: endPlaceId,
                          placeName: endPlaceId == null
                              ? null
                              : (endPlace?.name ?? _pickedNames[endPlaceId]),
                          onCleared: () =>
                              _update(_form.copyWith(endPlaceId: () => null)),
                          onTap: busy
                              ? null
                              : () async {
                                  final PlaceDetailDto? p =
                                      await showTeamPlacePicker(
                                        context,
                                        repo: _repo,
                                        teamSlug: _teamSlug,
                                        start: false,
                                      );
                                  if (p == null || !mounted) return;
                                  _pickedNames[p.id] = p.name;
                                  _update(
                                    _form.copyWith(endPlaceId: () => p.id),
                                  );
                                },
                        ),
                      ],
                    ),
                  ),

                  // ── Tags ── Rien à proposer sans vocabulaire, sauf à garder
                  // des tags déjà posés.
                  if (vocabulary.isNotEmpty || _form.tagIds.isNotEmpty)
                    EditorSection(
                      title: 'rides.editor.tags'.tr(),
                      child: PdlSettingRow(
                        key: keys.rideEditor.tagsRow,
                        padding: EdgeInsets.zero,
                        icon: PdlIcons.tag,
                        title: _form.tagIds.isEmpty
                            ? 'rides.editor.tagsNone'.tr()
                            : _tagLabels(vocabulary),
                        onTap: busy || vocabulary.isEmpty
                            ? null
                            : () => _editTags(vocabulary),
                      ),
                    ),

                  // ── Visibilité et statut ── Les valeurs que le backend
                  // permet à cette sortie (docs/LEDGER_*.md MOB-137).
                  VisibilityField(
                    title: 'rides.editor.visibility'.tr(),
                    selectorKey: keys.rideEditor.visibility,
                    allowed: allowedVisibilitiesFor(
                      widget.team,
                      VisibilityKind.ride,
                      permissions: _ride?.permissions,
                    ),
                    value: _form.visibility,
                    onChanged: (Visibility v) =>
                        _update(_form.copyWith(visibility: v)),
                    teamPrivate: isPrivateTeam(widget.team),
                    enabled: !busy,
                  ),
                  EditorSection(
                    title: 'rides.editor.status'.tr(),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        PdlSegmented<Status>(
                          key: keys.rideEditor.status,
                          value: _form.status,
                          onChanged: (Status s) =>
                              _update(_form.copyWith(status: s)),
                          segments: <PdlSegment<Status>>[
                            for (final Status s in Status.$valuesDefined)
                              PdlSegment<Status>(
                                value: s,
                                label: 'status.${s.json!.toLowerCase()}'.tr(),
                              ),
                          ],
                        ),
                        if (_form.status == Status.draft) ...<Widget>[
                          const SizedBox(height: PdlSpacing.chipGap),
                          PublishAtField(
                            rowKey: keys.rideEditor.publishAtRow,
                            publishAt: parseWallTime(_form.publishAt),
                            valid: _form.publishAtValid(zone),
                            onTap: busy ? null : _editPublishAt,
                            onClear: () =>
                                _update(_form.copyWith(publishAt: () => null)),
                          ),
                        ],
                      ],
                    ),
                  ),

                  // ── Groupes ──
                  EditorSection(
                    title: 'rides.editor.groups'.tr(),
                    hint: 'rides.editor.groupsHint'.tr(),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        for (
                          int i = 0;
                          i < _form.groups.length;
                          i++
                        ) ...<Widget>[
                          RideGroupEditor(
                            key: ValueKey<int>(_groupUids[i]),
                            index: i,
                            group: _form.groups[i],
                            leaderName: _leaderNames[_form.groups[i].leaderId],
                            routeName:
                                groupRoutes[_form.groups[i].routeSlug]?.name ??
                                _pickedNames[_form.groups[i].routeSlug],
                            isFirst: i == 0,
                            isLast: i == _form.groups.length - 1,
                            onChanged: (RideGroupForm g) => _setGroup(i, g),
                            onPickTime: () => _editGroupTime(i),
                            showMax: widget.team.enableGroupCapacity,
                            onPickLeader: widget.team.enableGroupLeader
                                ? () => _editGroupLeader(i)
                                : null,
                            onPickRoute: () => _editGroupRoute(i),
                            onMoveUp: () => _moveGroup(i, -1),
                            onMoveDown: () => _moveGroup(i, 1),
                            onRemove: () => _removeGroup(i),
                          ),
                          const SizedBox(height: PdlSpacing.chipGap),
                        ],
                        if (_showErrors && !_form.groupsValid)
                          Padding(
                            padding: const EdgeInsets.only(
                              bottom: PdlSpacing.chipGap,
                            ),
                            child: Text(
                              'rides.editor.groupsEmpty'.tr(),
                              style: t.xs.copyWith(color: c.danger),
                            ),
                          ),
                        Align(
                          alignment: AlignmentDirectional.centerStart,
                          child: PdlButton(
                            key: keys.rideEditor.addGroupButton,
                            label: 'rides.editor.groupAdd'.tr(),
                            icon: PdlIcons.add,
                            variant: PdlButtonVariant.outline,
                            size: PdlButtonSize.sm,
                            enabled: !busy,
                            onPressed: _addGroup,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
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
}
