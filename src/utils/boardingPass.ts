export type CountryCode = 'US' | 'IN' | 'GB' | 'NONE';

export interface BoardingPassData {
  headerAirline: string;
  fastTrackLabel: string;
  passengerName: string;
  greetingSuffix: string;
  flightNumber: string;
  fromAirport: string;
  fromFlag: CountryCode;
  toAirport: string;
  toFlag: CountryCode;
  group: string;
  seat: string;
  date: string;
  clearSecurityBy: string;
  boardingAt: string;
  boardingFlag: CountryCode;
  departureTime: string;
  departureFlag: CountryCode;
  operatingAirline: string;
  cabinClass: string;
  bookingReference: string;
  landingDate: string;
  landingDays: string;
  noticeTitle: string;
  noticeBody: string;
  noticeSubTitle: string;
  noticeSubBody: string;
  bagDropDetails: string[];
  securityDetails: string;
  boardingDetails: string;
  handBaggageOnlyDetails: string;
  handBaggageAllowanceText: string;
  checkedBaggageAllowanceText: string;
}

export const STORAGE_KEY = 'flight_boarding_pass_studio_v1';
export const LOGO_STORAGE_KEY = 'flight_boarding_pass_logo_v1';

export interface LogoPosition {
  x: number;
  y: number;
}

export interface StoredLogoState {
  customLogoUrl: string | null;
  logoPosition: LogoPosition;
  logoWidth: number;
}

export const DEFAULT_LOGO_POSITION: LogoPosition = { x: 32, y: 20 };
export const DEFAULT_LOGO_WIDTH = 220;
export const PASS_SHEET_WIDTH = 780;
export const PASS_SHEET_HEIGHT = 900;

export const DEFAULT_BOARDING_PASS: BoardingPassData = {
  headerAirline: 'American Airlines',
  fastTrackLabel: 'FAST TRACK',
  passengerName: 'DR. Leo Robert',
  greetingSuffix: "you're ready to fly",
  flightNumber: 'BA0053',
  fromAirport: 'George bush intercontinental airport Houston Tx',
  fromFlag: 'US',
  toAirport: 'Indira Gandhi international Airport delhi India',
  toFlag: 'IN',
  group: '2',
  seat: '10A',
  date: '09 Dec 2026',
  clearSecurityBy: 'Authorized 001',
  boardingAt: '9:05am India time',
  boardingFlag: 'IN',
  departureTime: '3:45am Houston Texas',
  departureFlag: 'US',
  operatingAirline: 'British Airway',
  cabinClass: 'Club World',
  bookingReference: 'R9X5Z8',
  landingDate: '10 Dec 2026',
  landingDays: 'Wednesday& Thursday',
  noticeTitle: 'Your passport and/or visa(s) must be checked at the airport',
  noticeBody:
    'We are required by certain countries to check your travel documents before you fly. Please see a British Airways representative at the airport.',
  noticeSubTitle: 'Passport and visa information',
  noticeSubBody:
    'You can check the passport and visa requirements for your journey using the IATA Travel Centre at www.iatatravelcentre.com',
  bagDropDetails: [
    'Checked baggage to: Dedicated Club Bag Drop desks in zone H',
    'Closes: 45 minutes before departure',
    'Take your boarding pass to a Bag Drop desk in the dedicated Club area, zone H or to a desk in zones B, C, D, F or G',
  ],
  securityDetails:
    'If you do not clear security by the time indicated above you will not be accepted for your flight.',
  boardingDetails:
    'If you arrive late at the gate, your bags might be taken off the plane and you may not be allowed to board.',
  handBaggageOnlyDetails:
    'Customers with hand baggage only should go to a Passport and Visa check desk located at desks C1 or H1 before going to Security.',
  handBaggageAllowanceText: 'Please see ba.com',
  checkedBaggageAllowanceText: '2 (No bag to exceed 32kg/70lbs)',
};

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function generateBarcodeMatrix(
  pass: Pick<BoardingPassData, 'flightNumber' | 'bookingReference' | 'passengerName' | 'seat'>,
  rows = 18,
  cols = 88
): boolean[][] {
  const safeRows = Math.max(6, rows);
  const safeCols = Math.max(24, cols);
  const seedInput = `${pass.flightNumber}|${pass.bookingReference}|${pass.passengerName}|${pass.seat}`;
  let state = hashSeed(seedInput) || 1;

  const nextBit = (): number => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) % 100;
  };

  const matrix: boolean[][] = [];
  const startPattern = [true, true, true, false, true, false, true, false];
  const stopPattern = [false, true, false, true, false, true, true, true];

  for (let r = 0; r < safeRows; r += 1) {
    const row: boolean[] = [];
    for (let c = 0; c < safeCols; c += 1) {
      if (c < startPattern.length) {
        row.push(startPattern[c]);
      } else if (c >= safeCols - stopPattern.length) {
        row.push(stopPattern[c - (safeCols - stopPattern.length)]);
      } else {
        const roll = nextBit();
        const prev = row[c - 1] ?? false;
        if (prev) {
          row.push(roll < 42);
        } else {
          row.push(roll < 56);
        }
      }
    }
    matrix.push(row);
  }

  return matrix;
}

