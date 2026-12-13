-- Per-user settings: pause all forwarding + saved time zone. Safe to re-run.
-- Reuses public.profiles (one row per user); no new table.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS global_paused BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata';

-- A user may read and update only their own row.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'profiles'
      AND policyname = 'Users manage own profile'
  ) THEN
    CREATE POLICY "Users manage own profile" ON public.profiles FOR ALL
      USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
