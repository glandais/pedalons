import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:maplibre/maplibre.dart';
import 'package:material_ui/material_ui.dart';

import '../../theme/map_colors.generated.dart';
import '../../theme/pdl_colors.dart';
import '../../theme/pdl_tokens.dart';
import '../../theme/pdl_typography.dart';
import 'pdl_contours.dart';
import 'pdl_map_attribution.dart';
import 'pdl_map_bottom_inset.dart';
import 'pdl_map_camera.dart';
import 'pdl_map_controller.dart';
import 'pdl_map_marker.dart';
import 'pdl_map_obstacles.dart';
import 'pdl_map_scale.dart';
import 'pdl_mass_layer.dart';
import 'pdl_waypoint_mark.dart';

/// La carte Pédalons.
///
/// Remplace `features/routes/.../route_map.dart`, qui rendait un tracé, une
/// couleur, aucune interaction, avec **des URL de style codées en dur** et un
/// cadrage par `Future.delayed(100 ms)`. Ici :
///
/// * le fond vient de [styleUrl], que l'appelant lit sur `mapStyleProvider` —
///   `ConfigDto.mapStyles[]`, servi et non compilé. **Aucune URL de style n'est
///   écrite dans `lib/`** ;
/// * le cadrage part de `onStyleLoaded`, jamais d'un délai ;
/// * la carte s'ouvre sur [initialCenter] (`ConfigDto.defaultCenter`) avant de
///   savoir ce qu'elle montre ;
/// * plusieurs tracés colorisés cohabitent, chacun sur **sa** couche, et le tap
///   rend l'identifiant du tracé touché.
///
/// Le widget ne connaît aucun DTO : voir [PdlMapTrack].
class PdlMap extends StatefulWidget {
  const PdlMap({
    super.key,
    required this.styleUrl,
    required this.credit,
    required this.scale,
    this.controller,
    this.tracks = const <PdlMapTrack>[],
    this.waypoints = const <PdlMapWaypoint>[],
    this.focusedWaypoint,
    this.onWaypointTapped,
    this.kmMarkers = const <PdlKmMarker>[],
    this.markers = const <PdlMapMarker>[],
    this.onMarkerTapped,
    this.onHighlightTapped,
    this.revealTappedMarker = false,
    this.cursor,
    this.start,
    this.end,
    this.initialCenter,
    this.initialZoom = 5,
    this.fitBox,
    this.fitPadding = const EdgeInsets.all(50),
    this.hillshade,
    this.contours,
    this.selectedTrackId,
    this.onTrackSelected,
    this.onMapTapped,
    this.onUnclaimedTap,
    this.onCameraIdle,
    this.interactive = true,
    this.movements,
    this.overlays = const <Widget>[],
    this.massTileUrl,
    this.massStyle = PdlMassStyle.traces,
    required this.tone,
    this.onMassFeatureTapped,
  });

  /// L'URL du style de fond, **toujours** fournie par l'appelant.
  final String styleUrl;

  /// Le crédit dû aux fournisseurs du fond. **Obligatoire, et volontairement**
  /// : l'app a longtemps n'en affiché aucun, parce que rien n'obligeait un
  /// écran à y penser. Un paramètre requis fait échouer la compilation d'une
  /// carte sans crédit, ce qu'aucune relecture ne garantit.
  final PdlMapCredit credit;

  /// La barre d'échelle, dans les unités du lecteur (`servedMapScale`), ou
  /// `null` pour aucune. **Requise, même nulle** : comme [credit], une carte
  /// ne doit pas afficher des kilomètres à un lecteur en milles parce que
  /// personne n'y a pensé.
  final PdlMapScale? scale;

  /// Gabarit d'URL des tuiles vectorielles de masse, ou `null` pour n'en poser
  /// aucune. Une chaîne, jamais un DTO : voir
  /// `features/routes/data/route_tile_urls.dart`.
  final String? massTileUrl;

  /// Ce que ces tuiles dessinent : les tracés, ou la chaleur d'une équipe.
  final PdlMassStyle massStyle;

  /// Le ton du **fond rendu** (`ResolvedMapStyle.tone`), jamais celui du thème :
  /// il choisit la palette — liseré, masse, marqueurs, chevrons. **Requis** : un
  /// écran qui l'oublierait peindrait la palette claire sur un satellite.
  final MapTone tone;

  /// Contrôleur externe, quand l'écran a besoin de piloter la sélection ou de
  /// lire la région visible. À défaut, [PdlMap] en crée un et le possède.
  final PdlMapController? controller;

  final List<PdlMapTrack> tracks;

  /// Les points de parcours, dessinés en couche native (pictogramme typé, nom
  /// à partir du zoom 12). Hors tracé compris : un point n'a pas besoin d'être
  /// sur le tracé pour exister.
  final List<PdlMapWaypoint> waypoints;

  /// Le point allumé (halo) et, selon [PdlWaypointFocus.move], ce que la
  /// caméra en fait. Un nouveau [PdlWaypointFocus.serial] rejoue le geste.
  final PdlWaypointFocus? focusedWaypoint;

  /// Toucher d'un point : la clé est rendue et le toucher **s'arrête là** — ni
  /// sélection de tracé, ni masse, ni [onMapTapped].
  final ValueChanged<String>? onWaypointTapped;

  /// Bornes kilométriques déjà calculées — voir [computePdlKmMarkers].
  final List<PdlKmMarker> kmMarkers;

  /// Marqueurs Flutter posés sur la carte (une pastille, une goutte) — voir
  /// [PdlMapMarker]. Au-dessus des bornes kilométriques, sous les
  /// [overlays]. Pour quelques points (une quinzaine) : chacun est un widget
  /// replacé à chaque mouvement de caméra.
  final List<PdlMapMarker> markers;

