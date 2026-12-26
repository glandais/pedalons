import 'dart:convert';
import 'dart:io';

import 'package:easy_localization/src/localization.dart';
import 'package:easy_localization/src/translations.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/config/paths.dart';
import 'package:pedalons/core/logging/app_log.dart';
import 'package:pedalons/core/pdl/pdl_banner.dart';
import 'package:pedalons/core/pdl/pdl_image_viewer.dart';
import 'package:pedalons/core/pdl/pdl_markdown_body.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/utils/link_launcher.dart';
import 'package:pedalons/core/widgets/authenticated_image.dart';
import 'package:pedalons/core/widgets/markdown_content.dart';
import 'package:photo_view/photo_view.dart';

/// F-TE-10 / F-DE-6 — le lien markdown était **stylé mais inerte** :
/// `LinkConfig` sans `onTap` n'attache aucun `TapGestureRecognizer`, et
/// `markdown_widget` se contentait de souligner en bleu une inscription qui
/// n'ouvrait rien.
///
/// Ce fichier prouve trois choses, dans cet ordre de sévérité :
///
/// 1. **aucun lien n'est inerte** — le recognizer est bien attaché, et le tap
///    produit un effet observable ;
/// 2. la résolution suit les trois temps du plan §1.3.5 — interne, système,
///    bandeau — et **jamais rien de silencieux** ;
/// 3. la feuille de style tient ses promesses vérifiables : table de 4 colonnes
///    qui défile sans faire déborder la page, emoji préservés, code copiable.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() {
    final Map<String, dynamic> fr = json.decode(
      File('assets/l10n/fr.json').readAsStringSync(),
    ) as Map<String, dynamic>;
    Localization.load(
      const Locale('fr'),
      translations: Translations(fr),
      fallbackTranslations: Translations(fr),
    );
  });

  tearDown(() => debugLinkOpener = null);

  // docs/LEDGER_*.md API-200 : l'adresse de retour d'une application externe,
  // confiée au système sans passer par les routes de l'app.
  group('openExternally', () {
    test('confie l\'URL telle quelle, même du domaine courant', () async {
      final List<Uri> opened = <Uri>[];
      debugLinkOpener = (Uri url) async {
        opened.add(url);
        return true;
      };
      final Uri url = Uri.parse('https://www.pedalons.fr/oauth/cb?code=c0d3');

      expect(await openExternally(url), isTrue);
      expect(opened, <Uri>[url]);
    });

    test('un refus ou une exception rendent false', () async {
      debugLinkOpener = (Uri url) async => false;
      expect(await openExternally(Uri.parse('myapp://cb?code=c')), isFalse);

      debugLinkOpener = (Uri url) async => throw PlatformException(code: 'x');
      expect(await openExternally(Uri.parse('myapp://cb?code=c')), isFalse);
    });

    test('le refus laisse une trace au journal, sans l\'URL', () async {
      final int before = AppLog.instance.entries.length;
      debugLinkOpener = (Uri url) async => throw PlatformException(code: 'x');
      await openExternally(Uri.parse('myapp://cb?code=s3cr3t'));

      final List<AppLogEntry> added = AppLog.instance.entries.sublist(before);
      expect(added, hasLength(1));
      expect(added.single.source, 'link');
      expect(added.single.message, isNot(contains('s3cr3t')));
    });

    test('openWebPage : le refus est journalisé sans query string', () async {
      final int before = AppLog.instance.entries.length;
      debugLinkOpener = (Uri url) async =>
          throw Exception('échec https://x.fr/a?token=s3cr3t');
      expect(await openWebPage('/equipes/x'), isFalse);

      final List<AppLogEntry> added = AppLog.instance.entries.sublist(before);
      expect(added, hasLength(1));
      expect(added.single.message, isNot(contains('s3cr3t')));
    });
  });

  group('internalLocationFor', () {
    test('reconnaît une route du domaine courant, dans les deux locales', () {
      expect(
        internalLocationFor('https://www.pedalons.fr/equipes/vc/sorties/rando'),
        '/equipes/vc/sorties/rando',
      );
      expect(
        internalLocationFor('https://www.pedalons.fr/teams/vc/rides/ride'),
        '/teams/vc/rides/ride',
      );
      // Le `www.` n'est pas une différence de domaine.
      expect(
        internalLocationFor('https://pedalons.fr/equipes/vc'),
        '/equipes/vc',
      );
    });

    test('reconnaît un lien relatif, écrit sans domaine', () {
      expect(
        internalLocationFor('/equipes/vc/articles/mon-article'),
        '/equipes/vc/articles/mon-article',
      );
      expect(internalLocationFor('/'), '/');
    });

    // docs/LEDGER_*.md MOB-178 : un aperçu GPX partagé s'ouvre dans l'app,
    // sa carte aussi.
    test('un lien d’aperçu GPX reste dans l’app', () {
      for (final String link in <String>[
        '/outils-gpx/0n1x3v5k7q9s2',
        '/outils-gpx/0n1x3v5k7q9s2/carte',
        '/gpx-tools/0n1x3v5k7q9s2/map',
        '/outils-gpx/mes-fichiers',
      ]) {
        expect(internalLocationFor(link), link, reason: link);
      }
    });

    test('conserve la requête et le fragment', () {
      expect(
        internalLocationFor('/parcours?tri=distance#haut'),
        '/parcours?tri=distance#haut',
      );
    });

    // docs/LEDGER_*.md API-200 : le consentement OAuth s'ouvre dans l'app,
    // la demande entière avec lui.
    test(
      'le lien d\'autorisation OAuth reste dans l\'app, requête comprise',
      () {
        const String query =
            'response_type=code&client_id=Test&redirect_uri=myapp%3A%2F%2Fcb'
            '&state=x';
        expect(
          internalLocationFor('https://www.pedalons.fr/oauth/authorize?$query'),
          '/oauth/authorize?$query',
        );
      },
    );

    test('un autre domaine reste externe, même sur un chemin connu', () {
      expect(
        internalLocationFor('https://strava.com/equipes/vc/sorties/rando'),
        isNull,
      );
    });

    test('un chemin inconnu du contrat reste externe', () {
      expect(
        internalLocationFor('https://www.pedalons.fr/blog/2026/juillet'),
        isNull,
      );
    });

    test('les schémas non http ne sont jamais internes', () {
      for (final String href in const <String>[
        'mailto:contact@pedalons.fr',
        'tel:+33600000000',
        'webcal://www.pedalons.fr/api/calendar/ics',
      ]) {
        expect(internalLocationFor(href), isNull, reason: href);
      }
    });

    test('une page du site sans écran dans l\'app part dans le navigateur', () {
      for (final String path in PathVariants.features().values) {
        expect(
          internalLocationFor('https://www.pedalons.fr$path'),
          isNull,
          reason: path,
        );
      }
    });

    test('une ancre seule ne renvoie pas à l\'accueil', () {
      // Sans garde-fou, `#section` se résout en chemin vide, donc en `/` : un
      // lien intra-page éjecterait le lecteur vers l'accueil.
      expect(internalLocationFor('#section'), isNull);
      expect(internalLocationFor(''), isNull);
    });

    test('couvre toutes les entrées de PathVariants', () {
      // `paths.generated.dart` est régénéré depuis `contracts/routes.yaml` :
      // une route ajoutée au contrat et oubliée ici partirait dans le
      // navigateur au lieu de s'ouvrir dans l'app. Le test lit la source.
      final String source = File('lib/config/paths.generated.dart')
          .readAsStringSync();
      final String variants = source.substring(
        source.indexOf('class PathVariants'),
      );
      final Set<String> declared = RegExp(r'static Map<String, String> (\w+)\(')
          .allMatches(variants)
          .map((RegExpMatch m) => m.group(1)!)
          .toSet();

      expect(declared, isNotEmpty);
      expect(
        <String>{...internalRouteTemplates.keys, ...webOnlyRouteIds},
        declared,
        reason:
            'Toute entrée de PathVariants doit avoir son motif dans '
            'internalRouteTemplates, sinon le lien interne part dehors.',
      );
    });
  });

  group('cartes plein écran du site', () {
    // Liens d'app (AASA, manifeste) : l'app ouvre la fiche, qui montre la
    // même carte (`appParent` de contracts/routes.yaml).
    const Map<String, String> cartes = <String, String>{
      '/teams/vc/rides/r1/map': '/teams/vc/rides/r1',
      '/equipes/vc/sorties/r1/carte': '/equipes/vc/sorties/r1',
      '/teams/vc/rides/r1/groups/g1/map': '/teams/vc/rides/r1/groups/g1',
      '/equipes/vc/sorties/r1/groupes/g1/carte':
          '/equipes/vc/sorties/r1/groupes/g1',
      '/teams/vc/trips/t1/stages/s1/map': '/teams/vc/trips/t1/stages/s1',
      '/teams/vc/routes/map': '/teams/vc/routes',
      '/equipes/vc/parcours/carte': '/equipes/vc/parcours',
      '/teams/vc/routes/p1/map': '/teams/vc/routes/p1',
      '/equipes/vc/parcours/p1/carte': '/equipes/vc/parcours/p1',
    };

    test('chaque carte s\'ouvre sur sa fiche, requête conservée', () {
      cartes.forEach((String carte, String fiche) {
        expect(isSitePageLocation(carte), isFalse, reason: carte);
        expect(appLocationFor(carte), fiche, reason: carte);
        expect(internalLocationFor(carte), fiche, reason: carte);
        expect(
          internalLocationFor('$carte?color=weather'),
          '$fiche?color=weather',
          reason: carte,
        );
      });
    });
  });

  group('isSitePageLocation', () {
    // Une page du site sans écran sous `/equipes/.*`, que le manifeste
    // Android donne quand même à l'app (docs/LEDGER_*.md MOB-59). Il n'en
    // reste plus — le générateur de parcours, le dernier, est un écran de
    // l'app depuis `MOB-154` — : un motif fictif tient lieu de la liste
    // générée, vide.
    const List<String> sitePages = <String>[
      '/teams/vc/routes/site-only',
      '/equipes/vc/parcours/site-seulement',
    ];
    setUp(
      () => debugSitePagePathPatterns = <String>[
        r'^/teams/[^/]+/routes/site-only/?$',
        r'^/equipes/[^/]+/parcours/site-seulement/?$',
      ],
    );
    tearDown(() => debugSitePagePathPatterns = null);

    test('le générateur de parcours s\'ouvre dans l\'app (MOB-154)', () {
      for (final String page in PathVariants.routeGenerate('vc').values) {
        expect(isSitePageLocation(page), isFalse, reason: page);
        expect(internalLocationFor(page), page, reason: page);
      }
    });

    test('le programme de sorties est une page du site (WEB-254)', () {
      // Une page du site sans écran sous `/equipes/.*` : le motif généré, pas
      // le motif fictif, la rend au navigateur.
      debugSitePagePathPatterns = null;
      expect(sitePagePathPatterns, hasLength(16));
      for (final String page in <String>[
        '/teams/vc/admin/ride-program',
        '/equipes/vc/admin/programme-sorties',
      ]) {
        expect(isSitePageLocation(page), isTrue, reason: page);
        expect(
          isSitePageLocation('$page?template=dimanche'),
          isTrue,
          reason: page,
        );
      }
    });

    test('les pages des paramètres sont des pages du site (WEB-414)', () {
      debugSitePagePathPatterns = null;
      const Map<String, List<String>> pages = <String, List<String>>{
        '/teams/vc/admin/settings': <String>[
          'identity',
          'departures',
          'visibility',
          'features',
          'plan',
          'webhooks',
          'delete',
        ],
        '/equipes/vc/admin/parametres': <String>[
          'identite',
          'departs',
          'visibilite',
          'fonctions',
          'offre',
          'webhooks',
          'suppression',
        ],
      };
      for (final MapEntry<String, List<String>> entry in pages.entries) {
        for (final String subject in entry.value) {
          final String page = '${entry.key}/$subject';
          expect(isSitePageLocation(page), isTrue, reason: page);
          expect(internalLocationFor(page), isNull, reason: page);
        }
      }
      // Le sommaire reste un écran de l'app.
      for (final String page in PathVariants.teamSettings('vc').values) {
        expect(isSitePageLocation(page), isFalse, reason: page);
        expect(internalLocationFor(page), page, reason: page);
      }
    });

    test('les pages de l\'équipe s\'ouvrent dans l\'app (MOB-169)', () {
      for (final String page in PathVariants.teamAdminPages('vc').values) {
        expect(isSitePageLocation(page), isFalse, reason: page);
        expect(internalLocationFor(page), page, reason: page);
      }
    });

    test('les tags de l\'équipe s\'ouvrent dans l\'app (MOB-169)', () {
      for (final String page in PathVariants.teamAdminTags('vc').values) {
        expect(isSitePageLocation(page), isFalse, reason: page);
        expect(internalLocationFor(page), page, reason: page);
        expect(
          internalLocationFor('$page?type=route'),
          '$page?type=route',
          reason: page,
        );
      }
    });

    test('la file de signalements s\'ouvre dans l\'app (MOB-168)', () {
      for (final String page in PathVariants.teamAdminReports('vc').values) {
        expect(isSitePageLocation(page), isFalse, reason: page);
        expect(internalLocationFor(page), page, reason: page);
      }
    });

    test('la gestion des membres s\'ouvre dans l\'app (MOB-167)', () {
      for (final String page in PathVariants.teamAdminMembers('vc').values) {
        expect(isSitePageLocation(page), isFalse, reason: page);
        expect(internalLocationFor(page), page, reason: page);
      }
    });

    test('les lieux de l\'équipe s\'ouvrent dans l\'app (MOB-168)', () {
      for (final String page in PathVariants.teamAdminPlaces('vc').values) {
        expect(isSitePageLocation(page), isFalse, reason: page);
        expect(internalLocationFor(page), page, reason: page);
      }
    });

    test('reconnaît les pages du site sans écran, requête comprise', () {
      for (final String page in sitePages) {
        expect(isSitePageLocation(page), isTrue, reason: page);
        expect(isSitePageLocation('$page?invite=1'), isTrue, reason: page);
        expect(internalLocationFor(page), isNull, reason: page);
      }
    });

    test('l\'éditeur de sortie s\'ouvre dans l\'app (MOB-80)', () {
      for (final String page in <String>[
        ...PathVariants.rideNew('vc').values,
        ...PathVariants.rideEdit('vc', 'rando').values,
      ]) {
        expect(isSitePageLocation(page), isFalse, reason: page);
        expect(internalLocationFor(page), page, reason: page);
      }
    });

    test('l\'éditeur de voyage s\'ouvre dans l\'app (MOB-162)', () {
      for (final String page in <String>[
        ...PathVariants.tripNew('vc').values,
        ...PathVariants.tripEdit('vc', 'ete').values,
      ]) {
        expect(isSitePageLocation(page), isFalse, reason: page);
        expect(internalLocationFor(page), page, reason: page);
      }
    });

    test('l\'éditeur de publication s\'ouvre dans l\'app (MOB-164)', () {
      for (final String page in <String>[
        ...PathVariants.postNew('vc').values,
        ...PathVariants.postEdit('vc', 'news').values,
      ]) {
        expect(isSitePageLocation(page), isFalse, reason: page);
        expect(internalLocationFor(page), page, reason: page);
      }
    });

    test('l\'éditeur d\'annonce s\'ouvre dans l\'app (MOB-158)', () {
      for (final String page in <String>[
        ...PathVariants.adNew('vc').values,
        ...PathVariants.adEdit('vc', 'velo').values,
      ]) {
        expect(isSitePageLocation(page), isFalse, reason: page);
        expect(internalLocationFor(page), page, reason: page);
      }
    });

    test('l\'éditeur de parcours s\'ouvre dans l\'app (MOB-79)', () {
      for (final String page in <String>[
        ...PathVariants.routeNew('vc').values,
        ...PathVariants.routeEdit('vc', 'boucle').values,
      ]) {
        expect(isSitePageLocation(page), isFalse, reason: page);
        expect(internalLocationFor(page), page, reason: page);
      }
    });

    test('les modèles de sortie s\'ouvrent dans l\'app (MOB-78)', () {
      for (final String page in <String>[
        ...PathVariants.rideTemplates('vc').values,
        ...PathVariants.rideTemplateNew('vc').values,
        ...PathVariants.rideTemplateEdit('vc', 'samedi').values,
      ]) {
        expect(isSitePageLocation(page), isFalse, reason: page);
        expect(internalLocationFor(page), page, reason: page);
      }
    });

    test('ne prend aucune route de l\'app pour une page du site', () {
      for (final MapEntry<String, List<String>> entry
          in internalRouteTemplates.entries) {
        for (final String template in entry.value) {
          final String location = template.split('\u0001').join('x');
          expect(
            isSitePageLocation(location),
            isFalse,
            reason: '${entry.key} : $location',
          );
        }
      }
    });
  });

  group('aucun lien inerte', () {
    testWidgets('chaque span de lien porte un TapGestureRecognizer', (
      WidgetTester tester,
    ) async {
      await _pumpMarkdown(
        tester,
        'Inscrivez-vous [ici](https://www.pedalons.fr/equipes/vc/sorties/r) '
        'ou écrivez à [contact](mailto:contact@pedalons.fr).',
      );

      final List<InlineSpan> withRecognizer = <InlineSpan>[];
      final List<String> texts = <String>[];
      for (final Element element in find.byType(RichText).evaluate()) {
        (element.widget as RichText).text.visitChildren((InlineSpan span) {
          if (span is TextSpan && (span.text?.isNotEmpty ?? false)) {
            texts.add(span.text!);
            if (span.recognizer is TapGestureRecognizer) {
              withRecognizer.add(span);
            }
          }
          return true;
        });
      }

      expect(texts.join(), contains('ici'));
      // Deux liens dans le texte, deux recognizers : c'est exactement ce que
      // `LinkConfig` sans `onTap` ne produisait pas.
      expect(
        withRecognizer.length,
        greaterThanOrEqualTo(2),
        reason: 'Un lien sans recognizer est un lien inerte.',
      );
    });

    testWidgets('un lien interne pousse la route, sans navigateur', (
      WidgetTester tester,
    ) async {
      final List<Uri> launched = <Uri>[];
      debugLinkOpener = (Uri url) async {
        launched.add(url);
        return true;
      };

      final GoRouter router = await _pumpMarkdown(
        tester,
        'Voir la [sortie](https://www.pedalons.fr/equipes/vc/sorties/rando).',
      );

      await _tapLink(tester, 'sortie');

      // L'écran de la sortie est **affiché** : c'est l'effet observable, là où
      // `currentConfiguration.uri` reste sur la base après un `push`
      // impératif.
      expect(find.text('page de la sortie'), findsOneWidget);
      expect(
        router.routerDelegate.currentConfiguration.matches,
        hasLength(2),
        reason: 'Le lien interne empile, il ne remplace pas.',
      );
      expect(launched, isEmpty, reason: 'Une route interne ne sort pas.');
    });

    // `…/sorties/nouvelle` était l'exemple jusqu'à `MOB-80`, puis
    // `…/articles/nouveau` jusqu'à `MOB-164` et `…/voyages/nouveau` jusqu'à
    // `MOB-162`, qui en ont fait des écrans de l'app, puis les paramètres de
    // l'équipe jusqu'à `MOB-166` et ses pages jusqu'à `MOB-169`, le dernier
    // écran d'administration à arriver. Reste au site le planificateur de
    // parcours (ledger `MOB-24`).
    testWidgets('une page du site part au navigateur, pas sur le routeur '
        '(MOB-59)', (WidgetTester tester) async {
      final List<Uri> launched = <Uri>[];
      debugLinkOpener = (Uri url) async {
        launched.add(url);
        return true;
      };

      final GoRouter router = await _pumpMarkdown(
        tester,
        'Voir les [fonctionnalités](https://www.pedalons.fr/fonctionnalites).',
      );

      await _tapLink(tester, 'fonctionnalités');

      expect(router.routerDelegate.currentConfiguration.matches, hasLength(1));
      expect(launched.single.path, '/fonctionnalites');
    });

    testWidgets('« nouveau voyage » ouvre l\'éditeur de l\'app (MOB-162)', (
      WidgetTester tester,
    ) async {
      final List<Uri> launched = <Uri>[];
      debugLinkOpener = (Uri url) async {
        launched.add(url);
        return true;
      };

      await _pumpMarkdown(
        tester,
        'Proposez un [voyage](https://www.pedalons.fr/equipes/vc/voyages/nouveau).',
      );

      await _tapLink(tester, 'voyage');

      expect(find.text('page du voyage'), findsOneWidget);
      expect(launched, isEmpty, reason: 'Une route interne ne sort pas.');
    });

    testWidgets('« nouvel article » ouvre l\'éditeur de l\'app (MOB-164)', (
      WidgetTester tester,
    ) async {
      final List<Uri> launched = <Uri>[];
      debugLinkOpener = (Uri url) async {
        launched.add(url);
        return true;
      };

      await _pumpMarkdown(
        tester,
        'Proposez un [article](https://www.pedalons.fr/equipes/vc/articles/nouveau).',
      );

      await _tapLink(tester, 'article');

      expect(find.text('page de l\'article'), findsOneWidget);
      expect(launched, isEmpty, reason: 'Une route interne ne sort pas.');
    });

    testWidgets('un lien externe part au système, jamais dans le routeur', (
      WidgetTester tester,
    ) async {
      final List<Uri> launched = <Uri>[];
      debugLinkOpener = (Uri url) async {
        launched.add(url);
        return true;
      };

      await _pumpMarkdown(
        tester,
        'Le tracé est sur [Strava](https://www.strava.com/routes/42), '
        'écrivez à [nous](mailto:contact@pedalons.fr) '
        'ou appelez le [06](tel:+33600000000), '
        'et abonnez-vous en [ICS](webcal://www.pedalons.fr/ics).',
      );

      for (final String label in const <String>[
        'Strava',
        'nous',
        '06',
        'ICS',
      ]) {
        await _tapLink(tester, label);
      }

      expect(launched.map((Uri u) => u.scheme).toList(), <String>[
        'https',
        'mailto',
        'tel',
        'webcal',
      ]);
      expect(launched.first.host, 'www.strava.com');
      expect(find.text('page de la sortie'), findsNothing);
      expect(find.byType(PdlBanner), findsNothing);
    });

    testWidgets('un lancement refusé rend un bandeau, jamais rien', (
      WidgetTester tester,
    ) async {
      debugLinkOpener = (Uri url) async => false;

      await _pumpMarkdown(
        tester,
        'Ouvrez [le fichier](zoiberg://ouvre/moi) pour continuer.',
      );

      await _tapLink(tester, 'le fichier');

      expect(find.byType(PdlBanner), findsOneWidget);
      // L'URL est en clair : sans elle, l'utilisateur ne peut rien faire de
      // l'échec.
      expect(find.textContaining('zoiberg://ouvre/moi'), findsOneWidget);
      expect(find.text('Copier le lien'), findsOneWidget);

      // Et l'action copie vraiment.
      final List<MethodCall> clipboard = <MethodCall>[];
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        (MethodCall call) async {
          if (call.method == 'Clipboard.setData') clipboard.add(call);
          return null;
        },
      );
      await tester.tap(find.text('Copier le lien'));
      await tester.pumpAndSettle();
      expect(clipboard.single.arguments['text'], 'zoiberg://ouvre/moi');
    });

    testWidgets('un schéma qui lève aboutit au même bandeau', (
      WidgetTester tester,
    ) async {
      debugLinkOpener = (Uri url) async => throw const _PlatformRefusal();

      await _pumpMarkdown(tester, 'Essayez [ceci](inconnu:cible).');
      await _tapLink(tester, 'ceci');

      expect(find.byType(PdlBanner), findsOneWidget);
    });
  });

  group('feuille de style §1.3.5', () {
    testWidgets('une table de 4 colonnes défile sans déborder la page', (
      WidgetTester tester,
    ) async {
      await _pumpMarkdown(tester, _tableMarkdown);

      // Aucune exception de dépassement : `pumpAndSettle` les aurait levées.
      expect(tester.takeException(), isNull);

      // La table a son propre défilement horizontal, distinct de celui de la
      // page — sinon le glissement latéral emporterait le défilement vertical.
      final Finder horizontal = find.byWidgetPredicate(
        (Widget w) =>
            w is SingleChildScrollView && w.scrollDirection == Axis.horizontal,
      );
      expect(horizontal, findsWidgets);

      // Emoji préservés : la troncature naïve par `substring` les coupe en
      // deux unités UTF-16 et rend un losange.
      expect(find.textContaining('🚴'), findsWidgets);

      // Le conteneur reste dans la page (390 px de large) alors que la table
      // impose 430 px : c'est bien elle qui défile, pas la page.
      final Finder tableScroller = horizontal.last;
      expect(
        tester.getSize(tableScroller).width,
        lessThanOrEqualTo(390),
        reason: 'La table ne doit pas élargir la page.',
      );
      expect(
        tester
            .widgetList<ConstrainedBox>(
              find.descendant(
                of: tableScroller,
                matching: find.byType(ConstrainedBox),
              ),
            )
            .any(
              (ConstrainedBox b) =>
                  b.constraints.minWidth == PdlMarkdownBody.tableMinWidth,
            ),
        isTrue,
      );
    });

    testWidgets('une image d\'article s\'ouvre en plein écran avec un Hero', (
      WidgetTester tester,
    ) async {
      await _pumpMarkdown(
        tester,
        '![Le col](https://exemple.test/col.png)',
        settle: false,
      );

      final Finder image = find.byType(AuthenticatedImage);
      expect(image, findsOneWidget);
      // La vignette est bien la source d'un Hero — sans lui, la visionneuse
      // s'ouvre en fondu et l'image saute d'un coin à l'autre.
      expect(find.ancestor(of: image, matching: find.byType(Hero)), findsOne);
      expect(tester.getSize(image).height, PdlMarkdownBody.imageHeight);

      await tester.tap(image, warnIfMissed: false);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      expect(find.byType(PdlImageViewer), findsOneWidget);
      expect(find.byType(PhotoView), findsOneWidget);
    });

    testWidgets('un appui long sur un bloc de code le copie', (
      WidgetTester tester,
    ) async {
      final List<MethodCall> clipboard = <MethodCall>[];
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        (MethodCall call) async {
          if (call.method == 'Clipboard.setData') clipboard.add(call);
          return null;
        },
      );

      await _pumpMarkdown(tester, '```\nflutter test\n```');

      await tester.longPress(find.textContaining('flutter test').first);
      await tester.pumpAndSettle();

      expect(clipboard, hasLength(1));
      expect(clipboard.single.arguments['text'], contains('flutter test'));
    });
  });
}

