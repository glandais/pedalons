import 'package:easy_localization/easy_localization.dart';

/// Le délai d'attente d'un quota, arrondi pour être lisible (WEB-349).
enum RetryDelayUnit { underMinute, minutes, hours }

/// Les minutes **arrondies au supérieur**, comme sur le site, jusqu'à 60
/// compris ; « moins d'une minute » et les heures au-delà, arrondies au
/// supérieur, sont propres à l'app. Arrondir vers le bas annoncerait un délai trop court : une
/// nouvelle tentative à l'heure dite serait encore refusée.
({RetryDelayUnit unit, int count}) retryDelayParts(Duration wait) {
  final int seconds = wait.inSeconds;
  if (seconds < 60) return (unit: RetryDelayUnit.underMinute, count: 0);
  final int minutes = (seconds / 60).ceil();
  if (minutes <= 60) return (unit: RetryDelayUnit.minutes, count: minutes);
  return (unit: RetryDelayUnit.hours, count: (seconds / 3600).ceil());
}

/// Le texte du délai, avec les clés `<keyPrefix>.delayUnderMinute`,
/// `.delayMinutes` et `.delayHours`.
String humanRetryDelay(Duration wait, String keyPrefix) {
  final parts = retryDelayParts(wait);
  return switch (parts.unit) {
    RetryDelayUnit.underMinute => '$keyPrefix.delayUnderMinute'.tr(),
    RetryDelayUnit.minutes => '$keyPrefix.delayMinutes'.plural(parts.count),
    RetryDelayUnit.hours => '$keyPrefix.delayHours'.plural(parts.count),
  };
}