  /// Toucher d'un marqueur : son id. Sans lui, les marqueurs ne sont que des
  /// images et laissent passer les gestes à la carte.
  final ValueChanged<String>? onMarkerTapped;

  /// Toucher un tracé de rôle `climb` ou `climbSelected` (le liseré d'une
  /// montée, docs/LEDGER_*.md MOB-264) : son id est rendu et le toucher
  /// **s'arrête là**, après les points de parcours — ni réticule, ni
  /// sélection. Le liseré passe sous le tracé : on lit tous les tracés sous le
  /// doigt, pas le seul premier.
  final ValueChanged<String>? onHighlightTapped;

  /// Avant [onMarkerTapped], amener le marqueur touché dans la moitié haute
  /// de la carte : la feuille de détail qu'ouvre le plein écran couvre le bas,
  /// et une pastille du bas restait cachée dessous (ledger `MOB-175`).
  final bool revealTappedMarker;

  /// Le réticule posé sur la carte (un point, à la couleur primaire), ou
  /// `null` pour aucun. La forme déclarative de
  /// [PdlMapController.setCursor] : seul un changement de valeur le déplace,
  /// et `null` ne touche pas au réticule qu'un contrôleur externe pilote déjà
  /// (la fiche parcours le promène au doigt sur le profil).
  final PdlMapPoint? cursor;

  final PdlMapPoint? start;
  final PdlMapPoint? end;

  /// L'ombrage du relief, ou `null` pour aucun. La source vient de
  /// `ConfigDto.terrain` via l'écran — **aucune URL n'est écrite ici**, pas plus
  /// que pour le fond de carte.
  final PdlHillshade? hillshade;

  /// Les courbes de niveau, ou `null` pour aucune. La source vient de
  /// `ConfigDto.contours` via l'écran, comme [hillshade].
  final PdlContours? contours;

  /// Où la carte s'ouvre avant toute donnée (`ConfigDto.defaultCenter`).
  final PdlMapPoint? initialCenter;
  final double initialZoom;

  /// La boîte sur laquelle cadrer dès que le style est chargé. Pour une liste
  /// elle vient de `GET …/routes/bounds` ; pour un tracé unique,
  /// [PdlMapBox.ofTracks] la calcule localement.
  final PdlMapBox? fitBox;
  final EdgeInsets fitPadding;

  final String? selectedTrackId;
  final ValueChanged<String?>? onTrackSelected;

  /// Tap sur la carte, en coordonnées **géographiques** `(lon, lat)`.
  ///
  /// Distinct de [onTrackSelected], qui rend l'identité d'un tracé touché :
  /// ici c'est la position brute, dont l'appelant fait ce qu'il veut — la
  /// fiche parcours en dérive la distance cumulée du réticule.
  final void Function(double lon, double lat)? onMapTapped;

  /// Un toucher que rien ne prend : ni marqueur, ni point de parcours, ni tracé
  /// à sélectionner ([selectsTrack]). Une carte encastrée, qui ne se manipule
  /// pas, y ouvre son plein écran (docs/LEDGER_*.md MOB-227). Posé, il
  /// remplace la désélection d'un toucher à côté des tracés.
  final VoidCallback? onUnclaimedTap;

  /// Vrai si toucher le tracé [id] change la sélection : [onTrackSelected] est
  /// posé, et [id] n'est pas déjà le tracé sélectionné.
  @visibleForTesting
  bool selectsTrack(String? id) =>
      onTrackSelected != null && id != null && id != selectedTrackId;

  /// Tap sur la couche de masse, avec les **propriétés brutes** de l'entité de
  /// tuile touchée — ou `null` quand le doigt tombe à côté.
  ///
  /// Une `Map`, pas un DTO : `core/pdl` n'en connaît aucun. Les clés sont
  /// celles que le backend encode dans la tuile (`slug`, `name`, `team_slug`,
  /// `distance`, `elevation_gain`).
  final ValueChanged<Map<String, Object?>?>? onMassFeatureTapped;

  /// Appelé quand la caméra se stabilise, avec la région visible — de quoi
  /// alimenter « Rechercher dans cette zone ».
  final ValueChanged<PdlMapBox>? onCameraIdle;

  /// La carte se laisse-t-elle déplacer et zoomer ?
  ///
  /// `false` pour une carte **encastrée dans une liste qui défile** : le pan y
  /// dispute le doigt au défilement de la page, et le geste finit à moitié dans
  /// l'un, à moitié dans l'autre. Le tap n'est pas concerné — ce n'est pas un
  /// geste de caméra — donc une carte non interactive reste sélectionnable.
  final bool interactive;

  /// Réglage fin des mouvements permis (déplacer, zoomer, tourner, incliner),
  /// quand [interactive] est trop grossier. Il l'emporte sur lui. Réservé à
  /// `core/pdl` et aux rares écrans qui importent déjà MapLibre : le
  /// vocabulaire courant est [interactive].
  final MapMovements? movements;

  /// Surcouches posées **dans** le contexte de la carte : boutons, pilules,
  /// carte flottante. Elles arrivent après la couche de marqueurs, donc
  /// au-dessus.
  final List<Widget> overlays;

  /// Où vont les erreurs de MapLibre (style, rendu, glyphes, sprite), en
  /// clair : « style: … ». `main.dart` le branche sur `AppLog`, que
  /// `core/pdl` ne peut pas importer (il tire `api/generated`).
  ///
  /// Sans lui, `maplibre_native` ne fait qu'un `debugPrint` que rien
  /// n'écoute : une carte restée vide (fond du style seul, sans tuiles ni
  /// tracé ni cadrage, docs/LEDGER_*.md MOB-198) ne laissait aucune trace dans
  /// le journal joint à un signalement.
  static void Function(String message)? errorSink;

