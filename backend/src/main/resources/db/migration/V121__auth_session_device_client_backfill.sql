-- docs/LEDGER_*.md API-268: whether a session is delegated is now read from device_client, and
-- /api/device/oauth/token refuses a session without one. A pairing made by the previous release
-- during V58's rollout has none: same rule as V58.
update auth_sessions
set device_client = left(user_agent, length(user_agent) - length(' Device'))
where device_client is null
  and ip_address = 'device'
  and user_agent like '% Device';
