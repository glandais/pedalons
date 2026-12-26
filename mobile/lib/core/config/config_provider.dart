import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../api/generated/export.dart';
import '../../api/pedalons_api_client.dart';
import '../../config/locale_context.dart';
import '../pdl/map/pdl_map_controller.dart' show PdlDemEncoding;
import '../preferences/user_preferences_provider.dart';
import '../theme/map_colors.generated.dart' show MapTone;
import '../utils/provider_retry.dart';

/// `GET /api/config`, la configuration servie plutôt que compilée.
///
/// Elle est **servie** précisément pour qu'un changement de fournisseur de
/// tuiles, de centre par défaut ou de plancher de version n'impose pas de
/// livrer une version du client. Rien de ce qu'elle porte ne doit donc être
/// recopié en dur ailleurs.
///
/// `keepAlive` : c'est une donnée de démarrage, pas une donnée d'écran. Aucun
/// écran n'en affiche l'erreur, d'où [startupRetry] : une panne passagère au
/// lancement est rejouée plus longtemps que sur un écran.
final appConfigProvider = FutureProvider<ConfigDto>(
  (Ref ref) => ref.watch(configurationClientProvider).getConfig(),
  isAutoDispose: false,
  retry: startupRetry,
);

const String _kMapStyleKey = 'map.styleId';

/// Le fond de carte choisi, mémorisé localement.
///
/// Ce choix ne remonte pas au serveur : il n'existe pas au contrat, et il est
/// légitimement propre à l'appareil — on ne veut pas du fond satellite choisi
/// sur mobile en ouvrant le site sur un grand écran.
final mapStyleIdProvider = NotifierProvider<MapStyleIdNotifier, String?>(
  MapStyleIdNotifier.new,
);

class MapStyleIdNotifier extends Notifier<String?> {
  @override
  String? build() =>
      ref.watch(sharedPreferencesProvider).getString(_kMapStyleKey);

  Future<void> select(String? styleId) async {
    state = styleId;
    final SharedPreferences prefs = ref.read(sharedPreferencesProvider);
    if (styleId == null) {
      await prefs.remove(_kMapStyleKey);
    } else {
      await prefs.setString(_kMapStyleKey, styleId);
    }
  }
}

const String _kHillshadeKey = 'map.hillshade';

/// L'ombrage du relief, allumé ou éteint, mémorisé localement.
///
/// Éteint par défaut, comme sur le web : l'ombrage est une couche de tuiles
/// supplémentaire, donc de la donnée que personne n'a demandée tant qu'on ne
/// l'a pas allumée.
final hillshadeEnabledProvider =
    NotifierProvider<HillshadeEnabledNotifier, bool>(
      HillshadeEnabledNotifier.new,
    );

class HillshadeEnabledNotifier extends Notifier<bool> {
  @override
  bool build() =>
      ref.watch(sharedPreferencesProvider).getBool(_kHillshadeKey) ?? false;

  Future<void> set(bool enabled) async {
    state = enabled;
    await ref.read(sharedPreferencesProvider).setBool(_kHillshadeKey, enabled);
  }
}

const String _kContoursKey = 'map.contours';

/// Les courbes de niveau, allumées ou éteintes, mémorisées localement. Éteintes
/// par défaut, pour la même raison que l'ombrage ([hillshadeEnabledProvider]).
final contoursEnabledProvider = NotifierProvider<ContoursEnabledNotifier, bool>(
  ContoursEnabledNotifier.new,
);

class ContoursEnabledNotifier extends Notifier<bool> {
  @override
  bool build() =>
      ref.watch(sharedPreferencesProvider).getBool(_kContoursKey) ?? false;

  Future<void> set(bool enabled) async {
    state = enabled;
    await ref.read(sharedPreferencesProvider).setBool(_kContoursKey, enabled);
  }
}

const String _kMapLightInDarkKey = 'map.lightInDark';

/// « Carte claire » : la carte reste claire quand l'app est en thème sombre.
///
/// Un seul réglage pour tous les fonds qui ont une variante sombre, à part du
/// fond choisi (`docs/LEDGER_*.md MOB-148`). Tant qu'il n'a pas été touché, un
/// fond mémorisé `<id>:light` — l'ancienne ligne « (clair) » du sélecteur — en
/// tient lieu. `<id>:dark` n'a pas de successeur : en thème clair la carte est
/// toujours claire.
final mapLightInDarkProvider = NotifierProvider<MapLightInDarkNotifier, bool>(
  MapLightInDarkNotifier.new,
);

class MapLightInDarkNotifier extends Notifier<bool> {
  @override
  bool build() {
    final SharedPreferences prefs = ref.watch(sharedPreferencesProvider);
    return prefs.getBool(_kMapLightInDarkKey) ??
        (prefs.getString(_kMapStyleKey)?.endsWith(':light') ?? false);
  }