  /// Remet un échec de dessin de la carte (couche, repère non posé) à
  /// [errorSink], ou à `debugPrint` sans lui.
  static void reportFailure(String message) {
    final void Function(String)? sink = errorSink;
    if (sink == null) {
      debugPrint('PdlMap: $message');
    } else {
      sink(message);
    }
  }

  /// Remet une erreur de MapLibre à [errorSink], ou à `debugPrint` sans lui.
  @visibleForTesting
  static void reportError(MapEventError event) {
    final String message = '${event.kind.name}: ${event.message}';
    final void Function(String)? sink = errorSink;
    if (sink == null) {
      debugPrint('PdlMap: $message');
    } else {
      sink(message);
    }
  }

  /// Où vont les jalons de la carte, au niveau info : le rendu mis en pause
  /// ou repris, le style chargé, le premier repos. `main.dart` le branche sur
  /// `AppLog`, source `map`.
  ///
  /// Une carte figée sur le fond de son style (docs/LEDGER_*.md MOB-198)
  /// laisse alors une signature lisible : « style chargé » sans « premier
  /// repos » dit que l'`idle` n'est jamais venu, « rendu en pause » sans
  /// « rendu repris » que le moteur s'est arrêté de dessiner.
  static void Function(String message)? traceSink;

  /// Remet un message du journal du moteur natif (`MapLibreLog.onMessage`) :
  /// erreurs et avertissements à [errorSink] (ou `debugPrint`), les messages
  /// d'information jetés — ils pousseraient hors du journal de l'app ce qui
  /// précède une carte vide. `main.dart` le passe à `MapLibreLog.onMessage`.
  static void reportLog(MapLogMessage log) {
    if (log.severity == MapLogSeverity.info) return;
    final String message = '${log.category.name}: ${log.message}';
    final void Function(String)? sink = errorSink;
    if (sink == null) {
      debugPrint('PdlMap: $message');
    } else {
      sink(message);
    }
  }

  /// Remet un jalon à [traceSink] ; rien sans lui.
  @visibleForTesting
  static void trace(String message) => traceSink?.call(message);

  /// Remet une pause ou une reprise du rendu à [traceSink].
  @visibleForTesting
  static void reportRendering(MapEventRenderingChanged event) =>
      trace(event.paused ? 'rendu en pause' : 'rendu repris');

  @override
  State<PdlMap> createState() => _PdlMapState();
}

class _PdlMapState extends State<PdlMap> {
  PdlMapController? _owned;
  PdlMapBox? _fittedBox;

  /// La marge avec laquelle [_fittedBox] a été cadrée. Une feuille qui change
  /// de cran ne change pas la boîte visée, seulement la place qu'elle laisse :
  /// sans ce second témoin, le cadrage resterait celui du cran précédent.
  EdgeInsets? _fittedPadding;

  /// La largeur avec laquelle [_fittedBox] a été cadrée : tourner le téléphone
  /// la change, et le tracé cadré en portrait sortirait de la vue en paysage.
  /// La hauteur seule ne compte pas (un clavier, un en-tête qui se replie) :
  /// recadrer là ramènerait la caméra après un geste.
  double? _fittedWidth;

  /// La largeur vient de changer et la place du bas n'est pas encore remesurée :
  /// un cadrage demandé entre-temps (un `idle` de la carte) prendrait celle de
  /// l'ancienne orientation, le sud du tracé sous le tiroir (MOB-230).
  int _pendingResizes = 0;

  /// La carte a changé de taille depuis le dernier repos. Les bornes et les
  /// pastilles se projettent à chaque mouvement de la caméra ; un changement
  /// de taille n'en est pas un, et elles resteraient là où l'ancienne vue les
  /// mettait (docs/LEDGER_*.md MOB-130).
  bool _resized = false;

  String? _appliedStyleUrl;

  /// Mémo de la boîte des tracés : le calcul parcourt tous les sommets, et
  /// `didUpdateWidget` passe à chaque image.
  List<PdlMapTrack>? _boxedTracks;
  PdlMapBox? _tracksBox;

  /// La dernière taille allouée à la carte, relevée par le `LayoutBuilder` de
  /// [build]. On ne peut **pas** lire `context.size` depuis `didUpdateWidget` :
  /// le framework est alors en phase de construction et lève « Cannot get size
  /// during build ».
  Size? _lastSize;

  /// Vrai dès le premier `idle` — de caméra ou de tuiles : la vue native a
  /// rendu au moins une image, donc elle a une taille, la seule condition sous
  /// laquelle le cadrage fait réellement quelque chose. Voir [_settle] pour
  /// pourquoi il en faut deux.
  bool _settled = false;

  /// La taille relevée du crédit ⓘ, déplié ou non : déplié, il recouvre un pan
  /// de carte, que les marqueurs évitent.
  Size _creditSize = Size.zero;

  void _setCreditSize(Size size) {
    if (!mounted || _creditSize == size) return;
    setState(() => _creditSize = size);
  }

  PdlMapController get _controller =>
      widget.controller ?? (_owned ??= PdlMapController());

  @override
  void initState() {
    super.initState();
    _appliedStyleUrl = widget.styleUrl;
    // Avant le style : le contrôleur pose la source du réticule à l'attache,
    // avec la position qu'il connaît alors.
    if (widget.cursor != null) _controller.setCursor(widget.cursor);
  }

  @override
  void dispose() {
    _owned?.dispose();
    super.dispose();
  }

  Brightness? _injectedBrightness;
  MapTone? _injectedTone;

