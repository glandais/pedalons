import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../theme/map_colors.generated.dart';
import '../../theme/pdl_colors.dart';
import '../../theme/pdl_icons.dart';
import '../../theme/pdl_tokens.dart';
import '../pdl_blur_group.dart';
import '../pdl_section_header.dart';
import '../pdl_setting_row.dart';
import '../pdl_sheet.dart';
import '../pdl_switch.dart';
import 'pdl_map_bottom_inset.dart';
import 'pdl_map_buttons.dart';
import 'pdl_map_obstacles.dart';
import 'pdl_measure_size.dart';

/// Un fond de carte proposé au sélecteur.
///
/// Le pendant DTO-libre de `MapStyleDto` : l'écran lit `ConfigDto.mapStyles[]`
/// via `mapStyleProvider` et convertit. **Aucune URL de style n'est écrite
/// ici** — changer `mapStyles` côté serveur change le sélecteur sans livrer une
/// version du client.
@immutable
class PdlMapStyleOption {
  const PdlMapStyleOption({
    required this.id,
    required this.label,
    this.groupLabel,
  });

  final String id;

  /// Libellé déjà localisé par l'appelant.
  final String label;

  /// L'intitulé de la section, **déjà localisé**. Le sélecteur pose un titre
  /// chaque fois qu'il change d'une option à la suivante — il ne regroupe pas
  /// lui-même et ne re-trie pas : la liste arrive dans l'ordre servi, et deux
  /// tronçons portant le même intitulé donneraient deux sections, ce qui est la
  /// bonne lecture d'un serveur qui les a séparés. `null` partout = pas de
  /// titres, la liste plate d'avant.
  final String? groupLabel;
}

/// Un interrupteur de plus dans la feuille des couches, sous l'ombrage : un
/// mode de la carte que l'écran pilote (le vent sur le tracé d'un groupe).
///
/// Comme l'ombrage, il ne referme pas la feuille. L'écran reste la source de
/// vérité ; [label] arrive déjà traduit.
@immutable
class PdlMapHeroSwitch {
  const PdlMapHeroSwitch({
    required this.id,
    required this.label,
    required this.value,
    required this.onChanged,
  });

  /// Identité stable : elle nomme la clé de la ligne (`pdlMapHeroSwitch_<id>`).
  final String id;
  final String label;
  final bool value;
  final ValueChanged<bool> onChanged;
}

/// La légende d'une carte plein écran : son bouton, au-dessus de Calques, et le
/// panneau qu'il ouvre (docs/LEDGER_*.md MOB-223).
@immutable
class PdlMapLegend {
  const PdlMapLegend({required this.label, required this.builder});

  /// Le nom du bouton, déjà traduit.
  final String label;

  /// Le contenu du panneau, aux couleurs du **fond rendu**, celles du tracé.
  final WidgetBuilder builder;

  static const Key buttonKey = ValueKey<String>('pdlMapLegendButton');
  static const Key panelKey = ValueKey<String>('pdlMapLegendPanel');
}

/// Les libellés du hero. `core/pdl` ne traduit rien : l'écran les fournit.
@immutable
class PdlMapHeroLabels {
  const PdlMapHeroLabels({
    required this.enterFullscreen,
    required this.exitFullscreen,
    required this.chooseBackground,
    required this.backgroundSheetTitle,
    this.hillshade,
  });

  final String enterFullscreen;
  final String exitFullscreen;
  final String chooseBackground;
  final String backgroundSheetTitle;

  /// L'intitulé de l'interrupteur d'ombrage. `null` = l'app de cet écran n'en
  /// propose pas, la ligne n'est pas rendue.
  final String? hillshade;
}

