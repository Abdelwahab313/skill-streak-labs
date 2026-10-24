-- Local login roles for the bank draft on ss-pg (content/AUTHORING.md "Bank logins"). Never run on a shared database.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'bank_agent') THEN
    CREATE ROLE bank_agent LOGIN PASSWORD 'agent' IN ROLE content_reader;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'bank_writer') THEN
    CREATE ROLE bank_writer LOGIN PASSWORD 'writer' IN ROLE content_writer;
  END IF;
END $$;
-- refresh empties the draft and resets change_set.seq before copying the bank in; only the local writer may
GRANT TRUNCATE ON ALL TABLES IN SCHEMA content TO bank_writer;
GRANT UPDATE ON ALL SEQUENCES IN SCHEMA content TO bank_writer;