/// Un refus de plateforme, joué sans dépendre de `PlatformException`.
class _PlatformRefusal implements Exception {
  const _PlatformRefusal();
}

const String _tableMarkdown = '''
| Sortie | Distance | Dénivelé | Groupe |
|---|---|---|---|
| 🚴 Rando du dimanche | 82 km | 1 240 m | A |
| 🚵 Sortie gravel | 64 km | 980 m | B |
''';

/// Monte [markdown] dans un `MarkdownContent` — la façade, celle que les
/// écrans emploient — sous un `GoRouter` réel, sur une page étroite.
Future<GoRouter> _pumpMarkdown(
  WidgetTester tester,
  String markdown, {
  bool settle = true,
}) async {
  tester.view.physicalSize = const Size(390, 844);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);

  final GoRouter router = GoRouter(
    initialLocation: '/',
    routes: <RouteBase>[
      GoRoute(
        path: '/',
        builder: (BuildContext context, GoRouterState state) => Scaffold(
          body: SingleChildScrollView(child: MarkdownContent(data: markdown)),
        ),
      ),
      GoRoute(
        path: PathVariants.ride(':teamSlug', ':rideSlug')['fr']!,
        builder: (BuildContext context, GoRouterState state) =>
            const Scaffold(body: Text('page de la sortie')),
      ),
      GoRoute(
        path: PathVariants.trip(':teamSlug', ':tripSlug')['fr']!,
        builder: (BuildContext _, GoRouterState _) =>
            const Scaffold(body: Text('page du voyage')),
      ),
      GoRoute(
        path: PathVariants.post(':teamSlug', ':postSlug')['fr']!,
        builder: (BuildContext context, GoRouterState state) =>
            const Scaffold(body: Text('page de l\'article')),
      ),
    ],
  );
  addTearDown(router.dispose);

  await tester.pumpWidget(
    ProviderScope(
      child: MaterialApp.router(
        routerConfig: router,
        theme: PedalonsTheme.build(Brightness.light),
      ),
    ),
  );
  // Une image de contenu ne se stabilise jamais : `CachedNetworkImage`
  // retente, et `pumpAndSettle` expirerait sur ce seul motif.
  if (settle) {
    await tester.pumpAndSettle();
  } else {
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
  }
  return router;
}

