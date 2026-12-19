alter table booths add column pin_failures int not null default 0, add column pin_locked_until timestamptz;
