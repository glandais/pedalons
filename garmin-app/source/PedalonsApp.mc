using Toybox.Application;
using Toybox.Communications;
using Toybox.Lang;
using Toybox.System;
using Toybox.Time;
using Toybox.Timer;
using Toybox.WatchUi;

/**
 * Main Pédalons application for Garmin Connect IQ.
 * Allows users to browse and download routes from their teams.
 * Uses Device Code Flow (RFC 8628) for authentication.
 */
class PedalonsApp extends Application.AppBase {
    private var _authManager;
    private var _apiClient;
    private var _loginView;
    private var _pollTimer;
    private var _deviceCode;
    // When the code shown expires (seconds since the epoch), null while there is none.
    private var _codeExpiresAt;
    // A poll request has not answered yet: the next tick waits for it.
    private var _pollInFlight;
    // The current polling interval in milliseconds; grows by 5 s on each SLOW_DOWN (RFC 8628).
    private var _pollInterval;

    function initialize() {
        AppBase.initialize();
        _authManager = new AuthManager();
        _apiClient = new ApiClient(_authManager);
        _loginView = null;
        _pollTimer = null;
        _pollInterval = PollInterval.MIN_MS;
        _deviceCode = null;
        _codeExpiresAt = null;
        _pollInFlight = false;
    }

    function onStart(state) {}

    function onStop(state) {
        // Stop polling if active
        if (_pollTimer != null) {
            _pollTimer.stop();
            _pollTimer = null;
        }
    }

    // The Edge went to or from night mode: the drawn views follow (Theme.mc)
    function onNightModeChanged() {
        WatchUi.requestUpdate();
    }

    function getInitialView() {
        if (_authManager.hasSession()) {
            return showRouteList();
        } else {
            return showLoginView();
        }
    }

    /**
     * Show the login view prompting user to authenticate.
     */
    function showLoginView() {
        _loginView = new LoginView();
        var delegate = new LoginDelegate(self);
        return [_loginView, delegate];
    }

    /**
     * Open the login screen over whatever is shown: the session is over, or the user logged out.
     * Nothing to do when it is already open, a pairing code may be on it.
     */
    function openLogin() {
        if (_loginView != null) {
            return;
        }
        var viewPair = showLoginView();
        WatchUi.switchToView(viewPair[0], viewPair[1], WatchUi.SLIDE_IMMEDIATE);
    }

    /**
     * Show the route list view.
     */
    function showRouteList() {
        _loginView = null;
        var view = new PedalonsView(_apiClient);
        var delegate = new PedalonsDelegate(view);
        return [view, delegate];
    }

    /**
     * Start the Device Code Flow.
     * Requests a device code, displays it, and starts polling.
     */
    function startDeviceCodeFlow() {
        // A flow is never resumed: the code lives as long as this screen (docs/LEDGER_*.md
        // AUD-29). What an older version stored for a resume that never came is dropped.
        _authManager.clearDeviceCode();
        stopPolling();
        _codeExpiresAt = null;
        _apiClient.requestDeviceCode(method(:onDeviceCodeReceived));
    }

    /**
     * Callback when device code is received.
     */
    function onDeviceCodeReceived(result) {
        if (result.get("success") == true) {
            _deviceCode = result.get("deviceCode");
            var userCode = result.get("userCode");
            var expiresIn = result.get("expiresIn");
            var interval = result.get("interval");

            _codeExpiresAt = Time.now().value() + expiresIn;
            _pollInFlight = false;

            // Update the login view to show the code
            if (_loginView != null) {
                _loginView.setDeviceCode(
                    userCode,
                    result.get("verificationUri"),
                    result.get("verificationUriComplete")
                );
            }

            // Start polling timer
            // Connect IQ Timer expects milliseconds
            _pollInterval = PollInterval.initial(interval); // Minimum 5 seconds per RFC 8628

            _pollTimer = new Timer.Timer();
            _pollTimer.start(method(:pollForToken), _pollInterval, true);
        } else {
            // Request failed, show error
            WatchUi.switchToView(
                new ErrorView(WatchUi.loadResource(Rez.Strings.ConnectionError)),
                new ErrorDelegate(self),
                WatchUi.SLIDE_IMMEDIATE
            );
        }
    }

    /**
     * Poll for token authorization.
     * Called periodically by the timer.
     */
    function pollForToken() as Void {
        // Check if device code expired
        if (_codeExpiresAt == null || Time.now().value() > _codeExpiresAt) {
            codeExpired();
            return;
        }
        // One request at a time: a slow answer must not stack requests behind it.
        if (_pollInFlight) {
            return;
        }

        _pollInFlight = true;
        _apiClient.pollForToken(_deviceCode, method(:onPollResponse));
    }

    private function codeExpired() {
        stopPolling();
        _codeExpiresAt = null;
        if (_loginView != null) {
            _loginView.setStatus(WatchUi.loadResource(Rez.Strings.CodeExpired));
        }
    }

    /**
     * Callback when poll response is received.
     */
    function onPollResponse(result) {
        _pollInFlight = false;
        if (result.get("success") == true) {
            // Success! Tokens received and saved
            stopPolling();
            _codeExpiresAt = null;

            // Switch to route list
            var viewPair = showRouteList();
            WatchUi.switchToView(viewPair[0], viewPair[1], WatchUi.SLIDE_IMMEDIATE);
            return;
        }

        if (result.get("pending") == true) {
            // Normal state - authorization pending, keep polling
            return;
        }

        if (result.get("slowDown") == true) {
            // RFC 8628 §3.5: 5 s more between polls, and the pairing goes on.
            if (_pollTimer != null) {
                _pollInterval = PollInterval.slowedDown(_pollInterval);
                _pollTimer.stop();
                _pollTimer.start(method(:pollForToken), _pollInterval, true);
            }
            return;
        }

        if (result.get("expired") == true) {
            codeExpired();
            return;
        }

        if (result.get("transient") == true) {
            // No phone or network for a moment, or the server busy: the code is still shown and
            // still good, the next tick tries again (docs/LEDGER_*.md AUD-29).
            return;
        }

        // The server refused the code: stop polling and show error
        stopPolling();
        _codeExpiresAt = null;

        if (_loginView != null) {
            _loginView.setStatus(WatchUi.loadResource(Rez.Strings.AuthError));
        }
    }

    /**
     * Stop the polling timer.
     */
    private function stopPolling() {
        if (_pollTimer != null) {
            _pollTimer.stop();
            _pollTimer = null;
        }
    }

    /**
     * Get the auth manager instance.
     */
    function getAuthManager() {
        return _authManager;
    }

    /**
     * Get the API client instance.
     */
    function getApiClient() {
        return _apiClient;
    }
}
