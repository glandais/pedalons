import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../config/paths.dart';
import '../../../../core/lists/create_split_button.dart';
import '../../../../core/lists/list_toolbar.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/enum_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../keys.dart';
import '../../../calendar/presentation/pages/calendar_page.dart';
import '../../../calendar/providers/calendar_month_provider.dart';
import '../../../feed/presentation/widgets/publication_feed_view.dart';
import '../../../rides/presentation/ride_editor_location.dart';
import '../../../rides/providers/ride_editor_providers.dart';
import '../../../trips/providers/trip_editor_providers.dart';
import '../../providers/team_change.dart';
import '../widgets/team_header.dart';
import '../widgets/team_sections.dart';
import '../widgets/team_sections_bar.dart';

/// Le cadre d'une section d'équipe : l'en-tête fixe ([header], quand le corps
/// a son propre défileur) ou aucun (quand le corps est une liste de slivers
/// qui porte l'en-tête interpolé). Fourni par `TeamHomePage`.
typedef TeamChromeBuilder = Widget Function({
  required Widget? header,
  required Widget body,
});

/// Les types de l'Agenda : ses sorties et ses voyages, jamais ses
/// publications (plan `2026-10-06-team-agenda.md` §2).
///
/// Ceux que l'Agenda de [team] propose : « Tout », puis « Sorties » et
/// « Voyages » **seulement si l'équipe a le module** — et les parcours, sans
/// lesquels ni l'un ni l'autre ne se publie —, comme au site
/// (`AgendaFilterBar`). Une chip qui ne peut rien trouver n'est pas offerte.
List<PublicationType?> agendaTypeOptions(TeamDetailDto team) =>
    <PublicationType?>[
      null,
      if (team.enableRides && team.enableRoutes) PublicationType.ride,
      if (team.enableTrips && team.enableRoutes) PublicationType.trip,
    ];

/// L'Agenda d'une équipe : ses sorties et ses voyages (ledger `MOB-60`).
///
/// **Une liste, deux sections** (règle RL15 des listes, KIT §10) : « À
/// venir », du plus proche au plus lointain — une sortie partie et pas rentrée
/// y reste, marquée « En cours » —, puis « Plus tôt », du plus récent au plus
/// ancien, chacune avec son compteur, dans le même défilement
/// (`when=UPCOMING_FIRST`). **La période** : « Toutes les dates / Je
/// participe / Plus tôt » — « Je participe » vaut pour les deux sections,
/// « Plus tôt » ne garde que la seconde, en une liste simple sans en-tête
/// (`when=PAST`, complément du 12 novembre 2026). La vue Calendrier n'offre
/// pas « Plus tôt ».
///
/// **La barre** (règle RL6) : la recherche en tête, « Créer » à sa droite pour
/// qui crée des sorties (RL13) ; la période sur toute la largeur ; les types
/// en puces alignées à gauche ; puis, sur la ligne du compteur, **le seul**
/// contrôle de vue : « Vignettes · Lignes · Calendrier » (RL9) — le
/// calendrier du mois filtré sur l'équipe, réservé aux membres, comme au site
/// (plan §7.2).
///
/// **Le type** (Tout / Sorties / Voyages) est tenu **ici**, ouvert sur celui
/// du lien (`teamTrips`, `?type=ride`) et gardé d'une vue à l'autre. Il n'est
/// jamais recopié dans `publicationFeedTypeProvider` — leçon de `WEB-64`.
class TeamAgendaPage extends ConsumerStatefulWidget {
  const TeamAgendaPage({
    super.key,
    required this.team,
    required this.sections,
    required this.chrome,
    this.leadingSlivers = const <Widget>[],
    this.initialType,
    this.initialScope = AgendaScope.all,
    this.initialView = AgendaView.cards,
    this.platformAdmin = false,
  });

  final TeamDetailDto team;

  /// La rangée de sections, épinglée sous l'en-tête.
  final List<TeamSection> sections;

  final TeamChromeBuilder chrome;

  /// L'en-tête d'équipe interpolé et ce qui le suit, en vue liste.
  final List<Widget> leadingSlivers;

  final PublicationType? initialType;
  final AgendaScope initialScope;
  final AgendaView initialView;

