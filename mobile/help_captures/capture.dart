import 'dart:math' as math;

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:patrol/patrol.dart';
import 'package:pedalons/config/app_config.dart';

import '../patrol_test/api/api_clients.dart';
import '../patrol_test/api/backend_client.dart';
import '../patrol_test/common.dart';
import '../patrol_test/modules/modules.dart';

export 'package:easy_localization/easy_localization.dart'
    show StringTranslateExtension;
export 'package:flutter_test/flutter_test.dart' show find;
export 'package:pedalons/api/generated/export.dart'
    show GpsServiceType, ReportReason;
export 'package:pedalons/core/pdl/pdl_button.dart' show PdlButton;
export 'package:pedalons/keys.dart';

export '../patrol_test/api/device_seed.dart';
export '../patrol_test/api/teams_content_seed.dart';
export '../patrol_test/common.dart';
export '../patrol_test/modules/modules.dart';

/// The club of the language being captured, as `screenshots/seed.py --target e2e` left it.
typedef DemoClub = ({
  String team,
  String ride,
  String trip,
  List<String> posts,
  List<String> groups,
  Map<String, String> routes,
  String openTeam,
  String openTeamSearch,
});

/// The tools of a help-centre scenario in the app — the twin of `frontend/e2e/help/capture.ts`,
/// whose README covers both: a demo account, and [shot], which asks `scripts/help-captures.mjs` for
/// the picture. Only `adb` sees the maps and the system's own drawing; the app knows where its
/// widgets are.
///
/// The app's API is that same script (`API_BASE_URL`): it relays the e2e stack and puts right the few
/// answers production gives otherwise (`frontend/e2e/help/answers.ts`).
final class HelpCapture {
  HelpCapture(this.$, this.language) : modules = Modules($);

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
  final BackendClient backend = ApiClients().backend;
  final Dio _api = Dio(BaseOptions(baseUrl: AppConfig.apiBaseUrl));

  late final Json _demo;
  late final DemoClub club;

  Future<void> start(String page) async {
    _demo = (await _api.post<Json>(
      '/help-captures/start',
      data: {'page': page, 'language': language},
    )).data!;
    final Json json = (_demo['clubs'] as Json)[language] as Json;
    club = (
      team: json['team'] as String,
      ride: json['ride'] as String,
      trip: json['trip'] as String,
      posts: (json['posts'] as List<dynamic>).cast<String>(),
      groups: (json['groups'] as List<dynamic>).cast<String>(),
      routes: (json['routes'] as Json).cast<String, String>(),
      openTeam: json['openTeam'] as String,
      openTeamSearch: json['openTeamSearch'] as String,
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
      options: Options(
        headers: {'Authorization': 'Bearer ${user.accessToken}'},
      ),
    );
    return user;
  }

  /// Opens [path] in the app, signed in as [user].
  Future<void> open(TestUser user, String path) async {
    await openAppSignedIn($, user, locale: language);
    await openLink($, path);
  }

  /// The slug of the seed's ad of a bike for sale (`frontend/e2e/help/content.ts`, `seedAd`).
  Future<String> seedAd(TestUser who) async {
    final name = language == 'fr'
        ? 'Vélo route carbone, taille M'
        : 'Carbon road bike, size M';
    final Json list = await backend.get(
      who,
      '/api/teams/${club.team}/classifieds',
      query: {'size': 100},
    );
    final ad = (list['ads'] as List).cast<Json>().where(
      (a) => a['name'] == name,
    );
    if (ad.isEmpty) throw TestFailure('no ad « $name »: run the seed');
    return ad.first['slug'] as String;
  }

  /// A GET whose answer is a list (`backend.get` reads an object).
  Future<List<Json>> getList(TestUser who, String path) async =>
      ((await _api.get<List<dynamic>>(
        path,
        options: Options(
          headers: {'Authorization': 'Bearer ${who.accessToken}'},
        ),
      )).data!).cast<Json>();

  /// What a scenario of the site made and the app's reads (`frontend/e2e/help/content.ts`): the
  /// site's scenario of [page] runs first.
  Never missing(String what, String page) =>
      throw TestFailure('no $what: node scripts/help-captures.mjs site $page');

  /// Uploads the lake's route as a GPX file of [who], named [name]; its id.
  Future<String> uploadGpxFile(TestUser who, String name) async {
    final Json route = await backend.get(
      await signIn('julien'),
      '/api/teams/${club.team}/routes/${club.routes['lac']}',
    );
    final List<dynamic> line =
        ((route['tracks'] as List).first as Json)['line']['coordinates']
            as List<dynamic>;
    final String points = line
        .map(
          (dynamic p) =>
              '<trkpt lat="${p[1]}" lon="${p[0]}"><ele>${p[2]}</ele></trkpt>',
        )
        .join();
    final Json preview = (await _api.post<Json>(
      '/api/gpx-previews',
      data: FormData.fromMap({
        'gpxFile': MultipartFile.fromString(
          '<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Pedalons" '
          'xmlns="http://www.topografix.com/GPX/1/1"><trk><name>$name</name>'
          '<trkseg>$points</trkseg></trk></gpx>',
          filename: 'lake.gpx',
        ),
      }),
      options: Options(headers: {'Authorization': 'Bearer ${who.accessToken}'}),
    )).data!;
    return preview['id'] as String;
  }

  Future<void> deleteGpxFiles(TestUser who) async {
    final Json files = await backend.get(who, '/api/gpx-previews');
    for (final Json file in (files['previews'] as List).cast<Json>()) {
      await backend.status(who, 'DELETE', '/api/gpx-previews/${file['id']}');
    }
  }

  /// Scrolls the page so that [key] sits at the top of it, under the bar: Patrol's own scroll stops
  /// as soon as the widget's first pixels are in.
  /// [above] keeps that much of what comes before it, its section's title for instance.
  Future<void> bringToTop(Key key, {double above = 0}) async {
    await modules.ride.scrolledIntoView(key);
    final element = $.tester.element(find.byKey(key));
    await Scrollable.ensureVisible(element);
    final position = Scrollable.of(element).position;
    position.jumpTo(math.max(0, position.pixels - above));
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
    List<Finder> region = const <Finder>[],
    List<Finder> highlight = const <Finder>[],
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
    for (final Finder finder in highlight) {
      final Rect rect = _rectOf(finder);
      if (rect.top < top || rect.bottom > bottom) {
        throw TestFailure('$id: $finder is out of the picture ($rect)');
      }
    }
    await _api.post<void>(
      '/help-captures/shot',
      data: {
        'id': id,
        'language': language,
        'scale': scale,
        'crop': _json(Rect.fromLTRB(0, top, screen.width, bottom)),
        'rings': highlight.map(_rectOf).map(_json).toList(),
      },
    );
  }

  Rect _rectOf(Finder finder) => $.tester.getRect(finder);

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
      await capture.start(page);
      await scenario(capture);
    });
  }
}
