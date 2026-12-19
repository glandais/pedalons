/// Le seul point d'entrée de Material pour l'application et ses tests.
///
/// Flutter 3.50 déprécie `package:flutter/material.dart` au profit du paquet
/// `material_ui`, qui est une **autre** implémentation : ses `Theme`,
/// `MaterialLocalizations` et `SelectionArea` ne sont pas ceux du SDK. Le barrel
/// exporte désormais `material_ui` (MOB-149) ; il reste l'unique endroit où
/// Material est importé, et `package:flutter/material.dart` ne doit jamais y
/// revenir : deux Material qui cohabitent donnent un thème de repli et des
/// libellés en anglais.
library;

// `CupertinoPageTransitionsBuilder` appartient à `cupertino_ui`, pas à
// `material_ui` ; `PedalonsTheme` en a besoin pour ses transitions de page, et
// c'est le seul symbole Cupertino de l'application.
export 'package:cupertino_ui/cupertino_ui.dart'
    show CupertinoPageTransitionsBuilder;
export 'package:material_ui/material_ui.dart';
