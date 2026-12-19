import 'package:material_ui/material_ui.dart';

/// La largeur de [text] sur une ligne, tel qu'un `Text` de style [style] le
/// rendrait en [context] : la taille de texte et le gras de la personne, et ce
/// que le style hérite du `DefaultTextStyle` — l'espacement des lettres de
/// Material, sans lequel la mesure est trop courte de quelques pixels et le
/// libellé jugé entier est coupé.
double pdlTextWidth(BuildContext context, String text, TextStyle style) {
  final TextPainter painter = TextPainter(
    text: TextSpan(
      text: text,
      style: DefaultTextStyle.of(context).style
          .merge(style)
          .merge(
            MediaQuery.boldTextOf(context)
                ? const TextStyle(fontWeight: FontWeight.bold)
                : null,
          ),
    ),
    textDirection: Directionality.of(context),
    textScaler: MediaQuery.textScalerOf(context),
    maxLines: 1,
  )..layout();
  final double width = painter.width;
  painter.dispose();
  return width;
}
