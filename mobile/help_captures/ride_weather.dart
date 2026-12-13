import 'capture.dart';

/// The app's captures of « Météo d'une sortie » (`ride-weather`): a group's route weather, the
/// forecast `weather.ts` writes. The app has no table comparing the groups.
Future<void> rideWeather(HelpCapture capture) async {
  final club = capture.club;
  final viewer = await capture.signIn('viewer');
  await capture.open(
    viewer,
    Paths.rideGroup(club.team, club.ride, club.groups.first),
  );
  await capture.modules.ride.waitUntilShown();
  // Opened, the hour by hour along the route, as on the site.
  await (await capture.modules.ride.scrolledTo(keys.ride.weatherAlongRoute))
      .tap();
  await capture.bringToTop(keys.ride.weatherExposure, above: 48);
  await capture.shot(
    'ride-weather-route',
    highlight: [find.byKey(keys.ride.weatherExposure)],
  );
}
