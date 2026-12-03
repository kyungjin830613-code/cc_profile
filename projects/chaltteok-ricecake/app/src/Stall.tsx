// 가게 꾸미기 그림: 꾸미기 단계(decor)가 오를수록 떡집 무대가 하나씩 화려해진다. 누를 수 없는 배경.
const INK = '#2b1720';

const pot = (flower: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 70"><path d="M30 34 q-10 -16 0 -26 q10 10 0 26z" fill="#6cc46a" stroke="${INK}" stroke-width="3"/><circle cx="18" cy="22" r="8" fill="${flower}" stroke="${INK}" stroke-width="3"/><circle cx="42" cy="18" r="8" fill="${flower}" stroke="${INK}" stroke-width="3"/><circle cx="30" cy="10" r="7" fill="#fff" stroke="${INK}" stroke-width="3"/><path d="M12 36 h36 l-5 30 h-26z" fill="#c8693c" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></svg>`;

const lantern = (top: string, bottom: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 80"><path d="M20 0v12" stroke="${INK}" stroke-width="3"/><rect x="6" y="12" width="28" height="44" rx="12" fill="${top}" stroke="${INK}" stroke-width="3"/><rect x="7.5" y="34" width="25" height="20" rx="9" fill="${bottom}"/><rect x="6" y="12" width="28" height="44" rx="12" fill="none" stroke="${INK}" stroke-width="3"/><path d="M14 58v14M20 58v18M26 58v14" stroke="#e0457b" stroke-width="3" stroke-linecap="round"/></svg>`;

const cauldron = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 70"><path d="M26 18 q-6 -10 0 -16M40 16 q-6 -10 0 -16M54 18 q-6 -10 0 -16" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".9"/><path d="M8 26 h64 q0 38 -32 38 q-32 0 -32 -38z" fill="#3b3b44" stroke="${INK}" stroke-width="3"/><rect x="4" y="22" width="72" height="8" rx="4" fill="#565663" stroke="${INK}" stroke-width="3"/></svg>`;

const src = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export function Stall({ decor }: { decor: number }) {
  return (
    <div className={`stall d${decor}`} aria-hidden>
      <div className={`roof${decor >= 2 ? ' striped' : ''}`} />
      {decor >= 1 && <div className={`signboard${decor >= 7 ? ' gold' : ''}`}>찰떡 떡집</div>}
      {decor >= 4 && (
        <>
          <img className="lantern l" src={src(lantern('#e8505b', '#3a6fd8'))} alt="" />
          <img className="lantern r" src={src(lantern('#e8505b', '#3a6fd8'))} alt="" />
        </>
      )}
      {decor >= 5 && <div className="showcase" />}
      {decor >= 3 && (
        <>
          <img className="pot l" src={src(pot('#ff8fb4'))} alt="" />
          <img className="pot r" src={src(pot('#ffd84d'))} alt="" />
        </>
      )}
      {decor >= 6 && <img className="cauldron" src={src(cauldron)} alt="" />}
    </div>
  );
}
