import { config } from '../config';

const encoder = new TextEncoder();

export interface TokenPayload {
  sub: number;
  email: string;
  tv: number;
  iat: number;
  exp: number;
}

export interface AccessToken {
  token: string;
  payload: TokenPayload;
}

const base64UrlEncode = (value: ArrayBuffer | string): string => {
  const bytes = typeof value === 'string' ? encoder.encode(value) : value;
  let binary = '';
  for (const byte of new Uint8Array(bytes)) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const base64UrlDecode = (value: string): Uint8Array => {
  let base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const fromBase64Url = (value: string): string => new TextDecoder().decode(base64UrlDecode(value));

const createHmacKey = () =>
  crypto.subtle.importKey(
    'raw',
    encoder.encode(config.jwtSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );

const signJwt = async (payload: TokenPayload): Promise<string> => {
  const header = { alg: 'HS256', typ: 'JWT' };
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = await crypto.subtle.sign(
    'HMAC',
    await createHmacKey(),
    encoder.encode(`${encodedHeader}.${encodedPayload}`),
  );
  return `${encodedHeader}.${encodedPayload}.${base64UrlEncode(signature)}`;
};

const verifyJwt = async (token: string): Promise<TokenPayload | null> => {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }
  const [encodedHeader, encodedPayload, signature] = parts;
  const key = await createHmacKey();
  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    base64UrlDecode(signature) as unknown as BufferSource,
    encoder.encode(`${encodedHeader}.${encodedPayload}`),
  );
  if (!valid) {
    return null;
  }
  const payload = JSON.parse(fromBase64Url(encodedPayload)) as TokenPayload;
  if (payload.exp * 1000 < Date.now()) {
    return null;
  }
  return payload;
};

const parseExpiresIn = (expiresIn: string): number => {
  const match = /^(\d+)([smhdw])$/.exec(expiresIn);
  if (!match) {
    return 60 * 60 * 24 * 7;
  }
  const value = Number(match[1]);
  const unit = match[2];
  const multipliers: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400, w: 604800 };
  return value * (multipliers[unit] ?? 86400);
};

export const createAccessToken = async (
  userId: number,
  email: string,
  tokenVersion: number,
): Promise<AccessToken> => {
  const now = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    sub: userId,
    email,
    tv: tokenVersion,
    iat: now,
    exp: now + parseExpiresIn(config.jwtExpiresIn),
  };
  const token = await signJwt(payload);
  return { token, payload };
};

export const verifyAccessToken = async (token: string): Promise<TokenPayload | null> => {
  return verifyJwt(token);
};

const PBKDF2_ITERATIONS = 100_000;

export const hashPassword = async (password: string): Promise<string> => {
  const salt = crypto.randomUUID();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: PBKDF2_ITERATIONS },
    key,
    256,
  );
  const hashHex = Array.from(new Uint8Array(bits))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  return `${salt}:${hashHex}`;
};

export const verifyPassword = async (password: string, stored: string): Promise<boolean> => {
  const separatorIndex = stored.indexOf(':');
  const salt = separatorIndex === -1 ? '' : stored.slice(0, separatorIndex);
  const hashHex = separatorIndex === -1 ? '' : stored.slice(separatorIndex + 1);
  if (!salt || !hashHex) {
    return false;
  }
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: PBKDF2_ITERATIONS },
    key,
    256,
  );
  const computed = Array.from(new Uint8Array(bits))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  return computed === hashHex;
};
