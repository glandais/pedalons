import 'dart:convert';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart' hide Visibility;

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../core/utils/unsaved_forms.dart';
import '../../../../keys.dart';
import '../../../auth/domain/auth_state.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../geocoding/presentation/geocoded_place_picker.dart';
import '../../../profile/presentation/widgets/confirm_sheet.dart';
import '../../../profile/presentation/widgets/timezone_sheet.dart';
import '../../../rides/presentation/widgets/editor/editor_media_actions.dart';
import '../../../rides/presentation/widgets/editor/editor_section.dart';
import '../../../rides/presentation/widgets/editor/place_picker.dart';
import '../../../rides/data/ride_editor_repository.dart';
import '../../../rides/presentation/widgets/editor/rich_markdown_editor_field.dart';
import '../../../rides/presentation/widgets/editor/ride_group_editor.dart'
    show EditorClearButton;
import '../../../rides/presentation/widgets/editor/ride_media_section.dart';
import '../../../rides/presentation/widgets/editor/slug_edit_sheet.dart';
import '../../data/team_repository.dart';
import '../../domain/team_form.dart';
import '../../providers/team_access_probe.dart';
import '../../providers/team_change.dart';
import '../../providers/team_permission_providers.dart';
import '../../providers/team_providers.dart';
import '../../providers/device_timezone_provider.dart';
import '../widgets/team_timezone_change_sheet.dart';
import '../widgets/team_visibility_sheet.dart';
import '../../data/team_webhook_repository.dart';
import '../widgets/team_webhook_sheet.dart';

/// Créer une équipe ([teamSlug] nul) ou en modifier les paramètres — le
/// pendant mobile de `CreateTeamPage` et de `TeamSettingsPage` du site.
///
/// **Création** (docs/LEDGER_*.md MOB-165) : nom, description, localisation,
/// fuseau et modules. Ouverte à toute personne connectée ; ce que le serveur
/// refuse (`TEAM_CREATION_DISABLED`) se lit dans le
/// bandeau, la saisie gardée. Comme au site, ni logo ni image (l'upload exige
/// une équipe), pas de slug (le serveur le génère) et pas de visibilité (une
/// équipe naît `TEAM`).
///
/// **Paramètres** (docs/LEDGER_*.md MOB-166) : les mêmes champs, plus
/// l'adresse (slug), le logo, les images et les pièces jointes, la visibilité,
/// le webhook et la suppression. Réservés à l'administration de l'équipe (et
/// à l'admin de plateforme) ; quelqu'un d'autre arrivé ici par un lien lit un
/// refus, tranché avant toute autre chose. De la section « Paramètres
/// plateforme » du site, seule la visibilité est ici (ledger `MOB-171`).
class TeamEditorPage extends ConsumerStatefulWidget {
  const TeamEditorPage({super.key, this.teamSlug});

  /// L'équipe dont on modifie les paramètres ; `null` pour une création.
  final String? teamSlug;

  @override
  ConsumerState<TeamEditorPage> createState() => _TeamEditorPageState();
}

class _TeamEditorPageState extends ConsumerState<TeamEditorPage> {
  /// La relecture de l'équipe à l'entrée est demandée (docs/LEDGER_*.md
  /// MOB-172). [teamDetailProvider] n'est jamais libéré : sans elle, le
  /// formulaire partirait de la fiche lue la dernière fois, et son `PUT`, qui
  /// réécrit l'équipe, écraserait ce que le site, un autre appareil ou la
  /// plateforme a changé depuis.
  bool _entered = false;

  /// La relecture de l'entrée est arrivée : le formulaire peut se monter. Les
  /// rechargements suivants (après un enregistrement) se font sous lui.
  bool _fresh = false;

  @override
  void initState() {
    super.initState();
    _rereadOnEntry();
  }

  @override
  void didUpdateWidget(TeamEditorPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    // Le routeur garde cet état quand seule l'adresse change (après un
    // changement de slug) : c'est une autre entrée, l'équipe se relit à sa
    // nouvelle adresse.
    if (oldWidget.teamSlug != widget.teamSlug) {
      _entered = false;
      _fresh = false;
      _rereadOnEntry();
    }
  }

  void _rereadOnEntry() {
    final String? slug = widget.teamSlug;
    if (slug == null) return;
    // Après l'image en cours : invalider pendant la construction ferait
    // reconstruire, en plein `build`, la page de l'équipe restée dessous.
    WidgetsBinding.instance.addPostFrameCallback((Duration _) {
      // Une entrée plus récente a pris la suite : c'est elle qui relit.
      if (!mounted || slug != widget.teamSlug) return;
      ref.invalidate(teamDetailProvider(slug));
      setState(() => _entered = true);
    });
  }

