// 토스 앱 기능을 감싼다. 토스 밖(일반 브라우저)에서는 브릿지가 없으므로 웹 대체 동작을 쓴다.
import { Device, File as TossFile, Share, Storage, getOperationalEnvironment } from '@apps-in-toss/web-framework';

export const APP_NAME = 'gyeongjo-memo';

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

/** 손에 '톡' 느낌(가볍게만). 토스 안에서는 토스 햅틱, 밖에서는 진동(지원 기기만) */
export function haptic(): void {
  if (inToss()) {
    Device.triggerHaptic({ type: 'tickWeak' }).catch(() => {
      /* 햅틱이 없어도 괜찮다 */
    });
    return;
  }
  try {
    navigator.vibrate?.(12);
  } catch {
    /* 진동이 없어도 괜찮다 */
  }
}

/** 글을 UTF-8 base64로 */
export function textToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/**
 * 백업 파일을 기기에 저장.
 * 토스 안: 토스 파일 저장. 토스 밖: 브라우저 내려받기. 둘 다 안 되면 false(복사로 안내).
 */
export async function saveTextFile(text: string, fileName: string, mimeType: string): Promise<boolean> {
  if (inToss()) {
    try {
      await TossFile.saveBase64({ data: textToBase64(text), fileName, mimeType });
      return true;
    } catch {
      return false;
    }
  }
  try {
    const url = URL.createObjectURL(new Blob([text], { type: `${mimeType};charset=utf-8` }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

/** 글 복사 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** PNG data URL을 사진첩에 저장. 토스 밖이면 false */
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
 * 한 해 정리 카드 공유(사용자가 고른 경우에만 부른다).
 * 토스 안: 사진첩 저장 + 토스 공유창. 토스 밖: 휴대폰 공유창 → 안 되면 문구 복사 + 이미지 띄우기.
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
