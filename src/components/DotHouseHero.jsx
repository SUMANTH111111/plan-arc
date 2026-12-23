import { useEffect, useRef } from 'react';

/**
 * Interactive canvas of blueprint-blue and slate dots forming a house silhouette.
 * Dots gently displace and spring back on mouse hover or touch.
 */
export function DotHouseHero({ compact = false }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 340;
    let height = compact ? 180 : 240;
    let dots = [];
    let animId = null;
    const pointer = { x: -9999, y: -9999, active: false };

    function isInsideHouse(nx, ny) {
      // Roof triangle: apex (0.5, 0.12), left eave (0.14, 0.44), right eave (0.86, 0.44)
      if (ny >= 0.12 && ny <= 0.44) {
        const progress = (ny - 0.12) / (0.44 - 0.12);
        const halfSpan = progress * 0.36;
        if (Math.abs(nx - 0.5) <= halfSpan) {
          return { inside: true, accent: true };
        }
      }
      // Main house body: x [0.22, 0.78], y [0.44, 0.88]
      if (nx >= 0.22 && nx <= 0.78 && ny >= 0.44 && ny <= 0.88) {
        // Cut out doorway for crisp architectural silhouette
        const inDoor = nx >= 0.44 && nx <= 0.56 && ny >= 0.65 && ny <= 0.88;
        // Cut out two windows
        const inLeftWin = nx >= 0.28 && nx <= 0.38 && ny >= 0.53 && ny <= 0.64;
        const inRightWin = nx >= 0.62 && nx <= 0.72 && ny >= 0.53 && ny <= 0.64;
        if (inDoor) return { inside: true, accent: true, soft: true };
        if (inLeftWin || inRightWin) return { inside: false };
        return { inside: true, accent: false };
      }
      // Ground blueprint baseline
      if (ny >= 0.88 && ny <= 0.92 && nx >= 0.12 && nx <= 0.88) {
        return { inside: true, accent: true, soft: true };
      }
      return { inside: false };
    }

    function buildDots() {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(260, Math.round(rect.width || 340));
      height = compact ? 190 : 240;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const gap = width < 420 ? 12 : 14;
      const nextDots = [];
      for (let y = gap / 2; y < height; y += gap) {
        for (let x = gap / 2; x < width; x += gap) {
          const nx = x / width;
          const ny = y / height;
          const info = isInsideHouse(nx, ny);
          if (info.inside) {
            nextDots.push({
              ox: x,
              oy: y,
              x,
              y,
              vx: 0,
              vy: 0,
              r: info.soft ? 1.8 : info.accent ? 2.6 : 2.3,
              color: info.soft
                ? 'rgba(27, 75, 143, 0.32)'
                : info.accent
                  ? '#1B4B8F'
                  : '#0F172A',
            });
          } else if ((Math.round(x / gap) + Math.round(y / gap)) % 5 === 0) {
            // Subtle sparse background blueprint grid dots
            nextDots.push({
              ox: x,
              oy: y,
              x,
              y,
              vx: 0,
              vy: 0,
              r: 1.1,
              color: 'rgba(27, 75, 143, 0.12)',
            });
          }
        }
      }
      dots = nextDots;
    }

    function drawFrame() {
      ctx.clearRect(0, 0, width, height);
      const influence = 68;
      for (let i = 0; i < dots.length; i += 1) {
        const d = dots[i];
        if (!prefersReducedMotion) {
          if (pointer.active) {
            const dx = d.x - pointer.x;
            const dy = d.y - pointer.y;
            const dist = Math.hypot(dx, dy);
            if (dist < influence && dist > 0.1) {
              const force = (1 - dist / influence) * 5.2;
              d.vx += (dx / dist) * force;
              d.vy += (dy / dist) * force;
            }
          }
          // Spring back to origin
          d.vx += (d.ox - d.x) * 0.12;
          d.vy += (d.oy - d.y) * 0.12;
          d.vx *= 0.78;
          d.vy *= 0.78;
          d.x += d.vx;
          d.y += d.vy;
        }

        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = d.color;
        ctx.fill();
      }
      if (!prefersReducedMotion) {
        animId = window.requestAnimationFrame(drawFrame);
      }
    }

    function updatePointer(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = clientX - rect.left;
      pointer.y = clientY - rect.top;
      pointer.active = true;
    }

    function clearPointer() {
      pointer.active = false;
    }

    const onMouseMove = (e) => updatePointer(e.clientX, e.clientY);
    const onTouchMove = (e) => {
      if (e.touches[0]) updatePointer(e.touches[0].clientX, e.touches[0].clientY);
    };
    const onResize = () => {
      buildDots();
      if (prefersReducedMotion) drawFrame();
    };

    buildDots();
    drawFrame();

    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mouseleave', clearPointer);
    canvas.addEventListener('touchstart', onTouchMove, { passive: true });
    canvas.addEventListener('touchmove', onTouchMove, { passive: true });
    canvas.addEventListener('touchend', clearPointer);
    window.addEventListener('resize', onResize);

    return () => {
      if (animId) window.cancelAnimationFrame(animId);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mouseleave', clearPointer);
      canvas.removeEventListener('touchstart', onTouchMove);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', clearPointer);
      window.removeEventListener('resize', onResize);
    };
  }, [compact]);

  return (
    <div className={`dot-house-wrap ${compact ? 'is-compact' : ''}`} aria-hidden="true">
      <canvas ref={canvasRef} className="dot-house-canvas" />
    </div>
  );
}
