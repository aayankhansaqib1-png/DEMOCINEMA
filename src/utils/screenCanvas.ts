import * as THREE from 'three';

export interface AnimatedScreenController {
  texture: THREE.CanvasTexture;
  /** Advance animation frame and return dominant RGB color (0..1) for screen bounce light */
  update: (elapsed: number) => { r: number; g: number; b: number };
  dispose: () => void;
}

interface Palette {
  skyTop: [number, number, number];
  skyMid: [number, number, number];
  horizon: [number, number, number];
  flare: [number, number, number];
  bounce: [number, number, number];
}

const PALETTES: Palette[] = [
  // Deep twilight indigo + warm amber solar flare (Dune / Interstellar mood)
  {
    skyTop: [10, 14, 34],
    skyMid: [22, 38, 72],
    horizon: [232, 142, 68],
    flare: [255, 214, 152],
    bounce: [0.85, 0.58, 0.38],
  },
  // Atmospheric teal + cool anamorphic cyan (Blade Runner / Sci-Fi mood)
  {
    skyTop: [8, 22, 32],
    skyMid: [16, 58, 78],
    horizon: [78, 188, 210],
    flare: [185, 240, 255],
    bounce: [0.38, 0.72, 0.88],
  },
  // Golden-hour crimson nebula + champagne light
  {
    skyTop: [22, 12, 24],
    skyMid: [66, 28, 42],
    horizon: [235, 168, 92],
    flare: [255, 232, 184],
    bounce: [0.88, 0.62, 0.44],
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRGB(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function rgbCss(c: [number, number, number], alpha = 1): string {
  return `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${alpha})`;
}

/**
 * Generates an animated 2.39:1 CinemaScope canvas texture with smooth warm/cool
 * anamorphic trailer visuals, subtle scanlines, and live bounce-light color tracking.
 */
export function createAnimatedScreenTexture(): AnimatedScreenController {
  // 2.39:1 CinemaScope aspect ratio
  const W = 960;
  const H = 402;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Deterministic floating dust/starfield points
  const stars = Array.from({ length: 75 }, (_, i) => ({
    x: ((i * 197.3) % 1) * W,
    y: ((i * 83.7) % 1) * (H * 0.62),
    r: 0.7 + ((i * 13.1) % 1.4),
    speed: 4 + ((i * 29.3) % 10),
    phase: i * 0.9,
  }));

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  // glTF 2.0 stores UVs with top-left origin (V=0 at top, V=1 at bottom), matching Canvas2D directly.
  texture.flipY = false;

  // Screen_Main UVs run U:0 at -X (audience right) -> U:1 at +X (audience left).
  // Flip X via texture repeat/offset so widescreen motion graphics & title read left-to-right from seats.
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(-1, 1);
  texture.offset.set(1, 0);

  let lastDraw = -1;
  const bounceOut = { r: 0.75, g: 0.62, b: 0.48 };

  const update = (elapsed: number) => {
    // Cap canvas redraw to ~30fps for silky 60fps WebGL performance
    if (lastDraw >= 0 && elapsed - lastDraw < 0.032) {
      return bounceOut;
    }
    lastDraw = elapsed;

    // Cycle smoothly through 3 cinematic palettes every 24 seconds
    const cycle = (elapsed * 0.065) % PALETTES.length;
    const i0 = Math.floor(cycle);
    const i1 = (i0 + 1) % PALETTES.length;
    const frac = cycle - i0;
    const smoothT = frac * frac * (3 - 2 * frac);

    const p0 = PALETTES[i0];
    const p1 = PALETTES[i1];

    const skyTop = lerpRGB(p0.skyTop, p1.skyTop, smoothT);
    const skyMid = lerpRGB(p0.skyMid, p1.skyMid, smoothT);
    const horizon = lerpRGB(p0.horizon, p1.horizon, smoothT);
    const flare = lerpRGB(p0.flare, p1.flare, smoothT);
    const bounce = lerpRGB(p0.bounce, p1.bounce, smoothT);

    bounceOut.r = bounce[0];
    bounceOut.g = bounce[1];
    bounceOut.b = bounce[2];

    // 1. Atmospheric sky gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0.0, rgbCss(skyTop));
    bgGrad.addColorStop(0.48, rgbCss(skyMid));
    bgGrad.addColorStop(0.76, rgbCss(horizon, 0.92));
    bgGrad.addColorStop(1.0, 'rgb(8, 10, 16)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Drifting starfield / atmospheric dust
    for (const s of stars) {
      const sx = (s.x + elapsed * s.speed) % W;
      const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 1.4 + s.phase));
      ctx.fillStyle = `rgba(255, 250, 240, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Drifting celestial planet / eclipse disc
    const sunX = W * (0.5 + 0.16 * Math.sin(elapsed * 0.22));
    const sunY = H * (0.56 + 0.04 * Math.cos(elapsed * 0.31));
    const glowR = 230 + 20 * Math.sin(elapsed * 0.9);
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, glowR);
    sunGlow.addColorStop(0.0, rgbCss(flare, 0.95));
    sunGlow.addColorStop(0.28, rgbCss(horizon, 0.65));
    sunGlow.addColorStop(0.65, rgbCss(skyMid, 0.18));
    sunGlow.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, W, H);

    // Dark eclipse core with bright corona rim
    ctx.save();
    ctx.beginPath();
    ctx.arc(sunX, sunY, 54, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(7, 9, 15, 0.92)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = rgbCss(flare, 0.85);
    ctx.stroke();
    ctx.restore();

    // 4. Anamorphic horizontal lens flare streak
    const flareY = sunY + Math.sin(elapsed * 0.6) * 4;
    const streakGrad = ctx.createLinearGradient(0, flareY, W, flareY);
    streakGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
    streakGrad.addColorStop(0.25, rgbCss(flare, 0.18));
    streakGrad.addColorStop(0.5, rgbCss(flare, 0.68));
    streakGrad.addColorStop(0.75, rgbCss(flare, 0.18));
    streakGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = streakGrad;
    ctx.fillRect(0, flareY - 2, W, 4);

    // Secondary soft bokeh rings
    const bokehGrad = ctx.createLinearGradient(0, flareY - 14, 0, flareY + 14);
    bokehGrad.addColorStop(0, 'rgba(255,255,255,0)');
    bokehGrad.addColorStop(0.5, rgbCss(horizon, 0.16));
    bokehGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = bokehGrad;
    ctx.fillRect(0, flareY - 14, W, 28);

    // 5. Layered parallax cinema horizon mountains
    const drawRidge = (baseY: number, amp: number, freq: number, speed: number, color: string) => {
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 24) {
        const t = x * freq + elapsed * speed;
        const y = baseY - Math.sin(t) * amp - Math.cos(t * 2.1) * (amp * 0.42);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    drawRidge(H * 0.77, 26, 0.0085, 0.12, 'rgba(14, 18, 28, 0.78)');
    drawRidge(H * 0.86, 18, 0.013, 0.24, 'rgba(7, 9, 14, 0.94)');

    // 6. Subtle cinematic title card / preview badge
    const titleAlpha = 0.65 + 0.22 * Math.sin(elapsed * 0.7);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255, 250, 242, ${titleAlpha.toFixed(2)})`;
    ctx.font = '600 34px Inter, sans-serif';
    ctx.letterSpacing = '14px';
    ctx.fillText('SOLARIS DRIFT', W * 0.5, H * 0.34);

    ctx.fillStyle = `rgba(229, 185, 115, ${(titleAlpha * 0.85).toFixed(2)})`;
    ctx.font = '500 12px "JetBrains Mono", monospace';
    ctx.letterSpacing = '5px';
    ctx.fillText('EXPERIENCE IN GRAND ATMOS · 2.39:1 CINEMASCOPE', W * 0.5, H * 0.405);
    ctx.restore();

    // 7. Subtle scanlines & cinematic edge vignette
    ctx.fillStyle = 'rgba(0, 0, 0, 0.09)';
    for (let y = 0; y < H; y += 4) {
      ctx.fillRect(0, y, W, 1);
    }

    const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.26, W * 0.5, H * 0.5, W * 0.62);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    texture.needsUpdate = true;
    return bounceOut;
  };

  // Render initial frame immediately
  update(0);

  return {
    texture,
    update,
    dispose: () => {
      texture.dispose();
    },
  };
}
