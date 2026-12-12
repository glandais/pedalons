-- docs/LEDGER_*.md API-268: what the application asked for, to decide on an id_token at the exchange.
alter table oauth_authorization_codes
  add column scope varchar(100),
  add column nonce varchar(500);
