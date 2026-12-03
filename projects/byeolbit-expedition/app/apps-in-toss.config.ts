import { defineConfig } from '@apps-in-toss/web-framework/config';

// 게임 미니앱: 콘솔에서 앱 유형 '게임'으로 만든다(한 번 고르면 못 바꿈).
// 풀스크린: 제목 없이 투명 내비게이션 바 + 화면 전체를 게임이 쓰고, 위·아래는 SafeArea 값만큼 비운다(index.css --safe-top/--safe-bottom, platform.ts).
// 다른 두 게임(조각보 퍼즐·찰떡 떡집)과 같은 설정. 밤하늘(어두운) 배경이라 내비게이션 바는 dark 테마.
// TODO(등록 전 확인): 샌드박스 앱에서 투명 내비게이션 바의 뒤로/홈 버튼이 위 막대(별사탕·멈춤 버튼)와 겹치지 않는지 본다.
export default defineConfig({
  appName: 'byeolbit-wonjeongdae',
  permissions: [],
  navigationBar: {
    withBackButton: true,
    withHomeButton: true,
    withTitle: false,
    transparentBackground: true,
    theme: 'dark',
  },
  webView: {
    bounces: false,
    pullToRefreshEnabled: false,
    overScrollMode: 'never',
    allowsBackForwardNavigationGestures: false,
  },
  webBundleDir: 'dist',
});
