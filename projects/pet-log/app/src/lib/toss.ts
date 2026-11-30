// 토스 앱 기능을 감싼다. 토스 밖(일반 브라우저)에서는 브릿지가 없으므로 웹 대체 동작을 쓴다.
import { Device, File as TossFile, Screen, Share, Storage, getOperationalEnvironment, type HapticFeedbackType } from '@apps-in-toss/web-framework';

export const APP_NAME = 'uri-ban-ryeo-girok';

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

/** 친구에게 보낼 이 앱 링크. 토스 밖에서는 지금 주소. */
export async function appLink(): Promise<string> {
  if (inToss()) {
    try {
      return await Share.createLink({ path: `intoss://${APP_NAME}` });
    } catch {
      /* 링크 없이 문구만 보낸다 */
    }
  }
  return window.location.origin + window.location.pathname;
}

/** 메시지 공유. 성공하면 'shared', 복사로 대신했으면 'copied', 둘 다 실패하면 'failed' */
export async function shareText(message: string): Promise<'shared' | 'copied' | 'failed'> {
  if (inToss()) {
    try {
      await Share.sendMessage({ message });
      return 'shared';
    } catch {
      /* 복사로 넘어간다 */
    }
  }
  try {
    await navigator.clipboard.writeText(message);
    return 'copied';
  } catch {
    return 'failed';
  }
}

/** PNG data URL을 기기에 저장. 토스 밖이면 false (화면에 이미지를 띄워 길게 눌러 저장하게 한다) */
export async function saveImage(dataUrl: string, fileName: string): Promise<boolean> {
  if (!inToss()) return false;
  try {
    await TossFile.saveBase64({ data: dataUrl.split(',')[1], fileName, mimeType: 'image/png' });
    return true;
  } catch {
    return false;
  }
}

export type ShareResult = 'saved-shared' | 'saved' | 'web-shared' | 'copied' | 'show-image' | 'cancelled';

/**
 * 결과 카드 공유.
 * 토스 안: 사진첩에 카드 이미지 저장 + 토스 공유창으로 문구·링크 보내기.
 * 토스 밖: 휴대폰 공유창(이미지 첨부) → 안 되면 문구 복사 + 이미지 띄우기.
 */
export async function shareCard(dataUrl: string, fileName: string, message: string): Promise<ShareResult> {
  if (inToss()) {
    const saved = await saveImage(dataUrl, fileName);
    const r = await shareText(message);
    if (r === 'shared') return saved ? 'saved-shared' : 'show-image';
    return saved ? 'saved' : r === 'copied' ? 'copied' : 'show-image';
  }
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], fileName, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text: message });
      return 'web-shared';
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
  }
  const r = await shareText(message);
  return r === 'copied' ? 'copied' : 'show-image';
}

// ── 화면 켜짐 유지: 토스 안에서는 Screen.setAwakeMode, 밖에서는 Wake Lock(지원 브라우저만) ──
type WakeLockLike = { release: () => Promise<void> };
let webLock: WakeLockLike | null = null;
export async function keepAwake(on: boolean): Promise<void> {
  if (inToss()) {
    try {
      await Screen.setAwakeMode({ enabled: on });
    } catch {
      /* 없어도 괜찮다 */
    }
    return;
  }
  try {
    if (on) {
      const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLockLike> } }).wakeLock;
      if (wl && !webLock) webLock = await wl.request('screen');
    } else if (webLock) {
      await webLock.release();
      webLock = null;
    }
  } catch {
    webLock = null;
  }
}

// ── 음성 안내: 브라우저 speechSynthesis가 있을 때만 ──
export const canSpeak = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
export function speak(text: string): void {
  if (!canSpeak()) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ko-KR';
    window.speechSynthesis.speak(u);
  } catch {
    /* 소리가 안 나도 화면은 동작한다 */
  }
}
export function stopSpeak(): void {
  if (!canSpeak()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* 무시 */
  }
}
