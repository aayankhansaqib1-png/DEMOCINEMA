import { useRef } from 'react';
import { ChevronDown, ChevronUp, Map, X } from 'lucide-react';
import { CINEMA_CONFIG } from '../config/cinemaConfig';
import { getHeatmapHex, type SeatRecord } from '../utils/sightline';

interface MiniMapDrawerProps {
  seats: Record<string, SeatRecord>;
  selectedSeatId: string | null;
  hoveredSeatId: string | null;
  heatmapEnabled: boolean;
  isOpen: boolean;
  hasSelectedSeat: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  onSelectSeat: (seatId: string) => void;
  onHoverSeat: (seatId: string | null) => void;
}

export function MiniMapDrawer({
  seats,
  selectedSeatId,
  hoveredSeatId,
  heatmapEnabled,
  isOpen,
  hasSelectedSeat,
  onToggleOpen,
  onClose,
  onSelectSeat,
  onHoverSeat,
}: MiniMapDrawerProps) {
  const touchStartYRef = useRef<number | null>(null);
  const availableCount = Object.values(seats).filter((s) => !s.occupied).length;
  const totalCount = Object.keys(seats).length || 160;

  const handleSeatPick = (seatId: string) => {
    onSelectSeat(seatId);
    // On mobile (< 768px), auto-collapse bottom sheet so user immediately sees 3D Seat View
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      onClose();
    }
  };

  const renderSeatGrid = (mobileSheet: boolean) => (
    <div className={mobileSheet ? 'px-3 pb-4 pt-2' : 'border-t border-white/10 px-3.5 pb-3.5 pt-3'}>
      {/* Curved Screen Indicator */}
      <div className="mb-3 flex flex-col items-center">
        <div className="h-1.5 w-4/5 rounded-b-full bg-gradient-to-r from-transparent via-[#E5B973]/75 to-transparent shadow-[0_3px_12px_rgba(229,185,115,0.45)]" />
        <span className="mt-1 font-mono text-[9px] tracking-[0.26em] text-white/40">
          CURVED CINEMASCOPE SCREEN
        </span>
      </div>

      {/* Rows A -> J */}
      <div className="flex flex-col gap-1.5 md:gap-1">
        {CINEMA_CONFIG.rows.map((row) => {
          const isFirstVip = row === 'H';
          return (
            <div key={row}>
              {isFirstVip && (
                <div className="my-2 flex items-center gap-2 md:my-1.5">
                  <div className="h-px flex-1 bg-[#E5B973]/25" />
                  <span className="font-mono text-[9px] font-semibold tracking-[0.2em] text-[#E5B973]/85">
                    VIP RECLINER TIER
                  </span>
                  <div className="h-px flex-1 bg-[#E5B973]/25" />
                </div>
              )}

              <div className="flex items-center justify-between gap-1">
                <span className="w-3.5 font-mono text-[10px] font-medium text-white/45">
                  {row}
                </span>

                <div className="flex flex-1 items-center justify-center gap-[2px] md:gap-[3px]">
                  {Array.from({ length: CINEMA_CONFIG.colsPerRow }, (_, idx) => {
                    const col = idx + 1;
                    const seatId = `${row}${String(col).padStart(2, '0')}`;
                    const seat = seats[seatId];
                    const isOccupied = seat?.occupied ?? false;
                    const isSelected = selectedSeatId === seatId;
                    const isHovered = hoveredSeatId === seatId;
                    const isVip = CINEMA_CONFIG.vipRows.includes(row);

                    const gapClass = col === 4 || col === 14 ? 'ml-2' : '';

                    let bgStyle: React.CSSProperties | undefined;
                    let cls = '';
                    if (isOccupied) {
                      cls = 'bg-white/10 text-transparent cursor-not-allowed';
                    } else if (isSelected) {
                      cls =
                        'bg-[#E5B973] ring-2 ring-[#E5B973]/60 scale-110 z-10 cursor-pointer';
                    } else if (isHovered) {
                      cls = 'bg-[#E5B973]/75 scale-105 cursor-pointer';
                    } else if (heatmapEnabled && seat) {
                      cls = 'cursor-pointer opacity-90 hover:opacity-100';
                      bgStyle = { backgroundColor: getHeatmapHex(seat.metrics.score) };
                    } else if (isVip) {
                      cls =
                        'bg-amber-900/65 border border-[#E5B973]/40 hover:bg-[#E5B973]/60 cursor-pointer';
                    } else {
                      cls =
                        'bg-rose-900/75 border border-rose-400/20 hover:bg-[#E5B973]/60 cursor-pointer';
                    }

                    const sizeClass = mobileSheet
                      ? 'h-6 flex-1 max-w-[20px] rounded-[5px]'
                      : 'h-3.5 w-3.5 rounded-[4px]';

                    return (
                      <button
                        key={seatId}
                        type="button"
                        disabled={isOccupied}
                        onClick={() => !isOccupied && handleSeatPick(seatId)}
                        onMouseEnter={() => !isOccupied && onHoverSeat(seatId)}
                        onMouseLeave={() => onHoverSeat(null)}
                        title={
                          seat
                            ? `${seatId} · ${seat.tier} · ${
                                isOccupied
                                  ? 'Occupied'
                                  : `Score ${seat.metrics.score}/100`
                              }`
                            : seatId
                        }
                        style={bgStyle}
                        className={`transition-all ${sizeClass} ${gapClass} ${cls}`}
                        aria-label={`Seat ${seatId}`}
                      />
                    );
                  })}
                </div>

                <span className="w-3.5 text-right font-mono text-[10px] font-medium text-white/45">
                  {row}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Compact Legend */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 font-mono text-[9px] text-white/55">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] border border-rose-400/20 bg-rose-900/75" />
          Standard
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] border border-[#E5B973]/40 bg-amber-900/65" />
          VIP
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] bg-[#E5B973]" />
          Selected
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] bg-white/12" />
          Booked
        </span>
      </div>
    </div>
  );

  return (
    <>
      {/* ==================== MOBILE (< 768px) ==================== */}
      {/* Floating "Seat Map" Pill Button when collapsed & no seat selected */}
      {!isOpen && !hasSelectedSeat && (
        <div className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-3 right-3 z-20 flex items-center justify-between md:hidden">
          <button
            type="button"
            onClick={onToggleOpen}
            className="pointer-events-auto flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl border border-white/15 bg-black/70 px-4 py-2.5 text-xs font-medium text-white backdrop-blur-xl shadow-2xl shadow-black/60 active:scale-[0.98]"
          >
            <Map className="h-4 w-4 text-[#E5B973]" />
            <span>Seat Map</span>
            <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white/65">
              {availableCount}
            </span>
          </button>

          <span className="rounded-xl border border-white/10 bg-black/55 px-3 py-2 font-mono text-[10px] text-white/60 backdrop-blur-xl">
            Tap any seat in 3D
          </span>
        </div>
      )}

      {/* Mobile Slide-Up Glass Bottom Sheet + Tap/Swipe Backdrop Dismiss */}
      {isOpen && (
        <div className="md:hidden">
          <div
            className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[2px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Seat Map"
            onTouchStart={(e) => {
              touchStartYRef.current = e.touches[0]?.clientY ?? null;
            }}
            onTouchEnd={(e) => {
              const startY = touchStartYRef.current;
              const endY = e.changedTouches[0]?.clientY ?? null;
              touchStartYRef.current = null;
              if (startY !== null && endY !== null && endY - startY > 55) {
                onClose();
              }
            }}
            className="fixed inset-x-0 bottom-0 z-40 max-h-[65dvh] overflow-y-auto rounded-t-3xl border-t border-white/15 bg-[#0A0C12]/92 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-2xl shadow-2xl shadow-black/80"
          >
            {/* Swipe Handle + Header */}
            <div className="sticky top-0 z-10 bg-[#0A0C12]/95 pb-2 pt-2.5 backdrop-blur-xl">
              <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/20" />
              <div className="flex items-center justify-between px-4">
                <div className="flex items-center gap-2">
                  <Map className="h-4 w-4 text-[#E5B973]" />
                  <span className="font-mono text-xs font-semibold tracking-[0.16em] text-white">
                    SELECT A SEAT
                  </span>
                  <span className="rounded-md bg-white/8 px-1.5 py-0.5 font-mono text-[10px] text-white/55">
                    {availableCount}/{totalCount} OPEN
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white/8 text-white/70 transition hover:bg-white/15 hover:text-white"
                  aria-label="Close seat map"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {renderSeatGrid(true)}
          </aside>
        </div>
      )}

      {/* ==================== DESKTOP (>= 768px) ==================== */}
      <aside className="pointer-events-none fixed bottom-5 left-5 z-20 hidden w-[344px] md:block">
        <div className="pointer-events-auto overflow-hidden rounded-2xl border border-white/10 bg-black/60 backdrop-blur-xl shadow-2xl shadow-black/50 transition-all">
          <button
            type="button"
            onClick={onToggleOpen}
            className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left transition-colors hover:bg-white/5"
          >
            <div className="flex items-center gap-2">
              <Map className="h-3.5 w-3.5 text-[#E5B973]" />
              <span className="font-mono text-[11px] font-semibold tracking-[0.16em] text-white/90">
                SEAT MAP
              </span>
              <span className="rounded-md bg-white/8 px-1.5 py-0.5 font-mono text-[10px] text-white/55">
                {availableCount}/{totalCount} OPEN
              </span>
            </div>
            {isOpen ? (
              <ChevronDown className="h-4 w-4 text-white/60" />
            ) : (
              <ChevronUp className="h-4 w-4 text-white/60" />
            )}
          </button>

          {isOpen && renderSeatGrid(false)}
        </div>
      </aside>
    </>
  );
}
