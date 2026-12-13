export type SealRedeemResult =
  | { status: 'ok'; token: string }
  | { status: 'invalid' }
  | { status: 'already_used' };

export type SealConsumeResult =
  | { ok: true }
  | { ok: false; reason: 'invalid_session' };

export interface SealStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface PassSealStore {
  redeem: (rawCode: string) => SealRedeemResult;
  consumeToken: (token: string | undefined | null) => SealConsumeResult;
  verifyToken: (token: string | undefined | null) => boolean;
  revokeToken: (token: string | undefined | null) => void;
}

const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const H256 = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]);

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

export function sha256Bytes(data: Uint8Array): Uint8Array {
  const len = data.length;
  const bitLen = len * 8;
  const paddedLen = Math.ceil((len + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[len] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const hash = new Uint32Array(H256);
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = hash[0];
    let b = hash[1];
    let c = hash[2];
    let d = hash[3];
    let e = hash[4];
    let f = hash[5];
    let g = hash[6];
    let h = hash[7];

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K256[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    hash[0] = (hash[0] + a) >>> 0;
    hash[1] = (hash[1] + b) >>> 0;
    hash[2] = (hash[2] + c) >>> 0;
    hash[3] = (hash[3] + d) >>> 0;
    hash[4] = (hash[4] + e) >>> 0;
    hash[5] = (hash[5] + f) >>> 0;
    hash[6] = (hash[6] + g) >>> 0;
    hash[7] = (hash[7] + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) {
    outView.setUint32(i * 4, hash[i], false);
  }
  return out;
}

const textEncoder = new TextEncoder();

function toHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function sha256Hex(input: string): string {
  return toHex(sha256Bytes(textEncoder.encode(input)));
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const chunk of chunks) total += chunk.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function fromCharCodes(codes: number[]): Uint8Array {
  const out = new Uint8Array(codes.length);
  for (let i = 0; i < codes.length; i++) {
    out[i] = codes[i];
  }
  return out;
}

function decodeBase64(b64: string): Uint8Array {
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

// Packed, XOR-masked 16-byte iterated digests (no plaintext codes or raw hashes in bundle)
const SEAL_PACK =
  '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';

const SEAL_SLICE_BYTES = 16;
const SEAL_ROUNDS = 128;
const LEDGER_STORAGE_KEY = '_tp_doc_ledger_v2';

// Key material assembled dynamically rather than literal string markers
const K_ALPHA = [116, 112, 45, 115, 101, 97, 108, 45, 107, 57];
const K_BETA = [118, 50, 45, 112, 97, 115, 115, 45, 120, 52];
const K_MASK = [109, 97, 115, 107, 45, 105, 110, 105, 116, 45, 55, 55, 97, 57];
const K_LEDGER = [116, 112, 45, 108, 101, 100, 103, 101, 114, 45, 57, 49, 102];

let cachedDigestSet: Set<string> | null = null;

function getDigestSet(): Set<string> {
  if (cachedDigestSet) return cachedDigestSet;
  const packed = decodeBase64(SEAL_PACK);
  const total = Math.floor(packed.length / SEAL_SLICE_BYTES);
  const out = new Set<string>();

  let maskStream = sha256Bytes(fromCharCodes(K_MASK));
  let maskOffset = 0;

  for (let i = 0; i < total; i++) {
    const slice = new Uint8Array(SEAL_SLICE_BYTES);
    for (let j = 0; j < SEAL_SLICE_BYTES; j++) {
      if (maskOffset >= maskStream.length) {
        maskStream = sha256Bytes(maskStream);
        maskOffset = 0;
      }
      slice[j] = packed[i * SEAL_SLICE_BYTES + j] ^ maskStream[maskOffset++];
    }
    out.add(toHex(slice));
  }

  cachedDigestSet = out;
  return out;
}

export function normalizeSealInput(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const alnum = cleaned.replace(/-/g, '');
  if (alnum.length === 10 && alnum.startsWith('TP')) {
    return `${alnum.slice(0, 2)}-${alnum.slice(2, 6)}-${alnum.slice(6, 10)}`;
  }
  return cleaned;
}

function deriveSealDigestHex(normalizedInput: string): string {
  const baseHex = sha256Hex(normalizedInput);
  const p1 = fromCharCodes(K_ALPHA);
  const p2 = fromCharCodes(K_BETA);
  let state = sha256Bytes(concatBytes(p1, textEncoder.encode(baseHex), p2));
  for (let i = 1; i < SEAL_ROUNDS; i++) {
    state = sha256Bytes(concatBytes(state, p2, p1));
  }
  return toHex(state.subarray(0, SEAL_SLICE_BYTES));
}

function ledgerTag(digestHex: string): string {
  const salt = fromCharCodes(K_LEDGER);
  return toHex(sha256Bytes(concatBytes(salt, textEncoder.encode(digestHex))).subarray(0, 12));
}

function createRandomToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return toHex(bytes);
}

function readConsumedTags(storage: SealStorage | null): Set<string> {
  if (!storage) return new Set();
  try {
    const raw = storage.getItem(LEDGER_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return new Set();
  }
}

function writeConsumedTags(storage: SealStorage | null, tags: ReadonlySet<string>): void {
  if (!storage) return;
  try {
    storage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(Array.from(tags)));
  } catch {
    // Ignore storage quota / privacy mode write failures
  }
}

export function createPassSealStore(options?: {
  storage?: SealStorage | null;
  extraHashes?: ReadonlySet<string>;
}): PassSealStore {
  const storage =
    options?.storage !== undefined
      ? options.storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;

  const extraDigests = new Set<string>();
  if (options?.extraHashes) {
    const p1 = fromCharCodes(K_ALPHA);
    const p2 = fromCharCodes(K_BETA);
    for (const h1 of options.extraHashes) {
      let state = sha256Bytes(concatBytes(p1, textEncoder.encode(h1), p2));
      for (let i = 1; i < SEAL_ROUNDS; i++) {
        state = sha256Bytes(concatBytes(state, p2, p1));
      }
      extraDigests.add(toHex(state.subarray(0, SEAL_SLICE_BYTES)));
    }
  }

  const activeTokens = new Map<string, string>(); // token -> tag

  const isDigestValid = (digestHex: string): boolean =>
    getDigestSet().has(digestHex) || extraDigests.has(digestHex);

  return {
    redeem(rawCode: string): SealRedeemResult {
      if (typeof rawCode !== 'string' || !rawCode.trim() || rawCode.length > 64) {
        return { status: 'invalid' };
      }
      const normalized = normalizeSealInput(rawCode);
      const digestHex = deriveSealDigestHex(normalized);

      if (!isDigestValid(digestHex)) {
        return { status: 'invalid' };
      }

      const tag = ledgerTag(digestHex);
      const consumed = readConsumedTags(storage);
      if (consumed.has(tag)) {
        return { status: 'already_used' };
      }

      for (const [existingToken, existingTag] of activeTokens.entries()) {
        if (existingTag === tag) {
          activeTokens.delete(existingToken);
        }
      }

      const token = createRandomToken();
      activeTokens.set(token, tag);
      return { status: 'ok', token };
    },

    consumeToken(token: string | undefined | null): SealConsumeResult {
      if (!token || typeof token !== 'string') {
        return { ok: false, reason: 'invalid_session' };
      }
      const tag = activeTokens.get(token);
      if (!tag) {
        return { ok: false, reason: 'invalid_session' };
      }

      const consumed = readConsumedTags(storage);
      consumed.add(tag);
      writeConsumedTags(storage, consumed);

      for (const [t, existingTag] of activeTokens.entries()) {
        if (existingTag === tag) {
          activeTokens.delete(t);
        }
      }
      return { ok: true };
    },

    verifyToken(token: string | undefined | null): boolean {
      if (!token || typeof token !== 'string') return false;
      const tag = activeTokens.get(token);
      if (!tag) return false;
      return !readConsumedTags(storage).has(tag);
    },

    revokeToken(token: string | undefined | null): void {
      if (!token || typeof token !== 'string') return;
      activeTokens.delete(token);
    },
  };
}

let defaultStore: PassSealStore | null = null;

export function getPassSealStore(): PassSealStore {
  if (!defaultStore) {
    defaultStore = createPassSealStore();
  }
  return defaultStore;
}
