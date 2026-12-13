import 'capture.dart';
import 'add_route.dart';
import 'ads.dart';
import 'calendar.dart';
import 'edit_ride.dart';
import 'handle_report.dart';
import 'organize_trip.dart';
import 'places_tags_pages.dart';
import 'retouch_route.dart';
import 'ride_templates.dart';
import 'ride_weather.dart';
import 'webhook.dart';
import 'write_post.dart';
import 'find_route.dart';
import 'join_trip.dart';
import 'create_team.dart';
import 'data_account.dart';
import 'device_apps.dart';
import 'generate_route.dart';
import 'gpx_tools.dart';
import 'invite_members.dart';
import 'join_ride.dart';
import 'join_team.dart';
import 'manage_roles.dart';
import 'notifications.dart';
import 'plans.dart';
import 'report_block.dart';
import 'send_to_gps.dart';
import 'sign_in.dart';

/// The app's screens of the help centre, run by `node scripts/help-captures.mjs app` and by nothing
/// else: outside `patrol_test/`, the end-to-end suite never picks it up. One file, so one build,
/// whatever the number of pages. See `frontend/e2e/help/README.md`.
void main() {
  captureHelpPage('sign-in', signIn);
  captureHelpPage('join-team', joinTeam);
  captureHelpPage('gpx-tools', gpxTools);
  captureHelpPage('join-ride', joinRide);
  captureHelpPage('send-to-gps', sendToGps);
  captureHelpPage('device-apps', deviceApps);
  captureHelpPage('add-route', addRoute);
  captureHelpPage('generate-route', generateRoute);
  captureHelpPage('create-team', createTeam);
  captureHelpPage('invite-members', inviteMembers);
  captureHelpPage('manage-roles', manageRoles);
  captureHelpPage('notifications', notifications);
  captureHelpPage('report-block', reportBlock);
  captureHelpPage('plans', plans);
  captureHelpPage('data-account', dataAccount);
  captureHelpPage('ads', ads);
  captureHelpPage('find-route', findRoute);
  captureHelpPage('calendar', calendar);
  captureHelpPage('join-trip', joinTrip);
  captureHelpPage('edit-ride', editRide);
  captureHelpPage('ride-templates', rideTemplates);
  captureHelpPage('ride-weather', rideWeather);
  captureHelpPage('retouch-route', retouchRoute);
  captureHelpPage('webhook', webhook);
  captureHelpPage('write-post', writePost);
  captureHelpPage('organize-trip', organizeTrip);
  captureHelpPage('places-tags-pages', placesTagsPages);
  captureHelpPage('handle-report', handleReport);
}
