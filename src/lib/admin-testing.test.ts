import { describe, expect, it } from 'vitest';
import { assertDeletableUser, validTestCode, mutateTestRules } from './admin-testing';
describe('admin tests and deletion', () => {
  it('cannot delete self', () => expect(() => assertDeletableUser('a', 'a', false)).toThrow('own account'));
  it('cannot delete another admin', () => expect(() => assertDeletableUser('a', 'b', true)).toThrow('Admin accounts'));
  it('allows deleting a normal user', () => expect(() => assertDeletableUser('a', 'b', false)).not.toThrow());
  it('accepts only the generated unexpired test code', () => { expect(validTestCode('123456', '123456', '2027-01-01', 0)).toBe(true); expect(validTestCode('123456', '000000', '2027-01-01', 0)).toBe(false); });
  it('rejects an expired code', () => expect(validTestCode('123456', '123456', '2026-01-01', Date.parse('2026-12-22'))).toBe(false));
  it('test rules save and update without duplicates', () => { const first = mutateTestRules([], 'save', { id: 'r', name: 'First' }); const next = mutateTestRules(first, 'save', { id: 'r', name: 'Updated' }); expect(next).toHaveLength(1); expect(next[0]?.['name']).toBe('Updated'); });
  it('test deletion affects only the requested rule', () => expect(mutateTestRules([{id:'a'}, {id:'b'}], 'delete', {id:'a'})).toEqual([{id:'b'}]));
  it('test toggle does not change other rules', () => expect(mutateTestRules([{id:'a',enabled:true},{id:'b',enabled:true}], 'toggle', {id:'a',enabled:false})).toEqual([{id:'a',enabled:false},{id:'b',enabled:true}]));
});
