import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/logging/visitor_context.dart';

/// Ce que l'app envoie sans session (docs/LEDGER_*.md ISSUE-11) : le pendant
/// de `VisitorRedactorTest` côté serveur, et de `visitorContext.test.ts` côté
/// site. Les trois doivent s'accorder.
void main() {
  ClientLogEntryDto entry(String source, String message) => ClientLogEntryDto(
    ts: '2026-12-12T00:00:00Z',
    level: 'WARN',
    source: source,
    message: message,
  );

  test(
    'le contexte est reconstruit, et le réduire deux fois ne change rien',
    () {
      const ClientContextDto full = ClientContextDto(
        platform: 'IOS',
        appVersion: '1.4.2',
        buildNumber: '142',
        osVersion: 'iOS 18.1.2',
        device: 'iPhone16,1',
        route: '/equipes/mon-club/sorties/abc',
        locale: 'fr',
        timezone: 'Europe/Paris',
        teamSlug: 'mon-club',
      );
      final ClientContextDto reduced = visitorContext(full);
      expect(
        reduced,
        const ClientContextDto(
          platform: 'IOS',
          appVersion: '1.4.2',
          osVersion: 'iOS 18',
          route: '/equipes/…',
          locale: 'fr',
        ),
      );
      expect(visitorContext(reduced), reduced);
    },
  );

  test('systèmes', () {
    expect(visitorOs('Android 15 (SDK 35)'), 'Android 15');
    expect(visitorOs('iOS 18.1.2'), 'iOS 18');
    expect(visitorOs('iPadOS 17.4'), 'iOS 17');
    expect(visitorOs('Pixel de Léa'), isNull);
    expect(visitorOs('iOS 2025'), isNull);
    expect(visitorOs(null), isNull);
  });

  test('versions', () {
    expect(visitorAppVersion('1.4.2'), '1.4.2');
    expect(visitorAppVersion('1.4.2+142'), kUnknownVersion);
    expect(visitorAppVersion('unknown'), kUnknownVersion);
    expect(visitorAppVersion(null), kUnknownVersion);
  });

  test('écrans et chemins d\'API', () {
    expect(visitorRoute('/connexion'), '/connexion');
    expect(visitorRoute('/'), '/');
    expect(visitorRoute('/0612345678'), '/…');
    expect(visitorApiPath('/api/auth/login'), '/api/auth/login');
    expect(
      visitorApiPath('/api/auth/passkeys/0j6fq2zyd3kxb'),
      '/api/auth/passkeys/…',
    );
    expect(visitorApiPath('/api/teams/mon-club/rides'), '/api/teams/…');
  });

  test('du journal, seuls les appels en échec restent, sans la flèche', () {
    final List<ClientLogEntryDto> kept = visitorLogs(<ClientLogEntryDto>[
      entry('navigation', '/equipes/mon-club'),
      entry('error', 'StateError: Léa'),
      entry('http', 'un texte libre'),
      entry('http', 'POST /api/auth/login → 401 INVALID_CREDENTIALS'),
      entry('http', 'GET /api/teams/mon-club → connectionError'),
    ]);
    expect(kept.map((ClientLogEntryDto e) => e.message), <String>[
      'POST /api/auth/login 401 INVALID_CREDENTIALS',
      'GET /api/teams/… connectionError',
    ]);
    // Réduire deux fois ne change rien : le serveur relit la forme du site.
    expect(visitorLogs(kept), kept);

    final List<ClientLogEntryDto> many = List<ClientLogEntryDto>.generate(
      60,
      (_) => entry('http', 'GET /api/config → 500'),
    );
    expect(visitorLogs(many), hasLength(kVisitorMaxLogs));
  });

  test('un rapport d\'erreur garde son erreur, réduit le reste', () {
    const ClientErrorDto error = ClientErrorDto(
      type: 'StateError',
      message: 'Bad state: boom',
      stack: '#0 main (package:pedalons/main.dart:1:1)',
    );
    final ErrorReportRequest reduced = visitorErrorReport(
      ErrorReportRequest(
        context: const ClientContextDto(
          platform: 'ANDROID',
          appVersion: '1.4.2',
          device: 'Pixel 8',
          teamSlug: 'mon-club',
        ),
        error: error,
        logs: <ClientLogEntryDto>[entry('navigation', '/equipes/mon-club')],
      ),
    );
    expect(reduced.error, error);
    expect(reduced.context.device, isNull);
    expect(reduced.context.teamSlug, isNull);
    expect(reduced.logs, isEmpty);
  });
}
