// 천 조각(조각) 모양 22가지. 모두 이 게임을 위해 새로 정한 목록이다.
// 그림 문자열: '#' = 천, '.' = 빈칸. 회전은 없고, 돌린 모양은 따로 한 가지로 센다.
// weight: 나오는 비율(작은 조각이 자주, 큰 조각이 가끔).

export type Cell = readonly [row: number, col: number];

export interface PieceShape {
  id: string;
  /** 화면·접근성용 이름 */
  name: string;
  cells: readonly Cell[];
  rows: number;
  cols: number;
  weight: number;
}

function shape(id: string, name: string, weight: number, art: string): PieceShape {
  const lines = art.trim().split('\n').map((l) => l.trim());
  const cells: Cell[] = [];
  lines.forEach((line, r) => {
    [...line].forEach((ch, c) => {
      if (ch === '#') cells.push([r, c]);
    });
  });
  const rows = lines.length;
  const cols = Math.max(...lines.map((l) => l.length));
  return { id, name, cells, rows, cols, weight };
}

export const PIECES: readonly PieceShape[] = [
  shape('d2h', '가로 두 칸 띠', 7, '##'),
  shape('d2v', '세로 두 칸 띠', 7, '#\n#'),
  shape('d3h', '가로 세 칸 띠', 7, '###'),
  shape('d3v', '세로 세 칸 띠', 7, '#\n#\n#'),
  shape('d4h', '가로 네 칸 띠', 4, '####'),
  shape('d4v', '세로 네 칸 띠', 4, '#\n#\n#\n#'),
  shape('d5h', '가로 다섯 칸 띠', 2, '#####'),
  shape('d5v', '세로 다섯 칸 띠', 2, '#\n#\n#\n#\n#'),
  shape('sq2', '작은 네모 보', 7, '##\n##'),
  shape('sq3', '큰 네모 보', 2, '###\n###\n###'),
  shape('rc23', '가로 긴 네모', 3, '###\n###'),
  shape('rc32', '세로 긴 네모', 3, '##\n##\n##'),
  shape('k3a', '작은 꺾쇠(ㄱ)', 6, '##\n.#'),
  shape('k3b', '작은 꺾쇠(ㄴ)', 6, '#.\n##'),
  shape('k3c', '작은 꺾쇠(ㄱ 뒤집기)', 5, '##\n#.'),
  shape('k3d', '작은 꺾쇠(ㄴ 뒤집기)', 5, '.#\n##'),
  shape('g4a', '긴 꺾쇠(ㄱ)', 3, '###\n..#'),
  shape('g4b', '긴 꺾쇠(ㄴ)', 3, '#..\n###'),
  shape('t4', '버선코(ㅗ)', 3, '.#.\n###'),
  shape('t4d', '버선코(ㅜ)', 3, '###\n.#.'),
  shape('z4', '징검다리', 3, '##.\n.##'),
  shape('big5', '큰 기역 보', 1, '###\n#..\n#..'),
];

export const PIECE_BY_ID: ReadonlyMap<string, PieceShape> = new Map(PIECES.map((p) => [p.id, p]));

export function pieceById(id: string): PieceShape | undefined {
  return PIECE_BY_ID.get(id);
}

/** 작은 조각부터(칸 수 → 목록 순서) 정렬한 목록. 공정성 보정에 쓴다. */
export const PIECES_SMALL_FIRST: readonly PieceShape[] = [...PIECES].sort(
  (a, b) => a.cells.length - b.cells.length || PIECES.indexOf(a) - PIECES.indexOf(b),
);
