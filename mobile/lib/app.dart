import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'config/locale_context.dart';
import 'config/router.dart';
import 'core/config/config_provider.dart';
import 'core/preferences/user_preferences_provider.dart';
import 'core/theme/theme.dart';
import 'core/utils/formatters.dart';
import 'core/utils/rebuild_all.dart';
import 'core/widgets/plausible_view_insets.dart';
import 'features/auth/providers/auth_provider.dart';
import 'features/changes/change_stream_provider.dart';
import 'features/messaging/providers/outbox_provider.dart';
import 'features/rides/presentation/widgets/roll_call_announcer.dart';

class PedalonsApp extends ConsumerStatefulWidget {
  const PedalonsApp({super.key});

  @override
  ConsumerState<PedalonsApp> createState() => _PedalonsAppState();
}

class _PedalonsAppState extends ConsumerState<PedalonsApp> {
  /// Pour ce que l'app dit hors de tout écran (pointages perdus).
  final GlobalKey<ScaffoldMessengerState> _messenger =
      GlobalKey<ScaffoldMessengerState>();

  @override
  void initState() {
    super.initState();
    // Initialize auth state
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(authProvider.notifier).initialize();
      // La configuration servie (fonds de carte, centre par défaut, plancher
      // de version) est demandée dès le démarrage : la première carte ouverte
      // ne doit pas attendre un aller-retour pour connaître son style.
      ref.read(appConfigProvider);
      // Le canal de changements : ouvert pour une personne connectée, au
      // premier plan (ledger `MOB-210`) ; il ne change le comportement d'aucun
      // écran, il invalide ce qui est affiché.
      ref.read(changeStreamProvider);
      // Les messages retenus par le réseau partent sans rouvrir leur
      // conversation (ledger `MSG-2`).
      ref.read(outboxProvider);
    });
  }

  /// Applique la langue choisie par l'utilisateur si elle diffère de celle du
  /// contexte. `null` signifie « jamais choisi » : easy_localization suit
  /// alors l'appareil, ce qui est le comportement attendu.
  void _syncLocale(String? language) {
    if (language == null) return;
    final String code = language.split('-').first;
    if (code == context.locale.languageCode) return;
    Locale? target;
    for (final Locale l in context.supportedLocales) {
      if (l.languageCode == code) {
        target = l;
        break;
      }
    }
    if (target == null) return;
    final Locale resolved = target;
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (!mounted) return;
      await context.setLocale(resolved);
      // Une fois l'app reconstruite dans la nouvelle locale, tout l'arbre
      // l'est à son tour : sinon le titre « Préférences », « Se déconnecter »,
      // l'accueil ou l'agenda d'une équipe restaient dans l'ancienne.
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) rebuildAllBelow(context);
      });
    });
  }

  /// Les libellés du fond de carte suivent la langue de l'app (ledger
  /// `MOB-241`). Après la frame : un provider ne se modifie pas pendant un
  /// `build`.
  void _syncMapLabelLanguage(String language) {
    if (ref.read(mapLabelLanguageProvider) == language) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) ref.read(mapLabelLanguageProvider.notifier).set(language);
    });
  }

  @override
  Widget build(BuildContext context) {
    setCurrentLocale(context.locale.languageCode);
    _syncMapLabelLanguage(context.locale.languageCode);
    // La locale d'`Intl` suit la langue de l'app, pas celle de l'appareil
    // qu'easy_localization y laisse (`findSystemLocale`) : sans quoi une app en
    // français sur un iPhone en anglais lit « heure Paris » au lieu de « heure
    // de Paris » et « 66.5 km » au lieu de « 66,5 km » — `AppFormatters` lit
    // `Intl.getCurrentLocale()`, comme le posent ses tests.
    Intl.defaultLocale = context.locale.languageCode;
    final authState = ref.watch(authProvider);
    final router = ref.watch(routerProvider);
    final preferences = ref.watch(userPreferencesProvider);
    _syncLocale(preferences.language);
    // Le fuseau de `UserDto.timezone`, sinon celui de l'appareil — comme le web
    // (docs/LEDGER_*.md API-15). Posé avant que le moindre écran ne formate une
    // date ; déconnecté, on revient à l'appareil.
    AppFormatters.setDisplayTimezone(authState.user?.timezone);
    // 12 h ou 24 h : la langue décide (français 24 h, anglais 12 h), comme
    // le web — `AppFormatters.formatTime` lit le motif `jm` de la locale
    // posée ci-dessus. Le réglage du téléphone n'est plus lu (décision du
    // 2026-11-10, docs/plans/archive/2026-11-10-etat-des-lieux-affichage §6.7).

    final lightTheme = PedalonsTheme.build(Brightness.light);
    final darkTheme = PedalonsTheme.build(Brightness.dark);

    // Show loading while initializing
    if (!authState.isInitialized) {
      return MaterialApp(
        title: 'Pédalons',
        theme: lightTheme,
        darkTheme: darkTheme,
        themeMode: preferences.themeMode,
        localizationsDelegates: appLocalizationDelegates(
          EasyLocalization.of(context)!.delegate,
        ),
        supportedLocales: context.supportedLocales,
        locale: context.locale,
        home: const Scaffold(body: Center(child: CircularProgressIndicator())),
      );
    }

    return MaterialApp.router(
      title: 'Pédalons',
      theme: lightTheme,
      darkTheme: darkTheme,
      // Sans `themeMode`, l'app suivait le système sans recours possible : un
      // utilisateur qui choisissait « clair » restait en sombre.
      themeMode: preferences.themeMode,
      localizationsDelegates: appLocalizationDelegates(
        EasyLocalization.of(context)!.delegate,
      ),
      supportedLocales: context.supportedLocales,
      locale: context.locale,
      routerConfig: router,
      scaffoldMessengerKey: _messenger,
      builder: (BuildContext context, Widget? child) => RollCallAnnouncer(
        messenger: _messenger,
        child: PlausibleViewInsets(child: child!),
      ),
      debugShowCheckedModeBanner: false,
    );
  }
}

/// Les délégués de traduction de l'app : celui d'easy_localization, puis ceux
/// de `material_ui` (Material, Cupertino et Widgets, français et anglais).
///
/// **Jamais `context.localizationDelegates`** : easy_localization y joint les
/// délégués de `flutter_localizations`, qui rendent les `MaterialLocalizations`
/// du SDK. Le `MaterialApp` de `material_ui` ne les reconnaît pas et retombe,
/// sans erreur, sur des libellés anglais (docs/LEDGER_*.md MOB-149). Gardé par
/// `test/core/material_localizations_test.dart`.
List<LocalizationsDelegate<dynamic>> appLocalizationDelegates(
  LocalizationsDelegate<dynamic> translations,
) => <LocalizationsDelegate<dynamic>>[
  translations,
  ...GlobalMaterialLocalizations.delegates,
];