/// La coquille d'une carte occupant une surface, avec ses
/// commandes.
///
/// Elle tient trois promesses du brief §5 :
///
/// 1. une barre système accordée au thème **dès qu'une carte est en fond** —
///    l'heure et la batterie en noir sur une tuile sombre était le défaut de la
///    maquette 13 ;
/// 2. **aucun voile** sur la tuile : celui du haut assombrissait chaque carte,
///    encastrée comme plein écran, pour une barre système qui se lit très bien
///    sans lui, et celui du bas n'avait plus d'appelant ;
/// 3. plein écran (« Agrandir », « Fermer ») et sélecteur de fond, tous à
///    44 px.
///
/// ## Le plein écran est **une page de l'appelant**, pas une copie du hero
///
/// [fullscreenBuilder] construit la page, et l'écran y reconstruit son propre
/// hero (`isFullscreen: true`). Le hero ne se recopie pas lui-même dans la
/// route, et c'est la seule forme qui marche :
///
/// * une `MaterialPageRoute` n'appelle son constructeur **qu'une fois**, donc
///   une copie prise à la poussée y reste figée ;
/// * republier la copie depuis l'écran ne sauve rien, parce qu'une route
///   opaque éteint le `TickerMode` de tout ce qu'elle recouvre et que
///   **Riverpod met alors en pause les `ref.watch` de l'écran** (`Consumer`
///   « will temporarily stop listening to providers when the widget stops
///   being visible »). L'écran masqué ne se reconstruit plus : il n'a plus
///   rien à republier, et ne repart qu'au `pop`.
///
/// La page, elle, est visible : ses providers sont vivants, et choisir un fond
/// y change la carte tout de suite. Elle rend aussi [pill], [floatingCard] et
/// [foreground], que la copie laissait silencieusement au bord de la route.
///
/// ## Les zones de la carte (ledger `docs/LEDGER_*.md MOB-129`)
///
/// L'ordre est fixe, d'une carte à l'autre :
///
/// * **en haut à gauche**, en plein écran seulement : « Fermer »
///   (`PdlIcons.close`, libellé [PdlMapHeroLabels.exitFullscreen]) ;
/// * **en haut au centre** : [pill], qui s'écarte en plein écran de la largeur
///   de « Fermer », des deux côtés pour rester centrée ;
/// * **en bas à droite** : la colonne de boutons — « Agrandir » hors plein
///   écran, « Légende » ([legend], en plein écran), Calques (sauf sur une
///   [vignette]), puis [extraButtons] —, posée au-dessus du crédit ⓘ. Le
///   panneau de la légende s'ouvre à sa gauche, et se ferme par le même
///   bouton ;
/// * **en bas** : [bottomLayer] et [floatingCard], dont la hauteur est
///   **mesurée**. La place qu'ils prennent — ou [bottomInset], s'il est plus
///   grand — est publiée par [PdlMapBottomInset] autour de [mapBuilder] :
///   l'échelle et le crédit, que la carte rend sous toutes les couches du
///   hero, se posent au-dessus, et la colonne au-dessus du crédit.
class PdlMapHero extends StatefulWidget {
  const PdlMapHero({
    super.key,
    required this.mapBuilder,
    required this.labels,
    this.height,
    this.styles = const <PdlMapStyleOption>[],
    this.selectedStyleId,
    this.onStyleSelected,
    this.hillshadeEnabled,
    this.onHillshadeChanged,
    this.hillshadeHint,
    this.switches = const <PdlMapHeroSwitch>[],
    this.showFullscreenButton = true,
    this.fullscreenBuilder,
    this.extraButtons = const <Widget>[],
    this.pill,
    this.floatingCard,
    this.boundFloatingCard = false,
    this.bottomLayer,
    this.legend,
    this.bottomInset = 0,
    this.vignette = false,
    this.foreground,
    this.isFullscreen = false,
    required this.tone,
  }) : assert(
         !showFullscreenButton || isFullscreen || fullscreenBuilder != null,
         'Un bouton plein écran sans fullscreenBuilder : la page ne pourrait '
         'relire ni son fond ni ses tracés, puisque Riverpod met en pause '
         "l'écran qu'elle recouvre. Passez fullscreenBuilder, ou "
         'showFullscreenButton: false.',
       ),
       assert(bottomInset >= 0, 'bottomInset se compte depuis le bas : ≥ 0.');

  /// Le ton du fond rendu (`ResolvedMapStyle.tone`), jamais celui du thème.
  /// Relayé au `mapBuilder` par l'appelant, sans effet sur le hero lui-même.
  final MapTone tone;

