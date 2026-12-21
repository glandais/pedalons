using Toybox.Lang;
using Toybox.Test;

/** PollInterval: the RFC 8628 pace of the pairing. Run with `make test` (simulator started). */
(:test)
module PollIntervalTest {
    (:test)
    function keepsTheServersInterval(logger as Test.Logger) as Lang.Boolean {
        return PollInterval.initial(8) == 8000;
    }

    (:test)
    function neverBelowFiveSeconds(logger as Test.Logger) as Lang.Boolean {
        return (
            PollInterval.initial(0) == 5000 &&
            PollInterval.initial(-3) == 5000 &&
            PollInterval.initial(2) == 5000 &&
            PollInterval.initial(null) == 5000
        );
    }

    (:test)
    function slowDownAddsFiveSecondsEachTime(logger as Test.Logger) as Lang.Boolean {
        var once = PollInterval.slowedDown(5000);
        return once == 10000 && PollInterval.slowedDown(once) == 15000;
    }
}
