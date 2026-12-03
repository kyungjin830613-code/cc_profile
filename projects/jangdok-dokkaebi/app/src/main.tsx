import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { TDSMobileProvider } from '@toss/tds-mobile';
import { TDSMobileAITProvider } from '@toss/tds-mobile-ait';
import './index.css';
import App from './App.tsx';
import { inToss } from './lib/platform';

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
