-- Unique public account ID (FF-XXXXXXXX) for every user. Safe to re-run.
-- Reuses public.profiles; the user's name stays in the existing display_name column.

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS public_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS profiles_public_id_key ON public.profiles (public_id);

-- FF- plus 8 characters from an alphabet without 0, O, 1 and I; retries on collision.
CREATE OR REPLACE FUNCTION public.gen_public_id()
RETURNS text
LANGUAGE plpgsql VOLATILE SET search_path = public
AS $$
DECLARE
  alphabet CONSTANT text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  candidate text;
BEGIN
  LOOP
    candidate := 'FF-';
    FOR i IN 1..8 LOOP
      candidate := candidate || substr(alphabet, 1 + floor(random() * 32)::int, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE public_id = candidate);
  END LOOP;
  RETURN candidate;
END;
$$;

-- New rows get an ID automatically; once set, an ID can never be changed.
CREATE OR REPLACE FUNCTION public.profiles_keep_public_id()
RETURNS trigger
LANGUAGE plpgsql SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.public_id IS NOT NULL THEN
    NEW.public_id := OLD.public_id;
  ELSIF NEW.public_id IS NULL THEN
    NEW.public_id := public.gen_public_id();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_public_id ON public.profiles;
CREATE TRIGGER trg_profiles_public_id
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_keep_public_id();

-- Backfill every existing user, one row at a time so each ID is checked against the others.
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT id FROM public.profiles WHERE public_id IS NULL LOOP
    UPDATE public.profiles SET public_id = public.gen_public_id() WHERE id = r.id;
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';

-- Check after running (both should return 0 rows / 0):
--   SELECT count(*) FROM public.profiles WHERE public_id IS NULL;
--   SELECT public_id FROM public.profiles GROUP BY public_id HAVING count(*) > 1;
-- Admin side is open only to accounts with the admin role. List them with:
--   SELECT r.user_id, p.display_name, p.public_id, s.phone
--   FROM public.user_roles r
--   LEFT JOIN public.profiles p ON p.id = r.user_id
--   LEFT JOIN public.telegram_sessions s ON s.user_id = r.user_id
--   WHERE r.role = 'admin';
