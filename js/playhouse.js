/* ============================================================
   🏡 루시의 플레이하우스 — standalone 6-house world-tour portal · v2.3
   · 🌀 토끼굴 입구 → 🌹 장미 미로 정원 (위에서 내려다본 수채화 미로)
   · 여섯 집은 미로 속 빈 광장 좌표(houses.json → pos.portrait/wide)에
     작은 원형 메달리온으로 놓이고, 가운데 분수 광장엔 루시 & 시계토끼.
   · v2.1: 메달리온을 누르면 요술봉 '따르릉~' 차임과 함께 루시 & 시계토끼가
     분수 광장에서 그 집으로 반짝 가루를 흘리며 달려가 그 집을 열어요.
     (돌아오면 — 뒤로가기·bfcache — 분수 광장에 다시 서 있어요.)
   · v2.3: 토끼굴을 지나 장미 미로 정원에 도착하면 아주 간단한
     '📜 놀이 지침서' 팝업이 톡! (하루 한 번 자동 · 정원 상단 ❓ 버튼으로 다시 보기)
   · houses.json 만 고치면 여섯 집과 자리가 바뀝니다.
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
     🔊 소리 — 부드러운 Web Audio 만 (whoosh·반짝 차임·요술봉 차임·오르골)
     ------------------------------------------------------------ */
  var Sound = (function () {
    var ctx = null, master = null, sfx = null, mus = null;
    /* 🔇 v2.4 — 모든 앱은 소리 OFF에서 시작 (사용자가 직접 켤 때만) */
    var soundOn = false, musicOn = false;
    var musicTimer = null, nextNoteTime = 0, step = 0;
    var MASTER_ON = 0.9, MUS_ON = 0.75;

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
        master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
        sfx = ctx.createGain(); sfx.gain.value = soundOn ? 1 : 0; sfx.connect(master);
        mus = ctx.createGain(); mus.gain.value = 0; mus.connect(master);
      } catch (e) { ctx = null; }
      return ctx;
    }

    /* 🔇 v2.4 — 소리·음악 문을 한 곳에서 여닫는다 (즉시 0, 페이드 잔향 없음) */
    function applyGains() {
      if (!ctx || !master) return;
      var t = ctx.currentTime;
      var mv = (soundOn || musicOn) ? MASTER_ON : 0, sv = soundOn ? 1 : 0, uv = musicOn ? MUS_ON : 0;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(mv, t); master.gain.value = mv;
      sfx.gain.cancelScheduledValues(t);
      sfx.gain.setValueAtTime(sv, t); sfx.gain.value = sv;
      mus.gain.cancelScheduledValues(t);
      mus.gain.setValueAtTime(uv, t); mus.gain.value = uv;
    }

    function unlock() {
      var c = ensure();
      /* 소리·음악이 모두 OFF면 컨텍스트를 깨우지 않는다 */
      if (c && c.state === 'suspended' && (soundOn || musicOn)) { try { c.resume(); } catch (e) {} }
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

    /* 🪄 요술봉 '따르릉~' — 하늘하늘 오르는 오르골 아르페지오 (둔탁한 두드림 없음) */
    function fairyChime() {
      var c = ensure(); if (!c || !soundOn) return; unlock();
      var t0 = c.currentTime + 0.015;
      var notes = [1046.5, 1318.5, 1568.0, 1760.0, 2093.0, 2637.0]; /* C6 E6 G6 A6 C7 E7 */
      for (var i = 0; i < notes.length; i++) {
        bell(notes[i], t0 + i * 0.058, 0.056 + i * 0.003, 0.95 + i * 0.09, sfx);
      }
      /* 아주 여린 반짝임 두 방울 */
      bell(3136.0, t0 + 0.38, 0.02, 0.8, sfx);
      bell(3520.0, t0 + 0.47, 0.016, 0.85, sfx);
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
      if (soundOn) { ensure(); unlock(); }
      applyGains();
      if (!soundOn) { /* 🔇 효과음 OFF — 이미 울린 소리까지 즉시 0 */ }
      return soundOn;
    }

    function setMusic(on) {
      musicOn = !!on;
      var c = ensure();
      if (!c) return musicOn;
      applyGains();
      if (musicOn) {
        unlock();
        step = step || 0;
        startScheduler();
      } else if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
      return musicOn;
    }

    /* 🔇 v2.4 — 앱을 숨기거나 닫을 때: 모든 소리 즉시 정지 + 다시 열어도 저절로 켜지지 않음 */
    function silence() {
      soundOn = false; musicOn = false;
      if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
      applyGains();
      try { if (ctx && ctx.state === 'running') ctx.suspend(); } catch (e) {}
    }
    function onHidden() { silence(); }
    function onVisible() { /* 돌아와도 조용 — 사용자가 버튼을 눌러야 다시 켜진다 */ }

    return {
      unlock: unlock,
      whooshChime: whooshChime,
      fairyChime: fairyChime,
      popDown: popDown,
      softPop: softPop,
      toggleSound: function () { return setSound(!soundOn); },
      toggleMusic: function () { return setMusic(!musicOn); },
      isSoundOn: function () { return soundOn; },
      isMusicOn: function () { return musicOn; },
      silence: silence,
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
      for (var i = 0; i < 30; i++) {
        var sp = document.createElement('span');
        var x = 2 + r1() * 96;
        var y = 1.2 + r1() * 11.2; /* 하늘 띠(위쪽 12%)에만 별이 반짝 */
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
        f.style.top = (20 + r3() * 72).toFixed(2) + '%';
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
     🏡 여섯 집 — houses.json 을 읽어 미로 속 작은 집 메달리온으로
     ------------------------------------------------------------ */
  /* houses.json 을 못 읽었을 때(예: file://)를 위한 최소 안전 목록 */
  var FALLBACK = {
    maze: {
      portrait: { fountain: { x: 48.2, y: 47.8 } },
      wide: { fountain: { x: 50.0, y: 48.3 } }
    },
    houses: [
      { id: 'nj-house', order: 1, name: '🏡 루시의 뉴저지 하얀 집', short: '🏡 뉴저지 하얀 집', url: 'https://lucyssam2000.github.io/lucy-nj-house/', thumb: 'assets/thumbs/nj-house.webp', thumbPos: '42% 50%', pos: { portrait: { x: 28.7, y: 28.8 }, wide: { x: 29.2, y: 29.6 } }, desc: '🎉 초록 지붕 하얀 집, 문이 활짝!', accent: '#5c9a6c', accentDeep: '#3a7350',
        lights: [[32.4, 27.0, 3.8, 9.8], [25.2, 42.4, 3.2, 9.4], [33.4, 42.4, 3.4, 9.6], [42.2, 42.2, 3.2, 9.6], [52.8, 42.6, 2.4, 9.4], [28.4, 61.6, 3.2, 8.6], [53.4, 63.0, 2.8, 9.0]] },
      { id: 'fifthave', order: 2, name: '🗽 루시와 뉴욕 5번가 쇼핑해요', short: '🗽 뉴욕 5번가', url: 'https://lucyssam2000.github.io/lucy-5th/', thumb: 'assets/thumbs/fifthave.webp', thumbPos: '50% 50%', pos: { portrait: { x: 73.6, y: 28.5 }, wide: { x: 71.1, y: 30.6 } }, desc: '🍂 황금빛 가을 5번가 쇼핑 산책!', accent: '#dba53f', accentDeep: '#a87418',
        lights: [[12.0, 62.0, 16.0, 27.0], [42.6, 25.0, 2.6, 6.2], [47.6, 25.0, 2.6, 6.2], [52.6, 25.0, 2.6, 6.2], [58.2, 25.0, 2.6, 6.2], [42.6, 34.0, 2.6, 6.2], [47.6, 34.0, 2.6, 6.2], [52.6, 34.0, 2.6, 6.2], [58.2, 34.0, 2.6, 6.2], [42.2, 43.0, 2.6, 6.2], [47.4, 43.0, 2.6, 6.2], [52.4, 43.0, 2.6, 6.2], [57.6, 43.0, 2.6, 6.2], [43.8, 78.0, 2.8, 7.0], [85.6, 60.0, 3.0, 8.0]] },
      { id: 'paris', order: 3, name: '🇫🇷 루시의 파리 에어비앤비', short: '🇫🇷 파리 에어비앤비', url: 'https://lucyssam2000.github.io/lucy-paris/', thumb: 'assets/thumbs/paris.webp', thumbPos: '20% 50%', pos: { portrait: { x: 14.4, y: 51.0 }, wide: { x: 15.6, y: 51.6 } }, desc: '💙 파란 문 너머 파리 집 놀이방!', accent: '#6f9fd4', accentDeep: '#3f6ea6',
        lights: [[5.0, 12.0, 5.0, 10.5], [27.5, 19.0, 5.0, 13.0], [48.0, 21.0, 5.0, 13.0], [65.0, 24.0, 4.6, 12.5], [78.0, 9.0, 4.6, 11.0], [91.0, 13.0, 4.6, 11.0], [37.2, 76.0, 2.8, 8.0]] },
      { id: 'cherry', order: 4, name: '🌸 루시의 도쿄 마츠리', short: '🌸 도쿄 마츠리', url: 'https://lucyssam2000.github.io/lucy-cherry/', thumb: 'assets/thumbs/cherry.webp', thumbPos: '50% 50%', pos: { portrait: { x: 86.4, y: 50.9 }, wide: { x: 84.6, y: 51.5 } }, desc: '🎌 벚꽃 흩날리는 작은 료칸 놀이방!', accent: '#e888a8', accentDeep: '#b9527a',
        lights: [[20.5, 42.0, 9.0, 11.0], [34.0, 41.0, 21.0, 17.0], [74.8, 43.0, 3.6, 9.5], [48.0, 88.0, 3.6, 11.5], [73.5, 88.0, 3.6, 11.5], [27.0, 86.0, 21.0, 13.0]] },
      { id: 'como', order: 5, name: '🌧️ 루시의 꼬모 별장', short: '🌧️ 꼬모 별장', url: 'https://lucyssam2000.github.io/lucy-como/', thumb: 'assets/thumbs/como.webp', thumbPos: '60% 50%', pos: { portrait: { x: 24.3, y: 78.1 }, wide: { x: 28.0, y: 76.0 } }, desc: '🌧️ 비 내리는 호수 위 통나무 별장!', accent: '#7d97bd', accentDeep: '#49658c',
        lights: [[72.0, 17.0, 14.0, 13.0], [41.5, 52.0, 3.0, 6.5], [46.0, 50.5, 4.0, 7.5], [50.5, 51.5, 4.0, 7.5], [55.5, 47.5, 5.0, 9.0], [61.0, 52.0, 4.0, 7.0], [66.5, 49.5, 4.0, 8.5], [72.0, 51.5, 4.5, 8.0], [77.0, 47.5, 5.0, 10.0], [82.5, 49.5, 4.5, 9.0], [88.5, 49.0, 6.5, 10.5], [93.5, 44.5, 6.0, 11.0], [21.8, 92.0, 2.8, 6.5], [34.0, 93.0, 2.8, 6.5], [41.2, 94.2, 2.8, 6.0]] },
      { id: 'montblanc', order: 6, name: '🏔️ 루시의 몽블랑 산장', short: '🏔️ 몽블랑 산장', url: 'https://lucyssam2000.github.io/lucy-montblanc/', thumb: 'assets/thumbs/montblanc.webp', thumbPos: '45% 50%', pos: { portrait: { x: 75.7, y: 77.9 }, wide: { x: 71.5, y: 77.0 } }, desc: '❄️ 눈 내리는 알프스 산장 여섯 방!', accent: '#d26f72', accentDeep: '#9e3f45',
        lights: [[2.0, 26.0, 8.0, 15.0], [29.0, 17.5, 11.5, 17.5], [59.0, 21.0, 10.0, 18.0], [2.0, 67.5, 9.5, 19.0], [52.5, 67.0, 18.5, 21.0], [45.2, 67.0, 4.0, 11.0], [66.0, 0.0, 7.0, 9.0]] }
    ]
  };

  var POS_FALLBACK = {
    portrait: [[28.7, 28.8], [73.6, 28.5], [14.4, 51.0], [86.4, 50.9], [24.3, 78.1], [75.7, 77.9]],
    wide: [[29.2, 29.6], [71.1, 30.6], [15.6, 51.6], [84.6, 51.5], [28.0, 76.0], [71.5, 77.0]]
  };
  var FOUNTAIN_FALLBACK = { portrait: { x: 48.2, y: 47.8 }, wide: { x: 50.0, y: 48.3 } };

  var housesData = null;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function isWide() {
    try { return window.matchMedia('(min-width: 820px)').matches; } catch (e) { return window.innerWidth >= 820; }
  }
  function layoutName() { return isWide() ? 'wide' : 'portrait'; }

  function sortedHouses() {
    var list = (housesData && Array.isArray(housesData.houses) ? housesData.houses.slice() : []);
    if (!list.length) list = FALLBACK.houses.slice();
    list.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    return list;
  }

  function housePos(h) {
    var L = layoutName();
    var p = h && h.pos && h.pos[L];
    if (p && isFinite(p.x) && isFinite(p.y)) return p;
    var idx = Math.max(0, Math.min(5, ((h && h.order) || 1) - 1));
    var f = POS_FALLBACK[L][idx];
    return { x: f[0], y: f[1] };
  }

  function fountainPos() {
    var L = layoutName();
    var f = housesData && housesData.maze && housesData.maze[L] && housesData.maze[L].fountain;
    if (f && isFinite(f.x) && isFinite(f.y)) return f;
    return FOUNTAIN_FALLBACK[L];
  }

  function renderHouses(data) {
    var map = $('#house-map');
    if (!map) return;
    housesData = data;
    var list = sortedHouses();
    if (!list.length) return;

    var frag = document.createDocumentFragment();
    list.forEach(function (h, i) {
      var pin = document.createElement('a');
      pin.className = 'house-pin';
      pin.href = h.url;
      pin.rel = 'noopener';
      pin.dataset.houseId = h.id;
      pin.dataset.houseName = h.name;
      pin.setAttribute('aria-label', h.name + ' — ' + (h.desc || '') + ' (누르면 시계토끼가 달려가 그 집을 열어요)');
      if (h.accent) pin.style.setProperty('--accent', h.accent);
      if (h.accentDeep) pin.style.setProperty('--accent-deep', h.accentDeep);
      pin.style.setProperty('--bd', (-(i * 0.55)).toFixed(2) + 's');
      pin.style.setProperty('--bt', (4.4 + (i % 3) * 0.35).toFixed(2) + 's');

      /* v2.1 밤 황금 스포트라이트 — 메달리온 뒤에서 은은하게 번지는 무대 조명 */
      var spot = el('span', 'pin-spot');
      spot.setAttribute('aria-hidden', 'true');
      pin.appendChild(spot);

      var fl = el('span', 'pin-float');
      var medal = el('span', 'pin-medal');

      var img = document.createElement('img');
      img.className = 'pin-img';
      img.src = h.thumb;
      img.alt = h.alt || (h.name + ' 수채화 그림');
      img.width = 1134; img.height = 708;
      img.decoding = 'async';
      img.loading = i < 2 ? 'eager' : 'lazy';
      if (h.thumbPos) img.style.objectPosition = h.thumbPos;
      medal.appendChild(img);

      medal.appendChild(el('span', 'pin-night'));

      /* 노을·밤 창문 불빛 — 16:10 썸네일이 원형(정사각) 안에서 잘린 위치에 맞춰 얹기 */
      var lights = el('span', 'pin-lights');
      lights.setAttribute('aria-hidden', 'true');
      var tx = parseFloat(h.thumbPos || '50');
      if (!isFinite(tx)) tx = 50;
      var start = tx * 0.375, span = 62.5; /* 정사각 크롭에 보이는 16:10 이미지의 가로 구간(%) */
      (h.lights || []).forEach(function (L, li) {
        var lx = L[0], ly = L[1], lw = L[2], lh = L[3];
        var visL = Math.max(lx, start), visR = Math.min(lx + lw, start + span);
        if (visR - visL <= 1) return;
        /* 큰 불빛 칸은 작은 창문 크기로 줄여 부드럽게 반짝이게 */
        var wPct = Math.min(visR - visL, 11) / span * 100;
        var hPct = Math.min(lh, 12);
        var cxp = ((visL + visR) / 2 - start) / span * 100;
        var cyp = ly + lh / 2;
        var g = el('i', 'win-glow');
        g.style.left = (cxp - wPct / 2).toFixed(2) + '%';
        g.style.top = (cyp - hPct / 2).toFixed(2) + '%';
        g.style.width = wPct.toFixed(2) + '%';
        g.style.height = hPct.toFixed(2) + '%';
        g.style.setProperty('--gd', (-(li * 0.37)).toFixed(2) + 's');
        g.style.setProperty('--gt', (3.4 + (li % 5) * 0.45).toFixed(2) + 's');
        lights.appendChild(g);
      });
      medal.appendChild(lights);
      medal.appendChild(el('span', 'pin-vignette'));
      fl.appendChild(medal);
      fl.appendChild(el('span', 'pin-label', h.short || h.name));
      pin.appendChild(fl);
      frag.appendChild(pin);
    });

    map.innerHTML = '';
    map.appendChild(frag);
    applyLayout();
  }

  /* 미로 위 좌표(광장 %) — 화면 폭에 따라 세로/가로 미로에 맞춰 다시 놓기 */
  function applyLayout() {
    var map = $('#house-map');
    if (!map) return;
    var list = sortedHouses();
    $$('.house-pin', map).forEach(function (pin, i) {
      var h = null;
      for (var k = 0; k < list.length; k++) if (list[k].id === pin.dataset.houseId) h = list[k];
      if (!h) h = list[i] || {};
      var p = housePos(h);
      pin.style.left = p.x + '%';
      pin.style.top = p.y + '%';
    });
    placeHero();
    drawTrails();
  }

  function placeHero() {
    var f = fountainPos();
    var spot = $('#fountain-spot');
    if (spot) { spot.style.left = f.x + '%'; spot.style.top = f.y + '%'; }
    if (running) return; /* 달려가는 중에는 화면 폭이 바뀌어도 멈추지 않게 */
    var hero = $('#hub-hero');
    if (!hero) return;
    hero.style.left = f.x + '%';
    hero.style.top = f.y + '%';
  }

  /* 가운데 분수 광장 → 여섯 집 광장을 잇는 금빛 발자국 점선 */
  function drawTrails() {
    var stage = $('#maze-stage'), svg = $('#maze-trails');
    if (!stage || !svg) return;
    var W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return;
    var f = fountainPos();
    var cx = f.x / 100 * W, cy = f.y / 100 * H;
    var list = sortedHouses();
    var unit = Math.min(W, H);
    var parts = ['<defs><linearGradient id="trailGold" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#fff3b0"/><stop offset=".55" stop-color="#ffd35e"/><stop offset="1" stop-color="#ffb64a"/>' +
      '</linearGradient></defs>'];
    function spark(x, y, r, delay) {
      var s = 'M' + x.toFixed(1) + ' ' + (y - r).toFixed(1) +
        ' Q' + x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + (x + r).toFixed(1) + ' ' + y.toFixed(1) +
        ' Q' + x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + x.toFixed(1) + ' ' + (y + r).toFixed(1) +
        ' Q' + x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + (x - r).toFixed(1) + ' ' + y.toFixed(1) +
        ' Q' + x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + x.toFixed(1) + ' ' + (y - r).toFixed(1) + ' Z';
      return '<path class="trail-spark" d="' + s + '" style="--sd:' + delay + 's"/>';
    }
    list.forEach(function (house, i) {
      var p = housePos(house);
      var px = p.x / 100 * W, py = p.y / 100 * H;
      var dx = px - cx, dy = py - cy;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = -dy / len, ny = dx / len;
      var bow = len * 0.13 * (i % 2 === 0 ? 1 : -1);
      var mx = (cx + px) / 2 + nx * bow;
      var my = (cy + py) / 2 + ny * bow;
      var d = 'M' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + px.toFixed(1) + ' ' + py.toFixed(1);
      var bx = 0.25 * cx + 0.5 * mx + 0.25 * px;
      var by = 0.25 * cy + 0.5 * my + 0.25 * py;
      var qx = cx + dx * 0.24 + nx * bow * 0.12, qy = cy + dy * 0.24 + ny * bow * 0.12;
      parts.push('<g class="trail" style="--ti:' + (i * 0.6).toFixed(2) + 's">' +
        '<path class="trail-glow" d="' + d + '"/>' +
        '<path class="trail-dots" d="' + d + '"/>' +
        '<path class="trail-dots lite" d="' + d + '"/>' +
        spark(bx, by, Math.max(3.2, unit * 0.013), (-(i * 0.7)).toFixed(2)) +
        spark(qx, qy, Math.max(2.2, unit * 0.008), (-(i * 0.7 + 1.1)).toFixed(2)) +
        '</g>');
    });
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.innerHTML = parts.join('');
  }

  var layoutRaf = 0;
  function scheduleLayout() {
    if (layoutRaf) return;
    layoutRaf = requestAnimationFrame(function () { layoutRaf = 0; applyLayout(); });
  }

  /* ------------------------------------------------------------
     🏃‍♀️💨 v2.1 — 메달리온을 누르면 루시 & 시계토끼가 분수 광장에서
     그 집 메달리온까지 반짝 금빛 가루를 흘리며 달려가요.
     도착하면 같은 탭으로 그 집을 열고(팝업 차단 없음),
     뒤로가기·페이지 복원·앱 복귀 때는 분수 광장으로 쏙 되돌아와요.
     ------------------------------------------------------------ */
  var running = false;
  var runRaf = 0, runTimer = 0, runAnim = null;

  function clearRunDust() {
    var layer = $('#run-dust-layer');
    if (layer) layer.innerHTML = '';
  }

  function resetHeroPosition() {
    if (runAnim) { try { runAnim.cancel(); } catch (e) {} runAnim = null; }
    if (runRaf) { cancelAnimationFrame(runRaf); runRaf = 0; }
    if (runTimer) { clearTimeout(runTimer); runTimer = 0; }
    running = false;
    $$('.house-pin.is-target').forEach(function (p) { p.classList.remove('is-target'); });
    clearRunDust();
    var inner = $('#hub-hero .hero-inner');
    if (inner) inner.style.transform = '';
    var hero = $('#hub-hero');
    var f = fountainPos();
    if (hero) { hero.style.left = f.x + '%'; hero.style.top = f.y + '%'; }
    var spot = $('#fountain-spot');
    if (spot) { spot.style.left = f.x + '%'; spot.style.top = f.y + '%'; }
  }

  function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function runToHouse(pin, href) {
    if (running) return;
    var hero = $('#hub-hero');
    var inner = hero ? $('.hero-inner', hero) : null;
    var stage = $('#maze-stage');
    var layer = $('#run-dust-layer');
    if (!hero || !inner || !stage || !inner.animate) {
      try { Sound.silence(); } catch (e) {}
      try { window.location.assign(href); } catch (e) { window.location.href = href; }
      return;
    }

    running = true;
    var still = reduceMotion;
    var duration = still ? 120 : 850;

    var ex = parseFloat(pin.style.left), ey = parseFloat(pin.style.top);
    if (!isFinite(ex) || !isFinite(ey)) {
      var h = null, list = sortedHouses();
      for (var k = 0; k < list.length; k++) if (list[k].id === pin.dataset.houseId) h = list[k];
      var pp = housePos(h || {});
      ex = pp.x; ey = pp.y;
    }

    pin.classList.add('is-target');

    var sr = stage.getBoundingClientRect();
    var hr = hero.getBoundingClientRect();
    var startCx = hr.x + hr.width / 2 - sr.x;
    var startCy = hr.y + hr.height / 2 - sr.y;
    var targetCx = ex / 100 * sr.width;
    var targetCy = ey / 100 * sr.height;
    var dx = targetCx - startCx, dy = targetCy - startCy;
    var dir = dx < -1 ? -1 : 1; /* 달려가는 쪽을 바라보게 (왼쪽이면 좌우 반전) */
    var dist = Math.sqrt(dx * dx + dy * dy);
    var hops = Math.max(2, Math.min(4, Math.round(dist / 70)));
    var hopH = Math.max(8, hr.height * 0.2);

    var frames = [];
    var N = still ? 2 : 30;
    for (var i = 0; i <= N; i++) {
      var p = i / N, e = easeInOut(p);
      var hop = still ? 0 : Math.abs(Math.sin(e * Math.PI * hops)) * hopH * (1 - e * 0.3);
      frames.push({ transform: 'translate(' + (dx * e).toFixed(2) + 'px,' + (dy * e - hop).toFixed(2) + 'px) scaleX(' + dir + ')' });
    }

    if (layer) layer.innerHTML = '';
    var t0 = 0, lastDust = -1e9, done = false;

    function finish() {
      if (done) return; done = true;
      if (runRaf) { cancelAnimationFrame(runRaf); runRaf = 0; }
      if (runTimer) { clearTimeout(runTimer); runTimer = 0; }
      /* 도착: 스프라이트를 그 집 자리에 딱 서게 해 둔 다음 달리기를 벗김 */
      hero.style.left = ex + '%';
      hero.style.top = ey + '%';
      if (runAnim) { try { runAnim.cancel(); } catch (e) {} runAnim = null; }
      inner.style.transform = '';
      clearRunDust();
      pin.classList.remove('is-target');
      /* 같은 탭 이동 — 팝업 차단 없이 PWA·모바일 크롬 모두에서 안전 */
      try { Sound.silence(); } catch (e) {}   /* 🔇 문 나가기 전에 그 집의 음악·소리 즉시 정지 */
      try { window.location.assign(href); }
      catch (e) { try { window.location.href = href; } catch (e2) {} }
      /* 페이지가 늦게 넘어가도 두 번 달리지 않게 잠금은 잠시 뒤 풀기 (보통은 바로 넘어감) */
      runTimer = setTimeout(function () { running = false; runTimer = 0; }, 4000);
    }

    function tick(now) {
      if (done) return;
      if (!t0) t0 = now;
      if (!still && layer && now - lastDust > 40) {
        lastDust = now;
        var t = Math.min(1, (now - t0) / duration);
        var e = easeInOut(t);
        var hop = Math.abs(Math.sin(e * Math.PI * hops)) * hopH * (1 - e * 0.3);
        var px = startCx + dx * e + (Math.random() * 12 - 6);
        var py = startCy + dy * e - hop + hr.height * 0.3 + (Math.random() * 10 - 5);
        var d = el('span', 'run-dust' + (Math.random() < 0.36 ? ' star' : ''));
        d.style.left = px.toFixed(1) + 'px';
        d.style.top = py.toFixed(1) + 'px';
        layer.appendChild(d);
        d.addEventListener('animationend', function () { if (d.parentNode) d.parentNode.removeChild(d); });
      }
      if (now - t0 < duration + 80) runRaf = requestAnimationFrame(tick);
      else runRaf = 0;
    }
    if (!still) runRaf = requestAnimationFrame(tick);

    try {
      runAnim = inner.animate(frames, { duration: duration, easing: 'linear', fill: 'forwards' });
      runAnim.onfinish = finish;
      runTimer = setTimeout(finish, duration + 220); /* 혹시 onfinish가 오지 않을 때 안전장치 */
    } catch (e) {
      finish();
    }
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
     📜 놀이 지침서 팝업 — 🌀 토끼굴을 지나 🌹 장미 미로 정원에 도착하면 톡!
     · 토끼굴에서 막 도착하면(← 토끼굴 입구로 다시 놀 때도) 뜨고,
       같은 날 바로 정원으로 들어온 날에는 하루에 한 번만 자동으로 떠요.
     · 정원 상단 ❓ 버튼으로 언제든 다시 열 수 있어요.
     ------------------------------------------------------------ */
  var GUIDE_KEY = 'lucy_playhouse_guide_seen_date';
  var guideModal = null, guideTimer = 0, guideHideTimer = 0, guideOpen = false;

  function seenGuideToday() {
    try { return localStorage.getItem(GUIDE_KEY) === todayStr(); } catch (e) { return false; }
  }
  function markGuideToday() {
    try { localStorage.setItem(GUIDE_KEY, todayStr()); } catch (e) {}
  }

  function openGuide(source) {
    if (!guideModal) return;
    if (guideTimer) { clearTimeout(guideTimer); guideTimer = 0; }
    if (guideHideTimer) { clearTimeout(guideHideTimer); guideHideTimer = 0; }
    if (guideOpen) return;
    guideOpen = true;
    markGuideToday();
    guideModal.hidden = false;
    requestAnimationFrame(function () { guideModal.classList.add('show'); });
    var ok = $('#guide-ok');
    if (ok) setTimeout(function () { try { ok.focus({ preventScroll: true }); } catch (e) {} }, 80);
    track('guide_open', { source: source || 'help_button' });
  }

  function closeGuide() {
    if (!guideModal || !guideOpen) return;
    guideOpen = false;
    guideModal.classList.remove('show');
    if (guideHideTimer) clearTimeout(guideHideTimer);
    guideHideTimer = setTimeout(function () {
      guideHideTimer = 0;
      if (!guideOpen) guideModal.hidden = true;
    }, 280);
    var hubBtn = $('#guide-btn');
    if (hubBtn && hubActive()) { try { hubBtn.focus({ preventScroll: true }); } catch (e) {} }
  }

  /* 토끼굴로 돌아갈 때: 아직 뜨지 않은 지침서 예약을 취소하고, 떠 있으면 조용히 닫아요 */
  function cancelGuide() {
    if (guideTimer) { clearTimeout(guideTimer); guideTimer = 0; }
    if (!guideOpen) return;
    guideOpen = false;
    if (guideHideTimer) { clearTimeout(guideHideTimer); guideHideTimer = 0; }
    if (guideModal) { guideModal.classList.remove('show'); guideModal.hidden = true; }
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

      $$('.house-pin').forEach(function (pin, i) {
        if (!pin.animate) return;
        pin.animate([
          { opacity: 0 },
          { opacity: 1 }
        ], { duration: 430, delay: 190 + i * 60, easing: 'ease-out', fill: 'backwards' });
      });
      var heroEl = $('#hub-hero');
      if (heroEl && heroEl.animate) {
        heroEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 520, delay: 160, easing: 'ease-out', fill: 'backwards' });
      }
    }
    scheduleLayout();

    /* 📜 놀이 지침서 — 토끼굴에서 막 도착했거나, 오늘 처음 정원에 온 것이면 톡! */
    if (source === 'rabbit_hole' || !seenGuideToday()) {
      var landed = !!(animate && !reduceMotion && hubScene && hubScene.animate);
      var guideDelay = source === 'rabbit_hole' ? (landed ? 980 : 520) : 420;
      if (guideTimer) clearTimeout(guideTimer);
      guideTimer = setTimeout(function () {
        guideTimer = 0;
        if (hubActive()) openGuide(source === 'rabbit_hole' ? 'rabbit_hole' : 'first_today');
      }, guideDelay);
    }

    track('portal_enter', { source: source || 'rabbit_hole', theme: document.body.getAttribute('data-theme') });
    dwellAcc = 0;
    dwellStart = null;
    startDwell();
    var title = $('.hub-title');
    if (title) { try { title.focus({ preventScroll: true }); } catch (e) {} }
  }

  function showEntry(animate) {
    cancelGuide();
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
    cancelGuide(); /* 돌아가는 중에 지침서가 뒤늦게 튀어나오지 않게 예약도 취소 */
    if (running) resetHeroPosition();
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

    /* 📜 놀이 지침서 팝업 — 버튼·바깥 톡·Esc 로 닫기, 정원 상단 ❓ 로 다시 열기 */
    guideModal = $('#guide-modal');
    if (guideModal) {
      guideModal.addEventListener('click', function (ev) {
        if (ev.target === guideModal) closeGuide(); /* 어두운 바깥을 톡 누르면 닫기 */
      });
    }
    var guideOk = $('#guide-ok');
    if (guideOk) guideOk.addEventListener('click', function () { Sound.unlock(); closeGuide(); });
    var guideBtn = $('#guide-btn');
    if (guideBtn) guideBtn.addEventListener('click', function () {
      Sound.unlock(); Sound.softPop(); openGuide('help_button');
    });
    document.addEventListener('keydown', function (ev) {
      if ((ev.key === 'Escape' || ev.key === 'Esc') && guideOpen) { ev.preventDefault(); closeGuide(); }
    });

    var map = $('#house-map');
    if (map) {
      map.addEventListener('click', function (ev) {
        var pin = ev.target && ev.target.closest ? ev.target.closest('.house-pin') : null;
        if (!pin) return;
        /* 새 탭으로 열기(Ctrl/Cmd/Shift/Alt+클릭)는 브라우저 기본 동작을 살려 둠 */
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
        ev.preventDefault();
        if (running) return;
        Sound.unlock();
        Sound.fairyChime();
        track('house_click', {
          house_id: pin.dataset.houseId,
          house_name: pin.dataset.houseName,
          theme: document.body.getAttribute('data-theme')
        });
        var href = pin.getAttribute('href');
        if (href) runToHouse(pin, href);
      });
    }

    /* 화면 폭이 바뀌면 세로(9:16)·가로(16:9) 미로 좌표로 다시 놓기 */
    window.addEventListener('resize', scheduleLayout);
    window.addEventListener('orientationchange', scheduleLayout);
    try {
      var mqWide = window.matchMedia('(min-width: 820px)');
      if (mqWide.addEventListener) mqWide.addEventListener('change', scheduleLayout);
      else if (mqWide.addListener) mqWide.addListener(scheduleLayout);
    } catch (e) {}

    /* PWA — 오프라인에서도 열리고, HTML·houses.json 은 늘 최신을 먼저 확인 (sw.js) */
    if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
      var regSW = function () {
        try { navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) {}
      };
      if (document.readyState === 'complete') regSW();
      else window.addEventListener('load', regSW);
    }

    /* 하루에 딱 한 번만! — 오늘 이미 토끼굴에 들어왔었으면 바로 장미 미로 정원으로 */
    if (seenRabbitHoleToday()) {
      showHub(false, 'same_day_auto');
    }

    /* 뒤로가기·페이지 복원(bfcache)·앱 복귀 → 루시 & 시계토끼를 분수 광장으로 쏙 */
    window.addEventListener('pageshow', function () { if (hubActive()) resetHeroPosition(); });
    window.addEventListener('popstate', function () { if (hubActive()) resetHeroPosition(); });

    /* 시간이 흐르면 자동 테마 갱신 */
    setInterval(function () { if (themeMode === 'auto') applyTheme(); }, 30000);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        Sound.onHidden();
        syncSoundUI(); syncMusicUI();
        flushDwell();
      } else {
        Sound.onVisible();
        syncSoundUI(); syncMusicUI();
        if (themeMode === 'auto') applyTheme();
        if (hubActive()) resetHeroPosition();
        startDwell();
      }
    });
    window.addEventListener('pagehide', function () { Sound.silence(); syncSoundUI(); syncMusicUI(); flushDwell(); });
    window.addEventListener('beforeunload', function () { Sound.silence(); syncSoundUI(); syncMusicUI(); flushDwell(); });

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
      openGuide: function () { openGuide('debug'); },
      closeGuide: closeGuide,
      isGuideOpen: function () { return guideOpen; },
      seenGuideToday: seenGuideToday,
      flushDwell: flushDwell,
      layout: layoutName,
      refreshLayout: applyLayout,
      runToHouse: runToHouse,
      resetHeroPosition: resetHeroPosition,
      isRunning: function () { return running; },
      chime: function () { Sound.unlock(); Sound.fairyChime(); }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* 📵 롱프레스(길게 누르기) 이미지 저장·복사 메뉴 방지 — 모든 요소·모든 방 (입력칸만 예외) */
(function(){
  'use strict';
  window.addEventListener('contextmenu', function(e){
    var t = e.target;
    if(!t || (t.tagName !== 'INPUT' && t.tagName !== 'TEXTAREA' && !t.isContentEditable)) e.preventDefault();
  }, { capture: true });
  window.addEventListener('dragstart', function(e){
    var t = e.target;
    if(t && t.tagName === 'IMG' && !t.hasAttribute('draggable')) e.preventDefault();
  }, { capture: true });
})();
