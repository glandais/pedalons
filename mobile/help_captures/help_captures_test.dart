import 'capture.dart';
import 'invite_members.dart';
import 'join_ride.dart';

/// The app's screens of the help centre, run by `node scripts/help-captures.mjs app` and by nothing
/// else: outside `patrol_test/`, the end-to-end suite never picks it up. One file, so one build,
/// whatever the number of pages. See `frontend/e2e/help/README.md`.
void main() {
  captureHelpPage('join-ride', joinRide);
  captureHelpPage('invite-members', inviteMembers);
}
