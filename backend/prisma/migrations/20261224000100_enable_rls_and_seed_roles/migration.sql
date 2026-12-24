-- Enable Row Level Security on every table in public schema.
-- Express + Prisma owns JWT authentication and connects directly as the DB owner/service role.
-- Revoking anon/authenticated prevents exposing medical/user data via Supabase Data (REST) API.
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN (
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename <> '_prisma_migrations'
  ) LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', r.tablename);
  END LOOP;
END $$;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;

-- Idempotently seed the 5 fixed system roles matching backend/scripts/system-roles.js
INSERT INTO "roles" ("id", "name", "description") VALUES
  (1, 'Admin', 'Quản trị viên'),
  (2, 'Doctor', 'Bác sĩ'),
  (3, 'Patient', 'Bệnh nhân'),
  (4, 'Receptionist', 'Tiếp tân'),
  (5, 'STAFF', 'Nhân viên cận lâm sàng')
ON CONFLICT ("id") DO NOTHING;

-- Sync sequence so future inserts without explicit ID never collide
SELECT setval(
  pg_get_serial_sequence('"roles"', 'id'),
  COALESCE((SELECT MAX("id") FROM "roles"), 1),
  true
);