  MapTone get _tone => widget.tone;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Les couleurs de la carte (anneau, étiquettes) ne sont lues qu'au
    // chargement du style : un changement de thème, ou de ton du fond, sur la
    // même URL garderait les anciennes.
    final Brightness brightness = Theme.of(context).brightness;
    final MapTone tone = _tone;
    if ((_injectedBrightness != null && _injectedBrightness != brightness) ||
        (_injectedTone != null && _injectedTone != tone)) {
      _injectColors();
      _controller.refreshMarkers();
    }
    _injectedBrightness = brightness;
    _injectedTone = tone;
  }

  void _injectColors() {
    final PdlColors c = context.pdl;
    final MapTone tone = _tone;
    final MapPalette palette = MapPalette.of(tone);
    _injectedTone = tone;
    _controller.setTone(tone);
    // Départ, arrivée, réticule et chevrons sont posés sur la carte : palette
    // du fond, anneau à la couleur du liseré. Les étiquettes sont de
    // l'interface : jetons du thème.
    _controller.setMarkerColors(
      start: palette.start,
      end: palette.end,
      waypointRing: c.mapWaypointRing,
      labelBackground: c.overlaySolid,
      labelText: c.text,
      labelStyle: context.pdlText.xs.copyWith(fontWeight: FontWeight.w500),
      stroke: palette.casing,
      cursor: palette.cursor,
      arrow: palette.arrowFill,
      arrowRim: palette.arrowRim,
    );
  }

  @override
  void didUpdateWidget(PdlMap oldWidget) {
    super.didUpdateWidget(oldWidget);

    if (widget.tone != oldWidget.tone) {
      _injectColors();
      _controller.refreshMarkers();
    }

    // Changer de fond de carte **efface toutes les couches** : la carte charge
    // le nouveau style que `build` lui passe, et `onStyleLoaded` les repose.
    if (widget.styleUrl != _appliedStyleUrl) {
      _appliedStyleUrl = widget.styleUrl;
      _fittedBox = null;
      _controller.detachStyle();
    }

    // Comparaison **de valeur**, pas d'identité : les écrans reconstruisent
    // ces listes à chaque `build`, et reposer les couches à chaque image
    // faisait scintiller la carte et bousculait la caméra.
    if (!listEquals(widget.tracks, oldWidget.tracks) ||
        !listEquals(widget.waypoints, oldWidget.waypoints) ||
        widget.start != oldWidget.start ||
        widget.end != oldWidget.end) {
      _pushContent();
    }
    if (widget.hillshade != oldWidget.hillshade) {
      _controller.setHillshade(widget.hillshade);
    }
    if (widget.contours != oldWidget.contours) {
      _controller.setContours(widget.contours);
    }
    if (widget.selectedTrackId != oldWidget.selectedTrackId) {
      _controller.select(widget.selectedTrackId);
    }
    if (widget.cursor != oldWidget.cursor) {
      _controller.setCursor(widget.cursor);
    }
    // `setMassTiles` ignore une URL et un style inchangés : c'est ce qui rend cet appel
    // sûr à chaque `didUpdateWidget`, alors qu'un remplacement de source
    // viderait le cache de tuiles à chaque image.
    _pushMassTiles();
    _fit();
    // Dans ce même passage synchrone, après `_fit` : le `moveCamera` du cadrage
    // doit partir **avant** le recentrage sur le point.
    if (widget.focusedWaypoint != oldWidget.focusedWaypoint) {
      _applyFocus(widget.focusedWaypoint);
    }
  }

  /// Allume le point, puis déplace la caméra si le choix vient d'ailleurs que de
  /// la carte.
  void _applyFocus(PdlWaypointFocus? focus) {
    _controller.setWaypointFocus(focus?.key);
    if (focus == null || focus.move == PdlWaypointMove.none) return;
    final bool animate = !PdlMotion.reducedOf(context);
    _controller.revealWaypoint(
      focus.key,
      onlyIfHidden: focus.move == PdlWaypointMove.ifHidden,
      focus: pdlFocusFor(_padding(), _lastSize),
      animate: animate,
    );
    if (focus.move == PdlWaypointMove.center) {
      // Une vignette dans une page qui défile (étape, sortie) : la ramener à
      // l'écran. Sans `Scrollable` (fiche parcours), rien.
      if (Scrollable.maybeOf(context) != null) {
        Scrollable.ensureVisible(
          context,
          alignment: 0.5,
          duration: animate ? PdlMotion.mapFocus : Duration.zero,
        );
      }
    }
  }

  void _pushMassTiles() {
    _controller.setMassTiles(widget.massTileUrl, style: widget.massStyle);
  }

  void _pushContent() {
    _controller.setContent(
      tracks: widget.tracks,
      waypoints: widget.waypoints,
      start: widget.start,
      end: widget.end,
    );
  }

  /// La boîte à cadrer : celle qu'impose l'appelant, ou à défaut celle des
  /// tracés.
  ///
  /// Le repli sur les tracés doit être **réévalué à chaque mise à jour**, et
  /// pas seulement au chargement du style : sur la fiche d'une sortie, les
  /// géométries des parcours arrivent d'un provider asynchrone, donc *après*
  /// `onStyleLoaded`. Ne cadrer qu'une fois y laissait la carte sur le
  /// centre par défaut, la France entière, avec le tracé quelque part dedans.
  /// Le repli couvre aussi le départ, l'arrivée et les points de passage : sur
  /// une sortie dont les géométries n'arrivent pas (parcours privé, appel
  /// groupé en échec), cadrer sur les deux lieux vaut infiniment mieux que de
  /// rester sur le centre par défaut — la France entière.
  PdlMapBox? get _targetBox {
    final PdlMapBox? explicit = widget.fitBox;
    if (explicit != null) return explicit;
    if (!identical(_boxedTracks, widget.tracks)) {
      _boxedTracks = widget.tracks;
      _tracksBox = PdlMapBox.ofTracks(widget.tracks);
    }
    final PdlMapBox? points = PdlMapBox.ofPoints(<PdlMapPoint>[
      ?widget.start,
      ?widget.end,
    ]);
    final PdlMapBox? tracks = _tracksBox;
    if (tracks == null) return points;
    return points == null ? tracks : tracks.union(points);
  }

  /// Cadre sur la boîte visée — **jamais avant le premier [MapEventIdle]**.
  ///
  /// `onStyleLoaded` ne dit que « le style est là » : la vue native peut
  /// n'avoir aucune taille utile à cet instant, et `fitBounds` s'y exécute
  /// alors sans erreur *et sans effet* — la caméra reste sur `initCenter`, ou
  /// pire, se cale sur une hauteur utile nulle une fois les 50 px de marge
  /// retirés de chaque côté, et part au zoom minimal. Rien ne le signale. C'est
  /// exactement ce qui rendait le cadrage « capricieux » : il marchait ou non
  /// selon qui gagnait la course entre le style, la mise en page et la donnée.
  ///
  /// `MapEventIdle` est le seul signal qui garantisse le contraire — il veut
  /// dire « toutes les tuiles demandées sont chargées, plus aucune transition
  /// en cours », donc la vue a été rendue, donc elle a une taille. Le cadrage
  /// demandé avant est simplement mémorisé et rejoué là. Pas de boucle, pas de
  /// `Future.delayed` : un seul point de déclenchement, déterministe.
  Future<void> _fit() async {
    if (!mounted) return;
    final PdlMapBox? box = _targetBox;
    if (box == null) return;
    // Sans la place du bas : un tiroir qu'on ouvre ne recadre pas la carte.
    final EdgeInsets padding = _padding();
    if (box == _fittedBox &&
        padding == _fittedPadding &&
        _lastSize?.width == _fittedWidth) {
      return;
    }
    if (_pendingResizes > 0) return;
    // Pas encore prêt : `_fittedBox` reste tel quel, et le premier `idle`
    // rejouera ce même calcul.
    final Size? size = _lastSize;
    if (size == null || !_settled || !_controller.isStyleReady) return;
    // Sur iOS, le premier `CameraIdle` part **avant** que la vue native ait sa
    // taille : sa région visible n'est qu'un point. Cadrer à cet instant règle
    // bien le zoom, mais le centre retombe sur `initCenter` — la France au
    // zoom d'un parcours, sans le tracé — et le cadrage passait pour fait, si
    // bien qu'aucun `idle` suivant ne le rejouait. On attend donc une région
    // d'étendue non nulle ; l'`idle` qui suit arrive vue mesurée. Une région
    // `null` garde l'ancien comportement : c'est celui qui marche sur Android.
    final PdlMapBox? visible = _controller.visibleBox;
    if (visible != null && visible.isPoint) return;
    // La place du bas se lit **au moment de cadrer** : le tracé s'ouvre
    // au-dessus du tiroir, de l'échelle et du crédit (docs/LEDGER_*.md MOB-230).
    final EdgeInsets fitted = pdlFitPadding(
      widget.fitPadding,
      size,
      bottomInset: PdlMapBottomInset.read(context),
    );
    if (await _controller.fitBox(box, viewSize: size, padding: fitted)) {
      _fittedBox = box;
      _fittedPadding = padding;
      _fittedWidth = size.width;
    }
  }

  /// Le marqueur au centre de la moitié haute, au zoom courant.
  void _revealMarker(Geographic point) {
    final Size? size = _lastSize;
    if (size == null || size.isEmpty) return;
    _controller.revealPoint(
      point.lon,
      point.lat,
      focus: pdlFocusFor(EdgeInsets.only(bottom: size.height / 2), size),
      animate: !PdlMotion.reducedOf(context),
    );
  }

  bool _isHighlight(String id) => widget.tracks.any(
    (PdlMapTrack t) =>
        t.id == id &&
        (t.stroke == PdlTrackStroke.climb ||
            t.stroke == PdlTrackStroke.climbSelected),
  );

  EdgeInsets _padding() => pdlFitPadding(widget.fitPadding, _lastSize);

  /// Les requêtes d'entités sont asynchrones depuis `maplibre` 0.4 : le widget
  /// a pu quitter l'arbre entre deux, d'où les `mounted`.
  Future<void> _onClick(MapEventClick event) async {
    // Un point de parcours touché gagne le toucher.
    if (widget.onWaypointTapped != null) {
      final String? waypoint = await _controller.waypointKeyAt(
        event.screenPoint,
      );
      if (!mounted) return;
      if (waypoint != null) {
        widget.onWaypointTapped?.call(waypoint);
        return;
      }
    }
    // Une seule série de sondes : quand les liserés sont interrogés, le tracé
    // touché est le premier des identifiants rendus (c'est ce que
    // `trackIdAt` rendrait, sur les mêmes sondes).
    List<String>? hitIds;
    if (widget.onHighlightTapped != null) {
      hitIds = await _controller.trackIdsAt(event.screenPoint);
      if (!mounted) return;
      for (final String id in hitIds) {
        if (_isHighlight(id)) {
          widget.onHighlightTapped!(id);
          return;
        }
      }
    }
    widget.onMapTapped?.call(event.point.lon, event.point.lat);
    final String? id = hitIds != null
        ? (hitIds.isEmpty ? null : hitIds.first)
        : await _controller.trackIdAt(event.screenPoint);
    if (!mounted) return;
    final VoidCallback? onUnclaimedTap = widget.onUnclaimedTap;
    if (onUnclaimedTap != null && !widget.selectsTrack(id)) {
      onUnclaimedTap();
      return;
    }
    if (id != null || _controller.selectedTrackId != null) {
      widget.onTrackSelected?.call(id);
      if (widget.selectedTrackId == null) _controller.select(id);
    }
    // La masse est interrogée **après** les tracés GeoJSON : sur un écran
    // qui affiche les deux, le tracé posé au premier plan gagne le tap,
    // comme il gagne le dessin.
    if (widget.onMassFeatureTapped != null && id == null) {
      final Map<String, Object?>? feature = await _controller.massFeatureAt(
        event.screenPoint,
      );
      if (!mounted) return;
      widget.onMassFeatureTapped?.call(feature);
    }
  }

  void _onCameraMoveEnd(MapEventCameraMoveEnd event) {
    final PdlMapBox? box = _controller.visibleBox;
    if (box != null) widget.onCameraIdle?.call(box);
    _settle();
  }

  /// La carte a rendu au moins une image : elle est mesurable, on étalonne
  /// l'échelle une fois puis on rejoue le cadrage mémorisé.
  ///
  /// **Deux événements y mènent, et il en faut bien deux.** Sous `maplibre`
  /// 0.3, `MapEventIdle` (« plus une tuile en vol ») n'était *jamais* émis par
  /// le SDK Android : la carte n'y produisait que la fin de mouvement de
  /// caméra. N'attendre que le premier laissait le cadrage mort-né sur
  /// Android — la carte restait sur `initialCenter` au zoom 5, la France
  /// entière, quelle que soit l'emprise servie par le backend. Le moteur unique
  /// de 0.4 émet les deux partout, mais rien ne coûte de garder les deux
  /// entrées : la première arrivée gagne.
  ///
  /// Les `idle` suivants ne coûtent rien : [_fit] sort aussitôt quand la boîte
  /// et la marge sont déjà celles en place — c'est aussi ce qui empêche un
  /// recadrage de ramener la caméra après un geste de l'utilisateur.
  void _settle() {
    if (!_settled) {
      _settled = true;
      final Size? size = _lastSize;
      if (size != null) _controller.calibrate(size);
      PdlMap.trace(
        size == null
            ? 'premier repos, taille inconnue'
            : 'premier repos, '
                  '${size.width.round()}×${size.height.round()}',
      );
    }
    if (_resized && mounted) setState(() => _resized = false);
    _fit();
  }

  Future<void> _onStyleLoaded(StyleController style) async {
    PdlMap.trace('style chargé : ${widget.styleUrl}');
    _injectColors();
    _controller.select(widget.selectedTrackId);
    // Avant `attachStyle` : le contrôleur repose *toutes* les couches à
    // l'attache, et l'ombrage comme la masse doivent être connus à ce
    // moment-là pour sortir sous les tracés plutôt qu'au-dessus.
    await _controller.setHillshade(widget.hillshade);
    if (!mounted) return;
    await _controller.setContours(widget.contours);
    if (!mounted) return;
    _pushMassTiles();
    await _controller.setContent(
      tracks: widget.tracks,
      waypoints: widget.waypoints,
      start: widget.start,
      end: widget.end,
    );
    if (!mounted) return;
    await _controller.attachStyle(style);
    if (!mounted) return;
    // Un changement de fond repose les couches : le halo repart du point voulu.
    final PdlWaypointFocus? focus = widget.focusedWaypoint;
    if (focus != null) await _controller.setWaypointFocus(focus.key);
    if (!mounted) return;
    // **Le premier cadrage part d'ici** : c'est le premier moment où la vue
    // native a une taille et un style. Plus de `Future.delayed`. Les suivants
    // partent de `didUpdateWidget`, quand la donnée arrive.
    await _fit();
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        // Relevé ici parce que `context.size` est interdit pendant un build,
        // et que c'est justement là que `_fit` s'exécute.
        if (constraints.hasBoundedWidth && constraints.hasBoundedHeight) {
          final Size? before = _lastSize;
          _lastSize = constraints.biggest;
          if (before != null && before != _lastSize) {
            _resized = true;
            if (before.width != _lastSize!.width) {
              // Deux images : le tiroir du bas, mesuré à la fin de celle-ci,
              // n'a pas la même hauteur à l'horizontale, et n'est publié qu'à
              // la suivante.
              _pendingResizes++;
              WidgetsBinding.instance.addPostFrameCallback((_) {
                WidgetsBinding.instance
                  ..addPostFrameCallback((_) {
                    _pendingResizes--;
                    _fit();
                  })
                  ..scheduleFrame();
              });
            }
          }
        }
        return _buildMap(context);
      },
    );
  }

  Widget _buildMap(BuildContext context) {
    final PdlMapPoint? center = widget.initialCenter;

    return MapLibreMap(
      options: MapOptions(
        // Un nouveau style passé ici remplace le fond, et efface les couches.
        style: MapStyle.url(widget.styleUrl),
        initCamera: CameraUpdate.position(
          center: center == null
              ? null
              : Geographic(lon: center.lon, lat: center.lat),
          zoom: widget.initialZoom,
        ),
        movements:
            widget.movements ??
            (widget.interactive
                ? const MapMovements()
                : const MapMovements.none()),
      ),
      onMapCreated: _controller.attachMap,
      onStyleLoaded: _onStyleLoaded,
      onClick: _onClick,
      onCameraMoveEnd: _onCameraMoveEnd,
      onIdle: (_) => _settle(),
      onError: PdlMap.reportError,
      onRenderingChanged: PdlMap.reportRendering,
      children: <Widget>[
        if (widget.kmMarkers.isNotEmpty)
          // Reconstruite à chaque mouvement de la caméra : les bornes qui se
          // toucheraient à l'écran cèdent la place, sans quitter le tracé.
          Builder(
            builder: (BuildContext context) => WidgetLayer(
              markers: <Marker>[
                for (final PdlKmMarker m in _roomyKmMarkers(
                  context,
                  widget.kmMarkers,
                ))
                  Marker(
                    point: Geographic(lon: m.lon, lat: m.lat),
                    size: _kmBadgeSize,
                    child: _KmBadge(label: m.label),
                  ),
              ],
            ),
          ),
        if (widget.markers.isNotEmpty)
          // Une couche à part des bornes : celle-ci reçoit les touchers
          // (`allowInteraction`), les bornes, elles, laissent tout passer.
          // Hors des marqueurs, le pan va toujours à la carte. Reconstruite
          // à chaque mouvement de la caméra, comme `WidgetLayer` : les
          // marqueurs qui se recouvriraient à l'écran s'y écartent, ceux qui
          // ont un rang y cèdent la place ([layoutMarkerBoxes]).
          Builder(
            builder: (BuildContext context) {
              final List<Geographic?> points = _layoutMarkerPoints(
                context,
                widget.markers,
                view: _lastSize,
                avoid: <PdlMapPoint>[?widget.start, ?widget.end],
                hasScale: widget.scale != null,
                creditSize: _creditSize,
              );
              return WidgetLayer(
                allowInteraction: widget.onMarkerTapped != null,
                markers: <Marker>[
                  for (final (int i, PdlMapMarker m) in widget.markers.indexed)
                    if (points[i] case final Geographic point)
                      Marker(
                        point: point,
                        size: m.targetSize,
                        alignment: m.alignment,
                        // Le marqueur reste droit quand la carte tourne : son
                        // contenu reçoit le cap, pour qu'une direction absolue
                        // (une flèche de vent) le retranche.
                        child: Builder(
                          builder: (BuildContext context) => PdlMapBearing(
                            bearing:
                                CameraPosition.maybeOf(context)?.bearing ?? 0,
                            child: PdlMapMarkerTarget(
                              marker: m,
                              onTap: widget.onMarkerTapped == null
                                  ? null
                                  : () {
                                      // Une pastille de montée cadre déjà la
                                      // montée : pas de second mouvement.
                                      if (widget.revealTappedMarker &&
                                          !m.id.startsWith('climb:')) {
                                        _revealMarker(point);
                                      }
                                      widget.onMarkerTapped!(m.id);
                                    },
                            ),
                          ),
                        ),
                      ),
                ],
              );
            },
          ),
        ...widget.overlays,
        if (widget.scale case final PdlMapScale scale)
          PdlMapScaleBar(scale: scale),
        // En dernier : le crédit se lit par-dessus les voiles et les commandes
        // que l'écran ajoute, jamais dessous.
        PdlMapAttribution(credit: widget.credit, onSize: _setCreditSize),
      ],
    );
  }
}

