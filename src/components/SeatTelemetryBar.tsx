import { ArrowLeft, ArrowRight, Crown, Eye, Gauge, Map } from 'lucide-react';
import { CINEMA_CONFIG, formatCurrency } from '../config/cinemaConfig';
import { getHeatmapHex, type SeatRecord } from '../utils/sightline';
import type { ViewMode } from './AuditoriumScene';

interface SeatTelemetryBarProps {
  seat: SeatRecord | null;
  viewMode: ViewMode;
  onBackToOverview: () => void;
  onEnterSeatView: () => void;
  onOpenSeatMap: () => void;
  onContinueBooking: () => void;
}

export function SeatTelemetryBar({
  seat,
  viewMode,
  onBackToOverview,
  onEnterSeatView,
  onOpenSeatMap,
  onContinueBooking,
}: SeatTelemetryBarProps) {
  if (!seat) {
    return (
      <div className="pointer-events-none fixed bottom-5 right-5 z-20 hidden md:block">
        <div className="rounded-2xl border border-white/10 bg-black/55 px-4 py-2.5 font-mono text-[11px] text-white/65 backdrop-blur-xl shadow-2xl shadow-black/40">
          Tap any available seat in 3D or on the map to preview eye-level sightlines
        </div>
      </div>
    );
  }

  const scoreColor = getHeatmapHex(seat.metrics.score);
  const isVip = seat.tier === 'VIP';

  return (
    <>
      {/* ==================== MOBILE (< 768px) STREAMLINED DOCKED CARD ==================== */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col gap-2 md:hidden">
        {/* Compact floating pills above docked card: Seat Map + Overview/POV */}
        <div className="flex items-center justify-between px-3">
          <button
            type="button"
            onClick={onOpenSeatMap}
            className="pointer-events-auto flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-black/70 px-3 py-1.5 text-[11px] font-medium text-white backdrop-blur-xl shadow-xl active:scale-[0.98]"
          >
            <Map className="h-3.5 w-3.5 text-[#E5B973]" />
            Seat Map
          </button>

          {viewMode === 'seat' ? (
            <button
              type="button"
              onClick={onBackToOverview}
              className="pointer-events-auto flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-black/70 px-3 py-1.5 text-[11px] font-medium text-white backdrop-blur-xl shadow-xl active:scale-[0.98]"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#E5B973]" />
              Back to Overview
            </button>
          ) : (
            <button
              type="button"
              onClick={onEnterSeatView}
              className="pointer-events-auto flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5B973]/40 bg-black/70 px-3 py-1.5 text-[11px] font-medium text-[#E5B973] backdrop-blur-xl shadow-xl active:scale-[0.98]"
            >
              <Eye className="h-3.5 w-3.5" />
              Eye View
            </button>
          )}
        </div>

        {/* Docked Bottom Glass Telemetry Card */}
        <div className="pointer-events-auto rounded-t-2xl border-t border-white/12 bg-black/75 px-3.5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl shadow-2xl shadow-black/80">
          {/* Header Row: Seat ID + Tier Badge + PKR Price */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-lg border border-[#E5B973]/40 bg-[#E5B973]/15 px-2 py-0.5 font-mono text-sm font-bold text-white">
                {seat.seatId}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider ${
                  isVip
                    ? 'border border-[#E5B973]/40 bg-[#E5B973]/15 text-[#E5B973]'
                    : 'border border-white/15 bg-white/10 text-white/85'
                }`}
              >
                {isVip && <Crown className="h-2.5 w-2.5" />}
                {CINEMA_CONFIG.tierLabels[seat.tier].toUpperCase()}
              </span>
            </div>
            <span className="font-mono text-sm font-bold text-white">
              {formatCurrency(seat.price)}
            </span>
          </div>

          {/* Concise 1-Row Metric Strip: Dist · Angle · Score */}
          <div className="mt-2 flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.03] px-3 py-1.5 font-mono text-[11px]">
            <span className="text-white/60">
              DIST <strong className="text-white">{seat.metrics.distance.toFixed(1)}m</strong>
            </span>
            <span className="h-3 w-px bg-white/12" />
            <span className="text-white/60">
              ANGLE <strong className="text-white">{seat.metrics.horizontalAngle.toFixed(1)}°</strong>
            </span>
            <span className="h-3 w-px bg-white/12" />
            <span className="text-white/60">
              SCORE{' '}
              <strong style={{ color: scoreColor }}>{seat.metrics.score}</strong>
              <span className="text-[10px] text-white/40">/100</span>
            </span>
          </div>

          {/* Full-Width 44px+ Touch Target CTA */}
          <button
            type="button"
            onClick={onContinueBooking}
            className="mt-2.5 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#E5B973] px-4 py-2.5 text-xs font-semibold text-[#090A0D] shadow-[0_0_24px_rgba(229,185,115,0.3)] transition active:scale-[0.98]"
          >
            Continue to Vista Booking
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* ==================== DESKTOP (>= 768px) FLOATING TELEMETRY BAR ==================== */}
      <div className="pointer-events-none fixed bottom-5 left-[376px] right-5 z-20 hidden flex-col items-end gap-2 md:flex">
        {viewMode === 'seat' && (
          <div className="pointer-events-auto flex items-center gap-2">
            <span className="hidden rounded-xl border border-white/10 bg-black/50 px-3 py-1.5 font-mono text-[10px] tracking-wider text-white/60 backdrop-blur-xl xl:inline">
              DRAG TO LOOK AROUND (±25° YAW · ±12° PITCH)
            </span>
            <button
              type="button"
              onClick={onBackToOverview}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-black/65 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-xl shadow-xl transition-all hover:border-[#E5B973]/50 hover:bg-black/80"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#E5B973]" />
              Back to Hall Overview
            </button>
          </div>
        )}

        <div className="pointer-events-auto flex w-full flex-col gap-3 rounded-2xl border border-white/12 bg-black/60 p-4 backdrop-blur-xl shadow-2xl shadow-black/60 lg:flex-row lg:items-center lg:justify-between lg:px-5 lg:py-3.5">
          {/* Seat ID + Tier Badge */}
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-14 flex-col items-center justify-center rounded-xl border border-[#E5B973]/40 bg-[#E5B973]/15">
              <span className="font-mono text-[9px] tracking-widest text-[#E5B973]/80">SEAT</span>
              <span className="font-mono text-base font-bold leading-none text-white">
                {seat.seatId}
              </span>
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider ${
                    isVip
                      ? 'border border-[#E5B973]/40 bg-[#E5B973]/15 text-[#E5B973]'
                      : 'border border-white/15 bg-white/10 text-white/85'
                  }`}
                >
                  {isVip && <Crown className="h-2.5 w-2.5" />}
                  {CINEMA_CONFIG.tierLabels[seat.tier].toUpperCase()}
                </span>
                <span
                  className="rounded-full px-2 py-0.5 font-mono text-[10px] font-medium"
                  style={{
                    color: scoreColor,
                    backgroundColor: `${scoreColor}1F`,
                  }}
                >
                  {seat.metrics.ratingLabel}
                </span>
              </div>
              <div className="mt-1 font-mono text-xs text-white/60">
                Row {seat.row} · Seat {String(seat.col).padStart(2, '0')} ·{' '}
                <span className="font-semibold text-white">{formatCurrency(seat.price)}</span>
              </div>
            </div>
          </div>

          {/* Crisp Monospace Sightline Telemetry */}
          <div className="grid grid-cols-4 gap-3 border-y border-white/10 py-2.5 lg:border-x lg:border-y-0 lg:px-5 lg:py-0">
            <div>
              <div className="font-mono text-[9px] tracking-[0.14em] text-white/45">DIST</div>
              <div className="font-mono text-sm font-semibold text-white">
                {seat.metrics.distance.toFixed(1)}m
              </div>
            </div>
            <div>
              <div className="font-mono text-[9px] tracking-[0.14em] text-white/45">H-ANGLE</div>
              <div className="font-mono text-sm font-semibold text-white">
                {seat.metrics.horizontalAngle.toFixed(1)}°
              </div>
            </div>
            <div>
              <div className="font-mono text-[9px] tracking-[0.14em] text-white/45">TILT</div>
              <div className="font-mono text-sm font-semibold text-white">
                {seat.metrics.verticalNeckTilt.toFixed(1)}°
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1 font-mono text-[9px] tracking-[0.14em] text-white/45">
                <Gauge className="h-2.5 w-2.5" />
                SCORE
              </div>
              <div className="font-mono text-sm font-bold" style={{ color: scoreColor }}>
                {seat.metrics.score}
                <span className="text-[10px] font-normal text-white/40">/100</span>
              </div>
            </div>
          </div>

          {/* Primary CTA */}
          <div className="flex items-center gap-2">
            {viewMode === 'overview' && (
              <button
                type="button"
                onClick={onEnterSeatView}
                className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-medium text-white/85 transition hover:bg-white/15 hover:text-white"
              >
                <Eye className="h-3.5 w-3.5 text-[#E5B973]" />
                Eye View
              </button>
            )}
            <button
              type="button"
              onClick={onContinueBooking}
              className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#E5B973] px-4 py-2.5 text-sm font-semibold text-[#090A0D] shadow-[0_0_24px_rgba(229,185,115,0.32)] transition-all hover:bg-[#F0C884] active:scale-[0.98] lg:flex-none"
            >
              Continue to Vista Booking
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
