import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { TDSMobileProvider } from '@toss/tds-mobile';
import { TDSMobileAITProvider } from '@toss/tds-mobile-ait';
import './index.css';
import App from './App.tsx';
import { inToss } from './lib/toss';
import tdsLight from '@toss/tds-colors/colors.light.css?inline';
import tdsDark from '@toss/tds-colors/colors.dark.css?inline';

// 토스 밖(웹 미리보기)에서는 TDS 색 변수(--adaptive*)가 없어 버튼·스위치가 투명하게 보인다.
// 그래서 토스 밖에서만 TDS 색표를 넣는다(어두운 색표는 [data-theme='dark']일 때만).
if (!inToss()) {
  const style = document.createElement('style');
  style.textContent = `${tdsLight}\n${tdsDark.replace(/:root/g, ":root[data-theme='dark']")}`;
  document.head.prepend(style);
}

// 토스 안에서는 토스 전용 Provider, 토스 밖 미리보기에서는 기본 Provider(토스 브릿지가 없어 생기는 오류를 피한다)
const wrap = (children: ReactNode) => {
  if (inToss()) return <TDSMobileAITProvider>{children}</TDSMobileAITProvider>;
  const ua = navigator.userAgent;
  const dark = !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return <TDSMobileProvider userAgent={{ fontA11y: undefined, fontScale: undefined, isAndroid: /Android/.test(ua), isIOS: /iPhone|iPad/.test(ua), colorPreference: dark ? 'dark' : 'light' }}>{children}</TDSMobileProvider>;
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>{wrap(<App />)}</StrictMode>,
);