/// La part d'un axe que ses deux marges peuvent prendre, voir [pdlFitPadding].
const double _kMaxPaddingRatio = 0.8;

/// La marge du cadrage : celle demandée ([padding]), [bottomInset] ajouté en
/// bas, ramenée à ce qu'une carte de taille [view] peut réellement offrir.
///
/// [bottomInset] (ce qui occupe le bas, `PdlMapBottomInset`) s'**ajoute** : la
/// ligne de l'échelle et du crédit se pose au-dessus de lui, et le tracé
/// au-dessus d'elle.
///
/// Une marge plus grande que la carte laisse une zone utile nulle, et
/// `fitBounds` répond alors par le zoom minimal — la planète pour montrer un
/// parcours. Le plafond porte donc sur **la somme** des deux marges d'un axe,
/// et non sur chacune : une fiche parcours qui réserve la moitié basse de sa
/// carte à une feuille est légitime, 50 px de chaque côté sur une carte de
/// 260 px de haut ne l'est pas. Au-delà, les deux marges de l'axe sont
/// réduites dans la même proportion, ce qui préserve leur asymétrie — c'est
/// elle qui décale le tracé au-dessus de la feuille.
@visibleForTesting
EdgeInsets pdlFitPadding(
  EdgeInsets padding,
  Size? view, {
  double bottomInset = 0,
}) {
  final EdgeInsets p = padding + EdgeInsets.only(bottom: bottomInset);
  if (view == null || view.isEmpty) return p;
  double shrink(double total, double extent) {
    final double max = extent * _kMaxPaddingRatio;
    return total <= max || total <= 0 ? 1 : max / total;
  }

  final double h = shrink(p.horizontal, view.width);
  final double v = shrink(p.vertical, view.height);
  return EdgeInsets.fromLTRB(p.left * h, p.top * v, p.right * h, p.bottom * v);
}

