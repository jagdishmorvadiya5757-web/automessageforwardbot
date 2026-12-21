-- Per-rule clean media copies and fixed-pattern username/Telegram-link cleaner.
-- Re-runnable. Existing rule ownership policies remain unchanged.
ALTER TABLE public.forwarding_rules
  ADD COLUMN IF NOT EXISTS clone_mode boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS regex_cleaner boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS regex_replacement text NOT NULL DEFAULT '';
NOTIFY pgrst, 'reload schema';
