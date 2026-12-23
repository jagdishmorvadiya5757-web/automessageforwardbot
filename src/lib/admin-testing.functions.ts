import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from './oracle-auth-middleware';
import { assertDeletableUser, validTestCode } from './admin-testing';

export const listAdminTests = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { assertAdmin } = await import('./admin-guard.server'); await assertAdmin(context);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const db = supabaseAdmin as any;
  const { error: cleanup } = await db.from('admin_test_scenarios').delete().eq('created_by', context.userId).lte('expires_at', new Date().toISOString());
  if (cleanup) return { tests: [], unavailable: true };
  const { data, error } = await db.from('admin_test_scenarios').select('*').eq('created_by', context.userId).order('created_at', { ascending: false }).limit(20);
  if (error) throw new Error('Could not load test scenarios.');
  return { tests: data as { id: string; name: string; test_number: string; code: string; expires_at: string }[], unavailable: false };
});
export const createAdminTest = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ name: z.string().trim().min(1).max(40), number: z.string().regex(/^TEST-\d{1,12}$/) }).parse(d))
  .handler(async ({ data, context }) => {
    const { assertAdmin } = await import('./admin-guard.server'); await assertAdmin(context);
    const { randomInt } = await import('node:crypto');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await (supabaseAdmin as any).from('admin_test_scenarios').insert({ created_by: context.userId, name: data.name, test_number: data.number, code: String(randomInt(100000, 1000000)) });
    if (error) throw new Error('Test scenarios need Oracle SQL 13.');
    return { ok: true };
  });
export const verifyAdminTest = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ id: z.string().uuid(), code: z.string().regex(/^\d{6}$/) }).parse(d))
  .handler(async ({ data, context }) => {
    const { assertAdmin } = await import('./admin-guard.server'); await assertAdmin(context);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const db = supabaseAdmin as any;
    const { data: test, error } = await db.from('admin_test_scenarios').select('code, expires_at').eq('id', data.id).eq('created_by', context.userId).maybeSingle();
    if (error || !test || !validTestCode(test.code, data.code, test.expires_at)) throw new Error('Test code is incorrect or expired.');
    const { data: consumed, error: consumeError } = await db.from('admin_test_scenarios').update({ code: '' }).eq('id', data.id).eq('created_by', context.userId).eq('code', test.code).select('id');
    if (consumeError || !consumed?.length) throw new Error('Test code has already been used.');
    return { ok: true };
  });
export const clearAdminTests = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { assertAdmin } = await import('./admin-guard.server'); await assertAdmin(context);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { error } = await (supabaseAdmin as any).from('admin_test_scenarios').delete().eq('created_by', context.userId);
  if (error) throw new Error('Could not clear test scenarios.');
  return { ok: true };
});
export const deleteUserAdmin = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ userId: z.string().uuid(), confirmation: z.literal('DELETE') }).parse(d))
  .handler(async ({ data, context }) => {
    const { assertAdmin } = await import('./admin-guard.server'); await assertAdmin(context);
    const { data: isAdmin, error: roleError } = await context.supabase.rpc('has_role', { _user_id: data.userId, _role: 'admin' });
    if (roleError) throw new Error('Could not verify account permissions.');
    assertDeletableUser(context.userId, data.userId, !!isAdmin);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await (supabaseAdmin as any).rpc('delete_user_account_admin', { _actor: context.userId, _target: data.userId });
    if (error) throw new Error('Could not delete account. Apply Oracle SQL 13 and try again.');
    return { ok: true };
  });

export const getAdminTestRules = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<import('./rules.functions').RuleRow[]> => {
    const { assertAdmin } = await import('./admin-guard.server'); await assertAdmin(context);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: row, error } = await (supabaseAdmin as any).from('admin_test_scenarios').select('rules').eq('id', data.id).eq('created_by', context.userId).eq('code', '').gt('expires_at', new Date().toISOString()).maybeSingle();
    if (error || !row) throw new Error('Test session expired. Create a new test.');
    return row.rules ?? [];
  });
export const changeAdminTestRule = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ id: z.string().uuid(), action: z.enum(['save', 'delete', 'toggle', 'reset', 'stop']), rule: z.record(z.string(), z.unknown()) }).parse(d))
  .handler(async ({ data, context }) => {
    const { assertAdmin } = await import('./admin-guard.server'); await assertAdmin(context);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const db = supabaseAdmin as any;
    const { data: test, error } = await db.from('admin_test_scenarios').select('rules').eq('id', data.id).eq('created_by', context.userId).eq('code', '').gt('expires_at', new Date().toISOString()).maybeSingle();
    if (error || !test) throw new Error('Test session expired.');
    const { mutateTestRules } = await import('./admin-testing');
    const rules = mutateTestRules(test.rules ?? [], data.action, data.rule);
    const { data: updated, error: writeError } = await db.from('admin_test_scenarios').update({ rules }).eq('id', data.id).eq('created_by', context.userId).eq('code', '').gt('expires_at', new Date().toISOString()).select('id');
    if (writeError || !updated?.length) throw new Error('Could not save the test rule.');
    return { ok: true };
  });
