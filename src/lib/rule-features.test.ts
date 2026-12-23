import { describe, expect, it } from 'vitest';
import { chooseFeature, featureCount, featureLocked } from './rule-features';
import { ENTITLEMENTS } from './plan-limits';
describe('optional rule features', () => {
  it('blank means no optional features', () => expect(featureCount('')).toBe(0));
  it('bounds the number to the seven available features', () => { expect(featureCount('99')).toBe(7); expect(featureCount('-1')).toBe(0); });
  it('does not allow the same feature twice', () => expect(chooseFeature(['allow', ''], 1, 'allow')).toEqual(['allow', '']));
  it('adds another feature to the requested slot', () => expect(chooseFeature(['allow', ''], 1, 'delay')).toEqual(['allow', 'delay']));
  it('uses existing subscription locks', () => { expect(featureLocked('header', ENTITLEMENTS.pro)).toBe(true); expect(featureLocked('delay', ENTITLEMENTS.pro)).toBe(false); expect(featureLocked('header', ENTITLEMENTS.business)).toBe(false); });
});
