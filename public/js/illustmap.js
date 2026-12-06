// 그림 지도 — 위성 사진 대신 쓰는 따뜻한 일러스트
//
// ⚠️ 아직 성읍민속마을 앱의 그림(초가집 · 성곽 · 귤밭)과 범위(B) 그대로입니다.
//    숨비소리길(하도리 해안, 약 33.519~33.530 / 126.858~126.897)에 맞는 해안 그림으로 다시 그리기 전까지
//    앱은 위성 지도를 기본으로 씁니다 (app.js 의 mapStyle).
//
// · 위도·경도를 그림 좌표(가로 1000 × 세로 816, 1칸 ≈ 0.88m)로 바꿔 그린 SVG 를 Leaflet 지도 위에 깐다.
//   그래서 명소 핀 · 코스 경로 · 내 위치(GPS)는 위성 지도일 때와 똑같은 자리에 놓인다.
// · 성곽 · 길 · 집 배치는 실제 마을을 단순하게 옮긴 그림이라 실제 모양과 조금 다르다.
//   성곽 모양은 WALL, 길은 ROADS 의 점을 옮기면 바뀐다 (점 = [가로, 세로] 그림 좌표).
// · 집 · 나무 · 밭은 고정 시드 난수로 흩뿌려서 열 때마다 같은 그림이 나온다.
(() => {
  const B = { n: 33.3905, s: 33.384, w: 126.7965, e: 126.806 }; // 그림이 덮는 범위
  const W = 1000, H = 816;
  const X = (lng) => ((lng - B.w) / (B.e - B.w)) * W;
  const Y = (lat) => ((B.n - lat) / (B.n - B.s)) * H;
  const f = (n) => Math.round(n * 10) / 10;

  // ── 마을 뼈대 (그림 좌표) ──
  // 성곽: 남문(0) → 서쪽 → 서문(4) → 북쪽 → 동문(11) → 남쪽으로 한 바퀴
  const WALL = [[579, 594], [455, 585], [335, 556], [262, 470], [250, 400], [282, 290], [352, 210], [470, 172], [600, 178], [700, 215], [772, 300], [792, 385], [770, 480], [700, 560]];
  const GATES = [0, 4, 11];
  // 큰길(w: 굵기)과 골목
  const ROADS = [
    { w: 1, pts: [[592, 816], [586, 700], [579, 594], [566, 500], [556, 420], [530, 340], [505, 250]] }, // 남문 ~ 북쪽 큰길
    { w: 1, pts: [[0, 436], [120, 422], [250, 400], [340, 412], [450, 418], [556, 420], [680, 402], [792, 385], [900, 372], [1000, 376]] }, // 서문 ~ 동문 큰길
    { w: 0.6, pts: [[340, 412], [352, 500], [420, 562]] },
    { w: 0.6, pts: [[450, 418], [440, 320], [470, 250]] },
    { w: 0.6, pts: [[680, 402], [672, 500], [640, 575]] },
    { w: 0.6, pts: [[556, 420], [640, 452], [720, 470]] },
    { w: 0.6, pts: [[530, 340], [620, 330], [705, 300]] },
    { w: 0.6, pts: [[505, 250], [600, 240], [690, 250]] },
    { w: 0.6, pts: [[440, 320], [360, 300], [300, 330]] },
  ];

  // ── 도구 ──
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const rr = (a, b) => a + rnd() * (b - a);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  // Catmull-Rom 곡선: 점들을 부드럽게 잇는 SVG 경로 + 판정용 점 목록
  function curve(pts, closed) {
    const n = pts.length, segs = closed ? n : n - 1;
    const get = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
    let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    const samples = [];
    for (let i = 0; i < segs; i++) {
      const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
      for (let k = 0; k < 10; k++) {
        const t = k / 10, mt = 1 - t;
        samples.push([0, 1].map((j) => mt ** 3 * p1[j] + 3 * mt * mt * t * c1[j] + 3 * mt * t * t * c2[j] + t ** 3 * p2[j]));
      }
    }
    if (!closed) samples.push(pts[n - 1]);
    return { d: closed ? d + 'Z' : d, samples };
  }
  const inside = (p, poly) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const near = (p, pts) => Math.min(...pts.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])));

  // ── 그림 조각 (한 번만 정의해 두고 <use> 로 찍어 냄) ──
  const INK = '#4a3a2a';
  const DEFS = `
    <radialGradient id="ill-glow"><stop offset="0" stop-color="#ffe29a" stop-opacity=".95"/><stop offset=".35" stop-color="#ffb347" stop-opacity=".5"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
    <g id="ill-lantern"><path d="M0 -9V-6" stroke="#3b2414" stroke-width=".8"/><rect x="-2.6" y="-6.2" width="5.2" height="1.4" rx=".5" fill="#3b2414"/><path d="M-3 -4.8Q-3.6 -1.5 -3 1.2H3Q3.6 -1.5 3 -4.8Z" fill="#d6303d"/><path d="M-3 1.2Q-3.2 3.4 -2 5H2Q3.2 3.4 3 1.2Z" fill="#2c50a6"/><ellipse cy="0" rx="1.6" ry="3.4" fill="#ffe7a0" opacity=".85"/></g>
    <g id="ill-house">
      <ellipse cx="2" cy="9" rx="15" ry="3.6" fill="rgba(70,45,20,.2)"/>
      <rect x="-12" y="-2" width="24" height="10.5" rx="2" fill="#6f6a60" stroke="${INK}" stroke-width="1"/>
      <path d="M-9 1h4M-2 5h5M5 1.5h4M-8 6h3" stroke="#57534b" stroke-width="1"/>
      <rect x="-3" y="2" width="6" height="6.5" rx=".8" fill="#8a5d34" stroke="${INK}" stroke-width=".8"/>
      <path d="M-15.5 0.5Q-15.5 -13.5 0 -13.5Q15.5 -13.5 15.5 0.5Q0 3.2 -15.5 0.5Z" fill="#e3bf72" stroke="#5a4325" stroke-width="1.1"/>
      <path d="M-10.5 -9.5Q0 -11.6 10.5 -9.5M-13.6 -5.2Q0 -8 13.6 -5.2M-14.8 -1.2Q0 -3.8 14.8 -1.2M-6.5 -13Q-8.6 -6 -9.6 1.4M0 -13.5V2.2M6.5 -13Q8.6 -6 9.6 1.4" stroke="#b08a43" stroke-width=".8" fill="none"/>
    </g>
    <g id="ill-giwa">
      <ellipse cx="2" cy="12" rx="23" ry="4.5" fill="rgba(70,45,20,.2)"/>
      <rect x="-19" y="8" width="38" height="4.5" rx="1" fill="#8a8377" stroke="${INK}"/>
      <rect x="-16" y="-3" width="32" height="11.5" fill="#f0e4cc" stroke="${INK}"/>
      <path d="M-12 -3V8.5M-4 -3V8.5M4 -3V8.5M12 -3V8.5" stroke="#8a5d34" stroke-width="1.8"/>
      <path d="M-25 -1.5Q-17 -4 -14.5 -13H14.5Q17 -4 25 -1.5Q0 -4.5 -25 -1.5Z" fill="#5c6472" stroke="#2f3440" stroke-width="1.1"/>
      <path d="M-15 -13H15" stroke="#2f3440" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M-10 -12L-13.5 -3.5M-4 -12L-5 -3.2M2 -12V-3.2M8 -12L9.5 -3.3M13 -12L17 -3.6" stroke="#7b8494" stroke-width=".8"/>
    </g>
    <g id="ill-gate">
      <ellipse cx="2" cy="13" rx="24" ry="4.2" fill="rgba(70,45,20,.22)"/>
      <rect x="-19" y="-2" width="38" height="15" rx="2" fill="#655f55" stroke="#2f2a24" stroke-width="1.1"/>
      <path d="M-15 2h6M-6 6h5M8 2h6M10 8h5M-14 9h4" stroke="#4c473f" stroke-width="1.1"/>
      <path d="M-6.5 13V5Q0 -1.5 6.5 5V13Z" fill="#2e2a25"/>
      <rect x="-12" y="-9.5" width="24" height="7.5" fill="#ecdfc6" stroke="#2f2a24"/>
      <path d="M-6 -9.5V-2M0 -9.5V-2M6 -9.5V-2" stroke="#8a5d34" stroke-width="1.2"/>
      <path d="M-18 -8.5Q-11 -11.5 -8.5 -17H8.5Q11 -11.5 18 -8.5Q0 -11.5 -18 -8.5Z" fill="#5c6472" stroke="#2f3440" stroke-width="1.1"/>
    </g>
    <g id="ill-tree">
      <ellipse cx="2.5" cy="9.5" rx="10.5" ry="3" fill="rgba(70,45,20,.2)"/>
      <path d="M-1.8 9.5L-1.1 -1H1.1L1.8 9.5Z" fill="#7a5232" stroke="#3f2c1c" stroke-width=".8"/>
      <circle cx="-4.5" cy="-3" r="6.6" fill="#6a9a42" stroke="#3f5f2a" stroke-width=".9"/>
      <circle cx="4.5" cy="-3.5" r="6.6" fill="#6a9a42" stroke="#3f5f2a" stroke-width=".9"/>
      <circle cx="0" cy="-9.5" r="7.2" fill="#7caa4e" stroke="#3f5f2a" stroke-width=".9"/>
      <circle cx="-2.4" cy="-11" r="2.6" fill="#a2c975"/><circle cx="-6" cy="-4" r="1.6" fill="#8fbb61"/>
    </g>
    <g id="ill-orange">
      <circle r="3.4" fill="#4f7f35" stroke="#355a22" stroke-width=".7"/>
      <circle cx="-1.2" cy="-.6" r=".95" fill="#f39a2b"/><circle cx="1.3" cy=".8" r=".95" fill="#f39a2b"/>
    </g>
    <g id="ill-dol">
      <ellipse cx="1.2" cy="7.5" rx="5.5" ry="1.7" fill="rgba(70,45,20,.22)"/>
      <path d="M-3.6 7.5V-1Q-3.6 -3 0 -3Q3.6 -3 3.6 -1V7.5Z" fill="#6b6862" stroke="#2f2c28" stroke-width=".8"/>
      <ellipse cy="-5" rx="3.6" ry="3" fill="#6b6862" stroke="#2f2c28" stroke-width=".8"/>
      <path d="M-4.2 -6.4Q0 -10.4 4.2 -6.4Z" fill="#57544f" stroke="#2f2c28" stroke-width=".8"/>
    </g>`;

  // ── 마을의 생기 (마이크로 애니메이션) ──
  // 지도를 확대하면 나타남:  life-near (17.25단계~) 길을 걷는 주민 · 밭의 조랑말 · 하늘의 새
  //                         life-close (18.25단계~) 마당의 닭 · 흑돼지 · 돌담 위 고양이 · 문 앞 강아지 · 나비
  // 움직임은 SVG 자체 애니메이션(SMIL). 화면에 안 보일 때는 IllustMap.addTo 가 멈춰 둠.
  const loop = (attrs) => `repeatCount="indefinite" ${attrs}`;
  const spin = (vals, dur, extra = '') => `<animateTransform attributeName="transform" type="rotate" values="${vals}" dur="${dur}" ${loop(extra)}/>`;
  const SKIN = '#f6d7b8';
  // 주민: 갈옷 입은 사람 (hat: 'straw' 정동벌립 | 'basket' 머리에 이은 바구니 | 'none')
  function villager(cloth, hat) {
    const headwear = hat === 'straw'
      ? `<ellipse cy="-12.7" rx="3.6" ry=".95" fill="#d9b25e" stroke="${INK}" stroke-width=".5"/><path d="M-1.9 -12.7Q0 -15.4 1.9 -12.7Z" fill="#d9b25e" stroke="${INK}" stroke-width=".5"/>`
      : hat === 'basket'
        ? `<path d="M-1.6 -13.1Q0 -14.2 1.6 -13.1Z" fill="#3b2a1c"/><rect x="-2.7" y="-16.3" width="5.4" height="2.6" rx=".9" fill="#c99a4a" stroke="${INK}" stroke-width=".5"/><path d="M-2.2 -15h4.4" stroke="#9b7232" stroke-width=".4"/>`
        : `<path d="M-2 -11.8Q-2.2 -14 0 -14Q2.2 -14 2 -11.8Q0 -12.8 -2 -11.8Z" fill="#3b2a1c"/>`;
    const leg = (x, from) => `<path d="M${x} -4.2L${x} -.2" stroke="${INK}" stroke-width="1.3" stroke-linecap="round">${spin(`${from} ${x} -4.2;${-from} ${x} -4.2;${from} ${x} -4.2`, '.62s')}</path>`;
    return `<ellipse cy=".4" rx="3.2" ry=".9" fill="rgba(70,45,20,.25)"/>
      ${leg(-1, 20)}${leg(1, -20)}
      <g><animateTransform attributeName="transform" type="translate" values="0 0;0 -.55;0 0" dur=".31s" ${loop('')}/>
        <path d="M-2.7 -4Q-2.9 -9.2 0 -9.6Q2.9 -9.2 2.7 -4Z" fill="${cloth}" stroke="${INK}" stroke-width=".6"/>
        <path d="M-2.6 -8L-3.6 -5.2M2.6 -8L3.6 -5.2" stroke="${cloth}" stroke-width="1.2" stroke-linecap="round"/>
        <circle cy="-11.3" r="2.15" fill="${SKIN}" stroke="${INK}" stroke-width=".6"/>
        <circle cx="-.7" cy="-11.3" r=".28" fill="${INK}"/><circle cx=".7" cy="-11.3" r=".28" fill="${INK}"/>
        ${headwear}
      </g>`;
  }
  function chicken(c = '#fbf7ee') {
    return `<ellipse cx=".3" cy="2.1" rx="2.4" ry=".6" fill="rgba(70,45,20,.22)"/>
      <path d="M-.6 1.9v1M.6 1.9v1" stroke="#d98a2b" stroke-width=".45"/>
      <path d="M-3 -.8L-3.9 -2.6L-2.2 -1.4Z" fill="${c}" stroke="${INK}" stroke-width=".4"/>
      <ellipse cy=".2" rx="2.6" ry="1.9" fill="${c}" stroke="${INK}" stroke-width=".5"/>
      <g>${spin('0 1.5 -.8;0 1.5 -.8;48 1.5 -.8;0 1.5 -.8;48 1.5 -.8;0 1.5 -.8', '2.3s', 'keyTimes="0;.45;.55;.65;.75;1"')}
        <circle cx="2.1" cy="-1.7" r="1.15" fill="${c}" stroke="${INK}" stroke-width=".45"/>
        <path d="M1.6 -2.9q.5 -.7 1 0q.5 -.6.8.2" fill="#e0453a"/><path d="M3.2 -1.8l1 .3l-1 .3z" fill="#e8a23a"/>
        <circle cx="2.4" cy="-1.9" r=".22" fill="${INK}"/>
      </g>`;
  }
  const pig = () => `<ellipse cx=".5" cy="2.6" rx="4.6" ry=".9" fill="rgba(70,45,20,.25)"/>
      <path d="M-2.6 1.4v1.4M-1 1.6v1.3M1.4 1.6v1.3M2.8 1.4v1.4" stroke="#1e1a18" stroke-width=".9" stroke-linecap="round"/>
      <ellipse cy="-.2" rx="4.2" ry="2.5" fill="#2b2522" stroke="#141110" stroke-width=".5"/>
      <path d="M-4 -.6q-1.4 -.6 -.9 -1.4" stroke="#2b2522" stroke-width=".6" fill="none">${spin('0 -4 -.6;25 -4 -.6;0 -4 -.6', '.5s')}</path>
      <path d="M2.4 -2.3l.8 -1.2l.6 1.2z" fill="#2b2522"/>
      <ellipse cx="4.1" cy=".1" rx=".9" ry=".75" fill="#d49a9a" stroke="#141110" stroke-width=".35"/>
      <circle cx="3" cy="-1" r=".25" fill="#fff"/>`;
  // 제주 조랑말: 고개를 숙여 풀을 뜯었다 들었다
  const pony = (c = '#8a5a32') => `<ellipse cx=".5" cy="4.3" rx="6" ry="1.1" fill="rgba(70,45,20,.22)"/>
      <path d="M-3.6 1v3.2M-2 1.2v3.1M2.4 1.2v3.1M3.8 1v3.2" stroke="#4a2f1a" stroke-width="1.1" stroke-linecap="round"/>
      <path d="M-5 -1.2q-1.8 1 -1.4 3.4" stroke="#3b2414" stroke-width="1.1" fill="none" stroke-linecap="round">${spin('0 -5 -1.2;14 -5 -1.2;-6 -5 -1.2;0 -5 -1.2', '1.6s')}</path>
      <ellipse cy="-.2" rx="5" ry="2.6" fill="${c}" stroke="#3b2414" stroke-width=".55"/>
      <g>${spin('0 3.6 -1.2;0 3.6 -1.2;62 3.6 -1.2;62 3.6 -1.2;0 3.6 -1.2', '7s', 'keyTimes="0;.35;.45;.85;1"')}
        <path d="M3.4 -1.5L5.6 -5.2L7.6 -4.4L5.2 -.6Z" fill="${c}" stroke="#3b2414" stroke-width=".55" stroke-linejoin="round"/>
        <path d="M3.6 -1.8L5.2 -5.4" stroke="#3b2414" stroke-width=".9"/>
        <circle cx="6.1" cy="-4.4" r=".25" fill="#1a120c"/>
      </g>`;
  const cat = () => `<ellipse cx="0" cy="1.6" rx="2.6" ry=".6" fill="rgba(0,0,0,.25)"/>
      <path d="M1.8 1.2q2.6 -.2 2.2 -3" stroke="#e39a4b" stroke-width=".9" fill="none" stroke-linecap="round">${spin('0 1.8 1.2;-28 1.8 1.2;8 1.8 1.2;0 1.8 1.2', '2.6s')}</path>
      <path d="M-2.2 1.4Q-2.6 -2.4 0 -2.6Q2.4 -2.4 2 1.4Z" fill="#e39a4b" stroke="${INK}" stroke-width=".45"/>
      <circle cy="-3.6" r="1.7" fill="#e39a4b" stroke="${INK}" stroke-width=".45"/>
      <path d="M-1.5 -4.6l.1 -1.4l1 .9M1.5 -4.6l-.1 -1.4l-1 .9" fill="#e39a4b" stroke="${INK}" stroke-width=".4"/>
      <path d="M-.7 -3.8h.4M.3 -3.8h.4" stroke="${INK}" stroke-width=".35"><animate attributeName="opacity" values="1;1;0;1" keyTimes="0;.9;.95;1" dur="3.4s" ${loop('')}/></path>`;
  const dog = () => `<ellipse cx=".3" cy="2.5" rx="3.6" ry=".8" fill="rgba(70,45,20,.22)"/>
      <path d="M-2 1v1.5M-.8 1.1v1.4M1.4 1.1v1.4M2.4 1v1.5" stroke="${INK}" stroke-width=".7" stroke-linecap="round"/>
      <path d="M-3.1 -.6q-1.6 -1 -1.2 -2.4" stroke="${INK}" stroke-width=".55" fill="#f4efe4">${spin('0 -3.1 -.6;30 -3.1 -.6;-10 -3.1 -.6;0 -3.1 -.6', '.36s')}</path>
      <ellipse cy="-.1" rx="3.2" ry="1.8" fill="#f4efe4" stroke="${INK}" stroke-width=".5"/>
      <circle cx="2.8" cy="-1.9" r="1.5" fill="#f4efe4" stroke="${INK}" stroke-width=".5"/>
      <path d="M2 -3.1l.3 -1.3l.9 1M3.4 -3.1l.4 -1.2l.7 1.1" fill="#f4efe4" stroke="${INK}" stroke-width=".4"/>
      <circle cx="3.2" cy="-2" r=".25" fill="${INK}"/><circle cx="4.2" cy="-1.6" r=".35" fill="${INK}"/>`;
  // 새: 날갯짓 모양을 바꿔 가며 화면을 가로질러 날아감
  const birdWings = `<path d="M-3 0Q-1.5 -1.6 0 0Q1.5 -1.6 3 0" fill="none" stroke="#3a332c" stroke-width=".9" stroke-linecap="round">
      <animate attributeName="d" values="M-3 0Q-1.5 -1.6 0 0Q1.5 -1.6 3 0;M-3 -1.4Q-1.5 1.1 0 0Q1.5 1.1 3 -1.4;M-3 0Q-1.5 -1.6 0 0Q1.5 -1.6 3 0" dur=".46s" ${loop('')}/></path>`;
  const butterfly = (c) => `<g>${'<animateTransform attributeName="transform" type="scale" values="1 1;.25 1;1 1" dur=".28s" repeatCount="indefinite"/>'}
      <path d="M0 0C-2.2 -2.6 -3.4 -.4 0 0C-2.6 1.6 -1.2 2.6 0 0Z" fill="${c}" stroke="${INK}" stroke-width=".3"/>
      <path d="M0 0C2.2 -2.6 3.4 -.4 0 0C2.6 1.6 1.2 2.6 0 0Z" fill="${c}" stroke="${INK}" stroke-width=".3"/></g>`;

  // 경로 길이(그림 단위) → 걷는 시간
  const pathLen = (pts) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
  // 정해진 길을 따라 오가기 (갔다가 돌아옴)
  const travel = (d, dur, begin, inner, cls = 'life-near') => `<g class="${cls} life-hop"><g>
      <animateMotion path="${d}" dur="${f(dur)}s" begin="${f(-begin)}s" ${loop('keyPoints="0;1;0" keyTimes="0;.5;1" calcMode="linear"')}/>${inner}</g></g>`;
  // 한 자리에서 꼼지락 (작은 고리 모양으로 왔다 갔다)
  // (위치는 바깥 g 의 transform 속성, 확대할 때 폴짝 뛰는 CSS 애니메이션은 안쪽 g — 같은 요소에 두면 CSS 가 위치를 덮어씀)
  const wander = (x, y, r, dur, inner, cls, s = 1) => `<g transform="translate(${f(x)} ${f(y)})"><g class="${cls} life-hop"><g>
      <animateMotion path="M0 0C${f(r)} ${f(-r * 0.5)} ${f(r)} ${f(r * 0.6)} 0 ${f(r * 0.3)}C${f(-r)} 0 ${f(-r * 0.8)} ${f(-r * 0.6)} 0 0" dur="${f(dur)}s" begin="${f(-rr(0, dur))}s" ${loop('')}/>
      <g transform="scale(${s})">${inner}</g></g></g></g>`;

  function life({ roads, housePts, fieldCells, wall, grove, gates }) {
    const out = [];
    const CLOTH = ['#c9772e', '#b8692a', '#d08a45', '#f3efe6', '#7d8b5a'];
    const HATS = ['straw', 'basket', 'none', 'straw'];
    // 길 위의 주민들: 길마다 1~2명, 걷는 속도는 조금씩 다르게
    roads.forEach((r, i) => {
      const len = pathLen(r.samples);
      const n = r.w === 1 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const dur = (len / rr(5, 8)) * 2; // 왕복
        out.push(travel(r.d, dur, rr(0, dur), `<g transform="translate(${f(rr(-3, 3))} 0) scale(1.6)">${villager(pick(CLOTH), HATS[(i + k) % HATS.length])}</g>`));
      }
    });
    // 밭에서 풀 뜯는 조랑말
    [0.15, 0.42, 0.7, 0.9].forEach((q) => {
      const c = fieldCells[Math.floor(q * fieldCells.length)];
      if (c) out.push(wander(c[0], c[1], 8, rr(16, 24), pony(pick(['#8a5a32', '#6b4426', '#a9774a'])), 'life-near', 1.7));
    });
    // 마당의 닭 (두세 마리씩)
    housePts.filter((_, i) => i % 7 === 3).forEach((p) => {
      const n = 2 + (rnd() < 0.5 ? 1 : 0);
      for (let k = 0; k < n; k++) out.push(wander(p[0] + rr(-12, 12), p[1] + rr(9, 14), 3, rr(6, 10), chicken(k ? '#fbf7ee' : '#c9813f'), 'life-close', 1.3));
    });
    // 흑돼지 (집 뒤 돗통시 근처에서 어슬렁)
    housePts.filter((_, i) => i % 13 === 6).forEach((p) => out.push(wander(p[0] - 14, p[1] + 6, 6, rr(12, 18), pig(), 'life-close', 1.3)));
    // 성벽 위 고양이, 문 앞 강아지
    [37, 71, 112].forEach((i) => { const p = wall.samples[i]; if (p) out.push(`<g transform="translate(${f(p[0])} ${f(p[1] - 6)}) scale(1.5)"><g class="life-close life-hop">${cat()}</g></g>`); });
    gates.forEach(([x, y], i) => out.push(wander(x + (i % 2 ? -26 : 26), y + 14, 4, rr(5, 8), dog(), 'life-close', 1.5)));
    // 느티나무 숲과 밭 위의 나비
    const flutter = (x, y, c) => wander(x, y, 10, rr(5, 8), butterfly(c), 'life-close', 1.4);
    if (grove) { out.push(flutter(grove.p[0] + 30, grove.p[1] - 22, '#f6d36b')); out.push(flutter(grove.p[0] - 30, grove.p[1] + 4, '#ffffff')); }
    fieldCells.filter((_, i) => i % 11 === 5).forEach((c) => out.push(flutter(c[0], c[1] - 10, pick(['#f6d36b', '#ffffff', '#f3a6c8']))));
    // 하늘을 가로지르는 새 떼
    [['M-40 220Q300 120 620 190T1040 150', 0], ['M1040 520Q700 430 420 470T-40 380', 9], ['M-40 650Q260 560 560 610T1040 560', 17]].forEach(([d, b]) => {
      [[0, 0], [-7, 4], [-5, -5]].forEach(([dx, dy], k) => out.push(`<g class="life-near"><g>
        <animateMotion path="${d}" dur="30s" begin="${-(b + k * 0.25)}s" ${loop('')}/><g transform="translate(${dx} ${dy}) scale(1.5)">${birdWings}</g></g></g>`));
    });
    return `<g class="ill-life">${out.join('')}</g>`;
  }

  let cached = null;
  function build() {
    if (cached) return cached;
    seed = 11;
    const wall = curve(WALL, true);
    const roads = ROADS.map((r) => ({ ...r, ...curve(r.pts, false) }));
    const roadPts = roads.flatMap((r) => r.samples);
    const spots = (window.SPOTS || []).filter((s) => s.lat != null).map((s) => ({ id: s.id, cat: s.category, p: [X(s.lng), Y(s.lat)] }));
    const spotPts = spots.map((s) => s.p);
    const grove = spots.find((s) => s.id === 'trees');
    const out = [];
    const fieldCells = [], housePts = []; // 동물·주민을 놓을 자리 (밭 가운데, 집 마당)

    // 1) 바탕 + 오름(둥근 언덕)
    out.push(`<rect width="${W}" height="${H}" fill="#e2dab0"/>`);
    out.push(`<path d="M690 -20Q860 -40 1020 70V-20Z" fill="#9fbf74" stroke="#6f8f4a" stroke-width="2"/><path d="M760 10Q880 -5 990 50" stroke="#86a95c" stroke-width="2" fill="none"/>`);
    out.push(`<path d="M-20 120Q60 20 230 -20H-20Z" fill="#aac67f" stroke="#6f8f4a" stroke-width="2"/>`);
    out.push(`<path d="M-20 700Q90 640 200 836H-20Z" fill="#a8c47c" stroke="#6f8f4a" stroke-width="2"/>`);

    // 2) 성 밖: 돌담(밭담)으로 둘러싼 밭과 귤밭
    const FIELD = ['#d3dc9b', '#e6d98e', '#c3d68e', '#dbcf9a', '#cfe0a6', '#e3d6a2'];
    for (let gy = -10; gy < H; gy += 68) {
      for (let gx = -10; gx < W; gx += 86) {
        const c = [gx + 43, gy + 34];
        if (inside(c, wall.samples) || near(c, wall.samples) < 46) continue;
        const j = () => rr(-5, 5);
        const q = [[gx + 4 + j(), gy + 4 + j()], [gx + 82 + j(), gy + 4 + j()], [gx + 82 + j(), gy + 64 + j()], [gx + 4 + j(), gy + 64 + j()]];
        const d = `M${q.map((p) => `${f(p[0])} ${f(p[1])}`).join('L')}Z`;
        const orchard = rnd() < 0.3;
        if (!orchard) fieldCells.push([gx + 43, gy + 34]);
        out.push(`<path d="${d}" fill="${orchard ? '#c4d898' : pick(FIELD)}" stroke="#6d685e" stroke-width="2.6" stroke-dasharray="3.6 2.2" stroke-linejoin="round"/>`);
        if (orchard) {
          for (let oy = gy + 16; oy < gy + 60; oy += 12) for (let ox = gx + 16; ox < gx + 76; ox += 12) out.push(`<use href="#ill-orange" x="${f(ox + rr(-1, 1))}" y="${f(oy)}"/>`);
        } else if (rnd() < 0.6) {
          // 밭고랑
          const a = rnd() < 0.5;
          for (let k = 1; k < 6; k++) out.push(a
            ? `<path d="M${gx + 10} ${gy + k * 11}H${gx + 76}" stroke="rgba(120,100,50,.18)" stroke-width="1.6"/>`
            : `<path d="M${gx + k * 14} ${gy + 10}V${gy + 58}" stroke="rgba(120,100,50,.18)" stroke-width="1.6"/>`);
        }
      }
    }

    // 3) 성 안 마당 바탕
    out.push(`<path d="${wall.d}" fill="#f2e6c6"/>`);

    // 4) 길 (흙길: 가장자리 → 가운데 → 자갈 점)
    roads.forEach((r) => out.push(`<path d="${r.d}" fill="none" stroke="#c4a46e" stroke-width="${f(17 * r.w)}" stroke-linecap="round" stroke-linejoin="round"/>`));
    roads.forEach((r) => out.push(`<path d="${r.d}" fill="none" stroke="#e6d1a1" stroke-width="${f(12.5 * r.w)}" stroke-linecap="round" stroke-linejoin="round"/>`));
    roads.filter((r) => r.w === 1).forEach((r) => out.push(`<path d="${r.d}" fill="none" stroke="#cfb47e" stroke-width="2" stroke-dasharray="1 11" stroke-linecap="round"/>`));

    // 5) 집 · 나무 자리 정하기 (길과 명소 핀 자리는 비워 둠)
    const things = []; // { y, svg }
    const yards = [];
    const avoidSpot = (p, r) => near(p, spotPts) < r;
    for (let gy = 150; gy < 640; gy += 31) {
      for (let gx = 200; gx < 840; gx += 35) {
        const p = [gx + rr(-7, 7) + ((gy / 31) % 2) * 17, gy + rr(-5, 5)];
        const inTown = inside(p, wall.samples) && near(p, wall.samples) > 24;
        if (!inTown) continue;
        if (near(p, roadPts) < 15 || avoidSpot(p, 22)) continue;
        if (grove && Math.hypot(p[0] - grove.p[0], p[1] - grove.p[1]) < 48) continue;
        if (rnd() < 0.8) {
          housePts.push(p);
          yards.push(`<rect x="${f(p[0] - 19)}" y="${f(p[1] - 12)}" width="38" height="29" rx="10" fill="#ecdcb4" stroke="#6a655b" stroke-width="2.2" stroke-dasharray="3 1.7"/>`);
          things.push({ y: p[1], svg: `<use href="#ill-house" transform="translate(${f(p[0])} ${f(p[1])}) scale(${f(rr(0.85, 1.05))})"/>` });
          if (rnd() < 0.35) things.push({ y: p[1] + 9, svg: `<use href="#ill-tree" transform="translate(${f(p[0] + rr(10, 15))} ${f(p[1] + 9)}) scale(.7)"/>` });
        } else {
          things.push({ y: p[1], svg: `<use href="#ill-tree" transform="translate(${f(p[0])} ${f(p[1])}) scale(${f(rr(0.9, 1.25))})"/>` });
        }
      }
    }
    // 성 밖 바로 옆 초가집 몇 채
    for (let i = 0; i < 70; i++) {
      const p = [rr(140, 900), rr(120, 720)];
      const d = near(p, wall.samples);
      if (inside(p, wall.samples) || d < 34 || d > 95 || near(p, roadPts) < 16 || avoidSpot(p, 24) || rnd() < 0.45) continue;
      things.push({ y: p[1], svg: `<use href="#ill-house" transform="translate(${f(p[0])} ${f(p[1])}) scale(.9)"/>` });
    }
    // 명소 자리의 큰 그림: 관아·향교는 기와집, 느티나무 숲, 남문 앞 돌하르방
    spots.forEach((s) => {
      const [x, y] = s.p;
      if (s.cat === 'gov') things.push({ y: y + 8, svg: `<use href="#ill-giwa" transform="translate(${f(x)} ${f(y + 8)}) scale(1.35)"/>` });
      if (s.id === 'dolharubang') [[-12, 0], [12, 0]].forEach(([dx, dy]) => things.push({ y: y + dy + 4, svg: `<use href="#ill-dol" transform="translate(${f(x + dx)} ${f(y + dy + 4)}) scale(1.6)"/>` }));
    });
    if (grove) [[-24, -6, 2], [16, -14, 2.3], [26, 14, 1.9], [-14, 20, 2.1], [2, 2, 2.6]].forEach(([dx, dy, s]) =>
      things.push({ y: grove.p[1] + dy, svg: `<use href="#ill-tree" transform="translate(${f(grove.p[0] + dx)} ${f(grove.p[1] + dy)}) scale(${s})"/>` }));
    // 성곽 둘레를 따라 듬성듬성 나무
    wall.samples.forEach((p, i) => { if (i % 9 === 4 && rnd() < 0.7) things.push({ y: p[1] + 20, svg: `<use href="#ill-tree" transform="translate(${f(p[0] + rr(-6, 6))} ${f(p[1] + 22)}) scale(.95)"/>` }); });

    out.push(...yards);

    // 6) 성곽 (현무암 돌을 쌓은 모양) + 문루
    out.push(`<path d="${wall.d}" fill="none" stroke="#3a342d" stroke-width="22" stroke-linejoin="round"/>`);
    // 크기가 제각각인 돌을 두 줄로 엇갈려 쌓은 모양 (일정한 간격이면 철길처럼 보여서 길이를 섞음)
    out.push(`<path d="${wall.d}" fill="none" stroke="#6f695f" stroke-width="17" stroke-dasharray="11 2.2 7 2.2 13 2.2 8 2.2 9 2.2" stroke-linejoin="round"/>`);
    out.push(`<path d="${wall.d}" fill="none" stroke="#8d877b" stroke-width="7" stroke-dasharray="6 5 9 4 5 6 8 4" stroke-dashoffset="4" stroke-linecap="round"/>`);
    out.push(`<path d="${wall.d}" fill="none" stroke="#a39d90" stroke-width="2" stroke-dasharray="3 14 2 17" stroke-dashoffset="9" stroke-linecap="round" transform="translate(-1.5 -3)"/>`);
    GATES.forEach((gi) => {
      const [x, y] = WALL[gi];
      things.push({ y: y + 4, svg: `<use href="#ill-gate" transform="translate(${x} ${y - 4}) scale(1.4)"/>` });
    });

    // 7) 앞(아래)에 있는 것이 위에 그려지도록 세로 위치 순서로
    things.sort((a, b) => a.y - b.y).forEach((t) => out.push(t.svg));

    // 8) 시간대·날씨 테마 (지도 상자의 data-time / data-weather 에 따라 CSS 가 켜고 끔)
    //    노을빛 · 밤 어둠은 그림 안에 깔아서 명소 핀(그림 위 층)은 어두워지지 않음
    out.push(`<rect class="ill-tint ill-sunset" width="${W}" height="${H}" fill="#ff7a3c"/>`);
    out.push(`<rect class="ill-tint ill-rain" width="${W}" height="${H}" fill="#5b6f8c"/>`);
    out.push(`<rect class="ill-tint ill-night" width="${W}" height="${H}" fill="#101a4a"/>`);
    // 밤: 성문마다 청사초롱 + 집집마다 창문 불빛 (반짝반짝)
    const glows = [];
    housePts.forEach((p, i) => { if (i % 3 === 0) glows.push(`<circle class="ill-glow g${i % 4}" cx="${f(p[0])}" cy="${f(p[1] + 3)}" r="${f(rr(16, 24))}" fill="url(#ill-glow)"/>`); });
    GATES.forEach((gi) => {
      const [x, y] = WALL[gi];
      glows.push(`<circle class="ill-glow g1" cx="${x}" cy="${y - 6}" r="42" fill="url(#ill-glow)"/>`);
      [-26, 26].forEach((dx) => glows.push(`<use href="#ill-lantern" class="ill-lamp" transform="translate(${x + dx} ${y - 12}) scale(1.8)"/>`));
    });
    roads.filter((r) => r.w === 1).forEach((r) => r.samples.forEach((p, i) => { if (i % 14 === 7) glows.push(`<circle class="ill-glow g2" cx="${f(p[0])}" cy="${f(p[1])}" r="14" fill="url(#ill-glow)"/><use href="#ill-lantern" class="ill-lamp" transform="translate(${f(p[0])} ${f(p[1] - 4)}) scale(1.3)"/>`); }));
    out.push(`<g class="ill-lights">${glows.join('')}</g>`);

    // 9) 마을의 생기: 확대하면 나타나는 주민·동물 (아래 life 참고)
    out.push(life({ roads, housePts, fieldCells, wall, grove, gates: GATES.map((i) => WALL[i]) }));

    cached = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${out.join('')}</svg>`;
    return cached;
  }

  // 그림 조각 정의는 문서에 한 번만 넣어 둠 (여러 지도가 함께 씀)
  function ensureDefs() {
    if (document.getElementById('ill-defs')) return;
    const holder = document.createElement('div');
    holder.innerHTML = `<svg id="ill-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${DEFS}</defs></svg>`;
    document.body.appendChild(holder.firstElementChild);
  }

  window.IllustMap = {
    bounds: [[B.s, B.w], [B.n, B.e]],
    ensureDefs, // 스탬프 도장 그림도 같은 조각(#ill-house 등)을 씀
    // 성곽 안쪽을 꽉 채워 보여 줄 때 쓰는 범위 (그림 좌표 → 위도·경도)
    townBounds: [[B.n - (600 / H) * (B.n - B.s), B.w + (240 / W) * (B.e - B.w)], [B.n - (165 / H) * (B.n - B.s), B.w + (800 / W) * (B.e - B.w)]],
    element() {
      ensureDefs();
      const d = document.createElement('div');
      d.innerHTML = build();
      return d.firstElementChild;
    },
    // Leaflet 지도에 그림을 깔고, 확대 정도에 따라 주민·동물을 보여 줌
    //   el 에 z-near(17.25~) / z-close(18.25~) 붙임 → CSS 가 보이게 함
    //   더 확대할 때마다 z-pop 을 잠깐 붙여 동물들이 폴짝 (반가워하는 느낌)
    //   아무도 안 보일 때와 '동작 줄이기' 설정에서는 애니메이션을 멈춰 배터리 절약
    addTo(map, el) {
      const svg = this.element();
      // 지금 날씨·시간대 테마를 지도 상자에 표시 → 노을빛·비구름·밤 불빛을 CSS 가 켬
      const m = window.Mood && Mood.get();
      if (m) { el.dataset.time = m.time; el.dataset.weather = m.weather; }
      const layer = L.svgOverlay(svg, this.bounds, { interactive: false, className: 'illust-layer' }).addTo(map);
      const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      let lastZ = null, popT = 0;
      const update = () => {
        const z = map.getZoom();
        el.classList.toggle('z-near', z >= 17.25);
        el.classList.toggle('z-close', z >= 18.25);
        if (z >= 17.25 && !calm) svg.unpauseAnimations(); else svg.pauseAnimations();
        if (lastZ != null && z > lastZ + 0.01 && z >= 17.25 && !calm) {
          el.classList.remove('z-pop'); void el.offsetWidth; el.classList.add('z-pop');
          clearTimeout(popT); popT = setTimeout(() => el.classList.remove('z-pop'), 900);
        }
        lastZ = z;
      };
      svg.pauseAnimations();
      map.on('zoomend', update);
      map.whenReady(update);
      return layer;
    },
  };
})();
