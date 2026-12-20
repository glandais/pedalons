import 'api/device_seed.dart';
import 'common.dart';

/// Web counterpart: `flow-device.e2e.ts` › « « Associer Hammerhead » leaves for Hammerhead… » and
/// « the Karoo's fallback QR opens the Hammerhead step alone… » (docs/LEDGER_*.md API-63). The
/// OAuth itself happens in the system browser, out of the app's reach: what is played here is what
/// comes back — the callback's `/karoo?gps_error=…` — and the Karoo's fallback QR.
void main() {
  testApp(
    'The Karoo fallback link and a refused Hammerhead return both land on the Hammerhead step',
    ($, modules, apiClients) async {
      final backend = apiClients.backend;
      await backend.ensureHammerheadOffered();
      final rider = await backend.newUser('Device hammerhead rider');

      await openAppSignedIn($, rider);

      // What the Karoo's second QR holds: the step alone, nothing to authorize.
      await openLink($, Paths.deviceHammerhead());
      await modules.device.waitUntilHammerheadStep();
      expect(modules.device.showsHammerheadError, isFalse);
      // This account has no Karoo: the step must not claim one (docs/LEDGER_*.md MOB-285).
      expect(modules.device.showsKarooAuthorized, isFalse);

      // What the OAuth callback sends back after a refusal at Hammerhead: the same step, saying so.
      // The step is already on screen: wait for the error, not the step, or the page underneath
      // answers before the link has opened.
      await openLink($, '${Paths.deviceVerifyKaroo()}?gps_error=access_denied');
      await modules.device.waitUntilHammerheadError();
      await modules.device.waitUntilHammerheadStep();
      expect(modules.device.showsPaired, isFalse);
      expect(modules.device.showsKarooAuthorized, isFalse);
    },
  );
}
