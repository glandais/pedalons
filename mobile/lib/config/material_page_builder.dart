import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

/// Une page avec la transition de la plateforme, pour une route de `GoRouter`
/// (docs/LEDGER_*.md MOB-272).
///
/// **Jamais `builder:` sur une route** : `go_router` 18 ne choisit lui-même un
/// `MaterialPage` que s'il trouve le `MaterialApp` de `package:material_ui`,
/// ce que monte `app.dart` depuis MOB-149 ; sinon il pose un `NoTransitionPage`
/// — ni transition, ni retour par balayage sur iOS. Cet assistant garde la
/// page explicite pour que la transition ne dépende jamais de ce que
/// `go_router` déduit. `MaterialPage` et `MaterialApp` viennent tous deux de
/// `material_ui` (docs/LEDGER_*.md MOB-149). Les champs sont ceux que `go_router` donne à la
/// page qu'il construit lui-même.
GoRouterPageBuilder materialPage(GoRouterWidgetBuilder builder) =>
    (BuildContext context, GoRouterState state) => materialPageOf(
      state,
      Builder(builder: (BuildContext context) => builder(context, state)),
    );

/// La page de [materialPage] autour d'un [child] déjà construit (la coquille).
MaterialPage<void> materialPageOf(GoRouterState state, Widget child) =>
    MaterialPage<void>(
      key: state.pageKey,
      name: state.name ?? state.path,
      arguments: <String, String>{
        ...state.pathParameters,
        ...state.uri.queryParameters,
      },
      restorationId: state.pageKey.value,
      child: child,
    );

/// Un écran neuf pour chaque requête du lien qui l'ouvre
/// (docs/LEDGER_*.md MOB-282).
///
/// La page d'une route garde sa clé, donc son état, quand seule la requête de
/// l'adresse change : un second lien e-mailé ouvert par-dessus le premier
/// laissait « Ce lien est invalide » à l'écran, et une seconde demande OAuth ou
/// un second QR étaient ignorés. Pour les écrans dont la requête porte ce
/// qu'ils traitent (un jeton, un code, une demande) et qui la lisent une seule
/// fois.
GoRouterWidgetBuilder perQuery(GoRouterWidgetBuilder builder) =>
    (BuildContext context, GoRouterState state) => KeyedSubtree(
      key: ValueKey<String>(state.uri.query),
      child: builder(context, state),
    );
