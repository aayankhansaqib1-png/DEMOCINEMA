import * as THREE from 'three';
import { CINEMA_CONFIG, type SeatTier } from '../config/cinemaConfig';

export interface SeatSightlineMetrics {
  distance: number;         // meters to Screen_Main center
  horizontalAngle: number;  // degrees off-axis (0 = dead center)
  verticalNeckTilt: number; // degrees upward tilt to screen center
  score: number;            // 0..100 overall sightline quality score
  ratingLabel: 'Sweet Spot' | 'Great View' | 'Good View' | 'Angled / Close';
}

export interface SeatRecord {
  seatId: string;
  row: string;
  col: number;
  tier: SeatTier;
  occupied: boolean;
  price: number;
  seatPos: [number, number, number];
  eyePos: [number, number, number];
  metrics: SeatSightlineMetrics;
}

/**
 * Compute real 3D cinema viewing geometry metrics from an eye-level position
 * relative to Screen_Main center in Three.js Y-up coordinates.
 */
export function computeSightlineMetrics(
  eyePos: [number, number, number],
  tier: SeatTier,
  screenCenter: [number, number, number] = CINEMA_CONFIG.screenCenter,
): SeatSightlineMetrics {
  const dx = screenCenter[0] - eyePos[0];
  const dy = screenCenter[1] - eyePos[1];
  const dz = screenCenter[2] - eyePos[2];

  const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const horizDist = Math.sqrt(dx * dx + dz * dz);

  // Horizontal angle off screen center normal (+Z toward screen from negative-Z seats)
  const horizontalAngle = Math.abs((Math.atan2(dx, Math.abs(dz)) * 180) / Math.PI);
  // Upward vertical neck tilt angle in degrees
  const verticalNeckTilt = (Math.atan2(dy, Math.max(0.1, horizDist)) * 180) / Math.PI;

  // Ergonomic SMPTE / THX scoring for an 18m wide CinemaScope curved screen:
  // Ideal distance ~14.5m–17.5m (Rows E–H center)
  let distPenalty = 0;
  if (distance < 13.5) {
    distPenalty = Math.pow(13.5 - distance, 1.45) * 2.2;
  } else if (distance > 18.0) {
    distPenalty = Math.pow(distance - 18.0, 1.3) * 1.8;
  }

  // Horizontal off-axis penalty (0..8 deg virtually ideal, steeper past 20 deg)
  const horizPenalty = Math.max(0, horizontalAngle - 5) * 0.85;

  // Neck tilt penalty (SMPTE ideal <= 15 deg; steeper penalty above 16 deg)
  const tiltPenalty = Math.max(0, verticalNeckTilt - 13) * 1.45;

  const tierBonus = tier === 'VIP' ? 3 : 0;
  const rawScore = 100 - distPenalty - horizPenalty - tiltPenalty + tierBonus;
  const score = Math.round(Math.max(25, Math.min(99, rawScore)));

  let ratingLabel: SeatSightlineMetrics['ratingLabel'];
  if (score >= 88) ratingLabel = 'Sweet Spot';
  else if (score >= 76) ratingLabel = 'Great View';
  else if (score >= 62) ratingLabel = 'Good View';
  else ratingLabel = 'Angled / Close';

  return {
    distance: Number(distance.toFixed(1)),
    horizontalAngle: Number(horizontalAngle.toFixed(1)),
    verticalNeckTilt: Number(verticalNeckTilt.toFixed(1)),
    score,
    ratingLabel,
  };
}

const CORAL = new THREE.Color('#E85D6A');
const AMBER = new THREE.Color('#F5A623');
const EMERALD = new THREE.Color('#10B981');

/**
 * Smooth Emerald (sweet spot) -> Amber (good) -> Coral (steep/close/side) color mapping.
 */
export function getHeatmapThreeColor(score: number, out = new THREE.Color()): THREE.Color {
  const t = Math.max(0, Math.min(1, (score - 45) / 52)); // 45..97 mapped to 0..1
  if (t < 0.5) {
    out.lerpColors(CORAL, AMBER, t * 2);
  } else {
    out.lerpColors(AMBER, EMERALD, (t - 0.5) * 2);
  }
  return out;
}

export function getHeatmapHex(score: number): string {
  return `#${getHeatmapThreeColor(score).getHexString()}`;
}

export function parseSeatIdFromName(name: string): {
  seatId: string;
  row: string;
  col: number;
  tier: SeatTier;
} | null {
  const m = /^Seat_([A-J])(\d{2})$/i.exec(name);
  if (!m) return null;
  const row = m[1].toUpperCase();
  const col = parseInt(m[2], 10);
  const tier: SeatTier = CINEMA_CONFIG.vipRows.includes(row) ? 'VIP' : 'Standard';
  return { seatId: `${row}${String(col).padStart(2, '0')}`, row, col, tier };
}
