import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt, timingSafeEqual } from 'crypto';
import { ValueTransformer } from 'typeorm';

/**
 * Field-level AES-256-GCM encryption with key ids, so keys can be rotated.
 * Stored format: "<keyId>:<ivB64>:<tagB64>:<cipherB64>"
 */
interface KeyRing {
  active: string;
  keys: Map<string, Buffer>;
}

let ring: KeyRing | null = null;

function loadRing(): KeyRing {
  if (ring) return ring;
  const raw = process.env.FIELD_ENCRYPTION_KEYS ?? '';
  const keys = new Map<string, Buffer>();
  for (const pair of raw.split(',').map((s) => s.trim()).filter(Boolean)) {
    const idx = pair.indexOf(':');
    if (idx < 1) continue;
    const id = pair.slice(0, idx);
    const key = Buffer.from(pair.slice(idx + 1), 'base64');
    if (key.length !== 32) {
      throw new Error(`Encryption key "${id}" must be 32 bytes (base64-encoded).`);
    }
    keys.set(id, key);
  }
  const active = process.env.FIELD_ENCRYPTION_ACTIVE_KEY ?? [...keys.keys()][0];
  if (!active || !keys.has(active)) {
    throw new Error('FIELD_ENCRYPTION_KEYS / FIELD_ENCRYPTION_ACTIVE_KEY are not configured correctly.');
  }
  ring = { active, keys };
  return ring;
}

export function encryptBuffer(plain: Buffer): Buffer {
  const { active, keys } = loadRing();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', keys.get(active)!, iv);
  const enc = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  const header = Buffer.from(`${active}\n`, 'utf8');
  return Buffer.concat([header, iv, tag, enc]);
}

export function decryptBuffer(blob: Buffer): Buffer {
  const { keys } = loadRing();
  const nl = blob.indexOf(0x0a);
  const keyId = blob.subarray(0, nl).toString('utf8');
  const key = keys.get(keyId);
  if (!key) throw new Error(`Unknown encryption key id "${keyId}"`);
  const iv = blob.subarray(nl + 1, nl + 13);
  const tag = blob.subarray(nl + 13, nl + 29);
  const data = blob.subarray(nl + 29);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]);
}

export function encryptString(plain: string): string {
  const { active, keys } = loadRing();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', keys.get(active)!, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${active}:${iv.toString('base64')}:${tag.toString('base64')}:${enc.toString('base64')}`;
}

export function decryptString(stored: string): string {
  const parts = stored.split(':');
  if (parts.length !== 4) return stored; // not encrypted (legacy / seed data)
  const [keyId, ivB64, tagB64, dataB64] = parts;
  const key = loadRing().keys.get(keyId);
  if (!key) throw new Error(`Unknown encryption key id "${keyId}"`);
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]).toString('utf8');
}

/** TypeORM transformer: encrypts a text column transparently. */
export const encryptedText: ValueTransformer = {
  to: (v: string | null | undefined) => (v === null || v === undefined || v === '' ? v : encryptString(v)),
  from: (v: string | null) => (v === null || v === undefined ? v : decryptString(v)),
};

/** TypeORM transformer: encrypts a JSON value stored in a text column. */
export const encryptedJson: ValueTransformer = {
  to: (v: unknown) => (v === null || v === undefined ? v : encryptString(JSON.stringify(v))),
  from: (v: string | null) => (v === null || v === undefined ? v : JSON.parse(decryptString(v))),
};

export function sha256(input: string | Buffer): string {
  return createHash('sha256').update(input).digest('hex');
}

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I/L

/** Human-friendly random code, e.g. "R7KQ-M3TX-9PZA" (~59 bits). */
export function generateCode(prefix = ''): string {
  const groups: string[] = [];
  for (let g = 0; g < 3; g++) {
    let s = '';
    for (let i = 0; i < 4; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    groups.push(s);
  }
  return prefix + groups.join('-');
}

export function normalizeCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function hashCode(code: string): string {
  return sha256(`code:${normalizeCode(code)}`);
}
