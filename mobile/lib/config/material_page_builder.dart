import 'package:go_router/go_router.dart';

import '../core/material.dart';

/// Une page avec la transition de la plateforme, pour une route de `GoRouter`
/// (docs/LEDGER_*.md MOB-272).
///
/// **Jamais `builder:` sur une route** : `go_router` 18 cherche alors le
/// `MaterialApp` de `package:material_ui` parmi les ancêtres, ne reconnaît pas
/// celui du SDK que monte `app.dart`, et pose un `NoTransitionPage` — ni
/// transition, ni retour par balayage sur iOS. Le `MaterialPage` d'ici est
/// celui du barrel : il change de paquet en même temps que `MaterialApp`
/// (docs/LEDGER_*.md MOB-149). Les champs sont ceux que `go_router` donne à la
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
