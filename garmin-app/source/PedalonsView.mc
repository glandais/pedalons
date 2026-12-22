using Toybox.Application;
using Toybox.WatchUi;
using Toybox.Graphics;

/**
 * Main route list view.
 * Shows loading/error states, then switches to Home Menu when data is loaded.
 */
class PedalonsView extends WatchUi.View {
    private var _apiClient;
    private var _isLoading = true;
    private var _error;
    private var _formatUtils;

    function initialize(apiClient) {
        View.initialize();
        _apiClient = apiClient;
        _error = null;
        _formatUtils = new FormatUtils();
    }

    function onShow() {
        // Load routes when view is shown
        loadRoutes();
    }

    function loadRoutes() {
        _isLoading = true;
        _error = null;
        WatchUi.requestUpdate();

        _apiClient.fetchRoutes(method(:onRoutesLoaded));
    }

    function onRoutesLoaded(outcome, result) {
        _isLoading = false;

        if (outcome == SessionOutcome.OVER) {
            Application.getApp().openLogin();
            return;
        }

        if (outcome == SessionOutcome.OK) {
            var rides = result.get("rides");
            var routes = result.get("routes");
            var groups = result.get("registeredGroups");

            if (rides == null) {
                rides = [];
            }
            if (routes == null) {
                routes = [];
            }
            if (groups == null) {
                groups = [];
            }

            if (rides.size() == 0 && routes.size() == 0 && groups.size() == 0) {
                _error = WatchUi.loadResource(Rez.Strings.NoRoutes);
                WatchUi.requestUpdate();
                return;
            }

            // Home menu: My next rides, Rides, Routes, Logout
            var menu = new PdlMenu(WatchUi.loadResource(Rez.Strings.RoutesTitle), {
                :home => true,
            });

            // My next rides: the groups the user is registered in, always first
            var groupsSublabel = countLabel(
                groups.size(),
                Rez.Strings.RegistrationOne,
                Rez.Strings.RegistrationMany
            );
            if (groups.size() == 0) {
                groupsSublabel = WatchUi.loadResource(Rez.Strings.NoRegisteredGroups);
            } else {
                // The home names the next ride (the server lists the groups by departure):
                // when it leaves, then its name — the name is what a narrow screen cuts. The
                // weekday is enough, the list never goes past a week. The count goes when a
                // ride can be named.
                var next = groups[0];
                var nextName = next.get("rideName");
                var nextStart = _formatUtils.formatWeekdayTime(next.get("startDateTime"));
                if (nextName != null && nextName.length() > 0) {
                    groupsSublabel =
                        nextStart.length() > 0 ? nextStart + " · " + nextName : nextName;
                }
            }
            menu.addItem(
                new PdlItem(
                    "groups",
                    WatchUi.loadResource(Rez.Strings.RegisteredGroups),
                    groupsSublabel,
                    { :icon => :mine, :iconFamily => :indigo }
                )
            );

            var ridesSublabel = countLabel(rides.size(), Rez.Strings.RideOne, Rez.Strings.RideMany);
            if (rides.size() == 0) {
                ridesSublabel = WatchUi.loadResource(Rez.Strings.NoRides);
            }
            var ridesItem = new PdlItem(
                "rides",
                WatchUi.loadResource(Rez.Strings.Rides),
                ridesSublabel,
                { :icon => :rides, :iconFamily => :blue }
            );

            var routesSublabel = countLabel(
                routes.size(),
                Rez.Strings.RouteOne,
                Rez.Strings.RouteMany
            );
            if (routes.size() == 0) {
                routesSublabel = WatchUi.loadResource(Rez.Strings.NoRoutes);
            }
            var routesItem = new PdlItem(
                "routes",
                WatchUi.loadResource(Rez.Strings.Routes),
                routesSublabel,
                { :icon => :routes, :iconFamily => :blue }
            );

            // Put Routes first when there are no rides to show
            if (rides.size() == 0) {
                menu.addItem(routesItem);
                menu.addItem(ridesItem);
            } else {
                menu.addItem(ridesItem);
                menu.addItem(routesItem);
            }

            menu.addItem(
                new PdlItem("logout", WatchUi.loadResource(Rez.Strings.Logout), null, {
                    :dim => true,
                })
            );

            WatchUi.switchToView(
                menu,
                new HomeMenuDelegate(groups, rides, routes, _apiClient, _formatUtils),
                WatchUi.SLIDE_IMMEDIATE
            );
        } else {
            _error = WatchUi.loadResource(Rez.Strings.ConnectionError);
            WatchUi.requestUpdate();
        }
    }

    // "1 ride" / "3 rides": zero never comes here, each entry has its own empty wording.
    private function countLabel(count, oneId, manyId) {
        return count + " " + WatchUi.loadResource(count == 1 ? oneId : manyId);
    }

    function getApiClient() {
        return _apiClient;
    }

    function onLayout(dc) {}

    function onUpdate(dc) {
        // Clear screen
        dc.setColor(Theme.text(), Theme.background());
        dc.clear();

        var width = dc.getWidth();
        var height = dc.getHeight();
        var centerX = width / 2;
        var centerY = height / 2;

        if (_isLoading) {
            // Show loading message
            dc.setColor(Theme.text(), Graphics.COLOR_TRANSPARENT);
            dc.drawText(
                centerX,
                centerY,
                Graphics.FONT_SMALL,
                WatchUi.loadResource(Rez.Strings.LoadingRoutes),
                Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER
            );
            return;
        }

        if (_error != null) {
            // Show error
            dc.setColor(Theme.danger(), Graphics.COLOR_TRANSPARENT);
            dc.drawText(
                centerX,
                centerY,
                Graphics.FONT_SMALL,
                _error,
                Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER
            );
            return;
        }
    }
}
