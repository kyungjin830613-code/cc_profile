// 첫 화면·아이콘 그림: 밤 마당의 장독 3개, 도깨비불, 지붕에서 내려다보는 검댕이 둘, 청사초롱.
// 게임 속 그림 함수(render.ts)를 그대로 쓴다. 글자 없음.
import { useEffect, useRef } from 'react';
import { drawJar, drawLantern, drawSoot, drawWisp } from './render';

export function paintArt(ctx: CanvasRenderingContext2D, size: number, t: number, round = true) {
  const k = size / 300;
  ctx.save();
  ctx.clearRect(0, 0, size, size);
  if (round) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();
  }
  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, '#1b1a3e');
  g.addColorStop(1, '#4a4470');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  ctx.scale(k, k);
  // 달
  const mg = ctx.createRadialGradient(232, 70, 4, 232, 70, 70);
  mg.addColorStop(0, 'rgba(255,243,196,0.9)');
  mg.addColorStop(0.35, 'rgba(255,243,196,0.5)');
  mg.addColorStop(1, 'rgba(255,243,196,0)');
  ctx.fillStyle = mg;
  ctx.fillRect(150, 0, 160, 150);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(232, 70, 22, 0, Math.PI * 2);
  ctx.fill();
  // 지붕 처마
  ctx.fillStyle = '#16142f';
  ctx.beginPath();
  ctx.moveTo(-10, -10);
  ctx.lineTo(196, -10);
  ctx.lineTo(196, 6);
  ctx.quadraticCurveTo(120, 66, -10, 44);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8f93c9';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(196, 6);
  ctx.quadraticCurveTo(120, 66, -10, 44);
  ctx.stroke();
  // 받침돌
  ctx.fillStyle = '#5d5a82';
  ctx.beginPath();
  ctx.ellipse(150, 262, 128, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#77749e';
  ctx.beginPath();
  ctx.ellipse(150, 252, 118, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  drawJar(ctx, 150, 200, 50, 0);
  drawJar(ctx, 78, 228, 32, 0);
  drawJar(ctx, 222, 228, 32, 0);
  drawLantern(ctx, 40, 150, t);
  // 검댕이 둘(처마 끝에서 빼꼼)
  drawSoot(ctx, { x: 46, y: 70, r: 16, kind: 'soot', wob: t * 4, flash: 0 }, 100, 120);
  drawSoot(ctx, { x: 110, y: 84, r: 11, kind: 'bean', wob: t * 6 + 1, flash: 0 }, 40, 120);
  drawWisp(ctx, 196, 128, 24, t, -0.4);
  ctx.restore();
}

export function TitleArt({ size = 200 }: { size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = c.height = Math.round(size * dpr);
    const ctx = c.getContext('2d')!;
    let raf = 0;
    const loop = (ts: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintArt(ctx, size, ts / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [size]);
  return <canvas ref={ref} className="title-art" style={{ width: size, height: size }} aria-hidden />;
}
