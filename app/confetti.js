'use client';

import { useEffect, useImperativeHandle, useRef } from 'react';

const COLORS = ['#338ced', '#e76624', '#00a888', '#f5c542', '#e24d8b', '#3ddc84', '#9887ef'];

export default function Confetti({ ref }) {
  const canvasRef = useRef(null);
  const parts = useRef([]);
  const raf = useRef(0);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  useImperativeHandle(
    ref,
    () => ({
      fire() {
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const dpr = window.devicePixelRatio || 1;
        const w = window.innerWidth;
        const h = window.innerHeight;
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        for (let i = 0; i < 180; i++) {
          const fromLeft = i % 2 === 0;
          parts.current.push({
            x: fromLeft ? -10 : w + 10,
            y: h * (0.55 + Math.random() * 0.3),
            vx: (fromLeft ? 1 : -1) * (4 + Math.random() * 9),
            vy: -(9 + Math.random() * 10),
            size: 6 + Math.random() * 6,
            rot: Math.random() * Math.PI,
            vr: (Math.random() - 0.5) * 0.3,
            color: COLORS[i % COLORS.length],
            life: 0,
          });
        }

        cancelAnimationFrame(raf.current);
        const tick = () => {
          ctx.clearRect(0, 0, w, h);
          parts.current = parts.current.filter((p) => p.y < h + 30 && p.life < 400);
          for (const p of parts.current) {
            p.life++;
            p.vy += 0.32;
            p.vx *= 0.985;
            p.x += p.vx;
            p.y += p.vy;
            p.rot += p.vr;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
            ctx.restore();
          }
          if (parts.current.length) raf.current = requestAnimationFrame(tick);
          else ctx.clearRect(0, 0, w, h);
        };
        raf.current = requestAnimationFrame(tick);
      },
    }),
    []
  );

  return <canvas ref={canvasRef} className="confetti" aria-hidden="true" />;
}
