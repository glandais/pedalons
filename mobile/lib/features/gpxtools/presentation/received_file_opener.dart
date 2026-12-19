import 'dart:developer';

import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../routes/domain/gpx_check.dart';
import '../data/received_gpx_file.dart';
import 'pages/received_gpx_page.dart';

/// « Ouvrir avec Pédalons » (docs/LEDGER_*.md MOB-191) : de l'adresse d'un
/// fichier remise par le système jusqu'à l'écran « Fichier reçu ».
///
/// Le fichier est copié tout de suite — l'autorisation de lire un
/// `content://` ne dure pas, et la copie iOS se demande pendant l'événement —,
/// puis « Fichier reçu » s'ouvre par-dessus l'écran courant une fois l'app
/// navigable **et la session ouverte** : les outils GPX demandent un compte,
/// et le fichier attend la connexion au lieu d'être perdu.
///
/// Sorti de `main.dart` pour être testé hors session ; `_DeepLinkHandler` le
/// construit avec ses propres attentes.
class ReceivedFileOpener {
  ReceivedFileOpener({
    required this._reader,
    required this._whenNavigable,
    required this._whenSignedIn,
    required this._navigator,
    required this._isActive,
    this._now = DateTime.now,
  });

  final ReceivedFileReader Function() _reader;
  final Future<void> Function() _whenNavigable;
  final Future<void> Function() _whenSignedIn;
  final NavigatorState? Function() _navigator;
  final bool Function() _isActive;
  final DateTime Function() _now;

  /// Le dernier fichier reçu, et quand : app_links peut remettre deux fois
  /// l'URI du lancement coup sur coup. Le même fichier rouvert plus tard, lui,
  /// s'ouvre de nouveau.
  Uri? _lastReceivedFile;
  DateTime? _lastReceivedAt;

  static const Duration _duplicateWindow = Duration(seconds: 5);

  Future<void> open(Uri uri) async {
    final DateTime now = _now();
    final DateTime? last = _lastReceivedAt;
    if (uri == _lastReceivedFile &&
        last != null &&
        now.difference(last) < _duplicateWindow) {
      return;
    }
    _lastReceivedFile = uri;
    _lastReceivedAt = now;
    GpxFile? file;
    try {
      file = await _reader().read(uri);
    } catch (error, stackTrace) {
      log(
        'Received file unreadable',
        name: 'main',
        error: error,
        stackTrace: stackTrace,
      );
    }
    await _whenNavigable();
    if (!_isActive()) return;
    await _whenSignedIn();
    if (!_isActive()) return;
    final NavigatorState? navigator = _navigator();
    if (navigator == null || !navigator.mounted) return;
    if (file == null) {
      ScaffoldMessenger.maybeOf(navigator.context)?.showSnackBar(
        SnackBar(content: Text('gpxTools.received.unreadable'.tr())),
      );
      return;
    }
    await showReceivedGpxPage(navigator, file);
  }
}
