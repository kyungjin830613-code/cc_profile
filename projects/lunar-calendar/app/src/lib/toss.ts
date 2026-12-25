// 토스 앱 기능을 감싼다. 토스 밖(일반 브라우저)에서는 브릿지가 없으므로 웹 대체 동작을 쓴다.
// 권한이 필요한 토스 클립보드(setClipboardText)는 쓰지 않는다 → 웹 표준 복사만.
import { Device, Storage, getOperationalEnvironment, type HapticFeedbackType } from '@apps-in-toss/web-framework';

export const APP_NAME = 'keun-eumnyeok-dallyeok';

let cachedInToss: boolean | null = null;
export function inToss(): boolean {
  if (cachedInToss !== null) return cachedInToss;
  try {
    const env = getOperationalEnvironment();
    cachedInToss = env === 'toss' || env === 'sandbox';
  } catch {
    cachedInToss = false;
  }
  return cachedInToss;
}

export async function loadItem(key: string): Promise<string | null> {
  if (inToss()) {
    try {
      return await Storage.getItem(key);
    } catch {
      /* 웹 저장소로 넘어간다 */
    }
  }
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export async function saveItem(key: string, value: string): Promise<void> {
  if (inToss()) {
    try {
      await Storage.setItem(key, value);
      return;
    } catch {
      /* 웹 저장소로 넘어간다 */
    }
  }
  try {
    localStorage.setItem(key, value);
  } catch {
    /* 저장 못 해도 화면은 동작한다 */
  }
}

/** 손에 '톡' 느낌. 토스 안에서는 토스 햅틱, 밖에서는 진동(지원 기기만) */
export function haptic(type: HapticFeedbackType = 'tickWeak'): void {
  if (inToss()) {
    Device.triggerHaptic({ type }).catch(() => {
      /* 햅틱이 없어도 괜찮다 */
    });
    return;
  }
  try {
    navigator.vibrate?.(type === 'success' ? [20, 40, 30] : 15);
  } catch {
    /* 진동이 없어도 괜찮다 */
  }
}

/** 글 복사. 웹 표준 클립보드 → 안 되면 숨은 칸을 골라 execCommand('copy'). 둘 다 실패하면 false */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    /* 옛 방식으로 넘어간다 */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '0';
    ta.style.opacity = '0';
    ta.style.fontSize = '16px';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
