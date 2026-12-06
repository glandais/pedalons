import 'dart:math' as math;
import 'dart:ui';

/// L'arrondi de `Math.round` de JavaScript : `floor(x + 0,5)`, donc `-2,5`
/// donne `-2` là où `.round()` de Dart (loin de zéro) donne `-3`. Tous les
/// arrondis des rampes de couleur passent par lui, pour que le site et l'app
/// tombent sur la même couleur (ledger `WEB-245`, `WEB-247`).
double jsRound(double x) => (x + 0.5).floorToDouble();

double _toLinear(double c) =>
    c <= 0.04045 ? c / 12.92 : math.pow((c + 0.055) / 1.055, 2.4).toDouble();

double _toGamma(double c) => c <= 0.0031308
    ? 12.92 * c
    : 1.055 * math.pow(c, 1 / 2.4).toDouble() - 0.055;

/// La racine cubique, signée (`math.cbrt` n'existe pas en Dart).
double _cbrt(double x) =>
    x < 0 ? -math.pow(-x, 1 / 3).toDouble() : math.pow(x, 1 / 3).toDouble();

int _channel(double c) => (c * 255).round();

/// Une couleur en OKLab (les matrices de Björn Ottosson, comme
/// `frontend/src/lib/mapPalette.ts`).
(double, double, double) _toOklab(Color color) {
  final double r = _toLinear(_channel(color.r) / 255);
  final double g = _toLinear(_channel(color.g) / 255);
  final double b = _toLinear(_channel(color.b) / 255);
  final double l = _cbrt(
    0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b,
  );
  final double m = _cbrt(
    0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b,
  );
  final double s = _cbrt(
    0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b,
  );
  return (
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  );
}

int _byte(double linear) =>
    jsRound(math.max(0.0, math.min(1.0, _toGamma(linear))) * 255).toInt();

Color _fromOklab(double lightness, double a, double b) {
  final double l0 = lightness + 0.3963377774 * a + 0.2158037573 * b;
  final double m0 = lightness - 0.1055613458 * a - 0.0638541728 * b;
  final double s0 = lightness - 0.0894841775 * a - 1.291485548 * b;
  final double l = l0 * l0 * l0;
  final double m = m0 * m0 * m0;
  final double s = s0 * s0 * s0;
  return Color.fromARGB(
    255,
    _byte(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    _byte(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    _byte(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  );
}

/// Deux couleurs mélangées en OKLab, où un pas du mélange est un pas que l'œil
/// voit : `t <= 0` rend [from], `t >= 1` rend [to] (les objets eux-mêmes, sans
/// aller-retour).
Color mixOklab(Color from, Color to, double t) {
  if (t <= 0) return from;
  if (t >= 1) return to;
  final (double, double, double) a = _toOklab(from);
  final (double, double, double) b = _toOklab(to);
  return _fromOklab(
    a.$1 + (b.$1 - a.$1) * t,
    a.$2 + (b.$2 - a.$2) * t,
    a.$3 + (b.$3 - a.$3) * t,
  );
}
