-- Owner-run Oracle migration. Back up first. No Razorpay billing is enabled here.
-- Re-runnable; retained identities use server-generated HMACs, never raw phones.
BEGIN;
CREATE TABLE IF NOT EXISTS public.trial_identity_history (
  identity_hash text PRIMARY KEY,
  trial_used boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.trial_identity_history TO service_role;
REVOKE ALL ON public.trial_identity_history FROM anon, authenticated;
ALTER TABLE public.trial_identity_history ENABLE ROW LEVEL SECURITY;
-- Deliberately no user policy: eligibility is returned by an authenticated server function.

-- Serialize account deletion with concurrent inserts/updates so an old worker
-- or browser request cannot recreate data after the deletion commits.
CREATE OR REPLACE FUNCTION public.reject_deleted_account_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE target uuid;
BEGIN
  IF TG_TABLE_NAME = 'profiles' THEN target := NEW.id; ELSE target := NEW.user_id; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(target::text, 0));
  IF EXISTS (SELECT 1 FROM public.deleted_accounts WHERE user_id = target) THEN
    RAISE EXCEPTION 'Account deleted';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.reject_deleted_account_write() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reject_deleted_account_write() TO service_role;

CREATE OR REPLACE FUNCTION public.delete_user_account_self(_target uuid, _identity_hash text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t text;
BEGIN
  -- Callable only by the verified app server; _target is its bearer subject.
  IF _identity_hash IS NULL OR _identity_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid identity'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(_target::text, 0));
  IF public.has_role(_target, 'admin') THEN RAISE EXCEPTION 'Admin accounts cannot be deleted'; END IF;
  PERFORM 1 FROM public.profiles WHERE id = _target FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;
  -- Resolve billing before deleting. Keep payment/audit records, never claim
  -- that removing an account cancels an external recurring mandate.
  PERFORM 1 FROM public.subscriptions WHERE user_id = _target FOR UPDATE;
  IF EXISTS (SELECT 1 FROM public.subscriptions WHERE user_id = _target
    AND is_active AND plan IN ('pro', 'business') AND subscription_ends_at > now()) THEN
    RAISE EXCEPTION 'Active billing must be resolved before deletion';
  END IF;
  INSERT INTO public.trial_identity_history(identity_hash, trial_used) VALUES (_identity_hash, true)
    ON CONFLICT(identity_hash) DO UPDATE SET trial_used = true, updated_at = now();
  INSERT INTO public.deleted_accounts(user_id) VALUES(_target) ON CONFLICT DO NOTHING;
  DELETE FROM public.referrals WHERE referrer_id = _target OR referred_id = _target;
  FOREACH t IN ARRAY ARRAY['forwarding_logs','forwarding_rules','telegram_channels','telegram_sessions',
    'telegram_auth','worker_tokens','credit_transactions','daily_checkins','wallets','subscriptions',
    'phone_login_attempts','user_roles'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DELETE FROM public.%I WHERE user_id = $1', t) USING _target;
    END IF;
  END LOOP;
  DELETE FROM public.profiles WHERE id = _target;
  -- Payment events and admin audit entries are retained for accounting.
  -- No changes to auth.users or the user's actual Telegram account.
END $$;
REVOKE ALL ON FUNCTION public.delete_user_account_self(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_user_account_self(uuid,text) TO service_role;

-- Retain the existing admin deletion path; prepare its blocked tombstones
-- before the deletion marker so the new write guard does not reject cleanup.
CREATE OR REPLACE FUNCTION public.delete_user_account_admin(_actor uuid, _target uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t text; saved_phone text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(_target::text, 0));
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
  IF _actor = _target OR public.has_role(_target, 'admin') THEN RAISE EXCEPTION 'Admin accounts cannot be deleted'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = _target) THEN RAISE EXCEPTION 'Account not found'; END IF;
  SELECT phone INTO saved_phone FROM public.telegram_sessions WHERE user_id = _target LIMIT 1;
  IF saved_phone IS NULL THEN SELECT phone INTO saved_phone FROM public.telegram_auth WHERE user_id = _target LIMIT 1; END IF;
  -- Keep only a blocked identity tombstone to prevent reusing existing sign-in tickets.
  UPDATE public.profiles SET display_name = 'Deleted account', email = NULL, avatar_url = NULL,
    is_blocked = true, blocked_reason = 'Account deleted by admin' WHERE id = _target;
  UPDATE public.forwarding_rules SET enabled = false WHERE user_id = _target;
  IF saved_phone IS NOT NULL THEN
    INSERT INTO public.telegram_auth(user_id, phone, status, pending_action)
      VALUES(_target, saved_phone, 'logged_out', NULL)
      ON CONFLICT(user_id) DO UPDATE SET phone = excluded.phone, status = 'logged_out',
        pending_action = NULL, code = NULL, phone_code_hash = NULL, two_fa_password = NULL;
  END IF;
  INSERT INTO public.deleted_accounts(user_id) VALUES(_target) ON CONFLICT DO NOTHING;
  DELETE FROM public.referrals WHERE referrer_id = _target OR referred_id = _target;
  FOREACH t IN ARRAY ARRAY['forwarding_logs','forwarding_rules','telegram_channels','telegram_sessions','worker_tokens','credit_transactions','daily_checkins','wallets','subscriptions','phone_login_attempts'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DELETE FROM public.%I WHERE user_id = $1', t) USING _target;
    END IF;
  END LOOP;
  DELETE FROM public.user_roles WHERE user_id = _target;
  -- Preserve payment/audit records for bookkeeping; no auth.users changes.
  INSERT INTO public.admin_audit_log(admin_id, action, detail) VALUES(_actor, 'user_deleted', jsonb_build_object('userId', _target));
END $$;
REVOKE ALL ON FUNCTION public.delete_user_account_admin(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_user_account_admin(uuid,uuid) TO service_role;

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['profiles','forwarding_rules','forwarding_logs','telegram_sessions',
    'telegram_auth','telegram_channels','worker_tokens','subscriptions','wallets','user_roles'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS reject_deleted_account_write ON public.%I', t);
      EXECUTE format('CREATE TRIGGER reject_deleted_account_write BEFORE INSERT OR UPDATE ON public.%I
        FOR EACH ROW EXECUTE FUNCTION public.reject_deleted_account_write()', t);
    END IF;
  END LOOP;
END $$;
NOTIFY pgrst, 'reload schema';
COMMIT;