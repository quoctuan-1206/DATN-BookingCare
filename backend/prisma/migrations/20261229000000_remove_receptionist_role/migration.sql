-- Remove legacy Receptionist role (id = 4) when unused
DELETE FROM "roles"
WHERE "id" = 4
  AND "name" = 'Receptionist'
  AND NOT EXISTS (
    SELECT 1 FROM "users" WHERE "role_id" = 4
  );
