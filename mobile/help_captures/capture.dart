import 'dart:math' as math;

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:patrol/patrol.dart';
import 'package:pedalons/config/app_config.dart';
import 'package:pedalons/core/material.dart';

import '../patrol_test/common.dart';
import '../patrol_test/modules/modules.dart';

export '../patrol_test/common.dart';
export '../patrol_test/modules/modules.dart';

/// The club of the language being captured, as `screenshots/seed.py --target e2e` left it.
typedef DemoClub = ({String team, String ride, List<String> groups});

/// The tools of a help-centre scenario in the app — the twin of `frontend/e2e/help/capture.ts`,
/// whose README covers both: a demo account, and [shot], which asks `scripts/help-captures.mjs` for
/// the picture. Only `adb` sees the maps and the system's own drawing; the app knows where its
/// widgets are.
final class HelpCapture {
  HelpCapture(this.$, this.language) : modules = Modules($);

  static const String _url = String.fromEnvironment('HELP_CAPTURES_URL');
  static final List<String> languages = const String.fromEnvironment(
    'HELP_CAPTURES_LANGUAGES',
  ).split('+');
  static final List<String> _pages = const String.fromEnvironment(
    'HELP_CAPTURES_PAGES',
  ).split('+');

  /// Whether [page] was asked for: no name at all asks for every page.
  static bool wants(String page) =>
      _pages.every((String name) => name.isEmpty) || _pages.contains(page);

  final PatrolIntegrationTester $;
  final String language;
  final Modules modules;
  final Dio _host = Dio(BaseOptions(baseUrl: _url));
  final Dio _api = Dio(BaseOptions(baseUrl: AppConfig.apiBaseUrl));

  late final Json _demo;
  late final DemoClub club;

  Future<void> load() async {
    _demo = (await _host.get<Json>('/demo')).data!;
    final Json json = (_demo['clubs'] as Json)[language] as Json;
    club = (
      team: json['team'] as String,
      ride: json['ride'] as String,
      groups: (json['groups'] as List<dynamic>).cast<String>(),
    );
  }

  /// A session of [account] (`viewer`, the club's member, or `julien`, its administrator), its
  /// language and the light theme set on the account: the app follows them.
  Future<TestUser> signIn(String account) async {
    final Json known =
        (_demo['accounts'] as Json)[account == 'viewer'
                ? 'viewer-$language'
                : account]
            as Json;
    final Json auth = (await _api.post<Json>(
      '/api/auth/login',
      data: {'email': known['email'], 'password': known['password']},
    )).data!;
    final TestUser user = TestUser(
      id: known['id'] as String,
      email: known['email'] as String,
      password: known['password'] as String,
      displayName: known['name'] as String,
      accessToken: auth['accessToken'] as String,
      refreshToken: auth['refreshToken'] as String,
    );
    await _api.patch<void>(
      '/api/users/me/preferences',
      data: {'language': language, 'theme': 'LIGHT'},
      options: Options(headers: {'Authorization': 'Bearer ${user.accessToken}'}),
    );
    return user;
  }

  /// Scrolls the page so that [key] sits at the top of it, under the bar: Patrol's own scroll stops
  /// as soon as the widget's first pixels are in.
  Future<void> bringToTop(Key key) async {
    await modules.ride.scrolledIntoView(key);
    final element = $.tester.element(find.byKey(key));
    await Scrollable.ensureVisible(element);
    await $.pump(const Duration(milliseconds: 500));
  }

  /// Waits for the bottom message (« Invitation envoyée… ») to leave by itself.
  Future<void> waitUntilNoMessage() async {
    final DateTime deadline = DateTime.now().add(const Duration(seconds: 20));
    while (find.byType(SnackBar).evaluate().isNotEmpty) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('a message is still on screen');
      }
      await $.pump(const Duration(milliseconds: 200));
    }
  }

  /// Leaves the picture [id]: the screen without the system's bars, or the band of it that holds
  /// [region], with a ring around each of [highlight]. A ring out of the picture fails the scenario.
  Future<void> shot(
    String id, {
    List<Key> region = const <Key>[],
    List<Key> highlight = const <Key>[],
  }) async {
    // The last tap's ripple, and the binding's own mark where the finger was.
    await $.pump(const Duration(seconds: 2));
    final view = $.tester.view;
    final double scale = view.devicePixelRatio;
    final Size screen = view.physicalSize / scale;
    double top = view.viewPadding.top / scale;
    double bottom = screen.height - view.viewPadding.bottom / scale;
    if (region.isNotEmpty) {
      final List<Rect> rects = region.map(_rectOf).toList();
      const double padding = 12;
      top = math.max(top, rects.map((r) => r.top).reduce(math.min) - padding);
      bottom = math.min(
        bottom,
        rects.map((r) => r.bottom).reduce(math.max) + padding,
      );
    }
    for (final Key key in highlight) {
      final Rect rect = _rectOf(key);
      if (rect.top < top || rect.bottom > bottom) {
        throw TestFailure('$id: $key is out of the picture ($rect)');
      }
    }
    await _host.post<void>(
      '/shot',
      data: {
        'id': id,
        'language': language,
        'scale': scale,
        'crop': _json(Rect.fromLTRB(0, top, screen.width, bottom)),
        'rings': highlight.map(_rectOf).map(_json).toList(),
      },
    );
  }

  Rect _rectOf(Key key) => $.tester.getRect(find.byKey(key));

  Json _json(Rect rect) => {
    'x': rect.left,
    'y': rect.top,
    'width': rect.width,
    'height': rect.height,
  };
}

/// One scenario per page and language: [page] is the help page's id, as in `helpCatalog.ts`.
void captureHelpPage(
  String page,
  Future<void> Function(HelpCapture capture) scenario,
) {
  if (!HelpCapture.wants(page)) return;
  for (final String language in HelpCapture.languages) {
    testApp('$page ($language)', ($, modules, apiClients) async {
      final HelpCapture capture = HelpCapture($, language);
      await capture.load();
      await scenario(capture);
    });
  }
}
