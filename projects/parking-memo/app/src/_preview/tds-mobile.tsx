// 미리보기(토스 밖) 전용 대체품: @toss/tds-mobile 은 토스 도메인에서만 실행되므로 링크 미리보기 빌드(vite.preview.config.ts)에서만 이것으로 바꾼다.
// 이 앱이 쓰는 컴포넌트만 같은 이름·같은 props로 흉내 낸다. 실제 앱 번들(npm run build / build:toss)에는 들어가지 않는다.
import { Children, isValidElement, type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type ReactElement, type ReactNode } from 'react';

export const TDSMobileProvider = ({ children }: { children: ReactNode; [k: string]: unknown }) => <>{children}</>;
export const ColorSchemeArea = ({ children }: { children: ReactNode; theme?: string }) => <>{children}</>;
export const useAppearance = () => ({ colorScheme: (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') as 'dark' | 'light' });

const BLUE = '#3182f6';
const WEAK = '#e8f3ff';

type BP = ButtonHTMLAttributes<HTMLButtonElement> & { display?: string; size?: string; color?: string; variant?: string };
export const Button = ({ display, size, color: _c, variant, style, ...rest }: BP) => {
  const pad = size === 'xlarge' ? '17px 16px' : size === 'large' ? '14px 16px' : '10px 14px';
  const vars = { '--button-background-color': variant === 'weak' ? WEAK : BLUE, '--button-color': variant === 'weak' ? '#1b64da' : '#ffffff' } as CSSProperties;
  return (
    <button
      {...rest}
      className={`tds-mobile-button ${rest.className ?? ''}`}
      style={{ ...vars, background: 'var(--button-background-color)', color: 'var(--button-color)', width: display === 'block' ? '100%' : undefined, padding: pad, fontSize: size === 'xlarge' ? 17 : 15, fontWeight: 700, border: 0, borderRadius: 14, opacity: rest.disabled ? 0.5 : 1, cursor: 'pointer', ...style }}
    />
  );
};

export const ProgressBar = ({ progress, color }: { progress: number; size?: string; animate?: boolean; color?: string }) => (
  <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} style={{ height: 8, borderRadius: 8, background: 'rgba(128,128,128,0.2)', overflow: 'hidden' }}>
    <div style={{ width: `${Math.max(0, Math.min(1, progress)) * 100}%`, height: '100%', background: color || BLUE, borderRadius: 8, transition: 'width .3s' }} />
  </div>
);

type ItemProps = { value: string; children: ReactNode };
const SegItem = (_: ItemProps) => null;
function Segmented({ value, onChange, children }: { value: string; onChange: (v: string) => void; children: ReactNode }) {
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<ItemProps>[];
  return (
    <div role="tablist" style={{ display: 'flex', gap: 4, padding: 4, margin: '0 20px', borderRadius: 12, background: 'rgba(128,128,128,0.14)' }}>
      {items.map((it) => {
        const on = it.props.value === value;
        return (
          <button key={it.props.value} type="button" role="tab" aria-selected={on} onClick={() => onChange(it.props.value)} style={{ flex: 1, minHeight: 40, border: 0, borderRadius: 9, background: on ? 'var(--card)' : 'transparent', color: on ? 'var(--ink)' : 'var(--sub)', fontWeight: on ? 700 : 500, fontSize: 15, cursor: 'pointer', boxShadow: on ? '0 1px 3px rgba(0,0,0,.12)' : 'none' }}>
            {it.props.children}
          </button>
        );
      })}
    </div>
  );
}
export const SegmentedControl = Object.assign(Segmented, { Item: SegItem });

type TFP = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & { variant?: string; label?: string; labelOption?: string; help?: ReactNode; hasError?: boolean; suffix?: string };
export const TextField = ({ variant: _v, label, labelOption: _l, help, hasError, suffix, style, ...rest }: TFP) => (
  <label style={{ display: 'grid', gap: 6, padding: '0 20px', fontSize: 14, fontWeight: 600, color: 'var(--sub2)', minWidth: 0 }}>
    {label}
    <span style={{ position: 'relative', display: 'block', minWidth: 0 }}>
      <input {...rest} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', minHeight: 48, padding: suffix ? '10px 40px 10px 14px' : '10px 14px', borderRadius: 12, border: `1.5px solid ${hasError ? 'var(--warn)' : 'var(--line)'}`, background: 'var(--card)', color: 'var(--ink)', fontSize: 16, fontFamily: 'inherit', ...style }} />
      {suffix && <span aria-hidden="true" style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--sub)', fontWeight: 600 }}>{suffix}</span>}
    </span>
    {help && <span style={{ fontSize: 13, fontWeight: 500, color: hasError ? 'var(--warn)' : 'var(--sub)' }}>{help}</span>}
  </label>
);

export const Badge = ({ children, color }: { children: ReactNode; size?: string; variant?: string; color?: string }) => (
  <span style={{ padding: '3px 8px', borderRadius: 8, fontSize: 12, fontWeight: 700, background: color === 'red' ? 'var(--warn-weak)' : 'rgba(128,128,128,0.16)', color: color === 'red' ? 'var(--warn)' : 'var(--sub2)' }}>{children}</span>
);

function Sheet({ open, onClose, header, cta, children }: { open: boolean; onClose: () => void; header?: ReactNode; cta?: ReactNode; children?: ReactNode }) {
  if (!open) return null;
  return (
    <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 30, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.45)' }} />
      <div style={{ position: 'relative', width: '100%', maxWidth: 480, maxHeight: '85vh', overflow: 'auto', background: 'var(--card)', color: 'var(--ink)', borderRadius: '24px 24px 0 0', paddingBottom: 'calc(12px + env(safe-area-inset-bottom))' }}>
        {header}
        {children}
        {cta && <div style={{ padding: '8px 20px 4px' }}>{cta}</div>}
      </div>
    </div>
  );
}
const SheetHeader = ({ children }: { children: ReactNode }) => <h2 style={{ margin: 0, padding: '22px 20px 12px', fontSize: 19, fontWeight: 800 }}>{children}</h2>;
const SheetCTA = (p: ButtonHTMLAttributes<HTMLButtonElement>) => <Button display="block" size="xlarge" {...p} />;
export const BottomSheet = Object.assign(Sheet, { Header: SheetHeader, CTA: SheetCTA });
