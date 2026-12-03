// 토스 앱 기능 연결부(어댑터). 토스 밖(일반 브라우저)에서는 웹 대체 동작을 쓰고,
// 리더보드·보상형 광고는 아직 '꺼진 자리'만 있다. 게임은 이것들 없이도 끝까지 동작한다.
import { Device, File as TossFile, Game, GoogleAdMob, SafeArea, Share, Storage, getOperationalEnvironment, type HapticFeedbackType } from '@apps-in-toss/web-framework';

export const APP_NAME = 'jogakbo-puzzle';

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

// ---------- 저장 ----------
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

// ---------- 손 떨림(햅틱) ----------
/** 놓기 = tickWeak, 바느질 = success. 토스 밖에서는 진동(지원 기기만), 실패해도 조용히 넘어간다. */
export function haptic(type: HapticFeedbackType = 'tickWeak'): void {
  if (inToss()) {
    try {
      Device.triggerHaptic({ type }).catch(() => {
        /* 햅틱이 없어도 괜찮다 */
      });
    } catch {
      /* 오래된 토스 앱 */
    }
    return;
  }
  try {
    navigator.vibrate?.(type === 'success' ? [18, 30, 24] : 10);
  } catch {
    /* 진동이 없어도 괜찮다 */
  }
}

// ---------- 안전 영역(Safe Area) ----------
/**
 * 토스 안에서는 SafeArea.get()/subscribe()로 받은 값을 CSS 변수(--sa-top 등)로 넣는다.
 * 토스 밖에서는 CSS env(safe-area-inset-*)가 대신한다(index.css 참고).
 */
export function applySafeArea(): () => void {
  const root = document.documentElement;
  const set = (v: { top: number; bottom: number; left: number; right: number }) => {
    root.style.setProperty('--sa-top', `${v.top}px`);
    root.style.setProperty('--sa-bottom', `${v.bottom}px`);
    root.style.setProperty('--sa-left', `${v.left}px`);
    root.style.setProperty('--sa-right', `${v.right}px`);
  };
  if (!inToss()) return () => {};
  try {
    set(SafeArea.get());
    return SafeArea.subscribe({ onEvent: set });
  } catch {
    return () => {};
  }
}

// ---------- 리더보드(어댑터) ----------
/**
 * TODO(리더보드): 토스 콘솔에서 앱 유형 '게임' + 리더보드 등록 후 true로.
 * 문서: https://developers-apps-in-toss.toss.im/documentation/api-and-sdk-en/common/growth/game-center
 * - 점수 올리기: Game.setLeaderboardScore({ score: '1234' }) (토스 5.221.0 이상, 게임 카테고리만)
 * - 열기: Game.openLeaderboard()
 * 오늘의 보자기 '점수판' 기록만 올린다(연습판·자유 모드는 올리지 않음 → 매일 같은 조건 경쟁).
 */
export const LEADERBOARD_ENABLED = false;

export interface LeaderboardAdapter {
  available(): boolean;
  submit(score: number): Promise<boolean>;
  open(): Promise<void>;
}

export const leaderboard: LeaderboardAdapter = {
  available() {
    if (!LEADERBOARD_ENABLED || !inToss()) return false;
    try {
      return Game.setLeaderboardScore.isSupported();
    } catch {
      return false;
    }
  },
  async submit(score) {
    if (!this.available()) return false;
    try {
      const r = await Game.setLeaderboardScore({ score: String(Math.max(0, Math.floor(score))) });
      return r?.statusCode === 'SUCCESS';
    } catch {
      return false;
    }
  },
  async open() {
    if (!this.available()) return;
    try {
      await Game.openLeaderboard();
    } catch {
      /* 열리지 않아도 게임은 계속 */
    }
  },
};

