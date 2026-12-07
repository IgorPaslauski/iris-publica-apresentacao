(function () {
  const slides = Array.from(document.querySelectorAll('.slide'));
  const stage = document.getElementById('stage');
  const bar = { style: {} };
  const counter = document.getElementById('counter');
  let cur = -1;

  // ---- escala do palco 1920x1080 ----
  function fit() {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    stage.style.setProperty('--s', s);
  }
  addEventListener('resize', fit); fit();

  // ---- contadores ----
  function runCounters(slide) {
    slide.querySelectorAll('[data-count]').forEach(el => {
      const end = parseFloat(el.dataset.count);
      const dec = parseInt(el.dataset.dec || '0', 10);
      const fmt = v => v.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
      const t0 = performance.now() + 500, dur = 2000;
      cancelAnimationFrame(el._raf);
      el.textContent = fmt(0);
      (function tick(now) {
        const p = Math.max(0, Math.min(1, (now - t0) / dur));
        const e = 1 - Math.pow(1 - p, 4);
        el.textContent = fmt(end * e);
        if (p < 1) el._raf = requestAnimationFrame(tick);
      })(performance.now());
    });
  }

  // ---- revelação passo a passo (data-step) ----
  let step = 0, backIn = false;
  const stepEls = i => slides[i].querySelectorAll('[data-step]');
  const maxStep = i => { let m = 0; stepEls(i).forEach(e => { m = Math.max(m, +e.dataset.step); }); return m; };
  function applySteps(k) {
    step = k;
    stepEls(cur).forEach(e => e.classList.toggle('show', +e.dataset.step <= k));
    const mx = maxStep(cur);
    counter.textContent = String(cur + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0') + (mx ? '   ·   ' + k + '/' + mx : '');
  }

  // ---- navegação ----
  let go = function (n) {
    n = Math.max(0, Math.min(slides.length - 1, n));
    if (n === cur) return;
    const prev = slides[cur];
    if (prev) {
      prev.classList.remove('active');
      prev.classList.add('out');
      setTimeout(() => prev.classList.remove('out'), 650);
    }
    cur = n;
    const s = slides[cur];
    s.classList.remove('out');
    void s.offsetWidth;
    s.classList.add('active');
    runCounters(s);
    bar.style.width = ((cur + 1) / slides.length * 100) + '%';
    counter.textContent = String(cur + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
    applySteps(backIn ? maxStep(cur) : 0);
    if (typeof updatePart === 'function') updatePart();
    try { history.replaceState(null, '', '#' + (cur + 1)); } catch (e) {}
  };
  const next = () => {
    if (step < maxStep(cur)) { applySteps(step + 1); if (typeof sendState === 'function') sendState(); } else go(cur + 1);
  };
  const prevS = () => {
    if (step > 0) { applySteps(step - 1); if (typeof sendState === 'function') sendState(); }
    else { backIn = true; go(cur - 1); backIn = false; }
  };
  const _go = go; go = n => { _go(n); if (typeof sendState === 'function') sendState(); };

  addEventListener('keydown', e => {
    if (document.getElementById('vid').classList.contains('open') && !['Escape', 'v', 'V'].includes(e.key)) return;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); prevS(); }
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(slides.length - 1);
    else if (e.key === 'g' || e.key === 'G') toggleIndex();
    else if (e.key === 'p' || e.key === 'P') openPresenter();
    else if (e.key === 'v' || e.key === 'V') toggleVideo();
    else if (e.key === 'Escape') { idx.classList.remove('open'); if (typeof toggleVideo === 'function') toggleVideo(false); }
    else if (e.key === 'f' || e.key === 'F') {
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
    }
  });
  document.getElementById('next').onclick = e => { e.currentTarget.blur(); next(); };
  document.getElementById('prev').onclick = e => { e.currentTarget.blur(); prevS(); };
  addEventListener('wheel', e => { if (Math.abs(e.deltaY) > 40) { e.deltaY > 0 ? next() : prevS(); } }, { passive: true });
  let tx = null;
  addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  addEventListener('touchend', e => {
    if (tx === null) return;
    const dx = e.changedTouches[0].clientX - tx;
    if (Math.abs(dx) > 50) dx < 0 ? next() : prevS();
    tx = null;
  });

  // ---- esconde o cursor quando parado ----
  let idle;
  addEventListener('mousemove', () => {
    document.body.classList.remove('idle');
    clearTimeout(idle);
    idle = setTimeout(() => document.body.classList.add('idle'), 2500);
  });

  // ---- rede de nós animada ao fundo ----
  const cv = document.getElementById('net'), cx = cv.getContext('2d');
  let W, H, pts = [];
  function size() {
    W = cv.width = innerWidth; H = cv.height = innerHeight;
    const n = Math.round(W * H / 22000);
    pts = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35 }));
  }
  addEventListener('resize', size); size();
  let rgb = '67,56,202', frame = 0;
  function readColor() {
    if (!document.body.classList.contains('sys')) { rgb = '100,205,235'; return; }
    const v = getComputedStyle(document.body).getPropertyValue('--brand').trim();
    const m = /^#([0-9a-f]{6})$/i.exec(v);
    if (m) { const n = parseInt(m[1], 16); rgb = (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255); }
  }
  (function draw() {
    if (frame++ % 30 === 0) readColor();
    cx.clearRect(0, 0, W, H);
    for (const p of pts) {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > W) p.vx *= -1;
      if (p.y < 0 || p.y > H) p.vy *= -1;
    }
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const dx = pts[i].x - pts[j].x, dy = pts[i].y - pts[j].y, d = dx * dx + dy * dy;
        if (d < 14000) {
          cx.strokeStyle = 'rgba(' + rgb + ',' + (0.22 * (1 - d / 14000)) + ')';
          cx.beginPath(); cx.moveTo(pts[i].x, pts[i].y); cx.lineTo(pts[j].x, pts[j].y); cx.stroke();
        }
      }
      cx.fillStyle = 'rgba(' + rgb + ',.45)';
      cx.beginPath(); cx.arc(pts[i].x, pts[i].y, 1.8, 0, 7); cx.fill();
    }
    requestAnimationFrame(draw);
  })();


  // ---- ícones ----
  const ICONS = {
    bank: '<path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
    doc: '<path d="M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6"/>',
    building: '<path d="M5 21V4h9v17M14 9h5v12M8 8h3M8 12h3M8 16h3M3 21h18"/>',
    scale: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-3 7a3 3 0 006 0zM19 7l-3 7a3 3 0 006 0z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    db: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    code: '<path d="M8 8l-5 4 5 4M16 8l5 4-5 4M14 5l-4 14"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    chart: '<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-8"/>',
    scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.5 8l11 9M8.5 16l11-9"/>',
    sprout: '<path d="M12 21v-9M12 12c0-4 3-6 7-6 0 4-3 6-7 6zM12 15c0-3-2-5-6-5 0 3 2 5 6 5z"/>',
    link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5"/>',
    recycle: '<path d="M4 12a8 8 0 0114-5l2 2M20 4v5h-5M20 12a8 8 0 01-14 5l-2-2M4 20v-5h5"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 017.5-2"/>'
  };
  document.querySelectorAll('.ic[data-ic]').forEach(el => {
    el.innerHTML = '<svg viewBox="0 0 24 24">' + (ICONS[el.dataset.ic] || '') + '</svg>';
  });

  // ---- estilos: "sistema" (cores do dashboard) e "neon" (azul/verde) ----
  const tag = document.createElement('div'); tag.id = 'themeTag'; document.body.appendChild(tag);
  const styleBtn = document.getElementById('styleBtn'), modeBtn = document.getElementById('modeBtn');
  let tagTimer;
  const say = t => { tag.textContent = t; tag.classList.add('show'); clearTimeout(tagTimer); tagTimer = setTimeout(() => tag.classList.remove('show'), 1400); };
  const store = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const load = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  function setStyle(s, announce) {
    document.body.classList.toggle('sys', s === 'sistema');
    document.body.dataset.estilo = s;
    styleBtn.textContent = s === 'sistema' ? 'Estilo: Sistema' : 'Estilo: Neon';
    store('iris-estilo-v2', s); readColor();
    if (announce) say(s === 'sistema' ? 'Estilo Sistema' : 'Estilo Neon');
  }
  function setMode(m, announce) {
    document.body.dataset.mode = m;
    modeBtn.textContent = m === 'dark' ? 'Modo claro' : 'Modo escuro';
    store('iris-modo', m); readColor();
    if (announce) say(m === 'dark' ? 'Modo escuro' : 'Modo claro');
  }
  const q = new URLSearchParams(location.search);
  const qe = q.get('estilo'), qm = q.get('modo');
  setMode(qm === 'escuro' ? 'dark' : qm === 'claro' ? 'light' : (load('iris-modo') || 'light'), false);
  setStyle(qe === 'neon' ? 'neon' : qe === 'sistema' ? 'sistema' : (load('iris-estilo-v2') || 'neon'), false);
  const toggleStyle = () => setStyle(document.body.dataset.estilo === 'sistema' ? 'neon' : 'sistema', true);
  const toggleMode = () => { if (document.body.classList.contains('sys')) setMode(document.body.dataset.mode === 'dark' ? 'light' : 'dark', true); };
  styleBtn.onclick = e => { e.stopPropagation(); e.currentTarget.blur(); toggleStyle(); };
  modeBtn.onclick = e => { e.stopPropagation(); e.currentTarget.blur(); toggleMode(); };
  addEventListener('keydown', e => {
    if (e.key === 't' || e.key === 'T') toggleStyle();
    else if (e.key === 'd' || e.key === 'D') toggleMode();
  });

  // ---- partes da apresentação e tempo sugerido ----
  const PARTS = { 1: 'O problema e a pergunta', 2: 'Método e sistema', 3: 'Resultados', 4: 'Validação e limites', 5: 'Conclusão', A: 'Apêndice' };
  const secs = slides.map(s => parseInt(s.dataset.sec || '0', 10));
  const cum = []; secs.reduce((a, v) => { a += v; cum.push(a); return a; }, 0);
  const planStart = i => (i ? cum[i - 1] : 0);
  const planTotal = cum.length ? cum[cum.length - 1] : 0;
  const partEl = document.getElementById('part');
  const partOf = i => slides[i].dataset.part;
  const partName = i => PARTS[partOf(i)] || '';
  function updatePart() {
    const p = partOf(cur);
    if (!p || p === '0') { partEl.classList.remove('on'); return; }
    const num = p === 'A' ? 'A' : '0' + p;
    let dots = '';
    if (p !== 'A') for (let k = 1; k <= 5; k++) dots += '<i class="' + (k < +p ? 'done' : k === +p ? 'cur' : '') + '"></i>';
    partEl.innerHTML = '<span>' + num + ' · ' + PARTS[p] + '</span>' + (dots ? '<span class="dots">' + dots + '</span>' : '');
    partEl.classList.add('on');
  }

  // ---- índice (G) ----
  const idx = document.getElementById('index'), gridx = idx.querySelector('.gridx');
  slides.forEach((s, i) => {
    const b = document.createElement('button');
    b.innerHTML = '<i>' + String(i + 1).padStart(2, '0') + (partOf(i) && partOf(i) !== '0' ? ' · ' + (partOf(i) === 'A' ? 'Apêndice' : 'Parte ' + partOf(i)) : '') + '</i>' + (s.dataset.title || 'Slide ' + (i + 1));
    b.onclick = () => { idx.classList.remove('open'); go(i); };
    gridx.appendChild(b);
  });
  function toggleIndex() {
    const open = idx.classList.toggle('open');
    if (open) gridx.querySelectorAll('button').forEach((b, i) => b.classList.toggle('cur', i === cur));
  }
  document.getElementById('idxBtn').onclick = e => { e.stopPropagation(); e.currentTarget.blur(); toggleIndex(); };
  idx.addEventListener('click', e => { if (e.target === idx) idx.classList.remove('open'); });

  // ---- modo apresentador (P): janela com notas, próximo slide e cronômetro ----
  let pres = null;
  const notesOf = i => { const n = slides[i] && slides[i].querySelector('.notes'); return n ? n.textContent.trim() : ''; };
  const titleOf = i => (slides[i] && slides[i].dataset.title) || '';
  function sendState() {
    if (!pres || pres.closed) return;
    pres.postMessage({ type: 'state', cur, total: slides.length, title: titleOf(cur), notes: notesOf(cur), planStart: planStart(cur), planTotal, part: partName(cur),
      nextTitle: cur + 1 < slides.length ? titleOf(cur + 1) : '', nextNotes: cur + 1 < slides.length ? notesOf(cur + 1) : '' }, '*');
  }
  function openPresenter() {
    if (!pres || pres.closed) pres = window.open('presenter.html', 'irisPresenter', 'width=1180,height=760');
    else pres.focus();
  }
  document.getElementById('presBtn').onclick = e => { e.stopPropagation(); e.currentTarget.blur(); openPresenter(); };
  addEventListener('message', e => {
    const d = e.data || {};
    if (d.type === 'ready') { pres = e.source; sendState(); }
    else if (d.type === 'next') next();
    else if (d.type === 'prev') prevS();
    else if (d.type === 'goto') go(d.i);
  });

  if (q.has('print')) {
    document.body.classList.add('print');
    slides.forEach(s => s.classList.add('active'));
    document.querySelectorAll('[data-step]').forEach(e => e.classList.add('show'));
    document.querySelectorAll('[data-count]').forEach(el => {
      const dec = parseInt(el.dataset.dec || '0', 10);
      el.textContent = parseFloat(el.dataset.count).toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    });
    return;
  }
  // ---- vídeo de reserva (V) ----
  const vid = document.getElementById('vid'), vidEl = document.getElementById('vidEl');
  function toggleVideo(force) {
    if (!vidEl.querySelector('source')) return; // versão publicada sem vídeo
    const open = typeof force === 'boolean' ? force : !vid.classList.contains('open');
    vid.classList.toggle('open', open);
    if (open) { idx.classList.remove('open'); vidEl.currentTime = 0; vidEl.play().catch(() => {}); } else { vidEl.pause(); }
  }
  document.getElementById('vidBtn').onclick = e => { e.stopPropagation(); e.currentTarget.blur(); toggleVideo(); };
  document.getElementById('vidClose').onclick = () => toggleVideo(false);

  const start = parseInt(location.hash.slice(1), 10);
  go(isNaN(start) ? 0 : start - 1);
})();
