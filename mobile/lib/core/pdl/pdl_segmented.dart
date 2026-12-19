import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../theme/pdl_colors.dart';
import '../theme/pdl_tokens.dart';
import '../theme/pdl_typography.dart';
import 'pdl_text_width.dart';

/// Une position d'un [PdlSegmented].
@immutable
class PdlSegment<T> {
  const PdlSegment({
    required this.value,
    required this.label,
    this.icon,
    this.key,
    this.iconOnly = false,
  });

  final T value;
  final Key? key;
  final String label;
  final IconData? icon;

  /// L'icône seule, le libellé devenant le nom accessible et l'infobulle du
  /// segment : le sélecteur de vue d'une liste (Liste · Calendrier), dont les
  /// icônes se lisent seules. Exige une [icon].
  final bool iconOnly;
}

/// A14 — Sélecteur segmenté à 2 ou 3 positions.
///
/// **Ce n'est pas un `SegmentedButton` Material.** Le composant M3 impose sa
/// forme, une coche animée devant le libellé sélectionné et une bordure
/// continue ; la charte veut un conteneur `neutralSoft` de rayon 8 avec une
/// pastille `surface` de rayon 6 qui glisse. Rien de tout cela n'est
/// paramétrable, d'où cette implémentation.
///
/// Chaque segment mesure au moins [PdlMetrics.tapTarget] de haut, et tous ont
/// la même largeur (`.seg span { flex: 1 }`), sauf avec [fitLabels]. Dans les
/// deux cas, le widget **exige une largeur bornée**. Le poser
/// dans les `actions` d'une `AppBar` ou dans une `Row` non contrainte lève ;
/// donnez-lui une `SizedBox` ou une cellule de largeur connue.
///
/// La pastille active porte une ombre en mode clair et une **bordure** en mode
/// sombre : `PdlShadows.segThumb` rend une liste vide en sombre, où une ombre
/// ne porte pas.
class PdlSegmented<T> extends StatelessWidget {
  const PdlSegmented({
    super.key,
    required this.segments,
    required this.value,
    required this.onChanged,
    this.dense = false,
    this.fitLabels = false,
  });

  final List<PdlSegment<T>> segments;
  final T value;
  final ValueChanged<T> onChanged;

  /// Des marges internes resserrées (2 au lieu de 3 autour et entre les
  /// segments, aucune au lieu de 4 dans chacun) : de quoi tenir trois
  /// libellés longs sans les couper à 390 pt de large — « Toutes les dates /
  /// Je participe / Plus tôt » (114 pt de texte pour 116 de segment). Le
  /// texte, lui, garde sa taille, et chaque segment sa hauteur de cible.
  final bool dense;

  /// Chaque segment large à proportion de son libellé, mesuré à la taille de
  /// texte de la personne, au lieu de parts égales : avec « Pente | Revêtement |
  /// Météo | Difficulté », le quart de la largeur coupait « Revêtement » en
  /// plein mot, à côté de deux libellés courts (ledger `MOB-223`).
  final bool fitLabels;

  /// La part de chaque segment dans [width], gouttières déduites : son libellé
  /// entier quand tous tiennent ; sinon son mot le plus long d'abord, et le
  /// reste à ceux qui ont plusieurs mots — à proportion des libellés, « Public »
  /// se coupait en plein mot à côté d'« Équipe uniquement » sur deux lignes.
  List<int> _flexes(BuildContext context, double width, TextStyle style) {
    final (List<double> whole, List<double> word) = _measure(context, style);
    double sum(List<double> l) => l.fold(0, (double a, double b) => a + b);
    final double spare = width - sum(word);
    final double wanted = sum(whole) - sum(word);
    final List<double> shares = sum(whole) <= width || wanted <= 0
        ? whole
        : <double>[
            for (int i = 0; i < whole.length; i++)
              word[i] + math.max(0, spare) * (whole[i] - word[i]) / wanted,
          ];
    // Au dixième de pixel : une part arrondie au pixel prendrait à sa voisine.
    return <int>[for (final double s in shares) math.max(1, (s * 10).ceil())];
  }

  /// La largeur de chaque segment, son libellé entier puis son mot le plus
  /// long, marges comprises, à la taille de texte de la personne — jamais
  /// moins que la cible du doigt ([PdlMetrics.tapTarget]) : cinq segments
  /// serrés à 360 pt laissaient « Météo » à 43 px (ledger `MOB-245`).
  (List<double>, List<double>) _measure(BuildContext context, TextStyle style) {
    final (List<double> whole, List<double> word) = _measureText(
      context,
      style,
    );
    double atLeastTarget(double w) => math.max(w, PdlMetrics.tapTarget);
    return (
      whole.map(atLeastTarget).toList(),
      word.map(atLeastTarget).toList(),
    );
  }

  (List<double>, List<double>) _measureText(
    BuildContext context,
    TextStyle style,
  ) {
    final List<double> whole = <double>[];
    final List<double> word = <double>[];
    for (final PdlSegment<T> segment in segments) {
      final double icon = segment.icon == null ? 0 : 16;
      final double padding = dense ? 0 : 8;
      if (segment.iconOnly) {
        whole.add(icon + padding);
        word.add(icon + padding);
        continue;
      }
      final double around = padding + (icon > 0 ? icon + 6 : 0);
      whole.add(around + pdlTextWidth(context, segment.label, style));
      word.add(
        around +
            segment.label
                .split(' ')
                .map((String w) => pdlTextWidth(context, w, style))
                .reduce(math.max),
      );
    }
    return (whole, word);
  }

