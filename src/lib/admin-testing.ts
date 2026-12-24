export function assertDeletableUser(actor: string, target: string, targetIsAdmin: boolean) {
  if (actor === target) throw new Error('You cannot delete your own account.');
  if (targetIsAdmin) throw new Error('Admin accounts cannot be deleted.');
}
export function validTestCode(expected: string, received: string, expiresAt: string, now = Date.now()) {
  return now < Date.parse(expiresAt) && /^\d{6}$/.test(received) && expected === received;
}

export function mutateTestRules(rules: Record<string, unknown>[], action: string, input: Record<string, unknown>): Record<string, unknown>[] {
  const id = typeof input['id'] === 'string' ? input['id'] : crypto.randomUUID();
  if (action === 'save') {
    if (rules.length >= 100 && !rules.some(r => r['id'] === id)) throw new Error('Test rule limit reached.');
    const rule: Record<string, unknown> = { forwarded_count: 0, enabled: true, backfill_status: 'idle', backfill_done_count: 0, backfill_detail: null, ...input, id };
    if (input['run_backfill']) rule['backfill_status'] = 'done'; // No real historical messages in simulation.
    return [rule, ...rules.filter(r => r['id'] !== id)];
  }
  if (action === 'delete') return rules.filter(r => r['id'] !== id);
  return rules.map(r => r['id'] !== id ? r : { ...r,
    ...(action === 'toggle' ? { enabled: input['enabled'] === true } : {}),
    ...(action === 'reset' ? { forwarded_count: 0 } : {}),
    ...(action === 'stop' ? { backfill_status: 'cancelled' } : {}),
  });
}
