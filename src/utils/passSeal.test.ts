import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  createPassSealStore,
  normalizeSealInput,
  sha256Hex,
  type SealStorage,
} from './passSeal';

function createMemoryStorage(): SealStorage {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

test('pure-JS sha256Hex matches Node crypto across edge-case lengths', () => {
  const vectors = [
    '',
    'abc',
    'TP-2LSL-6FVN',
    'a'.repeat(55),
    'a'.repeat(56),
    'a'.repeat(64),
    'a'.repeat(130),
    'héllo-world-✈',
  ];
  for (const input of vectors) {
    const expected = crypto.createHash('sha256').update(input, 'utf8').digest('hex');
    assert.equal(sha256Hex(input), expected, `Mismatch for length ${input.length}`);
  }
});

test('normalizeSealInput handles whitespace, lowercase, and missing hyphens', () => {
  assert.equal(normalizeSealInput('  tp-2lsl-6fvn '), 'TP-2LSL-6FVN');
  assert.equal(normalizeSealInput('tp2lsl6fvn'), 'TP-2LSL-6FVN');
  assert.equal(normalizeSealInput('TP-ULN3-UB3K'), 'TP-ULN3-UB3K');
});

test('verifies issued codes on the frontend without plaintext codes and enforces single-use consumption', () => {
  const storage = createMemoryStorage();
  const store1 = createPassSealStore({ storage });

  // Invalid code rejected
  assert.deepEqual(store1.redeem('TP-XXXX-0000'), { status: 'invalid' });
  assert.deepEqual(store1.redeem('   '), { status: 'invalid' });

  // Valid issued codes unlock (checking first, middle, last of the 100-code batch)
  const sampleCodes = ['TP-2LSL-6FVN', 'TP-WV3E-BSZN', 'TP-ULN3-UB3K'];
  for (const code of sampleCodes) {
    const res = store1.redeem(code);
    assert.equal(res.status, 'ok', `Expected ${code} to verify`);
    if (res.status === 'ok') {
      assert.equal(store1.verifyToken(res.token), true);
      // Locking without export leaves code valid
      store1.revokeToken(res.token);
      assert.equal(store1.verifyToken(res.token), false);
    }
  }

  // Re-entering an unconsumed code works (even without dashes or lowercase)
  const unlocked = store1.redeem('tp2lsl6fvn');
  assert.equal(unlocked.status, 'ok');
  if (unlocked.status !== 'ok') throw new Error('Expected ok');

  // Consuming burns the code in storage and revokes active token
  assert.deepEqual(store1.consumeToken(unlocked.token), { ok: true });
  assert.equal(store1.verifyToken(unlocked.token), false);
  assert.deepEqual(store1.consumeToken(unlocked.token), {
    ok: false,
    reason: 'invalid_session',
  });

  // Fresh store instance reading the same storage still rejects the consumed code
  const store2 = createPassSealStore({ storage });
  assert.deepEqual(store2.redeem('TP-2LSL-6FVN'), { status: 'already_used' });

  // Other codes remain usable
  const other = store2.redeem('TP-4RVK-MYRR');
  assert.equal(other.status, 'ok');
});