  /// Construit la carte elle-même — typiquement un `PdlMap`.
  final WidgetBuilder mapBuilder;

  final PdlMapHeroLabels labels;

  /// Hauteur imposée. `null` = la carte prend la place disponible.
  final double? height;

  /// Les fonds servis, **dans l'ordre servi**. Vide = pas de sélecteur.
  final List<PdlMapStyleOption> styles;
  final String? selectedStyleId;
  final ValueChanged<String>? onStyleSelected;

  /// L'état de l'ombrage du relief. `null` = le déploiement ne sert aucune
  /// source d'élévation (`ConfigDto.terrain`), et l'interrupteur disparaît —
  /// plutôt qu'un réglage sans effet.
  final bool? hillshadeEnabled;
  final ValueChanged<bool>? onHillshadeChanged;

  /// Non nul : le fond dessine déjà son relief. L'interrupteur reste affiché
  /// mais grisé, à sa valeur, avec cette phrase (déjà traduite) sous l'intitulé.
  final String? hillshadeHint;

  /// Les interrupteurs de mode, rendus sous l'ombrage. Vide = aucun.
  final List<PdlMapHeroSwitch> switches;

  /// Hors plein écran : « Agrandir », dans la colonne. En plein écran :
  /// « Fermer », en haut à gauche.
  final bool showFullscreenButton;

  /// Construit le **contenu de la page plein écran**, typiquement l'écran
  /// lui-même en variante plein écran. Il doit relire ses sources : il est le
  /// seul à être encore visible, donc le seul dont les providers vivent.
  ///
  /// Le hero l'enveloppe d'un `Scaffold` et le pousse en route opaque.
  final WidgetBuilder? fullscreenBuilder;

  /// Boutons ajoutés sous les boutons standards — « autour de moi »,
  /// recentrage. Rendus aussi sur une [vignette] : c'est l'écran qui les pose.
  final List<Widget> extraButtons;

  /// Pilule posée en haut au centre — « Rechercher dans cette zone ».
  final Widget? pill;

  /// Carte flottante posée en bas, à la sélection : à 12 px des bords, au-dessus
  /// de la zone sûre en plein écran. Sa hauteur est mesurée, et la ligne du bas
  /// se pose au-dessus ([PdlMapBottomInset]).
  final Widget? floatingCard;

  /// Vrai : [floatingCard] ne dépasse jamais la carte. Son contenu doit alors
  /// savoir défiler (`PdlMapFloatingCard.scrollable`).
  final bool boundFloatingCard;

  /// La légende du tracé, **en plein écran seulement** : encastrée, la carte ne
  /// garde qu'« Agrandir », et c'est la page qui explique ses couleurs.
  /// Panneau fermé à l'arrivée. `null` : pas de bouton.
  final PdlMapLegend? legend;

  /// Le calque du bas de la carte — l'interrupteur de mode, le tiroir du profil
  /// (`PdlMapDrawer`). Posé comme [floatingCard] (12 px des bords, zone sûre en plein
  /// écran, pleine largeur : son contenu choisit son alignement) et mesuré de
  /// même. Il ne remonte **pas** avec [bottomInset].
  final Widget? bottomLayer;

  /// Ce qui occupe le bas de la carte **hors du hero**, compté depuis son bord
  /// bas : la feuille à crans de la fiche parcours. Combiné aux mesures de
  /// [bottomLayer] et [floatingCard] par le **plus grand**, pas la somme : tous
  /// se comptent depuis le même bord, et ce qui passe sous une feuille est
  /// caché par elle. `0` : rien.
  final double bottomInset;

  /// Vrai pour une vignette encastrée, qui ne se manipule pas : la colonne n'y
  /// garde qu'« Agrandir », écrit en toutes lettres (ledger
  /// `docs/LEDGER_*.md MOB-227`), et les [extraButtons] — fond, ombrage, tracés et
  /// Météo se règlent en plein écran. Sans effet en plein écran.
  final bool vignette;

