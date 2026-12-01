import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/features/routes/domain/elevation_refresh.dart';

/// Ce qui reste de `MOB-76` : la mention « provisoire » d'après le statut. Le
/// rafraîchissement par minuterie est parti avec `MOB-210` (le canal de
/// changements pousse `ELEVATION_HD`).
void main() {
  test('seul PENDING est provisoire', () {
    expect(isElevationPending('PENDING'), isTrue);
    expect(isElevationPending('FAST'), isFalse);
    expect(isElevationPending('HD'), isFalse);
    expect(isElevationPending(null), isFalse);
  });
}
