-- docs/LEDGER_*.md API-306: a client_id may be the https URL of its metadata document (up to 255
-- characters, 'oauth:' + 255 in device_client), and the name read in it is kept with the code and
-- the session. Widening a varchar rewrites neither the table nor its indexes; the new columns are
-- nullable: the previous release, which shares the database during a rolling deploy, reads the
-- same values and ignores the columns (Hibernate validate compares types, not lengths).
alter table oauth_authorization_codes
  alter column client_id type varchar(300),
  add column client_name varchar(60);
alter table auth_sessions
  alter column device_client type varchar(300),
  add column client_name varchar(60);
