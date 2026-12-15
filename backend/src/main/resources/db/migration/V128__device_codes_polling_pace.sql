-- Polling pace of a device code (RFC 8628 §3.5, docs/LEDGER_*.md AUD-27): a device polling /token
-- faster than its interval hears SLOW_DOWN, and its interval grows by 5 seconds.
--
-- next_poll_at: the theoretical time of the next poll (GCRA), null until the first poll.
-- poll_interval_seconds: the interval this code must keep; starts at the interval announced by
-- POST /api/device/oauth/device (DeviceAuthService.POLLING_INTERVAL_SECONDS).
--
-- Both are new nullable or defaulted columns: the previous release, which ignores them, keeps
-- working during a rolling update.
ALTER TABLE device_codes ADD COLUMN next_poll_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE device_codes ADD COLUMN poll_interval_seconds INTEGER NOT NULL DEFAULT 5;
