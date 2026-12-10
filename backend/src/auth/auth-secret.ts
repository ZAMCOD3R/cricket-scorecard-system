import { randomBytes } from 'node:crypto';

export function resolveAuthSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = env.JWT_SECRET || env.SUPABASE_JWT_SECRET;
  if (secret) {
    if (secret.length < 32) {
      throw new Error('JWT_SECRET must contain at least 32 characters');
    }
    return secret;
  }
  if (env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET is required in production');
  }
  return randomBytes(32).toString('hex');
}
