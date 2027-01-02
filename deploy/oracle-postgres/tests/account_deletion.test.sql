-- Run ONLY in a fresh disposable database called ff_lifecycle_test.
\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database() <> 'ff_lifecycle_test' THEN RAISE EXCEPTION 'Disposable test database required'; END IF; END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF;
END $$;
CREATE TABLE profiles(id uuid PRIMARY KEY, display_name text, email text, avatar_url text, is_blocked boolean, blocked_reason text);
CREATE TABLE user_roles(user_id uuid, role text);
CREATE FUNCTION has_role(u uuid,r text) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id=u AND role=r) $$;
CREATE TABLE subscriptions(user_id uuid, is_active boolean, plan text, subscription_ends_at timestamptz);
CREATE TABLE forwarding_rules(id uuid PRIMARY KEY, user_id uuid, enabled boolean);
CREATE TABLE forwarding_logs(user_id uuid, rule_id uuid REFERENCES forwarding_rules(id));
CREATE TABLE telegram_sessions(user_id uuid, phone text);
CREATE TABLE telegram_channels(user_id uuid);
CREATE TABLE telegram_auth(user_id uuid UNIQUE, phone text, status text, pending_action text, code text, phone_code_hash text, two_fa_password text);
CREATE TABLE deleted_accounts(user_id uuid PRIMARY KEY, deleted_at timestamptz DEFAULT now());
CREATE TABLE worker_tokens(user_id uuid);
CREATE TABLE wallets(user_id uuid);
CREATE TABLE credit_transactions(user_id uuid);
CREATE TABLE daily_checkins(user_id uuid);
CREATE TABLE phone_login_attempts(user_id uuid);
CREATE TABLE referrals(referrer_id uuid,referred_id uuid);
CREATE TABLE admin_audit_log(admin_id uuid,action text,detail jsonb);
CREATE TABLE payment_events(user_id uuid,amount_paise integer);
\ir ../15_account_deletion_and_trial_identity.sql
-- Re-running must preserve data and keep both functions callable.
\ir ../15_account_deletion_and_trial_identity.sql

DO $$ DECLARE
  u uuid := '00000000-0000-4000-8000-000000000001';
  other_user uuid := '00000000-0000-4000-8000-000000000002';
  owner_user uuid := '00000000-0000-4000-8000-000000000003';
  rule_id uuid := '00000000-0000-4000-8000-000000000010';
  h text := repeat('a',64); blocked boolean := false;
BEGIN
  INSERT INTO profiles(id) VALUES(u),(other_user),(owner_user);
  INSERT INTO user_roles VALUES(owner_user,'admin');
  INSERT INTO subscriptions VALUES(u,true,'pro',now()+interval '1 day');
  BEGIN PERFORM delete_user_account_self(u,h); EXCEPTION WHEN OTHERS THEN blocked:=true; END;
  IF NOT blocked OR EXISTS(SELECT 1 FROM deleted_accounts WHERE user_id=u) THEN RAISE EXCEPTION 'Active billing guard failed'; END IF;
  DELETE FROM subscriptions WHERE user_id=u;
  blocked:=false;
  BEGIN PERFORM delete_user_account_self(owner_user,h); EXCEPTION WHEN OTHERS THEN blocked:=true; END;
  IF NOT blocked THEN RAISE EXCEPTION 'Admin guard failed'; END IF;
  INSERT INTO forwarding_rules VALUES(rule_id,u,true);
  INSERT INTO forwarding_logs VALUES(u,rule_id);
  INSERT INTO telegram_auth(user_id,phone,status) VALUES(u,'+919876543210','logged_in');
  INSERT INTO telegram_sessions VALUES(u,'+919876543210');
  INSERT INTO worker_tokens VALUES(u);
  INSERT INTO payment_events VALUES(u,9900);
  PERFORM delete_user_account_self(u,h);
  IF EXISTS(SELECT 1 FROM profiles WHERE id=u) OR EXISTS(SELECT 1 FROM forwarding_rules WHERE user_id=u)
    OR EXISTS(SELECT 1 FROM forwarding_logs WHERE user_id=u) OR EXISTS(SELECT 1 FROM telegram_auth WHERE user_id=u)
    OR EXISTS(SELECT 1 FROM telegram_sessions WHERE user_id=u) OR EXISTS(SELECT 1 FROM worker_tokens WHERE user_id=u)
    THEN RAISE EXCEPTION 'Cleanup failed'; END IF;
  IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=other_user) THEN RAISE EXCEPTION 'Other user removed'; END IF;
  IF NOT EXISTS(SELECT 1 FROM payment_events WHERE user_id=u) THEN RAISE EXCEPTION 'Payment retention failed'; END IF;
  IF NOT EXISTS(SELECT 1 FROM trial_identity_history WHERE identity_hash=h AND trial_used) THEN RAISE EXCEPTION 'Trial history missing'; END IF;
  blocked:=false;
  BEGIN INSERT INTO telegram_sessions VALUES(u,'+919876543210'); EXCEPTION WHEN OTHERS THEN blocked:=true; END;
  IF NOT blocked THEN RAISE EXCEPTION 'Deleted session recreated'; END IF;
  blocked:=false;
  BEGIN INSERT INTO profiles(id) VALUES(u); EXCEPTION WHEN OTHERS THEN blocked:=true; END;
  IF NOT blocked THEN RAISE EXCEPTION 'Deleted profile recreated'; END IF;
  IF has_function_privilege('authenticated','delete_user_account_self(uuid,text)','execute')
    OR has_function_privilege('anon','delete_user_account_self(uuid,text)','execute') THEN RAISE EXCEPTION 'Deletion exposed to clients'; END IF;
  IF has_table_privilege('authenticated','trial_identity_history','select') THEN RAISE EXCEPTION 'Identity history exposed'; END IF;
  PERFORM delete_user_account_admin(owner_user,other_user);
  IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=other_user AND is_blocked) THEN RAISE EXCEPTION 'Admin deletion regressed'; END IF;
  RAISE NOTICE 'PASS: self deletion, billing/admin guards, retained payment/identity, no resurrection, admin deletion, grants and rerun';
END $$;

-- Atomic failure must leave the whole account intact.
CREATE TABLE deletion_blocker(rule_id uuid REFERENCES forwarding_rules(id));
DO $$ DECLARE u uuid:='00000000-0000-4000-8000-000000000004'; r uuid:='00000000-0000-4000-8000-000000000014'; BEGIN
  INSERT INTO profiles(id) VALUES(u);
  INSERT INTO forwarding_rules VALUES(r,u,true);
  INSERT INTO deletion_blocker VALUES(r);
  BEGIN PERFORM delete_user_account_self(u,repeat('b',64)); EXCEPTION WHEN foreign_key_violation THEN NULL; END;
  IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=u) OR EXISTS(SELECT 1 FROM deleted_accounts WHERE user_id=u)
    OR EXISTS(SELECT 1 FROM trial_identity_history WHERE identity_hash=repeat('b',64)) THEN RAISE EXCEPTION 'Atomic rollback failed'; END IF;
  RAISE NOTICE 'PASS: cleanup failure rolls back every deletion and history write';
END $$;