  /// Contenu libre posé au-dessus de la carte et de ses boutons (barre
  /// superposée, titre). Le panneau de la légende, [floatingCard] et « Fermer »
  /// passent devant.
  final Widget? foreground;

  /// Vrai dans la page plein écran : « Agrandir » y devient « Fermer ».
  final bool isFullscreen;

  /// Vrai si le contexte est celui de la carte **plein écran**.
  ///
  /// [mapBuilder] est appelé dans les deux, et une carte encastrée dans une
  /// liste ne se pilote pas comme une carte plein écran : la première doit
  /// laisser le doigt au défilement de la page, la seconde est là pour être
  /// manipulée. Sans ce témoin, l'appelant ne peut pas faire la différence.
  static bool isFullscreenOf(BuildContext context) =>
      context
          .dependOnInheritedWidgetOfExactType<_PdlMapHeroScope>()
          ?.isFullscreen ??
      false;

  /// Ouvre le plein écran du hero qui encadre [context], comme son bouton —
  /// pour ce que la carte rend elle-même et qui, sur la vignette encastrée,
  /// doit y mener plutôt qu'à sa propre action (une pastille météo, ledger
  /// `MOB-107`), ou pour un toucher que rien ne prend
  /// (`PdlMap.onUnclaimedTap`, ledger `MOB-227`). Lu **au moment du toucher** : la page poussée est celle du
  /// hero tel qu'il est alors. Sans effet en plein écran, sans
  /// [fullscreenBuilder] ou hors d'un [PdlMapHero].
  static void openFullscreen(BuildContext context) => context
      .getInheritedWidgetOfExactType<_PdlMapHeroScope>()
      ?.openFullscreen
      ?.call();

  @override
  State<PdlMapHero> createState() => _PdlMapHeroState();
}

class _PdlMapHeroState extends State<PdlMapHero> {
  /// Les hauteurs relevées de [PdlMapHero.bottomLayer] et
  /// [PdlMapHero.floatingCard], zone sûre comprise ; `0` tant qu'elles ne le
  /// sont pas.
  double _bottomLayerHeight = 0;
  double _floatingCardHeight = 0;

  /// Les tailles relevées de la colonne de boutons et de la pilule, que les
  /// marqueurs de la carte évitent ; nulles tant qu'elles ne le sont pas.
  Size _columnSize = Size.zero;
  Size _pillSize = Size.zero;

  /// La taille relevée du panneau de la légende ; nulle quand il est fermé.
  Size _legendSize = Size.zero;

  bool _legendOpen = false;

  /// Vrai tant que la page plein écran est ouverte : un double toucher sur la
  /// carte — le réflexe de qui veut zoomer — ne la pousse qu'une fois.
  bool _fullscreenOpen = false;

  /// La largeur du panneau de la légende, quand l'écran la donne.
  static const double _legendWidth = 300;

  /// La marge entre les bords de la carte et ce que le hero y pose.
  static const double _edge = PdlSpacing.sectionTightV;

  /// Ce qui sépare la colonne du crédit ⓘ qu'elle surplombe, et la pilule de
  /// « Fermer ».
  static const double _gap = PdlSpacing.chipGap;

  @override
  void didUpdateWidget(PdlMapHero oldWidget) {
    super.didUpdateWidget(oldWidget);
    // Un occupant retiré ne prend plus de place ; revenu, il sera remesuré.
    if (widget.bottomLayer == null) _bottomLayerHeight = 0;
    if (widget.floatingCard == null) _floatingCardHeight = 0;
    if (widget.legend == null) {
      _legendOpen = false;
      _legendSize = Size.zero;
    }
  }

  /// Vrai quand l'ombrage du relief est proposable : une source servie, un
  /// intitulé et de quoi prévenir l'écran.
  bool get _hasHillshade =>
      widget.hillshadeEnabled != null &&
      widget.onHillshadeChanged != null &&
      widget.labels.hillshade != null;

  /// Vrai quand la feuille des couches a quelque chose à régler.
  bool get _hasLayers =>
      (widget.styles.isNotEmpty && widget.onStyleSelected != null) ||
      _hasHillshade ||
      widget.switches.isNotEmpty;

