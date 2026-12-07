-- docs/LEDGER_*.md SEC-47: hash of the cookie given to the browser that starts a connection on the
-- site. Null for a connection started by the mobile app, completed with the app's own session. The
-- rows the previous release inserts during a start-first deploy are null too: they cannot be
-- completed by their callback, and expire within ten minutes.
alter table gps_oauth_states add column browser_binding_hash varchar(64);