// ---------- 보상형 광고(어댑터) ----------
/**
 * TODO(보상형 광고): 콘솔에서 보상형 광고 그룹을 만들고 받은 ID를 여기에 넣는다. 지금은 빈 값 = 꺼짐.
 * 문서: https://developers-apps-in-toss.toss.im (광고 > 인앱 광고, 보상형)
 * - 불러오기: GoogleAdMob.loadAppsInTossAdMob({ options: { adGroupId }, onEvent, onError })
 * - 보여주기: GoogleAdMob.showAppsInTossAdMob({ options: { adGroupId }, onEvent })
 *   onEvent 'userEarnedReward'가 왔을 때만 보상(이어하기)을 준다. 끝까지 안 보면 보상 없음.
 * 원칙: 사용자가 버튼을 눌렀을 때만, 한 판에 1번, 버튼에 '광고 보고'를 표시.
 */
export const REWARDED_AD_GROUP_ID = '';

export type RewardOutcome = 'rewarded' | 'skipped' | 'failed';

export interface RewardedAdAdapter {
  available(): boolean;
  /** 광고를 보여 주고, 끝까지 봤으면 'rewarded' */
  show(): Promise<RewardOutcome>;
}

const adGroupId = REWARDED_AD_GROUP_ID;
let adLoaded = false;

export function preloadRewardedAd(): void {
  if (!rewardedAd.available()) return;
  try {
    GoogleAdMob.loadAppsInTossAdMob({
      options: { adGroupId },
      onEvent: (e) => {
        if (e.type === 'loaded') adLoaded = true;
      },
      onError: () => {
        adLoaded = false;
      },
    });
  } catch {
    adLoaded = false;
  }
}

export const rewardedAd: RewardedAdAdapter = {
  available() {
    if (!adGroupId || !inToss()) return false;
    try {
      return GoogleAdMob.showAppsInTossAdMob.isSupported();
    } catch {
      return false;
    }
  },
  show() {
    if (!this.available() || !adLoaded) return Promise.resolve('failed');
    return new Promise<RewardOutcome>((resolve) => {
      let rewarded = false;
      try {
        GoogleAdMob.showAppsInTossAdMob({
          options: { adGroupId },
          onEvent: (e) => {
            if (e.type === 'userEarnedReward') rewarded = true;
            if (e.type === 'dismissed') {
              adLoaded = false;
              preloadRewardedAd();
              resolve(rewarded ? 'rewarded' : 'skipped');
            }
            if (e.type === 'failedToShow') resolve('failed');
          },
          onError: () => resolve('failed'),
        });
      } catch {
        resolve('failed');
      }
    });
  },
};

/** QA·미리보기용: 주소에 ?fakeAd=1 이면 가짜 광고(바로 보상)를 켠다. 토스 안에서는 무시. */
export function enableFakeAdForPreview(): void {
  if (inToss()) return;
  try {
    if (!new URLSearchParams(window.location.search).has('fakeAd')) return;
  } catch {
    return;
  }
  rewardedAd.available = () => true;
  rewardedAd.show = () => new Promise((r) => setTimeout(() => r('rewarded'), 300));
}

// ---------- 공유 ----------
export async function appLink(): Promise<string> {
  if (inToss()) {
    try {
      return await Share.createLink({ path: `intoss://${APP_NAME}` });
    } catch {
      /* 링크 없이 문구만 */
    }
  }
  return window.location.origin + window.location.pathname;
}

export async function shareText(message: string): Promise<'shared' | 'copied' | 'failed'> {
  if (inToss()) {
    try {
      await Share.sendMessage({ message });
      return 'shared';
    } catch {
      /* 복사로 */
    }
  }
  try {
    await navigator.clipboard.writeText(message);
    return 'copied';
  } catch {
    return 'failed';
  }
}

export type ShareResult = 'saved-shared' | 'saved' | 'web-shared' | 'copied' | 'show-image' | 'cancelled';

/** 공유 카드: 토스 안 = 사진첩 저장 + 공유창, 밖 = 휴대폰 공유창(이미지) → 안 되면 문구 복사 + 이미지 보여 주기 */
export async function shareCard(dataUrl: string, fileName: string, message: string): Promise<ShareResult> {
  if (inToss()) {
    let saved = false;
    try {
      await TossFile.saveBase64({ data: dataUrl.split(',')[1], fileName, mimeType: 'image/png' });
      saved = true;
    } catch {
      saved = false;
    }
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
