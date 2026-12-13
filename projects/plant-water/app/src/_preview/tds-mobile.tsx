// 미리보기(토스 밖) 전용 대체품: 링크 미리보기 빌드(vite.preview.config.ts)에서만 @toss/tds-mobile 대신 쓴다.
// 이 앱이 쓰는 컴포넌트만 같은 이름·같은 props로 흉내 낸다. 실제 앱 번들(npm run build / build:toss)에는 들어가지 않는다.
import type { ButtonHTMLAttributes, CSSProperties, InputHTMLAttributes, ReactNode } from 'react';

export const TDSMobileProvider = ({ children }: { children: ReactNode; [k: string]: unknown }) => <>{children}</>;
export const useAppearance = () => ({ colorScheme: (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') as 'dark' | 'light' });

type BP = ButtonHTMLAttributes<HTMLButtonElement> & { display?: string; size?: string; color?: string; variant?: string };
export const Button = ({ display, size, color: _c, variant, style, ...rest }: BP) => {
  const pad = size === 'xlarge' ? '17px 16px' : size === 'large' ? '14px 16px' : '10px 14px';
  const vars = { '--button-background-color': variant === 'weak' ? '#e8f3ff' : '#3182f6', '--button-color': variant === 'weak' ? '#1b64da' : '#ffffff' } as CSSProperties;
  return (
    <button
      {...rest}
      className={`tds-mobile-button ${rest.className ?? ''}`}
      style={{ ...vars, background: 'var(--button-background-color)', color: 'var(--button-color)', width: display === 'block' ? '100%' : undefined, padding: pad, fontSize: size === 'xlarge' ? 17 : 15, fontWeight: 700, border: 0, borderRadius: 14, opacity: rest.disabled ? 0.5 : 1, cursor: 'pointer', ...style }}
    />
  );
};

type TFP = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & { variant?: string; label?: string; labelOption?: string };
export const TextField = ({ variant: _v, label, labelOption: _l, style, ...rest }: TFP) => (
  <label style={{ display: 'grid', gap: 6, padding: '0 20px', fontSize: 14, fontWeight: 600, color: 'var(--sub2)', minWidth: 0 }}>
    {label}
    <input {...rest} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', minHeight: 48, padding: '10px 14px', borderRadius: 12, border: '1.5px solid var(--line)', background: 'var(--card)', color: 'var(--ink)', fontSize: 16, fontFamily: 'inherit', ...style }} />
  </label>
);
