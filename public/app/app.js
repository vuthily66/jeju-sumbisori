// 제주 숨비소리길 안내 앱 (성읍민속마을 안내 앱을 바탕으로 만듦)
(() => {
  const { VILLAGE, CATEGORIES, SPOTS, COURSES } = window;
  const app = document.getElementById('app');
  const params = new URLSearchParams(location.search);
  const inPreview = window.parent !== window;

  // 콘솔 목업 안이면 기기별 상태바/하단 제스처 영역 여백 적용 (?safeTop=54&safeBottom=34)
  function setSafeArea(top, bottom) {
    const s = document.documentElement.style;
    if (top != null) s.setProperty('--safe-top', top + 'px');
    if (bottom != null) s.setProperty('--safe-bottom', bottom + 'px');
  }
  setSafeArea(params.get('safeTop'), params.get('safeBottom'));

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let autoAdvance = true;
  let splashTimer = null;
  let homeCategory = 'all';
  let mapCategory = 'all';
  let mapSelected = null;
  let mapFocus = false; // 명소 상세의 '지도에서 보기'로 들어오면 그 명소를 확대해서 보여줌
  let mapCourse = null; // 지도 위 추천 코스 칩으로 고른 코스 id (null = 전체 보기)
  let mapFocusPlace = null; // 체험·맛집·편의시설 카드에서 눌러 들어오면 { kind, id } → 그곳으로 이동 + 길찾기 안내
  // 지도 레이어 켜고 끄기 (화장실 · 무장애 길 · 주차장 · 체험/맛집) — 이 기기에 기억
  const mapLayers = new Set((() => { try { return JSON.parse(localStorage.getItem('mapLayers') || '[]'); } catch (e) { return []; } })());
  // 지도 바탕: 'sat' 위성 사진(기본) | 'illust' 그림 지도. 지도 탭의 버튼으로 바꾸고 이 기기에 기억함
  // ⚠️ 그림 지도(js/illustmap.js)는 아직 성읍 모양 그대로라 숨비소리길용 해안 그림으로 다시 그려야 함
  //    → 다시 그리기 전까지 ILLUST_READY = false: 위성 지도만 쓰고 바꾸기 버튼도 숨김
  const ILLUST_READY = false;
  let mapStyle = 'sat';
  try { if (ILLUST_READY && localStorage.getItem('mapStyle') === 'illust') mapStyle = 'illust'; } catch (e) {}

  // ── 다국어 ─────────────────────────────────
  // 언어를 바꾸면 명소·코스·분류의 글자(이름, 설명, 해설 원고)를 그 언어로 갈아 끼우고 화면을 다시 그림.
  // 화면 문구는 t('키') 로 가져옴. 번역이 없으면 한국어로 보여 줌.
  const { LANGS, UI, CONTENT } = window;
  const KO = {
    village: VILLAGE.name,
    cats: Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label])),
    spots: Object.fromEntries(SPOTS.map((s) => [s.id, { name: s.name, short: s.short, narration: s.narration }])),
    courses: Object.fromEntries(COURSES.map((c) => [c.id, { title: c.title, desc: c.desc }])),
  };
  function detectLang() {
    try { const saved = localStorage.getItem('lang'); if (LANGS.some((l) => l.id === saved)) return saved; } catch (e) {}
    // 처음 열면 기기 언어를 따라감 (없는 언어면 한국어)
    for (const l of navigator.languages || [navigator.language || 'ko']) {
      const hit = LANGS.find((x) => l.toLowerCase().startsWith(x.id));
      if (hit) return hit.id;
    }
    return 'ko';
  }
  let lang = params.get('lang') || detectLang();
  const curLang = () => LANGS.find((l) => l.id === lang) || LANGS[0];
  function t(key, vars = {}) {
    const s = (UI[lang] && UI[lang][key]) ?? UI.ko[key] ?? key;
    return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
  }
  function applyContent() {
    const c = CONTENT[lang] || {};
    VILLAGE.name = (c.village && c.village.name) || KO.village;
    CATEGORIES.forEach((x) => { x.label = (c.categories && c.categories[x.id]) || KO.cats[x.id]; });
    SPOTS.forEach((s) => {
      const tr = (c.spots && c.spots[s.id]) || {};
      ['name', 'short', 'narration'].forEach((f) => { s[f] = tr[f] || KO.spots[s.id][f]; });
    });
    COURSES.forEach((x) => {
      const tr = (c.courses && c.courses[x.id]) || {};
      x.title = tr.title || KO.courses[x.id].title; x.desc = tr.desc || KO.courses[x.id].desc;
    });
    document.documentElement.lang = lang;
    document.getElementById('player').setAttribute('aria-label', t('player.region'));
  }
  applyContent();
  function setLang(id) {
    if (id === lang) return;
    lang = id;
    try { localStorage.setItem('lang', id); } catch (e) {}
    Narrator.stop(); // 다른 언어로 읽던 해설은 멈춤
    applyContent();
    render();
    toast(t('toast.lang'));
    Narrator.say(t('voice.hello')); // 바꾼 언어로 해설사가 인사 → 그 언어 음성이 있는지 바로 확인
  }
  const hasVoice = (l) => 'speechSynthesis' in window && speechSynthesis.getVoices().some((v) => v.lang.toLowerCase().replace('_', '-').startsWith(l.tts.slice(0, 2)));

  // 언어 선택 시트 (화면 아래에서 올라오는 목록)
  function openLangSheet() {
    closeLangSheet();
    const el = document.createElement('div');
    el.className = 'lang-sheet';
    el.innerHTML = `
      <div class="ls-backdrop" data-ls="close"></div>
      <div class="ls-panel" role="dialog" aria-modal="true" aria-labelledby="lsTitle">
        <div class="ls-grip"></div>
        <h2 id="lsTitle">${ICON.globe}${esc(t('lang.title'))}</h2>
        <p class="ls-note">${esc(t('lang.note'))}</p>
        <ul class="ls-list">
          ${LANGS.map((l) => `
            <li><button class="ls-item" data-ls="${l.id}" aria-pressed="${l.id === lang}" lang="${l.id}">
              <span class="ls-code">${esc(l.short)}</span>
              <span class="ls-name">${esc(l.name)}${'speechSynthesis' in window && speechSynthesis.getVoices().length && !hasVoice(l) ? `<small>${esc(UI[l.id]['lang.noVoice'])}</small>` : ''}</span>
              <span class="ls-check" aria-hidden="true">✓</span>
            </button></li>`).join('')}
        </ul>
        <button class="ls-voice" data-ls="voice" aria-pressed="${Narrator.autoOn()}">
          <span class="lv-ico" aria-hidden="true">${ICON.wave}</span>
          <span class="lv-txt"><strong>${esc(t('voice.auto'))}</strong><small>${esc(t('voice.autoSub'))}</small></span>
          <i aria-hidden="true"></i>
        </button>
        <div class="ls-style" role="radiogroup" aria-label="${esc(t('voice.style'))}">
          <span>${esc(t('voice.style'))}</span>
          ${['baby', 'normal'].map((id) => `<button role="radio" data-ls="style-${id}" aria-checked="${Narrator.styleId() === id}">${id === 'baby' ? '👶' : '🙂'} ${esc(t('voice.' + id))}</button>`).join('')}
        </div>
        ${t('lang.draft') ? `<p class="ls-draft">${esc(t('lang.draft'))}</p>` : ''}
      </div>`;
    document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ls]');
      if (!b) return;
      if (b.dataset.ls === 'voice') {
        // 자동 음성 안내 켜기/끄기 (창은 그대로)
        const on = !Narrator.autoOn();
        Narrator.setAuto(on);
        b.setAttribute('aria-pressed', on);
        if (on) Narrator.say(t('voice.hello'));
        toast(t(on ? 'voice.onToast' : 'voice.offToast'));
        return;
      }
      if (b.dataset.ls.startsWith('style-')) {
        // 목소리 바꾸기 (아기 / 보통) → 바로 한마디 들려줌 (창은 그대로)
        const id = b.dataset.ls.slice(6);
        Narrator.setStyle(id);
        el.querySelectorAll('[data-ls^="style-"]').forEach((x) => x.setAttribute('aria-checked', x === b));
        Narrator.say(t('voice.hello'), { force: true });
        return;
      }
      if (b.dataset.ls !== 'close') setLang(b.dataset.ls);
      closeLangSheet();
    });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLangSheet(); });
    el.querySelector('.ls-item[aria-pressed="true"]').focus();
  }
  function closeLangSheet() { document.querySelectorAll('.lang-sheet').forEach((x) => x.remove()); }

  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), Math.max(1600, msg.length * 70)); // 긴 안내는 더 오래
  }

  // ── 디자인 조각 ───────────────────────────
  // 브랜드 마크: 핑크→보라 그라데이션 4각 별 (✦). 한 화면에 여러 개 쓰므로 그라데이션 id 를 매번 새로 만든다.
  let sparkSeq = 0;
  function spark(cls = '', colors = ['#f584d6', '#c065f5', '#8a6bff']) {
    const id = 'sg' + ++sparkSeq;
    return `<svg class="spark ${cls}" viewBox="0 0 100 100" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${colors[0]}"/><stop offset=".5" stop-color="${colors[1]}"/><stop offset="1" stop-color="${colors[2]}"/>
      </linearGradient></defs>
      <path fill="url(#${id})" d="M50 2C53 34 66 47 98 50C66 53 53 66 50 98C47 66 34 53 2 50C34 47 47 34 50 2Z"/>
    </svg>`;
  }
  const WHITE = ['#ffffff', '#ffffff', '#ffffff'];

  // ── 스플래시 장식 (기차 창밖처럼 흘러가는 풍경) ──
  // 항상 같은 모양이 나오도록 고정 시드 난수 사용
  function seeded(seed) {
    return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  }
  // 계절 입자: 꽃잎 → 잎 → 낙엽 → 눈. 색은 CSS 가 3초에 맞춰 바꾼다.
  function particles(n = 22) {
    const rnd = seeded(7);
    return Array.from({ length: n }, () => {
      const x = (rnd() * 110 - 5).toFixed(1);
      const size = (5 + rnd() * 6).toFixed(1);
      const dur = (2.2 + rnd() * 1.6).toFixed(2);
      const delay = (-rnd() * 3).toFixed(2); // 처음부터 화면에 흩어져 있도록 음수 지연
      const drift = (-40 - rnd() * 70).toFixed(0); // 풍경과 같은 방향(왼쪽)으로 흘러감
      return `<i style="--x:${x}%;--s:${size}px;--d:${dur}s;--delay:${delay}s;--dx:${drift}px"></i>`;
    }).join('');
  }
  // 가까운 곳의 제주 돌담 실루엣 (두 장을 이어 붙여 끊김 없이 흘러가게 함)
  function stoneWall() {
    // 현무암 돌을 3줄로 엇갈려 쌓고, 돌 사이 틈을 밝은 선으로 표현
    const rnd = seeded(13);
    const f = (n) => n.toFixed(1);
    let stones = '';
    [[56, 15], [42, 14], [29, 13]].forEach(([cy, h], row) => {
      let x = row % 2 ? -14 : -4;
      while (x < 410) {
        const w = 24 + rnd() * 22, hh = h + rnd() * 5;
        const tilt = ((rnd() - 0.5) * 14).toFixed(0);
        stones += `<ellipse transform="rotate(${tilt} ${f(x + w / 2)} ${cy})" cx="${f(x + w / 2)}" cy="${f(cy + (rnd() - 0.5) * 3)}" rx="${f(w / 2 + 1)}" ry="${f(hh / 2 + 1)}"/>`;
        x += w - 2;
      }
    });
    return `<svg viewBox="0 0 400 64" preserveAspectRatio="none"><rect x="0" y="34" width="400" height="30"/>${stones}</svg>`;
  }

  // 명소 썸네일: 대표 사진이 있으면 사진, 없으면 이모지
  function thumb(s, cls = 'thumb') {
    return s.image
      ? `<span class="${cls} has-img" aria-hidden="true"><img src="../${esc(s.image)}" alt="" loading="lazy" /></span>`
      : `<span class="${cls}" aria-hidden="true">${esc(s.emoji || '📍')}</span>`;
  }

  // ── 해설사 캐릭터: 숨비 가이드(해녀) 상황별 포즈 그림 ──
  //   img/guide/*.png = img/guide/character-sheet.webp 에서 배경을 지워 잘라 냄
  //   welcome 환영·도착 인사(두 팔 벌림) | explain 해설 중(지도 들고 말하기) | point 길 안내·걷는 중 | caution 주의·당부(차렷)
  // mouth: 입 움직임 덧그림 (그림 픽셀 x, y, 폭, 높이). 숨비 가이드 그림은 입이 이미 열려 있어 쓰지 않음
  const GUIDE = {
    welcome: { w: 287, h: 270 },
    explain: { w: 198, h: 310 },
    point: { w: 271, h: 272 },
    caution: { w: 174, h: 397 },
    // 친구 돌멩이 (사진 찍기 화면): 두 팔 벌리기 · 손 흔들기 · 웃기 — 옛 id(dol-*)를 그대로 씀
    'dol-hug': { w: 122, h: 123 },
    'dol-wave': { w: 98, h: 103 },
    'dol-shh': { w: 126, h: 106 },
  };
  // ── 날씨·시간대 소품 (js/mood.js 가 정한 props 를 캐릭터 위에 얹음) ──
  // 기준점(그림 폭·높이에 대한 비율): face 얼굴 가운데 · fw 얼굴 폭(그림 폭 대비) · top 모자 꼭대기
  //   neck 목 · hang 초롱을 매다는 곳(손끝·지팡이 끝) · grip 부채 쥐는 손
  // 그림을 보고 잡은 값 (숨비 가이드 그림 기준)
  const ANCHOR = {
    welcome: { face: [0.505, 0.37], fw: 0.45, top: [0.5, 0.05], neck: [0.52, 0.57], hang: [0.9, 0.39], grip: [0.9, 0.42] },
    explain: { face: [0.57, 0.43], fw: 0.55, top: [0.6, 0.06], neck: [0.58, 0.6], hang: [0.93, 0.62], grip: [0.9, 0.72] },
    point: { face: [0.44, 0.37], fw: 0.44, top: [0.42, 0.04], neck: [0.45, 0.56], hang: [0.96, 0.33], grip: [0.93, 0.36] },
    caution: { face: [0.49, 0.3], fw: 0.66, top: [0.5, 0.03], neck: [0.5, 0.44], hang: [0.08, 0.68], grip: [0.85, 0.69] },
    'dol-hug': { face: [0.45, 0.5], fw: 0.6, top: [0.45, 0.04], neck: [0.45, 0.72], hang: [0.92, 0.72], grip: [0.92, 0.78] },
    'dol-wave': { face: [0.5, 0.48], fw: 0.6, top: [0.5, 0.04], neck: [0.5, 0.7], hang: [0.92, 0.4], grip: [0.92, 0.46] },
    'dol-shh': { face: [0.5, 0.5], fw: 0.58, top: [0.5, 0.04], neck: [0.5, 0.72], hang: [0.93, 0.35], grip: [0.93, 0.4] },
  };
  const INKP = '#3b2414';
  const SVGNS = 'xmlns="http://www.w3.org/2000/svg"';
  const PROP_SVG = {
    // 지우산 (기름 먹인 전통 종이우산) + 우산 위로 떨어지는 빗방울
    umbrella: `<svg ${SVGNS} viewBox="0 0 120 80"><g fill="#9fd0ff">${[22, 48, 74, 98].map((x, i) => `<ellipse cx="${x}" cy="-14" rx="1.6" ry="3.2"><animate attributeName="cy" values="-24;${30 - Math.abs(60 - x) / 3}" dur="${0.55 + i * 0.08}s" begin="${-i * 0.2}s" repeatCount="indefinite"/></ellipse>`).join('')}</g>
      <path d="M60 46V76" stroke="#7a4a22" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M6 46Q60 -16 114 46Q101 38 87 46Q74 38 60 46Q46 38 33 46Q19 38 6 46Z" fill="#e8843a" stroke="${INKP}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M60 8L33 46M60 8V46M60 8L87 46M60 8L13 43M60 8L107 43" stroke="#b85a1f" stroke-width="1.6" fill="none"/>
      <path d="M24 30Q60 6 96 30" stroke="#f7bb7a" stroke-width="3" fill="none" stroke-linecap="round" opacity=".75"/>
      <circle cx="60" cy="7" r="3.6" fill="${INKP}"/></svg>`,
    // 청사초롱 (위 빨강 · 아래 파랑) — 은은한 불빛이 깜빡
    lantern: `<svg ${SVGNS} viewBox="0 0 60 112"><circle cx="30" cy="60" r="30" fill="rgba(255,200,100,.28)"/><circle cx="30" cy="58" r="19" fill="rgba(255,220,140,.35)"/>
      <path d="M30 0V19" stroke="${INKP}" stroke-width="2"/><rect x="18" y="18" width="24" height="7" rx="2" fill="${INKP}"/>
      <path d="M14 26Q10 44 14 60H46Q50 44 46 26Z" fill="#d6303d" stroke="${INKP}" stroke-width="1.8"/>
      <path d="M14 60Q12 74 18 86H42Q48 74 46 60Z" fill="#2c50a6" stroke="${INKP}" stroke-width="1.8"/>
      <ellipse cx="30" cy="56" rx="9" ry="21" fill="rgba(255,232,150,.6)"><animate attributeName="opacity" values="1;.65;1;.85;1" dur="1.7s" repeatCount="indefinite"/></ellipse>
      <path d="M22 27V85M30 26V86M38 27V85" stroke="rgba(0,0,0,.16)" stroke-width="1.2"/>
      <rect x="20" y="86" width="20" height="5" rx="2" fill="${INKP}"/><path d="M30 91V108M27 93L25 107M33 93L35 107" stroke="#d6303d" stroke-width="2" stroke-linecap="round"/></svg>`,
    // 태극선 부채 (부치는 중)
    fan: `<svg ${SVGNS} viewBox="0 0 60 82"><path d="M30 50V79" stroke="#8a5d34" stroke-width="4.5" stroke-linecap="round"/>
      <circle cx="30" cy="27" r="25" fill="#f3e3c0"/>
      <path d="M5 27A25 25 0 0 1 55 27A12.5 12.5 0 0 1 30 27A12.5 12.5 0 0 0 5 27Z" fill="#d6303d"/>
      <path d="M55 27A25 25 0 0 1 5 27A12.5 12.5 0 0 1 30 27A12.5 12.5 0 0 0 55 27Z" fill="#2c50a6"/>
      <circle cx="30" cy="27" r="25" fill="none" stroke="${INKP}" stroke-width="2.2"/></svg>`,
    sweat: `<svg ${SVGNS} viewBox="0 0 20 28"><path d="M10 2Q18 14 16.5 20A6.6 6.6 0 0 1 3.5 20Q2 14 10 2Z" fill="#8fd0ff" stroke="#3b6b9a" stroke-width="1.5"/><ellipse cx="7.6" cy="18" rx="1.6" ry="3" fill="#fff" opacity=".85"/></svg>`,
    // 맑은 날 선글라스
    sunglasses: `<svg ${SVGNS} viewBox="0 0 100 34"><path d="M2 9H98" stroke="#1d1d24" stroke-width="4" stroke-linecap="round"/>
      <path d="M6 8H45Q45 31 25 31Q6 31 6 8Z" fill="#1d1d24" stroke="#000" stroke-width="2"/><path d="M55 8H94Q94 31 75 31Q55 31 55 8Z" fill="#1d1d24" stroke="#000" stroke-width="2"/>
      <path d="M12 13L21 13M61 13L70 13" stroke="rgba(255,255,255,.75)" stroke-width="2.6" stroke-linecap="round"/></svg>`,
    // 줄무늬 목도리
    scarf: `<svg ${SVGNS} viewBox="0 0 100 52"><path d="M62 26L69 50L80 47L74 24Z" fill="#d6303d" stroke="#5a1a1a" stroke-width="2" stroke-linejoin="round"/>
      <path d="M68 46L69 51M73 45L74 50M77 44L78 49" stroke="#f3e3c0" stroke-width="1.6"/>
      <path d="M4 10Q50 27 96 10L96 25Q50 41 4 25Z" fill="#d6303d" stroke="#5a1a1a" stroke-width="2" stroke-linejoin="round"/>
      <path d="M22 15.5V31M41 19V35M60 19V35M79 15.5V31" stroke="#f3e3c0" stroke-width="3"/></svg>`,
    blush: `<svg ${SVGNS} viewBox="0 0 30 16"><ellipse cx="15" cy="8" rx="13" ry="6.5" fill="#ff7f93" opacity=".55"/><path d="M8 5L6 10M14 5L12 10M20 5L18 10" stroke="#e0566c" stroke-width="1.4" stroke-linecap="round"/></svg>`,
    breath: `<svg ${SVGNS} viewBox="0 0 40 30"><g fill="#fff" opacity=".9"><circle cx="12" cy="18" r="8"/><circle cx="22" cy="13" r="9"/><circle cx="31" cy="19" r="7"/></g></svg>`,
    // 모자 위에 소복이 쌓인 눈
    snowcap: `<svg ${SVGNS} viewBox="0 0 120 40"><path d="M6 30Q14 10 30 14Q40 2 58 8Q72 0 86 10Q104 8 114 28Q100 36 86 30Q74 38 60 32Q46 38 34 32Q18 38 6 30Z" fill="#fff" stroke="#9fb4c8" stroke-width="2"/><circle cx="40" cy="20" r="2.5" fill="#e6f0fa"/><circle cx="76" cy="16" r="2" fill="#e6f0fa"/></svg>`,
    sparkle: `<svg ${SVGNS} viewBox="0 0 30 30"><path d="M15 1C16 11 19 14 29 15C19 16 16 19 15 29C14 19 11 16 1 15C11 14 14 11 15 1Z" fill="#ffd34d" stroke="#c98a12" stroke-width="1.2"/></svg>`,
  };
  // 소품 하나를 기준점에 맞춰 놓기 (x, y: 그림 비율 / w: 그림 폭 비율 / ax, ay: 소품의 어느 점을 기준점에 둘지)
  function propEl(name, x, y, w, ax = -50, ay = -50, cls = '') {
    return `<span class="gp gp-${name} ${cls}" style="left:${(x * 100).toFixed(1)}%;top:${(y * 100).toFixed(1)}%;width:${(w * 100).toFixed(1)}%;--ax:${ax}%;--ay:${ay}%">${PROP_SVG[name]}</span>`;
  }
  // 결과: { head: 머리를 따라 움직일 소품, body: 몸·손에 붙는 소품 } (HTML 문자열)
  function propsHtml(pose, props) {
    const A = ANCHOR[pose], out = { head: [], body: [], arm: [] };
    if (!A || !props || !props.length) return { head: '', body: '', arm: '' };
    const p = GUIDE[pose], r = p.w / p.h; // 폭 기준 길이를 높이 비율로 바꿀 때 씀
    const [fx, fy] = A.face, fw = A.fw;
    const H = (s) => out.head.push(s), B = (s) => out.body.push(s);
    // 초롱·부채를 드는 손이 움직이는 팔(RIG.arm)이면 팔과 함께 움직임
    const HAND = (s) => (RIG[pose] && RIG[pose].arm ? out.arm : out.body).push(s);
    props.forEach((name) => {
      if (name === 'umbrella') B(propEl('umbrella', A.top[0], A.top[1] + 0.05, fw * 2.25, -50, -96));
      if (name === 'snowcap') H(propEl('snowcap', A.top[0], A.top[1] + 0.035, fw * 1.55, -50, -40));
      if (name === 'lantern') HAND(propEl('lantern', A.hang[0], A.hang[1], fw * 0.6, -50, -2));
      if (name === 'fan') HAND(propEl('fan', A.grip[0], A.grip[1], fw * 0.62, -50, -92));
      if (name === 'sweat') H(propEl('sweat', fx + fw * 0.46, fy - fw * 0.3 * r, fw * 0.13));
      if (name === 'sunglasses') H(propEl('sunglasses', fx, fy - 0.012, fw * 0.92));
      if (name === 'scarf') B(propEl('scarf', A.neck[0], A.neck[1], fw * 1.08, -50, -42));
      if (name === 'blush') [-1, 1].forEach((s) => H(propEl('blush', fx + s * fw * 0.3, fy + fw * 0.1 * r, fw * 0.3)));
      if (name === 'breath') H(propEl('breath', fx + fw * 0.38, fy + fw * 0.16 * r, fw * 0.36, -20, -50));
      if (name === 'sparkle') {
        B(propEl('sparkle', fx - fw * 0.78, fy - fw * 0.55 * r, fw * 0.2, -50, -50, 's1'));
        B(propEl('sparkle', fx + fw * 0.82, fy - fw * 0.85 * r, fw * 0.15, -50, -50, 's2'));
      }
    });
    return { head: out.head.join(''), body: out.body.join(''), arm: out.arm.join('') };
  }
  const curProps = () => (window.Mood ? Mood.get().props : []);

  // ── 포인트 지갑 ─────────────────────────────
  // · award(열쇠, 점수): 같은 열쇠로는 한 번만 지급 (퀴즈 'quiz:<id>', 스탬프 'stamp:<id>') → 중복 지급 방지
  // · spend(점수, 열쇠): 꾸미기 아이템 해금 ('buy:<id>' — 같은 아이템을 두 번 사지 않음)
  // · 화면 곳곳의 [data-points] 글자가 바로 바뀜 (다른 탭에서 바뀌어도 맞춰짐)
  const Points = (() => {
    const KEY = 'points';
    const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && typeof v.total === 'number' && v.log) return v; } catch (e) {} return { total: 0, log: {} }; };
    let st = load();
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
    const fmt = (n) => n.toLocaleString() + 'P';
    function sync(bump) {
      document.querySelectorAll('[data-points]').forEach((el) => {
        el.textContent = fmt(st.total);
        const chip = el.closest('.pt-chip');
        if (bump && chip) { chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump'); }
      });
    }
    // +100P 글자가 누른 자리에서 위쪽 포인트 칩으로 날아감
    function fly(amount, from) {
      const to = [...document.querySelectorAll('.pt-chip')].find((c) => c.offsetParent);
      const a = from && from.getBoundingClientRect ? from.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
      const el = document.createElement('span');
      el.className = 'pt-fly'; el.textContent = `+${amount}P`;
      el.style.left = a.left + a.width / 2 + 'px'; el.style.top = a.top + a.height / 2 + 'px';
      document.body.appendChild(el);
      const b = to ? to.getBoundingClientRect() : { left: innerWidth - 60, top: 20, width: 0, height: 0 };
      const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
      const anim = el.animate([
        { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 },
        { transform: 'translate(-50%,-140%) scale(1.25)', opacity: 1, offset: 0.3 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.7)`, opacity: 0.9 },
      ], { duration: 1100, easing: 'cubic-bezier(.4,0,.2,1)' });
      anim.onfinish = () => { el.remove(); sync(true); };
    }
    function award(key, amount, from) {
      if (st.log[key] != null || !amount) return false;
      st.log[key] = amount; st.total += amount; save();
      fly(amount, from);
      return true;
    }
    function spend(amount, key) {
      if (st.log[key] != null) return true; // 이미 산 것
      if (st.total < amount) return false;
      st.log[key] = -amount; st.total -= amount; save(); sync(true);
      return true;
    }
    const chip = () => `<button class="pt-chip" data-go="closet" aria-label="${esc(t('pt.aria', { n: st.total }))}"><span aria-hidden="true">⭐</span><b data-points>${fmt(st.total)}</b></button>`;
    window.addEventListener('storage', (e) => { if (e.key === KEY) { st = load(); sync(); } });
    return { award, spend, chip, sync, fmt, total: () => st.total, has: (k) => st.log[k] != null, reset() { st = { total: 0, log: {} }; save(); sync(); } };
  })();

  // ── 캐릭터 꾸미기 (모자 · 머리 위 새 · 소품) ──
  // · 해금한 아이템(owned)과 착용(equip)을 이 기기에 저장. 바꾸면 해설사가 나오는 모든 화면에 바로 반영
  // · 숨비 가이드 그림엔 새가 없어서 새는 모두 그림 위에 덧그림 (기본은 새 없음)
  const Closet = (() => {
    const ITEMS = window.CLOSET_ITEMS || [];
    const DEF = { hat: 'leaf', bird: 'nobird', prop: 'noprop' };
    const load = () => {
      let v = null;
      try { v = JSON.parse(localStorage.getItem('closet') || 'null'); } catch (e) {}
      if (!v || !v.equip) v = { owned: [], equip: { ...DEF } };
      ITEMS.filter((i) => !i.price).forEach((i) => { if (!v.owned.includes(i.id)) v.owned.push(i.id); });
      return v;
    };
    let st = load(), preview = null; // preview: 꾸미기 화면에서 '미리 입어 보기' 중인 아이템
    const save = () => { try { localStorage.setItem('closet', JSON.stringify(st)); } catch (e) {} };
    const item = (id) => ITEMS.find((i) => i.id === id);
    const owns = (id) => st.owned.includes(id);
    function look() { const p = preview && item(preview); return p ? { ...st.equip, [p.slot]: p.id } : st.equip; }
    function equip(id) { const it = item(id); if (!it || !owns(id)) return false; st.equip[it.slot] = id; preview = null; save(); return true; }
    function buy(id) {
      const it = item(id);
      if (!it || owns(id)) return !!it;
      if (!Points.spend(it.price, 'buy:' + id)) return false;
      st.owned.push(id); save(); equip(id);
      return true;
    }
    return { ITEMS, item, owns, look, equip, buy, equipped: (id) => Object.values(st.equip).includes(id), setPreview(id) { preview = id; }, get preview() { return preview; },
      reset() { st = { owned: [], equip: { ...DEF } }; save(); st = load(); preview = null; } };
  })();

  // 꾸미기 아이템 그림 (메뉴 썸네일과 캐릭터 위 그림에 같이 씀)
  const CLOSET_SVG = {
    // 기본 모습: 숨비 가이드가 머리에 올린 분홍 테 물안경 (그림에 이미 있어서 덧그리지 않음, 메뉴 썸네일용)
    leaf: `<svg ${SVGNS} viewBox="0 0 60 40"><path d="M2 20H58" stroke="#2b2b2b" stroke-width="4" stroke-linecap="round"/>${[17, 43].map((x) => `<ellipse cx="${x}" cy="20" rx="13" ry="11" fill="#e88c96" stroke="#2b2b2b" stroke-width="2"/><ellipse cx="${x}" cy="20" rx="9.5" ry="7.5" fill="rgba(200,230,245,.9)"/>`).join('')}</svg>`,
    canola: `<svg ${SVGNS} viewBox="0 0 120 44"><path d="M8 34Q60 8 112 34" stroke="#5d8a2c" stroke-width="3" fill="none"/>${[[12, 32], [26, 24], [42, 18], [60, 16], [78, 18], [94, 24], [108, 32]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 25})"><circle cx="0" cy="-5" r="4.2" fill="#f7d633"/><circle cx="5" cy="0" r="4.2" fill="#f7d633"/><circle cx="0" cy="5" r="4.2" fill="#f7d633"/><circle cx="-5" cy="0" r="4.2" fill="#f7d633"/><circle r="2.6" fill="#e59b12"/></g>`).join('')}</svg>`,
    camellia: `<svg ${SVGNS} viewBox="0 0 100 60"><path d="M14 44Q22 26 40 30Q30 44 14 44ZM86 44Q78 26 60 30Q70 44 86 44Z" fill="#2f6b34" stroke="#1d4422" stroke-width="1.5"/>${[[30, 32, 13], [52, 24, 16], [72, 34, 12]].map(([x, y, r]) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="${-r * 0.55}" rx="${r * 0.55}" ry="${r * 0.6}" transform="rotate(${a})" fill="#d8283c" stroke="#8e1424" stroke-width="1.2"/>`).join('')}<circle r="${r * 0.35}" fill="#f6d03d" stroke="#c99a12" stroke-width="1"/></g>`).join('')}</svg>`,
    // 해녀 물안경 (왕눈): 동그란 큰 유리 하나 + 고무 끈
    goggles: `<svg ${SVGNS} viewBox="0 0 110 52"><path d="M2 26H108" stroke="#2b2b2b" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="55" cy="26" rx="30" ry="22" fill="#2b2b2b"/><ellipse cx="55" cy="26" rx="25" ry="17.5" fill="#b08a43"/>
      <ellipse cx="55" cy="26" rx="21.5" ry="14.5" fill="rgba(170,225,245,.85)"/><path d="M41 19Q47 13 55 13" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`,
    sparrow: `<svg ${SVGNS} viewBox="0 0 60 46"><path d="M40 22L56 14L52 26Z" fill="#6e5038" stroke="${INKP}" stroke-width="1.5"/><ellipse cx="30" cy="26" rx="15" ry="11" fill="#8a6a4f" stroke="${INKP}" stroke-width="2"/><ellipse cx="28" cy="31" rx="9" ry="5" fill="#ecdcc4"/><circle cx="18" cy="16" r="8.5" fill="#8a6a4f" stroke="${INKP}" stroke-width="2"/><circle cx="16" cy="15" r="1.6" fill="${INKP}"/><path d="M10 16L4 18L10 20Z" fill="#e0a43a"/><path d="M26 37V45M33 37V45" stroke="${INKP}" stroke-width="2"/></svg>`,
    // 직박구리: 회색 몸, 볼에 밤색 무늬, 긴 꼬리, 살짝 선 머리깃
    bulbul: `<svg ${SVGNS} viewBox="0 0 60 46"><path d="M40 24L59 20L54 31Z" fill="#6f747c" stroke="${INKP}" stroke-width="1.5"/><ellipse cx="30" cy="27" rx="14" ry="10.5" fill="#8d939c" stroke="${INKP}" stroke-width="2"/><ellipse cx="28" cy="32" rx="8" ry="4.5" fill="#c9cdd2"/><path d="M12 10L16 4L20 9Z" fill="#8d939c" stroke="${INKP}" stroke-width="1.5"/><circle cx="18" cy="16" r="8.5" fill="#8d939c" stroke="${INKP}" stroke-width="2"/><ellipse cx="20" cy="19" rx="4" ry="3" fill="#a5532d"/><circle cx="15.5" cy="14.5" r="1.6" fill="${INKP}"/><path d="M10 15L3 16.5L10 18.5Z" fill="#3b3b3b"/><path d="M26 37V45M33 37V45" stroke="${INKP}" stroke-width="2"/></svg>`,
    // 동박새: 연두색 몸, 노란 목, 하얀 눈테 (동백꽃 꿀을 좋아함)
    whiteeye: `<svg ${SVGNS} viewBox="0 0 60 46"><path d="M40 23L55 18L52 29Z" fill="#7f9a2e" stroke="${INKP}" stroke-width="1.5"/><ellipse cx="30" cy="27" rx="14" ry="10.5" fill="#9ab83a" stroke="${INKP}" stroke-width="2"/><ellipse cx="27" cy="31" rx="8" ry="5" fill="#f2d43c"/><circle cx="18" cy="16" r="8.5" fill="#a8c43f" stroke="${INKP}" stroke-width="2"/><circle cx="16" cy="15" r="3.2" fill="#fff" stroke="#d9d9d9" stroke-width=".6"/><circle cx="16" cy="15" r="1.5" fill="${INKP}"/><path d="M10 16L4.5 17.5L10 19Z" fill="#3b3b3b"/><path d="M26 37V45M33 37V45" stroke="${INKP}" stroke-width="2"/></svg>`,
    nobird: `<svg ${SVGNS} viewBox="0 0 60 46"><circle cx="30" cy="23" r="17" fill="none" stroke="#c7bba3" stroke-width="2.5" stroke-dasharray="5 4"/><path d="M20 13L40 33" stroke="#c7bba3" stroke-width="2.5"/></svg>`,
    noprop: `<svg ${SVGNS} viewBox="0 0 60 46"><circle cx="30" cy="23" r="17" fill="none" stroke="#c7bba3" stroke-width="2.5" stroke-dasharray="5 4"/><path d="M20 13L40 33" stroke="#c7bba3" stroke-width="2.5"/></svg>`,
    // 감귤 바구니
    gyul: `<svg ${SVGNS} viewBox="0 0 64 56"><path d="M12 22Q32 -4 52 22" stroke="#9b6a2c" stroke-width="3.5" fill="none"/>${[[20, 22], [32, 18], [44, 22], [26, 26], [38, 26]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#f28a1d" stroke="#a5520c" stroke-width="1.3"/><path d="M${x} ${y - 7}l2 -3" stroke="#3f6b22" stroke-width="2" stroke-linecap="round"/>`).join('')}
      <path d="M6 26H58L52 52H12Z" fill="#c9954a" stroke="${INKP}" stroke-width="2" stroke-linejoin="round"/><path d="M9 34H55M11 42H53M20 26L22 52M32 26V52M44 26L42 52" stroke="#9b6a2c" stroke-width="1.6"/></svg>`,
    // 물구덕: 대나무 바구니에 물 긷는 항아리(허벅)를 담아 등에 지던 제주 살림살이
    mulgudeok: `<svg ${SVGNS} viewBox="0 0 64 72"><path d="M24 14H40V20Q50 24 50 36Q50 44 44 48H20Q14 44 14 36Q14 24 24 20Z" fill="#a8613a" stroke="${INKP}" stroke-width="2" stroke-linejoin="round"/><rect x="25" y="9" width="14" height="6" rx="2" fill="#8a4d2c" stroke="${INKP}" stroke-width="1.8"/><path d="M20 28Q32 24 44 28" stroke="#c98258" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <path d="M6 40H58L54 70H10Z" fill="#d9b36a" stroke="${INKP}" stroke-width="2" stroke-linejoin="round"/>${[46, 53, 60, 67].map((y) => `<path d="M${7 + (y - 40) * 0.13} ${y}H${57 - (y - 40) * 0.13}" stroke="#a8823c" stroke-width="1.5"/>`).join('')}${[14, 22, 30, 38, 46, 54].map((x) => `<path d="M${x} 40L${x + (32 - x) * 0.08} 70" stroke="#a8823c" stroke-width="1.3"/>`).join('')}</svg>`,
  };
  // 꾸미기 아이템을 캐릭터 기준점에 얹기 (기본 모습 leaf · 새 없음 · 소품 없음은 원래 그림 그대로라 안 그림)
  // 결과: { head: 모자·새 (머리를 따라 움직임), body: 드는 소품 }
  function closetHtml(pose, look) {
    const A = ANCHOR[pose], C = CLOSET_PLACE[pose];
    if (!A || !C) return { head: '', body: '' };
    const [fx] = A.face, fw = A.fw, head = [], body = [];
    const el = (id, x, y, w, ax, ay) => `<span class="gp ci ci-${id}" style="left:${(x * 100).toFixed(1)}%;top:${(y * 100).toFixed(1)}%;width:${(w * 100).toFixed(1)}%;--ax:${ax}%;--ay:${ay}%">${CLOSET_SVG[id]}</span>`;
    if (look.hat === 'canola') head.push(el('canola', A.top[0], A.top[1] + 0.075, fw * 1.45, -50, -60));
    if (look.hat === 'camellia') head.push(el('camellia', A.top[0] - fw * 0.3, A.top[1] + 0.075, fw * 0.9, -50, -55)); // 새가 앉은 오른쪽을 피해 왼쪽에
    if (look.hat === 'goggles') head.push(el('goggles', fx, C.brow, fw * 1.05, -50, -62));
    if (look.bird === 'sparrow' || look.bird === 'bulbul' || look.bird === 'whiteeye') head.push(el(look.bird, C.perch[0], C.perch[1], C.pw, -50, -100));
    if (look.prop === 'gyul' || look.prop === 'mulgudeok') body.push(el(look.prop, C.side[0], C.side[1], fw * (look.prop === 'gyul' ? 0.72 : 0.8), -50, -70));
    return { head: head.join(''), body: body.join('') };
  }
  // 포즈마다: perch 새 발 자리(머리 꼭대기 물안경 위) · pw 새 폭 · brow 이마(물안경 자리) · side 소품 드는 곳
  const CLOSET_PLACE = {
    welcome: { perch: [0.6, 0.1], pw: 0.2, brow: 0.2, side: [0.2, 0.92] },
    explain: { perch: [0.68, 0.1], pw: 0.27, brow: 0.24, side: [0.2, 0.9] },
    point: { perch: [0.5, 0.1], pw: 0.2, brow: 0.2, side: [0.18, 0.95] },
    caution: { perch: [0.58, 0.07], pw: 0.3, brow: 0.15, side: [0.12, 0.78] },
  };

  // ── 사람처럼 움직이게: 그림 한 장을 머리 · 팔 · 몸 조각으로 나눠 따로 움직임 (SVG 클립) ──
  // 좌표는 모두 그림 크기에 대한 % (img/guide/*.png 를 격자로 재서 잡음)
  //   head: 머리 조각 다각형 · neck: 머리가 도는 축(목)
  //   arm: 따로 움직이는 팔 조각 · shoulder: 팔이 도는 축 · armMove: 'wave' 손 흔들기 | 'poke' 가리키며 콕콕
  //   eyes: 눈 [가운데 x, y, 가로 반지름, 세로 반지름] → 눈 깜빡임 (뜬 눈 그림만)
  //   mouth: 입 [왼쪽, 위, 오른쪽, 아래] → 말할 때 입이 열렸다 닫힘 · skin: 눈꺼풀·입 뒤 피부색
  const RIG = {
    welcome: { head: [[16, 0], [80, 0], [80, 36], [73, 46], [66, 55], [36, 55], [25, 50], [16, 42]], neck: [51, 55],
      arm: [[80, 26], [100, 26], [100, 50], [88, 53], [76, 59], [68, 61], [66, 55], [73, 46], [80, 36]], shoulder: [70, 57], armMove: 'wave',
      mouth: [50.5, 39.5, 64, 49], skin: '#fcd5c6' },
    explain: { head: [[0, 0], [100, 0], [100, 54], [88, 56.5], [62, 58.5], [28, 58.5], [0, 52]], neck: [52, 58],
      eyes: [[45, 40.3, 8.2, 6], [74.5, 40.2, 8.2, 6]], mouth: [52, 47, 65.5, 53], skin: '#fdd6c3' },
    point: { head: [[0, 0], [70, 0], [70, 30], [65, 46], [58, 55], [30, 57], [0, 50]], neck: [45, 56],
      arm: [[70, 30], [100, 24], [100, 50], [82, 53], [66, 62], [58, 55], [65, 46]], shoulder: [62, 57], armMove: 'poke',
      mouth: [47, 37.5, 56.5, 49], skin: '#fcd6c8' },
    caution: { head: [[0, 0], [100, 0], [100, 41], [70, 43.5], [30, 43.5], [0, 41]], neck: [50, 43],
      eyes: [[26, 30.8, 11.5, 4.2], [61.5, 30.8, 11.5, 4.2]], skin: '#fad7c7' },
  };
  let rigSeq = 0;
  function rigSvg(pose, src) {
    const p = GUIDE[pose], R = RIG[pose];
    if (!R) return '';
    const X = (v) => +(v / 100 * p.w).toFixed(1), Y = (v) => +(v / 100 * p.h).toFixed(1);
    const pts = (poly) => poly.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ');
    // 이음매가 벌어지지 않게 조각은 목·어깨 쪽으로 조금 더 길게 잘라 몸 위에 겹침
    const grow = (poly, axis, by) => poly.map(([x, y]) => (y >= axis[1] - 6 ? [x, y + by] : [x, y]));
    const sub = (poly) => `M${poly.map(([x, y]) => `${X(x)} ${Y(y)}`).join('L')}Z`;
    const id = 'rg' + (++rigSeq);
    const img = (clip) => `<image href="${src}" width="${p.w}" height="${p.h}" clip-path="url(#${id}${clip})" preserveAspectRatio="none"/>`;
    const o = (pt) => `transform-origin:${X(pt[0])}px ${Y(pt[1])}px`;
    const lids = (R.eyes || []).map(([cx, cy, rx, ry]) => `<g class="r-lid" style="transform-origin:${X(cx)}px ${Y(cy - ry)}px">
        <ellipse cx="${X(cx)}" cy="${Y(cy)}" rx="${X(rx)}" ry="${Y(ry)}" fill="${R.skin}"/>
        <path d="M${X(cx - rx * 0.85)} ${Y(cy + ry * 0.35)}Q${X(cx)} ${Y(cy + ry * 1.05)} ${X(cx + rx * 0.85)} ${Y(cy + ry * 0.35)}" fill="none" stroke="#2a1712" stroke-width="${(p.w / 90).toFixed(1)}" stroke-linecap="round"/></g>`).join('');
    const m = R.mouth;
    // 입 뒤 피부 판: 입이 닫힐 때 원래 입이 비치지 않게 입 상자보다 조금 크게 (모서리까지 덮도록 둥근 사각형)
    const mouth = m ? `<rect x="${X(m[0] - 0.8)}" y="${Y(m[1] - 0.4)}" width="${X(m[2] - m[0] + 1.6)}" height="${Y(m[3] - m[1] + 1)}" rx="${X(1.5)}" fill="${R.skin}"/>
        <g class="r-mouth" style="transform-origin:${X((m[0] + m[2]) / 2)}px ${Y(m[1])}px">${img('m')}</g>` : '';
    return `<svg class="g-rig" viewBox="0 0 ${p.w} ${p.h}" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <clipPath id="${id}b"><path clip-rule="evenodd" d="M0 0H${p.w}V${p.h}H0Z${sub(R.head)}${R.arm ? sub(R.arm) : ''}"/></clipPath>
        <clipPath id="${id}h"><polygon points="${pts(grow(R.head, R.neck, 3))}"/></clipPath>
        ${R.arm ? `<clipPath id="${id}a"><polygon points="${pts(grow(R.arm, R.shoulder, 2))}"/></clipPath>` : ''}
        ${m ? `<clipPath id="${id}m"><rect x="${X(m[0])}" y="${Y(m[1])}" width="${X(m[2] - m[0])}" height="${Y(m[3] - m[1])}"/></clipPath>` : ''}
      </defs>
      ${img('b')}
      ${R.arm ? `<g class="r-arm r-${R.armMove}" style="${o(R.shoulder)}">${img('a')}</g>` : ''}
      <g class="r-head" style="${o(R.neck)}">${img('h')}${mouth}${lids}</g>
    </svg>`;
  }

  function guideSprite(pose, { props = true } = {}) {
    const p = GUIDE[pose], R = RIG[pose];
    const src = `../img/guide/${pose}.png`;
    // 사람 해설사는 꾸미기 아이템 반영 (돌멩이 친구는 그대로)
    const look = CLOSET_PLACE[pose] ? Closet.look() : null;
    const cl = look ? closetHtml(pose, look) : { head: '', body: '' };
    const pr = props ? propsHtml(pose, curProps()) : { head: '', body: '', arm: '' };
    // 머리에 얹은 것(모자·새·선글라스…)은 머리와 같은 축·같은 박자로 움직이는 겹에 넣음. 손에 든 것은 팔 겹에
    const headFx = cl.head + pr.head;
    const headLayer = headFx ? `<span class="g-headfx" style="transform-origin:${R ? `${R.neck[0]}% ${R.neck[1]}%` : '50% 60%'}">${headFx}</span>` : '';
    const armLayer = pr.arm ? `<span class="g-armfx r-${R.armMove}" style="transform-origin:${R.shoulder[0]}% ${R.shoulder[1]}%">${pr.arm}</span>` : '';
    // --bd: 깜빡임·고개 박자를 캐릭터마다 조금씩 다르게 (여럿이 동시에 움직이지 않게). 머리 SVG 와 머리 소품 겹이 같은 값을 씀
    // img.g-src: 사진 저장·명예 주민증 그리기에 쓰는 원본 (화면에선 숨기고 움직이는 SVG 를 보여 줌)
    return `<span class="g-sprite g-${pose}${R ? ' rigged' : ''}" style="aspect-ratio:${p.w}/${p.h}"><img class="g-src" src="${src}" alt="" draggable="false" />`
      + `<span class="g-live" style="--bd:-${(Math.random() * 5).toFixed(2)}s">${rigSvg(pose, src)}${headLayer}${armLayer}${cl.body}${pr.body}</span></span>`;
  }

  const ICON = {
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    chev: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5V20h-5v-6h-6v6H4z"/></svg>',
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/></svg>',
    course: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    locate: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
    play: '<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
    rew: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.3-5.6"/><path d="M4 4v4h4"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    wave: '<svg class="wave" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/></svg>',
    expand: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>',
    clock: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    layers: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 3 2.5 8 12 13l9.5-5z"/><path d="M2.5 12.5 12 17.5l9.5-5M2.5 16.5 12 21.5l9.5-5"/></svg>',
    local: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M9 7c0-1.5 1-2 1-3.5M13 7c0-1.5 1-2 1-3.5"/><path d="M8 20h8"/></svg>',
    walkman: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13" cy="4" r="1.8"/><path d="M10 21l2-6 3 3v3M9 12l2-4 3 1 2 3h2M11 8l-3 5"/></svg>',
    stamps: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M9.5 3.5h5l-.8 6.5h-3.4z"/><path d="M5 14c0-2.2 1.8-4 4-4h6c2.2 0 4 1.8 4 4v1.5H5z"/><path d="M5 19h14" stroke-linecap="round"/></svg>',
    talk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path d="M19 9h1a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2v2.5L17 18h-4"/></svg>',
    camera: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M4 8h3l1.6-2.4h6.8L17 8h3v11H4z"/><circle cx="12" cy="13.3" r="3.6"/></svg>',
    flip: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l1.6-2.4h6.8L17 8h3v11H4z"/><path d="M9 13.5a3 3 0 0 1 5.3-1.9M15 13.5a3 3 0 0 1-5.3 1.9"/><path d="M14.6 10.2v1.6H13M9.4 16.8v-1.6H11"/></svg>',
    timer: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.6M10 3h4"/></svg>',
    download: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
    share: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M8 8l4-4 4 4M6 12v8h12v-8"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    // 소셜 로그인 버튼용 간단 마크
    kakao: '<svg viewBox="0 0 24 24" width="20" height="20"><path fill="#191600" d="M12 4C7 4 3 7.1 3 11c0 2.5 1.7 4.7 4.2 5.9l-.9 3.4c-.1.3.3.5.5.3l4-2.7c.4 0 .8.1 1.2.1 5 0 9-3.1 9-7S17 4 12 4z"/></svg>',
    apple: '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="#fff" d="M16.4 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.2-2.8.8-3.5.8s-1.8-.8-3-.8c-1.6 0-3 .9-3.8 2.3-1.6 2.8-.4 6.9 1.2 9.1.8 1.1 1.7 2.3 2.8 2.3 1.1 0 1.6-.7 3-.7s1.8.7 3 .7 2-1.1 2.7-2.2c.9-1.3 1.2-2.5 1.2-2.6 0 0-2.3-.9-2.2-3.5zM14.2 5.6c.6-.8 1-1.8.9-2.8-.9 0-2 .6-2.6 1.4-.6.7-1.1 1.7-.9 2.7 1 .1 2-.5 2.6-1.3z"/></svg>',
    google: '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z"/><path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 6 12 6z"/></svg>',
  };

  // ── 화면 정의 ─────────────────────────────
  const SCREENS = {
    splash: {
      render: () => `
        <div class="screen splash">
          <img class="photo" src="../img/splash-bg.jpg" alt="${esc(t('splash.alt'))}" />
          <div class="season-tint" aria-hidden="true"></div>
          <div class="shade"></div>
          <div class="particles" aria-hidden="true">${particles()}</div>
          <div class="wall" aria-hidden="true">${stoneWall()}${stoneWall()}</div>
          <div class="splash-guide" aria-hidden="true"><span class="sg-bubble">${esc(t('splash.hello'))}</span>${guideSprite('welcome', { props: false })}</div>
          <div class="brand">
            <svg class="spark draw" viewBox="0 0 100 100" aria-hidden="true">
              <defs><linearGradient id="splash-sg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#f584d6"/><stop offset=".5" stop-color="#c065f5"/><stop offset="1" stop-color="#8a6bff"/>
              </linearGradient></defs>
              <path class="fill" fill="url(#splash-sg)" d="M50 2C53 34 66 47 98 50C66 53 53 66 50 98C47 66 34 53 2 50C34 47 47 34 50 2Z"/>
              <path class="line" pathLength="1" d="M50 2C53 34 66 47 98 50C66 53 53 66 50 98C47 66 34 53 2 50C34 47 47 34 50 2Z"/>
            </svg>
            ${splashTitle()}
            <span class="sub">${esc(t('splash.sub'))}</span>
            <span class="seasons" aria-hidden="true">${[1, 2, 3, 4].map((n) => `<b>${esc(t('season.' + n))}</b>`).join('')}</span>
          </div>
          <span class="screen-label">01 SPLASH</span>
        </div>`,
      enter: () => {
        if (autoAdvance) splashTimer = setTimeout(() => navigate('login'), 3000);
      },
    },

    login: {
      render: () => `
        <div class="screen login">
          <img class="bg" src="../img/login-bg.jpg" alt="" />
          <div class="shade"></div>
          <div class="top">
            ${langBtn(true)}
          </div>
          <div class="center">
            ${spark('spark-glow')}
            <h1>${esc(t('login.title'))}<br /><em>${esc(VILLAGE.name)}</em></h1>
            <p class="lead">${t('login.lead')}</p>
          </div>
          <div class="actions">
            <button class="btn kakao" data-go="home"><span class="mark">${ICON.kakao}</span>${esc(t('login.kakao'))}</button>
            <button class="btn apple" data-go="home"><span class="mark">${ICON.apple}</span>${esc(t('login.apple'))}</button>
            <button class="btn" data-go="home"><span class="mark">${ICON.google}</span>${esc(t('login.google'))}</button>
            <div class="divider">${esc(t('login.or'))}</div>
            <button class="btn primary" data-go="home">${esc(t('login.guest'))}</button>
          </div>
          <p class="terms">${t('login.terms')}</p>
          <span class="screen-label">02 LOGIN</span>
        </div>`,
    },

    home: {
      render: () => {
        const spots = SPOTS.filter((s) => homeCategory === 'all' || s.category === homeCategory);
        return `
        <div class="screen home">
          <div class="aura a1"></div>
          <header class="appbar">
            <div class="logo">${spark()}<span>${esc(t('home.logo'))}</span></div>
            <div class="right">
              ${Points.chip()}
              ${langBtn()}
              <button class="icon-btn round" data-action="todo" aria-label="${esc(t('home.alerts'))}">${ICON.bell}</button>
            </div>
          </header>
          <div class="body">
            <div class="greet">
              <div class="greet-txt">
                <p>${esc(t('home.hello'))}</p>
                <h1>${t('home.greet')}</h1>
              </div>
              <div class="greet-guide" aria-hidden="true">
                <span class="gg-bubble">${esc(window.Mood && Mood.get().edition !== 'day' ? t('mood.hi.' + Mood.get().edition) : t('guide.welcome'))}</span>
                ${guideSprite('welcome')}
              </div>
            </div>

            <section>
              <div class="hero">
                <span class="tag">${esc(t('home.heroTag'))}</span>
                ${spark('deco', WHITE)}${spark('deco d2', WHITE)}
                <h2>${esc(t('home.heroTitle'))}<br />${esc(VILLAGE.name)}</h2>
                <p>${esc(t('home.heroSub'))}</p>
                <button class="cta" data-go="course">${esc(t('home.heroCta'))} ${ICON.arrow}</button>
              </div>
            </section>

            <section>
              <div class="section-head"><h3>${esc(t('home.villageMap'))}</h3><button class="link-btn" data-go="map">${esc(t('home.openMap'))}</button></div>
              <button class="village-map" data-go="map" aria-label="${esc(t('home.openMap'))}">
                <div class="vm-map map" id="homeMap"></div>
                <span class="vm-tag">${spark()}${esc(t('home.villageMapTag', { n: SPOTS.length }))}</span>
              </button>
            </section>

            <section>
              <div class="quiz-card">
                <div class="qc-txt">
                  <strong>🔎 ${esc(t('home.quizTitle'))}</strong>
                  <span>${esc(t('home.quizSub', { n: Quiz.solved(), total: Quiz.total() }))}</span>
                  <div class="qc-btns">
                    <button class="btn small primary" data-action="quiz-next"${Quiz.nextOpen() ? '' : ' disabled'}>${esc(Quiz.nextOpen() ? t('home.quizGo') : t('qz.allDone'))}</button>
                    <button class="btn small" data-go="closet">👕 ${esc(t('home.closetGo'))}</button>
                  </div>
                </div>
                <button class="qc-art" data-go="closet" aria-label="${esc(t('cl.title'))}">${guideSprite('point')}</button>
              </div>
            </section>

            <section>
              <button class="stamp-card" data-go="stamps">
                <span class="sc-txt">
                  <strong>${ICON.stamps}${esc(t('st.title'))}</strong>
                  <span>${esc(t('st.homeSub', { n: StampTour.count(), total: StampTour.total() }))}</span>
                  <span class="sc-bar"><i style="width:${StampTour.total() ? (StampTour.count() / StampTour.total()) * 100 : 0}%"></i></span>
                </span>
                <span class="sc-mini" aria-hidden="true">${StampTour.spots().slice(0, 3).map((s) => StampTour.stampSvg(s, StampTour.has(s.id))).join('')}</span>
              </button>
            </section>

            <section>
              <button class="cam-card" data-go="camera">
                <span class="cc-txt">
                  <strong>${ICON.camera}${esc(t('cam.card'))}</strong>
                  ${window.Mood && Mood.get().edition !== 'day'
                    ? `<span class="cc-mood ed-${Mood.get().edition}">${esc(t('mood.now', { ed: `${Mood.emoji(Mood.get().edition)} ${t('mood.ed.' + Mood.get().edition)}` }))}</span>`
                    : `<span>${esc(t('cam.cardSub'))}</span>`}
                  <span class="cc-go">${esc(t('cam.open'))} ${ICON.arrow}</span>
                </span>
                <span class="cc-art" aria-hidden="true">${guideSprite('welcome')}${guideSprite('dol-hug')}</span>
              </button>
            </section>

            <section>
              <button class="tk-home" data-go="talk">
                <span class="tk-home-ico" aria-hidden="true">💬</span>
                <span class="tk-home-txt">
                  <strong>${esc(t('tk.home'))}</strong>
                  <span>${esc(t('tk.homeSub', { n: Talk.countFor() }))}</span>
                </span>
                <span class="go" aria-hidden="true">${ICON.chev}</span>
              </button>
            </section>

            <section>
              <div class="section-head"><h3>${esc(t('home.nearby'))}</h3><span class="small muted">${esc(t('home.nearbyHint'))}</span></div>
              <button class="nearby" data-go="spot/${SPOTS[0].id}">
                ${thumb(SPOTS[0], 'pin')}
                <span class="meta">
                  <strong>${esc(SPOTS[0].name)}</strong><span class="dist">40m</span>
                  <span class="sub" style="display:block">${esc(SPOTS[0].short)}</span>
                </span>
                <span class="go" aria-hidden="true">${ICON.chev}</span>
              </button>
            </section>

            <section>
              <div class="section-head"><h3>${esc(t('home.courses'))}</h3><button class="link-btn" data-go="course">${esc(t('home.seeAll'))}</button></div>
              <div class="hscroll">
                ${COURSES.map((c, i) => courseCardHome(c, i)).join('')}
              </div>
            </section>

            <section>
              <div class="section-head"><h3>${esc(t('home.spots'))}</h3><span class="small muted" id="spotCount">${esc(t('unit.count', { n: spots.length }))}</span></div>
              <div class="chips">
                ${CATEGORIES.map((c) => `<button class="chip" data-cat="${c.id}" aria-pressed="${c.id === homeCategory}">${esc(c.label)}</button>`).join('')}
              </div>
              <div class="hscroll spot-cards" id="spotCards">${spotCards(spots)}</div>
            </section>
          </div>

          ${tabbar('home')}
          <span class="screen-label" style="bottom:calc(var(--safe-bottom) + var(--tabbar-h) + 14px)">03 HOME</span>
        </div>`;
      },
      enter: () => initHomeMap(),
    },

    map: {
      render: () => `
        <div class="screen map">
          <header class="map-top">
            <div class="title-row">
              <h2>${esc(t('map.title'))}</h2>
              ${themeToggle()}
              ${langBtn()}
            </div>
            <div class="chips">
              ${CATEGORIES.map((c) => `<button class="chip" data-mapcat="${c.id}" aria-pressed="${c.id === mapCategory}">${esc(c.label)}</button>`).join('')}
            </div>
            <div class="course-chips" role="group" aria-label="${esc(t('mc.label'))}">
              <span class="cc-label">${esc(t('mc.label'))}</span>
              <button class="cchip all" data-action="map-course" data-id="" aria-pressed="${!mapCourse}">${esc(t('mc.all'))}</button>
              ${CURATED().map((c) => `<button class="cchip" data-action="map-course" data-id="${c.id}" aria-pressed="${c.id === mapCourse}" style="--cc:${c.color}">${c.emoji} ${esc(curText(c).chip)}</button>`).join('')}
            </div>
          </header>
          <div class="sat-map${mapCourse ? ' coursing' : ''}" id="satMap"></div>
          ${mapStyle === 'illust' ? mapFx() : ''}
          <button class="layers-btn" data-action="map-layers" aria-expanded="false" aria-controls="layersPanel" aria-label="${esc(t('ly.btn'))}">
            ${ICON.layers}${mapLayers.size ? `<b>${mapLayers.size}</b>` : ''}
          </button>
          <div class="layers-panel" id="layersPanel" hidden>
            <p>${esc(t('ly.title'))}</p>
            ${[['toilet', '🚻'], ['access', '♿'], ['parking', '🅿️'], ['local', '🍡']].map(([id, em]) => `
              <button class="ly-item" data-action="map-layer" data-id="${id}" aria-pressed="${mapLayers.has(id)}">
                <span class="ly-em" aria-hidden="true">${em}</span><span>${esc(t('ly.' + id))}</span><i aria-hidden="true"></i>
              </button>`).join('')}
            ${mapLayers.has('parking') ? `<small>${esc(t('ly.estimated', { t: kstClock() }))}</small>` : ''}
            <button class="ly-hidden" data-action="hidden-test">🔍 ${esc(t('hd.test'))} <b>${Hidden.count()}/${Hidden.total()}</b></button>
          </div>
          <p class="map-note">${esc(t(mapStyle === 'illust' ? 'map.noteIllust' : 'map.note'))}</p>
          ${ILLUST_READY ? `<button class="map-style" data-action="map-style" aria-pressed="${mapStyle === 'sat'}">
            <span class="ms-thumb ${mapStyle === 'illust' ? 'sat' : 'illust'}" aria-hidden="true"></span>${esc(t(mapStyle === 'illust' ? 'map.style.sat' : 'map.style.illust'))}
          </button>` : ''}
          <button class="locate" data-action="locate" aria-label="${esc(t('map.locate'))}">${ICON.locate}</button>
          <section class="sheet" id="mapSheet" aria-live="polite">${sheet()}</section>
          ${tabbar('map')}
          <span class="screen-label" style="bottom:calc(var(--safe-bottom) + var(--tabbar-h) + 14px)">04 MAP</span>
        </div>`,
      enter: () => initSpotMap(),
    },

    // 코스: 인자가 없으면 목록, 있으면 그 코스의 상세
    course: {
      render: (id) => {
        const c = COURSES.find((x) => x.id === id);
        return c ? courseDetail(c) : courseList();
      },
      enter: () => initRouteMaps(),
    },

    // 명소 상세 (#/spot/<명소 id>): 사진을 크게 보여 주는 소개 화면
    spot: {
      render: (id) => spotDetail(SPOTS.find((s) => s.id === id) || SPOTS[0]),
    },

    // 체험 & 로컬 맛집 (#/local): 전통 체험 시간표 · 맛집·카페 영업 상태 · 편의시설
    local: {
      render: () => localScreen(),
    },

    // 여행자 톡 (#/talk, #/talk/<명소 id>): 관광객끼리 후기·질문·꿀팁 나누기
    talk: {
      render: (spotId) => talkScreen(spotId),
    },

    // 캐릭터 꾸미기 (#/closet): 포인트로 모자·새·소품 해금하고 입히기
    closet: {
      render: () => closetScreen(),
    },

    // GPS 스탬프 투어 (#/stamps): 스탬프북 · 진행 상황 · 쿠폰함
    stamps: {
      render: () => StampTour.screen(),
    },

    // 해설사랑 한 컷 (#/camera): 카메라 화면 위에 숨비 가이드와 돌멩이 친구이 나와 포즈를 취함
    camera: {
      render: () => Camera.screen(),
      enter: () => Camera.enter(),
    },

    // 따라걷기 모드 (#/walk/<코스 id>)
    walk: {
      render: (id) => {
        const c = COURSES.find((x) => x.id === id) || COURSES[0];
        return walkScreen(c);
      },
      enter: () => initRouteMaps(),
    },
  };

  // ── 위성 지도 공통 (Leaflet + Esri World Imagery) ─────────────
  // Esri 위성 타일은 출처 표기를 하면 개발·비상업 용도로 쓸 수 있음. 실제 서비스 전에는
  // Esri(ArcGIS) 계정 키 또는 VWorld·카카오맵(스카이뷰) 같은 국내 위성 지도 API 키로 바꾸는 것을 권장.
  const SAT_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const SAT_ATTR = 'Imagery © Esri, Maxar, Earthstar Geographics';
  let liveMaps = [];
  let spotMap = null, spotMarkers = {}, meDot = null;
  function killMaps() {
    WalkGuide.stop();
    liveMaps.forEach((m) => m.remove());
    liveMaps = []; spotMap = null; spotMarkers = {}; meDot = null;
  }
  function satMap(el, { style, ...opts } = {}) {
    if (!window.L) {
      el.innerHTML = `<div class="map-offline">${esc(t('map.offline'))}<br><small>${esc(t('map.offlineSub'))}</small></div>`;
      return null;
    }
    // zoomSnap 0.25: 영역에 꼭 맞게 확대 (정수 단계만 쓰면 너무 멀어지거나 잘림)
    const illust = (style || mapStyle) === 'illust' && window.IllustMap;
    const m = L.map(el, {
      zoomControl: false, attributionControl: true, zoomSnap: 0.25, zoomDelta: 0.5, ...opts,
      // 그림 지도는 마을 둘레만 그려져 있으므로 그 밖으로는 밀려 나가지 않게
      // (여유 1: 아래쪽 카드에 가리지 않게 남쪽 끝 장소를 화면 위쪽까지 끌어올릴 수 있을 만큼 — 그림 밖은 종이색 바탕)
      ...(illust ? { maxBounds: L.latLngBounds(IllustMap.bounds).pad(1), maxBoundsViscosity: 0.9, minZoom: Math.max(opts.minZoom || 0, 16) } : {}),
    });
    m.attributionControl.setPrefix(false);
    el.classList.toggle('illust', !!illust);
    if (illust) {
      // 초가집·돌담·느티나무를 그린 그림 지도 (js/illustmap.js). 벡터라 확대해도 선명함
      IllustMap.addTo(m, el); // 확대하면 주민·동물이 움직이는 마이크로 애니메이션 포함
      m.attributionControl.addAttribution(esc(t('map.illustAttr')));
    } else {
      // 이 지역 Esri 위성 사진은 18단계까지 있음 → 그보다 가까이 확대하면 18단계 사진을 늘려서 보여줌
      L.tileLayer(SAT_URL, { maxNativeZoom: 18, maxZoom: 20, attribution: SAT_ATTR }).addTo(m);
    }
    liveMaps.push(m);
    return m;
  }
  const ll = (s) => [s.lat, s.lng];
  const hasPos = (s) => s.lat != null && s.lng != null;

  // ── 지도 탭: 명소 마커 ──
  function spotIconHtml(s) {
    const cc = mapCourse && COURSES.find((c) => c.id === mapCourse);
    const order = cc ? cc.stops.indexOf(s.id) : -1; // 고른 코스의 몇 번째 장소인지
    return `<span class="marker cat-${s.category}${s.approx ? ' approx' : ''}${order >= 0 ? ' in-course' : ''}" ${s.id === mapSelected ? 'aria-current="true"' : ''} ${order >= 0 ? `style="--cc:${cc.color}"` : ''}>
      <span class="pin">${s.image ? `<img src="../${esc(s.image)}" alt="" />` : esc(s.emoji || '📍')}</span>
      ${order >= 0 ? `<span class="cnum" aria-hidden="true">${order + 1}</span>` : ''}
      ${StampTour.has(s.id) ? '<span class="stamped" aria-hidden="true">✓</span>' : ''}
      ${Quiz.pending(s.id) ? '<span class="qbadge" aria-hidden="true">Q</span>' : ''}
      <span class="name">${esc(s.name.replace(/\s*\(.+\)/, ''))}</span>
    </span>`;
  }
  function initSpotMap() {
    const el = document.getElementById('satMap');
    const m = satMap(el, { minZoom: 15 });
    if (!m) return;
    spotMap = m;
    m.attributionControl.setPosition('topright');
    // 멀리서 볼 때는 이름표가 겹치므로 숨기고(선택한 핀은 표시), 가까이 확대하면 모두 표시
    const labelMode = () => el.classList.toggle('far', m.getZoom() < 18.25);
    m.on('zoomend', labelMode);
    const pts = SPOTS.filter(hasPos);
    pts.forEach((s) => {
      const mk = L.marker(ll(s), {
        icon: L.divIcon({ className: 'spot-icon', html: spotIconHtml(s), iconSize: [0, 0] }),
        title: s.name, alt: s.name, riseOnHover: true,
      }).on('click', () => selectSpot(s.id === mapSelected ? null : s.id, true));
      spotMarkers[s.id] = mk;
    });
    applyMapFilter();
    const course = mapCourse && COURSES.find((c) => c.id === mapCourse);
    if (course) drawCourse(m, course);
    drawLayers(m);
    Hidden.draw(m); // 히든 골목 (숨은 포토존)
    const place = mapFocusPlace && findPlace(mapFocusPlace.kind, mapFocusPlace.id);
    mapFocusPlace = null;
    const focus = mapFocus && SPOTS.find((s) => s.id === mapSelected && hasPos(s));
    mapFocus = false;
    const fit = () => {
      if (place) {
        // 카드에서 누른 곳: 가까이 + 길찾기 창에 가리지 않게 위쪽에
        m.setView(place.ll, 18.75, { animate: false });
        m.panBy([0, 150], { animate: false });
      } else if (course) {
        // 코스 경로 전체가 위 칩과 아래 요약 카드(+ 해설사 말풍선) 사이 빈 곳에 보이도록 — 카드 높이를 재서 맞춤
        const sh = document.getElementById('mapSheet');
        const below = sh ? el.getBoundingClientRect().bottom - sh.getBoundingClientRect().top + 96 : 380;
        m.fitBounds(L.latLngBounds(courseStops(course).filter(hasPos).map(ll)), { paddingTopLeft: [46, 196], paddingBottomRight: [46, below], maxZoom: 18.75, animate: false });
      } else if (focus) {
        // 선택한 명소를 가까이, 아래 카드에 가리지 않게 위쪽에 보여줌
        m.setView(ll(focus), 18.5, { animate: false });
        const p = m.project(ll(focus), m.getZoom()).add([0, 120]);
        m.panTo(m.unproject(p, m.getZoom()), { animate: false });
      } else {
        m.fitBounds(L.latLngBounds(pts.map(ll)), { paddingTopLeft: [60, 140], paddingBottomRight: [80, 150], maxZoom: 18.5, animate: false });
      }
    };
    fit(); labelMode();
    afterLayout(m, () => { fit(); labelMode(); });
    if (place) setTimeout(() => { if (spotMap === m) { pulsePlace(place); openDirections(place); } }, 450);
  }

  // ── 지도 위 테마 토글: 실시간 / 맑음 / 비 / 노을 / 야간 ──
  // 고르면 js/mood.js 가 날씨·시간대를 그 값으로 고정(기억) → 지도 분위기 + 해설사 소품(우산·초롱불 …)이 함께 바뀜
  const THEMES = [['auto', '✨'], ['clear-day', '☀️'], ['rain', '☔'], ['sunset', '🌇'], ['night', '🏮']];
  function themeToggle() {
    if (!window.Mood) return '';
    const cur = Mood.override && THEMES.some(([id]) => id === Mood.override) ? Mood.override : 'auto';
    return `<div class="theme-tg" role="radiogroup" aria-label="${esc(t('th.label'))}">
      ${THEMES.map(([id, em]) => `<button role="radio" data-action="theme" data-id="${id}" aria-checked="${id === cur}" title="${esc(t('th.' + id))}" aria-label="${esc(t('th.' + id))}">${em}</button>`).join('')}
    </div>`;
  }
  // 지도 위 효과: 내리는 빗방울 · 맑은 햇살 · 노을 아지랑이 · 밤 반딧불 (색조·불빛은 그림 안 — illustmap.js)
  function mapFx() {
    const m = window.Mood ? Mood.get() : { time: 'day', weather: 'clear' };
    const rnd = seeded(41), n = (v) => v.toFixed(2), out = [];
    if (m.weather === 'rain') for (let i = 0; i < 80; i++) out.push(`<b class="rain" style="left:${n(rnd() * 115 - 5)}%;--d:${n(0.5 + rnd() * 0.4)}s;--delay:${n(-rnd() * 2)}s"></b>`);
    if (m.weather === 'snow') for (let i = 0; i < 50; i++) out.push(`<b class="snow" style="left:${n(rnd() * 100)}%;--s:${n(3 + rnd() * 4)}px;--d:${n(6 + rnd() * 6)}s;--delay:${n(-rnd() * 10)}s"></b>`);
    if (m.time === 'night') for (let i = 0; i < 12; i++) out.push(`<b class="fly" style="left:${n(8 + rnd() * 84)}%;top:${n(25 + rnd() * 55)}%;--d:${n(3 + rnd() * 3)}s;--delay:${n(-rnd() * 4)}s"></b>`);
    if (m.weather === 'clear' && m.time === 'day') out.push('<b class="rays"></b>');
    return `<div class="map-fx" aria-hidden="true" data-time="${m.time}" data-weather="${m.weather}">${out.join('')}</div>`;
  }

  // ── 지도: 상황별 추천 코스 (칩으로 고르면 경로선 + 번호 + 요약 카드 + 해설사 멘트) ──
  const CURATED = () => COURSES.filter((c) => c.curated);
  const curText = (c) => (c.cur && (c.cur[lang] || c.cur.en || c.cur.ko)) || { chip: c.title, points: [], say: '' };
  function drawCourse(m, c) {
    const line = courseStops(c).filter(hasPos).map(ll);
    // 흰 테두리 → 코스 색 선이 그려지듯 나타남 → 그 위로 점선이 흐름
    L.polyline(line, { color: '#fff', weight: 11, opacity: 0.9, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(m);
    const main = L.polyline(line, { color: c.color, weight: 6, lineCap: 'round', lineJoin: 'round', className: 'course-draw', interactive: false }).addTo(m);
    const el = main.getElement();
    if (el) el.setAttribute('pathLength', '100');
    L.polyline(line, { color: '#fff', weight: 2.5, dashArray: '2 10', lineCap: 'round', className: 'route-dash course-flow', interactive: false }).addTo(m);
  }
  // 코스 요약 카드 (지도 아래): 해설사 멘트 + 총 소요·도보 거리·장소 수 + 핵심 포인트 + 방문 순서
  function courseCard(c) {
    const T = curText(c), stops = courseStops(c);
    const dist = courseMeters(c) * 1.25; // 직선거리 → 실제 골목길은 조금 더 김
    return `
      <div class="ccx" style="--cc:${c.color}">
        <div class="ccx-guide" aria-hidden="true">${guideSprite(c.pose || 'welcome')}</div>
        <p class="ccx-bubble">${esc(T.say)}</p>
        <div class="ccx-head"><span class="ccx-emoji" aria-hidden="true">${c.emoji}</span><strong>${esc(c.title)}</strong>
          <button class="say-btn" data-action="say-course" data-id="${c.id}" aria-label="${esc(t('voice.listen'))}">${ICON.wave}</button></div>
        <div class="ccx-facts">
          <div><b>${esc(fmtMin(c.minutes || courseMinutes(c)))}</b><span>${esc(t('mc.time'))}</span></div>
          <div><b>${esc(t('course.about', { d: fmtM(dist) }))}</b><span>${esc(t('mc.dist'))}</span></div>
          <div><b>${esc(t('unit.count', { n: stops.length }))}</b><span>${esc(t('mc.stops'))}</span></div>
        </div>
        <ul class="ccx-points">${T.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
        <ol class="ccx-stops">${stops.map((s, i) => `<li><button data-spot="${s.id}"><b>${i + 1}</b>${esc(shortName(s))}</button></li>`).join('')}</ol>
        <div class="ccx-actions">
          <button class="btn" data-action="map-course" data-id="">${esc(t('mc.all'))}</button>
          <button class="btn primary" data-go="walk/${c.id}">${ICON.play}${esc(t('mc.start'))}</button>
        </div>
      </div>`;
  }

  // 코스 음성 안내: 해설사 멘트 + 총 소요·도보 거리
  const courseSpeech = (c) => `${curText(c).say} ${t('mc.speak', { t: fmtMin(c.minutes || courseMinutes(c)), d: fmtM(courseMeters(c) * 1.25) })}`;

  // ── 지도 레이어: 공중화장실 · 무장애 길 · 공영주차장(혼잡도) · 체험/맛집 ──
  const FAC = window.FACILITIES || { toilets: [], parking: [], paths: [] };
  const LOCALS = window.LOCAL || { experiences: [], food: [] };
  const ptext = (o) => o[lang] || o.en || o.ko; // 장소 글자 (ko·en·zh·ja·vi, 빠진 언어는 영어)
  let layerGroups = {};
  // 지금 제주 시각 (요일, 시, 분)
  function kstNow() {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
    const g = (k) => p.find((x) => x.type === k).value;
    return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g('weekday')), h: Number(g('hour')), m: Number(g('minute')) };
  }
  const kstClock = () => { const n = kstNow(); return `${String(n.h).padStart(2, '0')}:${String(n.m).padStart(2, '0')}`; };
  const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  // 주차장 혼잡도: 실시간 정보가 없어서 요일·시간대로 '예상' (주말 한낮이 가장 붐빔)
  //   실시간 주차 정보를 연결할 때는 이 함수만 바꾸면 됨 (반환: 'free' | 'normal' | 'busy')
  function parkingLevel(p) {
    const n = kstNow(), hr = n.h + n.m / 60, weekend = n.day === 0 || n.day === 6;
    let score = hr >= 11 && hr < 15 ? 2 : (hr >= 10 && hr < 11) || (hr >= 15 && hr < 17) ? 1 : 0;
    if (!weekend) score -= 0.6;
    score += p.busy || 0;
    return score >= 1.5 ? 'busy' : score >= 0.6 ? 'normal' : 'free';
  }
  // 모든 장소를 같은 모양으로: { kind, id, item, name, emoji, ll }
  function findPlace(kind, id) {
    const pick = (list) => list.find((x) => x.id === id);
    let item = null, name = '', emoji = '📍';
    if (kind === 'toilet') { item = pick(FAC.toilets); emoji = '🚻'; name = item && ptext(item); }
    if (kind === 'parking') { item = pick(FAC.parking); emoji = '🅿️'; name = item && ptext(item); }
    if (kind === 'access') { item = pick(FAC.paths); emoji = '♿'; name = item && ptext(item); }
    if (kind === 'exp') { item = pick(LOCALS.experiences); emoji = item && item.emoji; name = item && ptext(item).name; }
    if (kind === 'food') { item = pick(LOCALS.food); emoji = item && item.emoji; name = item && ptext(item).name; }
    if (!item) return null;
    const pos = kind === 'access' ? item.pts[Math.floor(item.pts.length / 2)] : [item.lat, item.lng];
    return { kind, id, item, name, emoji, ll: pos, lat: pos[0], lng: pos[1] };
  }
  function facIcon(kind, item) {
    if (kind === 'parking') { const lv = parkingLevel(item); return `<span class="fac fac-parking"><b>P</b><i class="cong c-${lv}">${esc(t('cg.est'))} ${esc(t('cg.' + lv))}</i></span>`; }
    if (kind === 'toilet') return `<span class="fac fac-toilet">🚻${item.access ? '<i>♿</i>' : ''}</span>`;
    return `<span class="fac fac-local fac-${item.type || 'exp'}">${item.emoji}</span>`;
  }
  function drawLayers(m) {
    layerGroups = {};
    const mk = (kind, item) => L.marker([item.lat, item.lng], {
      icon: L.divIcon({ className: 'fac-icon', html: facIcon(kind, item), iconSize: [0, 0] }), title: kind === 'exp' || kind === 'food' ? ptext(item).name : ptext(item), zIndexOffset: -200,
    }).on('click', () => { const p = findPlace(kind, item.id); if (p) openDirections(p); });
    layerGroups.toilet = L.layerGroup(FAC.toilets.map((x) => mk('toilet', x)));
    layerGroups.parking = L.layerGroup(FAC.parking.map((x) => mk('parking', x)));
    layerGroups.local = L.layerGroup([...LOCALS.experiences.map((x) => mk('exp', x)), ...LOCALS.food.map((x) => mk('food', x))]);
    // 무장애 길: 연두색 굵은 길 + 가운데 흰 점선, 가운데쯤 ♿ 표시
    layerGroups.access = L.layerGroup(FAC.paths.flatMap((p) => [
      L.polyline(p.pts, { color: '#2fa36b', weight: 12, opacity: 0.55, lineCap: 'round', lineJoin: 'round', className: 'bf-path' })
        .on('click', () => { const pl = findPlace('access', p.id); if (pl) openDirections(pl); }),
      L.polyline(p.pts, { color: '#fff', weight: 2.5, dashArray: '1 8', lineCap: 'round', interactive: false }),
      L.marker(p.pts[Math.floor(p.pts.length / 2)], { icon: L.divIcon({ className: 'fac-icon', html: '<span class="fac fac-access">♿</span>', iconSize: [0, 0] }), interactive: false }),
    ]));
    mapLayers.forEach((id) => layerGroups[id] && layerGroups[id].addTo(m));
  }
  function toggleLayer(id, on = !mapLayers.has(id)) {
    if (on) mapLayers.add(id); else mapLayers.delete(id);
    try { localStorage.setItem('mapLayers', JSON.stringify([...mapLayers])); } catch (e) {}
    if (spotMap && layerGroups[id]) { if (on) layerGroups[id].addTo(spotMap); else layerGroups[id].remove(); }
    document.querySelectorAll(`.ly-item[data-id="${id}"]`).forEach((b) => b.setAttribute('aria-pressed', on));
    const badge = document.querySelector('.layers-btn b');
    const btn = document.querySelector('.layers-btn');
    if (btn) { if (badge) badge.remove(); if (mapLayers.size) btn.insertAdjacentHTML('beforeend', `<b>${mapLayers.size}</b>`); }
  }
  // 카드에서 누른 장소를 지도에 보여 주기: 그 종류의 레이어를 켜고 지도 탭으로
  function focusPlace(kind, id) {
    const layer = { toilet: 'toilet', parking: 'parking', access: 'access', exp: 'local', food: 'local' }[kind];
    if (layer && !mapLayers.has(layer)) toggleLayer(layer, true);
    mapFocusPlace = { kind, id };
    mapSelected = null; mapCourse = null;
    if (currentId() === 'map') render(); else navigate('map');
  }
  function pulsePlace(place) {
    const ring = L.circleMarker(place.ll, { radius: 26, color: '#a35cff', weight: 3, fillOpacity: 0.12, className: 'place-pulse', interactive: false }).addTo(spotMap);
    setTimeout(() => ring.remove(), 4200);
  }

  // ── 길찾기 안내 창 ──
  // 출발: 마을 안에서 내 위치를 알면 내 위치, 아니면 마을 중심. 방향(8방위)·거리·걷는 시간 + 카카오맵/Google 지도 길찾기
  //   바깥 지도 앱에는 '도착지 좌표'만 넘김 (내 위치는 보내지 않음)
  let herePos = null; // 마지막으로 알려진 내 위치 (내 위치 버튼 · 스탬프 투어 · 이 창에서 다시 계산)
  const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  function bearing(a, b) {
    const toR = Math.PI / 180, y = Math.sin((b.lng - a.lng) * toR) * Math.cos(b.lat * toR);
    const x = Math.cos(a.lat * toR) * Math.sin(b.lat * toR) - Math.sin(a.lat * toR) * Math.cos(b.lat * toR) * Math.cos((b.lng - a.lng) * toR);
    return (Math.atan2(y, x) / toR + 360) % 360;
  }
  function placeStatus(place) {
    const it = place.item;
    if (place.kind === 'parking') { const lv = parkingLevel(it); return `<span class="bdg cong c-${lv}">${esc(t('cg.est'))} · ${esc(t('cg.' + lv))}</span>`; }
    if (place.kind === 'toilet') return it.access ? `<span class="bdg ok">♿ ${esc(t('lc.wcAccess'))}</span>` : '';
    if (place.kind === 'food') { const o = openState(it); return `<span class="bdg op-${o.k}">${esc(o.label)}</span>`; }
    if (place.kind === 'exp') return `<span class="bdg book-${it.booking}">${esc(t('bk.' + it.booking))}</span>`;
    if (place.kind === 'access') return `<span class="bdg ok">♿ ${esc(t('lc.kind.access'))}</span>`;
    return '';
  }
  function openDirections(place) {
    document.querySelectorAll('.dir-modal').forEach((x) => x.remove());
    const el = document.createElement('div');
    el.className = 'dir-modal';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'dirTitle');
    const draw = (note = '') => {
      const inVillage = herePos && meters(herePos, VILLAGE.center) < 1500;
      const from = inVillage ? herePos : (VILLAGE.origin || VILLAGE.center);
      const d = meters(from, place), mins = Math.max(1, Math.round((d * 1.3) / 67)); // 골목길 보정 1.3 · 분당 67m(시속 4km)
      const dir = t('dir.' + DIRS[Math.round(bearing(from, place) / 45) % 8]);
      el._speech = t('dr.speak', { name: place.name, dir, d: fmtM(d), m: mins }); // 음성 안내 문장
      const kakao = `https://map.kakao.com/link/to/${encodeURIComponent(place.name)},${place.lat},${place.lng}`;
      const google = `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}&travelmode=walking`;
      el.innerHTML = `
        <div class="dir-card">
          <button class="dir-close" data-dir="close" aria-label="${esc(t('dr.close'))}">${ICON.close}</button>
          <div class="dir-head">
            <span class="dir-emoji" aria-hidden="true">${place.emoji}</span>
            <div><small>${esc(t('dr.title'))} · ${esc(t('lc.kind.' + place.kind))}</small><strong id="dirTitle">${esc(place.name)}</strong></div>
            <button class="say-btn" data-dir="say" aria-label="${esc(t('voice.listen'))}">${ICON.wave}</button>
          </div>
          <div class="dir-badges">${placeStatus(place)}${isSample(place) ? `<span class="bdg sample">${esc(t('lc.sample'))}</span>` : ''}</div>
          <ol class="dir-route">
            <li class="from"><i aria-hidden="true">📍</i><span>${esc(inVillage ? t('dr.me') : t('dr.center'))}</span></li>
            <li class="leg"><i aria-hidden="true">${ICON.walkman}</i><span><b>${esc(t('dr.line', { dir, d: fmtM(d) }))}</b>${esc(t('dr.walk', { m: mins }))}</span></li>
            <li class="to"><i aria-hidden="true">🏁</i><span>${esc(place.name)}</span></li>
          </ol>
          ${place.kind === 'access' ? `<p class="dir-tip">♿ ${esc(t('dr.accessTip'))}</p>` : ''}
          ${note ? `<p class="dir-tip">${esc(note)}</p>` : ''}
          <div class="dir-guide" aria-hidden="true"><span class="dir-say">${esc(t('dr.say'))}</span>${guideSprite('point')}</div>
          <button class="dir-locate" data-dir="locate">${ICON.locate}${esc(t('dr.locate'))}</button>
          <div class="dir-actions">
            <a class="btn" href="${kakao}" target="_blank" rel="noopener">${esc(t('dr.kakao'))}</a>
            <a class="btn" href="${google}" target="_blank" rel="noopener">${esc(t('dr.google'))}</a>
            <button class="btn primary" data-dir="map">${esc(t('dr.onMap'))}</button>
          </div>
        </div>`;
    };
    const close = () => { el.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-dir]');
      if (!b) { if (e.target === el) close(); return; }
      if (b.dataset.dir === 'close' || b.dataset.dir === 'map') {
        if ('speechSynthesis' in window && Narrator.state !== 'playing') speechSynthesis.cancel(); // 창을 닫으면 안내 멘트도 멈춤
        close();
        if (b.dataset.dir === 'map' && currentId() !== 'map') focusPlace(place.kind, place.id);
      }
      if (b.dataset.dir === 'say') Narrator.say(el._speech, { force: true });
      if (b.dataset.dir === 'locate') {
        if (!navigator.geolocation) { draw(t('toast.noGeo')); return; }
        b.disabled = true;
        navigator.geolocation.getCurrentPosition((p) => {
          herePos = { lat: p.coords.latitude, lng: p.coords.longitude };
          draw(meters(herePos, VILLAGE.center) < 1500 ? '' : t('dr.far'));
          Narrator.say(el._speech); // 다시 계산한 길을 말로도
        }, () => draw(t('toast.geoDenied')), { enableHighAccuracy: true, timeout: 10000 });
      }
    });
    document.addEventListener('keydown', onKey);
    draw();
    document.body.appendChild(el);
    el.querySelector('.dir-close').focus();
    Narrator.say(el._speech); // "흑돼지 구이집까지 남쪽으로 약 320미터, 걸어서 약 6분이에요"
  }
  const isSample = (place) => ['toilet', 'parking', 'access', 'exp', 'food'].includes(place.kind); // 지금은 모두 예시 데이터

  // ── 홈: 한눈에 보는 마을 그림 지도 (움직이지 않는 미리보기, 누르면 지도 탭으로) ──
  // 홈은 위성/그림 설정과 상관없이 항상 그림 지도
  function initHomeMap() {
    const el = document.getElementById('homeMap');
    if (!el) return;
    const still = { dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false, tap: false };
    const m = satMap(el, { ...still, style: ILLUST_READY ? 'illust' : 'sat' });
    if (!m) return;
    el.classList.add('far'); // 이름표는 숨기고 사진 핀만
    const placed = SPOTS.filter(hasPos);
    placed.forEach((s) => L.marker(ll(s), {
      icon: L.divIcon({ className: 'spot-icon', html: spotIconHtml(s), iconSize: [0, 0] }), interactive: false, keyboard: false,
    }).addTo(m));
    const area = ILLUST_READY ? IllustMap.townBounds : L.latLngBounds(placed.map(ll));
    const fit = () => m.fitBounds(area, { padding: [10, 10], animate: false });
    fit();
    afterLayout(m, fit);
  }

  // 화면을 막 그린 직후에는 지도 상자 크기가 아직 확정되지 않아 확대 수준이 틀어질 수 있어, 한 박자 뒤 다시 맞춤
  function afterLayout(m, fn) {
    requestAnimationFrame(() => setTimeout(() => {
      if (!liveMaps.includes(m)) return;
      m.invalidateSize(false);
      fn();
    }, 30));
  }
  function applyMapFilter() {
    if (!spotMap) return;
    const cc = mapCourse && COURSES.find((c) => c.id === mapCourse);
    SPOTS.filter(hasPos).forEach((s) => {
      const show = mapCategory === 'all' || s.category === mapCategory || (cc && cc.stops.includes(s.id)); // 코스 장소는 분류와 상관없이 보임
      const mk = spotMarkers[s.id];
      if (show && !spotMap.hasLayer(mk)) mk.addTo(spotMap);
      if (!show && spotMap.hasLayer(mk)) mk.remove();
    });
  }
  // 선택한 명소가 아래 카드에 가리지 않게 살짝 위로 오도록 이동
  function panToSpot(s) {
    if (!spotMap || !hasPos(s)) return;
    const p = spotMap.project(ll(s), spotMap.getZoom()).add([0, 90]);
    spotMap.panTo(spotMap.unproject(p, spotMap.getZoom()), { animate: true, duration: 0.5 });
  }
  function locateMe() {
    if (!navigator.geolocation) return toast(t('toast.noGeo'));
    toast(t('toast.locating'));
    navigator.geolocation.getCurrentPosition((pos) => {
      herePos = { lat: pos.coords.latitude, lng: pos.coords.longitude }; // 길찾기 안내의 출발점으로도 씀
      if (!spotMap) return;
      const me = [pos.coords.latitude, pos.coords.longitude];
      if (meDot) meDot.remove();
      meDot = L.layerGroup([
        L.circle(me, { radius: Math.min(pos.coords.accuracy, 200), color: '#3a8bff', weight: 1, fillOpacity: 0.12 }),
        L.circleMarker(me, { radius: 7, color: '#fff', weight: 3, fillColor: '#3a8bff', fillOpacity: 1 }),
      ]).addTo(spotMap);
      const km = spotMap.distance(me, [VILLAGE.center.lat, VILLAGE.center.lng]) / 1000;
      if (km > 1.5) toast(t('toast.outside', { d: `${km < 10 ? km.toFixed(1) : Math.round(km)}km` }));
      else spotMap.panTo(me);
    }, () => toast(t('toast.geoDenied')), { enableHighAccuracy: true, timeout: 10000 });
  }

  // ── 코스: 경로 지도 (목록 썸네일 · 상세 · 따라걷기) ──
  // 장소 사이를 직선으로 잇는 경로 (실제 골목길 경로는 길찾기 연동 단계에서)
  function initRouteMaps() {
    document.querySelectorAll('[data-route]').forEach((el) => {
      const c = COURSES.find((x) => x.id === el.dataset.route);
      const stops = courseStops(c).filter(hasPos);
      const done = Number(el.dataset.done || 0), current = Number(el.dataset.current ?? -1);
      const mode = el.dataset.mode; // thumb | detail | walk
      const still = mode === 'thumb';
      const m = satMap(el, still
        ? { dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false, tap: false }
        : { minZoom: 15 });
      if (!m) return;
      const line = stops.map(ll);
      L.polyline(line, { color: '#fff', weight: 9, opacity: 0.85, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(m);
      L.polyline(line, { color: '#a35cff', weight: 4, dashArray: '2 10', lineCap: 'round', className: 'route-dash', interactive: false }).addTo(m);
      if (done > 0) L.polyline(line.slice(0, done + 1), { color: '#a35cff', weight: 6, lineCap: 'round', interactive: false }).addTo(m);
      stops.forEach((s, i) => {
        const state = i < done ? 'done' : i === current ? 'current' : '';
        L.marker(ll(s), {
          icon: L.divIcon({ className: 'stop-icon', html: `<span class="stop-pin ${state}${s.approx ? ' approx' : ''}">${i < done ? '✓' : i + 1}</span>`, iconSize: [0, 0] }),
          interactive: false, keyboard: false, zIndexOffset: state === 'current' ? 1000 : 0,
        }).addTo(m);
      });
      const pad = mode === 'walk' ? { paddingTopLeft: [40, 120], paddingBottomRight: [40, 300] }
        : mode === 'thumb' ? { paddingTopLeft: [30, 24], paddingBottomRight: [30, 36] } : { paddingTopLeft: [36, 36], paddingBottomRight: [36, 44] };
      const fit = () => {
        if (mode === 'walk' && current >= 0 && stops[current]) {
          // 따라걷기: 지금 걷는 구간(이전 장소 → 다음 장소)을 카드 위 공간에 크게 보여줌
          const leg = current > 0 ? [ll(stops[current - 1]), ll(stops[current])] : [ll(stops[current])];
          m.fitBounds(L.latLngBounds(leg), { ...pad, maxZoom: 18.75, animate: false });
        } else {
          m.fitBounds(L.latLngBounds(line), { ...pad, maxZoom: 19, animate: false });
        }
      };
      fit();
      afterLayout(m, fit);
      if (mode === 'walk' && current >= 0 && stops[current]) WalkGuide.start(m, stops, current);
    });
  }

  // ── 따라걷기: 지도 위를 함께 걷는 해설사 캐릭터 ──
  // · 마을 안에서 위치 권한이 있으면 → 캐릭터가 내 위치를 따라 움직이고, 다음 장소 25m 안에 들어오면 해설 시작
  // · 위치가 없거나 마을 밖이면(콘솔 미리보기 포함) → 이전 장소에서 다음 장소까지 캐릭터가 스스로 걸어가는 미리보기
  // · 해설 중에는 캐릭터가 말하는 동작을 하고, 문장 자막은 미니 플레이어 말풍선에 나옴
  const WalkGuide = (() => {
    const ARRIVE_M = 25;
    let map = null, mk = null, el = null, bubble = null, raf = 0, watch = null, timer = 0;
    let from = null, to = null, spot = null, mode = 'demo', arrived = false, lastText = '';
    let body = null, pose = '', flip = false, afterSaid = false;

    // 상황에 맞는 포즈로 바꿔 끼움. 길 안내 포즈는 오른쪽을 가리키므로, 서쪽으로 걸을 때는 좌우를 뒤집음
    function setPose(p) {
      if (!body || p === pose) return;
      pose = p;
      body.innerHTML = guideSprite(p);
      body.classList.toggle('flip', p === 'point' && flip);
    }
    function say(text) {
      if (!bubble || text === lastText) return;
      lastText = text;
      bubble.textContent = text;
      bubble.hidden = !text;
    }
    function move(pos) {
      if (!mk) return;
      mk.setLatLng([pos.lat, pos.lng]);
      if (!arrived) say(t('guide.walking', { name: shortName(spot), d: fmtM(Math.max(0, Math.round(meters(pos, to) / 10) * 10)) }));
    }
    function arrive() {
      if (arrived) return;
      arrived = true;
      cancelAnimationFrame(raf);
      el.classList.remove('walking');
      el.classList.add('arrived');
      // 주민이 사는 전통가옥이면 먼저 "쉿!" 당부, 아니면 반갑게 도착 인사
      const house = spot.category === 'house';
      setPose(house ? 'caution' : 'welcome');
      say(house ? t('guide.caution') : t('guide.arrived', { name: shortName(spot) }));
      Narrator.say(lastText); // 도착 인사·당부를 말로도 (끝난 뒤 해설이 이어짐)
      // 도착 지점은 보통 화면 위쪽이라 해설 플레이어에 가려짐 → 플레이어와 아래 카드 사이 가운데로 옮김
      if (map) map.panTo([to.lat, to.lng], { animate: true, duration: 0.8 });
      if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate([20, 60, 20]);
      // 말풍선을 잠깐 보여 준 뒤 해설 시작 (이미 이 장소 해설을 듣는 중이면 그대로 둠)
      // (음성 안내를 켜 뒀으면 인사 말소리가 끝날 만큼 조금 더 기다림)
      const wait = Narrator.autoOn() ? (house ? 4200 : 2800) : (house ? 2800 : 1400);
      timer = setTimeout(() => { if (Narrator.spotId !== spot.id) Narrator.play(spot); }, wait);
    }

    // 미리보기 걷기: 실제 걸음보다 빠르게 (10m/초, 6~18초)
    function demo() {
      const dist = meters(from, to);
      const dur = Math.min(18, Math.max(6, dist / 10)) * 1000;
      const t0 = performance.now();
      const step = (now) => {
        if (mode !== 'demo' || !mk) return;
        const p = Math.min(1, (now - t0) / dur);
        const e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2; // 천천히 출발해 천천히 멈춤
        move({ lat: from.lat + (to.lat - from.lat) * e, lng: from.lng + (to.lng - from.lng) * e });
        if (p < 1) raf = requestAnimationFrame(step); else arrive();
      };
      raf = requestAnimationFrame(step);
    }

    function onGps(p) {
      if (!mk) return;
      const me = { lat: p.coords.latitude, lng: p.coords.longitude };
      if (meters(me, VILLAGE.center) > 1500) return; // 마을 밖이면 미리보기 걷기를 계속
      if (mode === 'demo') { mode = 'gps'; cancelAnimationFrame(raf); el.classList.add('walking'); }
      move(me);
      map.panInside([me.lat, me.lng], { paddingTopLeft: [40, 140], paddingBottomRight: [40, 300] });
      if (meters(me, to) <= ARRIVE_M) arrive();
    }

    function start(m, stops, i) {
      stop();
      map = m; spot = stops[i]; to = spot;
      // 첫 장소는 이전 장소가 없으므로 남쪽 약 60m 지점에서 출발
      from = i > 0 ? stops[i - 1] : { lat: spot.lat - 0.00055, lng: spot.lng - 0.0002 };
      mode = 'demo'; arrived = false; lastText = ''; pose = '';
      flip = to.lng < from.lng;
      mk = L.marker([from.lat, from.lng], {
        icon: L.divIcon({
          className: 'walker-icon', iconSize: [0, 0],
          html: `<div class="walker walking">
            <span class="wk-bubble" hidden></span>
            <button class="wk-body" aria-label="${esc(t('guide.tap'))}"></button>
          </div>`,
        }),
        zIndexOffset: 2000, keyboard: false,
      }).addTo(m);
      el = mk.getElement().querySelector('.walker');
      bubble = el.querySelector('.wk-bubble');
      body = el.querySelector('.wk-body');
      setPose('point');
      el.querySelector('.wk-body').addEventListener('click', (e) => { e.stopPropagation(); Narrator.play(spot); });
      L.DomEvent.disableClickPropagation(el);
      move(from);
      Narrator.say(lastText); // "○○까지 같이 걸어요 · 250m 남았어요"
      afterSaid = false;
      demo();
      if (navigator.geolocation) watch = navigator.geolocation.watchPosition(onGps, () => {}, { enableHighAccuracy: true, maximumAge: 5000 });
      sync();
    }

    function stop() {
      cancelAnimationFrame(raf); clearTimeout(timer);
      if (watch != null) navigator.geolocation.clearWatch(watch);
      watch = null; map = null; mk = null; el = null; bubble = null; body = null; spot = null; pose = '';
    }

    // 해설 상태에 맞춰 포즈·동작·말풍선 바꿈
    //   걷는 중 → 길 안내(point) | 해설 중 → 설명(explain, 입 움직임) | 다 들음 → 다시 길 안내 + 다음 장소 안내
    function sync() {
      if (!el) return;
      const mine = Narrator.spotId === spot.id;
      el.classList.toggle('talking', mine && Narrator.state === 'playing');
      if (mine && Narrator.state !== 'idle') { setPose('explain'); bubble.hidden = true; return; } // 자막은 플레이어 말풍선에
      if (!arrived) { setPose('point'); bubble.hidden = !lastText; return; }
      if (Narrator.heard(spot.id)) {
        setPose('point'); say(t('guide.after')); bubble.hidden = false;
        if (!afterSaid && Narrator.state === 'idle') { afterSaid = true; setTimeout(() => Narrator.say(t('guide.after')), 400); }
      }
      else bubble.hidden = !lastText; // 도착 인사·당부를 보여 주는 중
    }
    return { start, stop, sync };
  })();

  // ── 코스 공통 ─────────────────────────────
  const spotById = (id) => SPOTS.find((s) => s.id === id);
  const courseStops = (c) => c.stops.map(spotById).filter(Boolean);
  const courseMinutes = (c) => courseStops(c).reduce((sum, s) => sum + (s.duration || 0), 0);
  // 두 지점 사이 직선 거리(m). 실제 골목길로 걸으면 이보다 조금 더 걸림
  function meters(a, b) {
    const R = 6371000, toR = Math.PI / 180;
    const dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const courseMeters = (c) => { const s = courseStops(c); let d = 0; for (let i = 1; i < s.length; i++) d += meters(s[i - 1], s[i]); return d; };
  const fmtM = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${Math.round(m / 10) * 10}m`);
  const fmtMin = (m) => (m >= 60
    ? t('unit.hour', { n: Math.floor(m / 60) }) + (m % 60 ? ' ' + t('unit.min', { n: m % 60 }) : '')
    : t('unit.min', { n: m }));

  // 진행 상황은 이 기기에만 저장 (앱을 닫았다 열어도 이어서 걷기). 저장이 막힌 환경이면 메모리에만 둔다.
  const memProgress = {};
  function getProgress(id) {
    try { const v = localStorage.getItem('walk:' + id); if (v != null) return Number(v) || 0; } catch (e) {}
    return memProgress[id] || 0;
  }
  function setProgress(id, n) {
    memProgress[id] = n;
    try { if (n > 0) localStorage.setItem('walk:' + id, String(n)); else localStorage.removeItem('walk:' + id); } catch (e) {}
  }

  // 경로 지도 자리. 화면을 그린 뒤 initRouteMaps() 가 이 자리에 위성 지도 + 경로선 + 번호 핀을 올린다.
  function routeMap(c, { current = -1, done = 0, mode = 'detail', aspect = 1.1 } = {}) {
    return `<div class="route-map ${mode}" data-route="${c.id}" data-mode="${mode}" data-done="${done}" data-current="${current}"
      ${mode === 'walk' ? '' : `style="aspect-ratio:${aspect}"`}></div>`;
  }

  function courseList() {
    return `
      <div class="screen course">
        <header class="page-head">
          <h2>${esc(t('course.title'))}</h2>
          ${langBtn()}
        </header>
        <div class="body">
          <p class="lead">${t('course.lead')}</p>
          ${COURSES.map((c, i) => {
            const stops = courseStops(c);
            const prog = getProgress(c.id);
            return `
            <button class="course-item" data-go="course/${c.id}">
              ${routeMap(c, { mode: 'thumb', aspect: 2 })}
              <div class="txt">
                <div class="row">
                  <strong>${esc(c.title)}</strong>
                  ${prog > 0 && prog < stops.length ? `<span class="badge">${esc(t('course.resume', { a: prog, b: stops.length }))}</span>` : ''}
                  ${prog >= stops.length ? `<span class="badge done">${esc(t('course.done'))}</span>` : ''}
                </div>
                <span class="sub">${esc(c.desc)}</span>
                <span class="facts">${esc(t('course.facts', { n: t('unit.count', { n: stops.length }), t: fmtMin(courseMinutes(c)), d: fmtM(courseMeters(c)) }))}</span>
                <span class="stops">${stops.map((s) => esc(shortName(s))).join(' → ')}</span>
              </div>
            </button>`;
          }).join('')}
        </div>
        ${tabbar('course')}
        <span class="screen-label" style="bottom:calc(var(--safe-bottom) + var(--tabbar-h) + 14px)">05 COURSE</span>
      </div>`;
  }

  function courseDetail(c) {
    const stops = courseStops(c);
    const prog = getProgress(c.id);
    const resume = prog > 0 && prog < stops.length;
    return `
      <div class="screen course detail">
        <header class="page-head">
          <button class="icon-btn round" data-go="course" aria-label="${esc(t('course.backAria'))}">${ICON.back}</button>
          <h2>${esc(c.title)}</h2>
          <span style="width:40px"></span>
        </header>
        <div class="body">
          ${routeMap(c, { done: resume ? prog : 0, current: resume ? prog : -1 })}
          <p class="desc">${esc(c.desc)}</p>
          <div class="facts-row">
            <div><strong>${esc(t('unit.count', { n: stops.length }))}</strong><span>${esc(t('course.places'))}</span></div>
            <div><strong>${esc(fmtMin(courseMinutes(c)))}</strong><span>${esc(t('course.time'))}</span></div>
            <div><strong>${esc(t('course.about', { d: fmtM(courseMeters(c)) }))}</strong><span>${esc(t('course.dist'))}</span></div>
          </div>
          <ol class="stop-list">
            ${stops.map((s, i) => `
              <li class="${resume && i < prog ? 'done' : ''}">
                <span class="num">${resume && i < prog ? '✓' : i + 1}</span>
                <button class="open" data-go="spot/${s.id}">
                  ${thumb(s)}
                  <span class="meta"><strong>${esc(s.name)}</strong><span class="sub">${esc(s.short)} · ${esc(t('unit.min', { n: s.duration }))}</span></span>
                </button>
                <button class="mini-listen" data-action="listen" data-id="${s.id}" aria-label="${esc(t('course.listenAria', { name: s.name }))}">${ICON.wave}</button>
              </li>`).join('')}
          </ol>
        </div>
        <div class="cta-bar">
          ${resume ? `<button class="btn" data-action="walk-restart" data-id="${c.id}">${esc(t('course.restart'))}</button>` : ''}
          <button class="btn primary" data-go="walk/${c.id}">${resume ? esc(t('course.continue', { a: prog + 1, b: stops.length })) : `${ICON.play}${esc(t('course.start'))}`}</button>
        </div>
        <span class="screen-label">05 COURSE DETAIL</span>
      </div>`;
  }

  function walkScreen(c) {
    const stops = courseStops(c);
    const i = Math.min(getProgress(c.id), stops.length);
    if (i >= stops.length) return walkDone(c);
    const s = stops[i];
    return `
      <div class="screen walk">
        <header class="page-head">
          <button class="icon-btn round" data-go="course/${c.id}" aria-label="${esc(t('walk.backAria'))}">${ICON.back}</button>
          <h2>${esc(c.title)}</h2>
          <button class="icon-btn" data-go="course/${c.id}">${esc(t('walk.quit'))}</button>
        </header>
        <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${stops.length}" aria-valuenow="${i}">
          ${stops.map((_, k) => `<span class="${k < i ? 'on' : k === i ? 'now' : ''}"></span>`).join('')}
        </div>
        <div class="walk-map">${routeMap(c, { done: i, current: i, mode: 'walk' })}</div>
        <section class="walk-card">
          <div class="step">${i + 1} / ${stops.length} · ${esc(t(i === 0 ? 'walk.first' : 'walk.next'))}</div>
          <div class="next">
            <button class="ph-btn" data-go="spot/${s.id}" aria-label="${esc(t('map.more'))}">${s.image ? `<img class="ph" src="../${esc(s.image)}" alt="" />` : `<span class="ph emoji">${esc(s.emoji || '📍')}</span>`}</button>
            <div class="meta">
              <strong>${esc(s.name)}</strong>
              <span class="sub">${esc(s.short)}</span>
              <span class="time">${esc(t('map.visit', { t: t('unit.min', { n: s.duration }) }))}${i > 0 ? ` · ${esc(t('walk.from', { name: shortName(stops[i - 1]), d: fmtM(meters(stops[i - 1], s)) }))}` : ''}</span>
            </div>
          </div>
          <div class="actions">
            <button class="btn listen" data-action="listen" data-id="${s.id}">${ICON.wave}<span class="lbl" data-base="${esc(t('walk.listen'))}">${esc(t('walk.listen'))}</span></button>
            <button class="btn primary" data-action="arrive" data-id="${c.id}">${esc(t('walk.arrive'))}</button>
          </div>
          ${i > 0 ? `<button class="link-btn back-step" data-action="walk-prev" data-id="${c.id}">${esc(t('walk.prev'))}</button>` : ''}
          <p class="hint">${esc(t('walk.hint'))}</p>
        </section>
        <span class="screen-label">06 WALK</span>
      </div>`;
  }

  function walkDone(c) {
    const stops = courseStops(c);
    return `
      <div class="screen walk done">
        <div class="aura a1"></div><div class="aura a2"></div>
        <div class="done-body">
          ${spark('spark-glow big')}
          <h1>${esc(t('done.title'))}</h1>
          <p>${esc(c.title)} · ${esc(t('unit.count', { n: stops.length }))} · ${esc(t('map.visit', { t: fmtMin(courseMinutes(c)) }))}</p>
          <ol class="done-list">
            ${stops.map((s) => `<li>${thumb(s)}<span>${esc(s.name)}</span><b>✓</b></li>`).join('')}
          </ol>
          <div class="done-passport">${Passport.button()}</div>
        </div>
        <div class="cta-bar">
          <button class="btn" data-action="walk-restart" data-id="${c.id}">${esc(t('done.again'))}</button>
          <button class="btn primary" data-go="course">${esc(t('done.other'))}</button>
        </div>
        <span class="screen-label">06 WALK DONE</span>
      </div>`;
  }

  // ── 홈: 추천 코스 카드 — 코스 대표 사진을 크게 + 들르는 곳 사진 동그라미 + 장소 수·시간 ──
  function courseCardHome(c, i) {
    const stops = courseStops(c);
    const cover = spotById(c.cover) || stops.find((s) => s.image);
    const thumbs = stops.filter((s) => s.image && s.id !== (cover && cover.id)).slice(0, 3);
    const mins = c.minutes || courseMinutes(c);
    return `
      <button class="course-card" data-go="course/${c.id}">
        <div class="art ${cover && cover.image ? 'photo' : `c${i % 3}`}">
          ${cover && cover.image ? `<img class="cv" src="../${esc(cover.image)}" alt="" loading="lazy" />` : spark()}
          ${c.emoji ? `<span class="cc-emoji" aria-hidden="true">${c.emoji}</span>` : ''}
          <span class="count">${esc(t('unit.count', { n: stops.length }))} · ${esc(fmtMin(mins))}</span>
          ${thumbs.length ? `<span class="cc-thumbs" aria-hidden="true">${thumbs.map((s) => `<img src="../${esc(s.image)}" alt="" loading="lazy" />`).join('')}${stops.length - 1 > thumbs.length ? `<b>+${stops.length - 1 - thumbs.length}</b>` : ''}</span>` : ''}
          ${cover && cover.credit ? `<small class="cc-credit">${esc(cover.credit)}</small>` : ''}
        </div>
        <div class="txt"><strong>${esc(c.title)}</strong><span class="sub">${esc(c.desc)}</span></div>
      </button>`;
  }

  // ── 홈: 명소 카드 (추천 코스 카드와 같은 모양, 위쪽에 사진을 크게) ──
  function spotCards(spots) {
    return spots.map((s) => {
      const cat = CATEGORIES.find((c) => c.id === s.category);
      return `
        <button class="spot-card" data-go="spot/${s.id}">
          <div class="art">
            ${s.image ? `<img src="../${esc(s.image)}" alt="" loading="lazy" />` : `<span class="emoji" aria-hidden="true">${esc(s.emoji || '📍')}</span>`}
            <span class="cat cat-${s.category}">${esc(cat ? cat.label : '')}</span>
            ${s.duration ? `<span class="count">${ICON.clock}${esc(t('unit.min', { n: s.duration }))}</span>` : ''}
          </div>
          <div class="txt"><strong>${esc(s.name)}</strong><span class="sub">${esc(s.short)}</span></div>
        </button>`;
    }).join('');
  }

  // ── 명소 영상 (유튜브 공식 채널, 누르면 그 자리에서 재생) ──
  const vtitle = (v) => v[lang] || v.en || v.ko;
  function videosHtml(s) {
    const list = (s.videos || []).map((id) => [id, VIDEOS[id]]).filter(([, v]) => v);
    if (!list.length) return '';
    return `
      <h2>${esc(t('spot.video'))}</h2>
      <div class="sd-videos">${list.map(([id, v]) => `
        <figure class="sd-video">
          <button class="sd-vthumb" data-action="play-video" data-id="${esc(id)}" aria-label="${esc(t('spot.videoPlay'))}: ${esc(vtitle(v))}">
            <img src="https://i.ytimg.com/vi/${esc(v.yt)}/hqdefault.jpg" alt="" loading="lazy" />
            <span class="sd-vplay" aria-hidden="true"></span>
            <span class="sd-vlen">${esc(t('unit.min', { n: v.min }))}</span>
          </button>
          <figcaption><strong>${esc(vtitle(v))}</strong><span>${esc(v.by)} · YouTube</span></figcaption>
        </figure>`).join('')}
        <p class="sd-vnote">${esc(t('spot.videoNote'))}</p>
      </div>`;
  }

  // ── 명소 상세 ─────────────────────────────
  function spotDetail(s) {
    const cat = CATEGORIES.find((c) => c.id === s.category);
    const inCourses = COURSES.filter((c) => c.stops.includes(s.id));
    return `
      <div class="screen spot-detail">
        <div class="sd-scroll">
          <button class="sd-hero${s.image ? '' : ' no-photo'}" ${s.image ? `data-action="zoom-photo" data-id="${s.id}" aria-label="${esc(t('spot.zoom'))}"` : 'tabindex="-1"'}>
            ${s.image ? `<img src="../${esc(s.image)}" alt="${esc(s.name)}" />` : `<span class="sd-emoji" aria-hidden="true">${esc(s.emoji || '📍')}</span>`}
            ${s.image ? `<span class="sd-zoom" aria-hidden="true">${ICON.expand}</span>` : ''}
            ${s.image && s.refPhoto ? `<span class="sd-ref">${esc(t('spot.refPhoto'))}</span>` : ''}
          </button>
          <article class="sd-body">
            <span class="cat cat-${s.category}">${esc(cat ? cat.label : '')}</span>
            <h1>${esc(s.name)}</h1>
            <p class="sd-short">${esc(s.short)}</p>
            <div class="sd-meta">
              <span>${ICON.clock}${esc(t('map.visit', { t: t('unit.min', { n: s.duration }) }))}</span>
              ${s.approx ? `<span class="warn">${esc(t('map.approx'))}</span>` : ''}
            </div>
            <div class="sd-actions">
              <button class="btn primary listen" data-action="listen" data-id="${s.id}">${ICON.wave}<span class="lbl" data-base="${esc(t('spot.listen'))}">${esc(t('spot.listen'))}</span></button>
              <button class="btn" data-action="show-on-map" data-id="${s.id}">${ICON.map}${esc(t('spot.onMap'))}</button>
            </div>
            ${quizBtn(s, 'sd-quiz')}
            <button class="tk-spotbtn" data-go="talk/${s.id}">💬 ${esc(t('tk.spotBtn', { n: Talk.countFor(s.id) }))}${ICON.chev}</button>
            ${s.category === 'house' ? `
              <aside class="sd-caution">
                ${guideSprite('caution')}
                <div><strong>${esc(t('guide.cautionTitle'))}</strong><p>${esc(t('guide.cautionBody'))}</p></div>
              </aside>` : ''}
            <h2>${esc(t('spot.story'))}</h2>
            <p class="sd-story">${esc(s.narration || s.short)}</p>
            ${videosHtml(s)}
            ${inCourses.length ? `
              <h2>${esc(t('spot.inCourses'))}</h2>
              <div class="sd-courses">${inCourses.map((c) => `
                <button class="sd-course" data-go="course/${c.id}">
                  <strong>${esc(c.title)}</strong>
                  <span>${esc(t('unit.count', { n: c.stops.length }))} · ${c.stops.indexOf(s.id) + 1}/${c.stops.length}</span>
                  ${ICON.chev}
                </button>`).join('')}</div>` : ''}
            ${s.credit ? `<p class="sd-credit">${esc(s.credit)}</p>` : ''}
          </article>
        </div>
        <header class="sd-top">
          <button class="icon-btn round glass" data-action="back" aria-label="${esc(t('spot.back'))}">${ICON.back}</button>
          <span class="sd-top-r">
            <button class="icon-btn round glass" data-go="camera" aria-label="${esc(t('cam.card'))}">${ICON.camera}</button>
            ${langBtn()}
          </span>
        </header>
        <span class="screen-label">07 SPOT</span>
      </div>`;
  }

  // 사진 크게 보기 (화면 전체, 누르거나 Esc 로 닫힘)
  function openPhoto(s) {
    if (!s || !s.image) return;
    const el = document.createElement('div');
    el.className = 'photo-viewer';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', s.name);
    el.innerHTML = `
      <img src="../${esc(s.image)}" alt="${esc(s.name)}" />
      <div class="pv-cap"><strong>${esc(s.name)}</strong>${s.credit ? `<span>${esc(s.credit)}</span>` : ''}</div>
      <button class="pv-close" aria-label="${esc(t('map.close'))}">${ICON.close}</button>`;
    const close = () => { el.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    el.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(el);
    el.querySelector('.pv-close').focus();
  }

  // ── 하단 탭 ───────────────────────────────
  function tabbar(current) {
    return `<nav class="tabbar" aria-label="${esc(t('tab.aria'))}">
      ${['home', 'map', 'course', 'stamps', 'local', 'talk'].map((id) => `
        <button class="tab" data-tab="${id}" ${id === current ? 'aria-current="page"' : ''}>${ICON[id]}<span>${esc(t('tab.' + id))}</span></button>`).join('')}
    </nav>`;
  }

  // 언어 버튼: 로그인 화면은 언어 이름 전체, 나머지는 짧은 표시
  function langBtn(full = false) {
    const l = curLang();
    return `<button class="icon-btn" data-action="lang" aria-label="${esc(t('lang.aria'))}" aria-haspopup="dialog">${ICON.globe}${esc(full ? l.name : l.short)}</button>`;
  }
  // 괄호 속 부연 설명을 뺀 짧은 이름 (경로 목록, "~에서" 같은 곳)
  const shortName = (s) => s.name.replace(/\s*[(（][^)）]*[)）]/, '');

  // 스플래시 제목: 한글·한자처럼 짧으면 한 글자씩, 영어·베트남어처럼 길면 한 단어씩 튀어나옴
  function splashTitle() {
    const name = VILLAGE.name;
    const byWord = /\s/.test(name);
    const units = byWord ? name.split(/\s+/) : [...name];
    return `<strong class="title${byWord ? ' words' : ''}" aria-label="${esc(name)}">${units.map((u, i) =>
      `<span class="ch" style="--i:${i}" aria-hidden="true">${esc(u)}</span>`).join('')}</strong>`;
  }

  // ── 지도: 하단 미리보기 카드 ───────────────
  function sheet() {
    const s = SPOTS.find((x) => x.id === mapSelected);
    const cc = !s && mapCourse && COURSES.find((c) => c.id === mapCourse);
    if (cc) return courseCard(cc); // 코스를 골랐으면 코스 요약 카드 (명소를 누르면 그 명소 카드, 닫으면 다시 코스 카드)
    if (!s) {
      return `<div class="sheet-empty">${spark()}<div><strong>${esc(t('map.empty'))}</strong><span>${esc(t('map.emptySub'))}</span></div></div>`;
    }
    const cat = CATEGORIES.find((c) => c.id === s.category);
    return `
      <div class="sheet-card">
        <button class="ph-wrap" data-go="spot/${s.id}" aria-label="${esc(t('map.more'))}">
          ${s.image ? `<img class="ph" src="../${esc(s.image)}" alt="" />` : `<span class="ph emoji">${esc(s.emoji || '📍')}</span>`}
        </button>
        <div class="meta">
          <span class="cat cat-${s.category}">${esc(cat ? cat.label : '')}</span>
          <strong>${esc(s.name)}</strong>
          <span class="sub">${esc(s.short)}</span>
          <span class="time">${esc(t('map.visit', { t: t('unit.min', { n: s.duration }) }))}</span>
          ${s.approx ? `<span class="approx-note">${esc(t('map.approx'))}</span>` : ''}
          ${s.credit ? `<span class="credit">${esc(s.credit)}</span>` : ''}
        </div>
        <button class="close" data-action="sheet-close" aria-label="${esc(t('map.close'))}">×</button>
      </div>
      ${quizBtn(s)}
      <div class="sheet-actions">
        <button class="btn small listen" data-action="listen" data-id="${s.id}">${ICON.wave}<span class="lbl" data-base="${esc(t('map.listen'))}">${esc(t('map.listen'))}</span></button>
        <button class="btn small primary" data-go="spot/${s.id}">${esc(t('map.more'))}</button>
      </div>`;
  }

  // 숨은 이야기 퀴즈 버튼 (지도 카드 · 명소 상세): 안 풀었으면 '+100P' 로 반짝, 풀었으면 결과 다시 보기
  function quizBtn(s, cls = '') {
    const q = Quiz.forSpot(s.id);
    if (!q) return '';
    const open = !Quiz.isDone(q.id);
    return `<button class="quiz-btn ${open ? 'new' : 'done'} ${cls}" data-action="quiz" data-id="${q.id}">
      <span class="qb-q" aria-hidden="true">Q</span>
      <span class="qb-txt"><small>${esc(t('qz.btn'))}</small><strong>${esc((q[lang] || (lang === 'ko' ? q.ko : q.en)).hook)}</strong></span>
      <span class="qb-pts">${open ? `+${q.points}P` : `✓ ${esc(t('qz.solved'))}`}</span>
    </button>`;
  }

  function selectSpot(id, fromMap = false) {
    mapSelected = id;
    Object.entries(spotMarkers).forEach(([sid, mk]) => {
      const el = mk.getElement() && mk.getElement().querySelector('.marker');
      if (!el) return;
      if (sid === id) { el.setAttribute('aria-current', 'true'); mk.setZIndexOffset(1000); }
      else { el.removeAttribute('aria-current'); mk.setZIndexOffset(0); }
    });
    const sh = document.getElementById('mapSheet');
    if (sh) sh.innerHTML = sheet();
    if (id && fromMap) panToSpot(SPOTS.find((x) => x.id === id));
    Narrator.sync();
  }

  // ── 라우터 (#/splash, #/home, #/course/short, #/walk/short …) ─────
  // 주소의 첫 칸은 화면 id, 둘째 칸은 화면에 넘기는 값(코스 id 등)
  function currentRoute() {
    const [id, arg] = location.hash.replace(/^#\/?/, '').split('/');
    return SCREENS[id] ? { id, arg: arg ? decodeURIComponent(arg) : undefined } : { id: 'splash' };
  }
  function currentId() { return currentRoute().id; }

  function render() {
    clearTimeout(splashTimer);
    Camera.stop(); // 다른 화면으로 가면 카메라를 꼭 끔 (카메라 화면이면 enter 에서 다시 켬)
    const { id, arg } = currentRoute();
    if (id !== 'closet') Closet.setPreview(null); // 꾸미기 화면을 나가면 '미리 입어 보기'는 벗음
    document.body.dataset.screen = id; // 미니 플레이어 위치를 화면별로 맞추는 데 씀
    const screen = SCREENS[id];
    killMaps(); // 이전 화면의 위성 지도 정리
    app.innerHTML = screen.render(arg);
    if (screen.enter) screen.enter(arg);
    Narrator.sync();
    Docent.refresh(); // 해설사 질문 버튼 (언어·꾸미기 반영)
    if (inPreview) parent.postMessage({ type: 'screen', id }, location.origin);
  }

  function navigate(path) {
    if (location.hash.replace(/^#\/?/, '') === path) render(); // 같은 화면이면 다시 그림 (스플래시 재생 등)
    else location.hash = '#/' + path;
  }

  window.addEventListener('hashchange', render);

  // ── 화면 내 동작 ─────────────────────────
  app.addEventListener('click', (e) => {
    const el = e.target.closest('[data-go],[data-action],[data-cat],[data-mapcat],[data-spot],[data-tab]');
    if (!el) return;
    const d = el.dataset;
    if (d.go) navigate(d.go);
    else if (d.cat) {
      // 화면 전체를 다시 그리지 않고 카드만 바꿔서, 보던 스크롤 위치를 유지
      homeCategory = d.cat;
      const spots = SPOTS.filter((s) => homeCategory === 'all' || s.category === homeCategory);
      document.querySelectorAll('.home .chip').forEach((c) => c.setAttribute('aria-pressed', c.dataset.cat === homeCategory));
      const box = document.getElementById('spotCards');
      box.innerHTML = spotCards(spots);
      box.scrollLeft = 0;
      document.getElementById('spotCount').textContent = t('unit.count', { n: spots.length });
    }
    else if (d.mapcat) {
      mapCategory = d.mapcat;
      document.querySelectorAll('.map .chip').forEach((c) => c.setAttribute('aria-pressed', c.dataset.mapcat === mapCategory));
      applyMapFilter();
      const cur = SPOTS.find((x) => x.id === mapSelected);
      if (cur && mapCategory !== 'all' && cur.category !== mapCategory) selectSpot(null);
    }
    else if (d.spot) selectSpot(d.spot === mapSelected ? null : d.spot);
    else if (d.tab) {
      if (['home', 'map', 'course', 'stamps', 'local', 'talk'].includes(d.tab)) navigate(d.tab);
      else toast(t('toast.soon'));
    }
    else if (d.action === 'arrive') {
      const c = COURSES.find((x) => x.id === d.id);
      const n = getProgress(c.id) + 1;
      setProgress(c.id, n);
      if (navigator.vibrate) navigator.vibrate(30);
      if (n < c.stops.length) toast(t('toast.arrived', { name: shortName(spotById(c.stops[n - 1])) }));
      render();
    }
    else if (d.action === 'walk-prev') {
      setProgress(d.id, Math.max(0, getProgress(d.id) - 1));
      render();
    }
    else if (d.action === 'walk-restart') {
      setProgress(d.id, 0);
      navigate('walk/' + d.id);
    }
    else if (d.action === 'sheet-close') selectSpot(null);
    else if (d.action === 'locate') locateMe();
    else if (d.action === 'listen') {
      const s = SPOTS.find((x) => x.id === (d.id || mapSelected));
      if (s) Narrator.play(s); // 같은 명소를 다시 누르면 일시정지/이어 듣기
    }
    else if (d.action === 'lang') openLangSheet();
    else if (d.action === 'back') { if (history.length > 1) history.back(); else navigate('home'); }
    else if (d.action === 'zoom-photo') openPhoto(spotById(d.id));
    else if (d.action === 'play-video') {
      // 썸네일을 누를 때만 유튜브 플레이어를 불러옴 (그 전엔 유튜브에 아무것도 요청하지 않음)
      const v = VIDEOS[d.id];
      if (!v) return;
      Narrator.stop(); // 해설과 영상 소리가 겹치지 않게
      const f = document.createElement('iframe');
      f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.yt)}?autoplay=1&rel=0&playsinline=1&hl=${lang}`;
      f.title = vtitle(v);
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      f.className = 'sd-vframe';
      el.replaceWith(f);
    }
    else if (d.action === 'show-on-map') { mapSelected = d.id; mapCategory = 'all'; mapFocus = true; navigate('map'); }
    else if (d.action === 'todo') toast(t('toast.soon'));
    else if (d.action && d.action.startsWith('cam-')) Camera.action(d.action, el);
    else if (d.action && d.action.startsWith('st-')) StampTour.action(d.action, el);
    else if (d.action && d.action.startsWith('cl-')) closetAction(d.action, el);
    else if (d.action && d.action.startsWith('tk-')) talkAction(d.action, el);
    else if (d.action === 'map-course') {
      // 추천 코스 고르기 (빈 값 = 전체 보기). 지도를 다시 그려 경로·번호·요약 카드를 보여 줌
      mapCourse = d.id || null;
      mapSelected = null;
      if (mapCourse) mapCategory = 'all';
      render();
      const cc = mapCourse && COURSES.find((c) => c.id === mapCourse);
      if (cc) Narrator.say(courseSpeech(cc)); // 해설사가 코스를 말로도 안내
    }
    else if (d.action === 'say-course') { const cc = COURSES.find((c) => c.id === d.id); if (cc) Narrator.say(courseSpeech(cc), { force: true }); }
    else if (d.action === 'map-layers') {
      const panel = document.getElementById('layersPanel');
      panel.hidden = !panel.hidden;
      el.setAttribute('aria-expanded', !panel.hidden);
    }
    else if (d.action === 'map-layer') toggleLayer(d.id);
    else if (d.action === 'theme') {
      // 테마 고르기 (지도 다시 그림은 Mood.onChange 가 해 줌) + 해설사가 한마디
      Mood.setOverride(d.id === 'auto' ? null : d.id, true);
      const ed = Mood.get().edition;
      toast(t('th.' + d.id));
      if (ed !== 'day') Narrator.say(t('mood.say.' + ed));
    }
    else if (d.action === 'hidden-test') Hidden.testNext(el);
    else if (d.action === 'samchun') {
      // 삼춘 이야기 오디오북: 해설 플레이어로 재생 (어르신 목소리 · 다시 누르면 일시정지)
      const it = (window.SAMCHUN || []).find((x) => x.id === d.id);
      if (it) { const T = ptext(it); Narrator.play({ id: 'samchun-' + it.id, name: T.name, narration: `${T.quote} ${T.story}`, emoji: it.emoji, style: 'elder' }); }
    }
    else if (d.action === 'passport') Passport.open();
    else if (d.action === 'place') focusPlace(d.kind, d.id);
    else if (d.action === 'lc-tab') { localTab = d.id; render(); }
    else if (d.action === 'quiz') Quiz.open(d.id);
    else if (d.action === 'quiz-next') { const q = Quiz.nextOpen(); if (q) Quiz.open(q.id); else toast(t('qz.allDone')); }
    else if (d.action === 'map-style') {
      mapStyle = mapStyle === 'illust' ? 'sat' : 'illust';
      try { localStorage.setItem('mapStyle', mapStyle); } catch (e) {}
      render();
    }
  });

  // ── 음성 해설 (브라우저 음성 합성 TTS) + 미니 플레이어 ─────────
  // · 원고(narration)를 문장 단위로 나눠 차례로 읽음 (긴 글을 한 번에 읽히면 일부 브라우저에서 중간에 끊김)
  // · 플레이어는 #app 바깥에 있어서 화면을 옮겨도 계속 재생됨
  // · 나중에 녹음 파일로 바꿀 때는 Narrator.play 안쪽만 Audio 재생으로 교체하면 됨
  const Narrator = (() => {
    const el = document.getElementById('player');
    const hasTTS = 'speechSynthesis' in window;
    let spot = null, parts = [], idx = 0, state = 'idle'; // idle | playing | paused
    let voice = null, voiceLang = null, warned = {};
    const heard = new Set(); // 끝까지 들은 명소 (따라걷기 캐릭터가 다음 안내를 할 때 씀)
    // 지금 고른 언어의 음성을 찾음. 자연스러운 음성을 우선 (Google·Microsoft 온라인 음성 → 기기 기본 음성)
    function pickVoice() {
      if (!hasTTS) return null;
      const want = curLang().tts.toLowerCase(), base = want.slice(0, 2);
      const all = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(base));
      const exact = all.filter((v) => v.lang.toLowerCase().replace('_', '-') === want);
      const pool = exact.length ? exact : all;
      // 아기 목소리: 음높이를 바꿀 수 있는 음성 우선 ('Online/Natural' 음성은 음높이를 무시하는 경우가 많아 뒤로)
      if (styleId() === 'baby') {
        return pool.find((v) => /Google/i.test(v.name)) || pool.find((v) => !/Online|Natural/i.test(v.name)) || pool[0] || null;
      }
      return pool.find((v) => /Google/i.test(v.name)) || pool.find((v) => /Online|Natural/i.test(v.name)) || pool[0] || null;
    }
    if (hasTTS) speechSynthesis.onvoiceschanged = () => { voice = pickVoice(); voiceLang = lang; };
    // 문장 단위로 나눔 (한·영·베트남어의 . ! ? 와 중·일의 。！？)
    const split = (s) => (s.match(/[^.!?。！？]+[.!?。！？]?/g) || [s]).map((x) => x.trim()).filter(Boolean);

    // ── 목소리 스타일: 'baby' 아기 목소리(기본) | 'normal' 보통 ──
    // 브라우저 음성에는 진짜 아기 목소리가 없어서, 음높이를 크게 올리고(최대 2) 조금 빠르게 읽어 아이처럼 들리게 함
    // (일부 '온라인/Natural' 음성은 음높이 조절을 무시함 → 그럴 땐 기기 기본 음성을 고르면 더 아기 같아짐)
    // elder: '마을 삼춘의 이야기' 오디오북 전용 (낮고 천천히, 목소리 설정과 상관없이)
    const STYLE = { baby: { pitch: 1.85, rate: 1.08, say: 1.9 }, normal: { pitch: 1, rate: 0.95, say: 1.05 }, elder: { pitch: 0.8, rate: 0.85, say: 0.85 } };
    const styleId = () => { try { return localStorage.getItem('voiceStyle') === 'normal' ? 'normal' : 'baby'; } catch (e) { return 'baby'; } };
    const style = () => STYLE[styleId()];
    // 이 기기에 지금 언어의 음성이 없음 (목록을 받았는데 맞는 음성이 없을 때만 — 목록이 아직 비어 있으면 일단 읽어 봄)
    const noVoice = () => !hasTTS || (speechSynthesis.getVoices().length > 0 && !pickVoice());
    let silent = false, silentT = 0; // silent: 음성 없이 자막만 (다른 언어 억양으로 엉뚱하게 읽지 않게)
    function speakPart() {
      if (idx >= parts.length) { finish(); return; }
      if (silent) {
        // 자막 모드: 문장 길이만큼 보여 주고 다음 문장으로 (한자·가나는 글자당 더 길게)
        clearTimeout(silentT);
        const cjk = /[぀-ヿ一-鿿]/.test(parts[idx]);
        const ms = Math.max(2200, [...parts[idx]].length * (cjk ? 190 : 70));
        silentT = setTimeout(() => { if (state !== 'playing') return; idx++; draw(); speakPart(); }, ms);
        return;
      }
      const u = new SpeechSynthesisUtterance(parts[idx]);
      const st = (spot && spot.style && STYLE[spot.style]) || style(); // 이야기마다 목소리를 따로 정할 수 있음 (삼춘 = elder)
      u.lang = curLang().tts; u.rate = st.rate; u.pitch = st.pitch;
      if (voiceLang !== lang) { voice = pickVoice(); voiceLang = lang; }
      if (voice) u.voice = voice;
      u.onend = () => { if (state !== 'playing' || u._dropped) return; idx++; draw(); speakPart(); };
      u.onerror = (e) => { if (e.error === 'interrupted' || e.error === 'canceled') return; idx++; speakPart(); };
      speakPart.cur = u;
      speechSynthesis.speak(u);
    }
    function dropCurrent() { clearTimeout(silentT); if (speakPart.cur) speakPart.cur._dropped = true; if (hasTTS) speechSynthesis.cancel(); }
    function play(s) {
      if (spot && s.id === spot.id && state !== 'idle') { toggle(); return; }
      dropCurrent();
      // 이 기기에 그 언어 음성이 없으면 → 자막 모드로 보여 주고, 음성 추가 방법을 한 번 알려 줌
      silent = noVoice();
      if (silent && !warned['play-' + lang]) { warned['play-' + lang] = true; toast(`${t(hasTTS ? 'toast.noVoice' : 'toast.noTTS')} · ${t('voice.subtitle')}`); }
      spot = s; parts = split(s.narration || `${s.name}. ${s.detail}`); idx = 0; state = 'playing';
      draw(); speakPart(); sync();
    }
    function toggle() {
      if (state === 'playing') {
        // pause() 가 안 듣는 브라우저가 있어, 지금 문장을 멈추고 다시 재생할 때 그 문장부터 읽음
        state = 'paused'; dropCurrent();
      } else if (state === 'paused') {
        state = 'playing'; speakPart();
      }
      draw(); sync();
    }
    function stop() { dropCurrent(); spot = null; state = 'idle'; draw(); sync(); }
    function finish() { state = 'idle'; idx = parts.length; heard.add(spot.id); draw(); sync(); setTimeout(() => { if (state === 'idle') { spot = null; draw(); sync(); } }, 1800); }
    function seek(d) { if (!spot) return; dropCurrent(); idx = Math.max(0, Math.min(parts.length - 1, idx + d)); state = 'playing'; draw(); speakPart(); sync(); }

    function draw() {
      if (!spot) { el.hidden = true; document.body.classList.remove('has-player'); return; }
      el.hidden = false; document.body.classList.add('has-player');
      const pct = Math.round((Math.min(idx, parts.length) / parts.length) * 100);
      const done = state === 'idle';
      // 해설사 캐릭터가 지금 읽는 문장을 말풍선 자막으로 보여 줌
      const line = done ? '' : parts[Math.min(idx, parts.length - 1)];
      el.innerHTML = `
        ${line ? `<p class="pl-sub" aria-live="off">${esc(line)}</p>` : ''}
        <div class="pl-bar" style="--p:${pct}%"></div>
        <span class="pl-guide${state === 'playing' ? ' talking' : ''}" title="${esc(t('guide.name'))}">${guideSprite('explain', { props: false })}</span>
        <div class="pl-meta">
          <span class="pl-tag">${esc(t(done ? 'player.end' : state === 'paused' ? 'player.paused' : silent ? 'player.subtitle' : 'player.playing'))}${done ? '' : ` · ${idx + 1}/${parts.length}`}</span>
          <strong>${esc(spot.name)}</strong>
        </div>
        <button class="pl-btn" data-pl="back" aria-label="${esc(t('player.back'))}">${ICON.rew}</button>
        <button class="pl-btn main" data-pl="toggle" aria-label="${esc(t(state === 'playing' ? 'player.pause' : 'player.play'))}">${state === 'playing' ? ICON.pause : ICON.play}</button>
        <button class="pl-btn" data-pl="stop" aria-label="${esc(t('player.close'))}">${ICON.close}</button>`;
    }
    // 화면 안의 '듣기' 버튼들도 지금 상태(재생 중/일시정지)를 보여주도록
    function sync() {
      document.querySelectorAll('[data-action="listen"],[data-action="samchun"]').forEach((b) => {
        const id = b.dataset.action === 'samchun' ? 'samchun-' + b.dataset.id : b.dataset.id || mapSelected;
        const on = spot && spot.id === id && state === 'playing';
        b.classList.toggle('is-playing', !!on);
        const label = b.querySelector('.lbl');
        if (label) label.textContent = on ? t('listen.pause') : spot && spot.id === id && state === 'paused' ? t('listen.resume') : label.dataset.base;
      });
      WalkGuide.sync();
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pl]');
      if (!b) return;
      if (b.dataset.pl === 'toggle') { if (state === 'idle' && spot) play(spot); else toggle(); } // 끝난 뒤 누르면 처음부터 다시
      if (b.dataset.pl === 'stop') stop();
      if (b.dataset.pl === 'back') seek(-1);
    });
    // ── 해설사 음성 안내: 짧은 한마디 (도착 인사 · 코스 안내 · 길찾기 · 스탬프 · 퀴즈) ──
    // · 지금 고른 언어(한·영·중·일·베트남어)의 음성으로 읽음 — 해설과 같은 목소리 고르기
    // · 해설을 듣는 중이면 끼어들지 않음. force(🔊 버튼)면 해설을 멈추고 말함
    // · '자동 음성 안내'를 끄면(언어 창의 스위치) 🔊 버튼으로 누를 때만 말함
    // · 이 기기에 그 언어 음성이 없으면 다른 언어 억양으로 엉뚱하게 읽지 않도록 말하지 않고 한 번 알려 줌
    const speakable = (s) => String(s)
      .replace(/\p{Extended_Pictographic}|️/gu, '')
      .replace(/(\d[\d.,]*)\s?km\b/g, (_, n) => n + t('sp.km'))
      .replace(/(\d[\d.,]*)\s?m\b/g, (_, n) => n + t('sp.m'))
      .replace(/(\d+)\s?min\b/g, (_, n) => (lang === 'en' ? `${n} minutes` : `${n} min`)) // 영어 '30 min' → '30 minutes'
      .replace(/(\d+)\s?h\b/g, (_, n) => (lang === 'en' ? `${n} ${n === '1' ? 'hour' : 'hours'}` : `${n} h`))
      .replace(/\s*·\s*/g, ', ').replace(/[~～]/g, ' ').trim();
    const autoOn = () => { try { return localStorage.getItem('voiceGuide') !== 'off'; } catch (e) { return true; } };
    function say(text, { force = false } = {}) {
      if (!hasTTS || !text) return false;
      if (!force && !autoOn()) return false;
      if (state === 'playing') { if (!force) return false; stop(); }
      if (voiceLang !== lang) { voice = pickVoice(); voiceLang = lang; }
      if (speechSynthesis.getVoices().length && !voice) {
        if (!warned[lang]) { warned[lang] = true; toast(`${t('toast.noVoice')} · ${t('voice.install')}`); }
        return false;
      }
      if (speakPart.cur) speakPart.cur._dropped = true;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(speakable(text));
      u.lang = curLang().tts; u.rate = style().rate + 0.05; u.pitch = style().say;
      if (voice) u.voice = voice;
      speechSynthesis.speak(u);
      return true;
    }
    function setAuto(on) { try { localStorage.setItem('voiceGuide', on ? 'on' : 'off'); } catch (e) {} if (hasTTS && !on && state !== 'playing') speechSynthesis.cancel(); }

    function setStyle(id) { try { localStorage.setItem('voiceStyle', id); } catch (e) {} voiceLang = null; } // 다음에 말할 때 목소리를 다시 고름
    return { play, stop, sync, say, setAuto, autoOn, setStyle, styleId, heard: (id) => heard.has(id), get spotId() { return spot && spot.id; }, get state() { return state; } };
  })();

  // ── 해설사랑 한 컷: 카메라 + 포즈 취하는 캐릭터 ─────────
  // · 카메라(기본: 셀카)를 켜면 숨비 가이드와 돌멩이 친구이 화면 아래에서 통통 튀어 올라와 인사함
  // · 캐릭터를 끌어서 옮기고, 두 손가락(또는 마우스 휠)으로 크기를 바꾸고, 톡 누르면 다음 포즈로
  // · 셔터(3초 타이머 가능) → 카메라 화면 + 캐릭터 + 날짜 도장을 한 장으로 합쳐서 저장·공유
  // · 카메라를 쓸 수 없으면(권한 거부, 카메라 없음) 마을 사진 위에서 똑같이 꾸며 볼 수 있음
  const Camera = (() => {
    const POSES = { guide: ['welcome', 'point', 'explain', 'caution'], dol: ['dol-hug', 'dol-wave', 'dol-shh'] };
    // 그림마다 여백이 달라서 화면 속 키를 맞추는 배율 (반신 그림인 '쉿'은 작게)
    const HS = { caution: 0.66, 'dol-wave': 0.7, 'dol-shh': 0.7 };
    // 위치·크기는 화면 비율(0~1). 다시 들어와도 마지막 배치를 기억
    const actors = {
      // 발밑이 아래 조작 버튼 바로 위에 오도록 (y = 발 위치)
      guide: { pose: 'welcome', x: 0.25, y: 0.775, s: 0.4, on: true },
      dol: { pose: 'dol-hug', x: 0.8, y: 0.775, s: 0.2, on: true },
    };
    let stream = null, facing = 'user', useTimer = false, busy = false, sel = 'guide';
    let shot = null; // { blob, url }
    const timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const sleep = (ms) => new Promise((r) => later(r, ms));
    const $ = (id) => document.getElementById(id);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    function actorHtml(id) {
      const a = actors[id];
      return `<div class="cam-actor ${id}" data-actor="${id}" ${a.on ? '' : 'hidden'} style="--x:${a.x};--y:${a.y};--s:${a.s * (HS[a.pose] || 1)}">
        <div class="ca-bubble" hidden></div>
        <div class="ca-pop enter"><div class="ca-body">${guideSprite(a.pose)}</div></div>
      </div>`;
    }
    function poseBtns(group) {
      const a = actors[group];
      return POSES[group].map((p) => `<button class="cp" data-action="cam-pose" data-pose="${group}:${p}" aria-pressed="${a.on && a.pose === p}" aria-label="${esc(t('cam.pose.' + p))}">
          <img src="../img/guide/${p}.png" alt="" draggable="false" /></button>`).join('')
        + `<button class="cp off" data-action="cam-pose" data-pose="${group}:off" aria-pressed="${!a.on}" aria-label="${esc(t('cam.hide'))}">${ICON.close}</button>`;
    }
    // ── 오늘의 모습(날씨·시간대 에디션) ──
    const M = () => (window.Mood ? Mood.get() : { edition: 'day', props: [], time: 'day', weather: 'clear', temp: null });
    const edLabel = (m) => (m.edition === 'day' ? '' : `${Mood.emoji(m.edition)} ${t('mood.ed.' + m.edition)}`);
    function moodChip(m) {
      const ed = edLabel(m);
      const temp = m.temp != null ? `${m.temp}°C` : '';
      if (!ed && !temp) return '';
      return `${ed ? `<b>${esc(ed)}</b>` : ''}${temp ? `<span>${esc(t('mood.here', { t: temp }))}</span>` : ''}`;
    }
    // 화면 전체에 깔리는 날씨·시간 효과 (빗줄기 · 눈송이 · 밤하늘 별 · 노을빛 · 햇살)
    // 화면 효과 알갱이: 빗방울 · 눈송이 · 밤하늘 별 · 반딧불 (색조는 CSS 가 data-* 를 보고 깔아 줌)
    function sceneHtml(m) {
      const rnd = seeded(23), n = (v) => v.toFixed(2);
      const out = [];
      if (m.weather === 'rain') for (let i = 0; i < 70; i++) out.push(`<b class="rain" style="left:${n(rnd() * 115 - 5)}%;--d:${n(0.45 + rnd() * 0.35)}s;--delay:${n(-rnd() * 2)}s"></b>`);
      if (m.weather === 'snow') for (let i = 0; i < 55; i++) out.push(`<b class="snow" style="left:${n(rnd() * 100)}%;--s:${n(3 + rnd() * 5)}px;--d:${n(5 + rnd() * 6)}s;--delay:${n(-rnd() * 10)}s"></b>`);
      if (m.time === 'night') {
        for (let i = 0; i < 34; i++) out.push(`<b class="star" style="left:${n(rnd() * 100)}%;top:${n(rnd() * 42)}%;--s:${n(1.5 + rnd() * 2.5)}px;--d:${n(1.2 + rnd() * 2)}s;--delay:${n(-rnd() * 3)}s"></b>`);
        if (m.weather !== 'rain' && m.weather !== 'snow') for (let i = 0; i < 7; i++) out.push(`<b class="fly" style="left:${n(10 + rnd() * 80)}%;top:${n(45 + rnd() * 30)}%;--d:${n(3 + rnd() * 3)}s;--delay:${n(-rnd() * 4)}s"></b>`);
      }
      return out.join('');
    }
    const sceneAttrs = (m) => `data-edition="${m.edition}" data-time="${m.time}" data-weather="${m.weather}"${m.cold ? ' data-cold' : ''}${m.hot ? ' data-hot' : ''}`;
    function refreshMood() {
      const stage = $('camStage'), m = M();
      if (!stage) return;
      ['edition', 'time', 'weather'].forEach((k) => stage.setAttribute('data-' + k, m[k]));
      stage.toggleAttribute('data-cold', !!m.cold); stage.toggleAttribute('data-hot', !!m.hot);
      ['guide', 'dol'].forEach((id) => {
        const body = document.querySelector(`.cam-actor.${id} .ca-body`);
        if (body) { body.innerHTML = guideSprite(actors[id].pose); pop(id, 'swap'); }
      });
      const scene = $('camScene');
      if (scene) scene.innerHTML = sceneHtml(m);
      const chip = $('camMood');
      if (chip) { chip.innerHTML = moodChip(m); chip.hidden = !chip.innerHTML; }
      if (m.edition !== 'day') say('guide', t('mood.say.' + m.edition), 2400);
    }

    function screen() {
      const m = M();
      return `
      <div class="screen camera">
        <div class="cam-stage" id="camStage" ${sceneAttrs(m)}>
          <video id="camVideo" playsinline muted autoplay></video>
          <img class="cam-fallback" id="camFallback" src="../img/village.svg" alt="" hidden />
          <div class="cam-scene" id="camScene" aria-hidden="true">${sceneHtml(m)}</div>
          ${actorHtml('guide')}${actorHtml('dol')}
          <div class="cam-count" id="camCount" aria-live="assertive"></div>
          <div class="cam-flash" id="camFlash"></div>
        </div>
        <header class="cam-top">
          <button class="icon-btn round glass" data-action="cam-close" aria-label="${esc(t('cam.close'))}">${ICON.close}</button>
          <span class="cam-title">${spark()}${esc(t('cam.title'))}</span>
          <span style="width:40px"></span>
        </header>
        <p class="cam-mood" id="camMood" ${moodChip(m) ? '' : 'hidden'}>${moodChip(m)}</p>
        <p class="cam-note" id="camNote" hidden>${esc(t('cam.noCam'))}</p>
        <p class="cam-hint">${esc(t('cam.hint'))}</p>
        <div class="cam-bottom">
          <div class="cam-poses">
            <div class="cp-group"><span class="cp-label">${esc(t('cam.guide'))}</span>${poseBtns('guide')}</div>
            <div class="cp-group"><span class="cp-label">${esc(t('cam.dol'))}</span>${poseBtns('dol')}</div>
          </div>
          <div class="cam-controls">
            <button class="cam-side" data-action="cam-timer" aria-pressed="${useTimer}" aria-label="${esc(t('cam.timer'))}">${ICON.timer}<b>3</b></button>
            <button class="cam-shutter" data-action="cam-shoot" aria-label="${esc(t('cam.shoot'))}"><span></span></button>
            <button class="cam-side" data-action="cam-flip" aria-label="${esc(t('cam.flip'))}">${ICON.flip}</button>
          </div>
        </div>
        <section class="cam-result" id="camResult" hidden aria-label="${esc(t('cam.result'))}">
          <img id="camShot" alt="${esc(t('cam.result'))}" />
          <div class="cr-edition" id="camEdition"></div>
          <button class="cr-copy" data-action="cam-copy">${esc(t('cam.copy'))}</button>
          <div class="cr-actions">
            <button class="btn" data-action="cam-retake">${esc(t('cam.retake'))}</button>
            <button class="btn" data-action="cam-share" id="camShare" hidden>${ICON.share}${esc(t('cam.share'))}</button>
            <button class="btn primary" data-action="cam-save">${ICON.download}${esc(t('cam.save'))}</button>
          </div>
        </section>
        <span class="screen-label">08 CAMERA</span>
      </div>`;
    }

    // 말풍선: 잠깐 보였다가 사라짐
    function say(id, text, ms = 2200) {
      const b = document.querySelector(`.cam-actor.${id} .ca-bubble`);
      if (!b) return;
      b.textContent = text; b.hidden = false;
      b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
      clearTimeout(b._t); b._t = setTimeout(() => { b.hidden = true; }, ms);
    }
    function pop(id, cls) {
      const p = document.querySelector(`.cam-actor.${id} .ca-pop`);
      if (!p) return;
      p.classList.remove('enter', 'swap', 'jump'); void p.offsetWidth; p.classList.add(cls);
    }
    function place(id) {
      const el = document.querySelector(`.cam-actor.${id}`), a = actors[id];
      if (!el) return;
      el.style.setProperty('--x', a.x); el.style.setProperty('--y', a.y); el.style.setProperty('--s', a.s * (HS[a.pose] || 1));
    }
    function setPose(id, pose) {
      const a = actors[id], el = document.querySelector(`.cam-actor.${id}`);
      if (!el) return;
      if (pose === 'off') { a.on = false; el.hidden = true; }
      else {
        const wasOff = !a.on;
        a.on = true; a.pose = pose; el.hidden = false;
        el.querySelector('.ca-body').innerHTML = guideSprite(pose);
        place(id); pop(id, wasOff ? 'enter' : 'swap');
        say(id, t('cam.say.' + pose), 1800);
      }
      document.querySelectorAll(`[data-pose^="${id}:"]`).forEach((b) => b.setAttribute('aria-pressed', b.dataset.pose === `${id}:${a.on ? a.pose : 'off'}`));
    }
    const nextPose = (id) => { const list = POSES[id]; setPose(id, list[(list.indexOf(actors[id].pose) + 1) % list.length]); };

    // 끌기 · 두 손가락 크기 조절 · 톡 눌러 포즈 바꾸기
    function bindGestures(stage) {
      const pts = new Map();
      let g = null;
      const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
      const begin = () => {
        const a = actors[sel], p = [...pts.values()];
        g = { ...g, x: a.x, y: a.y, s: a.s, p0: p[0], d0: p[1] ? dist(p[0], p[1]) : 0, multi: (g && g.multi) || p.length > 1, rect: stage.getBoundingClientRect() };
      };
      stage.addEventListener('pointerdown', (e) => {
        if (busy) return;
        const act = e.target.closest('.cam-actor');
        if (pts.size === 0) {
          if (act) sel = act.dataset.actor;
          g = { onActor: !!act, t: performance.now(), moved: false, multi: false };
        }
        // 빈 곳에서 시작한 한 손가락은 아무것도 옮기지 않음 (두 손가락이면 마지막에 만진 캐릭터 크기 조절)
        stage.setPointerCapture(e.pointerId);
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        begin();
        document.querySelectorAll('.cam-actor').forEach((x) => x.classList.toggle('active', x.dataset.actor === sel));
      });
      stage.addEventListener('pointermove', (e) => {
        if (!pts.has(e.pointerId) || !g) return;
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        const a = actors[sel], p = [...pts.values()];
        if (p.length >= 2 && g.d0) { a.s = clamp(g.s * (dist(p[0], p[1]) / g.d0), 0.12, 0.95); g.moved = true; }
        else if (g.onActor && !g.multi) {
          const dx = p[0][0] - g.p0[0], dy = p[0][1] - g.p0[1];
          if (Math.hypot(dx, dy) > 6) g.moved = true;
          a.x = clamp(g.x + dx / g.rect.width, 0.04, 0.96);
          a.y = clamp(g.y + dy / g.rect.height, 0.25, 1.1);
        }
        place(sel);
      });
      const end = (e) => {
        if (!pts.has(e.pointerId)) return;
        pts.delete(e.pointerId);
        if (pts.size) { begin(); return; }
        if (g && g.onActor && !g.moved && !g.multi && performance.now() - g.t < 350) nextPose(sel);
        document.querySelectorAll('.cam-actor.active').forEach((x) => x.classList.remove('active'));
        g = null;
      };
      stage.addEventListener('pointerup', end);
      stage.addEventListener('pointercancel', end);
      // 컴퓨터: 캐릭터 위에서 휠로 크기 조절
      stage.addEventListener('wheel', (e) => {
        const act = e.target.closest('.cam-actor');
        if (!act) return;
        e.preventDefault();
        sel = act.dataset.actor;
        actors[sel].s = clamp(actors[sel].s * (e.deltaY < 0 ? 1.07 : 0.93), 0.12, 0.95);
        place(sel);
      }, { passive: false });
    }

    async function startCam() {
      stopStream();
      const video = $('camVideo'), stage = $('camStage');
      if (!video) return;
      const useFallback = () => {
        stage.classList.add('no-cam'); stage.classList.remove('mirror');
        video.hidden = true; $('camFallback').hidden = false; $('camNote').hidden = false;
      };
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return useFallback();
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
        if (currentId() !== 'camera' || !$('camVideo')) { s.getTracks().forEach((tr) => tr.stop()); return; } // 그 사이 화면을 떠났으면
        stream = s;
        video.srcObject = s; video.hidden = false;
        $('camFallback').hidden = true; $('camNote').hidden = true;
        stage.classList.remove('no-cam'); stage.classList.toggle('mirror', facing === 'user');
        await video.play().catch(() => {});
      } catch (e) { useFallback(); }
    }
    function stopStream() { if (stream) stream.getTracks().forEach((tr) => tr.stop()); stream = null; }

    function enter() {
      const stage = $('camStage');
      bindGestures(stage);
      startCam();
      // 등장 인사: 해설사 먼저(오늘 날씨·시간에 맞는 한마디), 하르방은 한 박자 뒤에
      const ed = M().edition;
      later(() => { const line = ed === 'day' ? t('cam.hello') : t('mood.say.' + ed); say('guide', line, 2800); Narrator.say(line); }, 650);
      later(() => say('dol', t('cam.dolHello'), 2000), 1300);
    }
    function stop() {
      timers.splice(0).forEach(clearTimeout);
      stopStream();
      busy = false;
      if (shot) { URL.revokeObjectURL(shot.url); shot = null; }
    }

    // 카메라 화면 + 캐릭터 + 날짜 도장을 한 장으로
    async function compose() {
      const stage = $('camStage'), r = stage.getBoundingClientRect();
      const k = Math.min(2, window.devicePixelRatio || 1) * 1.25;
      const W = Math.round(r.width * k), H = Math.round(r.height * k);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#1a1520'; ctx.fillRect(0, 0, W, H);
      const video = $('camVideo'), img = $('camFallback');
      const src = stream ? video : img;
      const sw = stream ? video.videoWidth : img.naturalWidth, sh = stream ? video.videoHeight : img.naturalHeight;
      if (sw && sh) {
        const sc = Math.max(W / sw, H / sh), dw = sw * sc, dh = sh * sc;
        ctx.save();
        if (stream && facing === 'user') { ctx.translate(W, 0); ctx.scale(-1, 1); } // 화면에 보이던 그대로(거울)
        ctx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
        ctx.restore();
      }
      const m = M();
      drawScene(ctx, W, H, m, 'back');
      // 캐릭터 + 소품 (소품은 움직이는 중이면 위치가 어긋나므로 잠깐 멈춰 놓고 잼)
      stage.classList.add('freeze');
      for (const actor of document.querySelectorAll('.cam-actor:not([hidden])')) {
        const im = actor.querySelector('.ca-body img');
        const ir = im.getBoundingClientRect();
        ctx.drawImage(im, (ir.left - r.left) * k, (ir.top - r.top) * k, ir.width * k, ir.height * k);
        for (const sv of actor.querySelectorAll('.gp svg')) {
          const pr = sv.getBoundingClientRect();
          const pic = await svgImage(sv);
          if (pic) ctx.drawImage(pic, (pr.left - r.left) * k, (pr.top - r.top) * k, pr.width * k, pr.height * k);
        }
      }
      stage.classList.remove('freeze');
      drawScene(ctx, W, H, m, 'front');
      // 도장: ✦ 제주 숨비소리길 · 2026.12.02  (+ 아래 줄에 오늘의 에디션)
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const d = new Date();
      const label = `✦ ${t('cam.stamp')} · ${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
      const fs = Math.round(W * 0.042), pad = fs * 0.6;
      ctx.font = `${fs}px Jua, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif`;
      const tw = ctx.measureText(label).width, bx = W * 0.04, by = H * 0.035, bh = fs + pad * 1.3;
      ctx.fillStyle = 'rgba(255, 250, 236, 0.92)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, by, tw + pad * 2, bh, bh / 2); else ctx.rect(bx, by, tw + pad * 2, bh);
      ctx.fill();
      ctx.fillStyle = '#5a4325'; ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + pad, by + bh / 2 + fs * 0.05);
      const ed = edLabel(m);
      if (ed) {
        // 에디션 띠: 날씨마다 색이 다름 → 모아서 올리고 싶게
        const ef = Math.round(fs * 0.86), ep = ef * 0.6, ey = by + bh + fs * 0.35, eh = ef + ep * 1.3;
        ctx.font = `${ef}px Jua, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif`;
        const ew = ctx.measureText(ed).width + ep * 2;
        ctx.fillStyle = ED_COLOR[m.edition] || '#a35cff';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, ey, ew, eh, eh / 2); else ctx.rect(bx, ey, ew, eh);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillText(ed, bx + ep, ey + eh / 2 + ef * 0.05);
      }
      return new Promise((res) => c.toBlob(res, 'image/jpeg', 0.92));
    }
    const ED_COLOR = { sunny: '#f0a020', rain: '#3f7fd6', snow: '#6f9fc8', hot: '#e8603c', cold: '#c0405a', sunset: '#e8705a', night: '#2c3f8a' };
    // 소품 SVG → 그림으로 (사진에 그려 넣기 위해)
    function svgImage(sv) {
      return new Promise((res) => {
        const xml = new XMLSerializer().serializeToString(sv);
        const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
        const im = new Image();
        im.onload = () => { URL.revokeObjectURL(url); res(im); };
        im.onerror = () => { URL.revokeObjectURL(url); res(null); };
        im.src = url;
      });
    }
    // 사진 속 날씨·시간 효과 (화면의 CSS 효과를 멈춘 한 장면으로 그림)
    //   back: 캐릭터 뒤 (밤 색조 · 노을빛 · 별 · 햇살)   front: 캐릭터 앞 (빗줄기 · 눈송이)
    function drawScene(ctx, W, H, m, layer) {
      const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })();
      if (layer === 'back') {
        if (m.time === 'night') {
          ctx.fillStyle = 'rgba(16, 24, 70, 0.48)'; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#fff6d0';
          for (let i = 0; i < 46; i++) { ctx.globalAlpha = 0.4 + rnd() * 0.6; ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H * 0.45, (0.6 + rnd() * 1.6) * W / 400, 0, 7); ctx.fill(); }
          ctx.globalAlpha = 1;
        }
        if (m.time === 'sunset') {
          const g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, 'rgba(255, 120, 80, 0.42)'); g.addColorStop(0.55, 'rgba(255, 170, 90, 0.22)'); g.addColorStop(1, 'rgba(120, 50, 90, 0.25)');
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        }
        if (m.weather === 'rain' || m.weather === 'snow' || m.weather === 'cloudy') { ctx.fillStyle = 'rgba(90, 110, 140, 0.18)'; ctx.fillRect(0, 0, W, H); }
        if (m.weather === 'clear' && m.time === 'day') {
          const g = ctx.createRadialGradient(W * 0.86, H * 0.08, 0, W * 0.86, H * 0.08, W * 0.7);
          g.addColorStop(0, 'rgba(255, 240, 180, 0.65)'); g.addColorStop(0.25, 'rgba(255, 220, 140, 0.25)'); g.addColorStop(1, 'rgba(255, 220, 140, 0)');
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        }
      } else {
        if (m.weather === 'rain') {
          ctx.strokeStyle = 'rgba(220, 235, 255, 0.55)'; ctx.lineWidth = Math.max(1, W / 360); ctx.lineCap = 'round';
          for (let i = 0; i < 120; i++) { const x = rnd() * W * 1.1, y = rnd() * H, l = (14 + rnd() * 20) * W / 400; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - l * 0.25, y + l); ctx.stroke(); }
        }
        if (m.weather === 'snow') {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
          for (let i = 0; i < 90; i++) { ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H, (1.2 + rnd() * 2.6) * W / 400, 0, 7); ctx.fill(); }
        }
        if (m.cold || m.weather === 'snow') {
          const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
          g.addColorStop(0, 'rgba(220, 240, 255, 0)'); g.addColorStop(1, 'rgba(220, 240, 255, 0.45)');
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        }
      }
    }

    async function shoot() {
      if (busy) return;
      busy = true;
      const count = $('camCount');
      if (useTimer) {
        for (const [n, word] of [[1, 'one'], [2, 'two'], [3, 'three']]) { // 하나, 둘, 셋!
          if (!count) return;
          count.textContent = n; count.classList.remove('tick'); void count.offsetWidth; count.classList.add('tick');
          say('guide', t('cam.' + word), 900);
          Narrator.say(t('cam.' + word)); // 하나, 둘, 셋 — 소리로도
          await sleep(1000);
          if (currentId() !== 'camera') return;
        }
        count.textContent = '';
      }
      say('guide', t('cam.cheese'), 1400);
      Narrator.say(t('cam.cheese'));
      await sleep(useTimer ? 150 : 350); // 말풍선이 뜬 다음 찰칵 (말풍선은 사진에 안 들어감)
      const flash = $('camFlash');
      if (flash) { flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); }
      if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(25);
      const blob = await compose();
      ['guide', 'dol'].forEach((id, i) => later(() => pop(id, 'jump'), i * 120)); // 찍고 나면 둘이 폴짝
      busy = false;
      if (!blob || currentId() !== 'camera') return;
      if (shot) URL.revokeObjectURL(shot.url);
      shot = { blob, url: URL.createObjectURL(blob) };
      saveLastPhoto(blob); // 명예 주민증·여행 일기 사진으로 씀
      $('camShot').src = shot.url;
      const file = new File([blob], fileName(), { type: 'image/jpeg' });
      $('camShare').hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
      $('camEdition').innerHTML = editionHtml(collect(M().edition));
      later(() => { $('camResult').hidden = false; }, 450);
    }

    // ── 에디션 모으기: 날씨·시간대마다 다른 모습을 찍으면 하나씩 모임 (이 기기에 저장) ──
    function collected() { try { return JSON.parse(localStorage.getItem('editions') || '[]'); } catch (e) { return []; } }
    function collect(ed) {
      const have = collected();
      const isNew = ed !== 'day' && !have.includes(ed);
      if (isNew) { have.push(ed); try { localStorage.setItem('editions', JSON.stringify(have)); } catch (e) {} }
      return { ed, isNew, have };
    }
    function editionHtml({ ed, isNew, have }) {
      const all = Mood.EDITIONS;
      return `
        ${ed !== 'day' ? `<p class="ce-now${isNew ? ' new' : ''}">${isNew ? `<b>${esc(t('cam.newEd'))}</b>` : ''}${esc(edLabel({ edition: ed }))}</p>` : ''}
        <ol class="ce-slots" aria-label="${esc(t('cam.collect', { n: have.length, total: all.length }))}">
          ${all.map((e) => `<li class="${have.includes(e.id) ? 'got' : ''}${e.id === ed ? ' now' : ''}" title="${esc(t('mood.ed.' + e.id))}">
            <span aria-hidden="true">${have.includes(e.id) ? e.emoji : '?'}</span></li>`).join('')}
        </ol>
        <p class="ce-count">${esc(t('cam.collect', { n: have.length, total: all.length }))} · ${esc(t('cam.collectHint'))}</p>`;
    }
    const shareText = () => { const ed = edLabel(M()); return t('cam.shareText', { ed: ed ? ' ' + ed : '' }); };
    const fileName = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `sumbisori-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.jpg`; };

    function action(name, el) {
      if (name === 'cam-shoot') shoot();
      else if (name === 'cam-timer') { useTimer = !useTimer; el.setAttribute('aria-pressed', useTimer); }
      else if (name === 'cam-flip') { facing = facing === 'user' ? 'environment' : 'user'; startCam(); }
      else if (name === 'cam-pose') { const [id, p] = el.dataset.pose.split(':'); sel = id; setPose(id, p); }
      else if (name === 'cam-close') { if (history.length > 1) history.back(); else navigate('home'); }
      else if (name === 'cam-retake') $('camResult').hidden = true;
      else if (name === 'cam-save' && shot) {
        const a = document.createElement('a');
        a.href = shot.url; a.download = fileName();
        document.body.appendChild(a); a.click(); a.remove();
        toast(t('cam.saved'));
      } else if (name === 'cam-share' && shot) {
        const file = new File([shot.blob], fileName(), { type: 'image/jpeg' });
        navigator.share({ files: [file], title: t('cam.title'), text: shareText() }).catch(() => {});
      } else if (name === 'cam-copy') {
        // SNS 에 바로 붙여 넣을 문구 (에디션 + 해시태그)
        const txt = shareText();
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast(t('cam.copied')), () => toast(txt));
      }
    }
    // 앱을 잠깐 내렸다 돌아오면 카메라를 다시 켬 (내려가 있는 동안은 끔)
    document.addEventListener('visibilitychange', () => {
      if (currentId() !== 'camera') return;
      if (document.hidden) stopStream(); else if (!stream) startCam();
    });
    return { screen, enter, stop, action, refreshMood };
  })();

  // ── GPS 스탬프 투어 & 쿠폰 ─────────────────
  // · 투어를 켜면 위치를 계속 보다가(watchPosition), 스탬프 명소 반경(기본 20m) 안에 들어오면
  //   진동 + 스탬프 '쾅' 팝업 + 자동 저장. GPS 오차가 크면(기본 50m 넘게) 잘못 찍히지 않게 기다림
  // · 다 모으면 해설사가 나와 축하 세리머니 → 마을 가게 할인 쿠폰 발급
  // · 쿠폰: 가게 직원에게 화면을 보여 주고, 직원이 밀어서 '사용 처리' (실시간 시계로 캡처 화면 구분)
  // · 기록은 이 기기에만 저장 (stamps · coupons). 실제 운영에서 쿠폰 중복 사용을 막으려면 서버 확인이 필요
  // · 위치는 앱 화면이 켜져 있을 때만 확인됨 (브라우저 제한)
  const StampTour = (() => {
    const CFG = window.STAMP_TOUR || { radius: 20, maxAccuracy: 50, spots: [], rewards: [], couponDays: 30 };
    const store = {
      get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
      set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    };
    let stamps = store.get('stamps', {});
    let coupons = store.get('coupons', []);
    let watch = null, here = null, acc = null, status = store.get('stampTour', false) ? 'waiting' : 'off'; // off|waiting|on|weak|denied|nogeo|sim
    const queue = [];
    let popupOpen = false;

    const spots = () => CFG.spots.map(spotById).filter((s) => s && hasPos(s));
    const has = (id) => !!stamps[id];
    const count = () => spots().filter((s) => has(s.id)).length;
    const total = () => spots().length;
    const complete = () => total() > 0 && count() === total();
    const reward = (id) => CFG.rewards.find((r) => r.id === id) || { emoji: '🎁', color: '#a35cff' };
    const fmtDate = (iso, time = false) => new Intl.DateTimeFormat(curLang().tts, time
      ? { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' } : { year: 'numeric', month: 'numeric', day: 'numeric' }).format(new Date(iso));
    const buzz = (pattern) => { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(pattern); };

    // ── 위치 ──
    function start() {
      if (!navigator.geolocation) { status = 'nogeo'; refreshLive(); return; }
      if (watch != null) return;
      status = 'waiting'; store.set('stampTour', true); refreshLive();
      watch = navigator.geolocation.watchPosition(
        (p) => check({ lat: p.coords.latitude, lng: p.coords.longitude }, p.coords.accuracy),
        (e) => { if (e.code === 1) { stop(false); status = 'denied'; } refreshLive(); },
        { enableHighAccuracy: true, maximumAge: 3000, timeout: 30000 },
      );
    }
    function stop(forget = true) {
      if (watch != null) navigator.geolocation.clearWatch(watch);
      watch = null;
      if (forget) { store.set('stampTour', false); status = 'off'; }
      refreshLive();
    }
    // 앱을 다시 열었을 때 투어가 켜져 있었으면 이어서 (이미 허용한 권한이라 다시 묻지 않음)
    function resume() { if (store.get('stampTour', false)) start(); }

    function check(pos, accuracy) {
      here = pos; acc = Math.round(accuracy);
      if (accuracy <= CFG.maxAccuracy) { herePos = pos; Hidden.check(pos); } // 길찾기 출발점 · 히든 골목 발견에도 씀
      if (status !== 'sim') status = accuracy > CFG.maxAccuracy ? 'weak' : 'on';
      if (accuracy <= CFG.maxAccuracy) spots().forEach((s) => { if (!has(s.id) && meters(pos, s) <= CFG.radius) collect(s); });
      refreshLive();
    }
    // 콘솔·?dev 미리보기: 그 명소 바로 옆에 서 있는 것처럼
    function simulate(id) {
      const s = spotById(id);
      if (!s) return;
      if (watch != null) { navigator.geolocation.clearWatch(watch); watch = null; }
      status = 'sim';
      check({ lat: s.lat + 0.00004, lng: s.lng + 0.00003 }, 6); // 약 5m 옆
    }

    // ── 스탬프 ──
    function collect(s) {
      stamps[s.id] = { at: new Date().toISOString() };
      store.set('stamps', stamps);
      buzz([90, 50, 160]);
      Points.award('stamp:' + s.id, (window.POINTS || {}).perStamp || 0); // 스탬프 하나당 포인트 (한 번만)
      if (complete() && !coupons.length) issueCoupons();
      queue.push(s);
      if (!popupOpen) nextPopup();
      if (currentId() === 'stamps' || currentId() === 'map' || currentId() === 'home') render();
    }
    function issueCoupons() {
      const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 헷갈리는 글자(0·O·1·I) 뺌
      const part = () => Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
      const now = Date.now();
      coupons = CFG.rewards.map((r) => ({
        id: r.id + '-' + now.toString(36), rewardId: r.id, code: `SU-${part()}-${part()}`,
        issuedAt: new Date(now).toISOString(), expiresAt: new Date(now + CFG.couponDays * 864e5).toISOString(), usedAt: null,
      }));
      store.set('coupons', coupons);
    }
    const couponState = (c) => (c.usedAt ? 'used' : Date.now() > Date.parse(c.expiresAt) ? 'expired' : 'ok');

    // ── 스탬프 그림: 붉은 인주로 찍은 동그란 도장 (명소 이름 + 그림) ──
    const ICON_OF = { gov: ['ill-giwa', 1.3], house: ['ill-house', 1.6], nature: ['ill-tree', 1.8], fortress: ['ill-gate', 1.35], culture: ['ill-dol', 2.9] };
    let defsReady = false;
    function ensureDefs() {
      if (defsReady) return;
      defsReady = true;
      if (window.IllustMap) IllustMap.ensureDefs();
      const holder = document.createElement('div');
      // stamp-ink: 테두리가 살짝 번지고 인주가 군데군데 덜 묻은 느낌 / stamp-mono: 그림을 붉은 선화로
      holder.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
        <filter id="stamp-ink" x="-8%" y="-8%" width="116%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="7" result="noise"/>
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="rough"/>
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 2.8 0 0 0 -0.3" result="mask"/>
          <feComposite in="rough" in2="mask" operator="in"/>
        </filter>
        <filter id="stamp-mono"><feColorMatrix type="matrix" values="0 0 0 0 0.78 0 0 0 0 0.18 0 0 0 0 0.21 -0.45 -0.75 -0.2 1.15 0"/></filter>
      </defs></svg>`;
      document.body.appendChild(holder.firstElementChild);
    }
    function stampSvg(s, got) {
      ensureDefs();
      const name = shortName(s);
      const fs = Math.min(13, 118 / Math.max(4, [...name].length));
      const [icon, sc] = ICON_OF[s.category] || ICON_OF.house;
      const rot = got ? ([...s.id].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 17) - 8 : 0;
      return `<svg class="stamp-svg ${got ? 'got' : 'empty'}" viewBox="0 0 120 120" style="--rot:${rot}deg" aria-hidden="true">
        <defs><path id="st-arc-${s.id}" d="M17 62a43 43 0 1 1 86 0"/></defs>
        <g ${got ? 'filter="url(#stamp-ink)"' : ''}>
          <circle cx="60" cy="60" r="55" fill="none" stroke-width="4.5"/>
          <circle cx="60" cy="60" r="48" fill="none" stroke-width="1.4"/>
          <text font-size="${fs.toFixed(1)}" font-weight="800" letter-spacing=".5"><textPath href="#st-arc-${s.id}" startOffset="50%" text-anchor="middle">${esc(name)}</textPath></text>
          <use href="#${icon}" transform="translate(60 70) scale(${sc})" ${got ? 'filter="url(#stamp-mono)"' : 'opacity=".22"'}/>
          <path d="M34 92h52" stroke-width="1.2"/>
          <text x="60" y="103" font-size="8.5" font-weight="800" text-anchor="middle" letter-spacing="1.5">SUMBISORI</text>
        </g>
      </svg>`;
    }

    // ── 스탬프 찍힘 팝업 (여러 곳을 한 번에 지나도 하나씩 차례로) ──
    function nextPopup() {
      const s = queue.shift();
      if (!s) { popupOpen = false; if (complete() && !store.get('tourCelebrated', false)) celebrate(); return; }
      popupOpen = true;
      const el = document.createElement('div');
      el.className = 'stamp-pop';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'spTitle');
      el.innerHTML = `
        <div class="sp-card">
          <div class="sp-paper"><span class="sp-ring" aria-hidden="true"></span><div class="sp-stamp">${stampSvg(s, true)}</div></div>
          <div class="sp-guide" aria-hidden="true">${guideSprite('point')}<span class="sp-bubble">${esc(t('st.stamped'))}</span></div>
          <h2 id="spTitle">${esc(t('st.stampedSub', { name: shortName(s) }))}</h2>
          <p class="sp-count"><b>${count()}</b> / ${total()}${(window.POINTS || {}).perStamp ? ` · <span class="sp-pts">+${POINTS.perStamp}P</span>` : ''}</p>
          ${Quiz.pending(s.id) ? `<button class="sp-quiz" data-sp="quiz">🔎 ${esc(t('st.quiz'))} <b>+${Quiz.forSpot(s.id).points}P</b></button>` : ''}
          <div class="sp-actions">
            <button class="btn" data-sp="listen">${ICON.wave}${esc(t('st.listen'))}</button>
            <button class="btn primary" data-sp="ok">${esc(t(queue.length ? 'st.nextStamp' : 'st.ok'))}</button>
          </div>
        </div>`;
      document.body.appendChild(el);
      el.querySelector('[data-sp="ok"]').focus();
      Narrator.say(`${t('st.stamped')} ${t('st.stampedSub', { name: shortName(s) })}`);
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-sp]');
        if (!b) return;
        if (b.dataset.sp === 'listen') Narrator.play(s);
        el.classList.add('out');
        setTimeout(() => { el.remove(); if (b.dataset.sp === 'quiz') Quiz.open(Quiz.forSpot(s.id).id, { onClose: nextPopup }); else nextPopup(); }, 220);
      });
    }

    // ── 완주 세리머니 ──
    function celebrate() {
      store.set('tourCelebrated', true);
      buzz([120, 60, 120, 60, 260]);
      const rnd = seeded(31), list = spots();
      const COLORS = ['#f584d6', '#a35cff', '#6f8bff', '#f6c453', '#3e9b4f', '#e8603c'];
      const confetti = Array.from({ length: 46 }, (_, i) => `<i style="--x:${(rnd() * 100).toFixed(1)}%;--c:${COLORS[i % COLORS.length]};--d:${(2.2 + rnd() * 1.8).toFixed(2)}s;--delay:${(-rnd() * 3).toFixed(2)}s;--r:${Math.round(rnd() * 360)}deg;--dx:${Math.round(rnd() * 80 - 40)}px"></i>`).join('');
      const el = document.createElement('div');
      el.className = 'tour-done';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'tdTitle');
      el.innerHTML = `
        <div class="td-confetti" aria-hidden="true">${confetti}</div>
        <div class="td-stage" aria-hidden="true">
          <div class="td-ring">${list.map((s, i) => `<span style="--i:${i};--n:${list.length}">${stampSvg(s, true)}</span>`).join('')}</div>
          <div class="td-guide">${guideSprite('welcome')}</div>
          <div class="td-dol">${guideSprite('dol-wave')}</div>
          <span class="td-bubble">${esc(t('st.done.say'))}</span>
        </div>
        <h2 id="tdTitle">${esc(t('st.done.title'))}</h2>
        <p class="td-sub">${esc(t('st.done.sub', { n: list.length }))}</p>
        <div class="td-coupons" hidden>${coupons.map((c, i) => couponCard(c, i)).join('')}</div>
        <button class="btn primary td-btn" data-td="get">🎁 ${esc(t('st.done.get', { n: coupons.length }))}</button>`;
      document.body.appendChild(el);
      el.querySelector('.td-btn').focus();
      el.addEventListener('click', (e) => {
        const card = e.target.closest('[data-action="st-coupon"]');
        if (card) { openCoupon(card.dataset.id); return; }
        const b = e.target.closest('[data-td]');
        if (!b) return;
        if (b.dataset.td === 'get') {
          // 쿠폰이 한 장씩 착착 놓임
          el.querySelector('.td-coupons').hidden = false;
          el.classList.add('dealt');
          buzz(40);
          b.dataset.td = 'book'; b.textContent = t('st.done.view');
        } else {
          el.remove();
          navigate('stamps');
        }
      });
    }

    // ── 쿠폰 ──
    function couponCard(c, i = 0) {
      const r = reward(c.rewardId), st = couponState(c);
      return `<button class="coupon ${st}" data-action="st-coupon" data-id="${c.id}" style="--cc:${r.color};--i:${i}">
        <span class="cp-l">
          <span class="cp-shop">${esc(t('reward.' + c.rewardId + '.shop'))}</span>
          <strong>${esc(t('reward.' + c.rewardId + '.title'))}</strong>
          <span class="cp-desc">${esc(st === 'used' ? t('cp.usedAt', { d: fmtDate(c.usedAt, true) }) : st === 'expired' ? t('cp.expired') : t('cp.valid', { d: fmtDate(c.expiresAt) }))}</span>
        </span>
        <span class="cp-r" aria-hidden="true"><span class="cp-emoji">${r.emoji}</span><span class="cp-state">${esc(t(st === 'used' ? 'cp.used' : st === 'expired' ? 'cp.expired' : 'cp.open'))}</span></span>
      </button>`;
    }
    function openCoupon(id) {
      const c = coupons.find((x) => x.id === id);
      if (!c) return;
      document.querySelectorAll('.coupon-view').forEach((x) => x.remove());
      const r = reward(c.rewardId);
      const el = document.createElement('div');
      el.className = 'coupon-view';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'cvTitle');
      let clock = 0;
      const draw = () => {
        const st = couponState(c);
        el.innerHTML = `
          <div class="cv-ticket ${st}" style="--cc:${r.color}">
            <div class="cv-top">
              <span class="cv-emoji" aria-hidden="true">${r.emoji}</span>
              <span class="cv-shop">${esc(t('reward.' + c.rewardId + '.shop'))}</span>
              <strong id="cvTitle">${esc(t('reward.' + c.rewardId + '.title'))}</strong>
              <span class="cv-desc">${esc(t('reward.' + c.rewardId + '.desc'))}</span>
            </div>
            <div class="cv-mid">
              <span class="cv-label">${esc(t('cp.code'))}</span>
              <span class="cv-code">${esc(c.code)}</span>
              <span class="cv-valid">${esc(t('cp.valid', { d: fmtDate(c.expiresAt) }))}</span>
              ${st === 'ok' ? `<span class="cv-live" aria-hidden="true"><i></i>${esc(t('cp.live'))} <b class="cv-clock"></b></span>` : ''}
            </div>
            <div class="cv-bottom">
              ${st === 'ok' ? `
                <p class="cv-show">${esc(t('cp.show'))}</p>
                <div class="cv-slide" role="button" tabindex="0" aria-label="${esc(t('cp.slide'))}">
                  <span class="cv-track">${esc(t('cp.slide'))} →</span><span class="cv-knob" aria-hidden="true">${r.emoji}</span>
                </div>
                <div class="cv-confirm" hidden>
                  <p>${esc(t('cp.confirm'))}</p>
                  <div><button class="btn" data-cv="cancel">${esc(t('cp.cancel'))}</button><button class="btn primary" data-cv="use">${esc(t('cp.use'))}</button></div>
                </div>`
              : `<div class="cv-done-stamp">${esc(t(st === 'used' ? 'cp.used' : 'cp.expired'))}${c.usedAt ? `<small>${esc(fmtDate(c.usedAt, true))}</small>` : ''}</div>`}
            </div>
            <div class="cv-guide" aria-hidden="true">${guideSprite(st === 'used' ? 'welcome' : 'point')}</div>
          </div>
          <button class="cv-close" data-cv="close">${ICON.close}${esc(t('cp.close'))}</button>`;
        const tick = () => { const k = el.querySelector('.cv-clock'); if (k) k.textContent = new Date().toLocaleTimeString(curLang().tts, { hour: '2-digit', minute: '2-digit', second: '2-digit' }); };
        clearInterval(clock); tick(); clock = setInterval(tick, 1000);
        bindSlide();
      };
      // 직원이 손잡이를 끝까지 밀면 → 한 번 더 확인 → 사용 처리
      function bindSlide() {
        const sl = el.querySelector('.cv-slide');
        if (!sl) return;
        const knob = sl.querySelector('.cv-knob');
        let x0 = null, max = 0;
        const done = () => { sl.hidden = true; el.querySelector('.cv-show').hidden = true; const cf = el.querySelector('.cv-confirm'); cf.hidden = false; cf.querySelector('[data-cv="use"]').focus(); };
        sl.addEventListener('pointerdown', (e) => { x0 = e.clientX; max = sl.clientWidth - knob.offsetWidth - 8; sl.setPointerCapture(e.pointerId); knob.style.transition = 'none'; });
        sl.addEventListener('pointermove', (e) => { if (x0 == null) return; const dx = Math.max(0, Math.min(max, e.clientX - x0)); knob.style.transform = `translateX(${dx}px)`; sl.style.setProperty('--p', dx / max); });
        sl.addEventListener('pointerup', (e) => {
          if (x0 == null) return;
          const dx = e.clientX - x0; x0 = null;
          knob.style.transition = '';
          if (dx >= max * 0.9) done(); else { knob.style.transform = ''; sl.style.setProperty('--p', 0); }
        });
        sl.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); done(); } });
      }
      const close = () => { clearInterval(clock); el.remove(); document.removeEventListener('keydown', onKey); };
      const onKey = (e) => { if (e.key === 'Escape') close(); };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cv]');
        if (!b) { if (e.target === el) close(); return; }
        if (b.dataset.cv === 'close') close();
        if (b.dataset.cv === 'cancel') draw();
        if (b.dataset.cv === 'use') {
          c.usedAt = new Date().toISOString();
          store.set('coupons', coupons);
          buzz([60, 40, 60]);
          draw();
          el.querySelector('.cv-done-stamp').classList.add('slam');
          if (currentId() === 'stamps') render();
        }
      });
      document.addEventListener('keydown', onKey);
      document.body.appendChild(el);
      draw();
      el.querySelector('.cv-close').focus();
    }

    // ── 스탬프북 화면 (#/stamps) ──
    function nearest() {
      if (!here) return null;
      return spots().filter((s) => !has(s.id)).map((s) => ({ s, d: meters(here, s) })).sort((a, b) => a.d - b.d)[0] || null;
    }
    function statusText() {
      if (status === 'off') return '';
      if (status === 'nogeo') return t('st.noGeo');
      if (status === 'denied') return t('st.denied');
      if (status === 'waiting') return t('st.waiting');
      if (status === 'weak') return t('st.weak', { a: acc });
      if (status === 'sim') return t('st.sim');
      return t('st.tracking', { a: acc });
    }
    function nextText() {
      const n = nearest();
      return n ? t('st.next', { name: shortName(n.s), d: fmtM(n.d) }) : '';
    }
    function screen() {
      const list = spots(), n = count(), N = total(), done = complete();
      const tracking = watch != null || status === 'sim';
      const dev = inPreview || params.has('dev');
      return `
        <div class="screen stamps">
          <header class="page-head">
            <h2>${esc(t('st.title'))}</h2>
            ${Points.chip()}
            ${langBtn()}
          </header>
          <div class="body">
            <section class="st-hero${done ? ' done' : ''}">
              <div class="st-hero-txt">
                <p class="st-lead">${esc(t('st.lead', { r: CFG.radius }))}</p>
                <div class="st-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${N}" aria-valuenow="${n}">
                  <b>${n}</b><span>/ ${N}</span>
                  <span class="st-bar"><i style="width:${N ? (n / N) * 100 : 0}%"></i></span>
                </div>
                ${done ? `<p class="st-done-msg">${esc(t('st.done.title'))} 🎉</p>`
                  : tracking ? `<button class="st-toggle on" data-action="st-stop"><i></i>${esc(t('st.on'))} · ${esc(t('st.stop'))}</button>`
                    : `<button class="btn primary st-start" data-action="st-start">${ICON.locate}${esc(t('st.start'))}</button>`}
                <p class="st-status" id="stStatus" aria-live="polite">${esc(statusText())}</p>
                <p class="st-next" id="stNext">${esc(done ? '' : nextText())}</p>
              </div>
              <div class="st-hero-guide" aria-hidden="true">${guideSprite(done ? 'welcome' : 'point')}</div>
            </section>

            <section class="st-book" aria-label="${esc(t('st.book'))}">
              ${list.map((s) => {
                const got = has(s.id), d = here ? meters(here, s) : null;
                return `
                <button class="st-slot ${got ? 'got' : ''}" data-go="${got ? 'spot/' + s.id : ''}" ${got ? '' : `data-action="st-locate" data-id="${s.id}"`}>
                  <span class="st-stamp">${stampSvg(s, got)}</span>
                  <span class="st-name">${esc(shortName(s))}${s.approx ? `<small>${esc(t('st.approx'))}</small>` : ''}</span>
                  <span class="st-meta" data-dist="${s.id}">${got ? esc(t('st.got', { d: fmtDate(stamps[s.id].at) })) : d != null ? esc(t('st.away', { d: fmtM(d) })) : '&nbsp;'}</span>
                </button>`;
              }).join('')}
            </section>

            <section class="st-hidden">
              <div class="section-head"><h3>🗝️ ${esc(t('hd.title'))}</h3><span class="small muted">${Hidden.count()}/${Hidden.total()}</span></div>
              ${Hidden.badgesHtml()}
            </section>

            <section class="st-passport">${Passport.button()}</section>

            <section class="st-coupons">
              <div class="section-head"><h3>${esc(t('st.coupons'))}</h3>${done ? `<button class="link-btn" data-action="st-replay">${esc(t('st.replay'))}</button>` : ''}</div>
              ${coupons.length ? coupons.map((c, i) => couponCard(c, i)).join('')
                : `<div class="st-locked">
                    ${CFG.rewards.map((r) => `<span class="lk" style="--cc:${r.color}"><b>${r.emoji}</b>${esc(t('reward.' + r.id + '.title'))}</span>`).join('')}
                    <p>🔒 ${esc(t('st.locked', { n: CFG.rewards.length }))}</p>
                  </div>`}
            </section>

            ${dev ? `
            <section class="st-dev">
              <p>🛠 ${esc(t('st.dev'))}</p>
              <div>${list.map((s) => `<button class="chip" data-action="st-sim" data-id="${s.id}">${esc(shortName(s))}</button>`).join('')}
                <button class="chip warn" data-action="st-reset">${esc(t('st.reset'))}</button></div>
            </section>` : ''}
          </div>
          ${tabbar('stamps')}
          <span class="screen-label" style="bottom:calc(var(--safe-bottom) + var(--tabbar-h) + 14px)">09 STAMPS</span>
        </div>`;
    }
    // GPS 가 들어올 때마다 화면 전체를 다시 그리지 않고 글자만 바꿈
    function refreshLive() {
      if (currentId() !== 'stamps') return;
      const st = document.getElementById('stStatus'), nx = document.getElementById('stNext');
      if (st) st.textContent = statusText();
      if (nx && !complete()) nx.textContent = nextText();
      if (here) spots().forEach((s) => {
        const el = document.querySelector(`[data-dist="${s.id}"]`);
        if (el && !has(s.id)) el.textContent = t('st.away', { d: fmtM(meters(here, s)) });
      });
      const btnOn = document.querySelector('.st-toggle, .st-start');
      if (btnOn && ((watch != null || status === 'sim') !== btnOn.classList.contains('on'))) render();
    }

    function action(name, el) {
      if (name === 'st-start') start();
      else if (name === 'st-stop') stop();
      else if (name === 'st-sim') simulate(el.dataset.id);
      else if (name === 'st-coupon') openCoupon(el.dataset.id);
      else if (name === 'st-replay') celebrate();
      else if (name === 'st-locate') { mapSelected = el.dataset.id; mapCategory = 'all'; mapFocus = true; navigate('map'); }
      else if (name === 'st-reset') {
        stamps = {}; coupons = []; here = null;
        ['stamps', 'coupons', 'tourCelebrated'].forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} });
        Points.reset(); Quiz.reset(); Closet.reset(); Hidden.reset(); // 미리보기용: 포인트·퀴즈·꾸미기·히든 골목도 처음 상태로
        if (status === 'sim') status = 'off';
        render();
      }
    }
    // 명예 주민증·여행 일기에 쓰는 방문 기록 (스탬프 받은 곳 + 받은 시각)
    const visited = () => spots().filter((s) => has(s.id)).map((s) => ({ s, at: stamps[s.id].at }));
    return { screen, action, resume, has, count, total, stampSvg, spots, visited, complete };
  })();

  // ── 마을 퀴즈 & 숨은 이야기 (O/X) ───────────
  // · 명소마다 O/X 한 문제. 기회는 한 번 (고른 답을 기억해서 다시 열면 결과와 해설을 보여 줌)
  // · 맞히면 Points.award('quiz:<id>') → 같은 문제로 두 번 받지 않음
  // · 답을 고르면 바로 정답/오답 + 해설사가 숨은 이야기를 한 글자씩 말해 줌 (입이 움직임, 음성 듣기 가능)
  const Quiz = (() => {
    const LIST = window.QUIZZES || [];
    const load = () => { try { return JSON.parse(localStorage.getItem('quiz') || '{}') || {}; } catch (e) { return {}; } };
    let done = load();
    const save = () => { try { localStorage.setItem('quiz', JSON.stringify(done)); } catch (e) {} };
    const txt = (q) => q[lang] || (lang === 'ko' ? q.ko : q.en || q.ko);
    const forSpot = (spotId) => LIST.find((q) => q.spot === spotId);
    const pending = (spotId) => { const q = forSpot(spotId); return !!q && !done[q.id]; };
    const nextOpen = () => LIST.find((q) => !done[q.id]);
    let typer = 0, dirty = false, afterClose = null;

    // onClose: 퀴즈 창을 닫은 뒤 할 일 (스탬프 팝업에서 열었으면 남은 스탬프 팝업을 이어서 보여 줌)
    function open(id, { onClose } = {}) {
      const q = LIST.find((x) => x.id === id);
      if (!q) return;
      const carry = afterClose; afterClose = null; // 다음 퀴즈로 넘어갈 때는 처음 할 일을 유지
      close();
      afterClose = onClose || carry;
      const el = document.createElement('div');
      el.className = 'quiz-modal';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'qzTitle');
      document.body.appendChild(el);
      const s = spotById(q.spot), T = txt(q);
      const head = `<div class="qz-head">
          ${s && s.image ? `<img class="qz-ph" src="../${esc(s.image)}" alt="" />` : ''}
          <span class="qz-tag">🔎 ${esc(t('qz.tag'))} · ${esc(s ? shortName(s) : '')}</span>
          <h2 id="qzTitle">${esc(T.hook)}</h2>
        </div>`;
      const draw = (justAnswered) => {
        const r = done[q.id];
        if (!r) {
          el.innerHTML = `<div class="qz-card">
            <button class="qz-close" data-qz="close" aria-label="${esc(t('qz.close'))}">${ICON.close}</button>
            ${head}
            <div class="qz-talk">
              <div class="qz-guide" aria-hidden="true">${guideSprite('explain')}</div>
              <p class="qz-bubble"><b>Q.</b> ${esc(T.q)}
                <button class="say-btn qz-read" data-qz="read" aria-label="${esc(t('qz.read'))}">${ICON.wave}<span>${esc(t('qz.read'))}</span></button></p>
            </div>
            <div class="qz-ox">
              <button class="qz-pick o" data-qz="O"><span>O</span><small>${esc(t('qz.o'))}</small></button>
              <button class="qz-pick x" data-qz="X"><span>X</span><small>${esc(t('qz.x'))}</small></button>
            </div>
            <p class="qz-reward">${esc(t('qz.once', { p: q.points }))}</p>
          </div>`;
          return;
        }
        const ok = r.correct, nxt = nextOpen();
        el.innerHTML = `<div class="qz-card ${ok ? 'right' : 'wrong'}${justAnswered ? ' fresh' : ''}">
          <button class="qz-close" data-qz="close" aria-label="${esc(t('qz.close'))}">${ICON.close}</button>
          ${head}
          <div class="qz-result">
            <span class="qz-mark" aria-hidden="true">${ok ? 'O' : 'X'}</span>
            <div><strong>${esc(t(ok ? 'qz.right' : 'qz.wrong'))}</strong>
              <span>${esc(t('qz.myPick', { a: r.pick }))} · ${esc(t('qz.answerIs', { a: q.answer }))}</span></div>
            ${ok ? `<span class="qz-pts">+${q.points}P</span>` : ''}
          </div>
          <div class="qz-talk story">
            <div class="qz-guide${justAnswered ? ' talking' : ''}" aria-hidden="true">${guideSprite('explain')}</div>
            <p class="qz-bubble" aria-live="polite">${justAnswered ? '' : esc(T.story)}</p>
          </div>
          <div class="qz-actions">
            <button class="btn listen" data-qz="listen">${ICON.wave}${esc(t('qz.listen'))}</button>
            <button class="btn primary" data-qz="${nxt ? 'next' : 'closet'}">${esc(nxt ? t('qz.next') : t('qz.toCloset'))}</button>
          </div>
        </div>`;
        if (justAnswered) typeStory(T.story);
      };
      // 해설사가 말하듯 한 글자씩 (말하는 동안 입이 움직임)
      const typeStory = (story) => {
        const b = el.querySelector('.qz-bubble'), g = el.querySelector('.qz-guide');
        const chars = [...story];
        let i = 0;
        clearInterval(typer);
        typer = setInterval(() => {
          i += 2;
          b.textContent = chars.slice(0, i).join('');
          if (i >= chars.length) { clearInterval(typer); g.classList.remove('talking'); }
        }, 28);
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-qz]');
        if (!b) { if (e.target === el) close(); return; }
        const a = b.dataset.qz;
        if (a === 'O' || a === 'X') {
          if (done[q.id]) return; // 이미 답함 (두 번 누르기 방지)
          const correct = a === q.answer;
          done[q.id] = { pick: a, correct, at: new Date().toISOString() };
          save();
          if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(correct ? [40, 40, 80] : 120);
          if (correct) Points.award('quiz:' + q.id, q.points, b);
          dirty = true; // 닫을 때 'Q' 표시·숫자를 다시 그림
          draw(true);
          Narrator.say(t(correct ? 'qz.right' : 'qz.wrong'));
        }
        if (a === 'read') Narrator.say(T.q, { force: true });
        if (a === 'close') close();
        if (a === 'listen') { clearInterval(typer); el.querySelector('.qz-bubble').textContent = T.story; Narrator.play({ id: 'quiz-' + q.id, name: T.hook, narration: T.story, image: s && s.image }); }
        if (a === 'next') { const n = nextOpen(); if (n) open(n.id); }
        if (a === 'closet') { afterClose = null; close(); navigate('closet'); }
      });
      el.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
      draw(false);
      (el.querySelector('.qz-pick') || el.querySelector('[data-qz="next"],[data-qz="closet"]')).focus();
      if (!done[q.id]) Narrator.say(T.q); // 문제를 소리로 읽어 줌
    }
    function close() {
      clearInterval(typer);
      const had = document.querySelector('.quiz-modal');
      document.querySelectorAll('.quiz-modal').forEach((x) => x.remove());
      if (!had) return;
      if (dirty) { dirty = false; if (['map', 'spot', 'home', 'stamps'].includes(currentId())) render(); }
      const fn = afterClose; afterClose = null;
      if (fn) fn();
    }
    return { open, pending, forSpot, nextOpen, solved: () => LIST.filter((q) => done[q.id]).length, correct: () => LIST.filter((q) => done[q.id] && done[q.id].correct).length, total: () => LIST.length, isDone: (id) => !!done[id],
      reset() { done = {}; save(); } };
  })();

  // ── 히든 골목 (숨은 포토존) ───────────────
  // · 지도에 '?' 자물쇠로 숨어 있다가, 스탬프 투어 위치 확인 중 radius 안에 들어가거나 [히든 스팟 발견 테스트]로 열림
  // · 처음 찾으면 히든 배지 + Points.award('hidden:<id>') (한 번만) → 포인트·스탬프북·명예 주민증에 함께 반영
  const Hidden = (() => {
    const LIST = window.HIDDEN_SPOTS || [];
    const load = () => { try { return JSON.parse(localStorage.getItem('hidden') || '{}') || {}; } catch (e) { return {}; } };
    let found = load();
    const save = () => { try { localStorage.setItem('hidden', JSON.stringify(found)); } catch (e) {} };
    const txt = (h) => h[lang] || h.en || h.ko;
    const isFound = (id) => !!found[id];
    function check(pos) { LIST.forEach((h) => { if (!found[h.id] && meters(pos, h) <= h.radius) discover(h); }); }
    function testNext(from) {
      const h = LIST.find((x) => !found[x.id]);
      if (!h) { toast(t('hd.allFound')); return; }
      discover(h, from);
    }
    function discover(h, from) {
      found[h.id] = new Date().toISOString();
      save();
      Points.award('hidden:' + h.id, h.points, from);
      if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate([60, 40, 60, 40, 180]);
      if (['map', 'stamps'].includes(currentId())) render();
      popup(h);
    }
    function popup(h) {
      const T = txt(h);
      const el = document.createElement('div');
      el.className = 'hidden-pop';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'hdTitle');
      el.innerHTML = `
        <div class="hp-card">
          <div class="hp-badge" aria-hidden="true"><span class="hp-lock">🔒</span><span class="hp-open">${h.emoji}</span><i></i></div>
          <p class="hp-tag">✨ ${esc(t('hd.found'))}</p>
          <h2 id="hdTitle">${esc(T.name)}</h2>
          <p class="hp-story">${esc(T.story)}</p>
          <p class="hp-pts">+${h.points}P · ${esc(t('hd.badge'))} ${count()}/${LIST.length}</p>
          <div class="hp-guide" aria-hidden="true">${guideSprite('welcome')}</div>
          <div class="hp-actions">
            <button class="btn" data-hp="map">${esc(t('dr.onMap'))}</button>
            <button class="btn primary" data-hp="camera">📸 ${esc(t('hd.photo'))}</button>
          </div>
        </div>`;
      document.body.appendChild(el);
      el.querySelector('[data-hp="camera"]').focus();
      Narrator.say(`${t('hd.found')} ${T.name}`);
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-hp]');
        if (!b && e.target !== el) return;
        el.remove();
        if (b && b.dataset.hp === 'camera') navigate('camera');
        if (b && b.dataset.hp === 'map' && currentId() !== 'map') navigate('map');
      });
    }
    // 지도 위 표시: 못 찾았으면 '?' 자물쇠(누르면 힌트), 찾았으면 사진기 + 이름(누르면 발견 카드)
    function draw(m) {
      LIST.forEach((h) => {
        const ok = !!found[h.id], T = txt(h);
        L.marker([h.lat, h.lng], {
          icon: L.divIcon({ className: 'fac-icon', iconSize: [0, 0],
            html: ok ? `<span class="hid found"><b>📸</b><i>${esc(T.name)}</i></span>` : `<span class="hid locked"><b>?</b><i>🔒</i></span>` }),
          title: ok ? T.name : t('hd.locked'), zIndexOffset: 300,
        }).on('click', () => (ok ? popup(h) : toast(`🔒 ${t('hd.hint')}: ${T.hint}`))).addTo(m);
      });
    }
    const count = () => LIST.filter((h) => found[h.id]).length;
    // 스탬프북 아래 히든 배지 칸
    function badgesHtml() {
      return `<div class="hd-badges">${LIST.map((h) => {
        const ok = !!found[h.id], T = txt(h);
        return `<div class="hd-badge ${ok ? 'got' : ''}"><span aria-hidden="true">${ok ? h.emoji : '?'}</span><strong>${esc(ok ? T.name : t('hd.locked'))}</strong><small>${esc(ok ? `+${h.points}P` : T.hint)}</small></div>`;
      }).join('')}</div>`;
    }
    return { check, testNext, draw, count, total: () => LIST.length, isFound, badgesHtml, list: () => LIST, txt,
      reset() { found = {}; save(); } };
  })();

  // ── 숨비소리길 스마트 도슨트 (해설사에게 물어보기) ─────────
  // · 오른쪽 아래 해설사 얼굴 버튼 → 채팅 창 (자주 묻는 질문 칩 + 직접 입력)
  // · 서버·외부 AI 없이 앱 안의 마을 정보(명소·화장실·무장애 길·체험/맛집·코스·안내)로 답을 만드는 규칙 기반 응답
  //   → 한·영·중·일·베트남어 낱말을 알아듣고, 한국어는 제주어 말투("~우다", "~수다", "~옵서예")로 다정하게
  // · 답 아래 버튼으로 지도 이동 · 해설 듣기 · 코스 보기 등 바로 실행. 음성 안내가 켜져 있으면 소리로도 답함
  const Docent = (() => {
    const KW = {
      greet: ['안녕', '반가', '하이', 'hello', ' hi ', ' hey', '你好', '您好', 'こんにちは', 'xin chào', 'chào'],
      thanks: ['고마', '감사', '땡큐', 'thank', '谢谢', 'ありがとう', 'cảm ơn'],
      sumbi: ['숨비', '휘파람', '숨소리', 'sumbi', 'whistle', 'breath', '呼吸', '口哨', 'スムビ', '口笛','tiếng thở', 'huýt sáo'],
      toilet: ['화장실', '변소', '해우소', 'toilet', 'restroom', 'bathroom', 'wc', '厕所', '洗手间', '卫生间', 'トイレ', 'お手洗い', 'nhà vệ sinh'],
      stroller: ['유모차', '휠체어', '무장애', '계단', 'stroller', 'pram', 'buggy', 'wheelchair', 'step-free', 'accessible', '婴儿车', '轮椅', '无障碍', 'ベビーカー', '車いす', '車椅子', 'バリアフリー', 'xe đẩy', 'xe lăn'],
      cafe: ['카페', '커피', '찻집', '음료', 'cafe', 'café', 'coffee', 'tea', '咖啡', '茶馆', 'カフェ', 'コーヒー', '茶房', 'cà phê', 'quán trà'],
      food: ['맛집', '밥', '식당', '먹', '흑돼지', '국수', '배고', 'food', ' eat', 'restaurant', 'lunch', 'dinner', 'hungry', '餐厅', '吃', '美食', 'ご飯', '食事', 'グルメ', ' ăn ', 'quán ăn', 'nhà hàng', 'món'],
      homes: ['해녀분', '해녀 사진', '해녀를 찍', '예절', 'photograph the haenyeo', 'etiquette', '给海女拍照', '海女さんの写真', 'chụp ảnh haenyeo',
        '주민', '집 구경', '집구경', '들어가', '민가', '살고','resident', 'inside the house', 'enter the house', 'go inside', 'live here', '居民', '进屋', '住民', '家の中', '入って', 'người dân', 'vào nhà'],
      parking: ['주차', 'parking', 'park my car', '停车', '駐車', 'đỗ xe', 'bãi xe'],
      exp: ['체험', '만들기', '염색', 'workshop', 'experience', 'class', '体验', '体験', 'trải nghiệm'],
      course: ['코스', '추천', '루트', '동선', 'course', 'route', 'recommend', 'itinerary', '路线', '推荐', 'コース', 'おすすめ', 'lộ trình', 'gợi ý'],
      hidden: ['숨은', '히든', '비밀', '한적', '사람 적', '조용한', 'hidden', 'secret', 'quiet', 'less crowded', '隐藏', '秘密', '安静', '隠れ', '静か', 'bí mật', 'yên tĩnh', 'vắng'],
      info: ['입장료', '요금', '무료', '몇 시', '운영', 'fee', 'ticket', 'price', 'admission', 'opening', 'hours', '门票', '收费', '开放', '入場', '料金', '営業時間', 'vé', 'giờ mở'],
      weather: ['날씨', '비 와', '비와', '더워', '추워', 'weather', 'raining', '天气', '下雨', '天気', 'thời tiết', 'trời mưa'],
      stamp: ['스탬프', '도장', '포인트', '쿠폰', 'stamp', 'point', 'coupon', '印章', '积分', '优惠券', 'スタンプ', 'ポイント', 'クーポン', 'con dấu', 'điểm', 'phiếu'],
      quiz: ['퀴즈', '문제', 'quiz', '问答', 'クイズ', 'đố vui'],
      photo: ['사진', '포토', '인생샷', '카메라', 'photo', 'picture', 'camera', '拍照', '照片', '写真', 'カメラ', 'chụp', 'ảnh'],
      history: ['역사', '항일', '어떤 곳', '어떤 길', 'history', 'about the trail', 'independence', '历史', '抗日', '歴史', '抗日', 'lịch sử'],
    };
    // 명소 별칭 (이름 말고도 이렇게 물으면 알아들음)
    const ALIAS = {
      museum: ['박물관', '해녀박물관', '기념탑', 'museum', 'memorial', '博物馆', '博物館', 'bảo tàng'],
      paengnamu: ['팽나무', '폭낭', 'hackberry', '朴树', 'エノキ', 'cây sếu'],
      byeolbangjin: ['별방진', '성곽', '성벽', 'fortress', 'castle', '别防镇', '城墙', '別防鎮', '城壁', 'thành'],
      bosikoji: ['불턱', 'bulteok', '不特', 'プルトク'],
      mudumanggae: ['원담', '갯담', '돌그물', 'fish trap', 'wondam', '石网', '石の網', 'lưới đá'],
      talui: ['탈의장', 'changing', '更衣', '脱衣', 'thay đồ'],
      halmangdang: ['할망당', '해신당', '신당', 'shrine', '海神堂', '神堂', 'miếu'],
      doguritong: ['도구리통', '용천수', '물통', 'spring', '涌泉', '湧き水', 'suối'],
      hwanhae: ['환해장성', '장성', 'coastal wall', '环海长城', '環海長城'],
    };
    const KIDS = ['아이', '아기', '가족', '어린이', 'kid', 'child', 'family', 'baby', '孩子', '亲子', '子ども', '子供', 'trẻ', 'con nhỏ'];
    const has = (q, list) => list.some((w) => q.includes(w.toLowerCase()));
    let msgs = [];

    // ── 답 만들기 ──
    const fromPos = () => (herePos && meters(herePos, VILLAGE.center) < 1500 ? herePos : (VILLAGE.origin || VILLAGE.center));
    const fromLabel = () => t(herePos && meters(herePos, VILLAGE.center) < 1500 ? 'dr.me' : 'dr.center');
    const walkMin = (d) => Math.max(1, Math.round((d * 1.3) / 67));
    const near = (list) => list.map((x) => ({ x, d: meters(fromPos(), x) })).sort((a, b) => a.d - b.d);
    const join = (arr) => arr.join(lang === 'ko' || lang === 'ja' || lang === 'zh' ? ' · ' : '; ');
    function findSpot(q) {
      for (const s of SPOTS) {
        const names = [s.name, KO.spots[s.id] && KO.spots[s.id].name, shortName(s)].filter(Boolean).map((n) => n.toLowerCase().replace(/\s*\(.+\)/, ''));
        if (names.some((n) => n.length >= 2 && q.includes(n)) || has(q, ALIAS[s.id] || [])) return s;
      }
      return null;
    }
    function answer(raw) {
      const q = ` ${raw.toLowerCase().replace(/[?!.,~。？！、，]/g, ' ')} `; // 문장부호는 띄어쓰기로 (낱말 앞뒤 맞추기)
      const A = (key, vars, acts = []) => ({ text: t('bot.' + key, vars), acts });
      // 유모차 + 카페 → 무장애 길 가까운 카페
      if (has(q, KW.stroller) && has(q, KW.cafe)) {
        const pts = FAC.paths.flatMap((p) => p.pts.map(([lat, lng]) => ({ lat, lng })));
        // 지금 문 연 곳 먼저, 그다음 무장애 길에서 가까운 순
        const isOpen = (c) => ['open', 'closing'].includes(openState(c).k);
        const cafes = LOCALS.food.filter((f) => f.type === 'cafe').map((c) => ({ c, d: Math.min(...pts.map((p) => meters(p, c))) }))
          .sort((a, b) => (isOpen(b.c) - isOpen(a.c)) || a.d - b.d);
        const best = cafes[0];
        if (best) {
          const T = ptext(best.c);
          return A('strollerCafe', { name: T.name, d: fmtM(best.d), status: openState(best.c).label, menu: T.menu },
            [{ label: t('bot.act.map'), act: `place:food:${best.c.id}` }, { label: t('bot.act.path'), act: `place:access:${FAC.paths[0].id}` }]);
        }
      }
      if (has(q, KW.sumbi)) return A('sumbi', {}, [{ label: t('bot.act.listen'), act: 'listen:mojindari' }]);
      if (has(q, KW.toilet)) {
        const list = near(FAC.toilets), n = list[0];
        if (!n) return A('fallback');
        return A('toilet', { name: ptext(n.x), from: fromLabel(), d: fmtM(n.d * 1.3), m: walkMin(n.d), acc: n.x.access ? t('bot.toiletAcc') : '',
          others: join(list.slice(1).map((o) => ptext(o.x))) }, [{ label: t('bot.act.map'), act: `place:toilet:${n.x.id}` }]);
      }
      if (has(q, KW.stroller)) return A('stroller', { paths: join(FAC.paths.map((p) => ptext(p))) }, FAC.paths.map((p) => ({ label: `♿ ${ptext(p)}`, act: `place:access:${p.id}` })));
      if (has(q, KW.homes)) return A('homes', {}, [{ label: t('bot.act.local'), act: 'go:local' }]);
      if (has(q, KW.parking)) return A('parking', { list: join(FAC.parking.map((p) => `${ptext(p)} ${t('cg.est')} ${t('cg.' + parkingLevel(p))}`)) },
        FAC.parking.map((p) => ({ label: `🅿️ ${ptext(p)}`, act: `place:parking:${p.id}` })));
      if (has(q, KW.exp)) {
        const nowM = kstNow().h * 60 + kstNow().m, day = kstNow().day;
        const list = LOCALS.experiences.map((e) => {
          const next = e.slots.find((s) => toMin(s) > nowM);
          return `${ptext(e).name} (${(e.closed || []).includes(day) ? t('op.off') : next ? t('bot.nextSlot', { t: next }) : t('bot.slotsDone')})`;
        });
        return A('exp', { list: join(list) }, [{ label: t('bot.act.local'), act: 'go:local' }]);
      }
      const isCafe = has(q, KW.cafe), isFood = has(q, KW.food);
      if (isCafe || isFood) {
        const items = near(LOCALS.food.filter((f) => (isCafe && !isFood ? f.type === 'cafe' : isFood && !isCafe ? f.type === 'food' : true)));
        const list = items.map(({ x, d }) => `${ptext(x).name} (${openState(x).label} · ${t('bot.walkMin', { m: walkMin(d) })})`);
        return A(isCafe && !isFood ? 'cafe' : 'food', { list: join(list) }, items.slice(0, 2).map(({ x }) => ({ label: `${x.emoji} ${ptext(x).name}`, act: `place:food:${x.id}` })));
      }
      if (has(q, KW.hidden)) return A('hidden', { n: Hidden.count(), total: Hidden.total(), hints: join(Hidden.list().map((h) => Hidden.isFound(h.id) ? `✓ ${Hidden.txt(h).name}` : Hidden.txt(h).hint)) },
        [{ label: t('bot.act.hidden'), act: 'go:map' }]);
      if (has(q, KW.course) || has(q, KIDS)) {
        const pick = has(q, KIDS) ? 'kids' : has(q, KW.history) ? 'history-deep' : 'haenyeo';
        const c = pick && COURSES.find((x) => x.id === pick);
        if (c) return A('course', { say: curText(c).say, title: c.title, t: fmtMin(c.minutes) }, [{ label: t('bot.act.course'), act: `course:${c.id}` }]);
        return A('courses', {}, CURATED().map((x) => ({ label: `${x.emoji} ${curText(x).chip}`, act: `course:${x.id}` })));
      }
      if (has(q, KW.photo)) return A('photo', {}, [{ label: t('bot.act.camera'), act: 'go:camera' }, { label: t('bot.act.course'), act: 'course:haenyeo' }]);
      const spot = findSpot(q);
      if (spot) return A('spot', { name: spot.name, short: spot.short }, [{ label: t('bot.act.listen'), act: `listen:${spot.id}` }, { label: t('bot.act.map'), act: `spot:${spot.id}` }]);
      if (has(q, KW.info)) return A('info', {});
      if (has(q, KW.weather)) {
        const m = Mood.get();
        return A('weather', { ed: m.edition === 'day' ? t('bot.plainDay') : `${Mood.emoji(m.edition)} ${t('mood.ed.' + m.edition)}`, temp: m.temp != null ? ` · ${m.temp}°C` : '', line: m.edition === 'day' ? '' : t('mood.say.' + m.edition) });
      }
      if (has(q, KW.stamp)) return A('stamp', { n: StampTour.count(), total: StampTour.total(), p: Points.fmt(Points.total()) }, [{ label: t('bot.act.stamps'), act: 'go:stamps' }]);
      if (has(q, KW.quiz)) return A('quiz', { n: Quiz.solved(), total: Quiz.total() }, Quiz.nextOpen() ? [{ label: t('bot.act.quiz'), act: 'quiz' }] : []);
      if (has(q, KW.history)) return A('history', {}, [{ label: t('bot.act.listen'), act: 'listen:museum' }]);
      if (has(q, KW.thanks)) return A('thanks');
      if (has(q, KW.greet)) return A('greet');
      return A('fallback');
    }

    // ── 화면 ──
    const fab = document.createElement('button');
    fab.className = 'chat-fab'; fab.type = 'button';
    const drawer = document.createElement('div');
    drawer.className = 'chat'; drawer.hidden = true;
    drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-modal', 'true'); drawer.setAttribute('aria-labelledby', 'chatTitle');
    document.body.append(fab, drawer);
    const FAQ = ['sumbi', 'toilet', 'stroller', 'homes', 'hidden'];

    function drawFab() {
      fab.setAttribute('aria-label', t('bot.open'));
      fab.innerHTML = `<span class="cf-face">${guideSprite('welcome', { props: false })}</span><span class="cf-q" aria-hidden="true">?</span>`;
    }
    function bubble(m) {
      if (m.from === 'me') return `<li class="me"><p>${esc(m.text)}</p></li>`;
      return `<li class="bot"><span class="cb-face" aria-hidden="true">${guideSprite('explain', { props: false })}</span>
        <div><p>${esc(m.text)}<button class="say-btn cb-say" data-chat-say="${msgs.indexOf(m)}" aria-label="${esc(t('voice.listen'))}">${ICON.wave}</button></p>
        ${m.acts && m.acts.length ? `<div class="cb-acts">${m.acts.map((a) => `<button data-chat-act="${esc(a.act)}">${esc(a.label)}</button>`).join('')}</div>` : ''}</div></li>`;
    }
    function drawDrawer() {
      drawer.innerHTML = `
        <div class="ch-backdrop" data-chat="close"></div>
        <section class="ch-panel">
          <header class="ch-head">
            <span class="ch-face" aria-hidden="true">${guideSprite('welcome', { props: false })}</span>
            <div><strong id="chatTitle">${esc(t('bot.title'))}</strong><small>${esc(t('bot.sub'))}</small></div>
            <button class="icon-btn round" data-chat="close" aria-label="${esc(t('bot.close'))}">${ICON.close}</button>
          </header>
          <ol class="ch-msgs" aria-live="polite">${msgs.map(bubble).join('')}</ol>
          <div class="ch-faq">${FAQ.map((k) => `<button data-chat-q="${esc(t('bot.faq.' + k))}">${esc(t('bot.faq.' + k))}</button>`).join('')}</div>
          <form class="ch-input">
            <input type="text" name="q" autocomplete="off" placeholder="${esc(t('bot.placeholder'))}" aria-label="${esc(t('bot.placeholder'))}" />
            <button class="btn primary" type="submit" aria-label="${esc(t('bot.send'))}">${ICON.arrow}</button>
          </form>
          <p class="ch-note">${esc(t('bot.note'))}</p>
        </section>`;
      const list = drawer.querySelector('.ch-msgs');
      list.scrollTop = list.scrollHeight;
    }
    function open() {
      if (!msgs.length) msgs.push({ from: 'bot', ...answer('안녕') });
      drawer.hidden = false; document.body.classList.add('chat-open');
      drawDrawer();
      drawer.querySelector('.ch-input input').focus();
    }
    function close() { drawer.hidden = true; document.body.classList.remove('chat-open'); }
    function ask(text) {
      text = text.trim();
      if (!text) return;
      msgs.push({ from: 'me', text });
      drawDrawer();
      // 해설사가 답을 쓰는 중… (잠깐 뜸 들였다가)
      const list = drawer.querySelector('.ch-msgs');
      list.insertAdjacentHTML('beforeend', `<li class="bot typing"><span class="cb-face" aria-hidden="true">${guideSprite('explain', { props: false })}</span><div><p><i></i><i></i><i></i><span class="sr">${esc(t('bot.typing'))}</span></p></div></li>`);
      list.scrollTop = list.scrollHeight;
      setTimeout(() => {
        const a = answer(text);
        msgs.push({ from: 'bot', ...a });
        if (!drawer.hidden) { drawDrawer(); drawer.querySelector('.ch-input input').focus(); }
        Narrator.say(a.text);
      }, 650 + Math.min(900, text.length * 25));
    }
    function act(a) {
      const [kind, x, y] = a.split(':');
      close();
      if (kind === 'place') focusPlace(x, y);
      else if (kind === 'course') { mapCourse = x; mapSelected = null; mapCategory = 'all'; if (currentId() === 'map') render(); else navigate('map'); const c = COURSES.find((cc) => cc.id === x); if (c) Narrator.say(courseSpeech(c)); }
      else if (kind === 'listen') { const s = spotById(x); if (s) Narrator.play(s); }
      else if (kind === 'spot') { mapSelected = x; mapCategory = 'all'; mapFocus = true; mapCourse = null; if (currentId() === 'map') render(); else navigate('map'); }
      else if (kind === 'go') navigate(x);
      else if (kind === 'quiz') { const q = Quiz.nextOpen(); if (q) Quiz.open(q.id); }
    }
    fab.addEventListener('click', open);
    drawer.addEventListener('click', (e) => {
      const b = e.target.closest('[data-chat],[data-chat-q],[data-chat-act],[data-chat-say]');
      if (!b) return;
      if (b.dataset.chat === 'close') close();
      else if (b.dataset.chatQ) ask(b.dataset.chatQ);
      else if (b.dataset.chatAct) act(b.dataset.chatAct);
      else if (b.dataset.chatSay) { const m = msgs[Number(b.dataset.chatSay)]; if (m) Narrator.say(m.text, { force: true }); }
    });
    drawer.addEventListener('submit', (e) => { e.preventDefault(); const inp = drawer.querySelector('.ch-input input'); ask(inp.value); inp.value = ''; });
    drawer.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    // 화면을 그릴 때마다: 언어·꾸미기가 바뀌었을 수 있으니 얼굴 다시 그림 (채팅 창이 열려 있으면 창도)
    function refresh() { drawFab(); if (!drawer.hidden) drawDrawer(); }
    return { refresh, open, close, ask, answer };
  })();

  // ── 나만의 숨비소리길 디지털 여권: 명예 해녀증 & 여행 일기 카드 ──
  // · 스탬프 투어나 코스를 완주하면 만들 수 있음 (스탬프북 · 완주 화면의 버튼)
  // · 오늘 다녀온 곳(스탬프) · 퀴즈 점수 · 마지막으로 찍은 '해설사랑 한 컷' 사진(없으면 기본 캐릭터 그림)
  //   · 지금 입은 해설사 모습(꾸미기 + 날씨 소품)을 캔버스 한 장으로 그림 → 저장 / 공유(지원 안 되면 공유 시뮬레이션)
  // · 기념용 카드 (공식 신분증 아님 — 카드에도 적어 둠)
  function svgToImage(sv) {
    return new Promise((res) => {
      const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(sv)], { type: 'image/svg+xml' }));
      const im = new Image();
      im.onload = () => { URL.revokeObjectURL(url); res(im); };
      im.onerror = () => { URL.revokeObjectURL(url); res(null); };
      im.src = url;
    });
  }
  const loadImg = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  // 해설사(꾸미기 아이템 + 날씨 소품까지)를 캔버스 한 장으로 — 화면 밖에 잠깐 그려 놓고 위치를 재서 옮겨 그림
  async function guideCanvas(pose, h) {
    const holder = document.createElement('div');
    holder.className = 'freeze';
    holder.style.cssText = 'position:fixed;left:-4000px;top:0;pointer-events:none;';
    holder.innerHTML = guideSprite(pose);
    document.body.appendChild(holder);
    const sp = holder.querySelector('.g-sprite');
    sp.style.height = h + 'px';
    const im = sp.querySelector('img');
    if (!im.complete) await new Promise((r) => { im.onload = r; im.onerror = r; });
    const r = sp.getBoundingClientRect(), svgs = [...sp.querySelectorAll('.gp svg')];
    let x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom;
    svgs.forEach((s) => { const b = s.getBoundingClientRect(); x0 = Math.min(x0, b.left); y0 = Math.min(y0, b.top); x1 = Math.max(x1, b.right); y1 = Math.max(y1, b.bottom); });
    const c = document.createElement('canvas');
    c.width = Math.ceil(x1 - x0); c.height = Math.ceil(y1 - y0);
    const ctx = c.getContext('2d');
    ctx.drawImage(im, r.left - x0, r.top - y0, r.width, r.height);
    for (const s of svgs) { const b = s.getBoundingClientRect(); const pic = await svgToImage(s); if (pic) ctx.drawImage(pic, b.left - x0, b.top - y0, b.width, b.height); }
    holder.remove();
    return c;
  }
  // 마지막으로 찍은 사진을 작게 줄여 이 기기에 저장 (localStorage 용량 아끼려고 폭 720px JPEG)
  async function saveLastPhoto(blob) {
    try {
      const url = URL.createObjectURL(blob);
      const im = await loadImg(url);
      URL.revokeObjectURL(url);
      if (!im) return;
      const k = Math.min(1, 720 / im.naturalWidth), c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      localStorage.setItem('lastPhoto', c.toDataURL('image/jpeg', 0.8));
    } catch (e) { /* 저장 공간이 모자라면 그냥 기본 그림을 씀 */ }
  }

  const Passport = (() => {
    const eligible = () => StampTour.complete() || COURSES.some((c) => getProgress(c.id) >= courseStops(c).length);
    function residentNo() {
      let n = null;
      try { n = localStorage.getItem('residentNo'); } catch (e) {}
      if (!n) { n = `SU-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`; try { localStorage.setItem('residentNo', n); } catch (e) {} }
      return n;
    }
    // 오늘 다녀온 곳: 오늘 받은 스탬프 + 오늘 완주한 코스의 장소 (오늘 기록이 없으면 지금까지 전부)
    function visitedToday() {
      const today = new Date().toDateString();
      const all = StampTour.visited();
      const todays = all.filter((v) => new Date(v.at).toDateString() === today).map((v) => v.s);
      const courseSpots = COURSES.filter((c) => getProgress(c.id) >= courseStops(c).length).flatMap(courseStops);
      const uniq = (arr) => arr.filter((s, i) => arr.findIndex((x) => x.id === s.id) === i);
      const list = uniq([...todays, ...courseSpots]);
      return list.length ? list : uniq(all.map((v) => v.s));
    }
    const dateStr = () => new Intl.DateTimeFormat(curLang().tts, { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date());
    const font = (px, jua = true) => `${px}px ${jua ? 'Jua, ' : ''}'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif`;
    function rr(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
    function cover(ctx, im, x, y, w, h) {
      const sw = im.naturalWidth || im.width, sh = im.naturalHeight || im.height, k = Math.max(w / sw, h / sh);
      const dw = sw * k, dh = sh * k;
      ctx.save(); rr(ctx, x, y, w, h, 14); ctx.clip();
      ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      ctx.restore();
    }
    // 사진: 마지막으로 찍은 '해설사랑 한 컷', 없으면 숨비 가이드 + 돌멩이 친구 기본 그림
    async function photo(ctx, x, y, w, h) {
      let src = null;
      try { src = localStorage.getItem('lastPhoto'); } catch (e) {}
      const im = src && (await loadImg(src));
      if (im) { cover(ctx, im, x, y, w, h); return; }
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, '#fff1d6'); g.addColorStop(1, '#efe2ff');
      ctx.save(); rr(ctx, x, y, w, h, 14); ctx.fillStyle = g; ctx.fill(); ctx.clip();
      const gc = await guideCanvas('welcome', Math.round(h * 0.82));
      ctx.drawImage(gc, x + w * 0.42 - gc.width / 2, y + h - gc.height - h * 0.02);
      const dol = await guideCanvas('dol-hug', Math.round(h * 0.34));
      ctx.drawImage(dol, x + w * 0.84 - dol.width / 2, y + h - dol.height - h * 0.04);
      ctx.restore();
    }
    // 붉은 도장 (명소 이름)
    function seal(ctx, cx, cy, r, text, rot = -0.15) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
      ctx.strokeStyle = '#c8323a'; ctx.fillStyle = '#c8323a'; ctx.globalAlpha = 0.88;
      ctx.lineWidth = r * 0.09; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
      ctx.lineWidth = r * 0.03; ctx.beginPath(); ctx.arc(0, 0, r * 0.84, 0, 7); ctx.stroke();
      const s = [...text].slice(0, 6).join('');
      ctx.font = font(Math.round(r * (s.length > 4 ? 0.34 : 0.44))); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(s, 0, 0);
      ctx.restore();
    }
    // ── 1) 명예 주민증 (가로 카드) ──
    async function residentCard() {
      const W = 1000, H = 640, c = document.createElement('canvas');
      c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      ctx.save(); rr(ctx, 0, 0, W, H, 36); ctx.clip();
      const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#fff9ec'); bg.addColorStop(1, '#f8ead0');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(160,120,60,.08)'; ctx.lineWidth = 2;
      for (let y = 130; y < H; y += 26) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      const band = ctx.createLinearGradient(0, 0, W, 0); band.addColorStop(0, '#6b3fc4'); band.addColorStop(1, '#c065f5');
      ctx.fillStyle = band; ctx.fillRect(0, 0, W, 112);
      ctx.fillStyle = '#fff'; ctx.font = font(42); ctx.textBaseline = 'middle'; ctx.fillText(`✦ ${t('pp.idTitle')}`, 40, 50);
      ctx.font = font(15, false); ctx.globalAlpha = 0.85; ctx.fillText('HONORARY HAENYEO · SUMBISORI TRAIL · JEJU', 42, 90); ctx.globalAlpha = 1;
      // 사진 (흰 테두리)
      ctx.fillStyle = '#fff'; rr(ctx, 34, 140, 272, 342, 22); ctx.fill();
      await photo(ctx, 40, 146, 260, 330);
      // 정보 칸
      const rows = [
        [t('pp.no'), residentNo()],
        [t('pp.issued'), dateStr()],
        [t('pp.stamps'), `${StampTour.count()} / ${StampTour.total()}`],
        [t('pp.quiz'), t('pp.quizVal', { a: Quiz.correct(), b: Quiz.total() })],
        [t('pp.hidden'), `${Hidden.count()} / ${Hidden.total()}`],
        [t('pp.points'), `⭐ ${Points.fmt(Points.total())}`],
      ];
      rows.forEach(([k, v], i) => {
        const y = 164 + i * 60;
        ctx.fillStyle = '#9a8566'; ctx.font = font(17, false); ctx.textBaseline = 'top'; ctx.fillText(k, 336, y);
        ctx.fillStyle = '#3b2a1c'; ctx.font = font(29); ctx.fillText(v, 336, y + 22);
      });
      // 지금 모습의 해설사 + 도장
      const gc = await guideCanvas('welcome', 330);
      ctx.drawImage(gc, W - gc.width - 24, H - gc.height - 26);
      seal(ctx, 700, 540, 54, t('pp.seal'), -0.2);
      ctx.fillStyle = '#a08f72'; ctx.font = font(15, false); ctx.textBaseline = 'alphabetic';
      ctx.fillText(t('pp.disclaimer'), 40, H - 26);
      ctx.restore();
      return c;
    }
    // ── 2) 여행 일기 카드 (인스타그램 스토리 9:16) ──
    async function diaryCard() {
      const W = 1080, H = 1920, c = document.createElement('canvas');
      c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const m = window.Mood ? Mood.get() : { time: 'day', weather: 'clear', edition: 'day' };
      const dark = m.time === 'night';
      const [c1, c2] = dark ? ['#1d2350', '#4b2c6f'] : m.time === 'sunset' ? ['#ffd2a8', '#f58aa0'] : m.weather === 'rain' ? ['#e3ebf5', '#c9d6e6'] : ['#fff4dc', '#ffe0ec'];
      const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, c1); bg.addColorStop(1, c2);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      const ink = dark ? '#fff6e0' : '#3b2a1c', sub = dark ? 'rgba(255,246,224,.75)' : '#8a6a4a';
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = ink; ctx.font = font(84); ctx.fillText(t('pp.diaryTitle'), W / 2, 170);
      ctx.fillStyle = sub; ctx.font = font(36, false);
      ctx.fillText(`${dateStr()}${m.edition !== 'day' ? ` · ${Mood.emoji(m.edition)} ${t('mood.ed.' + m.edition)}` : ''}`, W / 2, 232);
      // 폴라로이드 사진
      ctx.save(); ctx.translate(W / 2, 760); ctx.rotate(-0.035);
      ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
      ctx.fillStyle = '#fff'; rr(ctx, -430, -470, 860, 980, 20); ctx.fill();
      ctx.shadowColor = 'transparent';
      await photo(ctx, -400, -440, 800, 800);
      ctx.fillStyle = '#5a4325'; ctx.font = font(40); ctx.fillText(`✦ ${t('cam.stamp')}`, 0, 440);
      ctx.restore();
      // 오늘 다녀온 곳 (도장)
      const list = visitedToday();
      ctx.textAlign = 'left'; ctx.fillStyle = ink; ctx.font = font(44); ctx.fillText(t('pp.visited'), 80, 1350);
      if (!list.length) { ctx.fillStyle = sub; ctx.font = font(32, false); ctx.fillText(t('pp.none'), 80, 1420); }
      list.slice(0, 6).forEach((s, i) => {
        const cx = 160 + (i % 3) * 180, cy = 1460 + Math.floor(i / 3) * 190;
        ctx.fillStyle = dark ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.arc(cx, cy, 78, 0, 7); ctx.fill();
        seal(ctx, cx, cy, 66, shortName(s), (i % 2 ? 0.14 : -0.16));
      });
      // 점수 알약
      const pills = [`🏅 ${StampTour.count()}/${StampTour.total()}`, `🔎 ${Quiz.correct()}/${Quiz.total()}`, `⭐ ${Points.fmt(Points.total())}`];
      ctx.font = font(36);
      let px = 80;
      pills.forEach((p) => {
        const w = ctx.measureText(p).width + 56;
        ctx.fillStyle = dark ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.8)'; rr(ctx, px, 1790 - 48, w, 66, 33); ctx.fill();
        ctx.fillStyle = ink; ctx.fillText(p, px + 28, 1790);
        px += w + 16;
      });
      // 해설사 (지금 모습) + 말풍선
      const gc = await guideCanvas('point', 520);
      ctx.drawImage(gc, W - gc.width - 30, 1840 - gc.height);
      const bub = t('pp.bye');
      ctx.font = font(40); const bw = ctx.measureText(bub).width + 60;
      ctx.fillStyle = '#fff'; rr(ctx, W - bw - 300, 1290, bw, 84, 42); ctx.fill();
      ctx.fillStyle = '#3b2a1c'; ctx.fillText(bub, W - bw - 270, 1346);
      ctx.fillStyle = sub; ctx.font = font(30, false); ctx.textAlign = 'center';
      ctx.fillText(t('pp.tags'), W / 2, 1890);
      return c;
    }
    const toBlob = (c) => new Promise((r) => c.toBlob(r, 'image/png'));
    let made = {}, tab = 'id';
    async function open() {
      if (!eligible()) { toast(t('pp.locked')); return; }
      document.querySelectorAll('.pp-modal').forEach((x) => x.remove());
      const el = document.createElement('div');
      el.className = 'pp-modal';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'ppTitle');
      el.innerHTML = `
        <div class="pp-card">
          <header><strong id="ppTitle">🪪 ${esc(t('pp.title'))}</strong><button class="icon-btn round" data-pp="close" aria-label="${esc(t('pp.close'))}">${ICON.close}</button></header>
          <div class="pp-tabs" role="tablist">
            <button role="tab" data-pp="tab-id" aria-selected="true">${esc(t('pp.tabId'))}</button>
            <button role="tab" data-pp="tab-diary" aria-selected="false">${esc(t('pp.tabDiary'))}</button>
          </div>
          <div class="pp-preview"><div class="pp-loading">${guideSprite('explain', { props: false })}<span>${esc(t('pp.making'))}</span></div></div>
          <div class="pp-actions">
            <button class="btn" data-pp="save" disabled>${ICON.download}${esc(t('cam.save'))}</button>
            <button class="btn primary" data-pp="share" disabled>${ICON.share}${esc(t('cam.share'))}</button>
          </div>
          <p class="pp-note">${esc(t('pp.disclaimer'))}</p>
        </div>`;
      document.body.appendChild(el);
      tab = 'id';
      const show = () => {
        const m = made[tab];
        el.querySelectorAll('[data-pp^="tab-"]').forEach((b) => b.setAttribute('aria-selected', b.dataset.pp === 'tab-' + tab));
        el.querySelector('.pp-preview').innerHTML = m ? `<img class="pp-img ${tab}" src="${m.url}" alt="${esc(t(tab === 'id' ? 'pp.tabId' : 'pp.tabDiary'))}" />` : el.querySelector('.pp-preview').innerHTML;
        el.querySelectorAll('[data-pp="save"],[data-pp="share"]').forEach((b) => { b.disabled = !m; });
      };
      el.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-pp]');
        if (!b) { if (e.target === el) el.remove(); return; }
        const a = b.dataset.pp;
        if (a === 'close') el.remove();
        if (a === 'tab-id' || a === 'tab-diary') { tab = a.slice(4); show(); }
        if (a === 'save' && made[tab]) {
          const link = document.createElement('a');
          link.href = made[tab].url; link.download = `sumbisori-${tab === 'id' ? 'resident' : 'diary'}-${new Date().toISOString().slice(0, 10)}.png`;
          document.body.appendChild(link); link.click(); link.remove();
          toast(t('cam.saved'));
        }
        if (a === 'share' && made[tab]) {
          const file = new File([made[tab].blob], `sumbisori-${tab}.png`, { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], text: t('cam.shareText', { ed: '' }) }).catch(() => {});
          else simulateShare(el);
        }
      });
      // 두 장 모두 만들어 둠 (주민증 먼저 보여 줌)
      for (const [k, fn] of [['id', residentCard], ['diary', diaryCard]]) {
        if (made[k]) URL.revokeObjectURL(made[k].url);
        const blob = await toBlob(await fn());
        made[k] = { blob, url: URL.createObjectURL(blob) };
        if (k === tab || !document.body.contains(el)) show();
      }
      show();
      Narrator.say(t('pp.done'));
    }
    // 공유를 지원하지 않는 기기: 공유 화면 미리보기 (실제로 보내지는 않음)
    function simulateShare(host) {
      const sheet = document.createElement('div');
      sheet.className = 'pp-share';
      sheet.innerHTML = `<div class="ps-panel" role="dialog" aria-label="${esc(t('pp.simTitle'))}">
        <strong>${esc(t('pp.simTitle'))}</strong><small>${esc(t('pp.simNote'))}</small>
        <div class="ps-apps">${['story', 'chat', 'message', 'album'].map((k) => `<button data-ps="${k}"><span aria-hidden="true">${{ story: '📸', chat: '💬', message: '✉️', album: '🖼️' }[k]}</span>${esc(t('pp.app.' + k))}</button>`).join('')}</div>
        <button class="btn" data-ps="cancel">${esc(t('cp.cancel'))}</button></div>`;
      host.appendChild(sheet);
      sheet.addEventListener('click', (e) => {
        const b = e.target.closest('[data-ps]');
        if (!b && e.target !== sheet) return;
        sheet.remove();
        if (b && b.dataset.ps !== 'cancel') toast(t('pp.simDone', { app: t('pp.app.' + b.dataset.ps) }));
      });
    }
    // 스탬프북·완주 화면에 넣는 버튼
    const button = () => `<button class="passport-btn${eligible() ? '' : ' locked'}" data-action="passport">
        <span class="pb-ico" aria-hidden="true">🪪</span>
        <span><strong>${esc(t('pp.btn'))}</strong><small>${esc(eligible() ? t('pp.btnSub') : t('pp.locked'))}</small></span>${ICON.chev}</button>`;
    return { open, button, eligible };
  })();

  // ── 체험 & 로컬 맛집 화면 (#/local) ──
  // · 전통 체험: 오늘 시간표(지난 회차는 '마감', 1시간 안이면 '곧 시작') · 소요 시간 · 예약/현장 접수 배지
  // · 맛집·카페: 대표 메뉴 · 마을 중심(또는 내 위치)에서 걷는 거리 · 영업 상태 (영업 중/곧 마감/오픈 전/영업 종료/휴무)
  // · 편의시설: 화장실 · 주차장(예상 혼잡도) · 무장애 길  → 카드를 누르면 지도에서 그곳 + 길찾기 안내
  let localTab = 'exp';
  function openState(it) {
    const n = kstNow(), now = n.h * 60 + n.m;
    if ((it.closed || []).includes(n.day)) return { k: 'off', label: t('op.off') };
    const [o, c] = it.hours.map(toMin);
    if (now < o) return { k: 'before', label: t('op.before', { t: it.hours[0] }) };
    if (now >= c) return { k: 'closed', label: t('op.closed') };
    if (c - now <= 30) return { k: 'closing', label: t('op.closing') };
    return { k: 'open', label: t('op.open') };
  }
  function slotState(it, s) {
    const n = kstNow(), now = n.h * 60 + n.m, st = toMin(s);
    if (now >= st) return 'done';
    if (st - now <= 60) return 'soon';
    return 'open';
  }
  function walkFrom(p) {
    const from = herePos && meters(herePos, VILLAGE.center) < 1500 ? herePos : (VILLAGE.origin || VILLAGE.center);
    const d = meters(from, p);
    return t('lc.walk', { m: Math.max(1, Math.round((d * 1.3) / 67)), d: fmtM(d * 1.3) });
  }
  function localScreen() {
    const n = kstNow(), dayName = t('day.' + n.day);
    const card = (kind, it, inner) => `<button class="lc-card" data-action="place" data-kind="${kind}" data-id="${it.id}">${inner}<span class="lc-go" aria-hidden="true">${ICON.chev}</span></button>`;
    let list = '';
    if (localTab === 'exp') {
      list = LOCALS.experiences.map((it) => {
        const T = ptext(it), off = (it.closed || []).includes(n.day);
        return card('exp', it, `
          <span class="lc-emoji" aria-hidden="true">${it.emoji}</span>
          <span class="lc-main">
            <span class="lc-badges"><span class="bdg book-${it.booking}">${esc(t('bk.' + it.booking))}</span><span class="bdg sample">${esc(t('lc.sample'))}</span></span>
            <strong>${esc(T.name)}</strong><span class="lc-desc">${esc(T.desc)}</span>
            <span class="lc-meta">⏱ ${esc(t('lc.dur', { n: it.duration }))} · ${esc(walkFrom(it))}</span>
            <span class="lc-slots">${off ? `<span class="slot off">${esc(t('sl.closedToday'))}</span>`
              : it.slots.map((s) => { const st = slotState(it, s); return `<span class="slot ${st}">${s}<small>${esc(t('sl.' + st))}</small></span>`; }).join('')}</span>
          </span>`);
      }).join('');
    } else if (localTab === 'story') {
      // 마을 삼춘의 이야기: 무형문화재·생활의 지혜 인터뷰 카드 (어르신 목소리로 들려줌)
      list = `<p class="sc-note">🎙️ ${esc(t('sc.note'))}</p>` + (window.SAMCHUN || []).map((it) => {
        const T = ptext(it), playing = Narrator.spotId === 'samchun-' + it.id && Narrator.state === 'playing';
        return `
          <article class="sc-card">
            <div class="sc-top">
              <span class="sc-avatar" aria-hidden="true">${it.emoji}<i>${it.tagKind === 'heritage' ? '👵' : it.id === 'minyo' || it.id === 'choga' ? '👴' : '👵'}</i></span>
              <div><span class="bdg ${it.tagKind === 'heritage' ? 'book-both' : 'kind'}">${esc(T.tag)}</span><strong>${esc(T.name)}</strong></div>
            </div>
            <blockquote>“${esc(T.quote)}”</blockquote>
            <details><summary>${esc(t('sc.read'))}</summary><p>${esc(T.story)}</p></details>
            <button class="btn listen sc-play${playing ? ' is-playing' : ''}" data-action="samchun" data-id="${it.id}">${ICON.wave}<span class="lbl" data-base="${esc(t('sc.listen'))}">${esc(t(playing ? 'listen.pause' : 'sc.listen'))}</span></button>
          </article>`;
      }).join('');
    } else if (localTab === 'food') {
      list = LOCALS.food.map((it) => {
        const T = ptext(it), o = openState(it);
        return card('food', it, `
          <span class="lc-emoji" aria-hidden="true">${it.emoji}</span>
          <span class="lc-main">
            <span class="lc-badges"><span class="bdg op-${o.k}">${esc(o.label)}</span><span class="bdg kind">${esc(t('lc.kind.' + it.type))}</span><span class="bdg sample">${esc(t('lc.sample'))}</span></span>
            <strong>${esc(T.name)}</strong>
            <span class="lc-desc"><b>${esc(t('lc.menu'))}</b> ${esc(T.menu)}</span>
            <span class="lc-meta">🚶 ${esc(walkFrom(it))} · 🕐 ${it.hours.join('–')}</span>
          </span>`);
      }).join('');
    } else {
      const sec = (title, html) => `<h3 class="lc-sec">${esc(title)}</h3>${html}`;
      list = sec(t('lc.kind.parking'), FAC.parking.map((it) => { const lv = parkingLevel(it); return card('parking', it, `
          <span class="lc-emoji p" aria-hidden="true">P</span>
          <span class="lc-main">
            <span class="lc-badges"><span class="bdg cong c-${lv}">${esc(t('cg.est'))} · ${esc(t('cg.' + lv))}</span><span class="bdg sample">${esc(t('lc.sample'))}</span></span>
            <strong>${esc(ptext(it))}</strong><span class="lc-meta">🚶 ${esc(walkFrom(it))}</span>
          </span>`); }).join('') + `<p class="lc-note">${esc(t('ly.estimated', { t: kstClock() }))}</p>`)
        + sec(t('lc.kind.toilet'), FAC.toilets.map((it) => card('toilet', it, `
          <span class="lc-emoji" aria-hidden="true">🚻</span>
          <span class="lc-main">
            <span class="lc-badges">${it.access ? `<span class="bdg ok">♿ ${esc(t('lc.wcAccess'))}</span>` : ''}<span class="bdg sample">${esc(t('lc.sample'))}</span></span>
            <strong>${esc(ptext(it))}</strong><span class="lc-meta">🚶 ${esc(walkFrom(it))}</span>
          </span>`)).join(''))
        + sec(t('lc.kind.access'), FAC.paths.map((it) => { const len = it.pts.reduce((s, p, i) => (i ? s + meters({ lat: p[0], lng: p[1] }, { lat: it.pts[i - 1][0], lng: it.pts[i - 1][1] }) : 0), 0); return card('access', it, `
          <span class="lc-emoji" aria-hidden="true">♿</span>
          <span class="lc-main">
            <span class="lc-badges"><span class="bdg ok">${esc(t('lc.flat'))}</span><span class="bdg sample">${esc(t('lc.sample'))}</span></span>
            <strong>${esc(ptext(it))}</strong><span class="lc-meta">${esc(t('lc.len', { d: fmtM(len) }))}</span>
          </span>`); }).join(''))
        + sec(t('lc.info'), (window.INFO || []).map((x) => `<div class="lc-info"><strong>${esc(x.title)}</strong><p>${esc(x.body)}</p></div>`).join(''));
    }
    return `
      <div class="screen local">
        <header class="page-head">
          <h2>${esc(t('lc.title'))}</h2>
          ${Points.chip()}
          ${langBtn()}
        </header>
        <div class="lc-seg" role="tablist">
          ${['exp', 'story', 'food', 'fac'].map((k) => `<button role="tab" aria-selected="${k === localTab}" data-action="lc-tab" data-id="${k}">${esc(t('lc.tab.' + k))}</button>`).join('')}
        </div>
        <div class="body">
          <p class="lc-now">🕐 ${esc(t('lc.now', { d: dayName, t: kstClock() }))} · <span>${esc(t('lc.sampleNote'))}</span></p>
          ${list}
        </div>
        ${tabbar('local')}
        <span class="screen-label" style="bottom:calc(var(--safe-bottom) + var(--tabbar-h) + 14px)">11 LOCAL</span>
      </div>`;
  }

  // ── 여행자 톡 (#/talk, #/talk/<명소 id>) ──
  // 관광객끼리 경험 후기 · 궁금해요 · 꿀팁을 나누는 게시판. 글마다 관련 명소를 붙일 수 있고, 공감 · 댓글 · 신고 · 내 글 삭제.
  // ⚠️ 서버가 없어서 지금은 글·댓글·공감이 '그 기기에만' 저장됩니다 (예시 글 TALK_SAMPLES 와 섞어서 보여 줌).
  //    다른 관광객과 실제로 주고받으려면 아래 Talk 의 store 부분(load/save)만 서버(Supabase·Firebase 등) 호출로 바꾸면 됩니다.
  const TALK_SAMPLES = [
    { id: 's1', kind: 'tip', spot: 'doguritong', nick: '썰물시간체크', emoji: '🌊', ago: 95, likes: 24,
      text: '도구리통은 밀물이면 물에 잠겨서 안 보여요. 물때표 보고 썰물 시간에 맞춰 가세요! 박물관에서 거꾸로 돌면 마지막이 아니라 처음에 볼 수 있어요.',
      replies: [{ nick: '제주첫여행', text: '덕분에 물통 두 개 다 봤어요! 감사해요', ago: 40 }] },
    { id: 's2', kind: 'ask', spot: 'museum', nick: '혼자여행중', emoji: '🎒', ago: 180, likes: 6,
      text: '월요일에 가려는데 박물관 문 닫아도 길은 걸을 수 있나요?',
      replies: [{ nick: '하도주민', text: '길은 언제든 걸을 수 있어요. 박물관만 월요일 휴관이라 전시는 다른 날 보셔야 해요.', ago: 150 }] },
    { id: 's3', kind: 'story', spot: 'mojindari', nick: 'Hannah', emoji: '🌿', ago: 60 * 26, likes: 31,
      text: 'Listened to the audio guide at the bulteok in English, then heard a real sumbisori from the water a few minutes later. Goosebumps.',
      replies: [] },
    { id: 's4', kind: 'ask', spot: null, nick: '유모차부대', emoji: '👶', ago: 60 * 30, likes: 9,
      text: '유모차로 전체 코스 가능한가요? 밭담길이 걱정돼요.',
      replies: [{ nick: '두아이아빠', text: '밭담길은 흙길이라 힘들어요. 박물관~도구리통 해안길만 다녀오는 걸 추천해요.', ago: 60 * 28 }] },
    { id: 's5', kind: 'story', spot: 'byeolbangjin', nick: 'みか', emoji: '📷', ago: 60 * 50, likes: 18,
      text: '別防鎮の城壁から見る海がきれいでした。解説士キャラと「一緒に一枚」も撮れました☀️',
      replies: [] },
    { id: 's6', kind: 'tip', spot: 'talui', nick: '조용히걷기', emoji: '🤫', ago: 60 * 72, likes: 42,
      text: '불턱이랑 탈의장은 해녀 삼춘들 일터예요. 물질 끝나고 쉬실 때 카메라 들이밀지 말고, 찍고 싶으면 꼭 먼저 여쭤봐요 🙏',
      replies: [] },
  ];
  const Talk = (() => {
    const KEY = 'talk';
    // 이 기기의 기록: 내가 쓴 글 · 댓글 · 공감 · 신고로 숨긴 글 · 닉네임
    const blank = () => ({ posts: [], replies: {}, liked: {}, hidden: {}, nick: '' });
    const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && Array.isArray(v.posts)) return Object.assign(blank(), v); } catch (e) {} return blank(); };
    let st = load();
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
    const MAX = 300, MAX_REPLY = 150;
    const now = Date.now();
    const seed = TALK_SAMPLES.map((p) => ({ ...p, ts: now - p.ago * 60000, sample: true,
      replies: p.replies.map((r) => ({ ...r, ts: now - r.ago * 60000, sample: true })) }));
    function all() {
      const mine = st.posts.map((p) => ({ ...p, mine: true, likes: 0, replies: [] }));
      return [...mine, ...seed]
        .filter((p) => !st.hidden[p.id])
        .map((p) => ({ ...p, liked: !!st.liked[p.id], likeCount: p.likes + (st.liked[p.id] ? 1 : 0), replies: [...p.replies, ...(st.replies[p.id] || [])] }))
        .sort((a, b) => b.ts - a.ts);
    }
    const countFor = (spotId) => all().filter((p) => !spotId || p.spot === spotId).length;
    function nick() {
      if (!st.nick) { st.nick = t('tk.anon') + String(Math.floor(1000 + Math.random() * 9000)); save(); }
      return st.nick;
    }
    // 개인정보(전화번호·이메일)는 올리지 못하게 막음
    const hasPrivate = (s) => /\d{2,4}[-.\s]?\d{3,4}[-.\s]?\d{4}/.test(s) || /[\w.+-]+@[\w-]+\.[\w.]+/.test(s);
    function check(text, max) {
      const s = String(text || '').trim();
      if (s.length < 5) { toast(t('tk.tooShort')); return null; }
      if (hasPrivate(s)) { toast(t('tk.private')); return null; }
      return s.slice(0, max);
    }
    function add({ kind, spot, name, text }) {
      const s = check(text, MAX);
      if (!s) return false;
      const n = String(name || '').trim().slice(0, 12);
      if (n) st.nick = n;
      st.posts.push({ id: 'm' + Date.now().toString(36), kind, spot: spot || null, nick: nick(), emoji: '✏️', text: s, ts: Date.now() });
      save();
      return true;
    }
    function reply(id, text) {
      const s = check(text, MAX_REPLY);
      if (!s) return false;
      (st.replies[id] = st.replies[id] || []).push({ nick: nick(), text: s, ts: Date.now(), mine: true });
      save();
      return true;
    }
    function like(id) { if (st.liked[id]) delete st.liked[id]; else st.liked[id] = true; save(); }
    function report(id) { st.hidden[id] = true; save(); }
    function remove(id) { st.posts = st.posts.filter((p) => p.id !== id); delete st.replies[id]; save(); }
    window.addEventListener('storage', (e) => { if (e.key === KEY) { st = load(); if (currentId() === 'talk') render(); } });
    return { all, countFor, add, reply, like, report, remove, nick: () => st.nick || '', MAX, MAX_REPLY };
  })();

  let talkKind = 'all';
  let talkOpen = null; // 댓글을 펼쳐 둔 글 id (다시 그려도 펼친 채로)
  function agoText(ts) {
    const m = Math.max(0, Math.round((Date.now() - ts) / 60000));
    if (m < 1) return t('tk.ago.now');
    if (m < 60) return t('tk.ago.m', { n: m });
    if (m < 60 * 24) return t('tk.ago.h', { n: Math.floor(m / 60) });
    return t('tk.ago.d', { n: Math.floor(m / 1440) });
  }
  function talkScreen(spotId) {
    const spot = spotId && SPOTS.find((s) => s.id === spotId);
    const posts = Talk.all().filter((p) => (talkKind === 'all' || p.kind === talkKind) && (!spot || p.spot === spot.id));
    const card = (p) => {
      const ps = p.spot && SPOTS.find((s) => s.id === p.spot);
      const open = talkOpen === p.id;
      return `
        <article class="tk-card" id="tk-${p.id}">
          <div class="tk-top">
            <span class="tk-ava" aria-hidden="true">${esc(p.emoji || '🙂')}</span>
            <div class="tk-who"><strong>${esc(p.nick)}</strong><small>${esc(agoText(p.ts))}</small></div>
            <span class="lc-badges">
              <span class="bdg tk-${p.kind}">${esc(t('tk.kind.' + p.kind))}</span>
              ${p.kind === 'ask' && p.replies.length ? `<span class="bdg ok">✓ ${esc(t('tk.answered'))}</span>` : ''}
              ${p.sample ? `<span class="bdg sample">${esc(t('lc.sample'))}</span>` : ''}
              ${p.mine ? `<span class="bdg kind">${esc(t('tk.mine'))}</span>` : ''}
            </span>
          </div>
          <p class="tk-text">${esc(p.text)}</p>
          ${ps ? `<button class="tk-spot" data-go="spot/${ps.id}">📍 ${esc(shortName(ps))}</button>` : ''}
          <div class="tk-acts">
            <button data-action="tk-like" data-id="${p.id}" aria-pressed="${p.liked}">${p.liked ? '❤️' : '🤍'} ${esc(t('tk.like'))} ${p.likeCount}</button>
            <button data-action="tk-open" data-id="${p.id}" aria-expanded="${open}">💬 ${esc(t('tk.reply', { n: p.replies.length }))}</button>
            ${p.mine
              ? `<button class="tk-minor" data-action="tk-del" data-id="${p.id}">${esc(t('tk.delete'))}</button>`
              : `<button class="tk-minor" data-action="tk-report" data-id="${p.id}">${esc(t('tk.report'))}</button>`}
          </div>
          ${open ? `
          <div class="tk-replies">
            ${p.replies.map((r) => `<div class="tk-reply"><strong>${esc(r.nick)}</strong><span>${esc(r.text)}</span><small>${esc(agoText(r.ts))}</small></div>`).join('')}
            <form class="tk-rform" data-reply="${p.id}">
              <input name="text" maxlength="${Talk.MAX_REPLY}" placeholder="${esc(t('tk.replyPh'))}" aria-label="${esc(t('tk.replyPh'))}" autocomplete="off" />
              <button class="btn small primary" type="submit">${esc(t('tk.send'))}</button>
            </form>
          </div>` : ''}
        </article>`;
    };
    return `
      <div class="screen local talk">
        <header class="page-head">
          <h2>${esc(t('tk.title'))}</h2>
          ${Points.chip()}
          ${langBtn()}
        </header>
        <div class="lc-seg" role="tablist">
          ${['all', 'story', 'ask', 'tip'].map((k) => `<button role="tab" aria-selected="${k === talkKind}" data-action="tk-kind" data-id="${k}">${esc(t('tk.kind.' + k))}</button>`).join('')}
        </div>
        <div class="body">
          <p class="lc-now">💬 ${esc(t('tk.lead'))} · <span>${esc(t('tk.local'))}</span></p>
          ${spot ? `<div class="tk-filter"><span>📍 ${esc(t('tk.spotFilter', { name: shortName(spot) }))}</span><button data-go="talk">${esc(t('tk.clearSpot'))}</button></div>` : ''}
          ${posts.length ? posts.map(card).join('') : `<div class="tk-empty">${guideSprite('welcome')}<p>${esc(t('tk.empty'))}</p></div>`}
        </div>
        <button class="tk-write btn primary" data-action="tk-write" data-spot="${spot ? spot.id : ''}">✏️ ${esc(t('tk.write'))}</button>
        ${tabbar('talk')}
        <span class="screen-label" style="bottom:calc(var(--safe-bottom) + var(--tabbar-h) + 14px)">12 TALK</span>
      </div>`;
  }
  // 글쓰기 창 (화면 아래에서 올라옴)
  function openTalkForm(spotId) {
    document.querySelectorAll('.tk-sheet').forEach((x) => x.remove());
    let kind = talkKind === 'all' ? 'story' : talkKind;
    const el = document.createElement('div');
    el.className = 'lang-sheet tk-sheet';
    el.innerHTML = `
      <div class="ls-backdrop" data-tk="close"></div>
      <form class="ls-panel tk-form" role="dialog" aria-modal="true" aria-labelledby="tkTitle">
        <div class="ls-grip"></div>
        <h2 id="tkTitle">✏️ ${esc(t('tk.form.title'))}</h2>
        <p class="tk-rule">🏡 ${esc(t('tk.form.rule'))}</p>
        <fieldset class="tk-kinds"><legend>${esc(t('tk.form.kind'))}</legend>
          ${['story', 'ask', 'tip'].map((k) => `<label><input type="radio" name="kind" value="${k}" ${k === kind ? 'checked' : ''} /><span>${esc(t('tk.kind.' + k))}</span></label>`).join('')}
        </fieldset>
        <label class="tk-field"><span>${esc(t('tk.form.spot'))}</span>
          <select name="spot"><option value="">${esc(t('tk.form.noSpot'))}</option>
            ${SPOTS.map((s) => `<option value="${s.id}" ${s.id === spotId ? 'selected' : ''}>${esc(shortName(s))}</option>`).join('')}
          </select></label>
        <label class="tk-field"><span>${esc(t('tk.form.nick'))}</span>
          <input name="name" maxlength="12" value="${esc(Talk.nick())}" placeholder="${esc(t('tk.anon'))}" autocomplete="off" /></label>
        <label class="tk-field"><span>${esc(t('tk.form.text'))} <small class="tk-count">0/${Talk.MAX}</small></span>
          <textarea name="text" rows="5" maxlength="${Talk.MAX}" placeholder="${esc(t('tk.form.ph.' + kind))}"></textarea></label>
        <div class="tk-btns">
          <button type="button" class="btn small" data-tk="close">${esc(t('tk.form.cancel'))}</button>
          <button type="submit" class="btn small primary">${esc(t('tk.form.submit'))}</button>
        </div>
      </form>`;
    document.body.appendChild(el);
    const form = el.querySelector('form'), ta = form.elements.text, cnt = el.querySelector('.tk-count');
    const close = () => el.remove();
    el.addEventListener('click', (e) => { if (e.target.closest('[data-tk="close"]')) close(); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    form.addEventListener('change', (e) => {
      if (e.target.name === 'kind') { kind = e.target.value; ta.placeholder = t('tk.form.ph.' + kind); }
    });
    ta.addEventListener('input', () => { cnt.textContent = `${ta.value.length}/${Talk.MAX}`; });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = form.elements;
      if (!Talk.add({ kind: f.kind.value, spot: f.spot.value, name: f.name.value, text: ta.value })) return;
      close();
      talkKind = 'all';
      render();
      toast(t('tk.posted'));
    });
    ta.focus();
  }
  function talkAction(name, el) {
    const id = el.dataset.id;
    if (name === 'tk-kind') { talkKind = id; render(); return; }
    if (name === 'tk-write') { openTalkForm(el.dataset.spot); return; }
    if (name === 'tk-like') { Talk.like(id); if (navigator.vibrate && !el.matches('[aria-pressed="true"]')) navigator.vibrate(15); }
    if (name === 'tk-open') talkOpen = talkOpen === id ? null : id;
    if (name === 'tk-report') { Talk.report(id); toast(t('tk.reported')); }
    if (name === 'tk-del') { if (!confirm(t('tk.delConfirm'))) return; Talk.remove(id); toast(t('tk.deleted')); }
    const y = document.querySelector('.talk .body') && document.querySelector('.talk .body').scrollTop;
    render();
    const b = document.querySelector('.talk .body');
    if (b && y != null) b.scrollTop = y; // 보던 자리 유지
    if (name === 'tk-open' && talkOpen) { const i = document.querySelector(`#tk-${talkOpen} .tk-rform input`); if (i) i.focus({ preventScroll: true }); }
  }
  // 댓글 등록 (Enter 또는 등록 버튼)
  app.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-reply]');
    if (!f) return;
    e.preventDefault();
    if (!Talk.reply(f.dataset.reply, f.elements.text.value)) return;
    talkOpen = f.dataset.reply;
    const y = document.querySelector('.talk .body').scrollTop;
    render();
    document.querySelector('.talk .body').scrollTop = y;
    toast(t('tk.replied'));
  });

  // ── 캐릭터 꾸미기 화면 (#/closet) ──
  let closetTab = 'hat';
  function closetScreen() {
    const look = Closet.look(), prev = Closet.preview && Closet.item(Closet.preview);
    const items = Closet.ITEMS.filter((i) => i.slot === closetTab);
    const need = prev ? prev.price - Points.total() : 0;
    return `
      <div class="screen closet">
        <header class="page-head">
          <button class="icon-btn round" data-action="back" aria-label="${esc(t('spot.back'))}">${ICON.back}</button>
          <h2>${esc(t('cl.title'))}</h2>
          ${Points.chip()}
        </header>
        <div class="cl-stage">
          <div class="cl-spot" aria-hidden="true"></div>
          <div class="cl-guide${prev ? ' trying' : ''}">${guideSprite('welcome')}</div>
          <span class="cl-bubble">${esc(prev ? t('cl.sayTry') : t('cl.say'))}</span>
          <p class="cl-hint">${esc(t('cl.hint'))}</p>
        </div>
        <div class="cl-panel">
          <div class="cl-tabs" role="tablist">
            ${['hat', 'bird', 'prop'].map((s) => `<button role="tab" aria-selected="${s === closetTab}" data-action="cl-tab" data-id="${s}">${esc(t('cl.tab.' + s))}</button>`).join('')}
          </div>
          <div class="cl-grid">
            ${items.map((i) => {
              const owned = Closet.owns(i.id), on = look[i.slot] === i.id && !(prev && prev.id === i.id);
              const trying = prev && prev.id === i.id;
              return `<button class="cl-item${owned ? '' : ' locked'}${on ? ' on' : ''}${trying ? ' trying' : ''}" data-action="cl-pick" data-id="${i.id}" aria-pressed="${on}">
                <span class="cl-thumb" aria-hidden="true">${CLOSET_SVG[i.id] || ''}</span>
                <span class="cl-name">${esc(t('item.' + i.id))}</span>
                <span class="cl-state">${on ? `✓ ${esc(t('cl.on'))}` : owned ? esc(i.price ? t('cl.owned') : t('cl.free')) : `🔒 ${Points.fmt(i.price)}`}</span>
              </button>`;
            }).join('')}
          </div>
          ${prev ? `
          <div class="cl-buy">
            <div><small>${esc(t('cl.try'))}</small><strong>${esc(t('item.' + prev.id))}</strong></div>
            ${need > 0
              ? `<button class="btn" data-action="quiz-next">${esc(t('cl.short', { p: need }))} · ${esc(t('cl.toQuiz'))}</button>`
              : `<button class="btn primary" data-action="cl-buy" data-id="${prev.id}">⭐ ${esc(t('cl.unlock', { p: prev.price }))}</button>`}
          </div>` : ''}
        </div>
        <span class="screen-label">10 CLOSET</span>
      </div>`;
  }
  function closetAction(name, el) {
    const id = el.dataset.id;
    if (name === 'cl-tab') { closetTab = id; Closet.setPreview(null); render(); return; }
    if (name === 'cl-pick') {
      if (Closet.owns(id)) { Closet.equip(id); Closet.setPreview(null); }
      else Closet.setPreview(Closet.preview === id ? null : id); // 잠긴 건 미리 입어 보기
      render();
      const g = document.querySelector('.cl-guide');
      if (g) { g.classList.remove('pop'); void g.offsetWidth; g.classList.add('pop'); }
      return;
    }
    if (name === 'cl-buy') {
      if (Closet.buy(id)) {
        render();
        toast(t('cl.bought'));
        const g = document.querySelector('.cl-guide');
        if (g) g.classList.add('cheer');
        if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate([30, 30, 60]);
      }
    }
  }

  // ── 갤럭시 글로우 버튼: 마우스 위치를 따라 테두리 빛 이동 ──
  // 터치 기기에서는 이벤트가 오지 않으므로 CSS 의 자동 회전 빛만 보임
  app.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const b = e.target.closest('.btn.primary');
    if (!b) return;
    const r = b.getBoundingClientRect();
    b.classList.add('tracking');
    b.style.setProperty('--gx', ((e.clientX - r.left) / r.width) * 100 + '%');
    b.style.setProperty('--gy', ((e.clientY - r.top) / r.height) * 100 + '%');
  });
  app.addEventListener('pointerout', (e) => {
    const b = e.target.closest('.btn.primary');
    if (!b || b.contains(e.relatedTarget)) return;
    b.classList.remove('tracking');
    b.style.removeProperty('--gx');
    b.style.removeProperty('--gy');
  });

  // ── 프리뷰 ↔ 앱 통신 ─────────────────────
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.type === 'go' && SCREENS[e.data.id]) navigate(e.data.id);
    if (e.data.type === 'device') setSafeArea(e.data.safeTop, e.data.safeBottom);
    if (e.data.type === 'mood' && window.Mood) Mood.setOverride(e.data.value); // 콘솔의 날씨·시간 미리보기
    if (e.data.type === 'auto') {
      autoAdvance = !!e.data.value;
      if (!autoAdvance) clearTimeout(splashTimer);
    }
  });

  // 날씨·시간대가 바뀌면 캐릭터가 나오는 화면만 다시 그림 (카메라 화면은 카메라를 끄지 않고 캐릭터·풍경만 바꿈)
  if (window.Mood) Mood.onChange(() => {
    const id = currentId();
    if (id === 'camera') Camera.refreshMood();
    else if (['home', 'walk', 'spot', 'map', 'stamps', 'local', 'closet'].includes(id)) render();
  });

  StampTour.resume(); // 스탬프 투어를 켜 둔 채 앱을 닫았으면 이어서 위치 확인
  render();
  if (inPreview) parent.postMessage({ type: 'ready' }, location.origin);
})();
