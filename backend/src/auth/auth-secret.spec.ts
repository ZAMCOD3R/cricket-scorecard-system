import { describe, expect, it } from 'vitest';
import { resolveAuthSecret } from './auth-secret.js';

describe('Authentication signing secret', () => {
  it('requires a configured production secret', () => {
    expect(() => resolveAuthSecret({ NODE_ENV: 'production' })).toThrow('required');
  });

  it('rejects short configured secrets', () => {
    expect(() => resolveAuthSecret({ JWT_SECRET: 'too-short' })).toThrow('at least 32');
  });

  it('preserves a configured secret across restarts', () => {
    const secret = 'test-only-secret'.repeat(4);
    expect(resolveAuthSecret({ JWT_SECRET: secret })).toBe(secret);
    expect(resolveAuthSecret({ SUPABASE_JWT_SECRET: secret })).toBe(secret);
  });

  it('generates unpredictable development defaults', () => {
    const first = resolveAuthSecret({ NODE_ENV: 'test' });
    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(resolveAuthSecret({ NODE_ENV: 'test' })).not.toBe(first);
  });
});
