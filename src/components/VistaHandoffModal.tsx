import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Crown,
  Loader2,
  Ticket,
  X,
} from 'lucide-react';
import {
  buildVistaBookingUrl,
  CINEMA_CONFIG,
  formatCurrency,
} from '../config/cinemaConfig';
import type { SeatRecord } from '../utils/sightline';

type HandoffStage = 'review' | 'handing_off' | 'confirmed';

interface VistaHandoffModalProps {
  seat: SeatRecord;
  showtime: string;
  onClose: () => void;
}

export function VistaHandoffModal({ seat, showtime, onClose }: VistaHandoffModalProps) {
  const [stage, setStage] = useState<HandoffStage>('review');
  const [devOpen, setDevOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const payload = {
    brand: CINEMA_CONFIG.brandName,
    hall: CINEMA_CONFIG.hallLabel,
    feature: CINEMA_CONFIG.movieTitle,
    showtime,
    seat_id: seat.seatId,
    row: seat.row,
    col: seat.col,
    tier: seat.tier,
    price: seat.price,
    currency: CINEMA_CONFIG.currency,
    sightline_score: seat.metrics.score,
  };

  const targetUrl = buildVistaBookingUrl({
    seat_id: seat.seatId,
    tier: seat.tier,
    showtime,
    price: seat.price,
  });

  // Deterministic simulated Vista booking reference for demo mode
  const showCode = showtime.replace(/[^0-9]/g, '').slice(0, 4) || '1930';
  const bookingRef = `VST-H01-${seat.seatId}-${showCode}`;

  // Clean 2-second handoff transition when confirming in demo mode
  useEffect(() => {
    if (stage !== 'handing_off') return;
    const timer = window.setTimeout(() => {
      setStage('confirmed');
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [stage]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleConfirmDemoHandoff = () => {
    // Safe demo mode transition — never opens an external 404 tab
    setStage('handing_off');
  };

  const isVip = seat.tier === 'VIP';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-md"
      onClick={stage === 'handing_off' ? undefined : onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Vista Portal Handoff Preview"
        className="w-[calc(100%-1.5rem)] max-w-lg max-h-[85dvh] overflow-y-auto rounded-3xl border border-white/15 bg-[#0C0E14]/90 p-5 shadow-2xl shadow-black/80 backdrop-blur-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Stage 1: Clean Manager-First Review + Collapsible Dev Drawer */}
        {stage === 'review' && (
          <>
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#E5B973]/35 bg-[#E5B973]/15">
                  <Ticket className="h-5 w-5 text-[#E5B973]" />
                </div>
                <div>
                  <span className="font-mono text-[10px] tracking-[0.2em] text-[#E5B973]">
                    VISTA BOOKING HANDOFF
                  </span>
                  <h2 className="text-base font-semibold text-white">
                    {CINEMA_CONFIG.hallLabel}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-xl p-1.5 text-white/50 transition hover:bg-white/10 hover:text-white"
                aria-label="Close booking handoff preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Prominent Executive Ticket Summary */}
            <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-14 flex-col items-center justify-center rounded-xl border border-[#E5B973]/40 bg-[#E5B973]/15">
                    <span className="font-mono text-[9px] tracking-widest text-[#E5B973]/80">
                      SEAT
                    </span>
                    <span className="font-mono text-lg font-bold leading-none text-white">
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
                    </div>
                    <div className="mt-1 text-xs text-white/65">
                      {CINEMA_CONFIG.movieTitle} · <span className="font-mono text-white/90">{showtime}</span>
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="font-mono text-[9px] tracking-[0.16em] text-white/45">
                    TICKET PRICE
                  </div>
                  <div className="mt-0.5 font-mono text-base font-bold text-white">
                    {formatCurrency(seat.price)}
                  </div>
                </div>
              </div>

              <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 font-mono text-[11px]">
                <div>
                  <span className="block text-[9px] tracking-wider text-white/40">DISTANCE</span>
                  <span className="text-white/90">{seat.metrics.distance.toFixed(1)}m</span>
                </div>
                <div>
                  <span className="block text-[9px] tracking-wider text-white/40">VIEW ANGLE</span>
                  <span className="text-white/90">{seat.metrics.horizontalAngle.toFixed(1)}°</span>
                </div>
                <div>
                  <span className="block text-[9px] tracking-wider text-white/40">SIGHTLINE</span>
                  <span className="font-semibold text-emerald-300">{seat.metrics.score}/100</span>
                </div>
              </div>
            </div>

            {/* Collapsed-by-default Developer & Vista Integration Details Accordion */}
            <div className="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-black/35">
              <button
                type="button"
                onClick={() => setDevOpen((v) => !v)}
                aria-expanded={devOpen}
                className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left transition hover:bg-white/5"
              >
                <span className="flex items-center gap-2 font-mono text-[11px] font-medium text-white/75">
                  <Code2 className="h-3.5 w-3.5 text-[#E5B973]" />
                  Developer &amp; Vista Integration Details
                </span>
                {devOpen ? (
                  <ChevronUp className="h-4 w-4 text-white/50" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-white/50" />
                )}
              </button>

              {devOpen && (
                <div className="border-t border-white/10 px-4 pb-4 pt-3">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="font-mono text-[10px] tracking-[0.14em] text-white/50">
                      PAYLOAD PASSED TO VISTA CHECKOUT
                    </span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-white/75 transition hover:bg-white/10 hover:text-white"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy JSON
                        </>
                      )}
                    </button>
                  </div>

                  <pre className="max-h-40 overflow-auto rounded-xl border border-white/10 bg-black/65 p-3 font-mono text-[11px] leading-relaxed text-emerald-300/90">
                    {JSON.stringify(payload, null, 2)}
                  </pre>

                  <div className="mt-3">
                    <div className="mb-1 font-mono text-[10px] tracking-[0.14em] text-white/50">
                      TARGET PORTAL URL TEMPLATE
                    </div>
                    <div className="break-all rounded-xl border border-white/10 bg-black/50 px-3 py-2 font-mono text-[10px] text-white/65">
                      {targetUrl}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] cursor-pointer rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                Keep Exploring Hall
              </button>
              <button
                type="button"
                onClick={handleConfirmDemoHandoff}
                className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#E5B973] px-5 py-2.5 text-xs font-semibold text-[#090A0D] shadow-[0_0_24px_rgba(229,185,115,0.3)] transition hover:bg-[#F0C884] active:scale-[0.98]"
              >
                Confirm Demo Handoff
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </>
        )}

        {/* Stage 2: Sleek 2-Second Simulated Handoff Progress */}
        {stage === 'handing_off' && (
          <div className="flex flex-col items-center py-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E5B973]/40 bg-[#E5B973]/15 shadow-[0_0_30px_rgba(229,185,115,0.25)]">
              <Loader2 className="h-7 w-7 animate-spin text-[#E5B973]" />
            </div>
            <h3 className="mt-5 text-base font-semibold text-white">
              Handing off Seat {seat.seatId} to Vista Portal...
            </h3>
            <p className="mt-1.5 font-mono text-xs text-white/55">
              {CINEMA_CONFIG.hallLabel} · {showtime} · {formatCurrency(seat.price)}
            </p>
            <div className="mt-5 h-1.5 w-56 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-full origin-left animate-pulse rounded-full bg-gradient-to-r from-[#E5B973]/70 via-[#E5B973] to-emerald-400" />
            </div>
            <span className="mt-3 font-mono text-[10px] tracking-[0.2em] text-white/40">
              LOCKING SEAT INVENTORY (DEMO)
            </span>
          </div>
        )}

        {/* Stage 3: Complete Demo Handoff Confirmation */}
        {stage === 'confirmed' && (
          <div className="flex flex-col items-center py-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-500/15 shadow-[0_0_32px_rgba(16,185,129,0.25)]">
              <CheckCircle2 className="h-7 w-7 text-emerald-400" />
            </div>
            <span className="mt-4 font-mono text-[10px] tracking-[0.22em] text-emerald-400">
              DEMO HANDOFF COMPLETE
            </span>
            <h3 className="mt-1 text-lg font-semibold text-white">
              Seat {seat.seatId} Ready in Vista Checkout
            </h3>
            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-white/60">
              In production, your guest is seamlessly transferred into Vista with Seat{' '}
              <span className="font-mono text-white">{seat.seatId}</span> pre-locked for{' '}
              <span className="font-mono text-white">{showtime}</span>.
            </p>

            <div className="mt-5 w-full rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 text-left">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <span className="font-mono text-[10px] tracking-[0.16em] text-white/45">
                  SIMULATED BOOKING REF
                </span>
                <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300">
                  {bookingRef}
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2 font-mono text-xs">
                <div>
                  <span className="block text-[9px] text-white/40">SEAT</span>
                  <span className="font-semibold text-[#E5B973]">{seat.seatId}</span>
                </div>
                <div>
                  <span className="block text-[9px] text-white/40">TIER</span>
                  <span className="text-white/90">{seat.tier}</span>
                </div>
                <div>
                  <span className="block text-[9px] text-white/40">TOTAL</span>
                  <span className="font-semibold text-white">{formatCurrency(seat.price)}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="mt-5 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#E5B973] px-5 py-2.5 text-xs font-semibold text-[#090A0D] shadow-[0_0_24px_rgba(229,185,115,0.3)] transition hover:bg-[#F0C884] active:scale-[0.98]"
            >
              Return to 3D Hall
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
