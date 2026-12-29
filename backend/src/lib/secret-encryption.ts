import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';

function getEncryptionKey() {
  if (env.INTEGRATION_ENCRYPTION_KEY) return Buffer.from(env.INTEGRATION_ENCRYPTION_KEY, 'hex');
  // Development fallback. Production requires a dedicated 32-byte key in .env.
  return createHash('sha256').update(env.ACCESS_TOKEN_SECRET).digest();
}

export function encryptSecret(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptSecret(value: string) {
  const [version, ivEncoded, tagEncoded, dataEncoded] = value.split('.');
  if (version !== 'v1' || !ivEncoded || !tagEncoded || !dataEncoded) {
    throw new Error('Integratsiya maxfiy kaliti formati yaroqsiz.');
  }
  const decipher = createDecipheriv('aes-256-gcm', getEncryptionKey(), Buffer.from(ivEncoded, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagEncoded, 'base64url'));
  return Buffer.concat([
    decipher.update(Buffer.from(dataEncoded, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
}
