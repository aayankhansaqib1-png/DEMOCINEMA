export type SeatTier = 'Standard' | 'VIP';

export interface CinemaConfig {
  brandName: string;
  wordmark: string;
  hallLabel: string;
  movieTitle: string;
  movieMeta: string;
  accentColor: string;
  currency: string;
  pricing: Record<SeatTier, number>;
  tierLabels: Record<SeatTier, string>;
  showtimes: string[];
  defaultShowtime: string;
  vistaBookingBaseUrl: string;
  demoMode: boolean;
  modelUrl: string;
  dracoPath: string;
  /** Screen_Main front-center apex in Three.js Y-up coordinates */
  screenCenter: [number, number, number];
  rows: readonly string[];
  vipRows: readonly string[];
  colsPerRow: number;
  occupiedSeatIds: readonly string[];
}

export const CINEMA_CONFIG: CinemaConfig = {
  brandName: 'Demo Cinema',
  wordmark: 'DEMO CINEMA',
  hallLabel: 'Hall 01 — Grand Atmos',
  movieTitle: 'SOLARIS DRIFT',
  movieMeta: '2.39:1 SCOPE · DOLBY ATMOS · 2H 18M',
  accentColor: '#E5B973',
  currency: 'PKR',
  pricing: {
    Standard: 1200,
    VIP: 2400,
  },
  tierLabels: {
    Standard: 'Standard',
    VIP: 'VIP Recliner',
  },
  showtimes: ['7:30 PM', '10:15 PM'],
  defaultShowtime: '7:30 PM',
  vistaBookingBaseUrl:
    'https://tickets.democinema.pk/vista/booking?hall=01&seat={seat_id}&tier={tier}&showtime={showtime}&currency={currency}&price={price}',
  demoMode: true,
  modelUrl: '/models/demo_cinema.glb',
  dracoPath: '/draco/',
  screenCenter: [0, 5.4, 2.5],
  rows: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'] as const,
  vipRows: ['H', 'I', 'J'] as const,
  colsPerRow: 16,
  // Realistic ~25% occupancy (40 of 160 seats) while keeping prime center Standard & VIP rows open
  occupiedSeatIds: [
    'A02', 'A03', 'A14',
    'B01', 'B05', 'B06', 'B15', 'B16',
    'C04', 'C05', 'C12', 'C13',
    'D02', 'D03', 'D06', 'D07', 'D14', 'D15',
    'E01', 'E04', 'E05', 'E13', 'E16',
    'F02', 'F03', 'F05', 'F12', 'F14',
    'G01', 'G02', 'G05', 'G13', 'G15',
    'H01', 'H02', 'H15',
    'I03', 'I14', 'I15',
    'J04', 'J13',
  ],
};

export function buildVistaBookingUrl(params: {
  seat_id: string;
  tier: SeatTier;
  showtime: string;
  price: number;
}): string {
  return CINEMA_CONFIG.vistaBookingBaseUrl
    .replace('{seat_id}', encodeURIComponent(params.seat_id))
    .replace('{tier}', encodeURIComponent(params.tier))
    .replace('{showtime}', encodeURIComponent(params.showtime))
    .replace('{currency}', encodeURIComponent(CINEMA_CONFIG.currency))
    .replace('{price}', encodeURIComponent(String(params.price)));
}

export function formatCurrency(amount: number): string {
  return `${CINEMA_CONFIG.currency} ${amount.toLocaleString('en-PK')}`;
}
