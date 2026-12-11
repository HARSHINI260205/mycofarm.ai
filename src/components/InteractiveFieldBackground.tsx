import React, { useEffect, useRef } from 'react';
import { GeometryFamily } from '../engine/types';

interface InteractiveFieldBackgroundProps {
  geometryFamily: GeometryFamily;
  cellSizeMm: number;
  isLighterWarm?: boolean;
}

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
}

interface AcousticRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  bornAt: number;
}

function evalSurfaceField2D(
  x: number,
  y: number,
  t: number,
  family: GeometryFamily,
  scale: number
): number {
  const kx = x * scale;
  const ky = y * scale;
  const kz = t * 0.45;
  if (family === 'schwarz_p') {
    return (Math.cos(kx) + Math.cos(ky) + Math.cos(kz)) / 3;
  }
  if (family === 'diamond') {
    return (
      (Math.sin(kx) * Math.sin(ky) * Math.sin(kz) +
        Math.sin(kx) * Math.cos(ky) * Math.cos(kz) +
        Math.cos(kx) * Math.sin(ky) * Math.cos(kz) +
        Math.cos(kx) * Math.cos(ky) * Math.sin(kz)) /
      1.5
    );
  }
  // Gyroid
  return (
    (Math.sin(kx) * Math.cos(ky) +
      Math.sin(ky) * Math.cos(kz) +
      Math.sin(kz) * Math.cos(kx)) /
    1.5
  );
}

