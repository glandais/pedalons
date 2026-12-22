using Toybox.Lang;

/**
 * What an authenticated exchange with the server says about the session (docs/LEDGER_*.md API-320).
 * A failure is not the end of a session: only OVER drops the tokens and opens the login screen.
 */
module SessionOutcome {
    // The request succeeded.
    const OK = 0;
    // It failed (no phone, no network, server error, unreadable answer): the session is kept.
    const FAILED = 1;
    // The server no longer knows the session: only a new pairing helps.
    const OVER = 2;

    /**
     * Of a token refresh. The server refuses a refresh token for good with a 400 and one of these
     * two codes; any other 4xx may come from something in between, and costs no pairing.
     */
    function ofRefresh(responseCode as Lang.Number, data) as Lang.Number {
        if (!(data instanceof Lang.Dictionary)) {
            return FAILED;
        }
        var dict = data as Lang.Dictionary;
        if (responseCode == 200) {
            return dict.get("accessToken") != null && dict.get("expiresIn") != null ? OK : FAILED;
        }
        if (responseCode == 400) {
            var code = dict.get("code");
            if (code != null && (code.equals("TOKEN_INVALID") || code.equals("SESSION_EXPIRED"))) {
                return OVER;
            }
        }
        return FAILED;
    }

    /** Of a request sent with the access token: a 401 means « pair again » (DeviceSessionFilter). */
    function ofRequest(responseCode as Lang.Number) as Lang.Number {
        if (responseCode == 200) {
            return OK;
        }
        return responseCode == 401 ? OVER : FAILED;
    }
}
