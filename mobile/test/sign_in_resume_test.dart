import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/config/router.dart';
import 'package:pedalons/core/utils/link_launcher.dart';
import 'package:pedalons/features/auth/data/auth_repository.dart';
import 'package:pedalons/features/auth/data/secure_storage.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/auth/providers/pending_sign_in_link.dart';

/// A deep link opened while signed out survives the login.
///
/// The link — a device's QR code (`/garmin?code=…`), a shared ride, a tapped
/// notification — goes through the login page; once signed in, the user lands
/// on it with its ancestors underneath, exactly as if they had opened it
/// signed in. Without a pending link, signing in still goes home.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late _RecordingRouter router;
  late PendingSignInLink pending;

  setUp(() {
    router = _RecordingRouter();
    pending = PendingSignInLink();
  });

  group('openDeepLink', () {
    test('signed in, a link opens with its ancestors', () {
      final garmin = '${PathVariants.deviceVerifyGarmin()['en']!}?code=ABC123';

      openDeepLink(router, garmin, signedIn: true, pending: pending);

      expect(router.calls, ['go ${PathVariants.home()['en']}', 'push $garmin']);
      expect(pending.location, isNull);
    });

    test('signed out, a link waits for the login instead of being lost', () {
      final garmin = '${PathVariants.deviceVerifyGarmin()['en']!}?code=ABC123';

      openDeepLink(router, garmin, signedIn: false, pending: pending);

      expect(router.calls, ['go ${Paths.login()}']);
      expect(pending.location, garmin, reason: 'the query string survives');
    });

    test('signed out, the latest link wins', () {
      final karoo = '${PathVariants.deviceVerifyKaroo()['en']!}?code=K1';
      final ride = PathVariants.ride('velo-club', 'dimanche')['fr']!;

      openDeepLink(router, karoo, signedIn: false, pending: pending);
      openDeepLink(router, ride, signedIn: false, pending: pending);

      expect(pending.location, ride);
    });

    test('pages open without a session never become the pending link', () {
      final adjacent = [
        ...PathVariants.login().values,
        ...PathVariants.register().values,
        '${PathVariants.verifyEmail()['en']!}?token=t0k3n',
        '${PathVariants.resetPassword()['fr']!}?token=t0k3n',
        ...PathVariants.forgotPassword().values,
        ...PathVariants.terms().values,
        ...PathVariants.privacy().values,
        ...PathVariants.apps().values,
        // Son aperçu est public ; c'est la page qui se met en attente.
        '${PathVariants.invitation()['en']!}?token=t0k3n',
        '${PathVariants.teamJoin()['fr']!}?token=t0k3n',
      ];
      for (final path in adjacent) {
        router.calls.clear();
        openDeepLink(router, path, signedIn: false, pending: pending);

        expect(pending.location, isNull, reason: path);
        expect(
          router.calls.last,
          anyOf('go $path', 'push $path'),
          reason: '$path opens as is',
        );
      }
    });
  });

  group('openDeepLink, page du site sans écran (MOB-59)', () {
    late List<Uri> opened;

    setUp(() {
      opened = <Uri>[];
      debugLinkOpener = (Uri url) async {
        opened.add(url);
        return true;
      };
    });
    tearDown(() {
      debugLinkOpener = null;
      debugSitePagePathPatterns = null;
    });

    test('part au navigateur, la pile et le lien en attente intacts', () async {
      // Plus aucune page du site sans écran sous `/equipes/.*` : le
      // générateur de parcours, qui servait ici, est un écran de l'app depuis
      // `MOB-154`. Un motif fictif tient lieu de la liste générée, vide.
      const sitePage = '/equipes/velo-club/parcours/site-seulement';
      debugSitePagePathPatterns = <String>[
        r'^/equipes/[^/]+/parcours/site-seulement/?$',
      ];

      for (final signedIn in [true, false]) {
        opened.clear();
        openDeepLink(router, sitePage, signedIn: signedIn, pending: pending);
        await Future<void>.delayed(Duration.zero);

        expect(router.calls, isEmpty, reason: 'signedIn: $signedIn');
        expect(pending.location, isNull, reason: 'signedIn: $signedIn');
        expect(opened.single.path, sitePage);
      }
    });
  });

  // docs/LEDGER_*.md MOB-137 : le lien d'une sortie publique d'une équipe
  // privée, ouvert par quelqu'un qui n'en est pas membre, ne reconstruit pas
  // dessous une page d'équipe qui ne dirait que « Équipe indisponible ».
  group('openDeepLink, équipe non consultable (MOB-137)', () {
    final ride = PathVariants.ride('velo-club', 'dimanche')['fr']!;

    test('équipe fermée : l\'onglet Équipes, puis la sortie', () async {
      final asked = <String>[];
      await openDeepLink(
        router,
        ride,
        signedIn: true,
        pending: pending,
        teamAccess: (String slug) async {
          asked.add(slug);
          return false;
        },
      );

      expect(asked, ['velo-club']);
      expect(router.calls, ['go ${PathVariants.teams()['fr']}', 'push $ride']);
    });

    test('équipe consultable : la pile complète, comme avant', () async {
      await openDeepLink(
        router,
        ride,
        signedIn: true,
        pending: pending,
        teamAccess: (String _) async => true,
      );

      expect(router.calls, [
        'go ${PathVariants.teams()['fr']}',
        'push ${PathVariants.team('velo-club')['fr']}',
        'push ${PathVariants.teamAgenda('velo-club')['fr']}',
        'push $ride',
      ]);
    });

    test('la page d\'une équipe ne pose pas la question', () async {
      final team = PathVariants.teamAbout('velo-club')['fr']!;
      await openDeepLink(
        router,
        team,
        signedIn: true,
        pending: pending,
        teamAccess: (String _) async => fail('no probe for a team page'),
      );

      expect(router.calls, [
        'go ${PathVariants.teams()['fr']}',
        'push ${PathVariants.team('velo-club')['fr']}',
        'push $team',
      ]);
    });

    test('un lien plus récent l\'emporte sur une réponse tardive', () async {
      final slow = Completer<bool>();
      final first = openDeepLink(
        router,
        ride,
        signedIn: true,
        pending: pending,
        teamAccess: (String _) => slow.future,
      );
      final post = PathVariants.post('autre-club', 'compte-rendu')['fr']!;
      await openDeepLink(
        router,
        post,
        signedIn: true,
        pending: pending,
        teamAccess: (String _) async => true,
      );
      final afterSecond = List<String>.of(router.calls);

      slow.complete(false);
      await first;

      expect(afterSecond.last, 'push $post');
      expect(router.calls, afterSecond, reason: 'the stale link is dropped');
    });

    test('une navigation pendant la question l\'emporte aussi', () async {
      final slow = Completer<bool>();
      final opening = openDeepLink(
        router,
        ride,
        signedIn: true,
        pending: pending,
        teamAccess: (String _) => slow.future,
      );
      final elsewhere = PathVariants.teams()['fr']!;
      router.go(elsewhere);

      slow.complete(true);
      await opening;

      expect(router.calls, ['go $elsewhere']);
    });

    test('après la connexion aussi', () async {
      openDeepLink(router, ride, signedIn: false, pending: pending);
      router.calls.clear();

      await resumeAfterSignIn(
        router,
        pending,
        teamAccess: (String _) async => false,
      );

      expect(router.calls, ['go ${PathVariants.teams()['fr']}', 'push $ride']);
    });
  });

  // docs/LEDGER_*.md MOB-270 : « Fichier reçu » passe après le lien repris.
  group('whenSettled', () {
    final ride = PathVariants.ride('velo-club', 'dimanche')['fr']!;
    Future<void> frame() => Future<void>.delayed(Duration.zero);

    test('attend que la sonde ait répondu et que la pile soit posée', () async {
      openDeepLink(router, ride, signedIn: false, pending: pending);
      router.calls.clear();
      bool settled = false;
      unawaited(pending.whenSettled(frame).then((_) => settled = true));

      // Connecté, la page de connexion n'a pas encore repris le lien.
      await frame();
      expect(settled, isFalse);

      final Completer<bool> probe = Completer<bool>();
      unawaited(
        resumeAfterSignIn(
          router,
          pending,
          teamAccess: (String _) => probe.future,
        ),
      );
      await frame();
      await frame();
      expect(settled, isFalse);
      expect(router.calls, isEmpty);

      probe.complete(true);
      await frame();
      await frame();
      await frame();
      expect(settled, isTrue);
      expect(router.calls.last, 'push $ride');
    });

    test('sans lien, rien à attendre ; jamais repris, on passe', () async {
      int frames = 0;
      Future<void> counted() async => frames++;
      await pending.whenSettled(counted);
      expect(frames, 0);
      pending.location = ride;
      await pending.whenSettled(counted, maxFrames: 5);
      expect(frames, 5);
    });
  });

  group('resumeAfterSignIn', () {
    test('lands on the pending link, hierarchy rebuilt, then forgets it', () {
      final ride = PathVariants.ride('velo-club', 'dimanche')['fr']!;
      openDeepLink(router, ride, signedIn: false, pending: pending);
      router.calls.clear();

      resumeAfterSignIn(router, pending);

      expect(router.calls, [
        'go ${PathVariants.teams()['fr']}',
        'push ${PathVariants.team('velo-club')['fr']}',
        // Une sortie est rangée sous l'Agenda (ledger `MOB-60`).
        'push ${PathVariants.teamAgenda('velo-club')['fr']}',
        'push $ride',
      ]);
      expect(pending.location, isNull);

      router.calls.clear();
      resumeAfterSignIn(router, pending);
      expect(router.calls, [
        'go ${Paths.home()}',
      ], reason: 'the link is used once — a later sign-in goes home');
    });

    test('keeps the query string of a device link', () {
      final garmin = '${PathVariants.deviceVerifyGarmin()['en']!}?code=ABC123';
      openDeepLink(router, garmin, signedIn: false, pending: pending);
      router.calls.clear();

      resumeAfterSignIn(router, pending);

      expect(router.calls, ['go ${PathVariants.home()['en']}', 'push $garmin']);
    });

    // docs/LEDGER_*.md API-200 : on ne consent pas sans compte. Hors session,
    // le lien d'autorisation attend la connexion, sa demande entière avec lui.
    test('an OAuth authorization link waits for the login, query intact', () {
      final oauth =
          '${PathVariants.oauthAuthorize()['en']!}?response_type=code'
          '&client_id=Test&redirect_uri=myapp%3A%2F%2Fcb'
          '&code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'
          '&code_challenge_method=S256&state=x';
      openDeepLink(router, oauth, signedIn: false, pending: pending);
      expect(pending.location, oauth);
      router.calls.clear();

      resumeAfterSignIn(router, pending);

      expect(router.calls, ['go ${PathVariants.home()['en']}', 'push $oauth']);
    });

    // docs/LEDGER_*.md API-270, MOB-248 : `prompt=none` vérifie la connexion
    // sans session ; l'écran répond lui-même, le lien ne passe pas par la
    // connexion.
    test(
      'a silent OAuth check opens signed out, never kept for the login',
      () async {
        final silent =
            '${PathVariants.oauthAuthorize()['en']!}?response_type=code'
            '&client_id=Test&redirect_uri=myapp%3A%2F%2Fcb'
            '&code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'
            '&code_challenge_method=S256&prompt=none';
        await openDeepLink(router, silent, signedIn: false, pending: pending);
        expect(pending.location, isNull);
        expect(router.calls, isNotEmpty);
        expect(router.calls, isNot(contains('go ${Paths.login()}')));
      },
    );

    // docs/LEDGER_*.md API-275 : la page connecte elle-même, une seule fois.
    test('a forced sign-in opens signed out, without ancestors', () async {
      final base = PathVariants.oauthAuthorize()['en']!;
      for (final String query in <String>['prompt=login', 'max_age=60']) {
        router.calls.clear();
        final String link = '$base?response_type=code&$query';
        await openDeepLink(router, link, signedIn: false, pending: pending);

        expect(pending.location, isNull);
        expect(router.calls, <String>['go $link']);
      }
    });

    test('opensOAuthSignedOut : le chemin d\'autorisation et la demande', () {
      final base = PathVariants.oauthAuthorize()['en']!;
      bool opens(String location) => opensOAuthSignedOut(Uri.parse(location));
      expect(opens('$base?prompt=none'), isTrue);
      expect(opens('$base?a=b&prompt=none'), isTrue);
      expect(opens('$base?prompt=login'), isTrue);
      expect(opens('$base?prompt=consent%20login'), isTrue);
      expect(opens('$base?max_age=0'), isTrue);
      expect(opens('$base?prompt=consent'), isFalse);
      // Un paramètre répété : le premier l'emporte.
      expect(opens('$base?prompt=consent&prompt=login'), isFalse);
      expect(opens(base), isFalse);
      expect(opens('/profile?prompt=none'), isFalse);
    });

    test('without a pending link, goes home', () {
      resumeAfterSignIn(router, pending);

      expect(router.calls, ['go ${Paths.home()}']);
    });
  });

  test('logging out forgets a link still waiting', () async {
    final container = ProviderContainer(
      overrides: [
        secureStorageProvider.overrideWithValue(_FakeStorage()),
        authRepositoryProvider.overrideWithValue(_FakeAuthRepository()),
      ],
    );
    addTearDown(container.dispose);
    final sub = container.listen(authProvider, (_, _) {});
    addTearDown(sub.close);

    container.read(pendingSignInLinkProvider).location = '/garmin?code=ABC123';
    await container.read(authProvider.notifier).logout();

    expect(container.read(pendingSignInLinkProvider).location, isNull);
  });
}

