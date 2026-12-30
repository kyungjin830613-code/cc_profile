// 휴대폰 '뒤로 가기'(토스 상단 뒤로 버튼·안드로이드 뒤로 키)를 앱 안 이전 화면으로 돌린다.
// 첫 화면이 아닐 때 기록(history)을 한 칸 쌓아 두고, 뒤로 가기가 오면 onBack을 부른다.
// onBack이 true를 돌려주면 아직 안쪽 화면이라는 뜻이라 한 칸을 다시 쌓는다.
import { useEffect, useRef } from 'react';

export function useBackNav(sub: boolean, onBack: () => boolean): void {
  const cb = useRef(onBack);
  useEffect(() => {
    cb.current = onBack;
  });
  const pushed = useRef(false);
  useEffect(() => {
    if (sub && !pushed.current) {
      window.history.pushState({ inApp: true }, '');
      pushed.current = true;
    } else if (!sub && pushed.current) {
      // 버튼으로 첫 화면에 돌아왔으면 쌓아 둔 한 칸을 치운다(이때 오는 popstate는 무시)
      pushed.current = false;
      window.history.back();
    }
  }, [sub]);
  useEffect(() => {
    const on = () => {
      if (!pushed.current) return;
      pushed.current = false;
      if (cb.current()) {
        window.history.pushState({ inApp: true }, '');
        pushed.current = true;
      }
    };
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
}
