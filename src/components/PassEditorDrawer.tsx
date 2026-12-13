import React from 'react';
import { Move, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import {
  BoardingPassData,
  CountryCode,
  DEFAULT_LOGO_POSITION,
  LogoPosition,
  optimizeLogoDataUrl,
  shouldShowBrandName,
} from '../utils/boardingPass';

interface PassEditorDrawerProps {
  isOpen: boolean;
  data: BoardingPassData;
  errors: Record<string, string>;
  customLogoUrl: string | null;
  logoPosition: LogoPosition;
  logoWidth: number;
  isModified: boolean;
  onChange: <K extends keyof BoardingPassData>(field: K, value: BoardingPassData[K]) => void;
  onUploadLogo: (dataUrl: string | null) => void;
  onLogoWidthChange: (width: number) => void;
  onResetLogoPosition: () => void;
  onReset: () => void;
  onClose: () => void;
}

const FLAG_OPTIONS: { value: CountryCode; label: string }[] = [
  { value: 'US', label: 'United States' },
  { value: 'IN', label: 'India' },
  { value: 'GB', label: 'United Kingdom' },
  { value: 'NONE', label: 'None' },
];

export function PassEditorDrawer({
  isOpen,
  data,
  errors,
  customLogoUrl,
  logoPosition,
  logoWidth,
  isModified,
  onChange,
  onUploadLogo,
  onLogoWidthChange,
  onResetLogoPosition,
  onReset,
  onClose,
}: PassEditorDrawerProps) {
  const [isDropActive, setIsDropActive] = React.useState(false);

  if (!isOpen) return null;

  const readImageFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const rawResult = reader.result;
        void optimizeLogoDataUrl(rawResult).then((optimized) => {
          onUploadLogo(optimized);
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    readImageFile(e.target.files?.[0]);
  };

  const handleDropZone = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDropActive(false);
    readImageFile(e.dataTransfer.files?.[0]);
  };

  const showBrand = shouldShowBrandName(customLogoUrl);
  const isLogoMoved =
    logoPosition.x !== DEFAULT_LOGO_POSITION.x || logoPosition.y !== DEFAULT_LOGO_POSITION.y;

  return (
    <aside
      aria-label="Edit boarding pass details"
      className="w-full lg:w-[400px] shrink-0 bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden print:hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Edit Pass Details</h2>
          <p className="text-xs text-slate-500">
            Inputs auto-save across refreshes. Code only burns on print or PNG/PDF save.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isModified && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-5 space-y-5 max-h-[calc(100vh-190px)] overflow-y-auto">
        {/* Header & Logo */}
        <section className="space-y-3">
          <h3 className="text-xs font-semibold text-slate-500 tracking-wide uppercase">
            Logo &amp; Header
          </h3>

          <label
            onDragOver={(e) => {
              e.preventDefault();
              setIsDropActive(true);
            }}
            onDragLeave={() => setIsDropActive(false)}
            onDrop={handleDropZone}
            className={`flex flex-col items-center justify-center gap-1.5 px-4 py-3.5 border border-dashed rounded-md cursor-pointer transition-colors text-center ${
              isDropActive
                ? 'border-sky-500 bg-sky-50 text-sky-900'
                : 'border-slate-300 bg-slate-50/70 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <Upload className="w-4 h-4 text-slate-500" />
            <span className="text-xs font-medium">
              {customLogoUrl ? 'Drop new logo or click to replace' : 'Drop logo image here or click to upload'}
            </span>
            <span className="text-[11px] text-slate-500">
              Adding a logo hides the American Airlines brand name
            </span>
            <input
              type="file"
              accept="image/*"
              aria-label="Upload custom logo"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          {customLogoUrl ? (
            <div className="space-y-2.5 pt-1">
              <div>
                <div className="flex items-center justify-between text-xs text-slate-700 mb-1">
                  <label htmlFor="field-logoWidth" className="font-medium">
                    Logo Width
                  </label>
                  <span className="tabular-nums text-slate-500">{logoWidth}px</span>
                </div>
                <input
                  id="field-logoWidth"
                  type="range"
                  min={48}
                  max={360}
                  step={4}
                  value={logoWidth}
                  onChange={(e) => onLogoWidthChange(Number(e.target.value))}
                  className="w-full accent-slate-900"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onResetLogoPosition}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <Move className="w-3.5 h-3.5" />
                  Reset Position
                </button>
                <button
                  type="button"
                  onClick={() => onUploadLogo(null)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove Logo
                </button>
              </div>
            </div>
          ) : (
            isLogoMoved && (
              <button
                type="button"
                onClick={onResetLogoPosition}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Move className="w-3.5 h-3.5" />
                Reset Logo Position
              </button>
            )
          )}

          <div className={`grid gap-3 ${showBrand ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {showBrand && (
              <div>
                <label htmlFor="field-headerAirline" className="block text-xs font-medium text-slate-700 mb-1">
                  Header Airline
                </label>
                <input
                  id="field-headerAirline"
                  type="text"
                  value={data.headerAirline}
                  onChange={(e) => onChange('headerAirline', e.target.value)}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            )}
            <div>
              <label htmlFor="field-fastTrack" className="block text-xs font-medium text-slate-700 mb-1">
                Priority Label
              </label>
              <input
                id="field-fastTrack"
                type="text"
                value={data.fastTrackLabel}
                onChange={(e) => onChange('fastTrackLabel', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>
        </section>

        {/* Passenger & Flight */}
        <section className="space-y-3 pt-4 border-t border-slate-200">
          <h3 className="text-xs font-semibold text-slate-500 tracking-wide uppercase">
            Passenger &amp; Flight
          </h3>
          <div>
            <label htmlFor="field-passengerName" className="block text-xs font-medium text-slate-700 mb-1">
              Passenger Name
            </label>
            <input
              id="field-passengerName"
              type="text"
              value={data.passengerName}
              onChange={(e) => onChange('passengerName', e.target.value)}
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            {errors.passengerName && (
              <p className="mt-1 text-xs text-rose-600">{errors.passengerName}</p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="field-flightNumber" className="block text-xs font-medium text-slate-700 mb-1">
                Flight
              </label>
              <input
                id="field-flightNumber"
                type="text"
                value={data.flightNumber}
                onChange={(e) => onChange('flightNumber', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              {errors.flightNumber && (
                <p className="mt-1 text-xs text-rose-600">{errors.flightNumber}</p>
              )}
            </div>
            <div>
              <label htmlFor="field-group" className="block text-xs font-medium text-slate-700 mb-1">
                Group
              </label>
              <input
                id="field-group"
                type="text"
                value={data.group}
                onChange={(e) => onChange('group', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label htmlFor="field-seat" className="block text-xs font-medium text-slate-700 mb-1">
                Seat
              </label>
              <input
                id="field-seat"
                type="text"
                value={data.seat}
                onChange={(e) => onChange('seat', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              {errors.seat && (
                <p className="mt-1 text-xs text-rose-600">{errors.seat}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-[1fr_110px] gap-2">
            <div>
              <label htmlFor="field-fromAirport" className="block text-xs font-medium text-slate-700 mb-1">
                From Airport
              </label>
              <input
                id="field-fromAirport"
                type="text"
                value={data.fromAirport}
                onChange={(e) => onChange('fromAirport', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label htmlFor="field-fromFlag" className="block text-xs font-medium text-slate-700 mb-1">
                Flag
              </label>
              <select
                id="field-fromFlag"
                value={data.fromFlag}
                onChange={(e) => onChange('fromFlag', e.target.value as CountryCode)}
                className="w-full px-2 py-1.5 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                {FLAG_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-[1fr_110px] gap-2">
            <div>
              <label htmlFor="field-toAirport" className="block text-xs font-medium text-slate-700 mb-1">
                To Airport
              </label>
              <input
                id="field-toAirport"
                type="text"
                value={data.toAirport}
                onChange={(e) => onChange('toAirport', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label htmlFor="field-toFlag" className="block text-xs font-medium text-slate-700 mb-1">
                Flag
              </label>
              <select
                id="field-toFlag"
                value={data.toFlag}
                onChange={(e) => onChange('toFlag', e.target.value as CountryCode)}
                className="w-full px-2 py-1.5 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                {FLAG_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Schedule & Booking */}
        <section className="space-y-3 pt-4 border-t border-slate-200">
          <h3 className="text-xs font-semibold text-slate-500 tracking-wide uppercase">
            Schedule &amp; Carrier
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="field-date" className="block text-xs font-medium text-slate-700 mb-1">
                Date
              </label>
              <input
                id="field-date"
                type="text"
                value={data.date}
                onChange={(e) => onChange('date', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label htmlFor="field-clearSecurityBy" className="block text-xs font-medium text-slate-700 mb-1">
                Clear security by
              </label>
              <input
                id="field-clearSecurityBy"
                type="text"
                value={data.clearSecurityBy}
                onChange={(e) => onChange('clearSecurityBy', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label htmlFor="field-boardingAt" className="block text-xs font-medium text-slate-700 mb-1">
                Boarding At
              </label>
              <input
                id="field-boardingAt"
                type="text"
                value={data.boardingAt}
                onChange={(e) => onChange('boardingAt', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label htmlFor="field-departureTime" className="block text-xs font-medium text-slate-700 mb-1">
                Departure time
              </label>
              <input
                id="field-departureTime"
                type="text"
                value={data.departureTime}
                onChange={(e) => onChange('departureTime', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label htmlFor="field-operatingAirline" className="block text-xs font-medium text-slate-700 mb-1">
                Operating Airline
              </label>
              <input
                id="field-operatingAirline"
                type="text"
                value={data.operatingAirline}
                onChange={(e) => onChange('operatingAirline', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label htmlFor="field-cabinClass" className="block text-xs font-medium text-slate-700 mb-1">
                Class
              </label>
              <input
                id="field-cabinClass"
                type="text"
                value={data.cabinClass}
                onChange={(e) => onChange('cabinClass', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label htmlFor="field-bookingReference" className="block text-xs font-medium text-slate-700 mb-1">
                Booking reference
              </label>
              <input
                id="field-bookingReference"
                type="text"
                value={data.bookingReference}
                onChange={(e) => onChange('bookingReference', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              {errors.bookingReference && (
                <p className="mt-1 text-xs text-rose-600">{errors.bookingReference}</p>
              )}
            </div>
            <div>
              <label htmlFor="field-landingDate" className="block text-xs font-medium text-slate-700 mb-1">
                Landing Date
              </label>
              <input
                id="field-landingDate"
                type="text"
                value={data.landingDate}
                onChange={(e) => onChange('landingDate', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div>
            <label htmlFor="field-landingDays" className="block text-xs font-medium text-slate-700 mb-1">
              Landing Days
            </label>
            <input
              id="field-landingDays"
              type="text"
              value={data.landingDays}
              onChange={(e) => onChange('landingDays', e.target.value)}
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </section>
      </div>
    </aside>
  );
}
