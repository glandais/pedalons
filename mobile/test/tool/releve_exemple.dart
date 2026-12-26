/// Les cases de `histogramConfig` (AOSP `android-16.0.0_r2`,
/// `TimeStatsHelper.cpp`).
final List<int> casesAosp = <int>[
  for (int i = 0; i <= 33; i++) i,
  for (int i = 34; i <= 50; i += 2) i,
  for (int i = 54; i <= 150; i += 4) i,
  for (int i = 200; i <= 1000; i += 50) i,
];

/// Un relevé d'une seule couche, écrit d'après la source d'AOSP et non pris sur
/// un téléphone.
String releveExemple(
  Map<int, int> cases, {
  int hz = 60,
  String couche = 'SurfaceView[fr.pedalons.mobile/fr.pedalons.mobile.MainActivity](BLAST)#7',
}) {
  assert(cases.keys.every(casesAosp.contains));
  return 'SurfaceFlinger TimeStats:\n'
      '\n'
      'displayRefreshRate = $hz fps\n'
      'renderRate = $hz fps\n'
      'uid = 10345\n'
      'layerName = $couche\n'
      'packageName = \n'
      'present2present histogram is as below:\n'
      '${casesAosp.map((int c) => '${c}ms=${cases[c] ?? 0}').join(' ')} \n';
}
