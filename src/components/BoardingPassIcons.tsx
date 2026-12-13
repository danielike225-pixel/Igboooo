import React from 'react';
import { CountryCode } from '../utils/boardingPass';

export function AmericanAirlinesHeader({
  airlineName,
  customLogoUrl,
  logoWidth,
}: {
  airlineName: string;
  customLogoUrl?: string | null;
  logoWidth?: number;
}) {
  if (customLogoUrl) {
    return (
      <img
        src={customLogoUrl}
        alt="Custom airline logo"
        referrerPolicy="no-referrer"
        draggable={false}
        style={{ width: `${logoWidth ?? 220}px` }}
        className="block h-auto max-h-[220px] object-contain select-none pointer-events-none"
      />
    );
  }

  if (airlineName.trim().toLowerCase() === 'american airlines') {
    return (
      <img
        src="/assets/pdf-icons/aa-logo.png"
        alt="American Airlines"
        draggable={false}
        className="block w-[308px] h-auto object-contain select-none pointer-events-none"
      />
    );
  }

  const words = airlineName.trim().split(/\s+/);
  const topLine = words.length > 1 ? words.slice(0, -1).join(' ') : airlineName;
  const bottomLine = words.length > 1 ? words[words.length - 1] : '';

  return (
    <div className="flex items-center gap-3 select-none" aria-label={airlineName}>
      <div className="flex flex-col items-center text-center leading-[1.03] tracking-[-0.02em] text-[#555B64]">
        <span className="text-[28px] font-medium">{topLine}</span>
        {bottomLine && <span className="text-[28px] font-medium">{bottomLine}</span>}
      </div>
      <svg
        viewBox="0 0 130 96"
        className="w-[114px] h-[84px] shrink-0 -mt-1"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="aa-blue-wing" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1DA4DF" />
            <stop offset="55%" stopColor="#0B6BB8" />
            <stop offset="100%" stopColor="#074582" />
          </linearGradient>
          <linearGradient id="aa-red-wing" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor="#ED2D32" />
            <stop offset="65%" stopColor="#C8102E" />
            <stop offset="100%" stopColor="#8F0A1E" />
          </linearGradient>
          <linearGradient id="aa-silver-beak" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F1F3F5" />
            <stop offset="55%" stopColor="#C6CCD3" />
            <stop offset="100%" stopColor="#8D959F" />
          </linearGradient>
        </defs>
        <path
          d="M12 5 L47 5 C55 5 61 11 69 24 L82 44 C66 41 53 38 42 31 C30 23 20 14 12 5 Z"
          fill="url(#aa-blue-wing)"
        />
        <path
          d="M44 37 C56 34 73 37 86 45 C77 50 67 51 57 48 C50 46 45 42 44 37 Z"
          fill="url(#aa-silver-beak)"
        />
        <path
          d="M57 53 C67 53 79 49 87 46 L116 91 L82 91 C74 91 69 85 64 76 L54 58 C53 56 54 53 57 53 Z"
          fill="url(#aa-red-wing)"
        />
      </svg>
    </div>
  );
}

export function Pdf417BarcodeSvg({
  matrix,
  fastTrackLabel,
}: {
  matrix: boolean[][];
  fastTrackLabel: string;
}) {
  const rows = matrix.length;
  const cols = matrix[0]?.length ?? 0;

  return (
    <div className="flex flex-col items-center">
      <svg
        data-testid="boarding-barcode"
        viewBox={`0 0 ${cols} ${rows * 2}`}
        preserveAspectRatio="none"
        className="w-[260px] h-[68px] bg-white"
        role="img"
        aria-label="Boarding pass 2D barcode"
      >
        <rect width={cols} height={rows * 2} fill="#FFFFFF" />
        {matrix.map((row, rIdx) =>
          row.map((filled, cIdx) =>
            filled ? (
              <rect
                key={`${rIdx}-${cIdx}`}
                x={cIdx}
                y={rIdx * 2}
                width={1}
                height={2}
                fill="#111111"
              />
            ) : null
          )
        )}
      </svg>
      {fastTrackLabel.trim() && (
        <div className="mt-2.5 flex items-center justify-center gap-2.5 text-[#111111]">
          <svg viewBox="0 0 26 18" className="w-[22px] h-[15px]" aria-hidden="true">
            <path d="M0 5 H13 V0 L26 9 L13 18 V13 H0 Z" fill="#111111" />
          </svg>
          <span className="text-[16px] font-bold tracking-[0.03em] uppercase leading-none">
            {fastTrackLabel}
          </span>
          <svg viewBox="0 0 26 18" className="w-[22px] h-[15px]" aria-hidden="true">
            <path d="M0 5 H13 V0 L26 9 L13 18 V13 H0 Z" fill="#111111" />
          </svg>
        </div>
      )}
    </div>
  );
}

