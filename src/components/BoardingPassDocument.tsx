import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BoardingPassData,
  LogoPosition,
  clampLogoPosition,
  generateBarcodeMatrix,
  optimizeLogoDataUrl,
  shouldShowBrandName,
} from '../utils/boardingPass';
import {
  AmericanAirlinesHeader,
  BagDropBadgeIcon,
  BoardingEscalatorBadgeIcon,
  CheckedBaggageWideIcon,
  CountryFlag,
  HandBaggageBadgeIcon,
  Pdf417BarcodeSvg,
  RedInfoIcon,
  SecurityOfficerBadgeIcon,
} from './BoardingPassIcons';

interface BoardingPassDocumentProps {
  data: BoardingPassData;
  customLogoUrl?: string | null;
  logoPosition: LogoPosition;
  logoWidth: number;
  isUnlocked: boolean;
  unlockPulseKey: number;
  onLogoPositionChange: (pos: LogoPosition) => void;
  onDropLogoFile: (dataUrl: string, dropPos?: LogoPosition) => void;
  onRequestUnlock: (reason: string) => void;
}

export function BoardingPassDocument({
  data,
  customLogoUrl,
  logoPosition,
  logoWidth,
  isUnlocked,
  unlockPulseKey,
  onLogoPositionChange,
  onDropLogoFile,
  onRequestUnlock,
}: BoardingPassDocumentProps) {
  const sheetRef = React.useRef<HTMLElement | null>(null);
  const logoBoxRef = React.useRef<HTMLDivElement | null>(null);
  const dragOffsetRef = React.useRef<{ dx: number; dy: number } | null>(null);
  const [isDraggingLogo, setIsDraggingLogo] = React.useState(false);
  const [isFileDragOver, setIsFileDragOver] = React.useState(false);

  const barcodeMatrix = React.useMemo(
    () => generateBarcodeMatrix(data, 22, 118),
    [data.flightNumber, data.bookingReference, data.passengerName, data.seat]
  );

  const showBrand = shouldShowBrandName(customLogoUrl ?? null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (!isUnlocked) {
      e.preventDefault();
      onRequestUnlock('reposition or customize the logo');
      return;
    }
    const sheet = sheetRef.current;
    const logoBox = logoBoxRef.current;
    if (!sheet || !logoBox) return;

    const sheetRect = sheet.getBoundingClientRect();
    const logoRect = logoBox.getBoundingClientRect();
    dragOffsetRef.current = {
      dx: e.clientX - logoRect.left,
      dy: e.clientY - logoRect.top,
    };
    setIsDraggingLogo(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();

    const width = logoRect.width || logoWidth;
    const height = logoRect.height || 84;
    const nextPos = clampLogoPosition(
      {
        x: e.clientX - sheetRect.left - dragOffsetRef.current.dx,
        y: e.clientY - sheetRect.top - dragOffsetRef.current.dy,
      },
      width,
      height,
      sheetRect.width,
      sheetRect.height
    );
    onLogoPositionChange(nextPos);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isUnlocked || !isDraggingLogo || !dragOffsetRef.current) return;
    const sheet = sheetRef.current;
    const logoBox = logoBoxRef.current;
    if (!sheet || !logoBox) return;

    const sheetRect = sheet.getBoundingClientRect();
    const logoRect = logoBox.getBoundingClientRect();
    const nextPos = clampLogoPosition(
      {
        x: e.clientX - sheetRect.left - dragOffsetRef.current.dx,
        y: e.clientY - sheetRect.top - dragOffsetRef.current.dy,
      },
      logoRect.width || logoWidth,
      logoRect.height || 84,
      sheetRect.width,
      sheetRect.height
    );
    onLogoPositionChange(nextPos);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingLogo) return;
    dragOffsetRef.current = null;
    setIsDraggingLogo(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleLogoKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!isUnlocked) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onRequestUnlock('reposition or customize the logo');
      }
      return;
    }
    const step = e.shiftKey ? 12 : 4;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else return;

    e.preventDefault();
    const sheet = sheetRef.current;
    const logoBox = logoBoxRef.current;
    const sheetW = sheet?.getBoundingClientRect().width ?? 780;
    const sheetH = sheet?.getBoundingClientRect().height ?? 900;
    const boxW = logoBox?.getBoundingClientRect().width ?? logoWidth;
    const boxH = logoBox?.getBoundingClientRect().height ?? 84;
    onLogoPositionChange(
      clampLogoPosition(
        { x: logoPosition.x + dx, y: logoPosition.y + dy },
        boxW,
        boxH,
        sheetW,
        sheetH
      )
    );
  };

  const handleDragOver = (e: React.DragEvent<HTMLElement>) => {
    if (Array.from(e.dataTransfer.types).includes('Files')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = isUnlocked ? 'copy' : 'none';
      if (!isFileDragOver) {
        setIsFileDragOver(true);
      }
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsFileDragOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLElement>) => {
    if (!e.dataTransfer.files || e.dataTransfer.files.length === 0) return;
    e.preventDefault();
    setIsFileDragOver(false);

    if (!isUnlocked) {
      onRequestUnlock('drop a custom logo onto the pass');
      return;
    }

    const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith('image/'));
    if (!file) return;

    const sheet = sheetRef.current;
    const dropPoint = sheet
      ? (() => {
          const rect = sheet.getBoundingClientRect();
          return clampLogoPosition(
            {
              x: e.clientX - rect.left - logoWidth / 2,
              y: e.clientY - rect.top - 36,
            },
            logoWidth,
            72,
            rect.width,
            rect.height
          );
        })()
      : undefined;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const rawResult = reader.result;
        void optimizeLogoDataUrl(rawResult).then((optimized) => {
          onDropLogoFile(optimized, dropPoint);
        });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <article
      ref={sheetRef}
      id="ticket-print-root"
      data-testid="boarding-pass-document"
      data-unlocked={isUnlocked ? 'true' : 'false'}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative w-[780px] shrink-0 bg-white text-[#1F2328] px-8 pt-4 pb-5 shadow-[0_6px_32px_rgba(15,23,42,0.10)] border overflow-hidden print:shadow-none print:border-0 print:w-full print:px-6 print:py-4 ${
        isFileDragOver ? 'border-sky-500 ring-2 ring-sky-200' : 'border-slate-200'
      }`}
      style={{ fontFamily: '"Public Sans", "DM Sans", ui-sans-serif, system-ui, sans-serif' }}
    >
      {/* Celebratory diagonal shimmer sweep when unlocked */}
      <AnimatePresence>
        {unlockPulseKey > 0 && (
          <motion.div
            key={unlockPulseKey}
            initial={{ x: '-120%', opacity: 0.9 }}
            animate={{ x: '220%', opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 z-30 -skew-x-12 bg-gradient-to-r from-transparent via-emerald-300/35 to-transparent print:hidden"
          />
        )}
      </AnimatePresence>

      {/* File drag-over drop indicator */}
      {isFileDragOver && (
        <div className="absolute inset-0 z-30 bg-sky-50/80 border-2 border-dashed border-sky-500 flex items-center justify-center pointer-events-none print:hidden">
          <div className="bg-white px-5 py-3 rounded-md shadow-sm border border-sky-200 text-sm font-semibold text-sky-900">
            {isUnlocked
              ? 'Drop logo image here to place it on the boarding pass'
              : 'Enter access code to drop a custom logo'}
          </div>
        </div>
      )}

      {/* Draggable Logo Layer (replaces American Airlines brand name when custom logo is active) */}
      <div
        ref={logoBoxRef}
        data-testid="draggable-logo"
        role="group"
        tabIndex={0}
        aria-label={
          isUnlocked
            ? showBrand
              ? `${data.headerAirline} logo, drag to reposition`
              : 'Custom airline logo, drag to reposition'
            : `${showBrand ? data.headerAirline : 'Custom airline'} logo, enter access code to customize`
        }
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleLogoKeyDown}
        style={{
          left: `${logoPosition.x}px`,
          top: `${logoPosition.y}px`,
        }}
        title={
          isUnlocked
            ? 'Drag to move logo anywhere on the boarding pass'
            : 'Access code required to move or replace logo'
        }
        className={`absolute z-20 touch-none select-none rounded-sm transition-shadow print:outline-none ${
          !isUnlocked
            ? 'cursor-pointer hover:outline-1 hover:outline-dashed hover:outline-slate-400'
            : isDraggingLogo
              ? 'cursor-grabbing outline-2 outline-dashed outline-sky-600 bg-white/40'
              : 'cursor-grab hover:outline-1 hover:outline-dashed hover:outline-sky-500 focus-visible:outline-2 focus-visible:outline-sky-600'
        }`}
      >
        <AmericanAirlinesHeader
          airlineName={data.headerAirline}
          customLogoUrl={customLogoUrl}
          logoWidth={logoWidth}
        />
      </div>

      {/* Top Header: Reserved left area for logo + Barcode / Fast Track on right */}
      <header className="flex items-start justify-end gap-6 pb-2.5 min-h-[108px]">
        <div className="pt-0.5 shrink-0">
          <Pdf417BarcodeSvg
            matrix={barcodeMatrix}
            fastTrackLabel={data.fastTrackLabel}
          />
        </div>
      </header>

      {/* Passenger Ready Greeting */}
      <div className="border-t border-[#9CA3AF] py-2 flex items-baseline gap-8 pl-[8%]">
        <span
          data-testid="passenger-name"
          className="text-[22px] font-bold tracking-[-0.015em] text-[#0D0F12] leading-tight"
        >
          {data.passengerName}
        </span>
        <span className="text-[16px] font-normal text-[#2D3136] leading-tight">
          {data.greetingSuffix}
        </span>
      </div>

      {/* Row 1: Flight, From, To, Group, Seat */}
      <div className="border-t border-[#9CA3AF] pt-2 pb-2.5 grid grid-cols-[120px_1fr_1fr_76px_76px] gap-3 items-start">
        <div>
          <div className="text-[11px] font-normal text-[#555B64] leading-tight">Flight</div>
          <div
            data-testid="flight-number"
            className="mt-1 text-[26px] font-bold tracking-[-0.02em] text-[#111315] leading-none tabular-nums"
          >
            {data.flightNumber}
          </div>
        </div>

        <div className="text-center px-1">
          <div className="text-[11px] font-normal text-[#555B64] leading-tight">From</div>
          <div className="mt-0.5 text-[13.5px] font-bold text-[#22262B] leading-[1.28]">
            {data.fromAirport}
            <CountryFlag code={data.fromFlag} />
          </div>
        </div>

        <div className="text-center px-1">
          <div className="text-[11px] font-normal text-[#555B64] leading-tight">To</div>
          <div className="mt-0.5 text-[13.5px] font-bold text-[#22262B] leading-[1.28]">
            {data.toAirport}
            <CountryFlag code={data.toFlag} />
          </div>
        </div>

        <div className="text-center">
          <div className="text-[11px] font-normal text-[#555B64] leading-tight">Group</div>
          <div
            data-testid="group-number"
            className="mt-1 text-[26px] font-bold text-[#111315] leading-none tabular-nums"
          >
            {data.group}
          </div>
        </div>

        <div className="text-center">
          <div className="text-[11px] font-normal text-[#555B64] leading-tight">Seat</div>
          <div
            data-testid="seat-number"
            className="mt-1 text-[26px] font-bold text-[#111315] leading-none tabular-nums"
          >
            {data.seat}
          </div>
        </div>
      </div>

      {/* Row 2: Date, Clear security by, Boarding At, Departure time */}
      <div className="border-t border-[#9CA3AF] pt-2 pb-2.5 grid grid-cols-[140px_1fr_1fr_1fr] gap-3 items-start">
        <div>
          <div className="text-[11px] font-normal text-[#555B64] leading-tight">Date</div>
          <div className="mt-1 text-[14px] font-normal text-[#22262B] tabular-nums">
            {data.date}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-normal text-[#555B64] leading-tight">
            Clear security by
          </div>
          <div className="mt-1 text-[14px] font-bold text-[#22262B]">
            {data.clearSecurityBy}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-normal text-[#555B64] leading-tight">Boarding At</div>
          <div className="mt-1 text-[13.5px] font-normal text-[#22262B] tabular-nums">
            {data.boardingAt}
            <CountryFlag code={data.boardingFlag} />
          </div>
        </div>

        <div>
          <div className="text-[11px] font-normal text-[#555B64] leading-tight">Departure time</div>
          <div className="mt-1 text-[13.5px] font-normal text-[#22262B] tabular-nums">
            {data.departureTime}
            <CountryFlag code={data.departureFlag} />
          </div>
        </div>
      </div>

      {/* Row 3: Operating Airline, Class, Booking reference, Landing At */}
      <div className="border-t border-[#9CA3AF] border-b pt-2 pb-2.5 grid grid-cols-[140px_1fr_1fr_1fr] gap-3 items-start">
        <div>
          <div className="text-[11px] font-normal text-[#555B64] leading-tight">
            Operating Airline
          </div>
          <div className="mt-1.5 text-[14px] font-normal text-[#2D3136]">
            {data.operatingAirline}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-normal text-[#555B64] leading-tight">Class</div>
          <div className="mt-1.5 text-[14px] font-normal text-[#2D3136]">
            {data.cabinClass}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-normal text-[#555B64] leading-tight">
            Booking reference
          </div>
          <div
            data-testid="booking-reference"
            className="mt-1.5 text-[14px] font-normal text-[#2D3136] tabular-nums"
          >
            {data.bookingReference}
          </div>
        </div>

        <div className="text-center">
          <div className="text-[11px] font-normal text-[#7A8089] leading-tight">Landing At</div>
          <div className="mt-0.5 text-[13.5px] font-normal text-[#374151] tabular-nums leading-[1.25]">
            <div>{data.landingDate}</div>
            <div>{data.landingDays}</div>
          </div>
        </div>
      </div>

      {/* Passport & Visa Notice Box */}
      <section
        aria-label="Passport and visa requirements"
        className="mt-3.5 border-[1.5px] border-[#C7BC88] bg-[#FFFFFF] px-4 py-3 flex items-start gap-3.5"
      >
        <div className="pt-0.5">
          <RedInfoIcon />
        </div>
        <div className="min-w-0">
          <h2 className="text-[13.5px] font-bold text-[#A61C1C] leading-snug">
            {data.noticeTitle}
          </h2>
          <p className="mt-1 text-[11px] text-[#3F444B] leading-[1.38]">{data.noticeBody}</p>
          <h3 className="mt-2.5 text-[11px] font-bold text-[#2D3136] leading-snug">
            {data.noticeSubTitle}
          </h3>
          <p className="mt-0.5 text-[11px] text-[#3F444B] leading-[1.38]">
            {data.noticeSubBody}
          </p>
        </div>
      </section>

      {/* 3-Column Airport Journey Steps */}
      <section aria-label="Airport departure steps" className="mt-4 grid grid-cols-3 gap-6">
        {/* BAG DROP */}
        <div>
          <h3 className="text-[13px] font-bold uppercase tracking-[0.01em] text-[#2D3136]">
            BAG DROP
          </h3>
          <div className="mt-2 flex items-center gap-0">
            <BagDropBadgeIcon />
            <div className="flex-1 flex flex-col justify-center">
              <div className="text-right text-[12px] font-normal text-[#4B5563] pb-1">
                Opens
              </div>
              <div className="border-t border-[#9AA3AE]" />
            </div>
          </div>
          <div className="mt-2.5 space-y-0.5 text-[10.5px] text-[#374151] leading-[1.35]">
            {data.bagDropDetails.map((line, index) => (
              <p key={index}>{line}</p>
            ))}
          </div>
        </div>

        {/* SECURITY */}
        <div>
          <h3 className="text-[13px] font-bold uppercase tracking-[0.01em] text-[#2D3136]">
            SECURITY
          </h3>
          <div className="mt-2 flex items-center gap-0">
            <SecurityOfficerBadgeIcon />
            <div className="flex-1 flex flex-col justify-center">
              <div className="text-right text-[12px] font-normal text-[#4B5563] pb-1">
                Clear security by
              </div>
              <div className="border-t border-[#9AA3AE]" />
            </div>
          </div>
          <p className="mt-2.5 text-[10.5px] text-[#374151] leading-[1.35]">
            {data.securityDetails}
          </p>
        </div>

        {/* BOARDING */}
        <div>
          <h3 className="text-[13px] font-bold uppercase tracking-[0.01em] text-[#2D3136]">
            BOARDING
          </h3>
          <div className="mt-2 flex items-center gap-0">
            <BoardingEscalatorBadgeIcon />
            <div className="flex-1 relative flex flex-col justify-center">
              <div className="text-right text-[12px] font-normal text-[#4B5563] pb-1">
                Boarding at
              </div>
              <div className="border-t border-[#9AA3AE]" />
              {data.boardingFlag !== 'NONE' && (
                <div className="flex justify-end pt-1">
                  <CountryFlag code={data.boardingFlag} />
                </div>
              )}
            </div>
          </div>
          <p className="mt-2.5 text-[10.5px] text-[#374151] leading-[1.35]">
            {data.boardingDetails}
          </p>
        </div>
      </section>

      {/* Hand Baggage Only Row */}
      <section className="mt-4 pt-2 flex items-start gap-6">
        <div className="w-[31%] shrink-0 text-[13px] font-bold text-[#2D3136]">
          Hand baggage only
        </div>
        <p className="text-[10.5px] text-[#374151] leading-[1.35]">
          {data.handBaggageOnlyDetails}
        </p>
      </section>

      {/* Bottom Baggage Allowance Box */}
      <footer className="mt-4 border border-[#9AA3AE] px-3.5 py-2.5 grid grid-cols-2 gap-6 items-center">
        <div className="flex items-center gap-3">
          <HandBaggageBadgeIcon />
          <div className="text-[11.5px] leading-[1.3]">
            <div className="font-bold text-[#1F2328]">Hand baggage allowance</div>
            <div className="text-[#374151]">{data.handBaggageAllowanceText}</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <CheckedBaggageWideIcon />
          <div className="text-[11.5px] leading-[1.3]">
            <div className="font-bold text-[#1F2328]">Your checked baggage allowance</div>
            <div className="text-[#374151]">{data.checkedBaggageAllowanceText}</div>
          </div>
        </div>
      </footer>
    </article>
  );
}
