"use client";

import React, { useEffect, useRef } from "react";

/**
 * Playful, high-craft animated mathematical canvas screensaver inspired by
 * the user's warm Orange (#FFE3D1 / #FDC9A6 / #FD9647 / #D5661B) &
 * Lime (#F5FFD7 / #D2EA88 / #B9DB51 / #729508) brand palette:
 * - Organic flowing curved Voronoi/bezier ribbons (from the uploaded brand artwork)
 * - Gently morphing mathematical Lissajous curves & rose petals
 * - Interactive cursor-reactive geometric constellation mesh
 */
export function MathBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const mouse = { x: -9999, y: -9999 };

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    const handleMouseMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("mousemove", handleMouseMove);

    // Geometric constellation nodes
    const nodeCount = 26;
    const nodes = Array.from({ length: nodeCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: 2.5 + (i % 4),
      color: i % 2 === 0 ? "#D5661B" : "#729508",
    }));

    let t = 0;

    const render = () => {
      t += 0.006;
      ctx.clearRect(0, 0, width, height);

      const isDark = document.documentElement.classList.contains("dark");

      // 1. Organic flowing brand ribbons (inspired by uploaded artwork)
      ctx.save();
      ctx.lineWidth = isDark ? 2.2 : 3.2;
      ctx.strokeStyle = isDark ? "rgba(253, 201, 166, 0.12)" : "rgba(253, 201, 166, 0.58)";
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        const baseY = height * (0.22 + i * 0.3);
        ctx.moveTo(-40, baseY);
        for (let x = 0; x <= width + 80; x += 60) {
          const y =
            baseY +
            Math.sin(x * 0.0032 + t * (1 + i * 0.25) + i * 2) * 58 +
            Math.cos(x * 0.0018 - t * 0.7) * 28;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Secondary Lime organic ribbon
      ctx.strokeStyle = isDark ? "rgba(185, 219, 81, 0.12)" : "rgba(185, 219, 81, 0.45)";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let x = 0; x <= width + 60; x += 50) {
        const y = height * 0.72 + Math.sin(x * 0.004 - t * 1.1) * 46;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // 2. Parametric Mathematical Rose / Lissajous curves in corners
      const drawLissajous = (cx: number, cy: number, rx: number, ry: number, a: number, b: number, stroke: string) => {
        ctx.save();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let th = 0; th <= Math.PI * 2 + 0.05; th += 0.04) {
          const x = cx + Math.sin(a * th + t * 0.9) * rx;
          const y = cy + Math.sin(b * th) * ry;
          if (th === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      };

      drawLissajous(
        width - 150,
        150,
        105,
        105,
        3,
        2,
        isDark ? "rgba(253, 150, 71, 0.16)" : "rgba(213, 102, 27, 0.14)"
      );
      drawLissajous(
        width * 0.36,
        height - 130,
        90,
        70,
        4,
        3,
        isDark ? "rgba(185, 219, 81, 0.15)" : "rgba(114, 149, 8, 0.14)"
      );

      // 3. Interactive geometric constellation nodes & connecting edges
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > width) n.vx *= -1;
        if (n.y < 0 || n.y > height) n.vy *= -1;

        // Gentle cursor attraction
        const dxm = mouse.x - n.x;
        const dym = mouse.y - n.y;
        const dm = Math.hypot(dxm, dym);
        if (dm < 170 && dm > 1) {
          n.x += (dxm / dm) * 0.45;
          n.y += (dym / dm) * 0.45;
        }

        for (let j = i + 1; j < nodes.length; j++) {
          const m = nodes[j];
          const d = Math.hypot(n.x - m.x, n.y - m.y);
          if (d < 155) {
            const alpha = (1 - d / 155) * (isDark ? 0.16 : 0.18);
            ctx.strokeStyle =
              i % 2 === 0
                ? `rgba(213, 102, 27, ${alpha})`
                : `rgba(114, 149, 8, ${alpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, m.y);
            ctx.stroke();
          }
        }

        ctx.fillStyle = n.color;
        ctx.globalAlpha = isDark ? 0.3 : 0.25;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("mousemove", handleMouseMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-0"
      aria-hidden="true"
    />
  );
}
