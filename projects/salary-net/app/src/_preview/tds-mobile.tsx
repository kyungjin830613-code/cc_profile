// 미리보기(토스 밖 링크) 전용 대체품: @toss/tds-mobile 은 토스 도메인에서만 실행되므로 링크 미리보기 빌드에서만 이것으로 바꾼다.
// 이 앱이 쓰는 Button·TextField·SegmentedControl·Switch·useAppearance만 흉내 낸다.
import { Children, isValidElement, type ButtonHTMLAttributes, type ChangeEvent, type InputHTMLAttributes, type ReactElement, type ReactNode } from 'react';

export const TDSMobileProvider = ({ children }: { children: ReactNode; [k: string]: unknown }) => <>{children}</>;
export const useAppearance = () => ({ colorScheme: (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') as 'dark' | 'light' });

type BP = ButtonHTMLAttributes<HTMLButtonElement> & { display?: string; size?: string; color?: string; variant?: string };
export const Button = ({ display, size, color, variant, style, ...rest }: BP) => {
  const weak = variant === 'weak';
  const dark = color === 'dark';
  const pad = size === 'small' ? '6px 12px' : size === 'medium' ? '10px 16px' : '15px 16px';
  return (
    <button
      {...rest}
      style={{
        width: display === 'block' ? '100%' : undefined,
        minHeight: size === 'small' ? 36 : 48,
        padding: pad,
        fontSize: size === 'small' ? 14 : 16,
        fontWeight: 700,
        border: 0,
        borderRadius: size === 'small' ? 8 : 14,
        background: weak ? (dark ? 'rgba(2,32,71,0.05)' : '#e8f3ff') : '#3182f6',
        color: weak ? (dark ? '#4e5968' : '#1b64da') : '#fff',
        opacity: rest.disabled ? 0.4 : 1,
        cursor: 'pointer',
        ...style,
      }}
    />
  );
};

type TP = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & { variant?: string; label?: string; labelOption?: string; suffix?: string; help?: ReactNode; onChange?: (e: ChangeEvent<HTMLInputElement>) => void };
export const TextField = ({ label, suffix, help, variant: _v, labelOption: _l, ...rest }: TP) => (
  <label style={{ display: 'grid', gap: 6, padding: '0 18px' }}>
    <span style={{ fontSize: 13, color: 'var(--sub)' }}>{label}</span>
    <span style={{ display: 'flex', alignItems: 'center', background: 'var(--bg)', borderRadius: 14, padding: '0 16px', minHeight: 56 }}>
      <input {...rest} style={{ flex: 1, border: 0, background: 'transparent', fontSize: 18, color: 'var(--ink)', minWidth: 0 }} />
      <span style={{ color: 'var(--ink)' }}>{suffix}</span>
    </span>
    {help && <span style={{ fontSize: 13, color: 'var(--sub)' }}>{help}</span>}
  </label>
);

type SP = { value?: string; onChange?: (v: string) => void; size?: string; children?: ReactNode };
const Item = ({ children }: { value: string; children?: ReactNode }) => <>{children}</>;
export const SegmentedControl = Object.assign(
  ({ value, onChange, children }: SP) => (
    <div role="radiogroup" style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 12, background: 'rgba(2,32,71,0.05)' }}>
      {Children.toArray(children)
        .filter(isValidElement)
        .map((c) => {
          const el = c as ReactElement<{ value: string; children?: ReactNode }>;
          const on = el.props.value === value;
          return (
            <button key={el.props.value} type="button" role="radio" aria-checked={on} onClick={() => onChange?.(el.props.value)} style={{ flex: 1, minHeight: 40, border: 0, borderRadius: 9, fontSize: 15, fontWeight: on ? 700 : 500, background: on ? 'var(--card)' : 'transparent', color: on ? 'var(--ink)' : 'var(--sub)', cursor: 'pointer' }}>
              {el.props.children}
            </button>
          );
        })}
    </div>
  ),
  { Item },
);

type SwP = { checked?: boolean; onChange?: (e: ChangeEvent<HTMLInputElement>, checked: boolean) => void; 'aria-label'?: string };
export const Switch = ({ checked, onChange, ...rest }: SwP) => (
  <span style={{ position: 'relative', display: 'inline-block', width: 50, height: 30, flex: 'none' }}>
    <input type="checkbox" role="switch" checked={!!checked} aria-label={rest['aria-label']} onChange={(e) => onChange?.(e, e.target.checked)} style={{ position: 'absolute', inset: 0, opacity: 0, margin: 0, cursor: 'pointer' }} />
    <span aria-hidden="true" style={{ pointerEvents: 'none', display: 'block', width: 50, height: 30, borderRadius: 15, background: checked ? '#3182f6' : '#d1d6db', transition: 'background .15s' }}>
      <span style={{ position: 'absolute', top: 3, left: checked ? 23 : 3, width: 24, height: 24, borderRadius: 12, background: '#fff', transition: 'left .15s' }} />
    </span>
  </span>
);
