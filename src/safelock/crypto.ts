export interface SaltedHash {
  hashBase64: string;
  saltBase64: string;
}

const PBKDF2_ITERATIONS = 100_000;
const SALT_LENGTH_BYTES = 16;
const DERIVED_KEY_BITS = 256;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function normalizeSecurityAnswer(answer: string): string {
  return answer.trim().toLowerCase();
}

async function derivePbkdf2(secret: string, salt: Uint8Array): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const saltCopy = new Uint8Array(salt.length);
  saltCopy.set(salt);

  const derivedBits = await globalThis.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltCopy,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    DERIVED_KEY_BITS
  );

  return new Uint8Array(derivedBits);
}

export async function hashSecretPbkdf2(secret: string): Promise<SaltedHash> {
  const salt = new Uint8Array(SALT_LENGTH_BYTES);
  globalThis.crypto.getRandomValues(salt);
  const derived = await derivePbkdf2(secret, salt);
  return {
    hashBase64: bytesToBase64(derived),
    saltBase64: bytesToBase64(salt),
  };
}

export async function verifySecretPbkdf2(
  secret: string,
  expectedHashBase64: string,
  saltBase64: string
): Promise<boolean> {
  if (!expectedHashBase64 || !saltBase64) return false;
  try {
    const salt = base64ToBytes(saltBase64);
    const expected = base64ToBytes(expectedHashBase64);
    const actual = await derivePbkdf2(secret, salt);
    return constantTimeEqual(actual, expected);
  } catch {
    return false;
  }
}