export const InteractiveFieldBackground: React.FC<InteractiveFieldBackgroundProps> = ({
  geometryFamily,
  cellSizeMm,
  isLighterWarm = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const configRef = useRef({ geometryFamily, cellSizeMm, isLighterWarm });
  configRef.current = { geometryFamily, cellSizeMm, isLighterWarm };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const pointer = {
      x: width * 0.62,
      y: height * 0.36,
      targetX: width * 0.62,
      targetY: height * 0.36,
      active: false,
    };

    const ripples: AcousticRipple[] = [];
    const motes: DustMote[] = [];

    const seedMotes = () => {
      motes.length = 0;
      const count = Math.max(26, Math.min(54, Math.floor((width * height) / 28000)));
      for (let i = 0; i < count; i++) {
        motes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.22,
          vy: -0.06 - Math.random() * 0.16,
          radius: 0.9 + Math.random() * 1.4,
          alpha: 0.1 + Math.random() * 0.18,
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedMotes();
    };

    resize();

    const onPointerMove = (e: PointerEvent) => {
      pointer.targetX = e.clientX;
      pointer.targetY = e.clientY;
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (prefersReducedMotion) return;
      ripples.push({
        x: e.clientX,
        y: e.clientY,
        radius: 6,
        maxRadius: Math.min(440, Math.max(220, Math.min(width, height) * 0.42)),
        alpha: 0.34,
        bornAt: performance.now(),
      });
      if (ripples.length > 6) {
        ripples.shift();
      }
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    let rafId = 0;
    const startTime = performance.now();

    const drawFrame = (now: number) => {
      if (document.hidden && !prefersReducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }

      const elapsed = prefersReducedMotion ? 0 : (now - startTime) * 0.001;
      const { geometryFamily: fam, cellSizeMm: cellMm, isLighterWarm: warm } = configRef.current;
      const kScale = 0.036 * (22 / Math.max(12, Math.min(36, cellMm)));

      // Smooth pointer inertia
      pointer.x += (pointer.targetX - pointer.x) * 0.12;
      pointer.y += (pointer.targetY - pointer.y) * 0.12;

      ctx.clearRect(0, 0, width, height);

      // 1. Subtle worklamp / cursor warmth aura
      const auraRadius = warm ? 340 : 280;
      const auraAlpha = pointer.active ? (warm ? 0.11 : 0.075) : 0.04;
      const auraGrad = ctx.createRadialGradient(
        pointer.x,
        pointer.y,
        0,
        pointer.x,
        pointer.y,
        auraRadius
      );
      auraGrad.addColorStop(0, `rgba(201, 138, 58, ${auraAlpha})`);
      auraGrad.addColorStop(0.55, `rgba(212, 255, 56, ${auraAlpha * 0.22})`);
      auraGrad.addColorStop(1, 'rgba(245, 244, 240, 0)');
      ctx.fillStyle = auraGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Update & prune acoustic click ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.radius += 4.6;
        const progress = rp.radius / rp.maxRadius;
        rp.alpha = Math.max(0, 0.28 * (1 - progress) * (1 - progress));
        if (rp.radius >= rp.maxRadius) {
          ripples.splice(i, 1);
        }
      }

      // 3. Reactive TPMS lattice & iso-contour micro-vectors
      const step = 46;
      const cols = Math.ceil(width / step) + 1;
      const rows = Math.ceil(height / step) + 1;
      const influenceRadius = 250;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const baseX = c * step;
          const baseY = r * step;

          const dx = baseX - pointer.x;
          const dy = baseY - pointer.y;
          const dist = Math.hypot(dx, dy);
          const prox = dist < influenceRadius ? 1 - dist / influenceRadius : 0;

          // Acoustic ripple displacement
          let rippleOffset = 0;
          let rippleBoost = 0;
          for (let i = 0; i < ripples.length; i++) {
            const rp = ripples[i];
            const rd = Math.hypot(baseX - rp.x, baseY - rp.y);
            const band = Math.abs(rd - rp.radius);
            if (band < 48) {
              const wave = Math.cos((band / 48) * Math.PI * 0.5) * (rp.alpha / 0.28);
              rippleOffset += wave * 5.5;
              rippleBoost += wave * 0.25;
            }
          }

          const fieldVal = evalSurfaceField2D(baseX, baseY, elapsed, fam, kScale);
          const nearIso = Math.max(0, 1 - Math.abs(fieldVal) / 0.26);

          // Gentle pointer push + ripple wave
          const push = prox * 7 + rippleOffset;
          const invDist = dist > 0.001 ? 1 / dist : 0;
          const px = baseX + dx * invDist * push;
          const py = baseY + dy * invDist * push;

          const baseNodeAlpha = 0.055 + nearIso * 0.045 + prox * 0.16 + rippleBoost;
          if (baseNodeAlpha > 0.03) {
            // Draw micro architectural crosshair or TPMS tangent tick near cursor
            if (prox > 0.08 || rippleBoost > 0.05) {
              const angle = fieldVal * Math.PI + elapsed * 0.25;
              const tickLen = 3.5 + prox * 6.5 + nearIso * 3;
              const tx = Math.cos(angle) * tickLen;
              const ty = Math.sin(angle) * tickLen;

              ctx.strokeStyle =
                nearIso > 0.45 && prox > 0.25
                  ? `rgba(201, 138, 58, ${Math.min(0.46, baseNodeAlpha * 1.45)})`
                  : `rgba(20, 20, 20, ${Math.min(0.32, baseNodeAlpha)})`;
              ctx.lineWidth = prox > 0.35 ? 1.15 : 0.85;
              ctx.beginPath();
              ctx.moveTo(px - tx, py - ty);
              ctx.lineTo(px + tx, py + ty);
              ctx.stroke();
            } else {
              // Quiet ambient crosshair dot across the architectural plaster grid
              ctx.fillStyle = `rgba(20, 20, 20, ${Math.min(0.14, baseNodeAlpha)})`;
              ctx.fillRect(px - 0.75, py - 0.75, 1.5, 1.5);
            }
          }
        }
      }

      // 4. Drifting plaster/hyphae motes & filament web inside cursor field
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        if (!prefersReducedMotion) {
          m.x += m.vx + Math.sin(elapsed * 0.6 + m.phase) * 0.12;
          m.y += m.vy;
          if (m.y < -12) m.y = height + 12;
          if (m.x < -12) m.x = width + 12;
          if (m.x > width + 12) m.x = -12;
        }

        const dx = pointer.x - m.x;
        const dy = pointer.y - m.y;
        const dist = Math.hypot(dx, dy);
        const near = dist < 210 ? 1 - dist / 210 : 0;

        if (near > 0.05) {
          // Subtle filament tether toward nearby motes inside cursor aura
          for (let j = i + 1; j < motes.length; j++) {
            const m2 = motes[j];
            const d2 = Math.hypot(m.x - m2.x, m.y - m2.y);
            if (d2 < 115) {
              const linkAlpha = near * (1 - d2 / 115) * 0.14;
              ctx.strokeStyle = `rgba(20, 20, 20, ${linkAlpha})`;
              ctx.lineWidth = 0.75;
              ctx.beginPath();
              ctx.moveTo(m.x, m.y);
              ctx.lineTo(m2.x, m2.y);
              ctx.stroke();
            }
          }
        }

        ctx.fillStyle =
          near > 0.3
            ? `rgba(201, 138, 58, ${Math.min(0.38, m.alpha + near * 0.2)})`
            : `rgba(20, 20, 20, ${m.alpha * 0.75})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius + near * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Render expanding acoustic wavefront rings
      for (let i = 0; i < ripples.length; i++) {
        const rp = ripples[i];
        ctx.strokeStyle = `rgba(20, 20, 20, ${rp.alpha * 0.65})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        ctx.stroke();

        if (rp.radius > 28) {
          ctx.strokeStyle = `rgba(201, 138, 58, ${rp.alpha * 0.55})`;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.radius - 16, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    if (prefersReducedMotion) {
      drawFrame(performance.now());
    } else {
      rafId = requestAnimationFrame(drawFrame);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none"
    />
  );
};
