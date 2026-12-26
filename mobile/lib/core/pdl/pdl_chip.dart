import 'package:material_ui/material_ui.dart';

import '../theme/enum_colors.dart';
import '../theme/pdl_colors.dart';
import '../theme/pdl_icons.dart';
import '../theme/pdl_tokens.dart';
import '../theme/pdl_typography.dart';

/// A11 — Chip de filtre, de portée ou de tri.
///
/// **La pastille mesure 34 px, la cible tactile 44.** C'est le compromis que la
/// maquette écrit noir sur blanc (`.chip::after` déborde de 5 px en haut et en
/// bas) : une barre de chips de 44 px de haut serait deux fois trop lourde en
/// tête d'écran, mais un doigt ne vise pas 34 px. Le widget rend donc une
/// pastille de 34 centrée dans une boîte de [PdlMetrics.tapTarget].
///
/// C'est aussi la raison pour laquelle `chipTheme` n'existe pas dans le thème :
/// un `Chip` Material mesure 48 px et impose sa forme.
///
/// Trois états : inactif (contour `border`, texte `textDimmed`), actif
/// (`primarySoft` / `primaryOnSoft` / 600), et la variante [sortStyle] au
/// contour `text` qui distingue le sélecteur de portée des filtres.
/// [onRemoved] ajoute la croix de retrait, et **toute la pastille** devient
/// alors la cible du retrait : viser une croix de 16 px dans une chip de 34
/// est hors de portée d'un pouce, et une chip retirable n'a pas d'autre action.
///
/// 34 et 44 px sont des **planchers** : au texte agrandi, la pastille suit son
/// libellé au lieu de le couper (docs/LEDGER_*.md MOB-303).
///
/// [tone] remplace le primaire de l'état actif par le fond doux d'une famille
/// métier : une puce qui **choisit** une valeur d'énumération (la pratique
/// d'un groupe, ledger `MOB-199`) en porte la couleur, comme son badge.
/// [leading] pose un widget en tête, avant l'icône — l'échantillon de la
/// couleur d'un tracé (`PdlColorTrack`, ledger `MOB-245`).
/// [semanticLabel] remplace le libellé lu par un lecteur d'écran, quand la
/// pastille porte une forme courte (« 2 · sam. 14 ») d'un nom plus long.
class PdlChip extends StatelessWidget {
  const PdlChip({
    super.key,
    required this.label,
    this.selected = false,
    this.onTap,
    this.onRemoved,
    this.icon,
    this.leading,
    this.trailingIcon,
    this.sortStyle = false,
    this.tone,
    this.semanticLabel,
  });

  final String label;
  final bool selected;
  final VoidCallback? onTap;

  /// Rend la croix de retrait et l'action associée.
  final VoidCallback? onRemoved;

  final IconData? icon;

  /// Un widget en tête de la pastille, avant [icon] : un échantillon de
  /// couleur, décoratif (exclu de la sémantique).
  final Widget? leading;

  /// Une icône après le libellé — le chevron d'une chip qui ouvre une feuille
  /// de choix (la portée). Ignorée quand [onRemoved] pose sa croix.
  final IconData? trailingIcon;

  /// Contour `text` : sélecteur de portée ou de tri, à distinguer des filtres.
  final bool sortStyle;

  /// La famille métier de l'état actif ; nulle : le primaire.
  final PdlTone? tone;

  /// Ce qu'un lecteur d'écran lit à la place de [label] ; nul : [label].
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;

    final Color foreground = selected
        ? (tone?.onSoft ?? c.primaryOnSoft)
        : (sortStyle ? c.text : c.textDimmed);
    final TextStyle style = (selected ? t.chipActive : t.chip).copyWith(
      color: foreground,
    );

    final Widget pill = Container(
      constraints: const BoxConstraints(minHeight: PdlMetrics.chipVisual),
      // La marge verticale ne se voit qu'une fois le plancher dépassé.
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
      decoration: BoxDecoration(
        color: selected ? (tone?.soft ?? c.primarySoft) : null,
        borderRadius: PdlRadii.pillAll,
        border: selected
            ? null
            : Border.all(color: sortStyle ? c.text : c.border),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (leading != null) ...<Widget>[
            ExcludeSemantics(child: leading),
            const SizedBox(width: 6),
          ],
          if (icon != null) ...<Widget>[
            Icon(icon, size: 16, color: foreground),
            const SizedBox(width: 6),
          ],
          Flexible(
            child: ExcludeSemantics(
              excluding: semanticLabel != null,
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: style,
              ),
            ),
          ),
          if (onRemoved != null) ...<Widget>[
            const SizedBox(width: 6),
            Icon(PdlIcons.remove, size: 16, color: foreground),
          ] else if (trailingIcon != null) ...<Widget>[
            const SizedBox(width: 4),
            Icon(trailingIcon, size: 16, color: foreground),
          ],
        ],
      ),
    );

    final VoidCallback? action = onRemoved ?? onTap;
    // Les 5 px au-dessus et au-dessous de la pastille font partie de la cible :
    // sans ce détecteur, seul l'`InkWell` de la pastille répondrait, et la
    // cible réelle retomberait à 34 px. Un toucher sur la pastille, lui, reste
    // à l'`InkWell` (le détecteur le plus profond gagne) et garde son effet.
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      excludeFromSemantics: true,
      onTap: action,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: PdlMetrics.tapTarget),
        // La largeur de la pastille, pas celle offerte : dans un `Wrap`, chaque
        // chip prenait sinon une ligne entière (ledger `MOB-228`).
        child: Center(
          widthFactor: 1,
          heightFactor: 1,
          child: Semantics(
            button: action != null,
            selected: selected,
            label: semanticLabel,
            child: Material(
              type: MaterialType.transparency,
              child: InkWell(
                onTap: action,
                borderRadius: PdlRadii.pillAll,
                child: pill,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
