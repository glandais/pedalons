import 'dart:math' as math;

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:patrol/patrol.dart';
import 'package:flutter/rendering.dart'
    show HitTestEntry, RenderBox, RenderParagraph, TextBox;
import 'package:pedalons/config/app_config.dart';
import 'package:pedalons/core/pdl/pdl_action_bar.dart' show PdlActionBar;
import 'package:pedalons/core/pdl/pdl_app_bar.dart' show PdlAppBar;
import 'package:pedalons/core/pdl/pdl_bottom_tabs.dart' show PdlBottomTabs;
import 'package:pedalons/core/pdl/pdl_pinned_toolbar.dart'
    show PdlPinnedToolbar;

import '../patrol_test/api/api_clients.dart';
import '../patrol_test/api/backend_client.dart';
import '../patrol_test/common.dart';
import '../patrol_test/modules/modules.dart';

export 'package:easy_localization/easy_localization.dart'
    show StringTranslateExtension;
export 'package:flutter_test/flutter_test.dart' show find;
export 'package:pedalons/api/generated/export.dart'
    show GpsServiceType, ReportQueueStatus, ReportReason;
export 'package:pedalons/core/pdl/map/pdl_map_hero.dart' show PdlMapLegend;
export 'package:pedalons/core/pdl/pdl_button.dart' show PdlButton;
export 'package:pedalons/keys.dart';