  /// Vrai quand, même réduit à son mot le plus long, chaque segment ne tient
  /// pas à côté des autres dans [width] : les segments passent alors l'un sous
  /// l'autre, comme au site sur téléphone, plutôt que de couper un mot en son
  /// milieu — « Metri / c », « Impe / rial » à la plus grande taille de texte
  /// d'iOS (docs/LEDGER_*.md MOB-246).
  bool _stacks(BuildContext context, double width, TextStyle style) {
    final (_, List<double> word) = _measure(context, style);
    return word.fold<double>(0, (double a, double b) => a + b) > width;
  }

  /// Vrai quand un mot ne tient pas dans une part égale de [width].
  bool _overflowsEqualShares(
    BuildContext context,
    double width,
    TextStyle style,
  ) {
    final (_, List<double> word) = _measure(context, style);
    return word.reduce(math.max) > width / segments.length;
  }

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final Brightness brightness = Theme.of(context).brightness;
    final List<BoxShadow> thumbShadow = PdlShadows.segThumb(brightness);

    final double gutter = dense ? 2 : 3;
    Widget row(List<int>? flexes) => Row(
      children: <Widget>[
        for (int i = 0; i < segments.length; i++) ...<Widget>[
          if (i > 0) SizedBox(width: gutter),
          Expanded(
            flex: flexes?[i] ?? 1,
            child: _Segment<T>(
              key: segments[i].key,
              segment: segments[i],
              selected: segments[i].value == value,
              onTap: () => onChanged(segments[i].value),
              surface: c.surface,
              selectedText: c.text,
              unselectedText: c.textDimmed,
              border: brightness == Brightness.dark ? c.border : null,
              shadow: thumbShadow,
              style: t.buttonSm,
              padding: dense ? 0 : 4,
            ),
          ),
        ],
      ],
    );

    Widget column() => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        for (int i = 0; i < segments.length; i++) ...<Widget>[
          if (i > 0) SizedBox(height: gutter),
          _Segment<T>(
            key: segments[i].key,
            segment: segments[i],
            selected: segments[i].value == value,
            onTap: () => onChanged(segments[i].value),
            surface: c.surface,
            selectedText: c.text,
            unselectedText: c.textDimmed,
            border: brightness == Brightness.dark ? c.border : null,
            shadow: thumbShadow,
            style: t.buttonSm,
            padding: dense ? 0 : 4,
          ),
        ],
      ],
    );

    return Container(
      padding: EdgeInsets.all(gutter),
      decoration: BoxDecoration(
        color: c.neutralSoft,
        borderRadius: PdlRadii.mdAll,
      ),
      child: LayoutBuilder(
        builder: (BuildContext context, BoxConstraints constraints) {
          final double width =
              constraints.maxWidth - gutter * (segments.length - 1);
          if (_stacks(context, width, t.buttonSm)) return column();
          // Parts égales tant que chaque mot y tient ; sinon les parts du
          // libellé, plutôt qu'un mot coupé dans un segment trop étroit.
          final bool proportional =
              fitLabels || _overflowsEqualShares(context, width, t.buttonSm);
          return row(proportional ? _flexes(context, width, t.buttonSm) : null);
        },
      ),
    );
  }
}

class _Segment<T> extends StatelessWidget {
  const _Segment({
    super.key,
    required this.segment,
    required this.selected,
    required this.onTap,
    required this.surface,
    required this.selectedText,
    required this.unselectedText,
    required this.border,
    required this.shadow,
    required this.style,
    required this.padding,
  });

  final PdlSegment<T> segment;
  final bool selected;
  final VoidCallback onTap;
  final Color surface;
  final Color selectedText;
  final Color unselectedText;
  final Color? border;
  final List<BoxShadow> shadow;
  final TextStyle style;
  final double padding;

  @override
  Widget build(BuildContext context) {
    final Color foreground = selected ? selectedText : unselectedText;

    return Semantics(
      button: true,
      selected: selected,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: AnimatedContainer(
          duration: PdlMotion.stateChange,
          curve: PdlMotion.stateChangeCurve,
          constraints: const BoxConstraints(minHeight: PdlMetrics.tapTarget),
          padding: EdgeInsets.symmetric(horizontal: padding),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: selected ? surface : null,
            borderRadius: PdlRadii.segThumbAll,
            boxShadow: selected ? shadow : null,
          ),
          // Par-dessus, et non dans `decoration`, où elle prendrait 2 px au
          // libellé du segment choisi.
          foregroundDecoration: BoxDecoration(
            borderRadius: PdlRadii.segThumbAll,
            border: selected && border != null
                ? Border.all(color: border!)
                : null,
          ),
          child: segment.iconOnly && segment.icon != null
              ? Tooltip(
                  message: segment.label,
                  excludeFromSemantics: true,
                  child: Icon(
                    segment.icon,
                    size: 16,
                    color: foreground,
                    semanticLabel: segment.label,
                  ),
                )
              : Row(
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    if (segment.icon != null) ...<Widget>[
                      Icon(segment.icon, size: 16, color: foreground),
                      const SizedBox(width: 6),
                    ],
                    Flexible(
                      // Deux lignes plutôt qu'une ellipse : à 130 % de texte,
                      // « Toutes les dates » se lisait « Toutes les … »
                      // (ledger `MOB-175`). Le segment grandit en hauteur.
                      child: Text(
                        segment.label,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        textAlign: TextAlign.center,
                        style: style.copyWith(color: foreground),
                      ),
                    ),
                  ],
                ),
        ),
      ),
    );
  }
}
