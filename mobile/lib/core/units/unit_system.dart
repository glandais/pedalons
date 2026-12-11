/// Table de conversion entre le système métrique et le système impérial.
///
/// **Pur Dart** : ni Flutter, ni `easy_localization`, ni `intl`. La conversion
/// est de l'arithmétique, elle se teste sans binding et sans locale. Le
/// rendu — séparateurs, espaces, arrondis — appartient à `AppFormatters`, et
/// à lui seul.
///
/// L'API parle **toujours** en unités SI : mètres pour les distances et les
/// dénivelés, km/h pour les vitesses. La conversion n'a lieu qu'au moment de
/// l'affichage ; rien de converti ne repart jamais vers le serveur.
library;

import '../../api/generated/models/unit_system.dart';

/// Un mille international, en mètres. Valeur exacte par définition.
const double kMetersPerMile = 1609.344;

/// Un pied international, en mètres. Valeur exacte par définition.
const double kMetersPerFoot = 0.3048;

/// Les symboles d'unité.
///
/// Ils ne sont **pas** traduits : « km », « mi », « ft », « mph » sont des
/// symboles normalisés, identiques en français et en anglais. Les mettre dans
/// les fichiers de traduction inviterait à les traduire, ce qui serait une
/// faute. Seuls les *noms* des systèmes (« Métrique », « Impérial ») vivent
/// dans `assets/l10n`.
abstract final class UnitSymbols {
  static const String kilometer = 'km';
  static const String mile = 'mi';
  static const String meter = 'm';
  static const String foot = 'ft';
  static const String kilometerPerHour = 'km/h';
  static const String milePerHour = 'mph';
  static const String percent = '%';
  static const String celsius = '°C';
  static const String fahrenheit = '°F';

  /// Hauteur de précipitation, en métrique.
  static const String millimeter = 'mm';

  /// Hauteur de précipitation, en impérial — comme le site
  /// (`frontend/src/utils/unitFormat.ts`, `formatPrecipitation`).
  static const String inch = 'in';
}

/// Un pouce international, en millimètres. Valeur exacte par définition.
const double kMillimetersPerInch = 25.4;

/// Conversions dérivées de [UnitSystem], l'énumération générée depuis le
/// contrat (`METRIC` / `IMPERIAL` / `UK`).
///
/// Chaque grandeur a son unité : `UK` compte en milles, mph et pieds, mais lit
/// la météo en °C et en mm (ledger `API-103`). Une conversion lit donc le
/// getter de *sa* grandeur ([usesMiles], [usesFeet], [usesFahrenheit],
/// [usesInches]), jamais le nom du système.
///
/// [UnitSystem.$unknown] — une valeur que le serveur aurait ajoutée sans que
/// cette version de l'app la connaisse — **se comporte comme
/// [UnitSystem.metric]**, le défaut du produit. Aucun appelant n'a donc à
/// traiter le cas.
extension UnitSystemConversion on UnitSystem {
  /// Distances de parcours en milles, vitesses (vent compris) en mph.
  bool get usesMiles => this == UnitSystem.imperial || this == UnitSystem.uk;

  /// Dénivelés et altitudes en pieds.
  bool get usesFeet => this == UnitSystem.imperial || this == UnitSystem.uk;

  /// Températures en °F — l'impérial seul : le Royaume-Uni lit des °C.
  bool get usesFahrenheit => this == UnitSystem.imperial;

  /// Précipitations en pouces — l'impérial seul : le Royaume-Uni lit des mm.
  bool get usesInches => this == UnitSystem.imperial;

  /// Distance de parcours : mètres → kilomètres ou milles.
  double longDistance(num meters) =>
      usesMiles ? meters / kMetersPerMile : meters / 1000;

  /// Mètres dans une unité de distance de parcours : le pas des bornes de la
  /// carte (ledger `MOB-175`).
  double get longDistanceUnitMeters => usesMiles ? kMetersPerMile : 1000;

  String get longDistanceSymbol =>
      usesMiles ? UnitSymbols.mile : UnitSymbols.kilometer;

  /// Dénivelé, altitude, écart vertical : mètres → mètres ou pieds.
  double shortDistance(num meters) =>
      usesFeet ? meters / kMetersPerFoot : meters.toDouble();

  String get shortDistanceSymbol =>
      usesFeet ? UnitSymbols.foot : UnitSymbols.meter;

  /// Vitesse : km/h → km/h ou mph.
  double speed(num kilometersPerHour) => usesMiles
      ? kilometersPerHour * 1000 / kMetersPerMile
      : kilometersPerHour.toDouble();

  String get speedSymbol =>
      usesMiles ? UnitSymbols.milePerHour : UnitSymbols.kilometerPerHour;

  /// Température : degrés Celsius → Celsius ou Fahrenheit. L'API parle
  /// toujours en °C (prévisions météo).
  double temperature(num celsius) =>
      usesFahrenheit ? celsius * 9 / 5 + 32 : celsius.toDouble();

  String get temperatureSymbol =>
      usesFahrenheit ? UnitSymbols.fahrenheit : UnitSymbols.celsius;

  /// Hauteur de précipitation : millimètres → millimètres ou pouces. L'API
  /// parle toujours en mm (docs/LEDGER_*.md MOB-139, D7).
  double precipitation(num millimeters) =>
      usesInches ? millimeters / kMillimetersPerInch : millimeters.toDouble();

  String get precipitationSymbol =>
      usesInches ? UnitSymbols.inch : UnitSymbols.millimeter;

  /// Décimales d'une hauteur de précipitation : le dixième de millimètre, le
  /// centième de pouce — un dixième de pouce vaut 2,5 mm, trop grossier pour
  /// une averse.
  int get precipitationFractionDigits => usesInches ? 2 : 1;

  /// Chemin inverse, pour les rares endroits qui saisissent dans l'unité
  /// affichée et doivent rendre des mètres à l'API.
  double longDistanceToMeters(num displayed) =>
      usesMiles ? displayed * kMetersPerMile : displayed * 1000;

  double shortDistanceToMeters(num displayed) =>
      usesFeet ? displayed * kMetersPerFoot : displayed.toDouble();

  /// Une vitesse saisie dans l'unité affichée, rendue en km/h — l'unité du
  /// contrat (`GroupRequest.averageSpeed`).
  double speedToKilometersPerHour(num displayed) =>
      usesMiles ? displayed * kMetersPerMile / 1000 : displayed.toDouble();

  /// Clé de traduction du nom du système, pour l'écran de préférences.
  String get labelKey => switch (this) {
    UnitSystem.imperial => 'units.imperial',
    UnitSystem.uk => 'units.uk',
    _ => 'units.metric',
  };
}