export '../patrol_test/api/device_seed.dart';
export '../patrol_test/api/messaging_seed.dart';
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

  /// Adds to the page's answers those of the scene [name] (`sceneAnswers`, `answers.ts`), for the
  /// screens opened from here on; null takes them back.
  Future<void> scene(String? name) =>
      _api.post<void>('/help-captures/scene', data: {'scene': name});

  /// How many climbs the club's route [slug] has.
  Future<int> climbsOf(TestUser who, String slug) async {
    final Json route = await backend.get(
      who,
      '/api/teams/${club.team}/routes/$slug',
    );
    return (route['tracks'] as List)
        .cast<Json>()
        .map((Json track) => (track['climbs'] as List?)?.length ?? 0)
        .fold<int>(0, (int a, int b) => a + b);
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
  /// [above] keeps that much of what comes before it, its section's title for instance; a line the
  /// bar would cut is scrolled away rather than left half drawn.
  Future<void> bringToTop(Key key, {double above = 0}) async {
    await modules.ride.scrolledIntoView(key);
    final element = $.tester.element(find.byKey(key));
    await Scrollable.ensureVisible(element);
    final position = Scrollable.of(element).position;
    position.jumpTo(math.max(0, position.pixels - above));
    await $.pump(const Duration(milliseconds: 500));
    await _hideCutTop();
  }

  /// Scrolls the page to its very top, for a picture that starts with its first block.
  Future<void> bringToStart(Key anchor) async {
    final element = $.tester.element(find.byKey(anchor));
    Scrollable.of(element).position.jumpTo(0);
    await $.pump(const Duration(milliseconds: 500));
  }

  /// Scrolls the page so that [key] sits whole between the bar and the pinned bottom bar, at least
  /// [margin] away from the latter. [above] is a control that covers the bottom of a sheet, whose
  /// save button is no pinned bar of the page.
  Future<void> bringClear(Key key, {double margin = 16, Key? above}) async {
    if (above == null && isClear(find.byKey(key), margin: margin)) return;
    await modules.ride.scrolledIntoView(key);
    final element = $.tester.element(find.byKey(key));
    await Scrollable.ensureVisible(element);
    final Rect rect = _rectOf(find.byKey(key));
    final double limit =
        (above == null
            ? _pinnedBottom(_screen().height)
            : _rectOf(find.byKey(above)).top) -
        margin;
    final ScrollableState? scrollable = Scrollable.maybeOf(
      element,
      axis: Axis.vertical,
    );
    if (scrollable != null && rect.bottom > limit) {
      final position = scrollable.position;
      position.jumpTo(
        (position.pixels + rect.bottom - limit).clamp(
          position.minScrollExtent,
          position.maxScrollExtent,
        ),
      );
      await $.pump(const Duration(milliseconds: 500));
    }
    await _hideCutTop();
  }

  /// Whether [finder] is on screen whole, between the title bar and the pinned bottom bar.
  bool isClear(Finder finder, {double margin = 8}) {
    if (finder.evaluate().isEmpty) return false;
    final Rect rect = _rectOf(finder);
    final double statusBottom =
        $.tester.view.viewPadding.top / $.tester.view.devicePixelRatio;
    return rect.top >= _barBottom(statusBottom) + margin &&
        rect.bottom <= _pinnedBottom(_screen().height) - margin;
  }

  /// Waits until [key] is no longer on screen: a state the app leaves by itself, « provisoire »
  /// while an elevation profile is refined, for instance.
  Future<void> waitUntilGone(
    Key key, {
    Duration timeout = const Duration(seconds: 90),
  }) async {
    final DateTime deadline = DateTime.now().add(timeout);
    while (find.byKey(key).evaluate().isNotEmpty) {
      if (DateTime.now().isAfter(deadline)) {
        throw TestFailure('$key is still on screen');
      }
      await $.pump(const Duration(milliseconds: 500));
    }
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
  /// [region], with a ring around each of [highlight] and around the union of each group of
  /// [surround]. A ring out of the picture fails the scenario.
  ///
  /// The band never starts or ends through a line of text, nor through the page's bars: it ends just
  /// above a pinned bottom bar and takes the title bar whole.
  Future<void> shot(
    String id, {
    List<Finder> region = const <Finder>[],
    List<Finder> highlight = const <Finder>[],
    List<List<Finder>> surround = const <List<Finder>>[],
  }) async {
    // The last tap's ripple, and the binding's own mark where the finger was.
    await $.pump(const Duration(seconds: 2));
    await _hideCutTop();
    final view = $.tester.view;
    final double scale = view.devicePixelRatio;
    final Size screen = _screen();
    final double statusBottom = view.viewPadding.top / scale;
    final double screenBottom = screen.height - view.viewPadding.bottom / scale;
    final List<Rect> rings = <Rect>[
      ...highlight.map(_ringRectOf),
      ...surround.map(
        (List<Finder> group) => group
            .map(_ringRectOf)
            .reduce((Rect a, Rect b) => a.expandToInclude(b)),
      ),
    ];
    double top = statusBottom;
    double bottom = screenBottom;
    final double barBottom = _barBottom(statusBottom);
    final double pinnedTop = _pinnedBottom(screenBottom);
    if (region.isNotEmpty) {
      final List<Rect> rects = region.map(_rectOf).toList();
      const double padding = 12;
      final double first = rects.map((r) => r.top).reduce(math.min);
      final double last = rects.map((r) => r.bottom).reduce(math.max);
      // A band that would start inside the title bar takes it whole.
      top = first - padding < barBottom
          ? statusBottom
          : math.max(top, first - padding);
      bottom = math.min(bottom, math.min(last + padding, pinnedTop));
      if (top > statusBottom) {
        top = math.min(_pastCutLines(top), first);
      }
      // A region that goes on under the bottom bar is cut there, between two lines.
      bottom = last <= bottom
          ? math.max(_beforeCutLines(bottom), last)
          : _beforeCutLines(bottom);
    } else {
      // The bar stays in the picture unless a line of text runs under it.
      final double cutAtBar = _beforeCutLines(pinnedTop);
      bottom = cutAtBar < pinnedTop ? cutAtBar : _beforeCutLines(bottom);
    }
    for (final Rect ring in rings) {
      // A ring on the bottom bar brings the whole bar back.
      if (ring.bottom > bottom) {
        bottom = ring.bottom > pinnedTop
            ? screenBottom
            : math.min(ring.bottom + 8, screenBottom);
      }
      if (ring.top < top || ring.bottom > bottom) {
        throw TestFailure('$id: a ring is out of the picture ($ring)');
      }
    }
    await _api.post<void>(
      '/help-captures/shot',
      data: {
        'id': id,
        'language': language,
        'scale': scale,
        'crop': _json(Rect.fromLTRB(0, top, screen.width, bottom)),
        'rings': rings.map(_json).toList(),
      },
    );
  }

  Size _screen() => $.tester.view.physicalSize / $.tester.view.devicePixelRatio;

  Rect _rectOf(Finder finder) => $.tester.getRect(finder);

  /// The rect to ring: that of [finder], or, for a Material text field, with the rise of its
  /// floating label, which the ring would cross otherwise.
  Rect _ringRectOf(Finder finder) {
    final Rect rect = _rectOf(finder);
    final Finder decorators = find.descendant(
      of: finder,
      matching: find.byType(InputDecorator),
      matchRoot: true,
    );
    if (decorators.evaluate().isEmpty) return rect;
    final InputDecorator decorator =
        decorators.evaluate().first.widget as InputDecorator;
    final InputDecoration decoration = decorator.decoration;
    final bool labelled =
        decoration.labelText != null || decoration.label != null;
    final bool floats =
        decorator.isFocused ||
        !decorator.isEmpty ||
        decoration.floatingLabelBehavior == FloatingLabelBehavior.always;
    if (!labelled || !floats) return rect;
    final Rect field = _rectOf(decorators.first);
    // The label sits astride the top border.
    return Rect.fromLTRB(
      rect.left,
      math.min(rect.top, field.top - _labelRise),
      rect.right,
      rect.bottom,
    );
  }

  static const double _labelRise = 8;

  /// Where the title bar ends: the bar, then the toolbar pinned right under it if there is one.
  double _barBottom(double statusBottom) {
    double edge = statusBottom;
    for (final Element e in <Element>[
      ...find.byType(PdlAppBar).evaluate(),
      ...find.byType(AppBar).evaluate(),
    ]) {
      final Rect? rect = _boxOf(e);
      if (rect != null && rect.top <= statusBottom + 1 && _barShows(e, rect)) {
        edge = math.max(edge, rect.bottom);
      }
    }
    for (final Element e in find.byType(PdlPinnedToolbar).evaluate()) {
      final Rect? rect = _boxOf(e);
      if (rect != null &&
          rect.top <= edge + 2 &&
          rect.bottom > edge &&
          _barShows(e, rect)) {
        edge = rect.bottom;
      }
    }
    return edge;
  }

  /// Where a bar pinned to the bottom starts, [screenBottom] when there is none.
  double _pinnedBottom(double screenBottom) {
    double edge = screenBottom;
    for (final Element e in <Element>[
      ...find.byType(PdlActionBar).evaluate(),
      ...find.byType(PdlBottomTabs).evaluate(),
    ]) {
      final Rect? rect = _boxOf(e);
      if (rect != null &&
          rect.bottom >= screenBottom - 1 &&
          _barShows(e, rect)) {
        edge = math.min(edge, rect.top);
      }
    }
    return edge;
  }

  Rect? _boxOf(Element element) {
    final RenderObject? object = element.renderObject;
    if (object is! RenderBox || !object.attached || !object.hasSize) {
      return null;
    }
    return object.localToGlobal(Offset.zero) & object.size;
  }

  /// Whether [element] is what the screen shows at [point]: a page under an open sheet is still
  /// there, its bars and its text too, and must not weigh on the band.
  bool _shows(Element element, Offset point) => $.tester
      .hitTestOnBinding(point)
      .path
      .any((HitTestEntry entry) => entry.target == element.renderObject);

  bool _barShows(Element element, Rect rect) => <double>[0.1, 0.5, 0.9].any(
    (double x) =>
        _shows(element, Offset(rect.left + rect.width * x, rect.center.dy)),
  );

  /// The boxes of the lines of text on screen, with the element that draws each.
  List<({Rect box, Element element})> _lines() {
    final List<({Rect box, Element element})> lines = [];
    for (final Element e in find.byType(RichText).evaluate()) {
      final RenderObject? object = e.renderObject;
      if (object is! RenderParagraph || !object.attached || !object.hasSize) {
        continue;
      }
      final Offset origin = object.localToGlobal(Offset.zero);
      final int length = object.text.toPlainText().length;
      if (length == 0) continue;
      for (final TextBox box in object.getBoxesForSelection(
        TextSelection(baseOffset: 0, extentOffset: length),
      )) {
        lines.add((box: box.toRect().shift(origin), element: e));
      }
    }
    return lines;
  }

  bool _cuts(double edge, ({Rect box, Element element}) line) =>
      line.box.top < edge - 0.5 && line.box.bottom > edge + 0.5;

  bool _showsUnder(double edge, ({Rect box, Element element}) line) => _shows(
    line.element,
    Offset(line.box.center.dx, (edge + line.box.bottom) / 2),
  );

  /// [edge] moved above the lines of text it would cut through.
  double _beforeCutLines(double edge) {
    double result = edge;
    for (final line in _lines()) {
      if (_cuts(edge, line) &&
          _shows(
            line.element,
            Offset(line.box.center.dx, (line.box.top + edge) / 2),
          )) {
        result = math.min(result, line.box.top - 2);
      }
    }
    return result;
  }

  /// [edge] moved below the lines of text it would cut through.
  double _pastCutLines(double edge) {
    double result = edge;
    for (final line in _lines()) {
      if (_cuts(edge, line) && _showsUnder(edge, line)) {
        result = math.max(result, line.box.bottom + 2);
      }
    }
    return result;
  }

  /// Scrolls away the lines of text the title bar cuts through, down to a few of them.
  Future<void> _hideCutTop() async {
    for (var i = 0; i < 6; i++) {
      final double edge = _barBottom(
        $.tester.view.viewPadding.top / $.tester.view.devicePixelRatio,
      );
      double delta = 0;
      double back = 0;
      Element? holder;
      for (final line in _lines()) {
        if (_cuts(edge, line) && _showsUnder(edge, line)) {
          final double d = line.box.bottom - edge + 1;
          if (d > delta) {
            delta = d;
            back = edge - line.box.top + 8;
            holder = line.element;
          }
        }
      }
      if (holder == null) return;
      final ScrollableState? scrollable = Scrollable.maybeOf(
        holder,
        axis: Axis.vertical,
      );
      if (scrollable == null) return;
      final ScrollPosition position = scrollable.position;
      // At the end of the page there is nothing left to scroll away: the line is shown whole.
      final double target = position.pixels + delta <= position.maxScrollExtent
          ? position.pixels + delta
          : math.max(position.minScrollExtent, position.pixels - back);
      if (target == position.pixels) return;
      position.jumpTo(target);
      await $.pump(const Duration(milliseconds: 100));
    }
  }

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
