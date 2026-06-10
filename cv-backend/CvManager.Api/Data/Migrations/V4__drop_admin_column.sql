-- The `admin` boolean is retired in favour of the role / user_role tables, which
-- are now the single source of truth for authorization. The earlier V3 migration
-- has already seeded an ADMIN role for every user that had admin = TRUE, so the
-- column carries no remaining information by this point.
ALTER TABLE user_account DROP COLUMN admin;