  Future<void> set(bool enabled) async {
    state = enabled;
    await ref
        .read(sharedPreferencesProvider)
        .setBool(_kMapLightInDarkKey, enabled);
  }
}

/// La source d'élévation servie, ou `null` si le déploiement n'en configure
/// aucune — l'app ne propose alors pas d'ombrage du tout.
final mapTerrainProvider = Provider<MapTerrainDto?>(
  (Ref ref) => ref.watch(appConfigProvider).value?.terrain,
);

/// Les tuiles de courbes de niveau servies, ou `null` si le déploiement n'en
/// configure aucune — l'app ne propose alors pas de courbes du tout.
final mapContoursProvider = Provider<MapContoursDto?>(
  (Ref ref) => ref.watch(appConfigProvider).value?.contours,
);

/// L'encodage que déclare le TileJSON de la source d'élévation, ou `null`
/// sans source, ou tant que le document n'est pas lu.
///
/// Le contrat ne sert que l'URL : c'est le TileJSON qui fait foi, comme sur le
/// web. Mais `maplibre` 0.4 écrit toujours un encodage dans la source native,
/// Mapbox par défaut, qui l'emporte sur celui du document : il faut donc le
/// relire ici (ledger `MOB-181`). Une requête par URL et par session, sans
/// authentification — c'est un document public d'un tiers.
final mapTerrainEncodingProvider = FutureProvider<PdlDemEncoding?>((
  Ref ref,
) async {
  final String? url = ref.watch(mapTerrainProvider)?.url;
  if (url == null) return null;
  final Dio dio = Dio(
    BaseOptions(
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 10),
      // Lu en texte et décodé ici : Mapterhorn sert son TileJSON en
      // `text/plain`, que Dio rendrait tel quel, sans champ `encoding`.
      responseType: ResponseType.plain,
    ),
  );
  try {
    final Response<String> response = await dio.get<String>(url);
    return demEncodingOfTileJson(jsonDecode(response.data ?? 'null'));
  } finally {
    dio.close();
  }
});

/// L'encodage déclaré par un TileJSON : Terrarium s'il le dit, Mapbox sinon —
/// la valeur par défaut de la spécification.
PdlDemEncoding demEncodingOfTileJson(Object? tileJson) =>
    tileJson is Map && tileJson['encoding'] == 'terrarium'
    ? PdlDemEncoding.terrarium
    : PdlDemEncoding.mapbox;

/// Le style de fond de carte effectif, résolu pour une luminosité donnée.
///
/// Le sélecteur liste `ConfigDto.mapStyles` **dans l'ordre servi** ; en thème
/// sombre on charge `darkVariant` **s'il est non nul**, sauf « Carte claire »
/// ([mapLightInDarkProvider]) — un fond sans variante sombre reste utilisable,
/// il n'est pas escamoté. En thème clair la carte est toujours claire.
@immutable
class ResolvedMapStyle {
  const ResolvedMapStyle({
    required this.style,
    required this.url,
    required this.selectedId,
    this.dark = false,
  });

  final MapStyleDto style;
  final String url;

  /// La ligne du sélecteur qui correspond à ce fond.
  final String selectedId;

  /// Vrai quand [url] est la variante sombre du fond.
  final bool dark;

  /// Le ton du fond tel qu'il est rendu : sombre pour une variante sombre ou
  /// un satellite, quel que soit le thème — c'est lui qui choisit la palette
  /// des tracés (BRAND-12), comme `isDarkBasemap` au web.
  MapTone get tone =>
      dark || style.group == 'satellite' ? MapTone.dark : MapTone.light;

  /// Le mode d'ombrage effectif pour ce rendu (BRAND-12).
  HillshadeMode get hillshadeMode => effectiveHillshadeMode(style, dark: dark);

  /// Le fond a une variante sombre : c'est ce qui donne un effet à « Carte
  /// claire ».
  bool get hasDarkVariant => style.darkVariant?.isNotEmpty ?? false;
}

/// Le mode d'ombrage d'un fond selon le rendu : la variante sombre peut
/// déclarer le sien (`darkHillshade`). Un mode inconnu se lit `full`.
HillshadeMode effectiveHillshadeMode(MapStyleDto style, {required bool dark}) {
  // Le client généré sert ces champs en texte : on les lit ici, une fois.
  final String? darkName = style.darkHillshade;
  final HillshadeMode darkMode = darkName == null
      ? HillshadeMode.$unknown
      : HillshadeMode.fromJson(darkName);
  final HillshadeMode mode = dark && darkMode != HillshadeMode.$unknown
      ? darkMode
      : HillshadeMode.fromJson(style.hillshade);
  return mode == HillshadeMode.$unknown ? HillshadeMode.full : mode;
}

