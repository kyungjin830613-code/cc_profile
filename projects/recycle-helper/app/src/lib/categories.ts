// 배출 분류 12개. 색은 한 팔레트(옅은 바탕 tile + 진한 선 ink)로 통일한다.
// 기본 버리는 방법은 환경부 「재활용품 분리배출 가이드라인」의 공통 원칙(비우기·헹구기·분리하기·섞지 않기)을 따른다.

export type CatId =
  | 'paper' | 'pack' | 'plastic' | 'vinyl' | 'can' | 'glass' | 'styro' | 'clothes'
  | 'food' | 'general' | 'bulky' | 'special';

export type Category = {
  id: CatId;
  label: string;
  short: string; // 배지에 들어가는 짧은 이름
  tile: string; // 옅은 바탕
  ink: string; // 진한 선·글자
  steps: string[]; // 기본 버리는 방법(품목에 따로 적힌 게 없을 때)
  desc: string; // 둘러보기 화면 한 줄
};

export const CATEGORIES: Category[] = [
  {
    id: 'paper', label: '종이', short: '종이', tile: '#fff1d6', ink: '#945f15',
    steps: ['테이프·철핀·스프링·비닐 코팅을 떼요', '물에 젖지 않게 펴서 차곡차곡 모아요', '끈으로 묶거나 상자에 담아 종이류로 내놓아요'],
    desc: '신문·책·상자. 테이프와 코팅은 떼고',
  },
  {
    id: 'pack', label: '종이팩·종이컵', short: '종이팩', tile: '#fde4e1', ink: '#a84536',
    steps: ['내용물을 비우고 물로 헹궈요', '펼치거나 납작하게 눌러 말려요', '종이팩 수거함에 따로 넣어요(없으면 묶어서 종이류 옆에)'],
    desc: '우유팩·두유팩·종이컵. 일반 종이와 따로',
  },
  {
    id: 'plastic', label: '플라스틱', short: '플라스틱', tile: '#dcefff', ink: '#2a67b3',
    steps: ['내용물을 비우고 물로 헹궈요', '라벨·다른 재질 뚜껑은 떼어 따로 내놓아요', '찌그러뜨려 플라스틱류로 내놓아요'],
    desc: '용기·병. 비우고 헹궈서 라벨은 떼고',
  },
  {
    id: 'vinyl', label: '비닐', short: '비닐', tile: '#eee6ff', ink: '#6e4ec4',
    steps: ['내용물을 비우고 이물질을 털거나 헹궈요', '흩날리지 않게 투명 봉투에 모아요', '비닐류로 내놓아요'],
    desc: '과자봉지·택배 비닐. 털고 모아서',
  },
  {
    id: 'can', label: '캔·고철', short: '캔·고철', tile: '#e5ebf1', ink: '#53667c',
    steps: ['내용물을 비우고 물로 헹궈요', '플라스틱 뚜껑 같은 다른 재질은 떼요', '캔·고철류로 내놓아요'],
    desc: '음료캔·통조림·냄비. 비우고 헹궈서',
  },
  {
    id: 'glass', label: '유리병', short: '유리병', tile: '#dcf4ea', ink: '#1f7654',
    steps: ['내용물을 비우고 물로 헹궈요', '뚜껑은 재질에 맞게 따로 내놓아요', '깨지지 않게 유리병류로 내놓아요'],
    desc: '음료·소스·술병. 깨진 유리는 아니에요',
  },
  {
    id: 'styro', label: '스티로폼', short: '스티로폼', tile: '#e3f2fb', ink: '#2f6d89',
    steps: ['테이프·운송장·라벨을 떼요', '내용물을 비우고 깨끗하게 해요', '흰색 스티로폼만 스티로폼류로 내놓아요'],
    desc: '흰 완충재·상자. 색 있거나 더러우면 일반',
  },
  {
    id: 'clothes', label: '의류', short: '의류', tile: '#ffe6ef', ink: '#ae3e6d',
    steps: ['깨끗하게 빨아 말려요', '봉투에 담아 의류수거함에 넣어요'],
    desc: '옷·신발·가방. 젖지 않게 봉투에 담아',
  },
  {
    id: 'food', label: '음식물', short: '음식물', tile: '#e6f5d8', ink: '#42731e',
    steps: ['물기를 꼭 짜요', '뼈·껍데기·씨·이쑤시개 같은 것은 빼요', '음식물 수거 용기나 전용 봉투에 넣어요'],
    desc: '먹을 수 있었던 부드러운 것. 물기 빼고',
  },
  {
    id: 'general', label: '일반쓰레기', short: '일반', tile: '#ececec', ink: '#5f6670',
    steps: ['종량제 봉투에 담아요', '날카롭거나 깨진 것은 신문지로 감싸요'],
    desc: '재활용이 안 되는 것. 종량제 봉투에',
  },
  {
    id: 'bulky', label: '대형폐기물', short: '대형', tile: '#f3e8dc', ink: '#8a5a33',
    steps: ['구청 누리집·앱·주민센터에서 배출 신고를 해요', '수수료를 내고 받은 신고 번호(스티커)를 붙여요', '정해진 날짜·장소에 내놓아요'],
    desc: '가구·매트리스·자전거. 신고하고 스티커',
  },
  {
    id: 'special', label: '전용수거', short: '전용수거', tile: '#fff6c9', ink: '#846800',
    steps: ['일반 쓰레기·재활용품과 섞지 않아요', '주민센터·아파트·약국 등의 전용 수거함이나 수거 서비스를 이용해요'],
    desc: '건전지·형광등·약·폐가전. 전용 수거함에',
  },
];

export const CAT_IDS = CATEGORIES.map((c) => c.id);
const BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));
export const catById = (id: CatId): Category => BY_ID.get(id)!;