export function CountryFlag({ code }: { code: CountryCode }) {
  if (code === 'NONE') return null;

  if (code === 'US') {
    return (
      <svg
        viewBox="0 0 24 16"
        className="inline-block w-[16px] h-[11px] ml-1 align-baseline shrink-0 border border-black/15"
        role="img"
        aria-label="United States flag"
      >
        <rect width="24" height="16" fill="#FFFFFF" />
        {[0, 2, 4, 6, 8, 10, 12].map((i) => (
          <rect key={i} x="0" y={(i * 16) / 13} width="24" height={16 / 13} fill="#B22234" />
        ))}
        <rect x="0" y="0" width="10.5" height={(16 * 7) / 13} fill="#3C3B6E" />
        <circle cx="2.3" cy="2" r="0.55" fill="#FFFFFF" />
        <circle cx="5.2" cy="2" r="0.55" fill="#FFFFFF" />
        <circle cx="8.1" cy="2" r="0.55" fill="#FFFFFF" />
        <circle cx="3.7" cy="4.2" r="0.55" fill="#FFFFFF" />
        <circle cx="6.6" cy="4.2" r="0.55" fill="#FFFFFF" />
        <circle cx="2.3" cy="6.4" r="0.55" fill="#FFFFFF" />
        <circle cx="5.2" cy="6.4" r="0.55" fill="#FFFFFF" />
        <circle cx="8.1" cy="6.4" r="0.55" fill="#FFFFFF" />
      </svg>
    );
  }

  if (code === 'IN') {
    return (
      <svg
        viewBox="0 0 24 16"
        className="inline-block w-[16px] h-[11px] ml-1 align-baseline shrink-0 border border-black/15"
        role="img"
        aria-label="India flag"
      >
        <rect x="0" y="0" width="24" height="5.33" fill="#FF9933" />
        <rect x="0" y="5.33" width="24" height="5.34" fill="#FFFFFF" />
        <rect x="0" y="10.67" width="24" height="5.33" fill="#138808" />
        <circle cx="12" cy="8" r="2.1" fill="none" stroke="#000080" strokeWidth="0.7" />
        <circle cx="12" cy="8" r="0.5" fill="#000080" />
      </svg>
    );
  }

  // GB
  return (
    <svg
      viewBox="0 0 24 16"
      className="inline-block w-[16px] h-[11px] ml-1 align-baseline shrink-0 border border-black/15"
      role="img"
      aria-label="United Kingdom flag"
    >
      <rect width="24" height="16" fill="#012169" />
      <path d="M0 0 L24 16 M24 0 L0 16" stroke="#FFFFFF" strokeWidth="2.8" />
      <path d="M0 0 L24 16 M24 0 L0 16" stroke="#C8102E" strokeWidth="1.4" />
      <path d="M12 0 V16 M0 8 H24" stroke="#FFFFFF" strokeWidth="4.2" />
      <path d="M12 0 V16 M0 8 H24" stroke="#C8102E" strokeWidth="2.4" />
    </svg>
  );
}

export function RedInfoIcon() {
  return (
    <svg viewBox="0 0 32 32" className="w-[27px] h-[27px] shrink-0" aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="#BA1C1C" />
      <circle cx="17.2" cy="9.2" r="2.0" fill="#FFFFFF" />
      <path
        d="M13.2 14.3 H17.8 L15.5 23.2 H18.2 V24.9 H11.8 V23.2 H13.3 L15.0 16.0 H13.2 Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function BagDropBadgeIcon({ size = 'md' }: { size?: 'md' | 'sm' }) {
  const cls = size === 'sm' ? 'w-[38px] h-[38px]' : 'w-[44px] h-[44px]';
  return (
    <img
      src="/assets/pdf-icons/bag-drop.png"
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`${cls} shrink-0 object-contain select-none pointer-events-none`}
    />
  );
}

export function HandBaggageBadgeIcon() {
  return (
    <img
      src="/assets/pdf-icons/hand-baggage.png"
      alt=""
      aria-hidden="true"
      draggable={false}
      className="w-[38px] h-[38px] shrink-0 object-contain select-none pointer-events-none"
    />
  );
}

export function SecurityOfficerBadgeIcon() {
  return (
    <img
      src="/assets/pdf-icons/security.png"
      alt=""
      aria-hidden="true"
      draggable={false}
      className="w-[44px] h-[44px] shrink-0 object-contain select-none pointer-events-none"
    />
  );
}

export function BoardingEscalatorBadgeIcon() {
  return (
    <img
      src="/assets/pdf-icons/boarding.png"
      alt=""
      aria-hidden="true"
      draggable={false}
      className="w-[44px] h-[44px] shrink-0 object-contain select-none pointer-events-none"
    />
  );
}

export function CheckedBaggageWideIcon() {
  return (
    <img
      src="/assets/pdf-icons/checked-baggage.png"
      alt=""
      aria-hidden="true"
      draggable={false}
      className="w-[38px] h-[38px] shrink-0 object-contain select-none pointer-events-none"
    />
  );
}
