'use client';

import { useEffect, useRef } from 'react';

interface DotNode {
  lane: number;
  t: number;
  speed: number;
  size: number;
  color: 'emerald' | 'blue' | 'indigo' | 'rose';
  phase: number;
  intensity: number;
}

const LANE_LABELS = ['+0s RAW', '+5s', '+15s ALPHA', '+60s SWING', 'BLOCK 99901', 'LP >$40K'];

function createGlowSprite(r: number, g: number, b: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const gctx = c.getContext('2d')!;
  const grad = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, `rgba(240, 253, 250, 0.95)`);
  grad.addColorStop(0.18, `rgba(${r}, ${g}, ${b}, 0.92)`);
  grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.38)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 64, 64);
  return c;
}

/**
 * High-performance Linear Insights isometric 3D signal field:
 * - Pre-rendered 64x64 offscreen glow sprites (zero per-frame gradient allocations)
 * - Auto-pauses via IntersectionObserver + visibilitychange when off-screen
 * - Respects prefers-reduced-motion
 */
export function InsightsFieldCanvas({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let alive = true;
    let visible = true;
    const mouse = { tx: 0, ty: 0, x: 0, y: 0 };

    const sprites: Record<DotNode['color'], HTMLCanvasElement> = {
      emerald: createGlowSprite(34, 211, 128),
      blue: createGlowSprite(59, 130, 246),
      indigo: createGlowSprite(129, 140, 248),
      rose: createGlowSprite(244, 63, 94),
    };

    const dotCount = window.innerWidth < 768 ? 85 : 155;
    const dots: DotNode[] = [];
    for (let i = 0; i < dotCount; i++) {
      const lane = i % 6;
      const r = Math.sin(i * 12.9898) * 43758.5453;
      const frac = r - Math.floor(r);
      const color: DotNode['color'] =
        lane <= 2
          ? frac > 0.14
            ? 'emerald'
            : 'rose'
          : lane === 3
            ? frac > 0.35
              ? 'emerald'
              : 'blue'
            : frac > 0.25
              ? 'blue'
              : 'indigo';

      dots.push({
        lane,
        t: frac,
        speed: 0.012 + (i % 7) * 0.0022,
        size: 2.2 + (i % 5) * 1.15,
        color,
        phase: frac * Math.PI * 2,
        intensity: 0.48 + (i % 4) * 0.17,
      });
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const onPointer = (e: PointerEvent) => {
      mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onPointer, { passive: true });

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
      },
      { threshold: 0.02 }
    );
    observer.observe(canvas);

    const start = performance.now();

    const draw = (now: number) => {
      if (!alive) return;
      if (!visible || document.hidden) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const elapsed = reducedMotion ? 1.5 : (now - start) * 0.001;
      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;

      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      // Single ambient radial glow
      const bgGrad = ctx.createRadialGradient(
        w * (0.48 + mouse.x * 0.04),
        h * (0.36 + mouse.y * 0.03),
        20,
        w * 0.5,
        h * 0.45,
        w * 0.7
      );
      bgGrad.addColorStop(0, 'rgba(34, 197, 94, 0.11)');
      bgGrad.addColorStop(0.38, 'rgba(59, 130, 246, 0.08)');
      bgGrad.addColorStop(1, 'rgba(5, 6, 9, 0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(w * 0.52 + mouse.x * -16, h * 0.44 + mouse.y * -10);
      ctx.rotate(-0.46 + mouse.x * 0.014);
      ctx.scale(1.18, 0.68);

      const gridW = Math.max(w * 1.15, 1180);
      const laneH = 74;
      const totalH = LANE_LABELS.length * laneH;

      ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      for (let l = 0; l <= LANE_LABELS.length; l++) {
        const y = -totalH / 2 + l * laneH;
        const focusDist = Math.abs(l - 2.5) / 3.5;
        ctx.strokeStyle = `rgba(255, 255, 255, ${Math.max(0.03, 0.11 - focusDist * 0.07)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-gridW / 2, y);
        ctx.lineTo(gridW / 2, y);
        ctx.stroke();

        if (l < LANE_LABELS.length) {
          ctx.fillStyle = `rgba(210, 222, 245, ${Math.max(0.14, 0.42 - focusDist * 0.24)})`;
          ctx.fillText(LANE_LABELS[l], -gridW * 0.28 + l * 135, y + laneH - 12);
        }
      }

      // Ultra-fast sprite blitting (zero per-frame gradient allocations)
      for (const d of dots) {
        const progress = (d.t + elapsed * d.speed) % 1;
        const x = (progress - 0.5) * gridW;
        const y = -totalH / 2 + (d.lane + 0.5) * laneH + Math.sin(d.phase + elapsed * 0.9) * 16;
        const distFromFocus = Math.min(
          1,
          Math.abs(y) / (totalH * 0.55) + (Math.abs(x) / (gridW * 0.85)) * 0.35
        );
        const pulse = 0.8 + 0.2 * Math.sin(elapsed * 2.1 + d.phase);
        const radius = d.size * (1 + distFromFocus * 1.6) * 3.4;
        ctx.globalAlpha = Math.max(0.08, Math.min(0.95, d.intensity * pulse * (1 - distFromFocus * 0.5)));
        ctx.drawImage(sprites[d.color], x - radius, y - radius, radius * 2, radius * 2);
      }

      ctx.globalAlpha = 1;
      ctx.restore();

      const fade = ctx.createLinearGradient(0, h * 0.54, 0, h);
      fade.addColorStop(0, 'rgba(5, 6, 9, 0)');
      fade.addColorStop(0.76, 'rgba(5, 6, 9, 0.88)');
      fade.addColorStop(1, 'rgba(5, 6, 9, 1)');
      ctx.fillStyle = fade;
      ctx.fillRect(0, h * 0.54, w, h * 0.46);

      if (!reducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
