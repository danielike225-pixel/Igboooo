import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type RedeemResult =
  | { status: 'ok'; token: string }
  | { status: 'invalid' }
  | { status: 'already_used' };

export type ConsumeResult =
  | { ok: true }
  | { ok: false; reason: 'invalid_session' };

interface PersistedCodeState {
  consumedHashes: string[];
  redeemedHashes?: string[];
  activeSessions?: Record<string, string>;
}

export interface CodeStore {
  redeem: (rawCode: string) => RedeemResult;
  consumeToken: (token: string | undefined | null) => ConsumeResult;
  verifyToken: (token: string | undefined | null) => boolean;
  revokeToken: (token: string | undefined | null) => void;
}

export function normalizeAccessCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const alnum = cleaned.replace(/-/g, '');
  if (alnum.length === 10 && alnum.startsWith('TP')) {
    return `${alnum.slice(0, 2)}-${alnum.slice(2, 6)}-${alnum.slice(6, 10)}`;
  }
  return cleaned;
}

export function hashAccessCode(normalizedCode: string): string {
  return crypto.createHash('sha256').update(normalizedCode).digest('hex');
}

export function createCodeStore(options: {
  validHashes: ReadonlySet<string>;
  storagePath: string;
}): CodeStore {
  const { validHashes, storagePath } = options;
  const consumed = new Set<string>();
  const activeSessions = new Map<string, string>(); // token -> codeHash

  const loadFromDisk = () => {
    try {
      if (!fs.existsSync(storagePath)) return;
      const raw = fs.readFileSync(storagePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedCodeState>;
      const burnedList = Array.isArray(parsed.consumedHashes)
        ? parsed.consumedHashes
        : Array.isArray(parsed.redeemedHashes)
          ? parsed.redeemedHashes
          : [];
      for (const h of burnedList) {
        if (typeof h === 'string') consumed.add(h);
      }
      if (parsed.activeSessions && typeof parsed.activeSessions === 'object') {
        for (const [token, hash] of Object.entries(parsed.activeSessions)) {
          if (typeof token === 'string' && typeof hash === 'string' && !consumed.has(hash)) {
            activeSessions.set(token, hash);
          }
        }
      }
    } catch {
      // Ignore corrupt file and start clean
    }
  };

  const persistToDisk = () => {
    const dir = path.dirname(storagePath);
    fs.mkdirSync(dir, { recursive: true });
    const payload: PersistedCodeState = {
      consumedHashes: Array.from(consumed),
      activeSessions: Object.fromEntries(activeSessions),
    };
    const tmpPath = `${storagePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmpPath, storagePath);
  };

  loadFromDisk();

  return {
    redeem(rawCode: string): RedeemResult {
      if (typeof rawCode !== 'string' || !rawCode.trim() || rawCode.length > 64) {
        return { status: 'invalid' };
      }
      const normalized = normalizeAccessCode(rawCode);
      const hash = hashAccessCode(normalized);

      if (!validHashes.has(hash)) {
        return { status: 'invalid' };
      }
      if (consumed.has(hash)) {
        return { status: 'already_used' };
      }

      // Replace any prior unconsumed session token for this same code
      for (const [existingToken, existingHash] of activeSessions.entries()) {
        if (existingHash === hash) {
          activeSessions.delete(existingToken);
        }
      }

      const token = crypto.randomBytes(24).toString('hex');
      activeSessions.set(token, hash);
      persistToDisk();

      return { status: 'ok', token };
    },

    consumeToken(token: string | undefined | null): ConsumeResult {
      if (!token || typeof token !== 'string') {
        return { ok: false, reason: 'invalid_session' };
      }
      const hash = activeSessions.get(token);
      if (!hash) {
        return { ok: false, reason: 'invalid_session' };
      }

      consumed.add(hash);
      for (const [t, h] of activeSessions.entries()) {
        if (h === hash) {
          activeSessions.delete(t);
        }
      }
      persistToDisk();
      return { ok: true };
    },

    verifyToken(token: string | undefined | null): boolean {
      if (!token || typeof token !== 'string') return false;
      const hash = activeSessions.get(token);
      return Boolean(hash && !consumed.has(hash));
    },

    revokeToken(token: string | undefined | null): void {
      if (!token || typeof token !== 'string') return;
      if (activeSessions.delete(token)) {
        persistToDisk();
      }
    },
  };
}