export function isModifiedFromDefault(pass: BoardingPassData): boolean {
  return JSON.stringify(pass) !== JSON.stringify(DEFAULT_BOARDING_PASS);
}

export function validateBoardingPass(pass: BoardingPassData): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!pass.passengerName.trim()) {
    errors.passengerName = 'Passenger name is required.';
  }
  if (!pass.flightNumber.trim()) {
    errors.flightNumber = 'Flight number is required.';
  }
  if (!pass.bookingReference.trim()) {
    errors.bookingReference = 'Booking reference is required.';
  }
  if (!pass.seat.trim()) {
    errors.seat = 'Seat assignment is required.';
  }
  return errors;
}

export function clampLogoWidth(width: number): number {
  if (!Number.isFinite(width)) return DEFAULT_LOGO_WIDTH;
  return Math.min(360, Math.max(48, Math.round(width)));
}

export function clampLogoPosition(
  pos: LogoPosition,
  logoWidth = DEFAULT_LOGO_WIDTH,
  logoHeight = 84,
  sheetWidth = PASS_SHEET_WIDTH,
  sheetHeight = PASS_SHEET_HEIGHT
): LogoPosition {
  const maxX = Math.max(0, sheetWidth - Math.min(logoWidth, sheetWidth));
  const maxY = Math.max(0, sheetHeight - Math.min(logoHeight, sheetHeight));
  return {
    x: Math.round(Math.min(maxX, Math.max(0, Number.isFinite(pos.x) ? pos.x : DEFAULT_LOGO_POSITION.x))),
    y: Math.round(Math.min(maxY, Math.max(0, Number.isFinite(pos.y) ? pos.y : DEFAULT_LOGO_POSITION.y))),
  };
}

export function shouldShowBrandName(customLogoUrl: string | null): boolean {
  return !customLogoUrl;
}

export function loadStoredLogoState(raw: string | null): StoredLogoState {
  const fallback: StoredLogoState = {
    customLogoUrl: null,
    logoPosition: DEFAULT_LOGO_POSITION,
    logoWidth: DEFAULT_LOGO_WIDTH,
  };
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredLogoState>;
    const logoWidth = clampLogoWidth(parsed.logoWidth ?? DEFAULT_LOGO_WIDTH);
    const logoPosition = parsed.logoPosition
      ? clampLogoPosition(parsed.logoPosition, logoWidth)
      : DEFAULT_LOGO_POSITION;
    return {
      customLogoUrl: typeof parsed.customLogoUrl === 'string' && parsed.customLogoUrl.length > 0
        ? parsed.customLogoUrl
        : null,
      logoPosition,
      logoWidth,
    };
  } catch {
    return fallback;
  }
}

export function loadStoredBoardingPass(raw: string | null): BoardingPassData {
  if (!raw) {
    return DEFAULT_BOARDING_PASS;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<BoardingPassData>;
    return {
      ...DEFAULT_BOARDING_PASS,
      ...parsed,
      bagDropDetails: Array.isArray(parsed.bagDropDetails) && parsed.bagDropDetails.length > 0
        ? parsed.bagDropDetails
        : DEFAULT_BOARDING_PASS.bagDropDetails,
    };
  } catch {
    return DEFAULT_BOARDING_PASS;
  }
}

export interface StorageWriter {
  setItem: (key: string, value: string) => void;
}

export function saveStoredBoardingPass(
  pass: BoardingPassData,
  storage: StorageWriter | null | undefined = typeof window !== 'undefined' ? window.localStorage : null
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(pass));
    return true;
  } catch {
    return false;
  }
}

export function saveStoredLogoState(
  logoState: StoredLogoState,
  storage: StorageWriter | null | undefined = typeof window !== 'undefined' ? window.localStorage : null
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(LOGO_STORAGE_KEY, JSON.stringify(logoState));
    return true;
  } catch {
    return false;
  }
}

export async function optimizeLogoDataUrl(dataUrl: string): Promise<string> {
  if (
    typeof document === 'undefined' ||
    dataUrl.startsWith('data:image/svg+xml') ||
    dataUrl.length <= 350_000
  ) {
    return dataUrl;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxWidth = 720;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/png');
        resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
