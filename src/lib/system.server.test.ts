import { beforeEach, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ enabled: false }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { value: { enabled: state.enabled } } }) }) }) }) } }));
import { assertRulesWritable, MAINTENANCE_WRITE_MESSAGE } from './system.server';
beforeEach(() => { state.enabled = false; });
it('blocks normal-user rule changes during maintenance', async () => { state.enabled = true; await expect(assertRulesWritable(false)).rejects.toThrow(MAINTENANCE_WRITE_MESSAGE); });
it('allows rule changes after maintenance ends', async () => { await expect(assertRulesWritable(false)).resolves.toBeUndefined(); });
it('allows admin repairs during maintenance', async () => { state.enabled = true; await expect(assertRulesWritable(true)).resolves.toBeUndefined(); });
