import 'package:flutter_riverpod/flutter_riverpod.dart';

/// L'écran plein écran (une sortie…) d'où « Connecter un compteur » a ouvert
/// la page des appareils du profil : le retour de cette page y ramène, au
/// lieu de s'arrêter sur le Profil (ledger `MOB-203`).
///
/// Posé par `GpsExportRunner`, pris **une fois** par `ProfileDevicesPage`.
/// L'autorisation d'un service se donne dans le navigateur, et son retour
/// rouvre une page **neuve** : la page la repose avant de partir
/// ([authorizing]), et seule une page ouverte par ce retour la reprend. Une
/// autorisation abandonnée ne détourne donc pas une ouverture ultérieure
/// depuis le Profil.
class GpsConnectOrigin
    extends Notifier<({String location, bool authorizing})?> {
  @override
  ({String location, bool authorizing})? build() => null;

  void opening(String location) =>
      state = (location: location, authorizing: false);

  void authorizing(String location) =>
      state = (location: location, authorizing: true);

  void clear() => state = null;
}

final NotifierProvider<GpsConnectOrigin, ({String location, bool authorizing})?>
gpsConnectOriginProvider =
    NotifierProvider<GpsConnectOrigin, ({String location, bool authorizing})?>(
      GpsConnectOrigin.new,
    );
