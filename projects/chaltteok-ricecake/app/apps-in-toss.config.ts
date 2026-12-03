import { defineConfig } from '@apps-in-toss/web-framework/config';

// 게임 미니앱: 콘솔에서 앱 유형 '게임'으로 만든다(한 번 고르면 못 바꿈).
// 풀스크린: 제목 없이 투명 내비게이션 바 + 화면 전체를 게임이 쓰고, 상하좌우는 SafeArea 값만큼 비운다(src/lib/platform.ts applySafeArea).
// TODO(등록 전 확인): 게임 유형의 내비게이션 바 옵션이 공식 체크리스트와 같은지 샌드박스 앱에서 확인(PRD '풀스크린 설정' 참고).
export default defineConfig({
  appName: 'chaltteok-ricecake',
  permissions: [],
  navigationBar: {
    withBackButton: true,
    withHomeButton: true,
    withTitle: false,
    transparentBackground: true,
    theme: 'light',
  },
  webView: {
    bounces: false,
    pullToRefreshEnabled: false,
    overScrollMode: 'never',
    allowsBackForwardNavigationGestures: false,
  },
  webBundleDir: 'dist',
});