  /// Le lecteur est administrateur de la plateforme : `team.role` reste son
  /// vrai rôle, nul s'il n'est pas membre (docs/LEDGER_*.md API-137), mais il
  /// ouvre le calendrier de toute équipe.
  final bool platformAdmin;

  @override
  ConsumerState<TeamAgendaPage> createState() => _TeamAgendaPageState();
}

class _TeamAgendaPageState extends ConsumerState<TeamAgendaPage> {
  /// Les types offerts : ceux des modules de l'équipe.
  List<PublicationType?> get _typeOptions => agendaTypeOptions(widget.team);

  /// Le type choisi, d'abord celui du lien.
  late PublicationType? _chosenType = widget.initialType;

  /// Le type qui filtre : celui choisi, **s'il est offert**. `?type=trip` sur
  /// une équipe sans voyages s'ouvre sur « Tout », pas sur une chip absente ;
  /// de même quand le module est coupé pendant que l'Agenda est ouvert, la
  /// fiche étant relue toute seule (docs/LEDGER_*.md MOB-257).
  PublicationType? get _type =>
      _typeOptions.contains(_chosenType) ? _chosenType : null;
  late AgendaScope _scope = widget.initialScope;
  late AgendaView _view = widget.initialView;

  /// Un lien reçu app ouverte (`…/agenda?w=past`) garde cette page et n'en
  /// change que l'adresse : ce qu'il demande l'emporte (docs/LEDGER_*.md
  /// MOB-146). Une reconstruction à la même adresse ne touche pas aux choix.
  @override
  void didUpdateWidget(TeamAgendaPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialType != oldWidget.initialType) {
      _chosenType = widget.initialType;
    }
    if (widget.initialScope != oldWidget.initialScope) {
      _scope = widget.initialScope;
    }
    if (widget.initialView != oldWidget.initialView) {
      _view = widget.initialView;
    }
  }

  /// Le calendrier d'une équipe est réservé à ses membres — et à
  /// l'administration de la plateforme.
  bool get _canShowCalendar => widget.team.role != null || widget.platformAdmin;

  /// Ce qui se crée depuis l'agenda, comme celui du site et la section Agenda
  /// du bouton du tableau de bord : une sortie (`canManageRidesProvider` —
  /// organisation, modules sorties et parcours), un voyage
  /// (`canManageTripsProvider` — modules voyages et parcours).
  List<CreateAction> get _createActions {
    final String slug = widget.team.slug;
    return <CreateAction>[
      if (ref.watch(canManageRidesProvider(slug)) ?? false)
        CreateAction(
          key: keys.teamAgenda.createRideRow,
          label: 'lists.createLabel.ride'.tr(),
          icon: PdlIcons.ride,
          tone: (PdlColors c) => PublicationType.ride.family.soft(c),
          location: rideNewLocation(slug),
        ),
      if (ref.watch(canManageTripsProvider(slug)) ?? false)
        CreateAction(
          key: keys.teamAgenda.createTripRow,
          label: 'teams.dashboard.createTrip'.tr(),
          icon: PdlIcons.trip,
          tone: (PdlColors c) => PublicationType.trip.family.soft(c),
          location: Paths.tripNew(slug),
        ),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final AgendaView view = _canShowCalendar || _view != AgendaView.calendar
        ? _view
        : AgendaView.cards;
    final String slug = widget.team.slug;
    final List<CreateAction> createActions = _createActions;

    if (view == AgendaView.calendar) {
      return widget.chrome(
        header: TeamHeaderBar(
          team: widget.team,
          section: TeamSectionKind.agenda,
        ),
        body: Column(
          children: <Widget>[
            TeamSectionsBar(
              sections: widget.sections,
              current: TeamSectionKind.agenda,
            ),
            Material(
              color: context.pdl.overlaySolid,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: <Widget>[
                  Padding(
                    padding: const EdgeInsets.fromLTRB(
                      PdlSpacing.section,
                      PdlMetrics.toolbarPadding,
                      PdlSpacing.section,
                      0,
                    ),
                    // Pas de « Plus tôt » dans le calendrier du mois.
                    child: _period(showEarlier: false),
                  ),
                  ListCountRow(viewSwitch: _viewSwitch(view)),
                ],
              ),
            ),
            Expanded(
              child: CalendarPage(
                teamSlug: slug,
                embedded: true,
                typeFilter: _calendarType(_type),
                typeOptions: <CalendarTypeFilter>[
                  for (final PublicationType? type in _typeOptions)
                    _calendarType(type),
                ],
                onTypeChanged: (CalendarTypeFilter next) =>
                    setState(() => _chosenType = _publicationType(next)),
                registeredOnly: _scope == AgendaScope.participating,
                onClearRegisteredOnly: () =>
                    setState(() => _scope = AgendaScope.all),
              ),
            ),
          ],
        ),
      );
    }

    return widget.chrome(
      header: null,
      body: PublicationFeedView(
        teamSlug: slug,
        // Recherche et tags à part des Publications de la même équipe.
        filterScope: 'agenda/$slug',
        leadingSlivers: <Widget>[
          ...widget.leadingSlivers,
          TeamSectionsToolbar(
            sections: widget.sections,
            current: TeamSectionKind.agenda,
          ),
        ],
        period: _period(),
        searchTrailing: createActions.isEmpty
            ? null
            : CreateSplitButton(
                actions: createActions,
                primaryKey: keys.teamAgenda.createButton,
                menuKey: keys.teamAgenda.createMenuButton,
                compact: true,
              ),
        viewSwitch: _viewSwitch(view),
        rows: view == AgendaView.rows,
        typeOptions: _typeOptions,
        selectedType: _type,
        onTypeChanged: (PublicationType? next) =>
            setState(() => _chosenType = next),
        onRefreshExtras: () => rereadTeam(ref, slug),
        datedSections: true,
        datedOnly: true,
        selectedPeriod: _scope,
        // « Je participe » et « Plus tôt » sont des filtres : le vide filtré
        // les nomme, et « Effacer les filtres » ramène à « Toutes les dates »
        // (règle RL10).
        periodFilterLabel: feedPeriodFilterLabel(_scope),
        onClearPeriod: () => setState(() => _scope = AgendaScope.all),
        filteredTitleKey: 'lists.emptyFiltered.agenda',
        itemNounKey: 'lists.noun.agenda',
        searchHint: 'teams.agenda.searchPlaceholder'.tr(),
        emptyMessage: 'teams.agenda.empty.title'.tr(),
        emptyHint: 'teams.agenda.empty.message'.tr(),
        // Le vide simple reprend l'action de la barre, nom complet (RL13).
        emptyActions: <Widget>[
          if (createActions.isNotEmpty)
            ListEmptyCreateButton(
              key: keys.teamAgenda.emptyCreateButton,
              label: createActions.first.label,
              onPressed: () => context.push(createActions.first.location),
            ),
        ],
      ),
    );
  }

  /// « Toutes les dates / Je participe / Plus tôt », sur toute la largeur.
  Widget _period({bool showEarlier = true}) => FeedPeriodControl(
    allLabelKey: 'lists.period.allDates',
    period: _scope,
    showEarlier: showEarlier,
    onChanged: (AgendaScope next) => setState(() => _scope = next),
  );

  /// « Vignettes · Lignes · Calendrier » ; sans le calendrier pour qui n'est
  /// pas membre.
  Widget _viewSwitch(AgendaView view) => ListViewSwitch(
    views: <ListViewKind>[
      ListViewKind.cards,
      ListViewKind.rows,
      if (_canShowCalendar) ListViewKind.calendar,
    ],
    value: switch (view) {
      AgendaView.cards => ListViewKind.cards,
      AgendaView.rows => ListViewKind.rows,
      AgendaView.calendar => ListViewKind.calendar,
    },
    segmentKey: (ListViewKind kind) => keys.teamAgenda.view(kind.name),
    onChanged: (ListViewKind next) => setState(
      () => _view = switch (next) {
        ListViewKind.rows => AgendaView.rows,
        ListViewKind.calendar => AgendaView.calendar,
        _ => AgendaView.cards,
      },
    ),
  );

  static CalendarTypeFilter _calendarType(PublicationType? type) =>
      switch (type) {
        PublicationType.ride => CalendarTypeFilter.rides,
        PublicationType.trip => CalendarTypeFilter.trips,
        _ => CalendarTypeFilter.all,
      };

  static PublicationType? _publicationType(CalendarTypeFilter type) =>
      switch (type) {
        CalendarTypeFilter.rides => PublicationType.ride,
        CalendarTypeFilter.trips => PublicationType.trip,
        CalendarTypeFilter.all => null,
      };
}