const Size _kmBadgeSize = Size(30, 30);

/// Les bornes qui ont la place à ce zoom. Toutes hors d'une carte prête.
List<PdlKmMarker> _roomyKmMarkers(
  BuildContext context,
  List<PdlKmMarker> markers,
) {
  final MapController? controller = MapController.maybeOf(context);
  // Lu pour se reconstruire à chaque mouvement de la caméra
  final CameraPosition? camera = CameraPosition.maybeOf(context);
  if (controller == null || camera == null || markers.length < 2) {
    return markers;
  }
  final List<Offset> screen = controller.toScreenLocations(<Geographic>[
    for (final PdlKmMarker m in markers) Geographic(lon: m.lon, lat: m.lat),
  ]);
  final List<Offset?> layout = layoutMarkerBoxes(
    <Rect>[
      for (final Offset at in screen)
        Rect.fromCenter(
          center: at,
          width: _kmBadgeSize.width,
          height: _kmBadgeSize.height,
        ),
    ],
    <int?>[for (final PdlKmMarker m in markers) m.rank],
    clearance: pdlMarkerGap,
  );
  return <PdlKmMarker>[
    for (int i = 0; i < markers.length; i++)
      if (layout[i] != null) markers[i],
  ];
}

/// Borne kilométrique — pastille **opaque**, jamais du texte nu sur la tuile.
class _KmBadge extends StatelessWidget {
  const _KmBadge({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: c.overlaySolid,
        shape: BoxShape.circle,
        border: Border.all(color: c.border, width: 1.5),
      ),
      child: Center(
        child: Text(
          label,
          textAlign: TextAlign.center,
          style: context.pdlText.mono.copyWith(color: c.text),
        ),
      ),
    );
  }
}

