import { Eye, Flame, LayoutGrid, Lightbulb, Moon, Sparkles } from 'lucide-react';
import { CINEMA_CONFIG } from '../config/cinemaConfig';
import type { LightingMode, ViewMode } from './AuditoriumScene';

interface TopBarProps {
  showtime: string;
  onSelectShowtime: (st: string) => void;
  viewMode: ViewMode;
  canEnterSeatView: boolean;
  onToggleViewMode: (mode: ViewMode) => void;
  heatmapEnabled: boolean;
  onToggleHeatmap: () => void;
  lightingMode: LightingMode;
  onToggleLighting: () => void;
}

export function TopBar({
  showtime,
  onSelectShowtime,
  viewMode,
  canEnterSeatView,
  onToggleViewMode,
  heatmapEnabled,
  onToggleHeatmap,
  lightingMode,
  onToggleLighting,
}: TopBarProps) {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col gap-2 px-3 pb-2 pt-[max(0.65rem,env(safe-area-inset-top))] md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-3 md:p-5">
      {/* Row 1 (Mobile) / Left Group (Desktop): Wordmark + Hall & Showtime Selector */}
      <div className="pointer-events-auto flex items-center justify-between gap-2 md:justify-start md:gap-3">
        <div className="flex shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-black/60 px-3 py-1.5 backdrop-blur-xl shadow-2xl shadow-black/40 md:gap-2.5 md:rounded-2xl md:px-3.5 md:py-2">
          <span
            className="h-2 w-2 rounded-full shadow-[0_0_10px_#E5B973]"
            style={{ backgroundColor: CINEMA_CONFIG.accentColor }}
          />
          <span className="font-mono text-[11px] font-semibold tracking-[0.2em] text-white md:text-sm md:tracking-[0.22em]">
            {CINEMA_CONFIG.wordmark}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-black/60 px-1.5 py-1 backdrop-blur-xl shadow-2xl shadow-black/40 md:rounded-2xl md:px-3 md:py-1.5">
          <span className="hidden text-xs font-medium text-white/75 lg:inline">
            {CINEMA_CONFIG.hallLabel}
          </span>
          <span className="hidden h-3.5 w-px bg-white/15 lg:inline" />
          <div className="flex items-center gap-1">
            {CINEMA_CONFIG.showtimes.map((st) => {
              const active = st === showtime;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => onSelectShowtime(st)}
                  className={`cursor-pointer rounded-lg px-2 py-1 font-mono text-[10px] font-medium transition-all md:rounded-xl md:px-2.5 md:text-[11px] ${
                    active
                      ? 'bg-[#E5B973] text-[#090A0D] shadow-[0_0_14px_rgba(229,185,115,0.35)]'
                      : 'text-white/70 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {st}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 2 (Mobile scrollable pill strip) / Right Group (Desktop): Overview/Seat, Heatmap, Lights */}
      <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 md:gap-2 md:overflow-visible md:pb-0">
        {/* View Mode Segmented Pill */}
        <div className="flex shrink-0 items-center rounded-xl border border-white/10 bg-black/60 p-0.5 backdrop-blur-xl shadow-2xl shadow-black/40 md:rounded-2xl md:p-1">
          <button
            type="button"
            onClick={() => onToggleViewMode('overview')}
            className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-all md:rounded-xl md:text-xs ${
              viewMode === 'overview'
                ? 'bg-white/15 text-white'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
            <span>Overview</span>
          </button>
          <button
            type="button"
            disabled={!canEnterSeatView}
            onClick={() => onToggleViewMode('seat')}
            title={canEnterSeatView ? 'Switch to First-Person Seat View' : 'Select a seat first'}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-all md:rounded-xl md:text-xs ${
              viewMode === 'seat'
                ? 'bg-[#E5B973] text-[#090A0D]'
                : canEnterSeatView
                  ? 'cursor-pointer text-white/70 hover:text-white'
                  : 'cursor-not-allowed text-white/30'
            }`}
          >
            <Eye className="h-3.5 w-3.5 shrink-0" />
            <span>Seat</span>
          </button>
        </div>

        {/* Sightline Heatmap Toggle */}
        <button
          type="button"
          onClick={onToggleHeatmap}
          className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium backdrop-blur-xl shadow-2xl shadow-black/40 transition-all md:rounded-2xl md:px-3 md:py-2 md:text-xs ${
            heatmapEnabled
              ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
              : 'border-white/10 bg-black/60 text-white/75 hover:border-white/20 hover:text-white'
          }`}
          title="Toggle Sightline Quality Heatmap"
        >
          <Flame className={`h-3.5 w-3.5 shrink-0 ${heatmapEnabled ? 'text-emerald-300' : ''}`} />
          <span>Heatmap</span>
        </button>

        {/* Lighting Toggle: Trailer Dim vs House Lights */}
        <button
          type="button"
          onClick={onToggleLighting}
          className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium backdrop-blur-xl shadow-2xl shadow-black/40 transition-all md:rounded-2xl md:px-3 md:py-2 md:text-xs ${
            lightingMode === 'house'
              ? 'border-[#E5B973]/45 bg-[#E5B973]/20 text-[#F3D197]'
              : 'border-white/10 bg-black/60 text-white/75 hover:border-white/20 hover:text-white'
          }`}
          title="Toggle Trailer Dim / House Lights"
        >
          {lightingMode === 'house' ? (
            <>
              <Lightbulb className="h-3.5 w-3.5 shrink-0 text-[#E5B973]" />
              <span className="md:hidden">Lights</span>
              <span className="hidden md:inline">House Lights</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 shrink-0 text-white/75" />
              <span className="md:hidden">Lights</span>
              <span className="hidden md:inline">Trailer Dim</span>
            </>
          )}
        </button>
      </div>

      {/* Subtle Heatmap Legend Strip when Heatmap Active */}
      {heatmapEnabled && (
        <div className="pointer-events-auto flex w-full justify-start md:justify-end">
          <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-black/65 px-2.5 py-1 font-mono text-[9px] tracking-wider text-white/75 backdrop-blur-xl md:gap-3 md:px-3 md:py-1.5 md:text-[10px]">
            <Sparkles className="h-3 w-3 text-[#E5B973]" />
            <span className="hidden sm:inline">SIGHTLINE INDEX</span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Sweet Spot
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              Good
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-400" />
              Steep/Side
            </span>
          </div>
        </div>
      )}
    </header>
  );
}