/// Tape le lien dont le libellé est [label], en visant son span.
Future<void> _tapLink(WidgetTester tester, String label) async {
  final Finder rich = find
      .byWidgetPredicate(
        (Widget w) => w is RichText && w.text.toPlainText().contains(label),
      )
      .first;
  _fireRecognizer(tester.widget<RichText>(rich).text, label);
  await tester.pumpAndSettle();
}

/// Déclenche le `TapGestureRecognizer` du span portant [label].
///
/// Taper aux coordonnées serait plus proche du geste réel, mais un lien
/// inline n'a pas de boîte propre : viser le span est la seule façon fiable
/// d'atteindre *ce* lien-là et pas son voisin.
void _fireRecognizer(InlineSpan root, String label) {
  InlineSpan? found;
  root.visitChildren((InlineSpan span) {
    if (found != null) return false;
    if (span is TextSpan && span.text == label) found = span;
    return true;
  });
  final TextSpan? span = found as TextSpan?;
  if (span == null) {
    fail('Aucun span « $label » dans « ${root.toPlainText()} »');
  }
  final GestureRecognizer? recognizer = span.recognizer;
  if (recognizer is! TapGestureRecognizer) {
    fail('Le lien « $label » est inerte : aucun TapGestureRecognizer.');
  }
  recognizer.onTap!();
}