/// La place que la carte laisse à ses marqueurs (ledger `MOB-201`) : ses bords,
/// la zone sûre et ce qui occupe le bas ([PdlMapBottomInset]), les commandes du
/// hero ([PdlMapObstacles]), le crédit ⓘ et l'échelle, et les points de
/// départ et d'arrivée ([avoid], à l'écran).
///
/// Le crédit replié et l'échelle sont comptés à leur plus grande taille, rendus
/// ou non : le premier n'apparaît qu'au chargement du style, la seconde change
/// de longueur à chaque zoom, et les pastilles ne doivent pas sauter avec eux.
/// Le crédit déplié ([creditSize], mesuré) s'ajoute comme un panneau ouvert.
@visibleForTesting
PdlMarkerSpace pdlMarkerSpaceOf(
  BuildContext context,
  Size view, {
  required List<Offset> avoid,
  required bool hasScale,
  Size creditSize = Size.zero,
}) {
  final EdgeInsets safe = MediaQuery.paddingOf(context);
  final EdgeInsets edges = safe.copyWith(
    bottom: math.max(safe.bottom, PdlMapBottomInset.of(context)),
  );
  final EdgeInsets row =
      edges + const EdgeInsets.all(PdlMapBottomInset.rowPadding);
  final List<PdlMapObstacle> obstacles = <PdlMapObstacle>[
    ...PdlMapObstacles.of(context),
    PdlMapObstacle(
      alignment: Alignment.bottomRight,
      margin: row,
      size: const Size.square(PdlMapBottomInset.creditExtent),
    ),
    if (creditSize.width > PdlMapBottomInset.creditExtent)
      PdlMapObstacle(
        alignment: Alignment.bottomRight,
        margin: row,
        size: creditSize,
        covers: true,
      ),
    if (hasScale)
      PdlMapObstacle(
        alignment: Alignment.bottomLeft,
        margin: row,
        size: const Size(
          PdlMapScaleBar.defaultMaxWidth,
          PdlMapBottomInset.creditExtent,
        ),
      ),
  ];
  return PdlMarkerSpace(
    view: view,
    insets: edges + const EdgeInsets.all(pdlMarkerGap),
    obstacles: <Rect>[
      for (final PdlMapObstacle o in obstacles)
        if (!o.covers) o.rectIn(view),
      for (final Offset at in avoid)
        Rect.fromCircle(center: at, radius: PdlMapController.endpointExtent),
    ],
    covers: <Rect>[
      for (final PdlMapObstacle o in obstacles)
        if (o.covers) o.rectIn(view),
    ],
  );
}

