// 콘솔: 기기 목업 + 하단 플로우/기기 전환
(() => {
  const FLOW = window.FLOW;
  const DEVICES = window.DEVICES;

  const $ = (id) => document.getElementById(id);
  const frame = $('app-frame');
  const stage = $('pv-stage');
  const scaleBox = $('pv-scale');
  const device = $('device');
  const track = $('pv-flow-track');
  const autoBox = $('pv-auto');
  const fitBox = $('pv-fit');
  let current = null;
  let dev = null;

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const send = (msg) => frame.contentWindow && frame.contentWindow.postMessage(msg, location.origin);

  // ── 상태바 아이콘 ──────────────────────────
  const ICONS = {
    signal: '<svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>',
    wifi: '<svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 2.2c2.4 0 4.6.9 6.2 2.5l1.3-1.3A10.6 10.6 0 0 0 8 .4 10.6 10.6 0 0 0 .5 3.4l1.3 1.3A8.8 8.8 0 0 1 8 2.2Zm0 3.6c1.4 0 2.7.5 3.6 1.4l1.3-1.3A7 7 0 0 0 8 4a7 7 0 0 0-4.9 1.9l1.3 1.3c.9-.9 2.2-1.4 3.6-1.4Zm0 3.5c-.5 0-1 .2-1.3.5L8 11.2l1.3-1.4c-.3-.3-.8-.5-1.3-.5Z"/></svg>',
    batteryIos: '<svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="20" height="9" rx="2"/><rect x="25" y="4.5" width="1.5" height="4" rx=".75" opacity=".4"/></svg>',
    batteryAndroid: '<svg width="9" height="14" viewBox="0 0 9 14"><rect x="2.5" y="0" width="4" height="2" rx=".5"/><rect x="0" y="1.5" width="9" height="12.5" rx="1.5"/></svg>',
  };

  // ── 기기 적용 ─────────────────────────────
  function applyDevice(id) {
    dev = DEVICES.find((d) => d.id === id) || DEVICES[0];
    store.set('pv-device', dev.id);

    const s = device.style;
    s.setProperty('--w', dev.w + 'px');
    s.setProperty('--h', dev.h + 'px');
    s.setProperty('--r', dev.radius + 'px');
    s.setProperty('--bezel', dev.bezel + 'px');
    s.setProperty('--frame', dev.frame);
    s.setProperty('--edge', dev.edge);
    s.setProperty('--safe-top', dev.safeTop + 'px');
    device.dataset.os = dev.os;
    $('cutout').className = 'cutout ' + dev.cutout;
    $('sb-icons').innerHTML = dev.os === 'ios'
      ? ICONS.signal + ICONS.wifi + ICONS.batteryIos
      : ICONS.wifi + ICONS.signal + ICONS.batteryAndroid + '<span class="sb-pct">100%</span>';
    $('side-buttons').innerHTML = dev.buttons
      .map(([side, top, h]) => `<span class="btn-side ${side}" style="top:${top}px;height:${h}px"></span>`).join('');

    $('pv-device-name').textContent = `${dev.name} · ${dev.w} × ${dev.h}`;
    document.querySelectorAll('#pv-devices button').forEach((b) => b.setAttribute('aria-checked', b.dataset.id === dev.id));

    // 앱에 안전영역 전달 (처음엔 URL, 이후엔 메시지 → 현재 화면 유지)
    if (!frame.src) frame.src = `app/index.html?safeTop=${dev.safeTop}&safeBottom=${dev.safeBottom}`;
    else send({ type: 'device', safeTop: dev.safeTop, safeBottom: dev.safeBottom });
    fit();
  }

  $('pv-devices').innerHTML = DEVICES.map((d) => `
    <button role="radio" data-id="${d.id}" aria-checked="false">
      ${d.name}<span class="pv-seg-sub">${d.w}×${d.h}</span>
    </button>`).join('');
  $('pv-devices').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) applyDevice(b.dataset.id);
  });

  // ── 목업 크기 맞춤 ─────────────────────────
  function fit() {
    if (!dev) return;
    const W = dev.w + dev.bezel * 2;
    const H = dev.h + dev.bezel * 2;
    let k = 1;
    if (fitBox.checked) {
      const r = stage.getBoundingClientRect();
      k = Math.max(0.4, Math.min(1, (r.height - 32) / H, (r.width - 32) / W));
    }
    device.style.transform = `scale(${k})`;
    scaleBox.style.width = W * k + 'px';
    scaleBox.style.height = H * k + 'px';
  }
  new ResizeObserver(fit).observe(stage);
  fitBox.checked = store.get('pv-fit', true);
  fitBox.addEventListener('change', () => { store.set('pv-fit', fitBox.checked); fit(); });

  // ── 플로우 트랙 ────────────────────────────
  track.innerHTML = FLOW.map((s, i) => `
    <li class="pv-node-wrap">
      <button class="pv-node" data-id="${s.id}">
        <span class="pv-node-no">${i + 1}</span>
        <span class="pv-node-title">${s.title}</span>
      </button>
      ${s.edge ? `<span class="pv-edge"><span class="pv-edge-label">${s.edge}</span><span class="pv-edge-arrow">→</span></span>` : ''}
    </li>`).join('');
  track.addEventListener('click', (e) => {
    const btn = e.target.closest('.pv-node');
    if (btn) go(btn.dataset.id);
  });

  function go(id) { send({ type: 'go', id }); }
  function step(d) {
    const i = FLOW.findIndex((s) => s.id === current);
    const next = FLOW[Math.min(FLOW.length - 1, Math.max(0, i + d))];
    if (next) go(next.id);
  }
  function setCurrent(id) {
    current = id;
    const s = FLOW.find((f) => f.id === id);
    $('pv-current-title').textContent = s ? s.title : id;
    $('pv-current-desc').textContent = s ? s.desc : '';
    track.querySelectorAll('.pv-node').forEach((b) => b.classList.toggle('active', b.dataset.id === id));
    const i = FLOW.findIndex((f) => f.id === id);
    $('pv-prev').disabled = i <= 0;
    $('pv-next').disabled = i >= FLOW.length - 1;
  }

  $('pv-prev').addEventListener('click', () => step(-1));
  $('pv-next').addEventListener('click', () => step(1));
  $('pv-restart').addEventListener('click', () => go(FLOW[0].id));
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input')) return;
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });

  // ── 자동 전환 설정 ─────────────────────────
  autoBox.checked = store.get('pv-auto', true);
  autoBox.addEventListener('change', () => { store.set('pv-auto', autoBox.checked); send({ type: 'auto', value: autoBox.checked }); });

  // ── 날씨·시간 미리보기 (해설사 캐릭터의 소품·표정·사진 에디션) ──
  const moodSel = $('pv-mood');
  moodSel.value = store.get('pv-mood', 'auto');
  const sendMood = () => send({ type: 'mood', value: moodSel.value === 'auto' ? null : moodSel.value });
  moodSel.addEventListener('change', () => { store.set('pv-mood', moodSel.value); sendMood(); });

  // ── 앱 → 콘솔 메시지 ───────────────────────
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data) return;
    // 콘솔이 '실시간'이면 앱에서 고른 테마를 덮어쓰지 않음
    if (e.data.type === 'ready') { send({ type: 'auto', value: autoBox.checked }); if (moodSel.value !== 'auto') sendMood(); }
    if (e.data.type === 'screen') setCurrent(e.data.id);
  });

  applyDevice(store.get('pv-device', DEVICES[0].id));
})();
