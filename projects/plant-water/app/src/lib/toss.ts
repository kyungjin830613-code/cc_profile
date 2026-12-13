// 토스 앱 기능을 감싼다. 토스 밖(일반 브라우저)에서는 브릿지가 없으므로 웹 대체 동작을 쓴다.
// 저장은 기기 안에만: 토스 안에서는 토스 기기 저장소(Storage), 밖에서는 localStorage. 서버 전송 없음.
import { Device, Storage, getOperationalEnvironment, type HapticFeedbackType } from '@apps-in-toss/web-framework';

export const APP_NAME = 'plant-water';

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
      const v = await Storage.getItem(key);
      if (v !== null && v !== undefined) return v;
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
  // 웹 저장소에도 함께 남겨 둔다(토스 저장소가 실패해도 다음에 복원)
  try {
    localStorage.setItem(key, value);
  } catch {
    /* 저장 못 해도 화면은 동작한다 */
  }
  if (inToss()) {
    try {
      await Storage.setItem(key, value);
    } catch {
      /* 웹 저장소에는 남아 있다 */
    }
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