  @override
  Widget build(BuildContext context) {
    final String? slug = widget.teamSlug;
    if (slug != null) return _settings(context, slug);

    // Le fuseau de la personne : sa préférence de profil, sinon celui de
    // l'appareil (`Europe/Paris` s'il n'est pas lisible ou pas connu de l'app).
    // Le formulaire ne se monte qu'une fois le fuseau connu : il le garde
    // comme valeur de départ.
    final String? preferred = ref.watch(
      authProvider.select((AuthState s) => s.user?.timezone),
    );
    final AsyncValue<String> device = preferred == null
        ? ref.watch(deviceTimezoneProvider)
        : const AsyncData<String>(kTeamDefaultTimezone);
    final String? timezone = preferred ?? device.value;
    if (timezone == null) {
      return PdlScreenScaffold(
        appBar: PdlAppBar(
          title: 'teams.editor.createTitle'.tr(),
          onBack: () =>
              context.canPop() ? context.pop() : context.go(Paths.teams()),
          backSemanticLabel: 'common.back'.tr(),
        ),
        body: const Center(child: CircularProgressIndicator.adaptive()),
      );
    }

    return _TeamEditorForm(
      // Une préférence rechargée sous l'écran ne réécrit pas un formulaire en
      // cours.
      key: const ValueKey<String>('new-team'),
      initial: TeamForm.initial(timezone: timezone),
      title: 'teams.editor.createTitle'.tr(),
    );
  }

  Widget _settings(BuildContext context, String slug) {
    final String title = 'teams.editor.settingsTitle'.tr();

    // [teamReadable] faux : l'équipe elle-même s'est refusée, sa page ne
    // dirait qu'« Équipe indisponible » — le retour mène à « Mes équipes ».
    void back({bool teamReadable = true}) {
      if (context.canPop()) {
        context.pop();
      } else {
        context.go(teamReadable ? Paths.team(slug) : Paths.teams());
      }
    }

    Widget shell(Widget body) => PdlScreenScaffold(
      appBar: PdlAppBar(
        title: title,
        onBack: back,
        backSemanticLabel: 'common.back'.tr(),
      ),
      body: body,
    );

    Widget forbidden({required bool teamReadable}) => shell(
      PdlEmptyState(
        key: keys.teamEditor.forbidden,
        variant: PdlEmptyVariant.empty,
        icon: PdlIcons.admin,
        title: 'teams.editor.forbiddenTitle'.tr(),
        message: 'teams.editor.forbiddenMessage'.tr(),
        actions: <Widget>[
          PdlButton(
            key: keys.teamEditor.forbiddenBack,
            label: 'common.back'.tr(),
            variant: PdlButtonVariant.outline,
            onPressed: () => back(teamReadable: teamReadable),
          ),
        ],
      ),
    );

    final AsyncValue<TeamDetailDto> team = ref.watch(teamDetailProvider(slug));
    final Widget loading = shell(
      const Center(child: CircularProgressIndicator.adaptive()),
    );
    // Avant la relecture de l'entrée, la fiche en cache ne sert à rien : ni
    // formulaire, ni refus tranché sur elle.
    if (!_entered) return loading;
    if (!_fresh) {
      if (team.isLoading) return loading;
      // Arrivée sans erreur : c'est la fiche du formulaire. Une relecture en
      // échec garde [_fresh] faux, pour que « Réessayer » relise encore avant
      // de rien monter.
      if (!team.hasError) _fresh = true;
    }
    final TeamDetailDto? teamValue = _fresh ? team.value : null;
    final Object? error = team.error;
    // Une fiche déjà lue reste le formulaire en cours : une relecture en
    // échec (l'équipe vient d'être supprimée, d'être renommée) ne le remplace
    // pas par une erreur.
    if (teamValue == null && error != null) {
      // Une équipe que le serveur refuse (403, ou 404 pour une équipe privée
      // dont on n'est pas membre) : un refus, pas une panne à réessayer.
      if (isTeamAccessRefusal(error)) return forbidden(teamReadable: false);
      return shell(
        PdlEmptyState(
          key: keys.teamEditor.loadError,
          variant: PdlEmptyVariant.error,
          title: 'common.loadError'.tr(),
          message: getErrorMessage(error),
          actions: <Widget>[
            PdlButton(
              label: 'common.retry'.tr(),
              onPressed: () => ref.invalidate(teamDetailProvider(slug)),
            ),
          ],
        ),
      );
    }

    // `null` tant que la fiche charge : ni formulaire, ni refus.
    final bool? admin = ref.watch(isTeamAdminProvider(slug));
    if (teamValue == null || admin == null) return loading;
    if (!admin) return forbidden(teamReadable: true);

    return _TeamEditorForm(
      // Une équipe rechargée sous l'écran ne réécrit pas un formulaire en
      // cours : la clé suit son id — et l'adresse de la route, pour qu'un
      // changement d'adresse reparte d'un formulaire neuf, sans la saisie
      // abandonnée juste avant.
      key: ValueKey<String>('${teamValue.id}@$slug'),
      team: teamValue,
      initial: TeamForm.fromTeam(teamValue),
      title: title,
    );
  }
}

class _TeamEditorForm extends ConsumerStatefulWidget {
  const _TeamEditorForm({
    super.key,
    required this.initial,
    required this.title,
    this.team,
  });

  final TeamForm initial;
  final String title;

  /// L'équipe modifiée ; `null` pour une création.
  final TeamDetailDto? team;

  @override
  ConsumerState<_TeamEditorForm> createState() => _TeamEditorFormState();
}

