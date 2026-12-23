import 'package:material_ui/material_ui.dart';

import '../theme/pdl_colors.dart';
import '../theme/pdl_tokens.dart';
import '../theme/pdl_typography.dart';
import 'pdl_text_width.dart';

/// Un repère d'une [PdlColorRamp] : sa place, de 0 à 1, et son mot.
typedef PdlRampTick = ({double at, String label});

/// Une rampe de couleurs et ses repères **en mots** : la couleur ne parle
/// jamais seule (docs/LEDGER_*.md MOB-223).
///
/// Les couleurs viennent de `MapPalette`, dans les pas mêmes du tracé ; le
/// curseur [position] se pose entre 0 et 1, `null` sans curseur. `core/pdl` ne
/// traduit rien : les repères arrivent écrits.
class PdlColorRamp extends StatelessWidget {
  const PdlColorRamp({
    super.key,
    required this.colors,
    required this.ticks,
    required this.casing,
    this.position,
    this.thinTicks = false,
  });

  /// De gauche à droite, deux au moins.
  final List<Color> colors;
  final List<PdlRampTick> ticks;

  /// Le liseré du tracé (`MapPalette.casing`).
  final Color casing;
  final double? position;

  /// Pour une échelle de nombres, que ses voisins laissent deviner : retire des
  /// repères quand ils se toucheraient. Faux pour des mots, tous nécessaires.
  final bool thinTicks;

  static const Key barKey = ValueKey<String>('pdlColorRampBar');
  static const Key cursorKey = ValueKey<String>('pdlColorRampCursor');

  static const double _bar = 10;
  static const double _minGap = 4;
  static const double _cursorWidth = 4;
  static const double _cursorHeight = 16;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final TextStyle style = context.pdlText.xs.copyWith(color: c.text);
    final double? at = position;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        ExcludeSemantics(
          child: SizedBox(
            height: _cursorHeight,
            child: Stack(
              clipBehavior: Clip.none,
              alignment: Alignment.center,
              children: <Widget>[
                Container(
                  key: barKey,
                  // Un enfant non positionné de `Stack` se réduit à son
                  // contenu : la barre n'en a pas.
                  width: double.infinity,
                  height: _bar,
                  decoration: BoxDecoration(
                    borderRadius: PdlRadii.pillAll,
                    border: Border.all(color: c.borderSubtle),
                  ),
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      borderRadius: PdlRadii.pillAll,
                      border: Border.all(color: casing),
                      gradient: LinearGradient(colors: colors),
                    ),
                  ),
                ),
                if (at != null)
                  _at(
                    at,
                    centered: true,
                    child: Container(
                      key: cursorKey,
                      width: _cursorWidth,
                      height: _cursorHeight,
                      decoration: BoxDecoration(
                        color: c.text,
                        borderRadius: PdlRadii.trackAll,
                        border: Border.all(color: c.surface, width: 0.5),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
        LayoutBuilder(
          builder: (BuildContext context, BoxConstraints box) => Stack(
            children: <Widget>[
              for (final PdlRampTick tick in _fitting(
                context,
                style,
                box.maxWidth,
              ))
                _at(
                  tick.at,
                  // Les bouts restent dans la largeur de la rampe.
                  centered: tick.at > 0 && tick.at < 1,
                  child: Text(tick.label, style: style, maxLines: 1),
                ),
            ],
          ),
        ),
      ],
    );
  }

  /// Le plus de repères possible, bouts compris, sans que deux voisins se
  /// touchent : en texte agrandi, « 10 » passait sous « 20+ » (docs/LEDGER_*.md
  /// API-216). À intervalles réguliers si possible ; sinon, de gauche à droite,
  /// chaque repère qui tient (la pente en a six, un nombre qui ne se saute pas
  /// régulièrement).
  List<PdlRampTick> _fitting(
    BuildContext context,
    TextStyle style,
    double width,
  ) {
    final int last = ticks.length - 1;
    if (!thinTicks || last < 1) return ticks;
    final List<(double, double)> spans = <(double, double)>[
      for (final PdlRampTick tick in ticks)
        _span(tick.at, pdlTextWidth(context, tick.label, style), width),
    ];
    for (int step = 1; step < last; step++) {
      if (last % step != 0) continue;
      bool whole = true;
      for (int i = step; i <= last; i += step) {
        whole = whole && spans[i].$1 - spans[i - step].$2 >= _minGap;
      }
      if (whole) {
        return <PdlRampTick>[for (int i = 0; i <= last; i += step) ticks[i]];
      }
    }
    final List<PdlRampTick> kept = <PdlRampTick>[ticks.first];
    double end = spans.first.$2;
    for (int i = 1; i < last; i++) {
      if (spans[i].$1 - end < _minGap) continue;
      if (spans[last].$1 - spans[i].$2 < _minGap) break;
      kept.add(ticks[i]);
      end = spans[i].$2;
    }
    return <PdlRampTick>[...kept, ticks.last];
  }

  /// Où [_at] pose un repère large de [label] : son début et sa fin.
  static (double, double) _span(double at, double label, double width) {
    final double start = at > 0 && at < 1
        ? at * width - label / 2
        : at * (width - label);
    return (start, start + label);
  }

  /// [child] à la fraction [at] de la largeur : centré sur elle, ou calé dans
  /// la rampe. `Align` laisse `at × (largeur − enfant)` à gauche ; la
  /// translation ajoute ce qui manque pour que le **centre** tombe à [at].
  static Widget _at(
    double at, {
    required bool centered,
    required Widget child,
  }) => Align(
    alignment: Alignment(2 * at - 1, 0),
    heightFactor: 1,
    child: centered
        ? FractionalTranslation(translation: Offset(at - 0.5, 0), child: child)
        : child,
  );
}