/// La langue des libellés du fond, celle de l'app (`fr`, `en`).
///
/// Un provider plutôt qu'une lecture de [getCurrentLocale] dans
/// [mapStyleProvider] : cette dernière est une variable globale que Riverpod ne
/// surveille pas, et un changement de langue en cours de session aurait gardé
/// le fond déjà résolu dans l'ancienne (ledger `MOB-241`). `PedalonsApp` la
/// tient à jour quand la locale change.
final mapLabelLanguageProvider =
    NotifierProvider<MapLabelLanguageNotifier, String>(
      MapLabelLanguageNotifier.new,
    );

class MapLabelLanguageNotifier extends Notifier<String> {
  @override
  String build() => getCurrentLocale();

  void set(String language) => state = language;
}

ResolvedMapStyle? resolveMapStyle(
  List<MapStyleDto> styles,
  String? selectedId,
  Brightness brightness, {
  bool lightInDark = false,
  String? language,
}) {
  if (styles.isEmpty) return null;
  // Un identifiant écrit avant MOB-148 peut porter un suffixe `:light` ou
  // `:dark` (le rendu faisait partie du choix) : il se lit comme son fond.
  final String? baseId = selectedId?.split(':').first;
  MapStyleDto? chosen;
  for (final MapStyleDto s in styles) {
    if (s.id == baseId) {
      chosen = s;
      break;
    }
  }
  // Un identifiant mémorisé qui a disparu du contrat retombe sur le premier
  // style servi : mieux vaut une carte que rien.
  chosen ??= styles.first;
  final String? dark = chosen.darkVariant;
  final bool hasDark = dark != null && dark.isNotEmpty;
  final bool useDark = brightness == Brightness.dark && !lightInDark && hasDark;
  // Le document dans la langue de l'app (cycling-style ≥ 1.1.0 : « London /
  // Londres » en français), sinon celui sans langue (ledger `MOB-241`).
  final MapStyleLabelsDto? labels = _labelsFor(chosen, language);
  final String? labelsDark = labels?.darkVariant;
  return ResolvedMapStyle(
    style: chosen,
    url: useDark
        ? (labelsDark != null && labelsDark.isNotEmpty ? labelsDark : dark)
        : (labels?.url ?? chosen.url),
    selectedId: chosen.id,
    dark: useDark,
  );
}

/// Les documents de [style] dans [language] (réduite à son code : `fr-FR`
/// → `fr`), ou `null` si le fond n'annonce pas cette langue.
MapStyleLabelsDto? _labelsFor(MapStyleDto style, String? language) {
  final List<MapStyleLabelsDto>? labels = style.labels;
  if (language == null || labels == null) return null;
  final String code = language.split(RegExp('[-_]')).first.toLowerCase();
  for (final MapStyleLabelsDto entry in labels) {
    if (entry.language == code) return entry;
  }
  return null;
}

/// L'URL de style à passer à MapLibre, pour la luminosité demandée.
///
/// **Aucune URL de style n'est codée en dur nulle part** : changer
/// `mapStyles` côté serveur change le sélecteur sans livrer une version.
final mapStyleProvider =
    Provider.family<AsyncValue<ResolvedMapStyle?>, Brightness>(
      (Ref ref, Brightness brightness) => ref
          .watch(appConfigProvider)
          .whenData(
            (ConfigDto config) => resolveMapStyle(
              config.mapStyles,
              ref.watch(mapStyleIdProvider),
              brightness,
              lightInDark: ref.watch(mapLightInDarkProvider),
              language: ref.watch(mapLabelLanguageProvider),
            ),
          ),
    );

/// Où une carte s'ouvre avant de savoir ce qu'elle montre.
final defaultCenterProvider = Provider<AsyncValue<MapCenterDto>>(
  (Ref ref) =>
      ref.watch(appConfigProvider).whenData((ConfigDto c) => c.defaultCenter),
);

/// Vrai quand cette version du client est plus ancienne que le plancher servi.
///
/// Alimente un bandeau d'avertissement persistant. `null` tant que la
/// configuration ou la version locale n'est pas connue : on ne prévient pas
/// d'une obsolescence qu'on n'a pas encore constatée.
final appOutdatedProvider = FutureProvider<bool>((Ref ref) async {
  final ConfigDto config = await ref.watch(appConfigProvider.future);
  final String? floor = config.minSupportedAppVersion;
  if (floor == null || floor.isEmpty) return false;
  final PackageInfo info = await PackageInfo.fromPlatform();
  return compareSemver(info.version, floor) < 0;
});

/// Compare deux versions semver. Les qualificatifs de pré-version sont
/// ignorés : le plancher porte sur la version livrée, pas sur une RC.
int compareSemver(String a, String b) {
  List<int> parts(String v) {
    final String core = v.split('-').first.split('+').first;
    final List<int> out = <int>[
      for (final String p in core.split('.')) int.tryParse(p) ?? 0,
    ];
    while (out.length < 3) {
      out.add(0);
    }
    return out;
  }

  final List<int> pa = parts(a);
  final List<int> pb = parts(b);
  for (int i = 0; i < 3; i++) {
    final int c = pa[i].compareTo(pb[i]);
    if (c != 0) return c;
  }
  return 0;
}