class _TeamEditorFormState extends ConsumerState<_TeamEditorForm>
    with
        EditorMediaActions<_TeamEditorForm>,
        UnsavedFormGuard<_TeamEditorForm> {
  late TeamForm _form;
  late final String _initialJson;

  late final TextEditingController _name;
  late final TextEditingController _markdown;
  late final TextEditingController _meetingName;
  late final TextEditingController _meetingAddress;

  /// Le nom de l'adresse choisie pendant cette session. Une position déjà
  /// enregistrée n'en a pas : le serveur ne garde que le point.
  String? _pickedPlaceName;

  /// La position de l'adresse choisie est en cours de lecture : rien ne part
  /// tant qu'elle n'est pas là.
  bool _locating = false;

  /// Un logo, une image ou une pièce jointe est en cours d'envoi.
  bool _uploading = false;

  /// L'équipe est en cours de suppression.
  bool _deleting = false;

  bool _saving = false;
  bool _saved = false;
  bool _showErrors = false;
  String? _error;

  TeamDetailDto? get _team => widget.team;

  /// L'adresse (slug) de l'équipe est en cours de changement : un
  /// enregistrement partirait vers l'ancienne adresse, un second appui
  /// lancerait un second changement.
  bool _renaming = false;

  /// Rien ne part pendant une lecture de position, un envoi de fichier, une
  /// suppression ou un changement d'adresse.
  bool get _blocked => _locating || _uploading || _deleting || _renaming;

  /// La saisie est figée : pendant un enregistrement, et pendant un
  /// changement d'adresse — réussi, il mène à la nouvelle adresse et
  /// abandonnerait sans rien demander ce qui aurait été saisi entre-temps
  /// (revue du lot 2, ledger `MOB-166`).
  bool get _frozen => _saving || _renaming;

  @override
  void initState() {
    super.initState();
    _form = widget.initial;
    _initialJson = _json(_form);
    _name = TextEditingController(text: _form.name)
      ..addListener(() => _update(_form.copyWith(name: _name.text)));
    _markdown = TextEditingController(text: _form.media.markdown)
      ..addListener(
        () => _update(
          _form.copyWith(media: _form.media.copyWith(markdown: _markdown.text)),
        ),
      );
    _meetingName = TextEditingController(text: _form.meetingPlaceName)
      ..addListener(
        () => _update(_form.copyWith(meetingPlaceName: _meetingName.text)),
      );
    _meetingAddress = TextEditingController(text: _form.meetingPlaceAddress)
      ..addListener(
        () =>
            _update(_form.copyWith(meetingPlaceAddress: _meetingAddress.text)),
      );
  }

  @override
  void dispose() {
    _name.dispose();
    _markdown.dispose();
    _meetingName.dispose();
    _meetingAddress.dispose();
    super.dispose();
  }

  static String _json(TeamForm form) => jsonEncode(form.toRequest().toJson());

  bool get _dirty => !_saved && _json(_form) != _initialJson;

  @override
  bool get hasUnsavedChanges => _dirty;

  @override
  bool get isFormBusy => !_saved && (_saving || _deleting || _renaming);

  void _update(TeamForm next) {
    if (identical(next, _form)) return;
    setState(() => _form = next);
  }

  // ── Médias ─────────────────────────────────────────────────────────────
  //
  // Les gestes sont ceux de [EditorMediaActions] ; l'écran dit où vivent le
  // formulaire et le texte. Ils ne servent qu'aux paramètres : l'envoi exige
  // une équipe.

  @override
  String get mediaTeamSlug => _team!.slug;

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

  // ── Localisation ───────────────────────────────────────────────────────

  /// Choisit une adresse et sa position par le sélecteur commun. Un échec
  /// laisse la position précédente en place, et le dit.
  Future<void> _pickPlace() async {
    if (_blocked || _saving) return;
    final GeocodedPick? pick = await pickGeocodedPlace(
      context,
      ref,
      onResolvingChange: (bool resolving) {
        if (!mounted) return;
        setState(() {
          _locating = resolving;
          if (resolving) _error = null;
        });
      },
    );
    if (!mounted) return;
    switch (pick) {
      case null:
        return;
      case GeocodedPlaceFailure(:final GeocodeFailure reason):
        setState(() => _error = reason.message);
      case GeocodedPlace():
        setState(() {
          _pickedPlaceName = pick.name;
          _form = _form.copyWith(location: () => pick.coordinates);
        });
    }
  }

  void _clearPlace() {
    if (_frozen) return;
    setState(() {
      _pickedPlaceName = null;
      _form = _form.copyWith(location: () => null);
    });
  }

  String _locationTitle() {
    if (_locating) return 'geocoder.resolving'.tr();
    final String? picked = _pickedPlaceName;
    if (picked != null) return picked;
    return _form.location == null
        ? 'geocoder.none'.tr()
        : 'geocoder.saved'.tr();
  }

  // ── Lieux par défaut ───────────────────────────────────────────────────

  /// Les noms des lieux par défaut : ceux que la fiche porte, puis ceux
  /// choisis dans cette session.
  late final Map<String, String> _placeNames = <String, String>{
    for (final PlaceDetailDto? p in <PlaceDetailDto?>[
      widget.team?.defaultStartPlace,
      widget.team?.defaultEndPlace,
    ])
      if (p != null) p.id: p.name,
  };

  Future<void> _pickDefaultPlace({required bool start}) async {
    final TeamDetailDto? team = _team;
    if (team == null || _blocked || _saving) return;
    final PlaceDetailDto? p = await showTeamPlacePicker(
      context,
      repo: ref.read(rideEditorRepositoryProvider),
      teamSlug: team.slug,
      start: start,
    );
    if (p == null || !mounted) return;
    _placeNames[p.id] = p.name;
    setState(() {
      _form = start
          ? _form.copyWith(defaultStartPlaceId: () => p.id)
          : _form.copyWith(defaultEndPlaceId: () => p.id);
    });
    if (start) await _proposeLocation(p);
  }

  /// Le départ par défaut change : si son lieu a une position qui n'est pas
  /// celle de l'équipe, propose de la reprendre. Rien ne change sans accord.
  Future<void> _proposeLocation(PlaceDetailDto place) async {
    final List<double>? target = place.geometry?.coordinates;
    if (target == null || _sameLocation(target, _form.location)) return;
    final bool? use = await showDialog<bool>(
      context: context,
      builder: (BuildContext dialogContext) => AlertDialog(
        title: Text('teams.editor.useLocationTitle'.tr()),
        content: Text(
          'teams.editor.useLocationMessage'.tr(
            namedArgs: <String, String>{'place': place.name},
          ),
        ),
        actions: <Widget>[
          PdlButton(
            key: keys.teamEditor.useLocationKeep,
            variant: PdlButtonVariant.text,
            label: 'teams.editor.useLocationKeep'.tr(),
            onPressed: () => Navigator.of(dialogContext).pop(false),
          ),
          PdlButton(
            key: keys.teamEditor.useLocationConfirm,
            label: 'teams.editor.useLocationConfirm'.tr(),
            onPressed: () => Navigator.of(dialogContext).pop(true),
          ),
        ],
      ),
    );
    if (use != true || !mounted) return;
    setState(() {
      _pickedPlaceName = place.name;
      _form = _form.copyWith(location: () => target);
    });
  }

  static bool _sameLocation(List<double> a, List<double>? b) =>
      b != null &&
      a.length >= 2 &&
      b.length >= 2 &&
      a[0] == b[0] &&
      a[1] == b[1];

  // ── Fuseau ─────────────────────────────────────────────────────────────

  Future<void> _pickTimezone() async {
    final String? picked = await showTimezoneSheet(
      context,
      current: _form.timezone,
    );
    if (picked == null || !mounted) return;
    _update(_form.copyWith(timezone: picked));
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
    if (_saving || _blocked) return;
    FocusScope.of(context).unfocus();
    if (!_form.isValid) {
      setState(() {
        _showErrors = true;
        _error = 'routes.editor.invalid'.tr();
      });
      return;
    }
    final TeamDetailDto? team = _team;
    final bool goesPrivate =
        team != null &&
        widget.initial.visibility != Visibility.team &&
        _form.visibility == Visibility.team;
    final bool zoneChanged =
        team != null && _form.timezone != widget.initial.timezone;
    final bool visibilityChanged =
        team != null && _form.visibility != widget.initial.visibility;

    // Les deux confirmations du site, dans son ordre : l'équipe devient
    // privée, puis son fuseau change.
    if (goesPrivate) {
      final bool confirmed = await confirmDestructive(
        context,
        title: 'teams.editor.goPrivate.title'.tr(),
        message: 'teams.editor.goPrivate.message'.tr(),
        confirmLabel: 'teams.editor.goPrivate.confirm'.tr(),
      );
      if (!confirmed || !mounted) return;
    }
    if (zoneChanged) {
      final bool confirmed = await confirmTeamTimezoneChange(
        context,
        teamSlug: team.slug,
        timezone: _form.timezone,
      );
      if (!confirmed || !mounted) return;
    }
    // Une confirmation a rendu la main : un autre geste a pu partir.
    if (_saving || _blocked) return;

    setState(() {
      _saving = true;
      _error = null;
    });
    final TeamRepository teams = ref.read(teamRepositoryProvider);
    // Pris avant l'`await` : l'écran peut être démonté avant la réponse, et
    // l'équipe est écrite quand même.
    final ProviderContainer container = ProviderScope.containerOf(
      context,
      listen: false,
    );
    final TeamRequest request = _form.toRequest();
    try {
      final TeamDetailDto saved = team == null
          ? await teams.createTeam(request)
          : await teams.updateTeam(team.slug, request);
      notifyTeamChanged(
        container,
        saved.slug,
        // Le contenu déjà lu porte une visibilité, des droits ou des heures
        // d'avant ; une sortie, la taille de ses groupes et leurs capitaines,
        // que le serveur masque selon ces réglages (docs/LEDGER_*.md API-237) ;
        // et un module coupé ou rouvert, tout ce qu'il contient.
        contentScopeChanged:
            visibilityChanged ||
            zoneChanged ||
            (team != null &&
                (team.enableGroupCapacity != saved.enableGroupCapacity ||
                    team.enableGroupLeader != saved.enableGroupLeader ||
                    team.enableRideStories != saved.enableRideStories ||
                    team.enableRollCall != saved.enableRollCall ||
                    _modulesChanged(team, saved))),
      );
      if (!mounted) return;
      _saved = true;
      ScaffoldMessenger.maybeOf(context)?.showSnackBar(
        SnackBar(
          content: Text(
            team == null
                ? 'teams.editor.created'.tr()
                : 'teams.editor.saved'.tr(),
          ),
        ),
      );
      // La page d'une équipe est une page d'onglet : on y **va**, on ne
      // l'empile pas sur cet écran plein écran (`mobile/CLAUDE.md`, « A shell
      // page is never opened with `context.push`… »).
      GoRouter.of(context).go(Paths.team(saved.slug));
    } catch (error, stackTrace) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = getErrorMessage(error, stackTrace);
      });
    }
  }

  /// L'un des cinq modules qui portent du contenu a été coupé ou rouvert. Ni le
  /// trombinoscope ni le planificateur : ils ne retirent rien d'une liste.
  static bool _modulesChanged(TeamDetailDto before, TeamDetailDto after) =>
      before.enableRides != after.enableRides ||
      before.enableTrips != after.enableTrips ||
      before.enableRoutes != after.enableRoutes ||
      before.enablePosts != after.enablePosts ||
      before.enableAds != after.enableAds;

  // ── Adresse (slug) ─────────────────────────────────────────────────────

  Future<void> _editSlug() async {
    final TeamDetailDto team = _team!;
    if (_saving || _blocked) return;
    // Même raison que pour la suppression : la feuille rendrait le focus au
    // champ du formulaire en se refermant.
    FocusScope.of(context).unfocus();
    if (_dirty && !await confirmDiscard()) return;
    if (!mounted) return;
    final String? slug = await showSlugEditSheet(
      context,
      team.slug,
      fieldKey: keys.teamEditor.slugField,
      saveKey: keys.teamEditor.slugSave,
      hint: 'teams.editor.slugHint'.tr(),
    );
    if (slug == null || slug == team.slug || !mounted) return;
    // Une feuille a rendu la main : un autre geste a pu partir.
    if (_saving || _blocked) return;
    setState(() {
      _renaming = true;
      _error = null;
    });
    final TeamRepository teams = ref.read(teamRepositoryProvider);
    final ProviderContainer container = ProviderScope.containerOf(
      context,
      listen: false,
    );
    try {
      final TeamDetailDto updated = await teams.changeTeamSlug(team.slug, slug);
      // L'ancienne adresse et la nouvelle : les deux fiches sont à relire.
      notifyTeamChanged(container, team.slug);
      notifyTeamChanged(container, updated.slug);
      if (!mounted) return;
      _saved = true;
      ScaffoldMessenger.maybeOf(
        context,
      )?.showSnackBar(SnackBar(content: Text('rides.editor.slugSaved'.tr())));
      // La pile repart de la nouvelle adresse : équipe, hub, paramètres.
      context.go(Paths.teamSettings(updated.slug));
    } catch (error, stackTrace) {
      if (mounted) setState(() => _error = getErrorMessage(error, stackTrace));
    } finally {
      if (mounted) setState(() => _renaming = false);
    }
  }

  // ── Visibilité ─────────────────────────────────────────────────────────

  Future<void> _pickVisibility() async {
    final Visibility? picked = await showTeamVisibilitySheet(
      context,
      current: _form.visibility,
    );
    if (picked == null || !mounted) return;
    _update(_form.copyWith(visibility: picked));
  }

  // ── Supprimer ──────────────────────────────────────────────────────────

  Future<void> _delete() async {
    final TeamDetailDto team = _team!;
    if (_saving || _blocked) return;
    // Avant la confirmation : en se refermant, elle rendrait le focus au champ
    // qui l'avait, le clavier remonterait sur « Mes équipes » et la SnackBar
    // n'y aurait plus la place (Patrol `team_settings_test`).
    FocusScope.of(context).unfocus();
    final bool confirmed = await confirmDestructive(
      context,
      title: 'teams.editor.danger.deleteTitle'.tr(),
      message: 'teams.editor.danger.deleteWarning'.tr(
        namedArgs: <String, String>{'teamName': team.name},
      ),
      confirmLabel: 'teams.editor.danger.confirmDelete'.tr(),
    );
    if (!confirmed || !mounted) return;
    // La confirmation a rendu la main : un autre geste a pu partir.
    if (_saving || _blocked) return;
    setState(() {
      _deleting = true;
      _error = null;
    });
    final TeamRepository teams = ref.read(teamRepositoryProvider);
    final ProviderContainer container = ProviderScope.containerOf(
      context,
      listen: false,
    );
    try {
      await teams.deleteTeam(team.slug);
      // Tout ce que l'équipe portait a disparu avec elle.
      notifyTeamChanged(container, team.slug, contentScopeChanged: true);
      if (!mounted) return;
      _saved = true;
      ScaffoldMessenger.maybeOf(context)?.showSnackBar(
        SnackBar(content: Text('teams.editor.danger.deleted'.tr())),
      );
      GoRouter.of(context).go(Paths.teams());
    } catch (error, stackTrace) {
      if (!mounted) return;
      setState(() {
        _deleting = false;
        _error = getErrorMessage(error, stackTrace);
      });
    }
  }

  // ── Écran ──────────────────────────────────────────────────────────────

  Widget _switchRow({
    required Key key,
    required String label,
    required String hint,
    required bool value,
    required ValueChanged<bool> onChanged,
    bool available = true,
  }) {
    return PdlSettingRow(
      padding: const EdgeInsets.symmetric(vertical: 8),
      title: label,
      subtitle: hint,
      trailing: PdlSwitch(
        key: key,
        value: value,
        semanticLabel: label,
        onChanged: _frozen || !available ? null : onChanged,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final PdlTypography t = context.pdlText;
    final bool busy = _saving || _blocked;
    final TeamDetailDto? team = _team;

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
              key: keys.teamEditor.saveButton,
              label: team == null
                  ? 'teams.editor.create'.tr()
                  : 'routes.editor.save'.tr(),
              loading: _saving,
              loadingLabel: 'routes.editor.saving'.tr(),
              enabled: !_blocked,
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
                    key: keys.teamEditor.errorBanner,
                    tone: PdlBannerTone.danger,
                    icon: PdlIcons.error,
                    message: _error!,
                    onDismiss: () => setState(() => _error = null),
                    dismissSemanticLabel: 'common.close'.tr(),
                  ),
                  const SizedBox(height: PdlSpacing.section),
                ],

                // ── Nom ──
                TextField(
                  key: keys.teamEditor.nameField,
                  controller: _name,
                  enabled: !_frozen,
                  textCapitalization: TextCapitalization.words,
                  inputFormatters: <TextInputFormatter>[
                    LengthLimitingTextInputFormatter(kTeamNameMaxLength),
                  ],
                  style: t.bodyStrong,
                  decoration: InputDecoration(
                    labelText: 'teams.editor.name'.tr(),
                    hintText: 'teams.editor.namePlaceholder'.tr(),
                    errorText: _showErrors && !_form.nameValid
                        ? 'teams.editor.nameError'.tr()
                        : null,
                  ),
                ),
                if (team != null)
                  PdlSettingRow(
                    key: keys.teamEditor.slugRow,
                    padding: EdgeInsets.zero,
                    icon: PdlIcons.link,
                    title: 'rides.editor.slug'.tr(),
                    subtitle: team.slug,
                    // Le changement d'adresse en cours se voit sur sa ligne.
                    trailing: _renaming
                        ? const SizedBox.square(
                            dimension: 20,
                            child: CircularProgressIndicator.adaptive(),
                          )
                        : null,
                    onTap: busy ? null : _editSlug,
                  ),
                const SizedBox(height: PdlSpacing.section),

                // ── Description ── Sans image à la création : l'upload
                // exige une équipe.
                EditorSection(
                  title: 'teams.editor.description'.tr(),
                  child: RichMarkdownEditorField(
                    fieldKey: keys.teamEditor.markdownField,
                    controller: _markdown,
                    title: 'teams.editor.description'.tr(),
                    hintText: 'teams.editor.descriptionPlaceholder'.tr(),
                    images: _form.media.assets.images,
                    enabled: !_frozen,
                    imageBusy: _uploading,
                    onInsertImage: team == null ? null : addImage,
                    errorText: _form.markdownValid
                        ? null
                        : 'rides.editor.markdownTooLong'.tr(),
                  ),
                ),
                if (team != null)
                  EditorSection(
                    title: 'routes.editor.media'.tr(),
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

                // ── Localisation ──
                EditorSection(
                  title: 'geocoder.label'.tr(),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: <Widget>[
                      PdlSettingRow(
                        key: keys.teamEditor.locationRow,
                        padding: EdgeInsets.zero,
                        icon: PdlIcons.place,
                        title: _locationTitle(),
                        subtitle: 'teams.editor.locationHint'.tr(),
                        trailing: _locating
                            ? const SizedBox.square(
                                dimension: 20,
                                child: CircularProgressIndicator.adaptive(),
                              )
                            // Figée, la position ne s'efface pas : pas de croix.
                            : _form.location == null || _frozen
                            ? null
                            : EditorClearButton(
                                key: keys.teamEditor.locationClear,
                                onTap: _clearPlace,
                              ),
                        onTap: busy ? null : _pickPlace,
                      ),
                      // ── Lieu de rendez-vous ── À la création seulement, et
                      // une fois la position choisie : le lieu se pose sur elle
                      // (ledger `API-303`).
                      if (_team == null && _form.location != null) ...<Widget>[
                        const SizedBox(height: PdlSpacing.chipGap),
                        _switchRow(
                          key: keys.teamEditor.meetingPlaceSwitch,
                          label: 'teams.editor.meetingPlace'.tr(),
                          hint: 'teams.editor.meetingPlaceHint'.tr(),
                          value: _form.meetingPlaceEnabled,
                          onChanged: (bool v) =>
                              _update(_form.copyWith(meetingPlaceEnabled: v)),
                        ),
                        if (_form.meetingPlaceEnabled) ...<Widget>[
                          const SizedBox(height: PdlSpacing.chipGap),
                          TextField(
                            key: keys.teamEditor.meetingPlaceName,
                            controller: _meetingName,
                            enabled: !_frozen,
                            textCapitalization: TextCapitalization.sentences,
                            inputFormatters: <TextInputFormatter>[
                              LengthLimitingTextInputFormatter(
                                kMeetingPlaceMaxLength,
                              ),
                            ],
                            decoration: InputDecoration(
                              labelText: 'teams.editor.meetingPlaceName'.tr(),
                              hintText:
                                  'teams.editor.meetingPlaceNamePlaceholder'
                                      .tr(),
                              errorText: _showErrors && !_form.meetingPlaceValid
                                  ? 'teams.editor.meetingPlaceNameError'.tr()
                                  : null,
                            ),
                          ),
                          const SizedBox(height: PdlSpacing.chipGap),
                          TextField(
                            key: keys.teamEditor.meetingPlaceAddress,
                            controller: _meetingAddress,
                            enabled: !_frozen,
                            inputFormatters: <TextInputFormatter>[
                              LengthLimitingTextInputFormatter(
                                kMeetingPlaceMaxLength,
                              ),
                            ],
                            decoration: InputDecoration(
                              labelText: 'teams.editor.meetingPlaceAddress'
                                  .tr(),
                            ),
                          ),
                        ],
                      ],
                    ],
                  ),
                ),

                // ── Lieux par défaut ── Seulement à la modification : un lieu
                // n'existe pas avant l'équipe.
                if (_team != null)
                  EditorSection(
                    title: 'teams.editor.defaultPlaces'.tr(),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        for (final bool start in <bool>[true, false])
                          Builder(
                            builder: (BuildContext _) {
                              final String? id = start
                                  ? _form.defaultStartPlaceId
                                  : _form.defaultEndPlaceId;
                              return EditorPlaceRow(
                                key: start
                                    ? keys.teamEditor.defaultStartPlaceRow
                                    : keys.teamEditor.defaultEndPlaceRow,
                                teamSlug: _team!.slug,
                                start: start,
                                placeId: id,
                                placeName: id == null ? null : _placeNames[id],
                                onCleared: () => setState(
                                  () => _form = start
                                      ? _form.copyWith(
                                          defaultStartPlaceId: () => null,
                                        )
                                      : _form.copyWith(
                                          defaultEndPlaceId: () => null,
                                        ),
                                ),
                                onTap: busy
                                    ? null
                                    : () => _pickDefaultPlace(start: start),
                              );
                            },
                          ),
                      ],
                    ),
                  ),

                // ── Fuseau ──
                EditorSection(
                  title: 'teams.editor.timezone'.tr(),
                  child: PdlSettingRow(
                    key: keys.teamEditor.timezoneRow,
                    padding: EdgeInsets.zero,
                    icon: PdlIcons.time,
                    title: _form.timezone,
                    subtitle: 'teams.editor.timezoneHint'.tr(),
                    onTap: busy ? null : _pickTimezone,
                  ),
                ),

                // ── Visibilité ── Toujours modifiable (ledger `API-228`) ;
                // l'ouverture libre ne se propose que hors `TEAM`.
                if (team != null)
                  EditorSection(
                    title: 'teams.editor.visibility'.tr(),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        PdlSettingRow(
                          key: keys.teamEditor.visibilityRow,
                          padding: EdgeInsets.zero,
                          icon: teamVisibilityIcon(_form.visibility),
                          title: teamVisibilityLabel(_form.visibility),
                          subtitle: 'teams.editor.visibilityHint'.tr(),
                          onTap: busy ? null : _pickVisibility,
                        ),
                        if (_form.visibility == Visibility.team)
                          Padding(
                            padding: const EdgeInsets.only(top: 8),
                            child: Text(
                              'teams.editor.privateInfo'.tr(),
                              key: keys.teamEditor.privateInfo,
                              style: t.sub,
                            ),
                          )
                        else
                          _switchRow(
                            key: keys.teamEditor.joinable,
                            label: 'teams.editor.joinable'.tr(),
                            hint: 'teams.editor.joinableHint'.tr(),
                            value: _form.joinable,
                            onChanged: (bool v) =>
                                _update(_form.copyWith(joinable: v)),
                          ),
                      ],
                    ),
                  ),

                // ── Modules ── Sans parcours, ni sorties ni voyages.
                EditorSection(
                  title: 'teams.editor.modules'.tr(),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      _switchRow(
                        key: keys.teamEditor.enableRoutes,
                        label: 'teams.editor.enableRoutes'.tr(),
                        hint: 'teams.editor.enableRoutesHint'.tr(),
                        value: _form.enableRoutes,
                        onChanged: (bool v) => _update(_form.withRoutes(v)),
                      ),
                      _switchRow(
                        key: keys.teamEditor.enableRides,
                        label: 'teams.editor.enableRides'.tr(),
                        hint: 'teams.editor.enableRidesHint'.tr(),
                        value: _form.enableRides,
                        available: _form.enableRoutes,
                        onChanged: (bool v) =>
                            _update(_form.copyWith(enableRides: v)),
                      ),
                      _switchRow(
                        key: keys.teamEditor.enableTrips,
                        label: 'teams.editor.enableTrips'.tr(),
                        hint: 'teams.editor.enableTripsHint'.tr(),
                        value: _form.enableTrips,
                        available: _form.enableRoutes,
                        onChanged: (bool v) =>
                            _update(_form.copyWith(enableTrips: v)),
                      ),
                      _switchRow(
                        key: keys.teamEditor.enablePosts,
                        label: 'teams.editor.enablePosts'.tr(),
                        hint: 'teams.editor.enablePostsHint'.tr(),
                        value: _form.enablePosts,
                        onChanged: (bool v) =>
                            _update(_form.copyWith(enablePosts: v)),
                      ),
                      _switchRow(
                        key: keys.teamEditor.enableAds,
                        label: 'teams.editor.enableAds'.tr(),
                        hint: 'teams.editor.enableAdsHint'.tr(),
                        value: _form.enableAds,
                        onChanged: (bool v) =>
                            _update(_form.copyWith(enableAds: v)),
                      ),
                      _switchRow(
                        key: keys.teamEditor.enableMemberDirectory,
                        label: 'teams.editor.enableMemberDirectory'.tr(),
                        hint: 'teams.editor.enableMemberDirectoryHint'.tr(),
                        value: _form.enableMemberDirectory,
                        onChanged: (bool v) =>
                            _update(_form.copyWith(enableMemberDirectory: v)),
                      ),
                      _switchRow(
                        key: keys.teamEditor.enableGroupCapacity,
                        label: 'teams.editor.enableGroupCapacity'.tr(),
                        hint: 'teams.editor.enableGroupCapacityHint'.tr(),
                        value: _form.enableGroupCapacity,
                        available: _form.enableRides,
                        onChanged: (bool v) =>
                            _update(_form.copyWith(enableGroupCapacity: v)),
                      ),
                      _switchRow(
                        key: keys.teamEditor.enableGroupLeader,
                        label: 'teams.editor.enableGroupLeader'.tr(),
                        hint: 'teams.editor.enableGroupLeaderHint'.tr(),
                        value: _form.enableGroupLeader,
                        available: _form.enableRides,
                        onChanged: (bool v) =>
                            _update(_form.copyWith(enableGroupLeader: v)),
                      ),
                      _switchRow(
                        key: keys.teamEditor.enableRollCall,
                        label: 'teams.editor.enableRollCall'.tr(),
                        hint: 'teams.editor.enableRollCallHint'.tr(),
                        value: _form.enableRollCall,
                        available: _form.enableRides,
                        onChanged: (bool v) =>
                            _update(_form.copyWith(enableRollCall: v)),
                      ),
                      _switchRow(
                        key: keys.teamEditor.enableRideStories,
                        label: 'teams.editor.enableRideStories'.tr(),
                        hint: 'teams.editor.enableRideStoriesHint'.tr(),
                        value: _form.enableRideStories,
                        available: _form.enableRides,
                        onChanged: (bool v) =>
                            _update(_form.copyWith(enableRideStories: v)),
                      ),
                      _switchRow(
                        key: keys.teamEditor.postsAsTeamByDefault,
                        label: 'teams.editor.postsAsTeamByDefault'.tr(),
                        hint: 'teams.editor.postsAsTeamByDefaultHint'.tr(),
                        value: _form.postsAsTeamByDefault,
                        available: _form.enablePosts,
                        onChanged: (bool v) =>
                            _update(_form.copyWith(postsAsTeamByDefault: v)),
                      ),
                    ],
                  ),
                ),

                // ── Webhook ── Une feuille : il a son propre
                // « Enregistrer ».
                if (team != null)
                  EditorSection(
                    title: 'teams.editor.webhook.title'.tr(),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        PdlSettingRow(
                          key: keys.teamEditor.webhookRow,
                          padding: EdgeInsets.zero,
                          icon: PdlIcons.webhook,
                          title: 'teams.editor.webhook.title'.tr(),
                          subtitle: 'teams.editor.webhook.rowHint'.tr(),
                          onTap: busy
                              ? null
                              : () => showTeamWebhookSheet(context, team.slug),
                        ),
                        const SizedBox(height: 8),
                        // NOTIF-23 : le second webhook, celui des commentaires.
                        PdlSettingRow(
                          key: keys.teamEditor.commentWebhookRow,
                          padding: EdgeInsets.zero,
                          icon: PdlIcons.webhook,
                          title: 'teams.editor.commentWebhook.title'.tr(),
                          subtitle: 'teams.editor.commentWebhook.rowHint'.tr(),
                          onTap: busy
                              ? null
                              : () => showTeamWebhookSheet(
                                  context,
                                  team.slug,
                                  purpose: TeamWebhookPurpose.comments,
                                ),
                        ),
                      ],
                    ),
                  ),

                // ── Zone de danger ──
                if (team != null)
                  PdlDangerZone(
                    padding: const EdgeInsets.only(top: PdlSpacing.section),
                    title: 'teams.editor.danger.title'.tr(),
                    consequence: 'teams.editor.danger.description'.tr(),
                    actionLabel: 'teams.editor.danger.delete'.tr(),
                    actionKey: keys.teamEditor.deleteButton,
                    busy: _deleting,
                    busyLabel: 'teams.editor.danger.deleting'.tr(),
                    onAction: _saving || _locating || _uploading || _renaming
                        ? null
                        : _delete,
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
