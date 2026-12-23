-- Isolated simulations, never Telegram accounts or public sign-in credentials.
BEGIN;
CREATE TABLE IF NOT EXISTS public.admin_test_scenarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL,
  name text NOT NULL,
  test_number text NOT NULL,
  code text NOT NULL,
  rules jsonb NOT NULL DEFAULT '[]'::jsonb,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '15 minutes',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admin_test_scenarios_owner_idx ON public.admin_test_scenarios(created_by);
GRANT ALL ON public.admin_test_scenarios TO service_role;
ALTER TABLE public.admin_test_scenarios ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public.deleted_accounts (
  user_id uuid PRIMARY KEY,
  deleted_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.deleted_accounts TO service_role;
GRANT SELECT ON public.deleted_accounts TO authenticated;
ALTER TABLE public.deleted_accounts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Own deletion marker" ON public.deleted_accounts;
CREATE POLICY "Own deletion marker" ON public.deleted_accounts FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE OR REPLACE FUNCTION public.delete_user_account_admin(_actor uuid, _target uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t text; saved_phone text;
BEGIN
  IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
  IF _actor = _target OR public.has_role(_target, 'admin') THEN RAISE EXCEPTION 'Admin accounts cannot be deleted'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = _target) THEN RAISE EXCEPTION 'Account not found'; END IF;
  SELECT phone INTO saved_phone FROM public.telegram_sessions WHERE user_id = _target LIMIT 1;
  IF saved_phone IS NULL THEN SELECT phone INTO saved_phone FROM public.telegram_auth WHERE user_id = _target LIMIT 1; END IF;
  INSERT INTO public.deleted_accounts(user_id) VALUES(_target) ON CONFLICT DO NOTHING;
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
NOTIFY pgrst, 'reload schema';
COMMIT;
