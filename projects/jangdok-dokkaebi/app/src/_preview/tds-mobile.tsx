// 미리보기(토스 밖) 전용 대체품: @toss/tds-mobile 은 토스 도메인에서만 실행되므로 링크 미리보기에서만 이것으로 바꾼다.
import type { ReactNode, ButtonHTMLAttributes } from 'react';
export const TDSMobileProvider = ({ children }: { children: ReactNode; [k: string]: unknown }) => <>{children}</>;
export const useAppearance = () => ({ colorScheme: (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') as 'dark' | 'light' });
type P = ButtonHTMLAttributes<HTMLButtonElement> & { display?: string; size?: string; color?: string; variant?: string };
export const Button = ({ display, size, color, variant, style, ...rest }: P) => (
  <button {...rest} style={{ width: display === 'block' ? '100%' : undefined, padding: size === 'xlarge' ? '18px' : '14px', fontSize: size === 'xlarge' ? 18 : 16, fontWeight: 700, border: 0, borderRadius: 14, background: variant === 'weak' ? '#e8f3ff' : '#3182f6', color: variant === 'weak' ? '#1b64da' : '#fff', opacity: rest.disabled ? 0.5 : 1, cursor: 'pointer', ...style }} />
);
