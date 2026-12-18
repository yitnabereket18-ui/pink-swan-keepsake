import { useEffect, useRef } from 'react';

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  rotation: number;
  rotationSpeed: number;
  color: string;
  isStar: boolean;
}

const SPARKLE_COLORS = ['#F472B6', '#FBCFE8', '#FB7185', '#BE185D', '#FDE68A'];

function drawHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rotation: number,
  alpha: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.fillStyle = color;

  const s = size * 0.5;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.65);
  ctx.bezierCurveTo(-s * 1.15, -s * 0.15, -s * 0.85, -s * 1.1, 0, -s * 0.45);
  ctx.bezierCurveTo(s * 0.85, -s * 1.1, s * 1.15, -s * 0.15, 0, s * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTinyStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rotation: number,
  alpha: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.fillStyle = color;

  const outer = size * 0.45;
  const inner = size * 0.15;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
    ctx.lineTo(Math.cos(a + Math.PI / 4) * inner, Math.sin(a + Math.PI / 4) * inner);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function CursorSparkleTrail() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const particles: SparkleParticle[] = [];
    let rafId: number | null = null;
    let lastSpawnTime = 0;
    let lastX = -100;
    let lastY = -100;

    const renderFrame = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy -= 0.015;
        p.rotation += p.rotationSpeed;
        p.alpha -= p.decay;

        if (p.alpha <= 0.02) {
          particles.splice(i, 1);
          continue;
        }

        if (p.isStar) {
          drawTinyStar(ctx, p.x, p.y, p.size, p.rotation, p.alpha, p.color);
        } else {
          drawHeart(ctx, p.x, p.y, p.size, p.rotation, p.alpha, p.color);
        }
      }

      if (particles.length > 0) {
        rafId = window.requestAnimationFrame(renderFrame);
      } else {
        rafId = null;
      }
    };

    const spawnAt = (x: number, y: number) => {
      const now = performance.now();
      const dx = x - lastX;
      const dy = y - lastY;
      if (now - lastSpawnTime < 24 && dx * dx + dy * dy < 64) return;
      lastSpawnTime = now;
      lastX = x;
      lastY = y;

      const count = 2;
      for (let i = 0; i < count; i++) {
        if (particles.length > 90) particles.shift();
        const isStar = i === 1 && Math.random() > 0.45;
        particles.push({
          x: x + (Math.random() - 0.5) * 12,
          y: y + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 0.85,
          vy: -0.45 - Math.random() * 0.65,
          size: isStar ? 7 + Math.random() * 5 : 8 + Math.random() * 6,
          alpha: 0.85,
          decay: 0.018 + Math.random() * 0.012,
          rotation: (Math.random() - 0.5) * 0.7,
          rotationSpeed: (Math.random() - 0.5) * 0.04,
          color: SPARKLE_COLORS[Math.floor(Math.random() * SPARKLE_COLORS.length)],
          isStar,
        });
      }

      if (rafId === null) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      spawnAt(e.clientX, e.clientY);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-50"
      aria-hidden="true"
    />
  );
}
