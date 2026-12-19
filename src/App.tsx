import { Suspense, useCallback, useEffect, useState } from 'react';
import {
  AuditoriumScene,
  type LightingMode,
  type ViewMode,
} from './components/AuditoriumScene';
import { TopBar } from './components/TopBar';
import { MiniMapDrawer } from './components/MiniMapDrawer';
import { SeatTelemetryBar } from './components/SeatTelemetryBar';
import { VistaHandoffModal } from './components/VistaHandoffModal';
import { LoadingOverlay } from './components/LoadingOverlay';
import { buildVistaBookingUrl, CINEMA_CONFIG, formatCurrency } from './config/cinemaConfig';
import type { SeatRecord } from './utils/sightline';

export function App() {
  const [seats, setSeats] = useState<Record<string, SeatRecord>>({});
  const [seatsReady, setSeatsReady] = useState(false);

  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(null);
  const [hoveredSeatId, setHoveredSeatId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('overview');
  const [lightingMode, setLightingMode] = useState<LightingMode>('dim');
  const [heatmapEnabled, setHeatmapEnabled] = useState(false);
  const [showtime, setShowtime] = useState(CINEMA_CONFIG.defaultShowtime);
  const [miniMapOpen, setMiniMapOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );
  const [bookingModalOpen, setBookingModalOpen] = useState(false);

  const handleSeatsLoaded = useCallback((loaded: Record<string, SeatRecord>) => {
    setSeats(loaded);
    setSeatsReady(true);
  }, []);

  const handleSelectSeat = useCallback(
    (seatId: string) => {
      const seat = seats[seatId];
      if (!seat || seat.occupied) return;
      setSelectedSeatId(seatId);
      setViewMode('seat');
    },
    [seats],
  );

  const handleToggleViewMode = useCallback(
    (mode: ViewMode) => {
      if (mode === 'seat' && !selectedSeatId) return;
      setViewMode(mode);
    },
    [selectedSeatId],
  );

  const handleContinueBooking = useCallback(() => {
    if (!selectedSeatId) return;
    const seat = seats[selectedSeatId];
    if (!seat) return;
    if (CINEMA_CONFIG.demoMode) {
      setBookingModalOpen(true);
    } else {
      window.open(
        buildVistaBookingUrl({
          seat_id: seat.seatId,
          tier: seat.tier,
          showtime,
          price: seat.price,
        }),
        '_blank',
        'noopener,noreferrer',
      );
    }
  }, [selectedSeatId, seats, showtime]);

  // Escape key returns from modal, mobile sheet, or Seat View back to Overview
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (bookingModalOpen) {
          setBookingModalOpen(false);
        } else if (miniMapOpen && window.innerWidth < 768) {
          setMiniMapOpen(false);
        } else if (viewMode === 'seat') {
          setViewMode('overview');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bookingModalOpen, miniMapOpen, viewMode]);

  const selectedSeat = selectedSeatId ? seats[selectedSeatId] ?? null : null;
  const hoveredSeat = hoveredSeatId ? seats[hoveredSeatId] ?? null : null;

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#08090D] text-white">
      {/* 3D Interactive Auditorium Canvas */}
      <Suspense fallback={null}>
        <AuditoriumScene
          selectedSeatId={selectedSeatId}
          hoveredSeatId={hoveredSeatId}
          viewMode={viewMode}
          lightingMode={lightingMode}
          heatmapEnabled={heatmapEnabled}
          onSeatsLoaded={handleSeatsLoaded}
          onSelectSeat={handleSelectSeat}
          onHoverSeat={setHoveredSeatId}
        />
      </Suspense>

      {/* Subtle Floating Hover Pill (desktop pointer hover feedback) */}
      {hoveredSeat && !hoveredSeat.occupied && hoveredSeat.seatId !== selectedSeatId && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-20 hidden -translate-x-1/2 md:block">
          <div className="flex items-center gap-2.5 rounded-full border border-[#E5B973]/35 bg-black/70 px-3.5 py-1.5 font-mono text-[11px] backdrop-blur-xl shadow-xl">
            <span className="font-bold text-[#E5B973]">{hoveredSeat.seatId}</span>
            <span className="text-white/50">·</span>
            <span className="text-white/85">{CINEMA_CONFIG.tierLabels[hoveredSeat.tier]}</span>
            <span className="text-white/50">·</span>
            <span className="text-emerald-300">Score {hoveredSeat.metrics.score}</span>
            <span className="text-white/50">·</span>
            <span className="text-white/80">{formatCurrency(hoveredSeat.price)}</span>
          </div>
        </div>
      )}

      {/* Top Frosted Floating Bar */}
      <TopBar
        showtime={showtime}
        onSelectShowtime={setShowtime}
        viewMode={viewMode}
        canEnterSeatView={Boolean(selectedSeat)}
        onToggleViewMode={handleToggleViewMode}
        heatmapEnabled={heatmapEnabled}
        onToggleHeatmap={() => setHeatmapEnabled((v) => !v)}
        lightingMode={lightingMode}
        onToggleLighting={() =>
          setLightingMode((m) => (m === 'dim' ? 'house' : 'dim'))
        }
      />

      {/* Collapsible 2D Mini-Map Drawer (Desktop) / Bottom Sheet (Mobile) */}
      <MiniMapDrawer
        seats={seats}
        selectedSeatId={selectedSeatId}
        hoveredSeatId={hoveredSeatId}
        heatmapEnabled={heatmapEnabled}
        isOpen={miniMapOpen}
        hasSelectedSeat={Boolean(selectedSeat)}
        onToggleOpen={() => setMiniMapOpen((v) => !v)}
        onClose={() => setMiniMapOpen(false)}
        onSelectSeat={handleSelectSeat}
        onHoverSeat={setHoveredSeatId}
      />

      {/* Bottom Seat Telemetry & Booking Handoff Bar */}
      <SeatTelemetryBar
        seat={selectedSeat}
        viewMode={viewMode}
        onBackToOverview={() => setViewMode('overview')}
        onEnterSeatView={() => setViewMode('seat')}
        onOpenSeatMap={() => setMiniMapOpen(true)}
        onContinueBooking={handleContinueBooking}
      />

      {/* Demo Mode Vista Booking Handoff Preview Modal */}
      {bookingModalOpen && selectedSeat && (
        <VistaHandoffModal
          seat={selectedSeat}
          showtime={showtime}
          onClose={() => setBookingModalOpen(false)}
        />
      )}

      {/* Frosted Loading Overlay */}
      <LoadingOverlay ready={seatsReady} />
    </main>
  );
}

export default App;
