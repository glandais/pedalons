import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../widgets/authenticated_image.dart';
import 'pdl_skeleton.dart';

/// La boîte la plus large (largeur / hauteur) que la carte remplit autour du
/// tracé entier : `MapThumbnailRenderer.MAX_RATIO` côté serveur,
/// `MAX_MAP_RATIO` sur le site.
const double kMaxMapRatio = 3.5;

/// Ce que couvre la boîte du jour posée sur un bandeau (56 de large à 16 du
/// bord, et un peu d'air), et autant à droite pour la pastille.
const double _overlaySide = 80;
const double _overlayTop = 96;

/// Les tailles demandées au serveur, pour que deux boîtes voisines partagent
/// la même image en cache.
const List<int> _sizes = <int>[128, 256, 384, 512, 768, 1024, 1536, 2048, 2688];

/// Où poser l'image carrée d'une carte dans une boîte [box] (ledger
/// `MOB-226`) : aussi grande que possible avec l'emprise des tracés [extent]
/// — en fractions du côté, centrée dans l'image — entière, et jamais plus
/// petite que la boîte : aucune bande vide. Même règle que `mapFrame` du site.
///
/// [overlay] : les tracés évitent la boîte du jour. Dessous quand la boîte est
/// assez haute pour que la carte la remplisse ainsi, sinon entre les deux
/// côtés.
Rect mapPictureRect(Size box, Size extent, {bool overlay = false}) {
  final bool below =
      overlay && (box.height - _overlayTop) * kMaxMapRatio >= box.width;
  final double top = below ? _overlayTop : 0;
  final double sides = overlay && !below ? 2 * _overlaySide : 0;
  final double side = math.max(
    box.longestSide,
    math.min(
      (box.width - sides) / extent.width,
      (box.height - top) / extent.height,
    ),
  );
  return Rect.fromCenter(
    center: Offset(box.width / 2, (box.height + top) / 2),
    width: side,
    height: side,
  );
}

/// La carte d'un tracé dans la boîte que lui donne son parent : le tracé
/// entier, de la carte jusqu'aux bords. Le parent rogne aux coins arrondis.
class PdlMapPicture extends StatelessWidget {
  const PdlMapPicture({
    super.key,
    required this.imageUrl,
    required this.extent,
    required this.errorWidget,
    this.overlay = false,
  });

  /// Gabarit `{size}` de l'image carrée.
  final String imageUrl;

  /// Emprise des tracés, en fractions du côté de l'image.
  final Size extent;

  final Widget errorWidget;

  /// Une boîte du jour est posée dessus : les tracés l'évitent.
  final bool overlay;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        final Rect rect = mapPictureRect(
          constraints.biggest,
          extent,
          overlay: overlay,
        );
        final double pixels =
            rect.width * MediaQuery.devicePixelRatioOf(context);
        return Stack(
          clipBehavior: Clip.hardEdge,
          children: <Widget>[
            Positioned.fromRect(
              rect: rect,
              child: AuthenticatedImage(
                imageUrl: imageUrl,
                size: _sizes.firstWhere(
                  (int s) => s >= pixels,
                  orElse: () => _sizes.last,
                ),
                width: rect.width,
                height: rect.height,
                fit: BoxFit.cover,
                // Isolé : son scintillement ne repeint pas la carte
                // (`MOB-20`).
                placeholder: RepaintBoundary(
                  child: PdlSkeleton(width: rect.width, height: rect.height),
                ),
                errorWidget: errorWidget,
              ),
            ),
          ],
        );
      },
    );
  }
}
