import { describe, expect, it } from 'vitest';
import { required } from '../../src/lib/validation';

describe('required', () => {
  it('accepts non-empty values', () => {
    expect(required('hello')).toBe(true);
  });

  it('rejects an empty string', () => {
    expect(required('')).toBe(false);
  });

  it('rejects whitespace-only values', () => {
    expect(required('   ')).toBe(false);
    expect(required('\t\n')).toBe(false);
  });

  it('accepts values padded with whitespace', () => {
    expect(required('  hi  ')).toBe(true);
  });
});
