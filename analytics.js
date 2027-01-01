/* ============================================================
   루시의 플레이하우스 — 조용한 통계 도우미 (analytics.js)
   · 화면에는 아무것도 표시하지 않습니다. (방문자 수·숫자 표시 없음)
   · 아래 LUCY_GA4_ID 에 내 GA4 측정 ID('G-XXXXXXXXXX')를 넣으면
     그때부터 이벤트가 GA4로도 전송됩니다. 비워 두면 외부 요청 0 —
     이 기기(localStorage)에만 조용히 기록됩니다.
   · 기록하는 이벤트
       - portal_enter : 장미 미로 정원에 들어왔을 때 (이번 기기 방문 횟수)
       - house_click  : 여섯 집 카드 중 하나를 눌렀을 때 (house_id, house_name)
       - dwell        : 정원에 머문 시간(초) — 화면을 떠날 때/앱 전환 시 기록
   · 주인님 비공개 대시보드: 주소 뒤에 ?stats=1 을 붙이면 열립니다.
   ============================================================ */
window.LUCY_GA4_ID = ''; /* 예: 'G-ABCDE12345' — 발급받은 GA4 측정 ID를 여기에 */

(function () {
  'use strict';

  var STORE_KEY = 'lucy_playhouse_events_v1';
  var MAX_EVENTS = 800;

  var events = load();
  var sending = false;
  var started = false;

  function load() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function save() {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(events)); } catch (e) {}
  }

  function validId(id) {
    return typeof id === 'string' && /^G-[A-Za-z0-9]{4,}$/.test(id.trim());
  }

  function boot() {
    if (started) return;
    started = true;
    var id = (window.LUCY_GA4_ID || '').trim();
    if (!validId(id)) return; /* ID 없음 → 외부 요청 0, 이 기기 기록만 */

    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.appendChild(s);

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id, { send_page_view: false, anonymize_ip: true });
    sending = true;

    /* ID를 켜기 전에 쌓여 있던 이벤트도 한 번에 보냅니다 */
    events.forEach(function (item) {
      window.gtag('event', item.name, item.params);
    });
  }

  function track(name, params) {
    if (!name) return;
    boot();
    var item = { t: Date.now(), name: String(name), params: params || {} };
    events.push(item);
    if (events.length > MAX_EVENTS) events = events.slice(events.length - MAX_EVENTS);
    save();
    if (sending && typeof window.gtag === 'function') {
      window.gtag('event', item.name, item.params);
    }
  }

  function summary() {
    var visits = 0, clicks = {}, names = {}, dwellSum = 0, dwellCount = 0, lastAt = 0;
    var firstAt = 0;
    for (var i = 0; i < events.length; i++) {
      var e = events[i];
      if (!firstAt) firstAt = e.t || 0;
      if (e.t > lastAt) lastAt = e.t;
      if (e.name === 'portal_enter') visits++;
      else if (e.name === 'house_click') {
        var id = (e.params && e.params.house_id) || 'unknown';
        clicks[id] = (clicks[id] || 0) + 1;
        if (e.params && e.params.house_name) names[id] = e.params.house_name;
      } else if (e.name === 'dwell') {
        var ms = Number(e.params && e.params.ms) || 0;
        if (ms > 0) { dwellSum += ms; dwellCount++; }
      }
    }
    var clickTotal = 0;
    Object.keys(clicks).forEach(function (k) { clickTotal += clicks[k]; });
    return {
      visits: visits,
      clicks: clicks,
      names: names,
      clickTotal: clickTotal,
      dwellSum: dwellSum,
      dwellCount: dwellCount,
      avgDwell: dwellCount ? Math.round(dwellSum / dwellCount) : 0,
      totalEvents: events.length,
      firstAt: firstAt,
      lastAt: lastAt
    };
  }

  function clear() {
    events = [];
    try { window.localStorage.removeItem(STORE_KEY); } catch (e) {}
  }

  window.LucyAnalytics = {
    track: track,
    summary: summary,
    clear: clear,
    all: function () { return events.slice(); },
    get queue() { return events.slice(); },
    get enabled() { return sending; },
    reload: boot
  };
})();
