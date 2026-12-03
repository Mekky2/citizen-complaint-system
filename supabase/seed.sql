-- Supabase Local seed script for Citizen Complaint System (v1 MVP)
-- Ensures local storage buckets exist when running `bunx supabase db reset --local --agent no`.
-- App tables and the 16-category taxonomy are managed exclusively by Alembic in apps/backend/.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('complaints', 'complaints', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('proofs', 'proofs', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

