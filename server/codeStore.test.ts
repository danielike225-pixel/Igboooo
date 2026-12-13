import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createCodeStore, hashAccessCode, normalizeAccessCode } from './codeStore.ts';

test('normalizeAccessCode handles dashes, spaces, and lowercase', () => {
  assert.equal(normalizeAccessCode('  tp-ab12-cd34 '), 'TP-AB12-CD34');
  assert.equal(normalizeAccessCode('tpab12cd34'), 'TP-AB12-CD34');
  assert.equal(normalizeAccessCode('TP-XY99-ZZ88'), 'TP-XY99-ZZ88');
});

test('code remains reusable until consumed on print/export, then cannot be reused even across restarts', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'code-store-test-'));
  const storagePath = path.join(tmpDir, 'redeemed.json');
  const testCode1 = 'TP-TEST-1111';
  const testCode2 = 'TP-TEST-2222';
  const validHashes = new Set([hashAccessCode(testCode1), hashAccessCode(testCode2)]);

  const store1 = createCodeStore({ validHashes, storagePath });

  // Invalid code rejected
  assert.deepEqual(store1.redeem('TP-XXXX-0000'), { status: 'invalid' });

  // First unlock succeeds without permanently burning code
  const res1 = store1.redeem('tp test 1111');
  assert.equal(res1.status, 'ok');
  if (res1.status !== 'ok') throw new Error('Expected ok');
  assert.equal(store1.verifyToken(res1.token), true);

  // Locking (revoking token) without printing/saving leaves the code valid
  store1.revokeToken(res1.token);
  assert.equal(store1.verifyToken(res1.token), false);

  // Re-entering the same unprinted code still works and issues a fresh token
  const res1Again = store1.redeem(testCode1);
  assert.equal(res1Again.status, 'ok');
  if (res1Again.status !== 'ok') throw new Error('Expected ok on unprinted code');
  assert.equal(store1.verifyToken(res1Again.token), true);

  // Reloading store before consumption preserves active token and unconsumed code
  const store2 = createCodeStore({ validHashes, storagePath });
  assert.equal(store2.verifyToken(res1Again.token), true);

  // Consuming on print/PNG/PDF permanently burns the code and ends the session
  assert.deepEqual(store2.consumeToken(res1Again.token), { ok: true });
  assert.equal(store2.verifyToken(res1Again.token), false);
  assert.deepEqual(store2.consumeToken(res1Again.token), { ok: false, reason: 'invalid_session' });
  assert.deepEqual(store2.consumeToken('bogus-token'), { ok: false, reason: 'invalid_session' });

  // Attempting to reuse the consumed code is rejected immediately and after disk reload
  assert.deepEqual(store2.redeem(testCode1), { status: 'already_used' });
  const store3 = createCodeStore({ validHashes, storagePath });
  assert.deepEqual(store3.redeem('TP-TEST-1111'), { status: 'already_used' });

  // Unused second code still works
  const res2 = store3.redeem(testCode2);
  assert.equal(res2.status, 'ok');

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