  /// La place qu'occupe le bas de la carte, depuis son bord bas : le plus
  /// haut des occupants mesurés (hauteur + marge), ou l'occupant externe.
  double get _bottomInset {
    double occupied(Widget? occupant, double height) =>
        occupant == null || height == 0 ? 0 : height + _edge;
    return math.max(
      widget.bottomInset,
      math.max(
        occupied(widget.bottomLayer, _bottomLayerHeight),
        occupied(widget.floatingCard, _floatingCardHeight),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final Widget stack = PdlBlurGroup(
      sigma: PdlMotion.blurOverlayButton,
      child: _buildStack(context),
    );
    final Widget sized = widget.height == null
        ? stack
        : SizedBox(height: widget.height, child: stack);

    // Sans voile, la barre système se lit sur la tuile elle-même : le fond
    // suit le thème (là où il a une variante nocturne), les icônes aussi.
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: Theme.of(context).brightness == Brightness.dark
          ? SystemUiOverlayStyle.light
          : SystemUiOverlayStyle.dark,
      child: sized,
    );
  }

  Widget _buildStack(BuildContext context) {
    final PdlMapHero w = widget;
    final bool fullscreen = w.isFullscreen;
    final bool showClose = w.showFullscreenButton && fullscreen;
    final double inset = _bottomInset;
    final PdlMapLegend? legend = fullscreen ? w.legend : null;

    final List<Widget> buttons = <Widget>[
      if (w.showFullscreenButton && !fullscreen)
        PdlMapButton(
          icon: PdlIcons.fullscreen,
          semanticLabel: w.labels.enterFullscreen,
          // Seule commande d'une carte figée : écrite, pas seulement dessinée.
          showLabel: w.vignette,
          onPressed: () => _toggleFullscreen(context),
        ),
      if (legend != null)
        Semantics(
          expanded: _legendOpen,
          child: PdlMapButton(
            key: PdlMapLegend.buttonKey,
            icon: PdlIcons.legend,
            semanticLabel: legend.label,
            selected: _legendOpen,
            onPressed: _toggleLegend,
          ),
        ),
      // Une vignette ne se règle pas : Calques attend le plein écran.
      if (_hasLayers && (fullscreen || !w.vignette))
        PdlMapButton(
          icon: PdlIcons.layers,
          semanticLabel: w.labels.chooseBackground,
          onPressed: () => _openStyleSheet(context),
        ),
      ...w.extraButtons,
    ];

    // La colonne surplombe le crédit ⓘ, qui se pose lui-même au plus haut de
    // la zone sûre et de l'inset (`PdlMapBottomInset.safeArea`). La place du
    // crédit est réservée même quand il n'est pas rendu : il n'apparaît qu'au
    // chargement du style, et la colonne ne doit pas sauter à ce moment-là.
    final double columnBottom =
        math.max(MediaQuery.paddingOf(context).bottom, inset) +
        PdlMapBottomInset.rowPadding +
        PdlMapBottomInset.creditExtent +
        _gap;

    // Le panneau de la légende s'ouvre à gauche de la colonne.
    const double legendRight = _edge + PdlMetrics.tapTarget + _gap;
    final EdgeInsets safe = MediaQuery.paddingOf(context);

    // En plein écran, la pilule laisse la largeur de « Fermer » — des deux
    // côtés, pour rester centrée.
    final double pillSide = showClose
        ? _edge + PdlMetrics.tapTarget + _gap
        : PdlSpacing.sectionTightH;

    return Stack(
      fit: StackFit.expand,
      children: <Widget>[
        // La carte d'abord, toujours enveloppée de la même façon : un
        // enveloppement conditionnel recréerait la vue native.
        _PdlMapHeroScope(
          isFullscreen: fullscreen,
          openFullscreen: !fullscreen && w.fullscreenBuilder != null
              ? () => _toggleFullscreen(context)
              : null,
          child: PdlMapBottomInset(
            value: inset,
            child: PdlMapObstacles(
              value: <PdlMapObstacle>[
                if (buttons.isNotEmpty && !_columnSize.isEmpty)
                  PdlMapObstacle(
                    alignment: Alignment.bottomRight,
                    margin: EdgeInsets.only(right: _edge, bottom: columnBottom),
                    size: _columnSize,
                  ),
                if (w.pill != null && !_pillSize.isEmpty)
                  PdlMapObstacle(
                    alignment: Alignment.topCenter,
                    margin: const EdgeInsets.only(top: _edge),
                    size: _pillSize,
                  ),
                if (showClose)
                  PdlMapObstacle(
                    alignment: Alignment.topLeft,
                    margin:
                        const EdgeInsets.only(left: _edge, top: _edge) +
                        EdgeInsets.only(left: safe.left, top: safe.top),
                    size: const Size.square(PdlMetrics.tapTarget),
                  ),
                if (legend != null && _legendOpen && !_legendSize.isEmpty)
                  PdlMapObstacle(
                    alignment: Alignment.bottomRight,
                    margin: EdgeInsets.only(
                      right: legendRight,
                      bottom: columnBottom,
                    ),
                    size: _legendSize,
                    covers: true,
                  ),
              ],
              child: Builder(builder: w.mapBuilder),
            ),
          ),
        ),
        if (w.pill != null)
          Positioned(
            left: pillSide,
            right: pillSide,
            top: _edge,
            child: Align(
              child: PdlMeasureSize(
                onSize: (Size size) => _setSize(size, pill: true),
                child: w.pill,
              ),
            ),
          ),
        if (buttons.isNotEmpty)
          Positioned(
            right: _edge,
            bottom: columnBottom,
            child: PdlMeasureSize(
              onSize: (Size size) => _setSize(size, pill: false),
              child: PdlMapButtonColumn(children: buttons),
            ),
          ),
        // Une clé par calque à partir d'ici : sans elle, refermer un panneau
        // donnerait son élément au calque du bas, et le tiroir ouvert se
        // replierait.
        if (w.bottomLayer != null)
          _bottomOccupant(
            key: const ValueKey<String>('pdlMapHeroBottomLayer'),
            fullscreen: fullscreen,
            onHeight: (double h) => _setHeight(h, card: false),
            child: w.bottomLayer!,
          ),
        if (w.foreground != null)
          KeyedSubtree(
            key: const ValueKey<String>('pdlMapHeroForeground'),
            child: w.foreground!,
          ),
        // Ce que la personne vient d'ouvrir passe devant le reste : au texte
        // agrandi, sur un petit écran, tout ne tient pas côte à côte
        // (docs/LEDGER_*.md MOB-303).
        // Borné entre « Fermer » et le bas de la colonne ; au-delà, il défile.
        if (legend != null && _legendOpen)
          Positioned(
            key: const ValueKey<String>('pdlMapHeroLegend'),
            left: _edge,
            right: legendRight,
            top: _edge + PdlMetrics.tapTarget + _gap,
            bottom: columnBottom,
            child: Align(
              alignment: Alignment.bottomRight,
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: _legendWidth),
                child: PdlMeasureSize(
                  onSize: _setLegendSize,
                  child: PdlMapFloatingCard(
                    key: PdlMapLegend.panelKey,
                    padding: EdgeInsets.zero,
                    child: SingleChildScrollView(
                      padding: const EdgeInsets.all(PdlSpacing.cardTight),
                      child: Builder(builder: legend.builder),
                    ),
                  ),
                ),
              ),
            ),
          ),
        if (w.floatingCard != null)
          _bottomOccupant(
            key: const ValueKey<String>('pdlMapHeroFloatingCard'),
            fullscreen: fullscreen,
            bounded: w.boundFloatingCard,
            onHeight: (double h) => _setHeight(h, card: true),
            child: w.floatingCard!,
          ),
        // En dernier : la sortie du plein écran reste touchable quoi que
        // l'écran pose au-dessus de la carte.
        if (showClose)
          Positioned(
            left: _edge,
            top: _edge,
            child: SafeArea(
              right: false,
              bottom: false,
              child: PdlMapButton(
                icon: PdlIcons.close,
                semanticLabel: w.labels.exitFullscreen,
                onPressed: () => _toggleFullscreen(context),
              ),
            ),
          ),
      ],
    );
  }

  /// Un occupant du bas : à [_edge] des bords, au-dessus de la zone sûre en
  /// plein écran (la page plein écran la laisse au hero), et mesuré — zone
  /// sûre comprise, puisque l'inset se compte depuis le bord de la carte.
  ///
  /// [bounded] : jamais plus haut que la carte ; au-delà, il défile au lieu
  /// d'être coupé en haut (docs/LEDGER_*.md MOB-303). La place libre au-dessus
  /// laisse les gestes à la carte.
  Widget _bottomOccupant({
    required Key key,
    required bool fullscreen,
    required ValueChanged<double> onHeight,
    required Widget child,
    bool bounded = false,
  }) {
    final Widget occupant = PdlMeasureSize(
      onSize: (Size size) => onHeight(size.height),
      child: SafeArea(
        top: false,
        left: false,
        right: false,
        bottom: fullscreen,
        child: child,
      ),
    );
    return Positioned(
      key: key,
      left: _edge,
      right: _edge,
      top: bounded ? _edge : null,
      bottom: _edge,
      child: bounded
          ? Align(
              alignment: Alignment.bottomCenter,
              child: SizedBox(width: double.infinity, child: occupant),
            )
          : occupant,
    );
  }

  void _setHeight(double height, {required bool card}) {
    if (!mounted) return;
    final double current = card ? _floatingCardHeight : _bottomLayerHeight;
    if (current == height) return;
    setState(() {
      if (card) {
        _floatingCardHeight = height;
      } else {
        _bottomLayerHeight = height;
      }
    });
  }

  void _setSize(Size size, {required bool pill}) {
    if (!mounted || (pill ? _pillSize : _columnSize) == size) return;
    setState(() {
      if (pill) {
        _pillSize = size;
      } else {
        _columnSize = size;
      }
    });
  }

  void _setLegendSize(Size size) {
    if (!mounted || !_legendOpen || _legendSize == size) return;
    setState(() => _legendSize = size);
  }

  /// Fermé, le panneau ne prend plus de place ; rouvert, il sera remesuré.
  void _toggleLegend() => setState(() {
    _legendOpen = !_legendOpen;
    _legendSize = Size.zero;
  });

  void _toggleFullscreen(BuildContext context) {
    if (widget.isFullscreen) {
      Navigator.of(context).maybePop();
      return;
    }
    final WidgetBuilder? builder = widget.fullscreenBuilder;
    if (builder == null || _fullscreenOpen) return;
    _fullscreenOpen = true;
    Navigator.of(context)
        .push<void>(
          MaterialPageRoute<void>(
            fullscreenDialog: true,
            // La barre système reste hors de la carte : sans voile, elle se lirait
            // mal sur une tuile. Le bas, lui, reste au hero, qui pose ses
            // occupants au-dessus de la zone sûre.
            builder: (BuildContext context) => Scaffold(
              body: SafeArea(bottom: false, child: Builder(builder: builder)),
            ),
          ),
        )
        .whenComplete(() => _fullscreenOpen = false);
  }

  Future<void> _openStyleSheet(BuildContext context) async {
    final PdlMapHero w = widget;
    final PdlColors c = context.pdl;
    // Par `PdlSheet` et non par `showModalBottomSheet` : c'est la règle du
    // C5, et elle vaut aussi pour la bibliothèque elle-même.
    final String? picked = await PdlSheet.show<String>(
      context: context,
      builder: (BuildContext sheetContext) => PdlSheet(
        title: w.labels.backgroundSheetTitle,
        children: <Widget>[
          // **Dans l'ordre servi** : le serveur classe ses fonds, le client
          // ne re-trie pas.
          for (final (int i, PdlMapStyleOption style)
              in w.styles.indexed) ...<Widget>[
            if (style.groupLabel != null &&
                (i == 0 || style.groupLabel != w.styles[i - 1].groupLabel))
              Padding(
                // Le bord des lignes qui suivent : la feuille n'en pose pas.
                padding: const EdgeInsets.fromLTRB(
                  PdlSpacing.section,
                  PdlSpacing.sectionTightV,
                  PdlSpacing.section,
                  0,
                ),
                child: PdlSectionHeader(title: style.groupLabel!),
              ),
            PdlSettingRow(
              title: style.label,
              onTap: () => Navigator.of(sheetContext).pop(style.id),
              trailing: style.id == w.selectedStyleId
                  ? Icon(PdlIcons.check, size: 20, color: c.primary)
                  : const SizedBox.shrink(),
            ),
          ],
          // Le relief est un réglage **du** fond, pas un choix **de** fond : il
          // vient après la liste et, contrairement à elle, ne referme pas la
          // feuille — on veut pouvoir juger de l'ombrage puis changer de fond.
          if (_hasHillshade)
            _SwitchRow(
              key: const ValueKey<String>('pdlMapHeroHillshade'),
              label: w.labels.hillshade!,
              initialValue: w.hillshadeEnabled!,
              onChanged: w.onHillshadeChanged!,
              subtitle: w.hillshadeHint,
              enabled: w.hillshadeHint == null,
            ),
          for (final PdlMapHeroSwitch option in w.switches)
            _SwitchRow(
              key: ValueKey<String>('pdlMapHeroSwitch_${option.id}'),
              label: option.label,
              initialValue: option.value,
              onChanged: option.onChanged,
            ),
        ],
      ),
    );
    if (picked != null) w.onStyleSelected?.call(picked);
  }
}

