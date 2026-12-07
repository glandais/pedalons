-- docs/LEDGER_*.md API-253: OAuth 1.0a is gone from the code (Garmin retires it on 2026-12-31, and
-- production moved to a new OAuth 2.0 application, whose tokens the old ones cannot become: API-61).
--
-- The connections still holding an OAuth 1.0a token wait for a reconnection, which keeps their
-- automatic sending. Without its secret the previous release, still running during a rolling deploy,
-- takes such a connection for an OAuth 2.0 one to reconnect, and no longer drops it at an upload.
update gps_service_connections
   set sync_reconnect_required_at = coalesce(sync_reconnect_required_at, now()),
       access_token_secret_encrypted = null
 where access_token_secret_encrypted is not null;

-- A consumer key and secret are no OAuth 2.0 client: such a credential is switched off until an
-- administrator enters the new ones.
update domain_gps_credentials
   set active = false, oauth_version = 'OAUTH2'
 where oauth_version = 'OAUTH1';
update domain_gps_credentials
   set legacy_oauth1_secret_encrypted = null
 where legacy_oauth1_secret_encrypted is not null;

delete from gps_oauth_states where request_token_secret_encrypted is not null;

-- The four columns stay for now: the previous release still maps them. A later release drops them.
