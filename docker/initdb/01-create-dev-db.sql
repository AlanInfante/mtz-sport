-- Second logical database in the same local container: dev data for `pnpm dev` / `db:seed` / e2e.
-- Integration tests use mtz_sport_test (POSTGRES_DB) so they can truncate freely.
CREATE DATABASE mtz_sport;
