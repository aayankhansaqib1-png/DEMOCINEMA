import { useProgress } from '@react-three/drei';
import { CINEMA_CONFIG } from '../config/cinemaConfig';

interface LoadingOverlayProps {
  ready: boolean;
}

export function LoadingOverlay({ ready }: LoadingOverlayProps) {
  const { progress } = useProgress();
  const pct = Math.round(ready ? 100 : Math.min(99, progress));

  if (ready) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#08090D]/90 backdrop-blur-2xl transition-opacity duration-500">
      <div className="flex w-72 flex-col items-center rounded-3xl border border-white/10 bg-black/60 p-7 text-center shadow-2xl">
        <div className="mb-3 flex items-center gap-2">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#E5B973] shadow-[0_0_12px_#E5B973]" />
          <span className="font-mono text-xs font-semibold tracking-[0.26em] text-white">
            {CINEMA_CONFIG.wordmark}
          </span>
        </div>
        <p className="text-xs text-white/60">{CINEMA_CONFIG.hallLabel}</p>

        <div className="mt-5 h-1 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-[#E5B973] transition-all duration-200"
            style={{ width: `${Math.max(8, pct)}%` }}
          />
        </div>

        <div className="mt-2.5 font-mono text-[10px] tracking-[0.18em] text-white/45">
          LOADING 3D AUDITORIUM · {pct}%
        </div>
      </div>
    </div>
  );
}