/// Records navigation instead of performing it: what matters here is the order
/// of `go` and `push`, which is what builds the back stack.
class _RecordingRouter extends Fake implements GoRouter {
  final List<String> calls = [];

  /// Where the stack currently ends — what `openWithTeamAwareHierarchy`
  /// compares before and after its probe.
  String location = '/';

  @override
  late final GoRouterDelegate routerDelegate = _RecordingDelegate(this);

  @override
  void go(String location, {Object? extra}) {
    calls.add('go $location');
    this.location = location;
  }

  @override
  Future<T?> push<T extends Object?>(String location, {Object? extra}) {
    calls.add('push $location');
    this.location = location;
    return Future<T?>.value();
  }
}

class _RecordingDelegate extends Fake implements GoRouterDelegate {
  /// Aucun navigateur monté : rien à fermer devant la page.
  @override
  final GlobalKey<NavigatorState> navigatorKey = GlobalKey<NavigatorState>();

  _RecordingDelegate(this.router);

  final _RecordingRouter router;

  @override
  RouteMatchList get currentConfiguration => RouteMatchList(
    matches: const [],
    uri: Uri.parse(router.location),
    pathParameters: const {},
  );
}

class _FakeStorage extends Fake implements SecureTokenStorage {
  @override
  Future<String?> getRefreshToken() async => null;

  @override
  Future<void> deleteRefreshToken() async {}
}

class _FakeAuthRepository extends Fake implements AuthRepository {
  @override
  Future<void> logout(String? refreshToken) async {}
}
