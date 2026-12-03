// 토스 기능 어댑터: 기기 저장, 햅틱, 보상형 광고, 리더보드.
// 토스 밖(일반 브라우저 미리보기)이거나 기능이 없으면 조용히 '없음'으로 처리하고, 화면은 그 버튼을 숨긴다.
// 광고 ID는 넣지 않았다(콘솔에서 발급받은 뒤 REWARDED_AD_GROUP_ID에 넣는다). 비어 있으면 광고 버튼이 안 보인다.
import {
  Device,
  Storage,
  getOperationalEnvironment,
  loadFullScreenAd,
  openGameCenterLeaderboard,
  showFullScreenAd,
  submitGameCenterLeaderBoardScore,
  type HapticFeedbackType,
} from '@apps-in-toss/web-framework';

export const APP_NAME = 'byeolbit-wonjeongdae';

/** 콘솔에서 발급받은 보상형 광고 그룹 ID. 비어 있으면 광고 기능을 끈다 */
export const REWARDED_AD_GROUP_ID = '';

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

/** 미리보기·QA에서만: 주소에 ?adMock=1 이 있으면 가짜 광고(1초 뒤 보상)로 흐름을 시험한다 */
function adMock(): boolean {
  try {
    return !inToss() && new URLSearchParams(window.location.search).get('adMock') === '1';
  } catch {
    return false;
  }
}

// ───────── 저장 ─────────

export async function loadItem(key: string): Promise<string | null> {
  if (inToss()) {
    try {
      return await Storage.getItem(key);
    } catch {
      /* 웹 저장소로 */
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
      /* 웹 저장소로 */
    }
  }
  try {
    localStorage.setItem(key, value);
  } catch {
    /* 저장 못 해도 게임은 돈다 */
  }
}

// ───────── 햅틱 ─────────

export function haptic(type: HapticFeedbackType = 'tickWeak'): void {
  if (inToss()) {
    try {
      Device.triggerHaptic({ type }).catch(() => {
        /* 없어도 괜찮다 */
      });
    } catch {
      /* 없어도 괜찮다 */
    }
    return;
  }
  try {
    navigator.vibrate?.(type === 'success' ? [20, 40, 30] : 12);
  } catch {
    /* 없어도 괜찮다 */
  }
}

// ───────── 보상형 광고 ─────────

export function rewardedAdAvailable(): boolean {
  if (adMock()) return true;
  if (!inToss() || !REWARDED_AD_GROUP_ID) return false;
  try {
    return loadFullScreenAd.isSupported() && showFullScreenAd.isSupported();
  } catch {
    return false;
  }
}

export type AdResult = 'rewarded' | 'dismissed' | 'unavailable';

/** 광고를 불러와 보여 준다. 끝까지 봐서 보상 이벤트가 오면 'rewarded' */
export function showRewardedAd(): Promise<AdResult> {
  if (adMock()) return new Promise((r) => setTimeout(() => r('rewarded'), 800));
  if (!rewardedAdAvailable()) return Promise.resolve('unavailable');
  return new Promise((resolve) => {
    let done = false;
    let earned = false;
    const finish = (r: AdResult) => {
      if (done) return;
      done = true;
      resolve(r);
    };
    const timer = setTimeout(() => finish('unavailable'), 15000);
    try {
      const stopLoad = loadFullScreenAd({
        options: { adGroupId: REWARDED_AD_GROUP_ID },
        onEvent: (e) => {
          if (e.type !== 'loaded') return;
          clearTimeout(timer);
          stopLoad();
          showFullScreenAd({
            options: { adGroupId: REWARDED_AD_GROUP_ID },
            onEvent: (ev) => {
              if (ev.type === 'userEarnedReward') earned = true;
              if (ev.type === 'dismissed') finish(earned ? 'rewarded' : 'dismissed');
              if (ev.type === 'failedToShow') finish('unavailable');
            },
            onError: () => finish(earned ? 'rewarded' : 'unavailable'),
          });
        },
        onError: () => {
          clearTimeout(timer);
          finish('unavailable');
        },
      });
    } catch {
      clearTimeout(timer);
      finish('unavailable');
    }
  });
}

// ───────── 리더보드 ─────────

/**
 * TODO(리더보드): 토스 콘솔에서 리더보드를 등록한 뒤 true로 바꾼다(조각보 퍼즐·찰떡 떡집과 같은 방식).
 * 등록 전에 켜 두면 검수 때 '순위 보기' 버튼이 보이는데 열리지 않을 수 있다.
 */
export const LEADERBOARD_ENABLED = false;

export function leaderboardAvailable(): boolean {
  if (!LEADERBOARD_ENABLED || !inToss()) return false;
  try {
    return submitGameCenterLeaderBoardScore.isSupported();
  } catch {
    return false;
  }
}

let lastSubmitted = 0;
/** 최고 스테이지를 점수로 올린다(더 높아졌을 때만) */
export async function submitBestStage(stage: number): Promise<void> {
  if (!leaderboardAvailable() || stage <= lastSubmitted) return;
  lastSubmitted = stage;
  try {
    await submitGameCenterLeaderBoardScore({ score: String(Math.floor(stage)) });
  } catch {
    lastSubmitted = 0;
  }
}

export async function openLeaderboard(): Promise<void> {
  if (!leaderboardAvailable()) return;
  try {
    await openGameCenterLeaderboard();
  } catch {
    /* 못 열어도 게임은 계속 */
  }
}
