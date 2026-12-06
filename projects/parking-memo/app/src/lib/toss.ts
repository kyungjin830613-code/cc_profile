// 토스 앱 기능을 감싼다. 토스 밖(일반 브라우저)에서는 브릿지가 없으므로 웹 대체 동작을 쓴다.
import { Device, Share, Storage, getOperationalEnvironment, type HapticFeedbackType } from '@apps-in-toss/web-framework';

export const APP_NAME = 'jucha-memo';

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

/** 글 복사. 권한이 필요 없는 웹 방식만 쓴다(클립보드 API → 안 되면 숨은 글상자 복사) */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    /* 옛 방식으로 */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/** 메시지 공유. 토스 안: 토스 공유창 / 밖: 휴대폰 공유창 → 안 되면 복사 */
export async function shareText(message: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  if (inToss()) {
    try {
      await Share.sendMessage({ message });
      return 'shared';
    } catch {
      /* 복사로 넘어간다 */
    }
  } else if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ text: message });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    }
  }
  return (await copyText(message)) ? 'copied' : 'failed';
}
