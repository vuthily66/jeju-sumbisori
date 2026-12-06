// 날씨·시간대 → 해설사 캐릭터의 '오늘의 모습(에디션)'
//
// · 숨비소리길(하도리) 좌표의 지금 날씨를 Open-Meteo(무료, 키 없음)에서 받아 옴. 보내는 건 마을 좌표뿐 (사용자 정보 없음)
// · 시간대는 그날 실제 해 뜨고 지는 시각 기준: 낮 / 노을(해 지기 1시간 전 ~ 40분 후) / 밤
// · 날씨를 못 받으면 시간대만 씀 (해 지는 시각은 달별 평균값)
// · 미리보기: 주소에 ?mood=rain 처럼 붙이거나, 콘솔의 '날씨·시간' 선택 (postMessage {type:'mood'})
//
// 결과: { time: 'day'|'sunset'|'night', weather: 'clear'|'cloudy'|'rain'|'snow', temp, hot, cold, edition, props }
//   edition = 사진에 찍히는 대표 모습 (우선순위: 눈 > 비 > 밤 > 노을 > 더위 > 추위 > 맑음 > 평범)
//   props   = 캐릭터가 드는 소품·표정 (여러 개 겹칠 수 있음: 비 오는 밤 = 우산 + 초롱불)
(() => {
  const LAT = 33.5245, LNG = 126.878;
  const API = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LNG}&current=temperature_2m,weather_code,is_day&daily=sunrise,sunset&timezone=Asia%2FSeoul&forecast_days=1`;
  const CACHE_KEY = 'mood:weather', CACHE_MS = 30 * 60 * 1000;
  // 제주 달별 대략 해 지는 시각(시) — 날씨를 못 받았을 때만 씀
  const SUNSET_BY_MONTH = [17.7, 18.1, 18.5, 18.9, 19.3, 19.6, 19.7, 19.4, 18.9, 18.3, 17.7, 17.4];

  // 순서 = 모으기 화면 순서
  const EDITIONS = [
    { id: 'sunny', emoji: '😎' },
    { id: 'rain', emoji: '☔' },
    { id: 'snow', emoji: '❄️' },
    { id: 'hot', emoji: '🌞' },
    { id: 'cold', emoji: '🧣' },
    { id: 'sunset', emoji: '🌇' },
    { id: 'night', emoji: '🏮' },
  ];
  // 콘솔·주소창 미리보기용 조합
  const PRESETS = {
    'clear-day': { time: 'day', weather: 'clear', temp: 18 },
    cloudy: { time: 'day', weather: 'cloudy', temp: 16 },
    rain: { time: 'day', weather: 'rain', temp: 15 },
    snow: { time: 'day', weather: 'snow', temp: -1 },
    hot: { time: 'day', weather: 'clear', temp: 32 },
    cold: { time: 'day', weather: 'cloudy', temp: 2 },
    sunset: { time: 'sunset', weather: 'clear', temp: 14 },
    night: { time: 'night', weather: 'clear', temp: 12 },
    'rain-night': { time: 'night', weather: 'rain', temp: 12 },
  };

  const kind = (code) => (code == null ? 'clear'
    : [71, 73, 75, 77, 85, 86].includes(code) ? 'snow'
      : (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95 ? 'rain'
        : code <= 1 ? 'clear' : 'cloudy');

  // 지금 제주(한국) 시각을 '시' 단위 소수로 (기기 시간대와 상관없이)
  function kstHours() {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
    const g = (t) => Number(p.find((x) => x.type === t).value);
    return g('hour') + g('minute') / 60;
  }
  const hm = (iso) => { const m = /T(\d\d):(\d\d)/.exec(iso || ''); return m ? Number(m[1]) + Number(m[2]) / 60 : null; };
  function timeOfDay(rise, set) {
    const h = kstHours();
    const month = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', month: 'numeric' }).format(new Date())) - 1;
    const sunset = set ?? SUNSET_BY_MONTH[month], sunrise = rise ?? 7;
    if (h >= sunset - 1 && h <= sunset + 0.67) return 'sunset';
    if (h > sunset + 0.67 || h < sunrise - 0.25) return 'night';
    return 'day';
  }

  function finish(m) {
    const hot = m.temp != null && m.temp >= 28, cold = m.temp != null && m.temp <= 5;
    const edition = m.weather === 'snow' ? 'snow' : m.weather === 'rain' ? 'rain' : m.time === 'night' ? 'night'
      : m.time === 'sunset' ? 'sunset' : hot ? 'hot' : cold ? 'cold' : m.weather === 'clear' ? 'sunny' : 'day';
    const props = [];
    if (m.weather === 'rain') props.push('umbrella');
    if (m.weather === 'snow') props.push('snowcap');
    if (m.time === 'night') props.push('lantern');
    if (hot && m.weather !== 'rain') props.push('fan', 'sweat');
    if (cold || m.weather === 'snow') props.push('scarf', 'blush', 'breath');
    if (m.weather === 'clear' && m.time === 'day') props.push('sunglasses', 'sparkle');
    return { ...m, hot, cold, edition, props };
  }

  let mood = null, override = null, live = null;
  const listeners = [];
  function compute() {
    const base = override ? { ...PRESETS[override], source: 'preview' }
      : live ? { time: timeOfDay(live.rise, live.set), weather: kind(live.code), temp: live.temp, source: 'live' }
        : { time: timeOfDay(), weather: 'clear', temp: null, source: 'time' };
    const next = finish(base);
    const changed = !mood || next.edition !== mood.edition || next.props.join() !== mood.props.join() || next.temp !== mood.temp;
    mood = next;
    if (changed) listeners.forEach((fn) => fn(mood));
  }

  async function fetchWeather() {
    try {
      const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (c && Date.now() - c.at < CACHE_MS) { live = c.data; compute(); return; }
    } catch (e) {}
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 6000);
      const r = await fetch(API, { signal: ctl.signal });
      clearTimeout(timer);
      if (!r.ok) return;
      const j = await r.json();
      live = { code: j.current.weather_code, temp: Math.round(j.current.temperature_2m), rise: hm(j.daily.sunrise[0]), set: hm(j.daily.sunset[0]) };
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data: live })); } catch (e) {}
      compute();
    } catch (e) { /* 오프라인 등: 시간대만으로 계속 */ }
  }

  const q = new URLSearchParams(location.search).get('mood');
  if (q && PRESETS[q]) override = q;
  else {
    // 앱 지도 위 테마 토글로 고른 값 (맑음/비/노을/야간). 없으면 실시간
    try { const saved = localStorage.getItem('moodTheme'); if (saved && PRESETS[saved]) override = saved; } catch (e) {}
  }
  compute();
  fetchWeather();
  setInterval(compute, 5 * 60 * 1000); // 해 질 무렵 등 시간대가 바뀌면 반영
  setInterval(fetchWeather, CACHE_MS);

  window.Mood = {
    EDITIONS,
    PRESETS: Object.keys(PRESETS),
    get: () => mood,
    emoji: (id) => (EDITIONS.find((e) => e.id === id) || { emoji: '✦' }).emoji,
    // persist: 앱의 테마 토글에서 고른 건 기억 (콘솔 미리보기는 기억하지 않음)
    setOverride(v, persist = false) {
      override = PRESETS[v] ? v : null;
      if (persist) { try { if (override) localStorage.setItem('moodTheme', override); else localStorage.removeItem('moodTheme'); } catch (e) {} }
      compute();
    },
    get override() { return override; },
    onChange(fn) { listeners.push(fn); },
  };
})();
