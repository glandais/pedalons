import 'package:material_ui/material_ui.dart';

/// Écarte un encart de clavier plus haut que l'écran, pour toute l'app.
///
/// Pendant une transition, iOS a rapporté un encart de plusieurs millions de
/// points (ledger `MOB-253`, `MOB-260`) : tout ce qui s'y fie n'a plus de
/// place — la SnackBar d'un `Scaffold` tombait « off screen ». Aucun clavier ne
/// couvre l'écran entier : une telle valeur vaut « pas de clavier ».
///
/// Posé dans le `builder` de `MaterialApp`, au-dessus du navigateur.
class PlausibleViewInsets extends StatelessWidget {
  const PlausibleViewInsets({required this.child, super.key});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final MediaQueryData data = MediaQuery.of(context);
    // Toujours le même arbre : un `MediaQuery` en plus ou en moins
    // reconstruirait le navigateur, et avec lui l'état des écrans.
    return MediaQuery(
      data: data.viewInsets.bottom <= data.size.height
          ? data
          : data.copyWith(viewInsets: data.viewInsets.copyWith(bottom: 0)),
      child: child,
    );
  }
}
