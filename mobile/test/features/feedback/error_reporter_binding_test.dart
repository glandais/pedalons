import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/logging/app_log.dart';
import 'package:pedalons/core/logging/client_context.dart';
import 'package:pedalons/core/logging/error_reporter.dart';
import 'package:pedalons/core/utils/device_description.dart';
import 'package:pedalons/features/auth/domain/auth_state.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/feedback/data/feedback_repository.dart';
import 'package:pedalons/features/feedback/providers/error_reporter_binding.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/auth_stub.dart';

class _Repository implements FeedbackRepository {
  final List<ErrorReportRequest> received = <ErrorReportRequest>[];
  final List<bool> asVisitor = <bool>[];

  @override
  Future<void> reportError(
    ErrorReportRequest request, {
    bool visitor = false,
  }) async {
    received.add(request);
    asVisitor.add(visitor);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// La liaison du rapporteur à la session, en trois états (docs/LEDGER_*.md
/// ISSUE-11) : la file attend tant que l'auth s'initialise, part au nom du
/// membre s'il y en a un, réduite et sans jeton sinon — la réduction se fait
/// à l'envoi.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late _Repository repository;
  late ErrorReporter reporter;
  late ProviderContainer container;
  late StubAuthNotifier auth;

  Future<void> start(AuthState initial) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final SharedPreferences prefs = await SharedPreferences.getInstance();
    final AppLog log = AppLog()..warn('http', 'GET /api/teams/gaby → 500');
    reporter = ErrorReporter(
      preferences: prefs,
      log: log,
      context: ClientContextBuilder(
        device: const DeviceDescription(
          appVersion: '1.4.2',
          buildNumber: '142',
          model: 'Google Pixel 8',
          osVersion: 'Android 15 (SDK 35)',
        ),
        platform: 'ANDROID',
        locale: () => 'fr',
      )..recordNavigation('/equipes/gaby/sorties'),
    );
    repository = _Repository();
    container = ProviderContainer(
      overrides: [
        errorReporterProvider.overrideWithValue(reporter),
        feedbackRepositoryProvider.overrideWithValue(repository),
        authProvider.overrideWith((Ref ref) {
          auth = StubAuthNotifier(ref, initial);
          return auth;
        }),
      ],
    );
    addTearDown(container.dispose);
    container.listen<void>(errorReporterBindingProvider, (_, _) {});
    await pumpEventQueue();
  }

  test('auth pas encore initialisée : le rapport attend en file', () async {
    await start(const AuthState());
    await reporter.report(StateError('boom'), StackTrace.current);

    expect(repository.received, isEmpty);
    expect(reporter.queued, hasLength(1));

    // La session se restaure : la file part au nom du membre, complète.
    auth.set(memberSignedIn);
    await pumpEventQueue();
    expect(repository.asVisitor, <bool>[false]);
    expect(repository.received.single.context.device, 'Google Pixel 8');
    expect(reporter.queued, isEmpty);
  });

  test('sans session : le rapport part réduit et sans jeton', () async {
    await start(nobodySignedIn);
    await reporter.report(StateError('boom'), StackTrace.current);
    await pumpEventQueue();

    expect(repository.asVisitor, <bool>[true]);
    final ErrorReportRequest sent = repository.received.single;
    expect(
      sent.context,
      const ClientContextDto(
        platform: 'ANDROID',
        appVersion: '1.4.2',
        osVersion: 'Android 15',
        route: '/equipes/…',
        locale: 'fr',
      ),
    );
    expect(sent.logs!.map((ClientLogEntryDto e) => e.message), <String>[
      'GET /api/teams/… 500',
    ]);
    expect(sent.error.type, 'StateError');
  });

  test('connecté : le rapport part complet, au nom du membre', () async {
    await start(memberSignedIn);
    await reporter.report(StateError('boom'), StackTrace.current);
    await pumpEventQueue();

    expect(repository.asVisitor, <bool>[false]);
    expect(repository.received.single.context.teamSlug, 'gaby');
  });

  test('un rapport mis en file pendant la session part réduit après la '
      'déconnexion', () async {
    await start(const AuthState());
    await reporter.report(StateError('boom'), StackTrace.current);
    // La session ne revient pas : l'auth s'initialise sans personne.
    auth.set(nobodySignedIn);
    await pumpEventQueue();

    expect(repository.asVisitor, <bool>[true]);
    expect(repository.received.single.context.device, isNull);
    expect(repository.received.single.context.teamSlug, isNull);
  });
}
