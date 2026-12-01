// 시·구 좌표(시청·구청 근처, 공개 지도 좌표). 위치 권한 없이 처음 한 번 고른 동네로 해 시각을 계산한다.
// 계산은 해발 0m·막힘 없는 지평선 기준이라, 산이나 건물에 가리면 실제로는 조금 늦게 보인다.
export type Region = 'seoul' | 'metro' | 'gyeonggi' | 'etc';
export type Place = { id: string; name: string; region: Region; lat: number; lon: number };

export const REGIONS: { id: Region; label: string }[] = [
  { id: 'seoul', label: '서울' },
  { id: 'metro', label: '광역시' },
  { id: 'gyeonggi', label: '경기' },
  { id: 'etc', label: '그 밖의 도시' },
];

const RAW: [string, string, Region, number, number][] = [
  ['seoul-gangnam', '서울 강남구', 'seoul', 37.5172, 127.0473],
  ['seoul-gangdong', '서울 강동구', 'seoul', 37.5301, 127.1238],
  ['seoul-gangbuk', '서울 강북구', 'seoul', 37.6396, 127.0257],
  ['seoul-gangseo', '서울 강서구', 'seoul', 37.5509, 126.8495],
  ['seoul-gwanak', '서울 관악구', 'seoul', 37.4784, 126.9516],
  ['seoul-gwangjin', '서울 광진구', 'seoul', 37.5385, 127.0823],
  ['seoul-guro', '서울 구로구', 'seoul', 37.4954, 126.8874],
  ['seoul-geumcheon', '서울 금천구', 'seoul', 37.4569, 126.8955],
  ['seoul-nowon', '서울 노원구', 'seoul', 37.6542, 127.0568],
  ['seoul-dobong', '서울 도봉구', 'seoul', 37.6688, 127.0471],
  ['seoul-dongdaemun', '서울 동대문구', 'seoul', 37.5744, 127.04],
  ['seoul-dongjak', '서울 동작구', 'seoul', 37.5124, 126.9393],
  ['seoul-mapo', '서울 마포구', 'seoul', 37.5663, 126.9019],
  ['seoul-seodaemun', '서울 서대문구', 'seoul', 37.5791, 126.9368],
  ['seoul-seocho', '서울 서초구', 'seoul', 37.4837, 127.0324],
  ['seoul-seongdong', '서울 성동구', 'seoul', 37.5633, 127.0371],
  ['seoul-seongbuk', '서울 성북구', 'seoul', 37.5894, 127.0167],
  ['seoul-songpa', '서울 송파구', 'seoul', 37.5145, 127.1059],
  ['seoul-yangcheon', '서울 양천구', 'seoul', 37.517, 126.8664],
  ['seoul-yeongdeungpo', '서울 영등포구', 'seoul', 37.5264, 126.8962],
  ['seoul-yongsan', '서울 용산구', 'seoul', 37.5324, 126.9906],
  ['seoul-eunpyeong', '서울 은평구', 'seoul', 37.6027, 126.9291],
  ['seoul-jongno', '서울 종로구', 'seoul', 37.5735, 126.979],
  ['seoul-jung', '서울 중구', 'seoul', 37.5641, 126.9979],
  ['seoul-jungnang', '서울 중랑구', 'seoul', 37.6066, 127.0927],
  ['busan', '부산', 'metro', 35.1796, 129.0756],
  ['daegu', '대구', 'metro', 35.8714, 128.6014],
  ['incheon', '인천', 'metro', 37.4563, 126.7052],
  ['gwangju', '광주', 'metro', 35.1595, 126.8526],
  ['daejeon', '대전', 'metro', 36.3504, 127.3845],
  ['ulsan', '울산', 'metro', 35.5384, 129.3114],
  ['sejong', '세종', 'metro', 36.48, 127.289],
  ['jeju', '제주시', 'etc', 33.4996, 126.5312],
  ['seogwipo', '서귀포', 'etc', 33.2541, 126.5601],
  ['suwon', '수원', 'gyeonggi', 37.2636, 127.0286],
  ['seongnam', '성남', 'gyeonggi', 37.42, 127.1267],
  ['goyang', '고양', 'gyeonggi', 37.6584, 126.832],
  ['yongin', '용인', 'gyeonggi', 37.2411, 127.1776],
  ['bucheon', '부천', 'gyeonggi', 37.5034, 126.766],
  ['ansan', '안산', 'gyeonggi', 37.3219, 126.8309],
  ['anyang', '안양', 'gyeonggi', 37.3943, 126.9568],
  ['namyangju', '남양주', 'gyeonggi', 37.636, 127.2165],
  ['hwaseong', '화성', 'gyeonggi', 37.1995, 126.8312],
  ['pyeongtaek', '평택', 'gyeonggi', 36.9921, 127.1129],
  ['uijeongbu', '의정부', 'gyeonggi', 37.7381, 127.0337],
  ['paju', '파주', 'gyeonggi', 37.7599, 126.7802],
  ['gimpo', '김포', 'gyeonggi', 37.6153, 126.7156],
  ['gwangmyeong', '광명', 'gyeonggi', 37.4786, 126.8646],
  ['hanam', '하남', 'gyeonggi', 37.5393, 127.2148],
  ['siheung', '시흥', 'gyeonggi', 37.38, 126.803],
  ['chuncheon', '춘천', 'etc', 37.8813, 127.7298],
  ['wonju', '원주', 'etc', 37.3422, 127.9202],
  ['gangneung', '강릉', 'etc', 37.7519, 128.8761],
  ['sokcho', '속초', 'etc', 38.207, 128.5918],
  ['cheongju', '청주', 'etc', 36.6424, 127.489],
  ['cheonan', '천안', 'etc', 36.8151, 127.1139],
  ['jeonju', '전주', 'etc', 35.8242, 127.148],
  ['gunsan', '군산', 'etc', 35.9676, 126.7369],
  ['mokpo', '목포', 'etc', 34.8118, 126.3922],
  ['yeosu', '여수', 'etc', 34.7604, 127.6622],
  ['suncheon', '순천', 'etc', 34.9507, 127.4872],
  ['pohang', '포항', 'etc', 36.019, 129.3435],
  ['gyeongju', '경주', 'etc', 35.8562, 129.2247],
  ['andong', '안동', 'etc', 36.5684, 128.7294],
  ['gumi', '구미', 'etc', 36.1195, 128.3446],
  ['changwon', '창원', 'etc', 35.228, 128.6811],
  ['gimhae', '김해', 'etc', 35.2285, 128.8894],
  ['jinju', '진주', 'etc', 35.18, 128.1076],
  ['donghae', '동해', 'etc', 37.5247, 129.1143],
  ['samcheok', '삼척', 'etc', 37.4499, 129.1652],
  ['tongyeong', '통영', 'etc', 34.8544, 128.4331],
  ['geoje', '거제', 'etc', 34.8806, 128.6211],
  ['chungju', '충주', 'etc', 36.991, 127.9259],
  ['seosan', '서산', 'etc', 36.7848, 126.4503],
  ['iksan', '익산', 'etc', 35.9483, 126.9577],
];

export const PLACES: Place[] = RAW.map(([id, name, region, lat, lon]) => ({ id, name, region, lat, lon }));
const BY_ID = new Map(PLACES.map((p) => [p.id, p]));
export const placeById = (id: string | null | undefined): Place | null => (id ? (BY_ID.get(id) ?? null) : null);
/** 화면에 짧게 쓰는 이름("서울 마포구" → "마포구") */
export const shortName = (p: Place) => p.name.replace(/^서울 /, '');

/** 이름 찾기(띄어쓰기 무시, '마포' → 서울 마포구) */
export function searchPlaces(q: string): Place[] {
  const k = q.replace(/\s+/g, '');
  if (!k) return PLACES;
  return PLACES.filter((p) => p.name.replace(/\s+/g, '').includes(k));
}
