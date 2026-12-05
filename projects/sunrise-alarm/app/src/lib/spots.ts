// 해맞이 명소(공개 지도 좌표, 소수 넷째 자리 ≈ 10m). 높이(m)는 해를 보는 자리의 대략 해발(봉우리·전망대, 공개 자료).
// '가장 먼저 해 뜨는 곳' 순서는 한국천문연구원 발표와 같은 기준(해발 0m, 막힘 없는 수평선)으로 계산한다.
// 높은 곳 값은 "그 높이에서는 약 n분 빨라요"로 따로 보여 준다.
// 팁은 장소의 모습만 한 줄. 교통 통제·혼잡·행사는 지어내지 않고 "지자체 공지를 확인하세요"로만 안내한다(상세 화면 공통).
import { dayTimes } from './sun';

export type SpotArea = 'gangwon' | 'gyeongbuk' | 'busan' | 'south' | 'capital' | 'west';
export type SpotKind = 'sea' | 'mountain' | 'city';
export type Spot = { id: string; name: string; area: SpotArea; region: string; lat: number; lon: number; elev: number; kind: SpotKind; island?: boolean; tip: string };

export const AREAS: { id: SpotArea; label: string }[] = [
  { id: 'gangwon', label: '강원' },
  { id: 'gyeongbuk', label: '경북·울산' },
  { id: 'busan', label: '부산·경남' },
  { id: 'south', label: '전라·제주' },
  { id: 'capital', label: '서울·경기·인천' },
  { id: 'west', label: '충청 서해' },
];

