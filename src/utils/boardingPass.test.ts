import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BOARDING_PASS,
  DEFAULT_LOGO_POSITION,
  DEFAULT_LOGO_WIDTH,
  LOGO_STORAGE_KEY,
  STORAGE_KEY,
  clampLogoPosition,
  clampLogoWidth,
  generateBarcodeMatrix,
  isModifiedFromDefault,
  loadStoredBoardingPass,
  loadStoredLogoState,
  saveStoredBoardingPass,
  saveStoredLogoState,
  shouldShowBrandName,
  validateBoardingPass,
} from './boardingPass';

test('default boarding pass matches reference details', () => {
  assert.equal(DEFAULT_BOARDING_PASS.passengerName, 'DR. Leo Robert');
  assert.equal(DEFAULT_BOARDING_PASS.flightNumber, 'BA0053');
  assert.equal(DEFAULT_BOARDING_PASS.bookingReference, 'R9X5Z8');
  assert.equal(DEFAULT_BOARDING_PASS.seat, '10A');
  assert.equal(DEFAULT_BOARDING_PASS.group, '2');
  assert.equal(DEFAULT_BOARDING_PASS.date, '09 Dec 2026');
});

test('generateBarcodeMatrix is deterministic and preserves guard patterns', () => {
  const m1 = generateBarcodeMatrix(DEFAULT_BOARDING_PASS, 16, 64);
  const m2 = generateBarcodeMatrix(DEFAULT_BOARDING_PASS, 16, 64);
  assert.deepEqual(m1, m2);
  assert.equal(m1.length, 16);
  assert.equal(m1[0].length, 64);
  // Start pattern begins with 3 solid bars
  assert.equal(m1[0][0], true);
  assert.equal(m1[0][1], true);
  assert.equal(m1[0][2], true);
  // Stop pattern ends with 3 solid bars
  assert.equal(m1[0][61], true);
  assert.equal(m1[0][62], true);
  assert.equal(m1[0][63], true);

  const m3 = generateBarcodeMatrix({
    ...DEFAULT_BOARDING_PASS,
    bookingReference: 'XYZ999',
  }, 16, 64);
  assert.notDeepEqual(m1, m3);
});

test('validateBoardingPass catches missing required fields', () => {
  assert.deepEqual(validateBoardingPass(DEFAULT_BOARDING_PASS), {});
  const errs = validateBoardingPass({
    ...DEFAULT_BOARDING_PASS,
    passengerName: '   ',
    flightNumber: '',
  });
  assert.ok(errs.passengerName);
  assert.ok(errs.flightNumber);
});

test('loadStoredBoardingPass safely merges partial data and handles invalid JSON', () => {
  assert.deepEqual(loadStoredBoardingPass(null), DEFAULT_BOARDING_PASS);
  assert.deepEqual(loadStoredBoardingPass('{broken json'), DEFAULT_BOARDING_PASS);

  const custom = loadStoredBoardingPass(JSON.stringify({ seat: '12K' }));
  assert.equal(custom.seat, '12K');
  assert.equal(custom.flightNumber, 'BA0053');
  assert.equal(isModifiedFromDefault(custom), true);
  assert.equal(isModifiedFromDefault(DEFAULT_BOARDING_PASS), false);
});

test('brand name disappears when custom logo is added and reappears when removed', () => {
  assert.equal(shouldShowBrandName(null), true);
  assert.equal(shouldShowBrandName('data:image/png;base64,abc'), false);
});

test('clampLogoPosition and clampLogoWidth enforce sheet bounds', () => {
  assert.equal(clampLogoWidth(10), 48);
  assert.equal(clampLogoWidth(600), 360);
  assert.equal(clampLogoWidth(180), 180);

  assert.deepEqual(clampLogoPosition({ x: -50, y: -20 }, 200, 80, 780, 900), { x: 0, y: 0 });
  assert.deepEqual(clampLogoPosition({ x: 900, y: 1200 }, 200, 80, 780, 900), { x: 580, y: 820 });
});

test('loadStoredLogoState handles defaults, clamped coordinates, and broken JSON', () => {
  assert.deepEqual(loadStoredLogoState(null), {
    customLogoUrl: null,
    logoPosition: DEFAULT_LOGO_POSITION,
    logoWidth: DEFAULT_LOGO_WIDTH,
  });
  assert.deepEqual(loadStoredLogoState('not-json'), {
    customLogoUrl: null,
    logoPosition: DEFAULT_LOGO_POSITION,
    logoWidth: DEFAULT_LOGO_WIDTH,
  });

  const saved = loadStoredLogoState(
    JSON.stringify({
      customLogoUrl: 'data:image/png;base64,xyz',
      logoPosition: { x: 410, y: 120 },
      logoWidth: 160,
    })
  );
  assert.equal(saved.customLogoUrl, 'data:image/png;base64,xyz');
  assert.deepEqual(saved.logoPosition, { x: 410, y: 120 });
  assert.equal(saved.logoWidth, 160);
});

test('saveStoredBoardingPass and saveStoredLogoState roundtrip user inputs across reloads', () => {
  const memoryStore = new Map<string, string>();
  const mockStorage = {
    setItem: (k: string, v: string) => memoryStore.set(k, v),
  };

  const editedPass = {
    ...DEFAULT_BOARDING_PASS,
    passengerName: 'Alex Rivera',
    seat: '7B',
  };
  const editedLogo = {
    customLogoUrl: 'data:image/png;base64,logo',
    logoPosition: { x: 140, y: 36 },
    logoWidth: 184,
  };

  assert.equal(saveStoredBoardingPass(editedPass, mockStorage), true);
  assert.equal(saveStoredLogoState(editedLogo, mockStorage), true);

  const restoredPass = loadStoredBoardingPass(memoryStore.get(STORAGE_KEY) ?? null);
  const restoredLogo = loadStoredLogoState(memoryStore.get(LOGO_STORAGE_KEY) ?? null);

  assert.equal(restoredPass.passengerName, 'Alex Rivera');
  assert.equal(restoredPass.seat, '7B');
  assert.equal(restoredLogo.customLogoUrl, 'data:image/png;base64,logo');
  assert.deepEqual(restoredLogo.logoPosition, { x: 140, y: 36 });
  assert.equal(restoredLogo.logoWidth, 184);
});
