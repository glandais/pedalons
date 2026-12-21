using Toybox.Lang;

/**
 * The polling interval of the device code flow (RFC 8628), in milliseconds. The server's interval,
 * never under 5 s (§3.2: also covers an interval of 0 or less), and 5 s more after each
 * `SLOW_DOWN` (§3.5).
 */
module PollInterval {
    const MIN_MS = 5000;
    const SLOW_DOWN_STEP_MS = 5000;

    function initial(intervalSeconds) as Lang.Number {
        if (intervalSeconds == null) {
            return MIN_MS;
        }
        var ms = intervalSeconds * 1000;
        return ms < MIN_MS ? MIN_MS : ms;
    }

    function slowedDown(currentMs as Lang.Number) as Lang.Number {
        return currentMs + SLOW_DOWN_STEP_MS;
    }
}