const RAW: [string, string, SpotArea, string, number, number, number, SpotKind, string, boolean?][] = [
  // 경북·울산
  ['dokdo', '독도', 'gyeongbuk', '경북 울릉군', 37.241, 131.865, 0, 'sea', '우리나라에서 해가 가장 먼저 뜨는 섬이에요. 배편은 날씨에 따라 자주 바뀌어요.', true],
  ['ulleung', '울릉도 저동항', 'gyeongbuk', '경북 울릉군', 37.4983, 130.9097, 0, 'sea', '섬 동쪽 바다 위로 해가 올라와요. 배편은 날씨를 먼저 확인하세요.', true],
  ['ganjeolgot', '간절곶', 'gyeongbuk', '울산 울주군', 35.359, 129.3606, 0, 'sea', '등대와 넓은 잔디 언덕이 있는 바닷가예요.'],
  ['daewangam', '대왕암공원', 'gyeongbuk', '울산 동구', 35.4927, 129.4416, 0, 'sea', '바위섬으로 이어진 다리 너머로 해가 올라와요.'],
  ['homigot', '호미곶', 'gyeongbuk', '경북 포항시', 36.0765, 129.569, 0, 'sea', '바다 속 커다란 손 조형물 사이로 해가 떠요.'],
  ['yeongildae', '영일대해수욕장', 'gyeongbuk', '경북 포항시', 36.0566, 129.3784, 0, 'sea', '바다 위 누각과 영일만 너머로 해를 봐요.'],
  ['munmu', '문무대왕릉 앞 바다', 'gyeongbuk', '경북 경주시', 35.7393, 129.4871, 0, 'sea', '바다 가운데 바위 위로 해가 올라오는 곳이에요.'],
  ['yeongdeok', '영덕 해맞이공원', 'gyeongbuk', '경북 영덕군', 36.4284, 129.4348, 0, 'sea', '바닷가 언덕 산책로에서 동해를 내려다봐요.'],
  // 강원
  ['jeongdongjin', '정동진', 'gangwon', '강원 강릉시', 37.691, 129.0343, 0, 'sea', '기차역 바로 앞이 바다라 기차로 가기 좋아요.'],
  ['gyeongpo', '경포해변', 'gangwon', '강원 강릉시', 37.8057, 128.9087, 0, 'sea', '모래사장이 넓어 여유롭게 볼 수 있어요.'],
  ['jumunjin', '주문진해변', 'gangwon', '강원 강릉시', 37.9037, 128.8241, 0, 'sea', '조용한 바닷가에서 수평선 해돋이를 봐요.'],
  ['chuam', '추암 촛대바위', 'gangwon', '강원 동해시', 37.4776, 129.1626, 0, 'sea', '바다 위 촛대바위 끝에 해가 걸리는 순간이 유명해요.'],
  ['mangsang', '망상해변', 'gangwon', '강원 동해시', 37.5922, 129.09, 0, 'sea', '길게 뻗은 백사장에서 탁 트인 동해를 봐요.'],
  ['samcheok', '삼척해변', 'gangwon', '강원 삼척시', 37.4363, 129.1845, 0, 'sea', '해안 산책로를 따라 해돋이를 볼 수 있어요.'],
  ['sokcho', '속초해변', 'gangwon', '강원 속초시', 38.1907, 128.602, 0, 'sea', '시내와 가까워 걸어서 가기 좋은 바닷가예요.'],
  ['naksan', '낙산해변', 'gangwon', '강원 양양군', 38.1185, 128.6325, 0, 'sea', '넓은 해변과 바닷가 언덕에서 해를 맞아요.'],
  ['hajodae', '하조대', 'gangwon', '강원 양양군', 38.024, 128.719, 0, 'sea', '바위 절벽과 소나무 너머로 해가 올라와요.'],
  ['hwajinpo', '화진포해변', 'gangwon', '강원 고성군', 38.475, 128.443, 0, 'sea', '북쪽 바닷가의 한적한 해돋이 자리예요.'],
  // 부산·경남
  ['haeundae', '해운대해수욕장', 'busan', '부산 해운대구', 35.1587, 129.1604, 0, 'sea', '백사장이 길어 자리가 넓은 편이에요.'],
  ['gwangalli', '광안리해수욕장', 'busan', '부산 수영구', 35.1532, 129.1186, 0, 'sea', '바다 위 다리 옆으로 해가 올라와요.'],
  ['igidae', '이기대', 'busan', '부산 남구', 35.1234, 129.1215, 0, 'sea', '해안 절벽 산책로에서 바다를 내려다봐요.'],
  ['taejongdae', '태종대', 'busan', '부산 영도구', 35.0532, 129.086, 0, 'sea', '바다 절벽 전망대에서 남해 해돋이를 봐요.'],
  ['hakdong', '학동 몽돌해변', 'busan', '경남 거제시', 34.771, 128.639, 0, 'sea', '동글동글한 몽돌 바닷가에서 해를 맞아요.'],
  ['mireuksan', '미륵산', 'busan', '경남 통영시', 34.8275, 128.4127, 461, 'mountain', '정상에서 섬 사이로 떠오르는 해를 봐요.'],
  // 전라·제주
  ['hyangiram', '향일암', 'south', '전남 여수시', 34.5916, 127.8034, 0, 'sea', '남해 바다 위 해돋이로 이름난 곳이에요. 계단이 가팔라요.'],
  ['ttangkkeut', '땅끝마을', 'south', '전남 해남군', 34.299, 126.527, 0, 'sea', '한반도 남쪽 끝 바다에서 맞는 해예요.'],
  ['seongsan', '성산일출봉', 'south', '제주 서귀포시', 33.4589, 126.9425, 180, 'sea', '분화구 봉우리 위에서 바다 해돋이를 봐요.', true],
  ['gwangchigi', '광치기해변', 'south', '제주 서귀포시', 33.4519, 126.9248, 0, 'sea', '성산일출봉 옆으로 해가 떠오르는 바닷가예요.', true],
  // 서울·경기·인천
  ['namsan', '남산', 'capital', '서울 중구', 37.5512, 126.9882, 243, 'city', '도시 불빛 너머 동쪽 산 위로 해가 올라와요.'],
  ['bukhansan', '북한산 백운대', 'capital', '서울 강북구', 37.6587, 126.9777, 836, 'mountain', '바위 봉우리라 새벽길이 미끄러워요. 아이젠을 챙기세요.'],
  ['achasan', '아차산', 'capital', '서울 광진구', 37.571, 127.103, 200, 'mountain', '오르기 쉬운 편이라 가볍게 해맞이하기 좋아요.'],
  ['inwangsan', '인왕산', 'capital', '서울 종로구', 37.5848, 126.9576, 338, 'mountain', '성곽길을 따라 오르면 도심 위로 해가 떠요.'],
  ['haneul', '하늘공원', 'capital', '서울 마포구', 37.5684, 126.8854, 96, 'city', '한강과 도시 너머로 해가 올라와요.'],
  ['eungbongsan', '응봉산', 'capital', '서울 성동구', 37.5491, 127.0329, 81, 'city', '낮은 산이라 금방 올라 한강 위 해를 봐요.'],
  ['seojangdae', '수원 화성 서장대', 'capital', '경기 수원시', 37.2817, 127.012, 143, 'city', '성곽 위에서 도시 너머 해돋이를 봐요.'],
  ['manisan', '마니산', 'capital', '인천 강화군', 37.6116, 126.4348, 472, 'mountain', '계단이 많은 산이에요. 새벽 산행은 꼭 여럿이 가세요.'],
  // 충청 서해
  ['waemok', '왜목마을', 'west', '충남 당진시', 36.9946, 126.5249, 0, 'sea', '서해인데도 바다 위로 해가 뜨는 곳이에요.'],
  ['maryang', '마량포구', 'west', '충남 서천군', 36.131, 126.505, 0, 'sea', '서해 바다 위 해돋이로 알려진 포구예요.'],
];