/// Une ligne à interrupteur de la feuille des fonds : « Ombrage du relief »,
/// ou un [PdlMapHeroSwitch].
///
/// Elle tient son propre état parce que la feuille est construite une fois :
/// `PdlSheet` n'est pas reconstruit quand l'écran l'est, si bien qu'un
/// interrupteur piloté seulement par la propriété resterait figé dans sa
/// position d'origine jusqu'à la fermeture. L'écran reste la source de vérité —
/// il reçoit le changement et le persiste ; ce témoin local n'est que l'écho
/// immédiat que la feuille doit à celui qui vient d'appuyer.
class _SwitchRow extends StatefulWidget {
  const _SwitchRow({
    super.key,
    required this.label,
    required this.initialValue,
    required this.onChanged,
    this.subtitle,
    this.enabled = true,
  });

  final String label;
  final bool initialValue;
  final ValueChanged<bool> onChanged;
  final String? subtitle;
  final bool enabled;

  @override
  State<_SwitchRow> createState() => _SwitchRowState();
}

class _SwitchRowState extends State<_SwitchRow> {
  late bool _value = widget.initialValue;

  void _toggle() {
    setState(() => _value = !_value);
    widget.onChanged(_value);
  }

  @override
  Widget build(BuildContext context) => PdlSettingRow(
    title: widget.label,
    subtitle: widget.subtitle,
    onTap: widget.enabled ? _toggle : null,
    trailing: PdlSwitch(
      value: _value,
      // La ligne entière est déjà une cible tactile de 44 px ; l'interrupteur
      // n'en ouvre pas une seconde qui ferait diverger les deux états.
      onChanged: widget.enabled ? (bool _) => _toggle() : null,
      semanticLabel: widget.label,
    ),
  );
}

/// Porte [PdlMapHero.isFullscreenOf] et [PdlMapHero.openFullscreen]
/// jusqu'au `mapBuilder`.
class _PdlMapHeroScope extends InheritedWidget {
  const _PdlMapHeroScope({
    required this.isFullscreen,
    required this.openFullscreen,
    required super.child,
  });

  final bool isFullscreen;

  /// Pousse le plein écran ; `null` en plein écran ou sans page à pousser.
  /// Lu sans dépendance, au toucher : pas de notification à son changement.
  final VoidCallback? openFullscreen;

  @override
  bool updateShouldNotify(_PdlMapHeroScope oldWidget) =>
      oldWidget.isFullscreen != isFullscreen;
}
