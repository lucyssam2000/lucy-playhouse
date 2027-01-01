/* ============================================================
   🏡 루시의 플레이하우스 — standalone 6-house world-tour portal
   · 🌀 토끼굴 입구 → 🌹 장미 미로 정원 (2×3)
   · houses.json 만 고치면 여섯 집 카드가 바뀝니다.
   · 화면에는 아무 방문자 수 표시도 없습니다. (analytics.js는 조용히 기록만)
   ============================================================ */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var reduceMotion = false;
  try { reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  /* ------------------------------------------------------------
     조용한 통계 (analytics.js)
     ------------------------------------------------------------ */
  function track(name, params) {
    try { if (window.LucyAnalytics) window.LucyAnalytics.track(name, params); } catch (e) {}
  }

  /* ------------------------------------------------------------
     🌤️ 낮 / 🌇 노을 / 🌙 밤 자동 테마  (07~16 낮, 17~18 노을, 19~06 밤)
     ------------------------------------------------------------ */
  var THEME_KEY = 'lucy-playhouse-theme-v1';
  var MODES = ['auto', 'day', 'sunset', 'night'];
  var THEME_ICON = { day: '☀️', sunset: '🌇', night: '🌙' };
  var THEME_LABEL = { day: '낮', sunset: '노을', night: '밤' };
  var THEME_COLOR = { day: '#f7ecd9', sunset: '#f3c198', night: '#1a2250' };
  var themeMode = 'auto';
  try { var savedMode = localStorage.getItem(THEME_KEY); if (MODES.indexOf(savedMode) >= 0) themeMode = savedMode; } catch (e) {}

  function autoTheme() {
    var h = new Date().getHours();
    if (h >= 7 && h <= 16) return 'day';
    if (h >= 17 && h <= 18) return 'sunset';
    return 'night';
  }

  function applyTheme() {
    var theme = themeMode === 'auto' ? autoTheme() : themeMode;
    document.body.setAttribute('data-theme', theme);
    document.body.setAttribute('data-theme-mode', themeMode);
    var label = themeMode === 'auto' ? '자동 (' + THEME_LABEL[theme] + ')' : THEME_LABEL[theme];
    var aria = '배경 테마: ' + label + ' — 누르면 자동 → 낮 → 노을 → 밤';
    $$('[data-theme-btn]').forEach(function (btn) {
      var ico = $('[data-theme-ico]', btn), txt = $('[data-theme-txt]', btn);
      if (ico) ico.textContent = THEME_ICON[theme];
      if (txt) txt.textContent = themeMode === 'auto' ? '자동' : THEME_LABEL[theme];
      btn.setAttribute('aria-label', aria);
      btn.title = aria;
    });
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLOR[theme]);
  }

  function cycleTheme() {
    themeMode = MODES[(MODES.indexOf(themeMode) + 1) % MODES.length];
    try { localStorage.setItem(THEME_KEY, themeMode); } catch (e) {}
    applyTheme();
    var theme = document.body.getAttribute('data-theme');
    showToast((themeMode === 'auto' ? '🕒 자동 · ' : '') + THEME_ICON[theme] + ' ' + THEME_LABEL[theme] + ' 테마');
  }

  /* ------------------------------------------------------------
     🔊 소리 — 부드러운 Web Audio 만 (whoosh·차임·문 두드리기·오르골)
     ------------------------------------------------------------ */
  var Sound = (function () {
    var ctx = null, master = null, sfx = null, mus = null;
    var soundOn = true, musicOn = false;
    var musicTimer = null, nextNoteTime = 0, step = 0;
    var hiddenPaused = false;

    /* 음악 상자 8마디 (C – Am – F – G – C – Em – F – G) */
    var BARS = [
      [60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67],
      [60, 64, 67, 72], [52, 55, 59, 64], [53, 57, 60, 65], [55, 59, 62, 67]
    ];
    var ORDER = [0, 1, 2, 3, 2, 1, 2, 3];
    var STEP_SEC = (60 / 90) / 2; /* 8분음표 */

    function midiHz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

    function ensure() {
      if (ctx) return ctx;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = soundOn ? 0.9 : 0.0001; master.connect(ctx.destination);
        sfx = ctx.createGain(); sfx.gain.value = 1; sfx.connect(master);
        mus = ctx.createGain(); mus.gain.value = 0.0001; mus.connect(master);
      } catch (e) { ctx = null; }
      return ctx;
    }

    function unlock() {
      var c = ensure();
      if (c && c.state === 'suspended') { try { c.resume(); } catch (e) {} }
      if (c && musicOn && !musicTimer) startScheduler();
    }

    function noise(sec) {
      var len = Math.max(1, Math.floor(ctx.sampleRate * sec));
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return buf;
    }

    /* 부드러운 오르골/벨 한 음 — 금속성 없는 사인 중심 */
    function bell(freq, t, vol, dur, dest) {
      if (!ctx) return;
      var o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = freq;
      var o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2.0;
      var o3 = ctx.createOscillator(); o3.type = 'triangle'; o3.frequency.value = freq * 0.5;
      var g = ctx.createGain();
      var g2 = ctx.createGain(); g2.gain.value = 0.10;
      var g3 = ctx.createGain(); g3.gain.value = 0.05;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o1.connect(g); o2.connect(g2); g2.connect(g); o3.connect(g3); g3.connect(g);
      g.connect(lp); lp.connect(dest || sfx);
      o1.start(t); o2.start(t); o3.start(t);
      o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05); o3.stop(t + dur + 0.05);
    }

    /* 🌀 토끼굴로 쏙 — 바람 소리 whoosh + 반짝 차임 */
    function whooshChime() {
      var c = ensure(); if (!c || !soundOn) return; unlock();
      var t0 = c.currentTime + 0.02;

      var src = c.createBufferSource(); src.buffer = noise(1.3);
      var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8;
      bp.frequency.setValueAtTime(1400, t0);
      bp.frequency.exponentialRampToValueAtTime(300, t0 + 1.05);
      var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
      var g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.20, t0 + 0.24);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.12);
      src.connect(bp); bp.connect(lp); lp.connect(g); g.connect(sfx);
      src.start(t0); src.stop(t0 + 1.3);

      var notes = [1046.5, 1318.5, 1568.0, 2093.0]; /* C6 E6 G6 C7 */
      for (var i = 0; i < notes.length; i++) bell(notes[i], t0 + 0.18 + i * 0.11, 0.075, 1.4, sfx);
    }

    /* 🚪 집 문 두드리기 — 톡 톡 */
    function knock() {
      var c = ensure(); if (!c || !soundOn) return;
      var t0 = c.currentTime + 0.01;
      [0, 0.13].forEach(function (d, i) {
        var o = c.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(190 - i * 16, t0 + d);
        o.frequency.exponentialRampToValueAtTime(108, t0 + d + 0.09);
        var g = c.createGain();
        g.gain.setValueAtTime(0.0001, t0 + d);
        g.gain.exponentialRampToValueAtTime(0.15, t0 + d + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.13);
        o.connect(g); g.connect(sfx); o.start(t0 + d); o.stop(t0 + d + 0.18);
      });
    }

    /* 🐇토끼굴로 되돌아가기 — 내려가는 작은 차임 */
    function popDown() {
      var c = ensure(); if (!c || !soundOn) return; unlock();
      var t0 = c.currentTime + 0.01;
      bell(1568.0, t0, 0.06, 0.9, sfx);
      bell(1174.7, t0 + 0.10, 0.06, 1.0, sfx);
      bell(880.0, t0 + 0.20, 0.055, 1.2, sfx);
    }

    /* 🎵 테마 바뀔 때 아주 작은 톡 */
    function softPop() {
      var c = ensure(); if (!c || !soundOn) return;
      bell(1318.5, c.currentTime + 0.01, 0.04, 0.45, sfx);
    }

    function startScheduler() {
      if (musicTimer) return;
      nextNoteTime = ctx.currentTime + 0.08;
      musicTimer = setInterval(schedule, 90);
    }

    function schedule() {
      if (!ctx || !musicOn) return;
      if (nextNoteTime < ctx.currentTime - 0.12) nextNoteTime = ctx.currentTime + 0.05;
      while (nextNoteTime < ctx.currentTime + 0.38) {
        var s = step % 64;
        var bar = Math.floor(s / 8);
        var idx = s % 8;
        var chord = BARS[bar];
        var midi = chord[ORDER[idx]] + 12;
        bell(midiHz(midi), nextNoteTime, idx === 0 ? 0.062 : 0.044, 1.15, mus);
        if (idx === 0) bell(midiHz(chord[0]), nextNoteTime, 0.034, 1.7, mus);
        nextNoteTime += STEP_SEC;
        step++;
      }
    }

    function setSound(on) {
      soundOn = !!on;
      if (ctx && master) {
        var t = ctx.currentTime;
        master.gain.cancelScheduledValues(t);
        master.gain.setTargetAtTime(soundOn ? 0.9 : 0.0001, t, 0.05);
      }
      return soundOn;
    }

    function setMusic(on) {
      var c = ensure();
      musicOn = !!on;
      if (!c) return musicOn;
      unlock();
      var t = c.currentTime;
      mus.gain.cancelScheduledValues(t);
      if (musicOn) {
        mus.gain.setValueAtTime(0.0001, t);
        mus.gain.exponentialRampToValueAtTime(0.75, t + 0.7);
        step = step || 0;
        startScheduler();
      } else {
        mus.gain.setTargetAtTime(0.0001, t, 0.18);
        if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
      }
      return musicOn;
    }

    /* 앱 전환·홈 버튼 → 소리 즉시 멈춤, 돌아오면 다시 */
    function onHidden() {
      if (!ctx) return;
      hiddenPaused = true;
      try { ctx.suspend(); } catch (e) {}
    }
    function onVisible() {
      if (!ctx || !hiddenPaused) return;
      hiddenPaused = false;
      try { ctx.resume(); } catch (e) {}
    }

    return {
      unlock: unlock,
      whooshChime: whooshChime,
      knock: knock,
      popDown: popDown,
      softPop: softPop,
      toggleSound: function () { return setSound(!soundOn); },
      toggleMusic: function () { return setMusic(!musicOn); },
      isSoundOn: function () { return soundOn; },
      isMusicOn: function () { return musicOn; },
      onHidden: onHidden,
      onVisible: onVisible
    };
  })();

  function syncSoundUI() {
    var on = Sound.isSoundOn();
    $$('[data-sound-btn]').forEach(function (b) {
      b.textContent = on ? '🔊' : '🔇';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function syncMusicUI() {
    var on = Sound.isMusicOn();
    $$('[data-music-btn]').forEach(function (b) {
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /* ------------------------------------------------------------
     💬 작은 토스트
     ------------------------------------------------------------ */
  var toastTimer = null;
  function showToast(text) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = text;
    el.hidden = false;
    requestAnimationFrame(function () { el.classList.add('show'); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
      setTimeout(function () { el.hidden = true; }, 260);
    }, 1500);
  }

  /* ------------------------------------------------------------
     ✨ 장식 — 별·반딧불·빛가루·워터마크 (가벼운 결정적 난수)
     ------------------------------------------------------------ */
  function rng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  function buildDecor() {
    var r1 = rng(20270102);
    var stars = $('#hub-stars');
    if (stars) {
      var frag = document.createDocumentFragment();
      for (var i = 0; i < 34; i++) {
        var sp = document.createElement('span');
        var x = 2 + r1() * 96;
        var y = 1.5 + r1() * 36;
        var sz = 1.6 + r1() * 2.4;
        sp.className = 'star';
        sp.style.left = x.toFixed(2) + '%';
        sp.style.top = y.toFixed(2) + '%';
        sp.style.width = sz.toFixed(1) + 'px';
        sp.style.height = sz.toFixed(1) + 'px';
        sp.style.setProperty('--tw', (2.2 + r1() * 2.6).toFixed(2) + 's');
        sp.style.setProperty('--td', (-r1() * 4).toFixed(2) + 's');
        frag.appendChild(sp);
      }
      stars.appendChild(frag);
    }

    var dust = $('#entry-dust');
    if (dust) {
      var r2 = rng(777);
      for (var j = 0; j < 16; j++) {
        var m = document.createElement('span');
        m.className = 'mote';
        m.style.left = (6 + r2() * 88).toFixed(2) + '%';
        m.style.top = (18 + r2() * 70).toFixed(2) + '%';
        m.style.setProperty('--ms', (3 + r2() * 4).toFixed(1) + 'px');
        m.style.setProperty('--mt', (6 + r2() * 7).toFixed(1) + 's');
        m.style.setProperty('--md', (-r2() * 9).toFixed(1) + 's');
        m.style.setProperty('--mx', ((r2() * 2 - 1) * 26).toFixed(0) + 'px');
        dust.appendChild(m);
      }
    }

    var fireflies = $('#hub-fireflies');
    if (fireflies) {
      var r3 = rng(4242);
      for (var k = 0; k < 14; k++) {
        var f = document.createElement('span');
        f.className = 'firefly';
        f.style.left = (5 + r3() * 90).toFixed(2) + '%';
        f.style.top = (36 + r3() * 58).toFixed(2) + '%';
        f.style.setProperty('--ft', (7 + r3() * 8).toFixed(1) + 's');
        f.style.setProperty('--fd', (-r3() * 10).toFixed(1) + 's');
        f.style.setProperty('--fx', ((r3() * 2 - 1) * 30).toFixed(0) + 'px');
        f.style.setProperty('--fy', ((r3() * 2 - 1) * 24).toFixed(0) + 'px');
        fireflies.appendChild(f);
      }
    }

    var wm = $('#watermark');
    if (wm) {
      wm.innerHTML = '';
      for (var row = 0; row < 10; row++) {
        var line = el('div', 'wm-row');
        for (var col = 0; col < 3; col++) line.appendChild(el('span', null, '@lucy_ssam_2000'));
        wm.appendChild(line);
      }
    }
  }

  /* ------------------------------------------------------------
     🏡 여섯 집 — houses.json 불러와 2×3 카드 그리기
     ------------------------------------------------------------ */
  /* houses.json 을 못 읽었을 때(예: file://)를 위한 최소 안전 목록 */
  var FALLBACK = {
    houses: [
      { id: 'nj-house', order: 1, name: '🏡 루시의 뉴저지 하얀 집', url: 'https://lucyssam2000.github.io/lucy-nj-house/', thumb: 'assets/thumbs/nj-house.webp', desc: '🎉 초록 지붕 하얀 집, 문이 활짝!', chips: ['👗 드레스방', '🫧 슬라임방', '🎨 미술방', '🌳 뒷뜰 놀이터'], cta: '문 열고 놀러 가기!', accent: '#5c9a6c', accentDeep: '#3a7350' },
      { id: 'fifthave', order: 2, name: '🗽 루시와 뉴욕 5번가 쇼핑해요', url: 'https://lucyssam2000.github.io/lucy-5th/', thumb: 'assets/thumbs/fifthave.webp', desc: '🍂 황금빛 가을 5번가 쇼핑 산책!', chips: ['🍂 5번가 산책', '💎 부티크', '🧁 컵케이크', '🥟 딤섬'], cta: '쇼핑하러 가기!', accent: '#dba53f', accentDeep: '#a87418' },
      { id: 'paris', order: 3, name: '🇫🇷 루시의 파리 에어비앤비', url: 'https://lucyssam2000.github.io/lucy-paris/', thumb: 'assets/thumbs/paris.webp', desc: '💙 파란 문 너머 파리 집 놀이방!', chips: ['🥖 블랑제리', '🎨 몽마르트 미술방', '🎁 기념품샵', '🛍️ 샹젤리제'], cta: '파리 집에 놀러 가기!', accent: '#6f9fd4', accentDeep: '#3f6ea6' },
      { id: 'cherry', order: 4, name: '🌸 루시의 도쿄 마츠리', url: 'https://lucyssam2000.github.io/lucy-cherry/', thumb: 'assets/thumbs/cherry.webp', desc: '🎌 벚꽃 흩날리는 작은 료칸 놀이방!', chips: ['🌸 벚꽃 정원', '🔥 이로리', '🍣 스시 교실', '♨️ 노천탕'], cta: '료칸에 놀러 가기!', accent: '#e888a8', accentDeep: '#b9527a' },
      { id: 'como', order: 5, name: '🌧️ 루시의 꼬모 별장', url: 'https://lucyssam2000.github.io/lucy-como/', thumb: 'assets/thumbs/como.webp', desc: '🌧️ 비 내리는 호수 위 통나무 별장!', chips: ['🪟 통유리 응접실', '🎲 보드게임', '🛏️ 2층 침대방', '📸 스냅사진관'], cta: '별장에 놀러 가기!', accent: '#7d97bd', accentDeep: '#49658c' },
      { id: 'montblanc', order: 6, name: '🏔️ 루시의 몽블랑 산장', url: 'https://lucyssam2000.github.io/lucy-montblanc/', thumb: 'assets/thumbs/montblanc.webp', desc: '❄️ 눈 내리는 알프스 산장 여섯 방!', chips: ['🔥 벽난로', '🍫 퐁듀', '⛷️ 스키 리프트', '🚂 산악 기차'], cta: '산장에 놀러 가기!', accent: '#d26f72', accentDeep: '#9e3f45' }
    ]
  };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function renderHouses(data) {
    var grid = $('#house-grid');
    if (!grid) return;
    var list = (data && Array.isArray(data.houses) ? data.houses.slice() : []);
    if (!list.length) list = FALLBACK.houses.slice();
    list.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    if (!list.length) return;

    var frag = document.createDocumentFragment();
    list.forEach(function (h, i) {
      var card = document.createElement('a');
      card.className = 'house-card';
      card.href = h.url;
      card.target = '_blank';
      card.rel = 'noopener';
      card.dataset.houseId = h.id;
      card.dataset.houseName = h.name;
      card.setAttribute('aria-label', h.name + ' — ' + (h.desc || '') + ' (새 창에서 열려요)');
      if (h.accent) card.style.setProperty('--accent', h.accent);
      if (h.accentDeep) card.style.setProperty('--accent-deep', h.accentDeep);

      var thumb = el('span', 'house-thumb');
      var img = document.createElement('img');
      img.className = 'house-img';
      img.src = h.thumb;
      img.alt = h.alt || (h.name + ' 수채화 그림');
      img.width = 1134; img.height = 708;
      img.decoding = 'async';
      img.loading = i < 2 ? 'eager' : 'lazy';
      thumb.appendChild(img);

      thumb.appendChild(el('span', 'house-wash'));

      var lights = el('span', 'house-lights');
      lights.setAttribute('aria-hidden', 'true');
      (h.lights || []).forEach(function (L, li) {
        var g = el('i', 'win-glow');
        g.style.left = L[0] + '%';
        g.style.top = L[1] + '%';
        g.style.width = L[2] + '%';
        g.style.height = L[3] + '%';
        g.style.setProperty('--gd', (-(li * 0.37)).toFixed(2) + 's');
        g.style.setProperty('--gt', (3.4 + (li % 5) * 0.45).toFixed(2) + 's');
        lights.appendChild(g);
      });
      thumb.appendChild(lights);
      thumb.appendChild(el('span', 'house-open', 'OPEN'));
      card.appendChild(thumb);

      var info = el('span', 'house-info');
      info.appendChild(el('span', 'house-name', h.name));
      if (h.desc) info.appendChild(el('span', 'house-desc', h.desc));

      var chips = el('span', 'house-chips');
      (h.chips || []).forEach(function (c, ci) {
        var chip = el('i', 'house-chip', c);
        if (ci >= 3) chip.classList.add('chip-extra');
        chips.appendChild(chip);
      });
      info.appendChild(chips);

      if (h.cta) info.appendChild(el('span', 'house-cta', h.cta));
      card.appendChild(info);
      frag.appendChild(card);
    });

    grid.innerHTML = '';
    grid.appendChild(frag);
  }

  function loadHouses() {
    if (typeof window.fetch !== 'function') { renderHouses(FALLBACK); return; }
    window.fetch('houses.json?ts=' + Date.now(), { cache: 'no-store' })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(function (data) { renderHouses(data); })
      .catch(function () { renderHouses(FALLBACK); });
  }

  /* ------------------------------------------------------------
     🐇 하루에 딱 한 번만! — 오늘 처음이면 토끼굴 입구, 같은 날 다시 오면 바로 정원으로
     ------------------------------------------------------------ */
  var RABBIT_KEY = 'lucy_playhouse_rabbithole_date';

  function todayStr() {
    var d = new Date();
    var m = String(d.getMonth() + 1);
    var day = String(d.getDate());
    if (m.length < 2) m = '0' + m;
    if (day.length < 2) day = '0' + day;
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function seenRabbitHoleToday() {
    try { return localStorage.getItem(RABBIT_KEY) === todayStr(); } catch (e) { return false; }
  }
  function markRabbitHoleToday() {
    try { localStorage.setItem(RABBIT_KEY, todayStr()); } catch (e) {}
  }

  /* ------------------------------------------------------------
     ⏱️ 머문 시간 기록 — 정원(hub)에 머문 시간을 화면을 떠날 때 기록
     ------------------------------------------------------------ */
  var dwellStart = null, dwellAcc = 0;

  function hubActive() { return !!(hubScreen && !hubScreen.hidden); }
  function startDwell() {
    if (!hubActive()) return;
    if (dwellStart == null) dwellStart = Date.now();
  }
  function pauseDwell() {
    if (dwellStart != null) { dwellAcc += Date.now() - dwellStart; dwellStart = null; }
  }
  function flushDwell() {
    pauseDwell();
    if (dwellAcc >= 800) track('dwell', { ms: Math.round(dwellAcc), screen: 'hub' });
    dwellAcc = 0;
  }

  /* ------------------------------------------------------------
     화면 전환 — 🌀 소용돌이 plunge
     ------------------------------------------------------------ */
  var busy = false;
  var entryScreen = $('#screen-entry');
  var hubScreen = $('#screen-hub');
  var entryScene = $('#entry-scene');
  var hubScene = $('#hub-scene');

  function showHub(animate, source) {
    entryScreen.hidden = true;
    entryScreen.classList.remove('active');
    hubScreen.hidden = false;
    hubScreen.classList.add('active');

    if (animate && !reduceMotion && hubScene && hubScene.animate) {
      hubScene.animate([
        { transform: 'scale(1.55) rotate(-26deg)', opacity: 0, filter: 'brightness(1.55) saturate(1.12)' },
        { transform: 'scale(1) rotate(0deg)', opacity: 1, filter: 'brightness(1) saturate(1)' }
      ], { duration: 820, easing: 'cubic-bezier(.18,.86,.28,1.02)' });

      $$('.house-card').forEach(function (card, i) {
        if (!card.animate) return;
        card.animate([
          { opacity: 0, transform: 'translateY(12px) scale(.92)' },
          { opacity: 1, transform: 'translateY(0) scale(1)' }
        ], { duration: 430, delay: 170 + i * 55, easing: 'cubic-bezier(.2,.9,.3,1.06)', fill: 'backwards' });
      });
    }

    track('portal_enter', { source: source || 'rabbit_hole', theme: document.body.getAttribute('data-theme') });
    dwellAcc = 0;
    dwellStart = null;
    startDwell();
    var title = $('.hub-title');
    if (title) { try { title.focus({ preventScroll: true }); } catch (e) {} }
  }

  function showEntry(animate) {
    flushDwell();
    hubScreen.hidden = true;
    hubScreen.classList.remove('active');
    entryScreen.hidden = false;
    entryScreen.classList.add('active');

    if (animate && !reduceMotion && entryScene && entryScene.animate) {
      entryScene.animate([
        { transform: 'scale(1.38) rotate(14deg)', opacity: 0 },
        { transform: 'scale(1) rotate(0deg)', opacity: 1 }
      ], { duration: 560, easing: 'cubic-bezier(.2,.86,.3,1.02)' });
    }
    var btn = $('#enter-btn');
    if (btn) { try { btn.focus({ preventScroll: true }); } catch (e) {} }
  }

  function plunge() {
    if (busy) return;
    busy = true;
    Sound.unlock();
    Sound.whooshChime();

    if (reduceMotion) {
      setTimeout(function () { markRabbitHoleToday(); showHub(false, 'rabbit_hole'); busy = false; }, 140);
      return;
    }
    document.body.classList.add('plunging');
    setTimeout(function () {
      document.body.classList.remove('plunging');
      markRabbitHoleToday();
      showHub(true, 'rabbit_hole');
      busy = false;
    }, 1040);
  }

  function returnToHole() {
    if (busy) return;
    busy = true;
    Sound.unlock();
    Sound.popDown();
    pauseDwell();

    if (reduceMotion || !hubScene || !hubScene.animate) {
      showEntry(!reduceMotion);
      busy = false;
      return;
    }
    var finished = false;
    function done() {
      if (finished) return;
      finished = true;
      try { anim.cancel(); } catch (e) {}
      showEntry(true);
      busy = false;
    }
    var anim = hubScene.animate([
      { transform: 'scale(1) rotate(0deg)', opacity: 1 },
      { transform: 'scale(.3) rotate(-190deg)', opacity: 0 }
    ], { duration: 680, easing: 'cubic-bezier(.55,0,.85,.45)', fill: 'forwards' });
    anim.onfinish = done;
    setTimeout(done, 760);
  }

  /* ------------------------------------------------------------
     첫 방문 1회 「사용 약속」 모달
     ------------------------------------------------------------ */
  var PROMISE_KEY = 'lucy-playhouse-promise-v1';

  function initPromise() {
    var modal = $('#promise-modal');
    if (!modal) return;
    var already = false;
    try { already = localStorage.getItem(PROMISE_KEY) === 'yes'; } catch (e) {}
    if (already) { modal.hidden = true; return; }

    modal.hidden = false;
    requestAnimationFrame(function () { modal.classList.add('show'); });
    var ok = $('#promise-ok');
    if (ok) {
      setTimeout(function () { try { ok.focus({ preventScroll: true }); } catch (e) {} }, 60);
      ok.addEventListener('click', function () {
        try { localStorage.setItem(PROMISE_KEY, 'yes'); } catch (e) {}
        modal.classList.remove('show');
        setTimeout(function () { modal.hidden = true; }, 240);
        Sound.unlock();
      });
    }
  }

  /* ------------------------------------------------------------
     📊 주인님 비공개 통계 (?stats=1) — 아이들 화면에는 링크 없음
     ------------------------------------------------------------ */
  function fmtDuration(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    if (s < 60) return s + '초';
    var m = Math.floor(s / 60), r = s % 60;
    if (m < 60) return r ? (m + '분 ' + r + '초') : (m + '분');
    var h = Math.floor(m / 60), mm = m % 60;
    return mm ? (h + '시간 ' + mm + '분') : (h + '시간');
  }

  function initStats() {
    document.body.classList.add('stats-mode');
    entryScreen.hidden = true; entryScreen.classList.remove('active');
    hubScreen.hidden = true; hubScreen.classList.remove('active');
    var stScreen = $('#screen-stats');
    if (stScreen) { stScreen.hidden = false; stScreen.classList.add('active'); }
    buildDecor();

    var ana = window.LucyAnalytics;
    var sum = ana ? ana.summary() : null;
    if (!sum) sum = { visits: 0, clicks: {}, names: {}, clickTotal: 0, avgDwell: 0, dwellCount: 0, dwellSum: 0 };

    var visitsEl = $('#st-visits');
    if (visitsEl) visitsEl.textContent = String(sum.visits || 0);
    var dwellEl = $('#st-dwell');
    if (dwellEl) dwellEl.textContent = sum.dwellCount ? fmtDuration(sum.avgDwell) : '0초';
    var clicksEl = $('#st-clicks');
    if (clicksEl) clicksEl.textContent = String(sum.clickTotal || 0);

    function draw(houses) {
      var bars = $('#st-bars');
      if (!bars) return;
      bars.innerHTML = '';
      var list = (houses || []).map(function (h) {
        return { id: h.id, name: h.name || (sum.names && sum.names[h.id]) || h.id, count: (sum.clicks && sum.clicks[h.id]) || 0 };
      });
      Object.keys(sum.clicks || {}).forEach(function (id) {
        var found = false;
        for (var i = 0; i < list.length; i++) if (list[i].id === id) found = true;
        if (!found) list.push({ id: id, name: (sum.names && sum.names[id]) || id, count: sum.clicks[id] });
      });
      list.sort(function (a, b) { return b.count - a.count; });
      var max = 1;
      list.forEach(function (x) { if (x.count > max) max = x.count; });
      var medals = ['🥇', '🥈', '🥉'];
      list.forEach(function (item, i) {
        var row = el('div', 'st-row');
        var top = el('div', 'st-top');
        top.appendChild(el('span', 'st-rank', item.count > 0 && i < 3 ? medals[i] : String(i + 1)));
        top.appendChild(el('span', 'st-name', item.name));
        top.appendChild(el('span', 'st-count', item.count + '번'));
        row.appendChild(top);
        var trackEl = el('span', 'st-track');
        var fill = el('span', 'st-fill');
        fill.style.width = (item.count ? Math.max(5, Math.round(item.count / max * 100)) : 0) + '%';
        if (i === 0 && item.count > 0) fill.classList.add('top');
        trackEl.appendChild(fill);
        row.appendChild(trackEl);
        bars.appendChild(row);
      });
      var empty = $('#st-empty');
      if (empty) empty.hidden = !(sum.visits === 0 && sum.clickTotal === 0);
    }

    if (typeof window.fetch === 'function') {
      window.fetch('houses.json?ts=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (d) { draw(d.houses || []); })
        .catch(function () { draw(FALLBACK.houses); });
    } else {
      draw(FALLBACK.houses);
    }

    var ga4 = $('#st-ga4');
    if (ga4) ga4.textContent = (ana && ana.enabled)
      ? '지금 상태: GA4 연결됨 ✅ — 전국 방문자 집계가 GA4로 전송되고 있어요.'
      : '지금 상태: GA4 연결 안 됨 (LUCY_GA4_ID 가 비어 있음) — 이 기기 기록만 보여요.';

    var clearBtn = $('#st-clear');
    if (clearBtn) clearBtn.addEventListener('click', function () {
      if (!window.confirm('이 기기에 저장된 방문·클릭 기록을 모두 지울까요?')) return;
      if (ana) ana.clear();
      window.location.reload();
    });
  }

  function wantsStats() {
    try { return /(?:^|[?&])stats=1(?:&|$)/.test(window.location.search || ''); } catch (e) { return false; }
  }

  /* ------------------------------------------------------------
     시작!
     ------------------------------------------------------------ */
  function init() {
    applyTheme();
    if (wantsStats()) { initStats(); return; }
    buildDecor();
    loadHouses();
    initPromise();
    syncSoundUI();
    syncMusicUI();

    $$('[data-theme-btn]').forEach(function (b) {
      b.addEventListener('click', function () { Sound.unlock(); cycleTheme(); });
    });
    $$('[data-sound-btn]').forEach(function (b) {
      b.addEventListener('click', function () {
        Sound.unlock();
        var on = Sound.toggleSound();
        syncSoundUI();
        showToast(on ? '🔊 소리 켜짐' : '🔇 소리 꺼짐');
      });
    });
    $$('[data-music-btn]').forEach(function (b) {
      b.addEventListener('click', function () {
        Sound.unlock();
        var on = Sound.toggleMusic();
        syncMusicUI();
        showToast(on ? '🎵 음악 상자 켜짐' : '🎵 음악 상자 꺼짐');
      });
    });

    var enterBtn = $('#enter-btn');
    if (enterBtn) enterBtn.addEventListener('click', plunge);
    var backBtn = $('#back-hole-btn');
    if (backBtn) backBtn.addEventListener('click', returnToHole);

    var grid = $('#house-grid');
    if (grid) {
      grid.addEventListener('click', function (ev) {
        var card = ev.target && ev.target.closest ? ev.target.closest('.house-card') : null;
        if (!card) return;
        Sound.unlock();
        Sound.knock();
        track('house_click', {
          house_id: card.dataset.houseId,
          house_name: card.dataset.houseName,
          theme: document.body.getAttribute('data-theme')
        });
      });
    }

    /* 하루에 딱 한 번만! — 오늘 이미 토끼굴에 들어왔었으면 바로 장미 미로 정원으로 */
    if (seenRabbitHoleToday()) {
      showHub(false, 'same_day_auto');
    }

    /* 시간이 흐르면 자동 테마 갱신 */
    setInterval(function () { if (themeMode === 'auto') applyTheme(); }, 30000);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        Sound.onHidden();
        flushDwell();
      } else {
        Sound.onVisible();
        if (themeMode === 'auto') applyTheme();
        startDwell();
      }
    });
    window.addEventListener('pagehide', function () { flushDwell(); });
    window.addEventListener('beforeunload', function () { flushDwell(); });

    /* 첫 터치에 오디오 준비 */
    var wake = function () { Sound.unlock(); };
    window.addEventListener('pointerdown', wake, { once: true, passive: true });
    window.addEventListener('keydown', wake, { once: true });

    /* 테스트·디버그용 읽기 전용 손잡이 (화면엔 아무것도 없음) */
    window.LucyPlayhouse = {
      plunge: plunge,
      returnToHole: returnToHole,
      showHub: function () { showHub(false, 'debug'); },
      showEntry: function () { showEntry(false); },
      theme: function () { return document.body.getAttribute('data-theme'); },
      setThemeMode: function (m) { if (MODES.indexOf(m) >= 0) { themeMode = m; applyTheme(); } },
      seenRabbitHoleToday: seenRabbitHoleToday,
      flushDwell: flushDwell
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
