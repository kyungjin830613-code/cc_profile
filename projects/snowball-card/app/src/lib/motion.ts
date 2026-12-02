// 기기 흔들기(DeviceMotion) 권한·지원 확인. iOS는 버튼을 눌러 권한을 물어야 하고, 안 되면 손가락(문지르기·누르기)으로 대신한다.
/** iOS처럼 기기 움직임 권한을 따로 물어야 하는지 */
export function motionNeedsPermission(): boolean {
  const D = (window as unknown as { DeviceMotionEvent?: { requestPermission?: () => Promise<string> } }).DeviceMotionEvent;
  return typeof D?.requestPermission === 'function' && (navigator.maxTouchPoints || 0) > 0;
}

/** 기기 움직임 권한 요청(iOS). 허용이면 true */
export async function requestMotion(): Promise<boolean> {
  const D = (window as unknown as { DeviceMotionEvent?: { requestPermission?: () => Promise<string> } }).DeviceMotionEvent;
  if (typeof D?.requestPermission !== 'function') return 'DeviceMotionEvent' in window;
  try {
    return (await D.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

/** 기기 움직임을 쓸 수 있는 휴대폰인지(대략: 터치 + DeviceMotionEvent) */
export function motionSupported(): boolean {
  return 'DeviceMotionEvent' in window && (navigator.maxTouchPoints || 0) > 0;
}