/// Où poser chaque marqueur à ce zoom : son point, celui où
/// [layoutMarkerBoxes] le déplace — ramené en coordonnées, que `WidgetLayer`
/// reprojette —, ou `null` s'il cède sa place. Hors d'une carte prête, les
/// points tels quels.
List<Geographic?> _layoutMarkerPoints(
  BuildContext context,
  List<PdlMapMarker> markers, {
  required Size? view,
  required List<PdlMapPoint> avoid,
  required bool hasScale,
  required Size creditSize,
}) {
  final List<Geographic?> points = <Geographic?>[
    for (final PdlMapMarker m in markers) Geographic(lon: m.lon, lat: m.lat),
  ];
  final MapController? controller = MapController.maybeOf(context);
  // Lu pour se reconstruire à chaque mouvement de la caméra
  final CameraPosition? camera = CameraPosition.maybeOf(context);
  if (controller == null || camera == null) return points;
  final List<Offset> projected = controller.toScreenLocations(<Geographic>[
    ...points.cast<Geographic>(),
    for (final PdlMapPoint p in avoid) Geographic(lon: p.lon, lat: p.lat),
  ]);
  final List<Offset> screen = projected.sublist(0, markers.length);
  final List<Offset?> shifts = layoutMarkerBoxes(
    <Rect>[
      for (final (int i, PdlMapMarker m) in markers.indexed)
        pdlMarkerBox(m, screen[i]),
    ],
    <int?>[for (final PdlMapMarker m in markers) m.rank],
    points: screen,
    space: view == null
        ? null
        : pdlMarkerSpaceOf(
            context,
            view,
            avoid: projected.sublist(markers.length),
            hasScale: hasScale,
            creditSize: creditSize,
          ),
  );
  final List<int> moved = <int>[
    for (int i = 0; i < shifts.length; i++)
      if (shifts[i] != null && shifts[i] != Offset.zero) i,
  ];
  for (int i = 0; i < shifts.length; i++) {
    if (shifts[i] == null) points[i] = null;
  }
  if (moved.isEmpty) return points;
  final List<Geographic> shifted = controller.toLngLats(<Offset>[
    for (final int i in moved) screen[i] + shifts[i]!,
  ]);
  for (int k = 0; k < moved.length; k++) {
    points[moved[k]] = shifted[k];
  }
  return points;
}
