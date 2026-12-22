using Toybox.Lang;
using Toybox.Test;

/** SessionOutcome: what ends a session, and what does not. Run with `make test` (simulator started). */
(:test)
module SessionOutcomeTest {
    (:test)
    function refreshWithTokensIsOk(logger as Test.Logger) as Lang.Boolean {
        // Without a refresh token: the server's answer to a refresh that raced another
        var data = { "accessToken" => "a", "expiresIn" => 900 };
        return SessionOutcome.ofRefresh(200, data) == SessionOutcome.OK;
    }

    (:test)
    function refusedRefreshTokenEndsTheSession(logger as Test.Logger) as Lang.Boolean {
        return (
            SessionOutcome.ofRefresh(400, { "code" => "TOKEN_INVALID" }) == SessionOutcome.OVER &&
            SessionOutcome.ofRefresh(400, { "code" => "SESSION_EXPIRED" }) == SessionOutcome.OVER
        );
    }

    (:test)
    function anyOtherRefreshFailureKeepsTheSession(logger as Test.Logger) as Lang.Boolean {
        var codes = [-104, -2, 0, 401, 403, 404, 408, 429, 500, 502, 503];
        for (var i = 0; i < codes.size(); i++) {
            // Even carrying a code that would end the session on a 400
            if (
                SessionOutcome.ofRefresh(codes[i], { "code" => "TOKEN_INVALID" }) !=
                    SessionOutcome.FAILED ||
                SessionOutcome.ofRefresh(codes[i], null) != SessionOutcome.FAILED
            ) {
                logger.debug("code " + codes[i]);
                return false;
            }
        }
        return true;
    }

    (:test)
    function unreadableRefreshAnswerKeepsTheSession(logger as Test.Logger) as Lang.Boolean {
        return (
            SessionOutcome.ofRefresh(200, null) == SessionOutcome.FAILED &&
            SessionOutcome.ofRefresh(200, "<html>") == SessionOutcome.FAILED &&
            SessionOutcome.ofRefresh(200, { "accessToken" => "a" }) == SessionOutcome.FAILED &&
            SessionOutcome.ofRefresh(400, null) == SessionOutcome.FAILED &&
            SessionOutcome.ofRefresh(400, {}) == SessionOutcome.FAILED &&
            SessionOutcome.ofRefresh(400, { "code" => "BAD_REQUEST" }) == SessionOutcome.FAILED
        );
    }

    (:test)
    function onlyA401EndsTheSessionOfARequest(logger as Test.Logger) as Lang.Boolean {
        var codes = [-402, -104, 0, 400, 403, 404, 429, 500, 503];
        for (var i = 0; i < codes.size(); i++) {
            if (SessionOutcome.ofRequest(codes[i]) != SessionOutcome.FAILED) {
                logger.debug("code " + codes[i]);
                return false;
            }
        }
        return (
            SessionOutcome.ofRequest(200) == SessionOutcome.OK &&
            SessionOutcome.ofRequest(401) == SessionOutcome.OVER
        );
    }
}
