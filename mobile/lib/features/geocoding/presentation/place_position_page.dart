import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:maplibre/maplibre.dart' show Geographic;
import 'package:material_ui/material_ui.dart';

import '../../../core/config/config_provider.dart';
import '../../../core/config/map_style_options.dart';
import '../../../core/pdl/pdl.dart';
import '../../../core/theme/pdl_colors.dart';
import '../../../core/theme/pdl_icons.dart';
import '../../../core/theme/pdl_tokens.dart';
import '../../../core/theme/pdl_typography.dart';

/// Zoom d'ouverture : le quartier, de quoi poser le repère à la rue près.
const double _kOpenZoom = 15;

/// Le point d'une adresse choisie, vu sur une carte : la personne le déplace
/// en faisant glisser la carte sous le repère, ou en touchant l'endroit voulu,
/// puis le confirme (ledger `MOB-291`).
///
/// **Un repère précis, ici seulement** : c'est la personne qui place son
/// propre lieu. Aucun écran public n'en montre un : une annonce n'y est qu'un
/// secteur flou ([AdLocationMap], `docs/LEDGER_*.md MOB-159`), et [hint] le dit
/// ici en toutes lettres.
///
/// Rend la position choisie, `[longitude, latitude]` dans [PlacePositionResult],
/// ou `null` si l'on revient sans confirmer. Sans carte (style indisponible),
/// la page garde le point de départ : on peut le confirmer tel quel.
class PlacePositionPage extends ConsumerStatefulWidget {
  const PlacePositionPage({
    super.key,
    required this.title,
    required this.placeName,
    required this.lat,
    required this.lon,
    required this.hint,
    required this.confirmLabel,
    this.confirmKey,
    this.pinKey,
  });

  final String title;
  final String placeName;
  final double lat;
  final double lon;

  /// Ce que la personne doit savoir avant de confirmer : comment déplacer le
  /// repère, et ce que les autres en verront.
  final String hint;
  final String confirmLabel;
  final Key? confirmKey;
  final Key? pinKey;

  @override
  ConsumerState<PlacePositionPage> createState() => _PlacePositionPageState();
}

/// Le choix confirmé.
@immutable
class PlacePositionResult {
  const PlacePositionResult({required this.lat, required this.lon});

  final double lat;
  final double lon;
}

class _PlacePositionPageState extends ConsumerState<PlacePositionPage> {
  final PdlMapController _controller = PdlMapController();
  late double _lat = widget.lat;
  late double _lon = widget.lon;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  /// Un toucher vient de fixer le point et la caméra le rejoint encore.
  bool _joining = false;

  /// Un toucher : le point passe sous le repère, au zoom en cours. La caméra
  /// se recentre, et sa fin de mouvement relira le même point.
  void _tapped(double lon, double lat) {
    _lon = lon;
    _lat = lat;
    _joining = true;
    _controller.revealPoint(lon, lat);
  }

  /// La caméra s'est arrêtée : le point est celui du centre, sous le repère.
  void _settled() {
    _joining = false;
    _readCenter();
  }

  void _readCenter() {
    final Geographic? center = _controller.map?.getCamera().center;
    if (center == null) return;
    _lon = center.lon;
    _lat = center.lat;
  }

  /// La carte peut glisser encore sur son élan : le point est celui que le
  /// repère montre à cet instant, sauf si un toucher vient de le fixer.
  void _confirm() {
    if (!_joining) _readCenter();
    Navigator.of(context).pop(PlacePositionResult(lat: _lat, lon: _lon));
  }

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final Brightness brightness = Theme.of(context).brightness;
    final ResolvedMapStyle? style = ref
        .watch(mapStyleProvider(brightness))
        .value;

    return PdlScreenScaffold(
      appBar: PdlAppBar(
        title: widget.title,
        onBack: () => Navigator.of(context).pop(),
        backSemanticLabel: 'common.back'.tr(),
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.all(PdlSpacing.section),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Text(widget.placeName, style: t.bodyStrong),
                const SizedBox(height: PdlSpacing.badgeGap),
                Text(widget.hint, style: t.sub.copyWith(color: c.textDimmed)),
              ],
            ),
          ),
          Expanded(
            child: style == null
                ? const PdlSkeleton(height: double.infinity)
                : Stack(
                    fit: StackFit.expand,
                    children: <Widget>[
                      PdlMap(
                        tone: style.tone,
                        controller: _controller,
                        styleUrl: style.url,
                        credit: servedMapCredit(style),
                        scale: servedMapScale(ref),
                        initialCenter: PdlMapPoint(lon: _lon, lat: _lat),
                        initialZoom: _kOpenZoom,
                        onMapTapped: _tapped,
                        onCameraIdle: (PdlMapBox _) => _settled(),
                      ),
                      // La pointe du repère sur le centre de la carte.
                      IgnorePointer(
                        child: Center(
                          child: Transform.translate(
                            offset: const Offset(0, -20),
                            child: Icon(
                              PdlIcons.place,
                              key: widget.pinKey,
                              size: 40,
                              color: c.primary,
                              semanticLabel: widget.placeName,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
          ),
        ],
      ),
      actionBar: PdlActionBar(
        children: <Widget>[
          PdlButton(
            key: widget.confirmKey,
            label: widget.confirmLabel,
            onPressed: _confirm,
          ),
        ],
      ),
    );
  }
}
