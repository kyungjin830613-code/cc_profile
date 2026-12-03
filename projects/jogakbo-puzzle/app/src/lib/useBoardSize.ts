// 화면 크기에 맞춘 보자기 판 크기(px)
import { useEffect, useState } from 'react';

/** 화면에 맞춘 판 크기(px). 위 머리줄·아래 조각 칸을 빼고 남는 만큼. */
export function useBoardSize(): number {
  const calc = () => {
    const cs = getComputedStyle(document.documentElement);
    const sa = (k: string) => parseFloat(cs.getPropertyValue(k)) || 0;
    const w = window.innerWidth - 24 - sa('--sa-left') - sa('--sa-right');
    const h = (window.innerHeight - sa('--sa-top') - sa('--sa-bottom') - 150) / 1.36;
    return Math.max(240, Math.floor(Math.min(w, h, 480)));
  };
  const [size, setSize] = useState(calc);
  useEffect(() => {
    const on = () => setSize(calc());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return size;
}
