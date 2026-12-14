-- docs/LEDGER_*.md API-270: the scopes a member accepted on a screen that promised to remember
-- them — an https return address that is not this machine. They alone let a code out without a
-- screen: a consent given for a loopback or private-scheme address, whose screen says it will be
-- asked again every time, no longer serves the https address of the same application. Additive,
-- with a default: no release before this one writes the table.

alter table oauth_consents add column silent_scopes text[] not null default '{}';