export const SPOTS: Spot[] = RAW.map(([id, name, area, region, lat, lon, elev, kind, tip, island]) => ({ id, name, area, region, lat, lon, elev, kind, tip, island: !!island }));
const BY_ID = new Map(SPOTS.map((s) => [s.id, s]));
export const spotById = (id: string | null | undefined): Spot | null => (id ? (BY_ID.get(id) ?? null) : null);

/** 모든 명소 상세에 붙는 공통 안내 */
export const SPOT_NOTICE = '교통 통제·주차·행사는 해마다 달라요. 지자체 공지를 확인하세요.';
export const SAFETY = '새벽 산길과 바닷가는 어둡고 미끄러워요. 손전등을 챙기고 갯바위·통제 구역에는 들어가지 마세요.';

export type SpotTime = { spot: Spot; sunrise: number; minute: number; rank: number; earlierOnTop: number };

const minuteOf = (ms: number) => Math.round(ms / 60_000);

/**
 * 그 날 명소별 일출(해발 0m 기준) 이른 순서. 같은 '분'이면 같은 순번(한국천문연구원 발표처럼 분 단위로 비교).
 * earlierOnTop: 봉우리·전망대 높이에서 보면 몇 분 빨라지는지(반올림 분).
 */
export function spotTimes(day: string): SpotTime[] {
  const rows = SPOTS.map((spot) => {
    const sunrise = dayTimes(day, spot.lat, spot.lon).sunrise as number;
    const high = spot.elev > 0 ? (dayTimes(day, spot.lat, spot.lon, spot.elev).sunrise as number) : sunrise;
    return { spot, sunrise, minute: minuteOf(sunrise), rank: 0, earlierOnTop: Math.round((sunrise - high) / 60_000) };
  }).sort((a, b) => a.sunrise - b.sunrise || a.spot.name.localeCompare(b.spot.name, 'ko'));
  rows.forEach((r, i) => {
    r.rank = i > 0 && rows[i - 1].minute === r.minute ? rows[i - 1].rank : i + 1;
  });
  return rows;
}

/** 섬을 뺀 육지에서 가장 먼저 해가 뜨는 곳(같은 분이면 여럿) */
export function firstOnLand(rows: SpotTime[]): SpotTime[] {
  const land = rows.filter((r) => !r.spot.island);
  return land.filter((r) => r.minute === land[0].minute);
}
