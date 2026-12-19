/* looylooy102.github.io 공용 유입·클릭 추적 (2026-12-19 구축)
 *
 * - 무료(0원): Abacus 카운터 API https://abacus.jasoncameron.dev (가입·로그인·키 없음, CORS 허용)
 * - 표준 파라미터: ?c={content_id}   (content_id 목록·게시물 매핑: notes/content_attribution_map.json)
 * - 카운터 키(형식: {src}__{event}__{object}, 최대 64자):
 *     {content_id}__view__{page}   페이지 도착(세션당 같은 키 1회)
 *     {content_id}__click__{target} 외부 링크 클릭(목적지별: coupang·naver·toss·youtube·postype …)
 *     {content_id}__click__tool-{seg} 자체 도구 페이지(/salary/ 등) 클릭
 *     content_id가 없으면 src = direct
 * - 내부 링크(같은 도메인)를 누르면 ?c={content_id}를 자동으로 이어 붙여
 *   다음 페이지의 도착 카운트가 같은 content_id로 찍히게 한다.
 * - /links/, /blog/, /blog/posts/*.html, /go/ 에서만 불러온다.
 */
(function () {
  'use strict';
  if (window.__TP_INIT) return;
  window.__TP_INIT = true;

  var NS = 'looylooy102-github-io';
  var HIT_BASE = 'https://abacus.jasoncameron.dev/hit/' + NS + '/';
  var CID_RE = /^[a-z0-9][a-z0-9_-]{1,31}$/;

  var ss = null, ls = null;
  try { ss = window.sessionStorage; } catch (e) {}
  try { ls = window.localStorage; } catch (e) {}

  function clip(s, n) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, n) || 'x';
  }

  function queryParam(name) {
    var q = window.location.search || '';
    if (window.URLSearchParams) {
      try { return new URLSearchParams(q).get(name); } catch (e) {}
    }
    var m = new RegExp('[?&]' + name + '=([^&#]*)').exec(q);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : null;
  }

  // 1) 유입 content_id: URL의 ?c= → 같은 세션에서 이어받은 값 → 없음(direct)
  var rawC = queryParam('c');
  var cid = rawC ? clip(rawC, 32) : '';
  if (rawC && CID_RE.test(cid)) {
    try { if (ss) ss.setItem('tp_cid', cid); } catch (e) {}
    try { if (ls) ls.setItem('tp_cid_last', cid); } catch (e) {}
  } else {
    cid = '';
    try { cid = (ss && ss.getItem('tp_cid')) || ''; } catch (e) {}
    if (!CID_RE.test(cid)) cid = '';
  }
  var src = cid || 'direct';

  // 2) 페이지 식별자
  function pageKey() {
    var p = window.location.pathname;
    if (p === '/links/' || p === '/links/index.html') return 'hub';
    if (p === '/blog/' || p === '/blog/index.html') return 'blog';
    var m = /^\/blog\/posts\/([^\/]+)\.html$/.exec(p);
    if (m) return 'blogpost';
    if (p === '/go/' || p === '/go/index.html') return 'go';
    return clip(p.replace(/^\/+|\/+$/g, '').replace(/\//g, '-'), 20) || 'home';
  }
  var page = pageKey();

  // 3) 카운터 증가 (같은 세션·같은 키는 1회만 전송)
  function hit(key) {
    key = clip(key, 64);
    if (!window.fetch || key.length < 3) return null;
    try {
      if (ss && ss.getItem('tp_' + key)) return null;
      if (ss) ss.setItem('tp_' + key, '1');
    } catch (e) {}
    try {
      fetch(HIT_BASE + encodeURIComponent(key), {
        method: 'GET', mode: 'cors', cache: 'no-store', keepalive: true
      }).catch(function () {});
    } catch (e) {}
    return key;
  }

  // 4) 외부 링크 목적지 분류 (a[data-track] 값이 있으면 그 값을 우선 사용)
  var HOST_MAP = [
    ['coupang', /(^|\.)coupang\.com$/],
    ['naver', /(^|\.)naver\.com$|^naver\.me$/],
    ['toss', /(^|\.)toss\.(im|shopping)$/],
    ['postype', /(^|\.)postype\.com$/],
    ['doppket', /(^|\.)doppket\.com$/],
    ['kmong', /(^|\.)kmong\.com$/],
    ['youtube', /(^|\.)youtube\.com$|^youtu\.be$/],
    ['instagram', /(^|\.)instagram\.com$/],
    ['threads', /(^|\.)threads\.(com|net)$/],
    ['tiktok', /(^|\.)tiktok\.com$/],
    ['x', /(^|\.)(x|twitter)\.com$/],
    ['tistory', /(^|\.)tistory\.com$/],
    ['github', /^github\.com$/]
  ];
  function targetOf(host) {
    for (var i = 0; i < HOST_MAP.length; i++) {
      if (HOST_MAP[i][1].test(host)) return HOST_MAP[i][0];
    }
    return 'web-' + clip(host.split('.')[0], 12);
  }

  // 밖에서도 쓸 수 있게 공개 (/go/ 리다이렉트 페이지 등)
  window.TP = { cid: cid, src: src, page: page, hit: hit, clip: clip };

  // 5) 도착(유입) 기록
  hit(src + '__view__' + page);

  // 6) 클릭 처리: 외부 링크는 목적지별 카운트, 내부 링크는 ?c= 이어 붙이기
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a) return;
    var url;
    try { url = new URL(a.getAttribute('href'), window.location.href); } catch (e) { return; }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
    var host = url.hostname.replace(/^www\./, '').toLowerCase();

    if (host === window.location.hostname.replace(/^www\./, '').toLowerCase()) {
      // 내부 이동 — content_id를 이어서 다음 페이지 도착 카운트가 같은 content_id로 찍히게 함
      var seg = (url.pathname.split('/')[1] || '').toLowerCase();
      if (cid && url.pathname !== window.location.pathname && !/\.(png|jpe?g|svg|css|js|xml|txt|ico|pdf|webp|mp4)$/i.test(url.pathname)) {
        url.searchParams.set('c', cid);
        a.setAttribute('href', url.toString());
      }
      if (seg && ['links', 'blog', 'go'].indexOf(seg) === -1) {
        hit(src + '__click__tool-' + clip(seg, 14));
      }
      return;
    }

    var t = a.getAttribute('data-track') || targetOf(host);
    hit(src + '__click__' + clip(t, 20));
  }, true);
})();
