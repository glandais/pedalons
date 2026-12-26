import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:material_ui/material_ui.dart' hide Visibility;
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/api/pedalons_api_client.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/auth/data/auth_repository.dart';
import 'package:pedalons/features/auth/data/secure_storage.dart';
import 'package:pedalons/features/auth/domain/auth_state.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/profile/presentation/pages/profile_devices_page.dart';
import 'package:pedalons/features/profile/presentation/pages/profile_security_page.dart';
import 'package:pedalons/features/profile/presentation/widgets/authorized_applications_section.dart';
import 'package:pedalons/features/profile/presentation/widgets/connected_services_section.dart';
import 'package:pedalons/features/profile/presentation/widgets/paired_devices_section.dart';
import 'package:pedalons/features/profile/presentation/widgets/passkeys_section.dart';
import 'package:pedalons/features/teams/presentation/pages/team_about_page.dart';
import 'package:pedalons/features/teams/presentation/pages/team_custom_page.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';

import '../support/content_permissions.dart';
import '../support/localization.dart';
import 'teams/team_fixtures.dart';

/// MOB-153 : « tirer pour rafraîchir » relit ses données sur la page libre
/// d'une équipe, sa section « À propos » et les sous-pages « Connexion et
/// sécurité » et « Appareils et services » du profil. Chaque test tire l'écran
/// vers le bas et compte les lectures — sur un écran haut où le contenu ne
/// déborde pas.
const TeamDetailDto _team = TeamDetailDto(
  permissions: kNoTeamPermissions,
  allowedContentVisibilities: kAllContentVisibilities,
  defaultContentVisibility: 'PUBLIC',
  publicContentAllowed: false,
  tier: 'FREE',
  timezone: 'Europe/Paris',
  id: 't1',
  slug: 'n-peloton',
  name: 'N-Peloton',
  about: kEmptyMedia,
  visibility: 'PUBLIC',
  enableTrips: true,
  enableAds: true,
  enablePosts: true,
  enableRides: true,
  enableRoutes: true,
  visibilityEditable: true,
  joinable: true,
  addMemberAllowed: true,
  enableMemberDirectory: false,
  enableGroupCapacity: true,
  enableGroupLeader: true,
  enableRideStories: true,
  enableRollCall: false,
  messagingEnabled: false,
  postsAsTeamByDefault: true,
  enableRoutePlanner: false,
  memberCount: 40,
  upcomingRideCount: 3,
  routeCount: 12,
  upcomingTripCount: 0,
  recentPostCount: 0,
  createdAt: '2024-01-01T00:00:00Z',
);

class _FakeAuthRepository implements AuthRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeSecureStorage implements SecureTokenStorage {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

const UserDto _user = UserDto(
  id: 'u-me',
  email: 'moi@example.org',
  displayName: 'Moi',
  plannerQuota: PlannerQuotaDto(used: 0, resetsOn: '2026-12-01'),
  emailVerified: true,
  contactableByMembers: true,
);

class _StubAuthNotifier extends AuthNotifier {
  _StubAuthNotifier(Ref ref)
    : super(_FakeAuthRepository(), _FakeSecureStorage(), ref) {
    state = const AuthState(user: _user, accessToken: 'token');
  }
}

class _Users implements UsersClient {
  _Users(this.reads);
  final List<String> reads;

  @override
  Future<UserDto> getMe() async {
    reads.add('user');
    return _user;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  // La secousse du geste passe par ce canal : sans réponse, le rafraîchissement
  // n'avance pas.
  setUp(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          SystemChannels.platform,
          (MethodCall call) async => null,
        );
  });
  tearDown(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform, null);
  });

  Future<void> pull(WidgetTester tester, Finder from) async {
    await tester.fling(from, const Offset(0, 900), 1000);
    for (int i = 0; i < 20; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
  }

  Future<void> show(
    WidgetTester tester,
    List<Override> overrides,
    Widget home,
  ) async {
    tester.view.physicalSize = const Size(402 * 2, 3000 * 2);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      ProviderScope(
        overrides: overrides,
        child: MaterialApp(
          theme: PedalonsTheme.build(Brightness.light),
          home: home,
        ),
      ),
    );
    for (int i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  testWidgets('la page libre d\'une équipe relit la page', (
    WidgetTester tester,
  ) async {
    int reads = 0;
    await show(tester, [
      teamPageProvider.overrideWith((ref, params) async {
        reads++;
        return TeamPageDto(
          team: kMemberTeam,
          id: 'pg',
          title: 'Règlement',
          slug: 'reglement',
          media: kEmptyMedia,
          visibility: 'PUBLIC',
          order: 1,
          deleted: false,
          permissions: const ContentPermissionsDto(
            canEdit: false,
            canDelete: false,
            indexable: false,
            allowedVisibilities: <Visibility>[],
          ),
        );
      }),
    ], const TeamCustomPage(teamSlug: 'n-peloton', pageSlug: 'reglement'));
    expect(reads, 1);
    await pull(tester, find.text('Règlement'));
    expect(reads, 2);
  });

  testWidgets('« À propos » relit la fiche de l\'équipe', (
    WidgetTester tester,
  ) async {
    int reads = 0;
    await show(
      tester,
      [
        teamDetailProvider.overrideWith((ref, slug) async {
          reads++;
          return _team;
        }),
        myTeamsProvider.overrideWith((ref) async => <TeamDetailDto>[]),
      ],
      Scaffold(
        body: TeamAboutPage(teamSlug: 'n-peloton', team: _team),
      ),
    );
    // La page reçoit la fiche toute lue : la seule lecture est celle du geste.
    expect(reads, 0);
    await pull(tester, find.byType(CustomScrollView));
    expect(reads, 1);
  });

  testWidgets('« Connexion et sécurité » relit les clés d\'accès', (
    WidgetTester tester,
  ) async {
    int reads = 0;
    await show(tester, [
      passkeysProvider.overrideWith((ref) async {
        reads++;
        return <PasskeyDto>[];
      }),
    ], const ProfileSecurityPage());
    expect(reads, 1);
    await pull(tester, find.byType(CustomScrollView));
    expect(reads, 2);
  });

  testWidgets(
    '« Appareils et services » relit les trois listes et la personne',
    (WidgetTester tester) async {
      final List<String> reads = <String>[];
      await show(tester, [
        accessTokenHolderProvider.overrideWith((ref) => 'token'),
        authProvider.overrideWith((ref) => _StubAuthNotifier(ref)),
        usersClientProvider.overrideWithValue(_Users(reads)),
        availableGpsProvider.overrideWith((ref) async {
          reads.add('gps');
          return <GpsServiceType>[];
        }),
        pairedDevicesProvider.overrideWith((ref) async {
          reads.add('paired');
          return <PairedDeviceDto>[];
        }),
        authorizedApplicationsProvider.overrideWith((ref) async {
          reads.add('apps');
          return <AuthorizedApplicationDto>[];
        }),
      ], const ProfileDevicesPage());
      reads.clear();
      await pull(tester, find.byType(CustomScrollView));
      // Les comptes connectés viennent de la personne, relue elle aussi.
      expect(reads.toSet(), <String>{'gps', 'paired', 'apps', 'user'});
    },
  );
}
