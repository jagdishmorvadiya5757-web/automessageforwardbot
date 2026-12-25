-- Owner-run, re-runnable. Back up before applying; does not configure Razorpay subscriptions.
BEGIN;
-- Old trials end immediately. Preserve saved rules and paid subscriptions.
UPDATE public.subscriptions SET is_active = false, trial_ends_at = LEAST(COALESCE(trial_ends_at, now()), now()), updated_at = now()
WHERE plan = 'trial';
-- Hide any legacy/free offers. Only the confirmed four products stay public.
UPDATE public.plans SET visible = false WHERE slug NOT IN ('premium-monthly','premium-pro-monthly','premium-yearly','premium-pro-yearly');
INSERT INTO public.plans (slug, name, price, period, perks, duration_days, plan, sort_order, visible) VALUES
 ('premium-monthly','Premium','₹99','per month',ARRAY['10 forwarding rules','Allow / block words','Text-only or photo-only filter'],30,'pro',1,true),
 ('premium-pro-monthly','Premium Pro','₹249','per month',ARRAY['30 forwarding rules','All media filters','Delay & auto-stop','Header / footer & link replace','Schedule & history','Priority support'],30,'business',2,true),
 ('premium-yearly','Premium Yearly','₹999','per year',ARRAY['All Premium features','10 forwarding rules','365 days'],365,'pro',3,true),
 ('premium-pro-yearly','Premium Pro Yearly','₹2,499','per year',ARRAY['All Premium Pro features','30 forwarding rules','365 days'],365,'business',4,true)
ON CONFLICT (slug) DO UPDATE SET
 name=EXCLUDED.name, price=EXCLUDED.price, period=EXCLUDED.period, perks=EXCLUDED.perks,
 duration_days=EXCLUDED.duration_days, plan=EXCLUDED.plan, sort_order=EXCLUDED.sort_order, visible=true,
 -- A link priced for the old plan must not be reused for a new amount.
 payment_link=CASE WHEN regexp_replace(public.plans.price, '[^0-9]', '', 'g')=regexp_replace(EXCLUDED.price, '[^0-9]', '', 'g')
   AND public.plans.duration_days=EXCLUDED.duration_days AND public.plans.plan=EXCLUDED.plan THEN public.plans.payment_link ELSE NULL END;
COMMIT;
-- After applying: configure and verify matching Razorpay links in Admin > Payments & Plans.
