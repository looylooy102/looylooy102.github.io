/* =====================================================================
   K-신화 판타지극 : 천부인 RPG — battlefx.js (2.5D 원근 Canvas 전장)
   · K-삼국시대 전장 배경 위에 SD 전투 스프라이트가 서서 치고 박는 액션
   · 마법진 · HP바/약점 실드 · 대시/참격/투사체/빔/번개/충격파/금룡/무지개
   ===================================================================== */
'use strict';

const BFX = (() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = p => 1 - Math.pow(1 - p, 3);
  const easeIn = p => p * p;
  const easeInOut = p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const easeBack = p => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); };
  const rnd = (a, b) => a + Math.random() * (b - a);

  const S = {
    active: false, cv: null, ctx: null, W: 0, H: 0, dpr: 1,
    curB: null, bgImg: null, bgUrl: '', bgLayer: null, theme: 'village',
    units: [], byKey: {}, anims: [], fx: [], shake: 0, shakeX: 0, shakeY: 0,
    time: 0, raf: 0, last: 0, overlay: false, flash: null, starts: {}, key: '', _rc: 0,
    sprites: {},   // url → {img, white, ok, ratio}
    bossBar: null, hover: 0, dimAlpha: 0
  };

  const FONT = '"Noto Sans KR","Noto Sans CJK KR","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif';
  const SERIF = '"Noto Serif KR","Noto Serif CJK KR","Nanum Myeongjo",Batang,serif';

  /* ---------------- 속도·타이밍 ---------------- */
  function spd() { return (typeof state !== 'undefined' && state && state.settings && state.settings.speed === 2) ? 2 : 1; }
  function ms(v) { return Math.max(1, v / spd() * 0.7); }
  function wait(v) { return new Promise(r => setTimeout(r, ms(v))); }
  function run(v, fn) {
    const dur = ms(v);
    const an = { t0: performance.now(), dur, fn, done: false };
    S.anims.push(an);
    return new Promise(res => {
      an.res = res;
      setTimeout(() => { if (!an.done) { an.done = true; try { fn(1); } catch (e) { } res(); } }, dur + 24);
    });
  }

  /* ---------------- 색상 ---------------- */
  function hexToRgb(h) { h = (h || '#ffffff').replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgba(hex, a) { const c = hexToRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function mixHex(a, b, t) { const A = hexToRgb(a), B2 = hexToRgb(b); return 'rgb(' + Math.round(lerp(A[0], B2[0], t)) + ',' + Math.round(lerp(A[1], B2[1], t)) + ',' + Math.round(lerp(A[2], B2[2], t)) + ')'; }

  const FX_COLOR = {
    slash: '#bfe9ff', wind: '#a8f0c0', earth: '#d9a066', dark: '#b07cff', sonic: '#b6ff5c', code: '#7fe0ff', cosmic: '#c49bff',
    gold: '#ffd76b', light: '#ffe6a6', star: '#ffe066', arrow: '#d8f0c8', ice: '#8fe0ff', water: '#6fb8ff', thunder: '#ffe066',
    fire: '#ff8a4d', laser: '#ff7fd0', alchemy: '#ffd76b', music: '#9fe8d0', heal: '#7df0a8', shield: '#8fd8ff', rainbow: '#ffb0e8', beast: '#ffd76b'
  };
  function fxColor(fx) { return FX_COLOR[fx] || '#bfe9ff'; }
  function tierColor(tier, fx) {
    if (tier >= 2) return '#ffe08a';
    // 속성 스킬은 강화 단계가 올라도 고유 속성색 유지 (뇌전=노랑, 화염=주황, 빙결=하늘)
    const elCol = { fire: '#ff9448', ice: '#8fe0ff', thunder: '#ffe45c', water: '#6fb8ff', dark: '#b07cff' }[fx];
    if (elCol) return elCol;
    if (tier >= 1) return '#d0a6ff';
    return fxColor(fx);
  }

  const RANGED_ENEMY = { crow: 1, archer: 1, firespirit: 1, gravity: 1, mirrorwraith: 1, wraith: 1, tracker: 1, mirrorofficer: 1, serpentking: 1, golemking: 0 };

  /* ---------------- 스프라이트 캐시 ---------------- */
  function getSprite(url) {
    if (!url) return null;
    let sp = S.sprites[url];
    if (sp) return sp;
    sp = { img: new Image(), white: null, ok: false, ratio: 0.8, url };
    sp.img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = sp.img.naturalWidth; c.height = sp.img.naturalHeight;
        const x = c.getContext('2d'); x.drawImage(sp.img, 0, 0);
        x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        sp.white = c;
      } catch (e) { }
      sp.ok = true; sp.ratio = sp.img.naturalWidth / Math.max(1, sp.img.naturalHeight);
      layout();
    };
    sp.img.onerror = () => { sp.ok = false; sp.failed = true; };
    sp.img.src = url;
    S.sprites[url] = sp;
    return sp;
  }

  /* ---------------- 배경 ---------------- */
  const THEME_TINT = {
    village: { top: 'rgba(255,196,120,.10)', bot: 'rgba(20,14,8,.55)', amb: '#ffd9a0', ambN: 26, ambType: 'dust' },
    valley: { top: 'rgba(120,220,200,.08)', bot: 'rgba(6,20,18,.58)', amb: '#c8ffe8', ambN: 22, ambType: 'dust' },
    taebaek: { top: 'rgba(140,190,255,.12)', bot: 'rgba(6,12,28,.55)', amb: '#e8f4ff', ambN: 46, ambType: 'snow' },
    fortress: { top: 'rgba(255,110,60,.10)', bot: 'rgba(18,6,4,.60)', amb: '#ffb060', ambN: 44, ambType: 'ember' },
    pvp: { top: 'rgba(255,120,120,.08)', bot: 'rgba(20,8,14,.58)', amb: '#ffc0c8', ambN: 24, ambType: 'dust' }
  };
  const BG_FILES = {
    village: 'assets/img/bg25d_village.webp', valley: 'assets/img/bg25d_valley.webp',
    taebaek: 'assets/img/bg25d_taebaek.webp', fortress: 'assets/img/bg25d_fortress.webp'
  };
  function bgUrlNow(theme) {
    const th = theme || S.theme;
    const base = (th === 'pvp') ? 'fortress' : th;
    const portrait = S.H > S.W * 1.04;
    return 'assets/img/bg25d' + (portrait ? 'p' : '') + '_' + (BG_FILES[base] ? base : 'village') + '.webp';
  }
  function updateBg() {
    if (!S.W) return;
    const u = bgUrlNow();
    if (S.bgUrl === u && S.bgImg && S.bgImg.complete) return;
    S.bgUrl = u; S.bgImg = new Image(); S.bgImg.onload = () => { buildBgLayer(); };
    S.bgImg.src = u;
  }
  function setScene(theme, url) {
    S.theme = THEME_TINT[theme] ? theme : 'village';
    updateBg();
    // 앰비언트 파티클
    const th = THEME_TINT[S.theme];
    S.amb = [];
    for (let i = 0; i < th.ambN; i++) S.amb.push({ x: Math.random(), y: Math.random(), s: rnd(.3, 1), v: rnd(.02, .08), ph: Math.random() * 6.28, r: rnd(1, 2.6) });
  }
  function buildBgLayer() {
    if (!S.W || !S.bgImg || !S.bgImg.complete) return;
    const c = document.createElement('canvas'); c.width = Math.round(S.W * S.dpr); c.height = Math.round(S.H * S.dpr);
    const x = c.getContext('2d'); x.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    const iw = S.bgImg.naturalWidth, ih = S.bgImg.naturalHeight;
    const s = Math.max(S.W / iw, S.H / ih); const dw = iw * s, dh = ih * s;
    x.drawImage(S.bgImg, (S.W - dw) / 2, (S.H - dh) / 2, dw, dh);
    const th = THEME_TINT[S.theme] || THEME_TINT.village;
    // 원근감: 위쪽(먼 곳)은 대기 원근으로 흐리게, 아래쪽(가까운 땅)은 은은하게 밝게
    let g = x.createLinearGradient(0, 0, 0, S.H);
    g.addColorStop(0, 'rgba(10,16,26,.34)'); g.addColorStop(.26, 'rgba(10,16,26,.06)'); g.addColorStop(.55, 'rgba(0,0,0,0)'); g.addColorStop(1, th.bot);
    x.fillStyle = g; x.fillRect(0, 0, S.W, S.H);
    g = x.createRadialGradient(S.W * .5, S.H * .62, 10, S.W * .5, S.H * .62, S.W * .62);
    g.addColorStop(0, th.top); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, S.W, S.H);
    g = x.createRadialGradient(S.W * .5, S.H * .5, Math.min(S.W, S.H) * .35, S.W * .5, S.H * .5, Math.max(S.W, S.H) * .72);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(3,6,12,.62)');
    x.fillStyle = g; x.fillRect(0, 0, S.W, S.H);
    S.bgLayer = c;
  }

  /* ---------------- 레이아웃 ---------------- */
  const E_POS = {
    1: [[0.52, 0.42, 1]],
    2: [[0.37, 0.38, 1], [0.65, 0.38, 1]],
    3: [[0.31, 0.33, 1], [0.53, 0.43, 1], [0.73, 0.34, 1]],
    4: [[0.27, 0.32, 1], [0.43, 0.41, 1], [0.61, 0.42, 1], [0.78, 0.33, 1]],
    5: [[0.23, 0.31, 1], [0.38, 0.38, 1], [0.54, 0.43, 1], [0.70, 0.38, 1], [0.85, 0.31, 1]]
  };
  const A_POS = {
    1: [[0.40, 0.80]],
    2: [[0.34, 0.76], [0.56, 0.86]],
    3: [[0.34, 0.74], [0.55, 0.70], [0.22, 0.90]],
    4: [[0.34, 0.74], [0.55, 0.70], [0.18, 0.88], [0.42, 0.93]],
    5: [[0.34, 0.73], [0.55, 0.69], [0.17, 0.87], [0.42, 0.93], [0.66, 0.87]]
  };
  // 가로·PC(overlay) 모드 전용: 상단 HUD(제목·버튼·보스바) 아래로 적 전원을 내려 전신/머리 위 HP바·실드가 가리지 않게
  const E_POS_O = {
    1: [[0.56, 0.56, 1]],
    2: [[0.42, 0.50, 1], [0.68, 0.50, 1]],
    3: [[0.34, 0.46, 1], [0.56, 0.54, 1], [0.76, 0.47, 1]],
    4: [[0.30, 0.45, 1], [0.46, 0.52, 1], [0.64, 0.53, 1], [0.80, 0.46, 1]],
    5: [[0.26, 0.44, 1], [0.40, 0.50, 1], [0.56, 0.54, 1], [0.72, 0.50, 1], [0.86, 0.44, 1]]
  };
  function horizScale() { return Math.min(S.W, S.H * 1.55); }
  function scAt(y) { const hy = S.H * 0.18; return lerp(0.60, 1.04, clamp((y - hy) / (S.H * 0.90 - hy), 0, 1)); }
  function baseUH() { return horizScale() * 0.205; }
  function stageH() { return S.overlay ? S.H * 0.90 : S.H; }

  function layout() {
    if (!S.W) return;
    const units = S.units;
    // 아군
    const ps = units.filter(u => u.side === 'p');
    const n = ps.length;
    const arrA = A_POS[Math.min(5, Math.max(1, n))] || A_POS[5];
    ps.forEach((u, i) => {
      const p = arrA[i] || arrA[arrA.length - 1];
      u.fx = p[0]; u.fy = p[1]; u.sizeMult = 1;
    });
    // 적군
    const es = units.filter(u => u.side === 'e');
    const hasBoss = es.some(u => u.boss);
    const hasElite = es.some(u => u.elite);
    const ov = S.overlay;
    if (hasBoss && es.length === 3) {
      const b = es.find(u => u.boss);
      const adds = es.filter(u => u !== b);
      if (ov) {
        b.fx = 0.62; b.fy = 0.64; b.sizeMult = 1.45;
        adds.forEach((u, i) => { u.fx = i === 0 ? 0.31 : 0.86; u.fy = i === 0 ? 0.48 : 0.47; u.sizeMult = 0.88; });
      } else {
        b.fx = 0.56; b.fy = 0.40; b.sizeMult = 1.62;
        adds.forEach((u, i) => { u.fx = i === 0 ? 0.27 : 0.84; u.fy = i === 0 ? 0.30 : 0.31; u.sizeMult = 0.94; });
      }
    } else if (hasBoss) {
      if (ov) es.forEach((u, i) => { if (u.boss) { u.fx = 0.62; u.fy = 0.64; u.sizeMult = 1.45; } else { u.fx = 0.28 + 0.24 * i; u.fy = 0.47; u.sizeMult = 0.86; } });
      else es.forEach((u, i) => { if (u.boss) { u.fx = 0.54; u.fy = 0.40; u.sizeMult = 1.62; } else { u.fx = 0.24 + 0.26 * i; u.fy = 0.31; u.sizeMult = 0.92; } });
    } else if (hasElite && es.length === 3) {
      if (ov) es.forEach((u, i) => {
        if (u.elite) { u.fx = 0.40; u.fy = 0.55; u.sizeMult = 1.12; }
        else { u.fx = i === 0 ? 0.68 : 0.84; u.fy = i === 0 ? 0.46 : 0.48; u.sizeMult = 0.92; }
      });
      else es.forEach((u, i) => {
        if (u.elite) { u.fx = 0.35; u.fy = 0.37; u.sizeMult = 1.2; }
        else { u.fx = i === 0 ? 0.62 : 0.79; u.fy = i === 0 ? 0.32 : 0.36; u.sizeMult = 1; }
      });
    } else {
      const arrE = (ov ? E_POS_O : E_POS)[Math.min(5, Math.max(1, es.length))] || (ov ? E_POS_O[3] : E_POS[3]);
      es.forEach((u, i) => { const p = arrE[i] || arrE[arrE.length - 1]; u.fx = p[0]; u.fy = p[1]; u.sizeMult = u.elite ? (ov ? 1.1 : 1.2) : 1; });
    }
    // 신수
    units.filter(u => u.side === 'b').forEach(u => { u.fx = 0.08; u.fy = 0.555; u.sizeMult = 1.0; });
    // 픽셀 환산
    const sh = stageH(), UH = baseUH() * (S.overlay ? 0.84 : 1);
    units.forEach(u => {
      u.hx = u.fx * S.W; u.hy = u.fy * sh;
      u.h = UH * scAt(u.hy) * (u.sizeMult || 1) * (u.extraScale || 1);
      const ratio = u.sp ? u.sp.ratio : 0.82;
      u.w = u.h * clamp(ratio, 0.55, 1.25);
      if (!u.dx) u.dx = 0; if (!u.dy) u.dy = 0; if (!u.kx) u.kx = 0; if (!u.ky) u.ky = 0;
    });
  }

  /* ---------------- 유닛 생성 ---------------- */
  function mkUnit(o) {
    const u = Object.assign({
      side: 'p', idx: 0, ref: null, sp: null, loaded: false, hx: 0, hy: 0, w: 60, h: 80,
      dx: 0, dy: 0, kx: 0, ky: 0, flash: 0, dying: 0, dead: false, phase: Math.random() * 6.28,
      alpha: 1, glow: 0, glowColor: '#ffd76b', hover: 0, rot: 0, sx: 1, sy: 1, alive: true,
      sizeMult: 1, extraScale: 1, ringColor: '#7fd0ff', tier: 0, bond: false, flip: false, isBoss: false, isElite: false
    }, o);
    const sp = getSprite(u.sprite);
    u.sp = sp;
    if (sp && sp.ok) u.loaded = true;
    return u;
  }

  function build() {
    S.units = []; S.byKey = {};
    const B2 = (typeof B !== 'undefined' && B) ? B : null;
    if (!B2) return;
    // 파티
    B2.party.forEach((p, i) => {
      const C = CHARS[p.cid] || {};
      const skin = (typeof bondCostumeOn === 'function') && bondCostumeOn();
      const u = mkUnit({
        key: 'p' + i, side: 'p', idx: i, ref: p, cid: p.cid, name: p.name,
        sprite: C.sprite || (C.img || ''),
        ringColor: (i === 0) ? '#ffd76b' : (i < 2 ? '#8fe0ff' : '#c9a6ff'),
        tier: (typeof weaponEnhOf === 'function') ? (weaponEnhOf(p.cid) >= 8 ? 2 : weaponEnhOf(p.cid) >= 4 ? 1 : 0) : 0,
        gradeColor: (GRADES[C.grade] || GRADES[0]).color,
        el: elemOf((C.skills && C.skills[0] && C.skills[0].fx) || 'slash'),
        bond: !!(B2.bondSet && B2.bondSet[p.cid])
      });
      u.bond = (typeof bondPairMembers === 'function') && !!bondPairMembers()[p.cid];
      S.units.push(u);
    });
    // 적
    B2.enemies.forEach((e, i) => {
      const Tp = ENEMIES[e.key] || {};
      const u = mkUnit({
        key: 'e' + i, side: 'e', idx: i, ref: e, key2: e.key, name: e.name,
        sprite: Tp.sprite || e.art || '',
        flip: !!Tp.flip,
        boss: !!e.isBoss, elite: !!e.isElite, pvp: !!e.pvp,
        ringColor: '#ff7a6b', gradeColor: e.color || '#ff8a80',
        el: e.weak || 'wind'
      });
      S.units.push(u);
    });
    // 수호 신수
    const gid = B2.guardian || (typeof state !== 'undefined' && state.guardian);
    const gb = gid && (typeof beastById === 'function') ? beastById(gid) : null;
    if (gb) {
      const gs = (state.beasts && state.beasts[gid]) || { star: 1, evo: 0 };
      const u = mkUnit({ key: 'b0', side: 'b', idx: 0, ref: gb, name: gb.name, sprite: gb.sprite || gb.img || '', hover: 1, ringColor: gb.color || '#7fd0ff', evo: gs.evo || 0, beastColor: gb.color || '#7fd0ff' });
      u.tier = (gs.evo || 0) >= 2 ? 2 : (gs.evo || 0) === 1 ? 1 : 0;
      S.units.push(u);
    }
    layout();
  }

  /* ---------------- 캔버스 초기화 ---------------- */
  function init(cv) {
    S.cv = cv; S.ctx = cv.getContext('2d');
    S.active = true; S.curB = null; S.units = []; S.byKey = {}; S.fx = []; S.anims = []; S.starts = {};
    if (!S._rbound) {
      S._rbound = true;
      window.addEventListener('resize', () => { if (S.active) resize(); });
      window.addEventListener('orientationchange', () => setTimeout(() => { if (S.active) resize(); }, 250));
    }
    resize();
    if (!S.raf) { S.last = performance.now(); S.raf = requestAnimationFrame(frame); }
  }
  function destroy() {
    S.active = false; if (S.raf) cancelAnimationFrame(S.raf); S.raf = 0; S.cv = null; S.ctx = null; S.units = []; S.fx = []; S.anims = []; S.curB = null;
  }
  function resize() {
    if (!S.cv) return;
    const r = S.cv.getBoundingClientRect();
    const W = Math.max(120, Math.round(r.width)), H = Math.max(80, Math.round(r.height));
    S.dpr = Math.min(1.6, window.devicePixelRatio || 1);
    S.overlay = window.matchMedia && window.matchMedia('(min-aspect-ratio: 1/1)').matches;
    const cw = Math.round(W * S.dpr), ch = Math.round(H * S.dpr);
    if (S.cv.width !== cw || S.cv.height !== ch) { S.cv.width = cw; S.cv.height = ch; }
    if (S.W !== W || S.H !== H) { S.W = W; S.H = H; updateBg(); buildBgLayer(); layout(); }
  }

  /* ---------------- 동기화 ---------------- */
  function sync(battle) {
    if (!S.active) return;
    const B2 = battle !== undefined ? battle : ((typeof B !== 'undefined') ? B : null);
    if (!B2) { S.curB = null; return; }
    if (S.curB !== B2) { S.curB = B2; build(); }
    // 생존/사망 상태 반영
    S.units.forEach(u => {
      if (u.side === 'b') return;
      if (u.ref) {
        const alive = !!u.ref.alive;
        if (!alive && u.alive) { u.alive = false; u.dying = 0.001; spawnPuff(u.hx, u.hy - u.h * 0.4, u.h, '#cfd8e6'); }
        else if (alive && !u.alive) { u.alive = true; u.dying = 0; u.alpha = 1; u.flash = .6; }
        u.alive = alive;
      }
    });
    layout();
  }

  function lookup(ref) {
    if (!ref) return null;
    if (ref.key && S.units.includes(ref)) return ref;
    const key = (ref.kind === 'p' ? 'p' : 'e') + ref.idx;
    return S.units.find(u => u.key === key) || null;
  }
  function allyRefs() { return (typeof B !== 'undefined' && B) ? B.party : []; }
  function enemyRefs() { return (typeof B !== 'undefined' && B) ? B.enemies : []; }

  /* ---------------- FX 헬퍼 ---------------- */
  function addFx(obj) { S.fx.push(obj); return obj; }
  function screenPos(u) { return { x: u.hx + u.dx + u.kx, y: u.hy + u.dy + u.ky }; }
  function shake(amount) { S.shake = Math.max(S.shake, amount); }

  /* ===================== 고밀도 스킬 이펙트 프리미티브 ===================== */
  function dimSet(v) { S.dimTarget = v; }
  // 짧은 역광(림) 플래시
  function fFlashBurst(x, y, r, color, life) {
    addFx({ t0: performance.now(), life: life || 190, draw(ctx, p) {
      const a = Math.pow(1 - p, 2.2); ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const R = r * (0.7 + easeOut(p) * 0.7);
      const g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, 'rgba(255,255,255,' + (0.95 * a) + ')'); g.addColorStop(0.3, rgba(color || '#fff3c4', 0.7 * a)); g.addColorStop(1, rgba(color || '#fff3c4', 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, 6.283); ctx.fill();
      ctx.restore();
    } });
  }
  // 바닥 크랙(금이 쫙 가는 지면 균열) + 지면 빛
  function fCracks(x, y, r, color, life) {
    const arms = 7 + Math.floor(Math.random() * 3); const lines = [];
    for (let i = 0; i < arms; i++) {
      const ang = (i / arms) * 6.283 + rnd(-0.25, 0.25); const len = r * rnd(0.6, 1.15); const pts = [[0, 0]]; let px = 0, py = 0; const segs = 4;
      for (let k = 1; k <= segs; k++) { const t = k / segs; px = Math.cos(ang) * len * t + rnd(-1, 1) * r * 0.09; py = Math.sin(ang) * len * t + rnd(-1, 1) * r * 0.05; pts.push([px, py]); if (k < segs && Math.random() < 0.5) { const ba = ang + rnd(-0.7, 0.7); lines.push({ pts: [[px, py], [px + Math.cos(ba) * len * 0.3, py + Math.sin(ba) * len * 0.22]], d: 0.08 }); } }
      lines.push({ pts, d: 0 });
    }
    addFx({ t0: performance.now(), life: life || 520, draw(ctx, p) {
      const a = p < 0.12 ? p / 0.12 : 1 - Math.pow((p - 0.12) / 0.88, 1.4);
      ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.36); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      // 지면 충격 빛
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * (0.5 + easeOut(p) * 0.7));
      g.addColorStop(0, rgba(color || '#ffd76b', 0.4 * a)); g.addColorStop(1, rgba(color || '#ffd76b', 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * (0.5 + easeOut(p) * 0.7), 0, 6.283); ctx.fill();
      lines.forEach(L => {
        const q = clamp((p - L.d) / 0.35, 0, 1); if (q <= 0) return; const n = Math.max(2, Math.ceil(L.pts.length * easeOut(q)));
        const path = () => { ctx.beginPath(); for (let i = 0; i < n; i++) { const pt = L.pts[Math.min(i, L.pts.length - 1)]; i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1]); } };
        path(); ctx.strokeStyle = rgba(color || '#ffd76b', 0.55 * a); ctx.lineWidth = Math.max(4, r * 0.05); ctx.stroke();
        path(); ctx.strokeStyle = 'rgba(255,250,230,' + (0.95 * a) + ')'; ctx.lineWidth = Math.max(1.5, r * 0.018); ctx.stroke();
      });
      ctx.restore();
    } });
  }
  // 초승달(베지어) 다중 베기 파동 + 잔상 꼬리
  function fSlash(x, y, r, ang, color, tier, life) {
    const echoes = tier >= 2 ? 3 : tier >= 1 ? 2 : 1;
    const spin = (Math.random() < 0.5 ? -1 : 1);
    addFx({ t0: performance.now(), life: life || 270, draw(ctx, p) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let k = 0; k <= echoes; k++) {
        const d = k * 0.09; const q = clamp((p - d) / (1 - d), 0, 1); if (q <= 0) continue;
        const grow = 1 + k * 0.16; const alpha = (1 - Math.pow(q, 2)) * (k === 0 ? 1 : 0.62 - k * 0.07);
        const rr = r * grow, sweep = clamp(easeOut(q) * 1.52, 0, 1.52) * spin;
        const tilt = (k % 2 ? 0.22 : -0.12) * k;
        const a0 = -Math.abs(sweep), a1 = Math.abs(sweep);
        const outer = [], inner = [];
        for (let i = 0; i <= 12; i++) { const t = i / 12, a = lerp(a0, a1, t) * spin + tilt; const w = Math.sin(t * Math.PI); outer.push([-r * 0.22 + Math.cos(a) * rr, Math.sin(a) * rr]); inner.push([-r * 0.22 + Math.cos(a) * rr * (1 - 0.34 * w), Math.sin(a) * rr * (1 - 0.34 * w)]); }
        // 초승달 채움
        ctx.beginPath(); outer.forEach((pt, i) => i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1]));
        for (let i = inner.length - 1; i >= 0; i--) ctx.lineTo(inner[i][0], inner[i][1]); ctx.closePath();
        ctx.fillStyle = rgba(k === 0 ? color : (tier >= 2 ? '#ffd76b' : color), (k === 0 ? 0.5 : 0.3) * alpha); ctx.fill();
        // 넓은 외곽 헤일로
        if (k === 0) { ctx.strokeStyle = rgba(color, 0.55 * alpha); ctx.lineWidth = Math.max(6, rr * 0.2); ctx.beginPath(); outer.forEach((pt, i) => i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])); ctx.stroke(); }
        // 밝은 코어 라인
        ctx.beginPath(); ctx.moveTo(-r * 0.22 + Math.cos(a0 * spin + tilt) * rr * 0.93, Math.sin(a0 * spin + tilt) * rr * 0.93);
        for (let i = 1; i <= 16; i++) { const a = lerp(a0, a1, i / 16) * spin + tilt; ctx.lineTo(-r * 0.22 + Math.cos(a) * rr * 0.93, Math.sin(a) * rr * 0.93); }
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.96 * alpha) + ')'; ctx.lineWidth = Math.max(2, rr * (k === 0 ? 0.07 : 0.04)); ctx.stroke();
        // 선단 잔상 꼬리 (앞쪽 끝에서 뻗는 잔광)
        if (k === 0 && q < 0.75) {
          const ea = a1 * spin + tilt; const ex = -r * 0.22 + Math.cos(ea) * rr, ey = Math.sin(ea) * rr;
          ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + Math.cos(ea) * rr * 0.34 * (1 - q), ey + Math.sin(ea) * rr * 0.34 * (1 - q));
          ctx.strokeStyle = rgba('#ffffff', 0.8 * alpha); ctx.lineWidth = Math.max(2, rr * 0.035); ctx.stroke();
        }
      }
      ctx.restore();
    } });
  }
  // 타격 폭발 (화이트아웃 코어 + 이중 충격파 + 각진 별 스파이크 + 방사 광선)
  function fImpact(x, y, r, color, tier, life) {
    addFx({ t0: performance.now(), life: life || 320, draw(ctx, p) {
      const a = 1 - p; const e = easeOut(p);
      ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter';
      const R = r * (0.55 + e * 1.25);
      // 코어 글로우
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
      g.addColorStop(0, 'rgba(255,255,255,' + (0.85 * a) + ')'); g.addColorStop(0.16, 'rgba(255,255,255,' + (0.55 * a) + ')'); g.addColorStop(0.36, rgba(color, 0.5 * a)); g.addColorStop(0.7, rgba(color, 0.18 * a)); g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.283); ctx.fill();
      // 각진 별 스파이크
      const spikes = tier >= 2 ? 12 : tier >= 1 ? 10 : 7;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) { const ang = i * Math.PI / spikes + 0.25; const rr = (i % 2 ? 0.42 : 1.0) * R * (0.8 + e * 0.45); const px = Math.cos(ang) * rr, py = Math.sin(ang) * rr; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.closePath(); ctx.fillStyle = rgba(i2c(color), 0.2 * a); ctx.fill();
      // 방사 광선
      const n = tier >= 2 ? 22 : tier >= 1 ? 16 : 10;
      for (let i = 0; i < n; i++) {
        const ang = i * (6.283 / n) + 0.3 + p * 0.3;
        const d0 = R * (0.3 + (i % 3) * 0.06), d1 = R * (1.15 + (i % 4) * 0.22);
        ctx.beginPath(); ctx.moveTo(Math.cos(ang) * d0, Math.sin(ang) * d0); ctx.lineTo(Math.cos(ang) * d1, Math.sin(ang) * d1);
        ctx.strokeStyle = rgba(i % 2 ? '#ffffff' : color, 0.9 * a); ctx.lineWidth = Math.max(1.4, r * (i % 3 ? 0.045 : 0.075)); ctx.lineCap = 'round'; ctx.stroke();
      }
      // 이중 충격파 링
      ctx.strokeStyle = rgba('#ffffff', 0.85 * a); ctx.lineWidth = Math.max(2, r * 0.05); ctx.beginPath(); ctx.arc(0, 0, R * (0.7 + p * 0.4), 0, 6.283); ctx.stroke();
      ctx.strokeStyle = rgba(color, 0.7 * a); ctx.lineWidth = Math.max(1.5, r * 0.028); ctx.beginPath(); ctx.arc(0, 0, R * (0.95 + p * 0.7), 0, 6.283); ctx.stroke();
      ctx.restore();
    } });
  }
  function i2c(col) { return col || '#ffffff'; }
  // 지면 충격파(원근 이중 타원) + 먼지
  function fShock(x, y, r, color, life) {
    addFx({ t0: performance.now(), life: life || 480, draw(ctx, p) {
      const a = 1 - p, rx = r * (0.22 + easeOut(p) * 1.35), ry = rx * 0.36;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.283); ctx.strokeStyle = rgba(color, 0.9 * a); ctx.lineWidth = Math.max(2, r * 0.075 * (1 - p * 0.5)); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, y, rx * 0.72, ry * 0.72, 0, 0, 6.283); ctx.strokeStyle = rgba('#ffffff', 0.55 * a); ctx.lineWidth = Math.max(1.5, r * 0.03); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, y, rx * 1.22, ry * 1.22, 0, 0, 6.283); ctx.strokeStyle = rgba(color, 0.5 * (1 - p * 1.2 > 0 ? 1 - p * 1.2 : 0)); ctx.lineWidth = 1.6; ctx.stroke();
      ctx.restore();
    } });
  }
  // 번개 다발 (굵은 주 줄기 + 갈라지는 곁가지 + 지면 스파크)
  function fBolt(x1, y1, x2, y2, color, life, width) {
    const mkPts = (sx, sy, ex, ey, segs, jitter) => { const pts = [[sx, sy]]; for (let i = 1; i < segs; i++) { const t = i / segs; pts.push([lerp(sx, ex, t) + (Math.random() - .5) * jitter, lerp(sy, ey, t) + (Math.random() - .5) * jitter * 0.25]); } pts.push([ex, ey]); return pts; };
    const strands = [[mkPts(x1, y1, x2, y2, 11, Math.min(64, S.W * 0.085)), (width || 5) * 1.0, 0]];
    const nb = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < nb; i++) { const t = rnd(0.25, 0.7); const bx = lerp(x1, x2, t), by = lerp(y1, y2, t); strands.push([mkPts(bx, by, bx + rnd(-1, 1) * S.W * 0.16, by + rnd(0.4, 1) * Math.abs(y2 - y1) * 0.5, 6, Math.min(40, S.W * 0.05)), (width || 5) * 0.55, 0.04 + i * 0.03]); }
    const sparkSeed = []; for (let i = 0; i < 8; i++) sparkSeed.push({ a: rnd(0, 6.28), v: rnd(.5, 1.4) * S.W * 0.18 });
    addFx({ t0: performance.now(), life: life || 300, draw(ctx, p) {
      if (p > 0.8 && Math.random() < 0.5) return;
      const a = 1 - p * p;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      strands.forEach(([pts, w, d]) => {
        const q = clamp((p - d) / 0.5, 0, 1); if (q <= 0) return; const n = Math.max(2, Math.ceil(pts.length * Math.min(1, q * 2.5)));
        const path = (ww, col) => { ctx.beginPath(); for (let i = 0; i < n; i++) { const pt = pts[i]; i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1]); } ctx.strokeStyle = col; ctx.lineWidth = ww; ctx.stroke(); };
        path(w * 3.4, rgba(color, 0.30 * a)); path(w * 1.5, rgba(color, 0.95 * a)); path(w * 0.5, 'rgba(255,255,255,' + (0.98 * a) + ')');
      });
      // 지면 스파크 (낙뢰 지점에서 튀는 전기 잔가지)
      if (p < 0.7) { const sa = (1 - p / 0.7);
        sparkSeed.forEach((sp, i) => { const ex = x2 + Math.cos(sp.a) * sp.v * p, ey = y2 + Math.abs(Math.sin(sp.a)) * sp.v * 0.22 * p + 4; ctx.beginPath(); ctx.moveTo(x2, y2); const mx = (x2 + ex) / 2 + rnd(-7, 7), my = (y2 + ey) / 2 - rnd(3, 12) * sa; ctx.lineTo(mx, my); ctx.lineTo(ex, ey); ctx.strokeStyle = rgba(i % 2 ? '#ffffff' : color, 0.9 * sa); ctx.lineWidth = Math.max(1.2, (width || 5) * 0.3); ctx.stroke(); });
        ctx.beginPath(); ctx.ellipse(x2, y2, S.W * 0.09 * (0.4 + p), S.W * 0.03 * (0.4 + p), 0, 0, 6.283); ctx.strokeStyle = rgba(color, 0.8 * sa); ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.restore();
    } });
  }
  // 빔 (외곽 헤일로 + 흰 코어 + 흐르는 에너지 줄무늬 + 끝단 폭발)
  function fBeam(x1, y1, x2, y2, color, life, width) {
    addFx({ t0: performance.now(), life: life || 320, draw(ctx, p) {
      const a = p < 0.12 ? p / 0.12 : 1 - Math.pow((p - 0.12) / 0.88, 1.5);
      const w = (width || 14) * (0.55 + a * 0.75);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const g = ctx.createLinearGradient(x1, y1, x2, y2);
      g.addColorStop(0, rgba(color, 0.3)); g.addColorStop(0.14, rgba(color, 0.9)); g.addColorStop(1, rgba(color, 0.98));
      const line = (ww, col) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = col; ctx.lineWidth = ww; ctx.stroke(); };
      line(w * 2.4, rgba(color, 0.24 * a)); line(w, g); line(w * 0.9, rgba(color, 0.55 * a)); line(w * 0.34, 'rgba(255,255,255,' + (0.95 * a) + ')');
      // 흐르는 에너지 줄무늬
      ctx.save(); ctx.translate(x1, y1); ctx.rotate(ang);
      for (let i = -2; i <= 2; i++) { const yy = i * w * 0.3; const off = ((p * 6 + i * 0.3) % 1); ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo((x2 - x1) * off, yy); ctx.strokeStyle = rgba('#ffffff', 0.5 * a); ctx.lineWidth = Math.max(1, w * 0.08); ctx.stroke(); }
      ctx.restore();
      ctx.restore();
      fImpact(x2, y2, Math.max(26, w * 2.6), color, 1, 260);
      fFlashBurst(x2, y2, Math.max(40, w * 4), color, 170);
      fShock(x2, y2 + 10, Math.max(30, w * 2.4), color, 340);
    } });
  }
  // 원형 마법진(발밑) — 룬 눈금·삼태극·회전 다중 링
  function fCircle(x, y, r, color, life, kind) {
    addFx({ t0: performance.now(), life: life || 520, draw(ctx, p) {
      const a = p < .18 ? p / .18 : 1 - (p - .18) / .82;
      ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.42); ctx.globalCompositeOperation = 'lighter';
      ctx.rotate(p * 1.4);
      const rr = r * (0.55 + easeOut(p) * 0.55);
      const ring = (rad, lw, al) => { ctx.beginPath(); ctx.arc(0, 0, rad, 0, 6.283); ctx.strokeStyle = rgba(color, al * a); ctx.lineWidth = lw; ctx.stroke(); };
      ring(rr, 8, 0.2); ring(rr, 2.6, 0.9); ring(rr * 0.72, 1.8, 0.75); ring(rr * 1.12, 1.3, 0.5);
      for (let i = 0; i < 12; i++) { const an = i * Math.PI / 6; ctx.beginPath(); ctx.moveTo(Math.cos(an) * rr * 0.78, Math.sin(an) * rr * 0.78); ctx.lineTo(Math.cos(an) * rr * 0.97, Math.sin(an) * rr * 0.97); ctx.strokeStyle = rgba(color, 0.85 * a); ctx.lineWidth = 1.8; ctx.stroke(); }
      if (kind === 'alchemy' || kind === 'star' || kind === 'fire' || kind === 'thunder') {
        ctx.beginPath();
        for (let i = 0; i < 3; i++) { const an = i * 2.094; ctx.moveTo(Math.cos(an) * rr * 0.70, Math.sin(an) * rr * 0.70); ctx.lineTo(Math.cos(an + 2.094) * rr * 0.70, Math.sin(an + 2.094) * rr * 0.70); }
        ctx.strokeStyle = rgba('#ffffff', 0.6 * a); ctx.lineWidth = 1.6; ctx.stroke();
      }
      ctx.restore();
    } });
  }
  // 하늘→지면 낙하 기둥
  function fPillar(x, y, w, color, life) {
    addFx({ t0: performance.now(), life: life || 440, draw(ctx, p) {
      const a = p < .18 ? p / .18 : 1 - Math.pow((p - .18) / .82, 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const ww = w * (0.7 + a * 0.5);
      const g = ctx.createLinearGradient(x - ww / 2, 0, x + ww / 2, 0);
      g.addColorStop(0, rgba(color, 0)); g.addColorStop(.5, rgba(color, 0.82 * a)); g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g; ctx.fillRect(x - ww / 2, -10, ww, y + 10);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.75 * a) + ')'; ctx.fillRect(x - ww * 0.11, -10, ww * 0.22, y + 10);
      ctx.restore();
    } });
  }
  // 화염 불기둥(일렁이는 불혀) + 불티 소용돌이
  function fFlamePillar(x, y, h, color, life) {
    const tongues = []; for (let i = 0; i < 5; i++) tongues.push({ off: rnd(-0.5, 0.5), w: rnd(0.28, 0.52), hh: rnd(0.75, 1.15), ph: rnd(0, 6) });
    const swirl = []; for (let i = 0; i < 26; i++) swirl.push({ a: rnd(0, 6.28), r: rnd(0.25, 1) * h * 0.62, sp: rnd(1.6, 3.4), sz: rnd(1.2, 3.2), up: rnd(0.5, 1.2), d: rnd(0, 0.2) });
    addFx({ t0: performance.now(), life: life || 560, draw(ctx, p) {
      const a = p < .16 ? p / .16 : 1 - Math.pow((p - .16) / .84, 1.6);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      // 불기둥
      tongues.forEach(tg => {
        const bx = x + tg.off * h * 0.5, w = h * tg.w * (0.75 + a * 0.35), hh = h * tg.hh * (0.55 + easeOut(Math.min(1, p * 2.2)) * 0.6);
        const tipX = bx + Math.sin(p * 9 + tg.ph) * w * 0.28, tipY = y - hh;
        const g = ctx.createLinearGradient(0, y, 0, y - hh);
        g.addColorStop(0, rgba('#fff3c4', 0.9 * a)); g.addColorStop(0.32, rgba(color || '#ff8a3d', 0.85 * a)); g.addColorStop(0.75, rgba('#ff4d2e', 0.55 * a)); g.addColorStop(1, rgba('#ff4d2e', 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(bx - w, y);
        ctx.bezierCurveTo(bx - w * 1.05, y - hh * 0.42, bx - w * 0.35, y - hh * 0.6, tipX, tipY);
        ctx.bezierCurveTo(bx + w * 0.4, y - hh * 0.62, bx + w * 1.05, y - hh * 0.45, bx + w, y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,' + (0.5 * a) + ')'; ctx.beginPath(); ctx.ellipse(bx, y - hh * 0.28, w * 0.34, hh * 0.2, 0, 0, 6.283); ctx.fill();
      });
      // 불티 소용돌이
      swirl.forEach(sp => { const tt = Math.max(0, p - sp.d); if (tt <= 0) return; const ang = sp.a + tt * sp.sp * 3.2; const rr = sp.r * (0.4 + tt * 0.8) * Math.cos(tt * 2.2 + sp.a * 0.3); const px = x + Math.cos(ang) * rr, py = y - tt * h * sp.up - Math.sin(ang) * rr * 0.4; ctx.fillStyle = rgba(sp.sz > 2.4 ? '#fff3c4' : (sp.sz > 1.8 ? '#ffb347' : color || '#ff8a3d'), a * (1 - tt * 0.4)); ctx.beginPath(); ctx.arc(px, py, sp.sz * (1 - tt * 0.3), 0, 6.283); ctx.fill(); });
      ctx.restore();
    } });
  }
  // 빙결: 땅에서 솟아오르는 날카로운 얼음 결정 가시 + 냉기 안개
  function fIceSpikes(x, y, r, count, life) {
    const n = count || 7; const sp = [];
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), d = rnd(0.15, 1) * r * 0.8; sp.push({ x: Math.cos(a) * d, y: Math.sin(a) * d * 0.32, h: rnd(0.55, 1.25) * r, w: rnd(0.16, 0.3) * r, tilt: rnd(-0.28, 0.28), d: rnd(0, 0.12) }); }
    sp.sort((A, B) => A.y - B.y);
    addFx({ t0: performance.now(), life: life || 560, draw(ctx, p) {
      ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter';
      // 냉기 안개
      const mist = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.1); mist.addColorStop(0, 'rgba(190,235,255,' + (0.30 * (1 - p)) + ')'); mist.addColorStop(1, 'rgba(190,235,255,0)');
      ctx.fillStyle = mist; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.1, r * 0.4, 0, 0, 6.283); ctx.fill();
      sp.forEach(s => {
        const q = clamp((p - s.d) / 0.28, 0, 1); if (q <= 0) return; const rise = easeOut(q); const al = q * (1 - Math.pow(Math.max(0, (p - 0.35) / 0.65), 1.5));
        const hh = s.h * rise, w = s.w;
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.tilt);
        const g = ctx.createLinearGradient(0, 0, 0, -hh); g.addColorStop(0, rgba('#4aa8ff', 0.85 * al)); g.addColorStop(0.5, rgba('#bfe9ff', 0.9 * al)); g.addColorStop(1, 'rgba(255,255,255,' + (0.95 * al) + ')');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(-w * 0.25, -hh * 0.72); ctx.lineTo(0, -hh); ctx.lineTo(w * 0.3, -hh * 0.68); ctx.lineTo(w, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.85 * al) + ')'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-w * 0.15, -hh * 0.15); ctx.lineTo(0, -hh * 0.95); ctx.stroke();
        ctx.restore();
      });
      ctx.restore();
    } });
  }
  // 부적 문양 마법진 (천부인 궁합기 · 금빛 룬 링 + 삼태극 + 팔괘 눈금)
  function fTalisman(x, y, r, life) {
    addFx({ t0: performance.now(), life: life || 760, draw(ctx, p) {
      const a = p < .15 ? p / .15 : 1 - Math.pow((p - .15) / .85, 1.4);
      ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter';
      const rr = r * (0.6 + easeOut(p) * 0.5);
      // 수평 링
      ctx.save(); ctx.scale(1, 0.4); ctx.rotate(p * 2.0);
      const ring = (rad, lw, al) => { ctx.beginPath(); ctx.arc(0, 0, rad, 0, 6.283); ctx.strokeStyle = rgba('#ffd76b', al * a); ctx.lineWidth = lw; ctx.stroke(); };
      ring(rr, 9, 0.25); ring(rr, 3, 0.95); ring(rr * 0.8, 2, 0.8); ring(rr * 0.5, 2.4, 0.9);
      for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4; ctx.save(); ctx.rotate(an); ctx.strokeStyle = rgba('#fff3c4', 0.9 * a); ctx.lineWidth = 3; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(rr * 0.86, k * 6); ctx.lineTo(rr * 0.97, k * 6); ctx.stroke(); } ctx.restore(); }
      ctx.restore();
      // 중앙 삼태극 문양
      ctx.save(); ctx.rotate(-p * 2.4); const R = rr * 0.34;
      for (let i = 0; i < 3; i++) { ctx.rotate(2.094); ctx.beginPath(); ctx.arc(0, -R * 0.52, R * 0.52, Math.PI, 0); ctx.arc(R * 0.52, 0, R * 0.52, Math.PI, 0, false); ctx.strokeStyle = rgba(i % 2 ? '#ffffff' : '#ffd76b', 0.9 * a); ctx.lineWidth = 3.4; ctx.stroke(); }
      ctx.restore();
      // 상승 부적(룬) 기둥
      ctx.strokeStyle = rgba('#ffe9a8', 0.75 * a); ctx.lineWidth = 1.8;
      for (let i = 0; i < 6; i++) { const an = i * Math.PI / 3 + p * 1.5; ctx.beginPath(); ctx.moveTo(Math.cos(an) * rr * 0.9, Math.sin(an) * rr * 0.9); ctx.lineTo(Math.cos(an) * rr * 0.9, Math.sin(an) * rr * 0.9 - r * (0.3 + 0.5 * p)); ctx.stroke(); }
      ctx.restore();
    } });
  }
  // 금룡 승천 (거대 · 3겹 몸통 + 비늘 · 갈기 · 뿔 · 발톱)
  function fDragon(x, y, size, life) {
    addFx({ t0: performance.now(), life: life || 1000, draw(ctx, p) {
      const a = p < .12 ? p / .12 : 1 - Math.pow((p - .12) / .88, 1.7);
      const cx = x + Math.sin(p * 5.2) * size * 0.36;
      const cy = y - easeOut(p) * size * 1.25;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const N = 30, pts = [];
      for (let i = 0; i < N; i++) { const t = i / (N - 1); pts.push([cx + Math.sin(t * 8.2 + p * 9) * size * 0.26 * (0.35 + t), cy + t * size * 0.88]); }
      // 몸통: 외곽 헤일로 → 금빛 몸 → 백금 코어
      const body = (wf, col) => { ctx.beginPath(); pts.forEach((pt, i) => i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])); ctx.strokeStyle = col; ctx.lineWidth = size * wf * (1 - p * 0.3); ctx.stroke(); };
      body(0.30, rgba('#ff9d2e', 0.22 * a)); body(0.17, rgba('#ffb347', 0.72 * a)); body(0.085, rgba('#ffe9a8', 0.95 * a)); body(0.03, 'rgba(255,255,255,' + (0.95 * a) + ')');
      // 등줄기 비늘 불꽃
      for (let i = 4; i < N; i += 2) { const q = pts[i], q0 = pts[i - 1]; const ang = Math.atan2(q[1] - q0[1], q[0] - q0[0]); ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] - Math.cos(ang - 1.2) * size * 0.13, q[1] - Math.sin(ang - 1.2) * size * 0.13); ctx.strokeStyle = rgba(i % 4 ? '#ffd76b' : '#fff3c4', 0.85 * a); ctx.lineWidth = size * 0.022; ctx.stroke(); }
      // 머리 (뿔 · 수염 · 눈)
      const h0 = pts[0], h1 = pts[4]; const ang = Math.atan2(h1[1] - h0[1], h1[0] - h0[0]);
      ctx.save(); ctx.translate(h0[0], h0[1]); ctx.rotate(ang + Math.PI);
      ctx.fillStyle = rgba('#fff1c2', a); ctx.beginPath(); ctx.ellipse(0, -size * 0.045, size * 0.15, size * 0.095, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = rgba('#ffe066', a); ctx.beginPath(); ctx.ellipse(size * 0.07, -size * 0.05, size * 0.085, size * 0.06, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = rgba('#ffd76b', a); ctx.lineWidth = size * 0.026;
      ctx.beginPath(); ctx.moveTo(size * 0.06, -size * 0.11); ctx.lineTo(size * 0.2, -size * 0.22); ctx.moveTo(-size * 0.02, -size * 0.125); ctx.lineTo(-size * 0.06, -size * 0.25); ctx.stroke();
      ctx.lineWidth = size * 0.014; ctx.beginPath(); ctx.moveTo(size * 0.1, -size * 0.02); ctx.quadraticCurveTo(size * 0.26, 0.0, size * 0.32, -size * 0.1); ctx.moveTo(size * 0.08, 0.03); ctx.quadraticCurveTo(size * 0.24, size * 0.07, size * 0.3, 0.02); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(size * 0.075, -size * 0.075, size * 0.018, 0, 6.283); ctx.fill();
      ctx.restore();
      // 비늘 불꽃 입자
      for (let i = 0; i < 22; i++) { const q = pts[Math.floor((i / 22) * (N - 1))]; ctx.fillStyle = rgba(i % 2 ? '#fff3c4' : '#ffb347', 0.85 * a); ctx.beginPath(); ctx.arc(q[0] + rnd(-1, 1) * size * 0.1, q[1] + rnd(-1, 1) * size * 0.06, size * 0.017, 0, 6.283); ctx.fill(); }
      ctx.restore();
    } });
  }
  function fRainbow(x, y, r, life) {
    const cols = ['#ff6b6b', '#ffb347', '#ffe066', '#7ee787', '#7fd6ff', '#b07cff', '#ff8fd0'];
    addFx({ t0: performance.now(), life: life || 700, draw(ctx, p) {
      const a = 1 - p; ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter';
      cols.forEach((c, i) => { ctx.strokeStyle = rgba(c, 0.6 * a); ctx.lineWidth = Math.max(2, r * 0.065 * (1 - p * 0.35)); ctx.beginPath(); ctx.arc(0, 0, r * (0.25 + easeOut(p) * 0.95) - i * r * 0.048, 0, 6.283); ctx.stroke(); });
      // 반짝임 별가루
      for (let i = 0; i < 14; i++) { const an = i * 0.9 + p * 2; const rr = r * (0.3 + easeOut(p)) * (0.6 + (i % 3) * 0.15); ctx.fillStyle = rgba(cols[i % cols.length], 0.85 * a); ctx.beginPath(); ctx.arc(Math.cos(an) * rr, Math.sin(an) * rr, Math.max(1.4, r * 0.02), 0, 6.283); ctx.fill(); }
      ctx.restore();
    } });
  }
  // 방패 파편 (브레이크)
  function fShards(x, y, color, life) {
    const bits = [];
    for (let i = 0; i < 20; i++) bits.push({ vx: rnd(-1, 1) * 170, vy: rnd(-1.5, -.2) * 140, rot: rnd(0, 6), vr: rnd(-9, 9), s: rnd(.5, 1.3), d: rnd(0, .12) });
    addFx({ t0: performance.now(), life: life || 640, draw(ctx, p, dt, raw) {
      const t = (raw - this.t0) / 1000;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      bits.forEach(b => {
        const tt = Math.max(0, t - b.d);
        const bx = x + b.vx * tt, by = y + b.vy * tt + 340 * tt * tt;
        const al = clamp(1 - tt / 0.64, 0, 1);
        ctx.save(); ctx.translate(bx, by); ctx.rotate(b.rot + b.vr * tt);
        ctx.fillStyle = rgba(color, al * 0.85); ctx.beginPath(); ctx.moveTo(0, -4 * b.s); ctx.lineTo(3.4 * b.s, 0); ctx.lineTo(0, 4.4 * b.s); ctx.lineTo(-3.2 * b.s, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = rgba('#ffffff', al); ctx.beginPath(); ctx.arc(0, 0, 1.8 * b.s, 0, 6.283); ctx.fill();
        ctx.restore();
        if (tt < 0.25) { ctx.fillStyle = rgba(color, al * 0.5); ctx.beginPath(); ctx.arc(bx - b.vx * tt * 0.12, by - b.vy * tt * 0.12, 2.4 * b.s, 0, 6.283); ctx.fill(); }
      });
      ctx.restore();
    } });
  }
  function fSparkBurst(x, y, color, n, spd0, life) {
    const ps = [];
    const N = Math.round((n || 12) * 1.5);
    for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, v = rnd(.35, 1.1) * (spd0 || 120) * 1.35; ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, r: rnd(1.4, 3.8), c: Math.random() < .4 ? '#ffffff' : color }); }
    addFx({ t0: performance.now(), life: life || 520, draw(ctx, p) {
      const a = 1 - p; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ps.forEach(q => { const px = q.x + q.vx * p * 0.9, py = q.y + q.vy * p * 0.9 + 60 * p * p; ctx.strokeStyle = rgba(q.c, a * 0.7); ctx.lineWidth = q.r * (1 - p * .4); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - q.vx * 0.09, py - q.vy * 0.09); ctx.stroke(); ctx.fillStyle = rgba(q.c, a); ctx.beginPath(); ctx.arc(px, py, q.r * (1 - p * .45), 0, 6.283); ctx.fill(); });
      ctx.restore();
    } });
  }
  function fHeal(x, y, h, color) {
    addFx({ t0: performance.now(), life: 760, draw(ctx, p) {
      const a = p < .2 ? p / .2 : 1 - (p - .2) / .8;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const ring = ctx.createRadialGradient(x, y, 0, x, y, h * 0.9 * (0.5 + p)); ring.addColorStop(0, rgba(color || '#7df0a8', 0.28 * a)); ring.addColorStop(1, rgba(color || '#7df0a8', 0)); ctx.fillStyle = ring; ctx.beginPath(); ctx.ellipse(x, y, h * 0.5, h * 0.16, 0, 0, 6.283); ctx.fill();
      for (let i = 0; i < 9; i++) {
        const dx = Math.sin(i * 2.4 + p * 5) * h * 0.28; const yy = y - h * 0.12 - p * h * 0.9 - (i % 3) * h * 0.16;
        ctx.fillStyle = rgba(color || '#7df0a8', 0.92 * a);
        ctx.fillRect(x + dx - 1.8, yy - h * 0.055, 3.6, h * 0.11); ctx.fillRect(x + dx - h * 0.055, yy - 1.8, h * 0.11, 3.6);
      }
      ctx.restore();
    } });
  }
  function fShieldHex(x, y, h, color) {
    addFx({ t0: performance.now(), life: 600, draw(ctx, p) {
      const a = p < .22 ? p / .22 : 1 - (p - .22) / .78;
      const R = h * (0.54 + easeOut(p) * 0.14);
      ctx.save(); ctx.translate(x, y - h * 0.5); ctx.globalCompositeOperation = 'lighter';
      const hex = (rad, lw, al) => { ctx.beginPath(); for (let i = 0; i < 6; i++) { const an = i * Math.PI / 3 + Math.PI / 6; const px = Math.cos(an) * rad, py = Math.sin(an) * rad * 1.15; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.closePath(); ctx.strokeStyle = rgba(color || '#8fd8ff', al * a); ctx.lineWidth = lw; ctx.stroke(); };
      hex(R, 9, 0.25); hex(R, 2.6, 0.95); hex(R * 0.8, 1.4, 0.6);
      ctx.fillStyle = rgba(color || '#8fd8ff', 0.14 * a); ctx.beginPath(); for (let i = 0; i < 6; i++) { const an = i * Math.PI / 3 + Math.PI / 6; const px = Math.cos(an) * R, py = Math.sin(an) * R * 1.15; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.closePath(); ctx.fill();
      ctx.restore();
    } });
  }
  function spawnPuff(x, y, h, color) {
    const ps = []; for (let i = 0; i < 12; i++) ps.push({ x: x + rnd(-.25, .25) * h, y: y + rnd(-.2, .2) * h, r: rnd(.08, .22) * h, vy: rnd(-30, -70), vx: rnd(-20, 20) });
    addFx({ t0: performance.now(), life: 540, draw(ctx, p) {
      ctx.save(); ctx.globalAlpha = (1 - p) * 0.55; ctx.fillStyle = color || '#cfd8e6';
      ps.forEach(q => { ctx.beginPath(); ctx.arc(q.x + q.vx * p, q.y + q.vy * p, q.r * (0.5 + p), 0, 6.283); ctx.fill(); });
      ctx.restore();
    } });
  }
  // 투사체
  function addProj(o) {
    // o: x1,y1,x2,y2,dur,color,kind ('fire'|'ice'|'orb'|'arrow'|'laser'|'dark'|'star'|'water'|'wind'|'sonic'|'alchemy'|'code'), size
    const t0 = performance.now(), dur = ms(o.dur || 220);
    const obj = { t0, dur, o, draw(ctx, p, dt, raw) {
      const t = clamp((raw - t0) / dur, 0, 1);
      const e = easeInOut(t);
      const x = lerp(o.x1, o.x2, e), y = lerp(o.y1, o.y2, e) - Math.sin(t * Math.PI) * (o.arc || 0);
      const ang = Math.atan2(o.y2 - o.y1, o.x2 - o.x1);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const col = o.color || '#ffd76b', sz = o.size || 14;
      // 잔상
      for (let k = 5; k >= 1; k--) {
        const tt = clamp(t - k * 0.05, 0, 1), ex = easeInOut(tt);
        const tx = lerp(o.x1, o.x2, ex), ty = lerp(o.y1, o.y2, ex) - Math.sin(tt * Math.PI) * (o.arc || 0);
        ctx.fillStyle = rgba(col, 0.16 * (1 - k / 6)); ctx.beginPath(); ctx.arc(tx, ty, sz * (1 - k * 0.11), 0, 6.283); ctx.fill();
      }
      if (o.kind === 'arrow') {
        ctx.translate(x, y); ctx.rotate(ang);
        ctx.strokeStyle = rgba(col, 0.9); ctx.lineWidth = Math.max(2, sz * 0.22); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-sz * 2.2, 0); ctx.lineTo(sz * 1.4, 0); ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(sz * 2.1, 0); ctx.lineTo(sz * 0.9, -sz * 0.42); ctx.lineTo(sz * 0.9, sz * 0.42); ctx.closePath(); ctx.fill();
      } else {
        const g = ctx.createRadialGradient(x, y, 0, x, y, sz * 1.5);
        g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, rgba(col, 0.95)); g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, sz * 1.5, 0, 6.283); ctx.fill();
        if (o.kind === 'star' || o.kind === 'ice') {
          ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.6;
          for (let i = 0; i < 4; i++) { const a2 = ang + i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(x - Math.cos(a2) * sz * 1.7, y - Math.sin(a2) * sz * 1.7); ctx.lineTo(x + Math.cos(a2) * sz * 1.7, y + Math.sin(a2) * sz * 1.7); ctx.stroke(); }
        }
      }
      ctx.restore();
    } };
    S.fx.push(obj);
    return obj;
  }

  /* ---------------- 유닛 피격/반동 ---------------- */
  function hitReact(u, dirAng, power) {
    if (!u) return;
    u.flash = 1;
    const kb = (power || 1) * u.h * 0.16;
    u.kx += Math.cos(dirAng) * kb; u.ky += Math.sin(dirAng) * kb * 0.45;
    shake(3 + (power || 1) * 4);
  }
  function glow(u, color) { u.glow = 1; u.glowColor = color || '#ffd76b'; }

  /* =====================================================================
     공격 안무
     ===================================================================== */
  function styleFor(fx) {
    switch (fx) {
      case 'arrow': return 'shot';
      case 'laser': return 'beam';
      case 'thunder': return 'thunder';
      case 'fire': case 'ice': case 'water': case 'star': case 'light': case 'alchemy': case 'music': case 'rainbow': return 'cast';
      case 'heal': case 'shield': return 'support';
      default: return 'melee';
    }
  }

  async function holdMove(a, tx, ty, durMs, ease) {
    const x0 = a.dx, y0 = a.dy, gx = tx - a.hx, gy = ty - a.hy;
    await run(durMs, p => { const e = (ease || easeOut)(p); a.dx = lerp(x0, gx, e); a.dy = lerp(y0, gy, e); });
  }
  function approachPoint(a, t) {
    const tx = t.hx + t.dx, ty = t.hy + t.dy;
    const ax = a.hx, ay = a.hy;
    const d = Math.max(1, Math.hypot(tx - ax, ty - ay));
    const stand = t.w * 0.46 + a.w * 0.30;
    const f = Math.min(0.82, stand / d);
    return { x: tx + (ax - tx) * f, y: ty + (ay - ty) * f - t.h * 0.02 };
  }

  async function meleeSingle(a, t, opts, hitIdx) {
    const fx = opts.fx || 'slash'; const color = opts.color || fxColor(fx); const tier = opts.tier || 0;
    const pt = approachPoint(a, t);
    const ang = Math.atan2((t.hy + t.dy) - (a.hy + a.dy), (t.hx + t.dx) - (a.hx + a.dx));
    dimSet(0.30);
    // 살짝 뒤로 당겼다가
    await run(70, p => { a.dx = lerp(0, -Math.cos(ang) * a.h * 0.08, p); a.dy = lerp(0, -Math.sin(ang) * a.h * 0.05, p); });
    // 대시!
    await holdMove(a, pt.x, pt.y, opts.dashMs || 150, easeOut);
    // 참격 + 타격
    const cx = t.hx + t.dx, cy = t.hy + t.dy - t.h * 0.46;
    fFlashBurst(cx, cy, t.h * 0.9, color, 150);
    fSlash(cx, cy, t.h * 0.86, ang, color, tier, 270);
    fSlash(cx, cy, t.h * 0.74, ang + (Math.random() < .5 ? 1.15 : -1.15), color, tier, 240);
    if (fx === 'dark' || fx === 'code') { fSlash(cx, cy, t.h * 0.78, ang + 1.5, color, tier, 250); fShock(t.hx, t.hy, t.h * 1.0, color, 420); }
    if (fx === 'sonic') { fSlash(cx, cy, t.h * 0.7, ang - 1.0, color, tier, 220); fShock(t.hx, t.hy, t.h * 0.9, color, 380); }
    if (fx === 'earth') { fShock(t.hx, t.hy, t.h * 1.05, '#e0b070', 420); fCracks(t.hx, t.hy, t.h * 1.15, '#e0b070', 480); }
    if (fx === 'fire') { fFlamePillar(t.hx, t.hy, t.h * 1.5, color, 520); }
    if (fx === 'ice') { fIceSpikes(t.hx, t.hy, t.h * 0.95, 7, 520); }
    if (fx === 'thunder') { fBolt(cx + rnd(-18, 18), -8, cx, cy, color, 300, Math.max(4, S.W * 0.012)); fBolt(cx + rnd(-30, 30), -8, cx + rnd(-14, 14), cy + t.h * 0.2, color, 260, Math.max(3, S.W * 0.008)); fCracks(t.hx, t.hy, t.h * 0.9, color, 420); }
    fImpact(cx, cy, t.h * (tier >= 2 ? 1.1 : 0.8), color, tier, 320);
    fShock(t.hx, t.hy, t.h * (tier >= 2 ? 1.2 : 0.95), color, 420);
    fCracks(t.hx, t.hy, t.h * (tier >= 2 ? 1.35 : 1.0), color, 480);
    fSparkBurst(cx, cy, color, tier >= 2 ? 18 : 12, 170, 440);
    if (tier >= 2) { fDragon(cx, cy + t.h * 0.35, S.H * 0.58, 950); fRainbow(cx, cy, S.H * 0.42, 680); fTalisman(t.hx, t.hy, t.h * 1.5, 720); }
    shake(tier >= 2 ? 12 : 6);
    if (opts.onHit) opts.onHit(t.ref, hitIdx);
    hitReact(t, ang, tier >= 2 ? 1.5 : 1);
    await run(opts.holdMs || 120, p => { });
    dimSet(0);
  }

  async function meleeAoe(a, targets, opts) {
    const fx = opts.fx || 'slash'; const color = opts.color || fxColor(fx); const tier = opts.tier || 0;
    const alive = targets.filter(x => x && x.alive !== false);
    if (!alive.length) return;
    let cx = 0, cy = 0, topY = 1e9;
    alive.forEach(t => { cx += t.hx + t.dx; cy += t.hy + t.dy; topY = Math.min(topY, t.hy); });
    cx = cx / alive.length; cy = cy / alive.length + alive[0].h * 0.50;
    const ang0 = Math.atan2((alive[0].hy + alive[0].dy) - a.hy, (alive[0].hx + alive[0].dx) - a.hx);
    await run(70, p => { a.dx = lerp(0, -Math.cos(ang0) * a.h * 0.09, p); a.dy = lerp(0, -Math.sin(ang0) * a.h * 0.05, p); });
    dimSet(0.32);
    await holdMove(a, cx - Math.cos(ang0) * alive[0].h * 0.5, cy, opts.dashMs || 170, easeOut);
    // 첫 번째 타격은 화면을 가로지르는 광역 참격
    for (let i = 0; i < alive.length; i++) {
      const t = alive[i]; if (!t) continue;
      const tx = t.hx + t.dx, ty = t.hy + t.dy - t.h * 0.46;
      const ang = Math.atan2(ty - (a.hy + a.dy - a.h * 0.46), tx - (a.hx + a.dx));
      fFlashBurst(tx, ty, t.h * 0.9, color, 150);
      fSlash(tx, ty, t.h * 0.86, ang + (i % 2 ? 0.5 : -0.4), color, tier, 280);
      fSlash(tx, ty, t.h * 0.72, ang + (i % 2 ? -0.9 : 0.9), color, tier, 240);
      fImpact(tx, ty, t.h * (tier >= 2 ? 1.05 : 0.8), color, tier, 320);
      fCracks(t.hx, t.hy, t.h * (tier >= 2 ? 1.2 : 0.95), color, 460);
      if (fx === 'fire') { fFlamePillar(t.hx, t.hy, t.h * 1.35, color, 500); }
      if (fx === 'ice') { fIceSpikes(t.hx, t.hy, t.h * 0.9, 6, 500); }
      if (fx === 'thunder') { fBolt(tx + rnd(-18, 18), -8, tx, ty, color, 280, Math.max(4, S.W * 0.012)); }
      fSparkBurst(tx, ty, color, 12, 160, 420);
      if (i > 0) await run(60, p => { });
      if (opts.onHit) opts.onHit(t.ref, 0);
      hitReact(t, ang, tier >= 2 ? 1.4 : 1);
    }
    // 마무리 폭발
    fFlashBurst(cx, cy - alive[0].h * 0.3, S.H * 0.5, color, 220);
    fImpact(cx, cy - alive[0].h * 0.3, S.H * 0.44, color, Math.max(1, tier), 460);
    fShock(cx, cy + alive[0].h * 0.35, S.H * 0.52, color, 520);
    fCracks(cx, cy + alive[0].h * 0.35, S.H * 0.42, color, 560);
    if (tier >= 2) { fDragon(cx, cy, S.H * 0.6, 980); fRainbow(cx, cy - alive[0].h * 0.2, S.H * 0.46, 720); fTalisman(cx, cy + alive[0].h * 0.3, S.H * 0.36, 760); }
    shake(tier >= 2 ? 14 : 8);
    await run(180, p => { });
    await holdMove(a, a.hx, a.hy, 190, easeInOut);
    dimSet(0);
  }

  async function castCharge(a, fx, color, durMs) {
    fCircle(a.hx + a.dx, a.hy + a.dy, a.h * 0.62, color, (durMs || 200) + 260, fx);
    await run(durMs || 190, p => { a.glow = Math.max(a.glow, p); a.glowColor = color; a.sy = 1 + Math.sin(p * Math.PI) * 0.04; });
    a.sy = 1;
  }

  async function shotSingle(a, t, opts, hitIdx) {
    const fx = opts.fx || 'arrow'; const color = opts.color || fxColor(fx); const tier = opts.tier || 0;
    await castCharge(a, fx, color, opts.chargeMs || 160);
    const from = { x: a.hx + a.dx + (t.hx > a.hx ? 1 : -1) * a.w * 0.22, y: a.hy + a.dy - a.h * 0.52 };
    const to = { x: t.hx + t.dx, y: t.hy + t.dy - t.h * 0.46 };
    const dur = opts.projMs || 200;
    addProj({ x1: from.x, y1: from.y, x2: to.x, y2: to.y, dur, color, kind: fx === 'arrow' ? 'arrow' : fx === 'ice' ? 'ice' : fx === 'star' ? 'star' : fx === 'fire' ? 'fire' : 'orb', size: Math.max(7, a.h * 0.10), arc: fx === 'arrow' ? 0 : -a.h * 0.12 });
    await wait(dur * 0.92);
    dimSet(0.26);
    fFlashBurst(to.x, to.y, t.h * 0.85, color, 150);
    fImpact(to.x, to.y, t.h * (tier >= 2 ? 1.0 : 0.78), color, tier, 320);
    fShock(t.hx, t.hy, t.h * 0.95, color, 400);
    fCracks(t.hx, t.hy, t.h * 0.9, color, 440);
    if (fx === 'fire') { fFlamePillar(t.hx, t.hy, t.h * 1.3, color, 480); fSparkBurst(to.x, to.y, '#ffb347', 16, 170); }
    if (fx === 'ice') { fIceSpikes(t.hx, t.hy, t.h * 0.85, 6, 480); fSparkBurst(to.x, to.y, '#bfe9ff', 12, 140); }
    if (fx === 'thunder') { fBolt(to.x + rnd(-16, 16), -8, to.x, to.y, color, 280, Math.max(4, S.W * 0.011)); }
    if (fx === 'star' || fx === 'alchemy') fCircle(t.hx, t.hy, t.h * 0.9, color, 480, fx);
    if (tier >= 2) { fDragon(to.x, to.y + t.h * 0.3, S.H * 0.52, 900); fRainbow(to.x, to.y, S.H * 0.38, 640); fTalisman(t.hx, t.hy, t.h * 1.3, 680); }
    shake(tier >= 2 ? 10 : 5);
    dimSet(0);
    if (opts.onHit) opts.onHit(t.ref, hitIdx);
    hitReact(t, Math.atan2(to.y - from.y, to.x - from.x), tier >= 2 ? 1.3 : 0.9);
    await run(opts.holdMs || 110, p => { });
  }

  async function castAoe(a, targets, opts) {
    const fx = opts.fx || 'fire'; const color = opts.color || fxColor(fx); const tier = opts.tier || 0;
    await castCharge(a, fx, color, opts.chargeMs || 230);
    const alive = targets.filter(x => x && x.alive !== false);
    const from = { x: a.hx + a.dx, y: a.hy + a.dy - a.h * 0.5 };
    for (let i = 0; i < alive.length; i++) {
      const t = alive[i]; if (!t) continue;
      const to = { x: t.hx + t.dx, y: t.hy + t.dy - t.h * 0.42 };
      if (fx === 'thunder') {
        fBolt(to.x + rnd(-10, 10), -6, to.x, to.y, color, 300, Math.max(4, S.W * 0.012));
        fBolt(to.x + rnd(-28, 28), -6, to.x + rnd(-14, 14), to.y + 8, color, 260, Math.max(3, S.W * 0.008));
        fFlashBurst(to.x, to.y, S.W * 0.15, color, 160);
        await wait(120);
      } else {
        addProj({ x1: from.x, y1: from.y, x2: to.x, y2: to.y, dur: 200 + i * 25, color, kind: fx === 'ice' ? 'ice' : fx === 'star' ? 'star' : fx === 'alchemy' ? 'orb' : 'fire', size: Math.max(7, a.h * 0.10), arc: -a.h * 0.22 - i * 8 });
        await wait(110);
      }
      (function (tt) { setTimeout(() => { if (!S.active) return; }, 0); })(t);
    }
    await wait(170);
    for (let i = 0; i < alive.length; i++) {
      const t = alive[i]; if (!t) continue;
      const to = { x: t.hx + t.dx, y: t.hy + t.dy - t.h * 0.42 };
      dimSet(0.32);
      fFlashBurst(to.x, to.y, t.h * 0.9, color, 150);
      fImpact(to.x, to.y, t.h * (tier >= 2 ? 1.05 : 0.8), color, tier, 320);
      fShock(t.hx, t.hy, t.h * 1.0, color, 420);
      fCracks(t.hx, t.hy, t.h * 1.05, color, 480);
      if (fx === 'ice') { fIceSpikes(t.hx, t.hy, t.h * 0.95, 7, 520); fPillar(to.x, t.hy, t.w * 0.9, '#bfe9ff', 400); fSparkBurst(to.x, to.y, '#bfe9ff', 12, 150); }
      if (fx === 'fire') { fFlamePillar(t.hx, t.hy, t.h * 1.5, '#ff8a4d', 540); fSparkBurst(to.x, to.y, '#ffb347', 14, 160); }
      if (fx === 'thunder') { fBolt(to.x + rnd(-14, 14), -8, to.x, to.y, color, 300, Math.max(4, S.W * 0.012)); fBolt(to.x + rnd(-26, 26), -8, to.x + rnd(-12, 12), to.y + 8, color, 260, Math.max(3, S.W * 0.008)); }
      if (fx === 'music') fShock(t.hx, t.hy, t.h * 1.1, '#9fe8d0', 460);
      if (fx === 'star' || fx === 'alchemy' || fx === 'rainbow' || fx === 'gold') { fRainbow(to.x, to.y, t.h * 0.95, 560); fCircle(t.hx, t.hy, t.h * 0.95, color, 520, fx); }
      fSparkBurst(to.x, to.y, color, 10, 150, 400);
      if (opts.onHit) opts.onHit(t.ref, 0);
      hitReact(t, Math.PI / 2, tier >= 2 ? 1.3 : 0.9);
      await wait(70);
    }
    if (tier >= 2) { fDragon(S.W * 0.5, S.H * 0.5, S.H * 0.6, 980); fRainbow(S.W * 0.5, S.H * 0.42, S.H * 0.5, 720); fTalisman(S.W * 0.5, S.H * 0.62, S.H * 0.34, 780); }
    shake(tier >= 2 ? 13 : 7);
    dimSet(0);
    await run(140, p => { });
  }

  async function beamSingle(a, targets, opts) {
    const fx = opts.fx || 'laser'; const color = opts.color || fxColor(fx); const tier = opts.tier || 0;
    await castCharge(a, fx, color, 210);
    const alive = targets.filter(x => x && x.alive !== false);
    const from = { x: a.hx + a.dx, y: a.hy + a.dy - a.h * 0.55 };
    for (let i = 0; i < alive.length; i++) {
      const t = alive[i]; if (!t) continue;
      const to = { x: t.hx + t.dx, y: t.hy + t.dy - t.h * 0.45 };
      dimSet(0.3);
      fBeam(from.x, from.y, to.x, to.y, color, 320, Math.max(14, a.h * 0.14));
      fCracks(t.hx, t.hy, t.h * 1.1, color, 460);
      if (opts.onHit) opts.onHit(t.ref, i);
      hitReact(t, Math.atan2(to.y - from.y, to.x - from.x), 1.2);
      await wait(i < alive.length - 1 ? 150 : 300);
    }
    if (tier >= 2) { fRainbow(alive[0] ? alive[0].hx : S.W / 2, S.H * 0.45, S.H * 0.46, 680); fDragon(S.W * 0.5, S.H * 0.5, S.H * 0.56, 900); fTalisman(S.W * 0.5, S.H * 0.62, S.H * 0.32, 720); }
    shake(tier >= 2 ? 12 : 6);
    dimSet(0);
  }

  /* ---------------- 메인 진입점: 아군 공격 ---------------- */
  async function attack(actorRef, targetsRef, opts) {
    opts = opts || {};
    if (!S.active) return;
    const a = lookup(actorRef);
    const targets = (targetsRef || []).map(r => lookup(r)).filter(Boolean);
    if (!a) { // 안전 폴백: 즉시 데미지만
      if (opts.onHit) (targetsRef || []).forEach((r, i) => { if (!r || r.alive === false) return; opts.onHit(r, i); });
      return;
    }
    const fx = opts.fx || 'slash';
    const style = opts.style || styleFor(fx);
    const tier = opts.tier || 0;
    const color = opts.color || tierColor(tier, fx);
    opts.color = color;
    const hits = opts.hits || 1;
    const aoe = !!opts.aoe || targets.length > 1 && hitIsAll(opts);

    // 필살기 컷인용 waza: tier2 순간 살짝 슬로우 연출
    if (style === 'support') { await support(a, targetsRef || [], opts); return; }

    if (aoe) {
      if (style === 'melee') await meleeAoe(a, targets, Object.assign({}, opts, { color }));
      else if (style === 'beam') await beamSingle(a, targets, Object.assign({}, opts, { color }));
      else if (style === 'shot') {
        for (let i = 0; i < targets.length; i++) { if (targets[i].alive === false) continue; await shotSingle(a, targets[i], Object.assign({}, opts, { color, chargeMs: i === 0 ? 180 : 90 }), i); }
      } else await castAoe(a, targets, Object.assign({}, opts, { color }));
      return;
    }
    // 단일(또는 연타) 대상
    let t = targets[0];
    if (!t) return;
    if (style === 'melee') {
      let cur = t;
      for (let h = 0; h < hits; h++) {
        if (!cur || cur.alive === false) { if (opts.nextTarget) { const nr = opts.nextTarget(h); cur = nr ? lookup(nr) : null; } if (!cur) break; }
        if (h === 0) await meleeSingle(a, cur, Object.assign({}, opts, { color }), h);
        else {
          const ang = Math.atan2((cur.hy + cur.dy) - (a.hy + a.dy), (cur.hx + cur.dx) - (a.hx + a.dx));
          await run(60, p => { a.dx += 0; });
          const cx = cur.hx + cur.dx, cy = cur.hy + cur.dy - cur.h * 0.46;
          fSlash(cx, cy, cur.h * 0.66, ang + (h % 2 ? 0.8 : -0.8), color, tier, 210);
          fImpact(cx, cy, cur.h * 0.5, color, tier, 240);
          if (opts.onHit) opts.onHit(cur.ref, h);
          hitReact(cur, ang, 0.85);
          await run(85, p => { });
        }
        if (opts.nextTarget && h + 1 < hits) { const nr = opts.nextTarget(h + 1); if (nr) { const nu = lookup(nr); if (nu && nu !== cur) { const pt = approachPoint(a, nu); await holdMove(a, pt.x, pt.y, 110, easeOut); cur = nu; } } }
        else if (cur && cur.alive === false && opts.nextTarget) { const nr = opts.nextTarget(h + 1); if (nr) { const nu = lookup(nr); if (nu) { const pt = approachPoint(a, nu); await holdMove(a, pt.x, pt.y, 110, easeOut); cur = nu; } } }
      }
      await holdMove(a, a.hx, a.hy, 190, easeInOut);
    } else if (style === 'beam') {
      const list = []; for (let h = 0; h < hits; h++) list.push(opts.nextTarget && h > 0 ? (lookup(opts.nextTarget(h)) || t) : t);
      await beamSingle(a, [t], Object.assign({}, opts, { onHit: (ref, i) => { if (opts.onHit) opts.onHit(ref, 0); } }));
    } else if (style === 'shot') {
      for (let h = 0; h < hits; h++) {
        let cur = t;
        if (h > 0 && opts.nextTarget) { const nu = lookup(opts.nextTarget(h)); if (nu) cur = nu; }
        if (!cur || cur.alive === false) { if (h === 0) { if (opts.onHit) opts.onHit(cur ? cur.ref : t.ref, 0); } continue; }
        await shotSingle(a, cur, Object.assign({}, opts, { color, chargeMs: h === 0 ? (opts.chargeMs || 170) : 70, projMs: h === 0 ? (opts.projMs || 210) : 150 }), h);
      }
    } else { // cast single-target
      dimSet(0.3);
      await castCharge(a, fx, color, opts.chargeMs || 190);
      const cur = t;
      const from = { x: a.hx + a.dx, y: a.hy + a.dy - a.h * 0.5 };
      const to = { x: cur.hx + cur.dx, y: cur.hy + cur.dy - cur.h * 0.45 };
      if (fx === 'thunder') { fBolt(to.x + rnd(-8, 8), -6, to.x, to.y, color, 300, Math.max(4, S.W * 0.012)); fBolt(to.x + rnd(-26, 26), -6, to.x + rnd(-16, 16), to.y + 10, color, 260, Math.max(3, S.W * 0.008)); fFlashBurst(to.x, to.y, S.W * 0.16, color, 170); await wait(130); }
      else {
        addProj({ x1: from.x, y1: from.y, x2: to.x, y2: to.y, dur: 200, color, kind: fx === 'ice' ? 'ice' : fx === 'star' ? 'star' : fx === 'alchemy' ? 'orb' : fx === 'fire' ? 'fire' : 'orb', size: Math.max(7, a.h * 0.10), arc: -a.h * 0.18 });
        await wait(185);
      }
      fFlashBurst(to.x, to.y, cur.h * 0.95, color, 160);
      fImpact(to.x, to.y, cur.h * (tier >= 2 ? 1.1 : 0.8), color, tier, 320);
      fShock(cur.hx, cur.hy, cur.h * (tier >= 2 ? 1.2 : 0.95), color, 420);
      fCracks(cur.hx, cur.hy, cur.h * (tier >= 2 ? 1.3 : 1.0), color, 480);
      if (fx === 'fire') { fFlamePillar(cur.hx, cur.hy, cur.h * 1.55, color, 540); fSparkBurst(to.x, to.y, '#ffb347', 16, 160); }
      if (fx === 'ice') { fIceSpikes(cur.hx, cur.hy, cur.h * 0.95, 7, 520); fSparkBurst(to.x, to.y, '#bfe9ff', 12, 140); }
      if (fx === 'thunder') { fCracks(cur.hx, cur.hy, cur.h * 1.0, color, 440); }
      if (fx === 'star' || fx === 'alchemy' || fx === 'rainbow' || fx === 'light' || fx === 'water') { fCircle(cur.hx, cur.hy, cur.h * 0.95, color, 500, fx); if (fx !== 'water') fRainbow(to.x, to.y, cur.h * 0.8, 540); }
      if (tier >= 2) { fDragon(to.x, to.y + cur.h * 0.3, S.H * 0.56, 950); fRainbow(to.x, to.y, S.H * 0.4, 660); fTalisman(cur.hx, cur.hy, cur.h * 1.45, 720); }
      shake(tier >= 2 ? 11 : 6);
      if (opts.onHit) opts.onHit(cur.ref, 0);
      hitReact(cur, Math.atan2(to.y - from.y, to.x - from.x), tier >= 2 ? 1.3 : 0.95);
      await run(120, p => { });
      dimSet(0);
    }
  }
  function hitIsAll(opts) { return opts.aoe === true || opts.aoe === undefined && false; }

  async function support(a, targetsRef, opts) {
    const color = opts.color || '#8fe8c0';
    fCircle(a.hx + a.dx, a.hy + a.dy, a.h * 0.7, color, 620, opts.fx || 'heal');
    await run(opts.chargeMs || 240, p => { a.glow = Math.max(a.glow, p); a.glowColor = color; });
    const list = (targetsRef && targetsRef.length ? targetsRef : allyRefs()).map(r => lookup(r)).filter(Boolean);
    list.forEach((u, i) => setTimeout(() => { if (!S.active) return; if (opts.kind === 'shield') fShieldHex(u.hx + u.dx, u.hy + u.dy, u.h, '#8fd8ff'); else fHeal(u.hx + u.dx, u.hy + u.dy, u.h, '#7df0a8'); }, i * 60));
    if (opts.onApply) opts.onApply();
    await run(opts.holdMs || 340, p => { });
  }

  /* ---------------- 신수 강림 ---------------- */
  async function beastSummon(targetsRef, opts) {
    opts = opts || {};
    if (!S.active) return;
    const bu = S.units.find(u => u.side === 'b');
    const alive = (targetsRef || []).map(r => lookup(r)).filter(Boolean);
    if (bu) {
      bu.extraScale = 1; // 원래 크기 기준
      const hx = bu.hx, hy = bu.hy;
      const gx = S.W * 0.52, gy = S.H * 0.44;
      await run(260, p => { const e = easeOut(p); bu.dx = (gx - hx) * e; bu.dy = (gy - hy) * e; bu.extraScale = 1 + e * 0.95; layout(); bu.dx = (gx - hx) * e; bu.dy = (gy - hy) * e; });
      glow(bu, bu.beastColor || '#ffd76b'); bu.glow = 1;
      fCircle(gx, gy + bu.h * 0.15, bu.h * 0.6, bu.beastColor || '#ffd76b', 700, 'star');
      fTalisman(gx, gy + bu.h * 0.2, bu.h * 0.78, 860);
      fCracks(gx, gy + bu.h * 0.15, bu.h * 0.8, bu.beastColor || '#ffd76b', 680);
      fRainbow(gx, gy - bu.h * 0.4, S.H * 0.4, 720);
    }
    await run(200, p => { S.dimAlpha = 0.35 * p; });
    if (opts.onStart) opts.onStart();
    // 강림기 발동
    const from = bu ? { x: bu.hx + bu.dx, y: bu.hy + bu.dy - bu.h * 0.55 } : { x: S.W * 0.5, y: S.H * 0.4 };
    for (let i = 0; i < alive.length; i++) {
      const t = alive[i];
      const to = { x: t.hx + t.dx, y: t.hy + t.dy - t.h * 0.42 };
      fBeam(from.x, from.y, to.x, to.y, bu ? (bu.beastColor || '#ffd76b') : '#ffd76b', 340, Math.max(9, S.H * 0.05));
      await wait(90);
      fImpact(to.x, to.y, t.h * 0.8, bu ? (bu.beastColor || '#ffd76b') : '#ffd76b', 2, 320);
      if (opts.onHit) opts.onHit(t.ref, i);
      hitReact(t, Math.atan2(to.y - from.y, to.x - from.x), 1.2);
    }
    fFlashBurst(S.W * 0.5, S.H * 0.46, S.H * 0.55, bu ? (bu.beastColor || '#ffd76b') : '#ffd76b', 240);
    fDragon(S.W * 0.5, S.H * 0.55, S.H * 0.6, 1040);
    fRainbow(S.W * 0.5, S.H * 0.42, S.H * 0.5, 780);
    fShock(S.W * 0.5, S.H * 0.6, S.W * 0.5, bu ? (bu.beastColor || '#ffd76b') : '#ffd76b', 640);
    shake(12);
    await run(260, p => { });
    if (bu) { bu.glow = 0; bu.extraScale = 1; const bx = bu.hx, by = bu.hy; await run(240, p => { const e = easeInOut(p); bu.dx = 0; bu.dy = 0; layout(); }); }
    await run(120, p => { S.dimAlpha = 0.35 * (1 - p); });
    S.dimAlpha = 0; layout();
  }

  /* ---------------- 궁합 / 인연 폭발 ---------------- */
  async function combo(comboObj, targetsRef, opts) {
    opts = opts || {};
    if (!S.active) return;
    const fx = comboObj.fx || 'gold';
    const color = fxColor(fx);
    const alive = (targetsRef || []).map(r => lookup(r)).filter(Boolean);
    const members = (comboObj.req && comboObj.req.length ? comboObj.req : (opts.actorCid ? [opts.actorCid] : []))
      .map(cid => S.units.find(u => u.cid === cid && u.alive)).filter(Boolean);
    const cast = members.length ? members : S.units.filter(u => u.side === 'p' && u.alive).slice(0, 2);
    // 모두 앞으로 튀어나온다
    const gx = S.W * 0.50, gy = S.H * (S.overlay ? 0.56 : 0.55);
    for (let i = 0; i < cast.length; i++) {
      const a = cast[i]; const px = gx + (i - (cast.length - 1) / 2) * S.W * 0.11, py = gy + (i % 2) * S.H * 0.03;
      fCircle(a.hx + a.dx, a.hy + a.dy, a.h * 0.6, color, 460, fx);
      await holdMove(a, px, py, 200, easeOut); glow(a, color);
    }
    await wait(60);
    // 합동 난무
    const tier = comboObj.need5 || comboObj.power >= 3.5 ? 2 : 1;
    for (let ti = 0; ti < alive.length; ti++) {
      const t = alive[ti];
      const tx = t.hx + t.dx, ty = t.hy + t.dy - t.h * 0.46;
      for (let k = 0; k < Math.max(2, cast.length); k++) {
        const a = cast[k % cast.length];
        const ang = Math.atan2(ty - (a.hy + a.dy - a.h * 0.5), tx - (a.hx + a.dx));
        fSlash(tx, ty, t.h * (0.72 + (k % 2) * 0.16), ang + (k % 2 ? 0.9 : -0.7), k % 2 ? color : '#ffffff', tier, 230);
        fImpact(tx, ty, t.h * 0.62, color, tier, 240);
        await wait(80);
      }
      if (opts.onHit) opts.onHit(t.ref, ti);
      hitReact(t, Math.atan2(ty - gy, tx - gx), 1.4);
      await wait(70);
    }
    // 피니시
    const cx = alive.length ? alive.reduce((s, t) => s + t.hx, 0) / alive.length : S.W * 0.6;
    const cy = alive.length ? alive.reduce((s, t) => s + t.hy, 0) / alive.length : S.H * 0.4;
    fFlashBurst(cx, cy, S.H * 0.55, color, 240);
    fImpact(cx, cy, S.H * 0.5, color, 2, 560);
    fShock(cx, cy + S.H * 0.06, S.H * 0.6, color, 600);
    fCracks(cx, cy + S.H * 0.06, S.H * 0.5, color, 640);
    fTalisman(cx, cy + S.H * 0.08, S.H * 0.42, 820);
    shake(12);
    if (fx === 'fire') { fPillar(cx, cy + S.H * 0.1, S.W * 0.2, '#ff8a4d', 520); fSparkBurst(cx, cy, '#ffb347', 22, 220); }
    else if (fx === 'ice') { fPillar(cx, cy + S.H * 0.1, S.W * 0.16, '#bfe9ff', 500); fRainbow(cx, cy, S.H * 0.36, 560); }
    else if (fx === 'laser') { fBeam(S.W * 0.2, cy - S.H * 0.3, cx, cy, '#ff7fd0', 420, S.W * 0.035); fRainbow(cx, cy, S.H * 0.36, 560); }
    else if (fx === 'cosmic' || fx === 'code' || fx === 'dark') { fCircle(cx, cy + S.H * 0.06, S.W * 0.2, fx === 'code' ? '#7fe0ff' : '#b07cff', 560, 'alchemy'); fSparkBurst(cx, cy, fx === 'code' ? '#7fe0ff' : '#b07cff', 22, 220); fDragon(cx, cy, S.H * 0.45, 820); }
    else if (fx === 'sonic') { for (let i = 0; i < 3; i++) fShock(cx, cy + S.H * 0.08, S.H * (0.3 + i * 0.12), '#b6ff5c', 420 + i * 80); }
    else if (fx === 'alchemy' || fx === 'heal') { fCircle(cx, cy + S.H * 0.05, S.W * 0.22, '#ffd76b', 560, 'alchemy'); fRainbow(cx, cy, S.H * 0.36, 560); }
    else { fDragon(cx, cy + S.H * 0.05, S.H * 0.5, 1000); fRainbow(cx, cy, S.H * 0.42, 760); }
    if (fx === 'fire') { fFlamePillar(cx, cy + S.H * 0.14, S.H * 0.5, '#ff8a4d', 620); }
    if (fx === 'ice') { fIceSpikes(cx, cy + S.H * 0.1, S.H * 0.26, 9, 620); }
    if (fx === 'thunder') { for (let i = 0; i < 4; i++) fBolt(cx + rnd(-S.W * 0.2, S.W * 0.2), -8, cx + rnd(-S.W * 0.18, S.W * 0.18), cy + rnd(-20, 20), color, 320, Math.max(5, S.W * 0.014)); }
    if (tier >= 2 || fx === 'gold' || fx === 'rainbow') { fDragon(cx, cy, S.H * 0.62, 1040); fRainbow(cx, cy, S.H * 0.5, 760); }
    fSparkBurst(cx, cy, color, 26, 260, 560);
    await run(230, p => { });
    // 복귀
    for (const a of cast) { a.glow = 0; }
    await Promise.all(cast.map(a => holdMove(a, a.hx, a.hy, 220, easeInOut)));
  }

  /* ---------------- 적 턴 ---------------- */
  async function enemyTurn(enemyRef, opts) {
    opts = opts || {};
    if (!S.active) return;
    const e = lookup(enemyRef); if (!e) { if (opts.onHit && opts.target) opts.onHit(opts.target, 0); return; }
    const mode = opts.mode || 'single';
    const color = mode === 'heavy' ? '#ff5d6c' : '#ff9a6b';
    if (mode === 'aoe') {
      // 보스 전체 강타: 붉게 충전 → 상승 → 지면 강타 충격파
      await run(230, p => { e.glow = p; e.glowColor = '#ff4d5e'; e.extraScale = 1 + p * 0.10; layout(); e.dx = 0; e.dy = 0; });
      fCircle(e.hx, e.hy, e.h * 0.9, '#ff4d5e', 520, 'alchemy');
      await holdMove(e, e.hx, e.hy - e.h * 0.22, 150, easeOut);
      await holdMove(e, e.hx, e.hy + e.h * 0.10, 90, easeIn);
      fShock(e.hx, e.hy, S.W * 0.7, '#ff5d6c', 620);
      fShock(e.hx, e.hy, S.W * 0.45, '#ffd76b', 520);
      fCracks(e.hx, e.hy, S.W * 0.36, '#ff5d6c', 560);
      fImpact(e.hx, e.hy, e.h * 0.9, '#ff4d5e', 2, 420);
      shake(14);
      const allies = S.units.filter(u => u.side === 'p' && u.alive);
      for (let i = 0; i < allies.length; i++) {
        const t = allies[i];
        fPillar(t.hx + t.dx, t.hy + t.dy, t.w * 0.7, '#ff5d6c', 380);
        fImpact(t.hx + t.dx, t.hy + t.dy - t.h * 0.45, t.h * 0.6, '#ff5d6c', 1, 300);
        if (opts.onHit) opts.onHit(t.ref, i);
        hitReact(t, Math.PI / 2, 1.2);
        await wait(70);
      }
      await run(200, p => { e.glow = 0; e.extraScale = 1; layout(); e.dx = 0; e.dy = 0; });
      return;
    }
    const tgt = opts.target ? lookup(opts.target) : (S.units.find(u => u.side === 'p' && u.alive));
    if (!tgt) { if (opts.onHit && opts.target) opts.onHit(opts.target, 0); return; }
    const ranged = (opts.ranged != null ? opts.ranged : !!RANGED_ENEMY[e.key2]) && mode !== 'heavy';
    if (ranged) {
      await run(140, p => { e.glow = p; e.glowColor = color; });
      const from = { x: e.hx + e.dx, y: e.hy + e.dy - e.h * 0.5 }, to = { x: tgt.hx + tgt.dx, y: tgt.hy + tgt.dy - tgt.h * 0.45 };
      addProj({ x1: from.x, y1: from.y, x2: to.x, y2: to.y, dur: 220, color, kind: e.key2 === 'archer' ? 'arrow' : 'orb', size: Math.max(7, e.h * 0.10), arc: -e.h * 0.2 });
      await wait(200);
      fImpact(to.x, to.y, tgt.h * 0.55, color, 0, 280);
      if (opts.onHit) opts.onHit(tgt.ref, 0);
      hitReact(tgt, Math.atan2(to.y - from.y, to.x - from.x), 0.9);
      e.glow = 0;
      await run(120, p => { });
      return;
    }
    // 근접 돌진
    const pt = approachPoint(e, tgt);
    const ang = Math.atan2((tgt.hy + tgt.dy) - (e.hy + e.dy), (tgt.hx + tgt.dx) - (e.hx + e.dx));
    await run(70, p => { e.dx = -Math.cos(ang) * e.h * 0.08 * p; e.dy = -Math.sin(ang) * e.h * 0.05 * p; e.glow = Math.max(e.glow, p * 0.6); e.glowColor = color; });
    await holdMove(e, pt.x, pt.y, mode === 'heavy' ? 190 : 150, easeOut);
    const cx = tgt.hx + tgt.dx, cy = tgt.hy + tgt.dy - tgt.h * 0.46;
    fSlash(cx, cy, tgt.h * (mode === 'heavy' ? 0.9 : 0.68), ang, color, mode === 'heavy' ? 1 : 0, 230);
    fImpact(cx, cy, tgt.h * (mode === 'heavy' ? 0.8 : 0.55), color, mode === 'heavy' ? 1 : 0, 280);
    if (mode === 'heavy') { fShock(tgt.hx, tgt.hy, tgt.h * 0.95, '#ff5d6c', 460); shake(10); }
    if (opts.onHit) opts.onHit(tgt.ref, 0);
    hitReact(tgt, ang, mode === 'heavy' ? 1.6 : 1);
    await run(120, p => { });
    e.glow = 0;
    await holdMove(e, e.hx, e.hy, 200, easeInOut);
  }

  /* ---------------- 상태 연출 ---------------- */
  function breakFx(enemyRef) {
    if (!S.active) return;
    const e = lookup(enemyRef); if (!e) return;
    const x = e.hx + e.dx, y = e.hy + e.dy - e.h * 1.05;
    fShards(x, y, '#8fd8ff', 640);
    fShards(x, y, '#ffd76b', 520);
    fImpact(x, y, e.h * 0.42, '#ffd76b', 2, 380);
    fCircle(e.hx, e.hy, e.h * 0.62, '#ffd76b', 520, 'alchemy');
    shake(8);
  }
  function telegraphFx(enemyRef, kind) { if (!S.active) return; const e = lookup(enemyRef); if (e) { e.glow = 1; e.glowColor = '#ff4d5e'; fShock(e.hx, e.hy, e.h * 0.8, '#ff4d5e', 600); } }
  function enrageFx(enemyRef) { if (!S.active) return; const e = lookup(enemyRef); if (e) { fShock(e.hx, e.hy, S.W * 0.5, '#ff4d5e', 600); fImpact(e.hx, e.hy - e.h * 0.5, e.h * 0.8, '#b07cff', 2, 420); shake(10); } }
  function healFx(refs) { if (!S.active) return; (refs || []).forEach((r, i) => { const u = lookup(r); if (u) { setTimeout(() => { if (S.active) fHeal(u.hx + u.dx, u.hy + u.dy, u.h, '#7df0a8'); }, i * 50); } }); }
  function shieldFx(refs) { if (!S.active) return; (refs || []).forEach((r, i) => { const u = lookup(r); if (u) { setTimeout(() => { if (S.active) fShieldHex(u.hx + u.dx, u.hy + u.dy, u.h, '#8fd8ff'); }, i * 50); } }); }
  function qiFx(unitRef) { if (!S.active) return; const u = lookup(unitRef); if (u) { fCircle(u.hx, u.hy, u.h * 0.6, '#7fd0ff', 480, 'star'); fSparkBurst(u.hx, u.hy - u.h * 0.5, '#9fe0ff', 8, 70, 420); } }
  function castGlow(unitRef) { if (!S.active) return; const u = lookup(unitRef); if (u) { fCircle(u.hx, u.hy, u.h * 0.55, '#ffd76b', 420, 'star'); } }
  function screenFlash(color) { S.flash = { color: color || '#ffffff', t0: performance.now(), life: 260 }; }

  /* ---------------- 메인 루프: 배경/유닛/FX 그리기 ---------------- */
  let lastFrameT = 0;
  function frame(now) {
    S.raf = requestAnimationFrame(frame);
    if (!S.ctx || !S.cv) return;
    const dt = Math.min(0.05, (now - (S.last || now)) / 1000); S.last = now; S.time = now / 1000;
    S.dimCur = (S.dimCur || 0) + ((S.dimTarget || 0) - (S.dimCur || 0)) * Math.min(1, dt * 10);
    if (S.cv && (now - (S._rct || 0) > 350)) { S._rct = now; const r = S.cv.getBoundingClientRect(); if (Math.round(r.width) !== S.W || Math.round(r.height) !== S.H) resize(); }
    const dtRaw = (now - lastFrameT) / 1000; lastFrameT = now;

    // 애님 업데이트
    for (let i = S.anims.length - 1; i >= 0; i--) {
      const an = S.anims[i];
      if (an.done) { S.anims.splice(i, 1); continue; }
      const p = clamp((now - an.t0) / an.dur, 0, 1);
      try { an.fn(p); } catch (e) { }
      if (p >= 1) { an.done = true; try { an.res(); } catch (e) { } S.anims.splice(i, 1); }
    }
    // 유닛 상태 감쇠
    S.units.forEach(u => {
      if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 5.2);
      if (u.kx || u.ky) { const k = Math.pow(0.0008, dt); u.kx *= k; u.ky *= k; if (Math.abs(u.kx) < 0.3) u.kx = 0; if (Math.abs(u.ky) < 0.3) u.ky = 0; }
      if (u.glow > 0 && !(S.anims.length)) u.glow = Math.max(0, u.glow - dt * 2.5);
      if (u.dying > 0) { u.dying = Math.min(1, u.dying + dt * 2.2); if (u.dying >= 1) u.dead = true; }
    });
    // 흔들림
    if (S.shake > 0.1) { S.shake = Math.max(0, S.shake - dt * 42); S.shakeX = (Math.random() - .5) * S.shake; S.shakeY = (Math.random() - .5) * S.shake; } else { S.shake = 0; S.shakeX = 0; S.shakeY = 0; }

    const ctx = S.ctx, W = S.W, H = S.H;
    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save(); ctx.translate(S.shakeX, S.shakeY);
    // 배경
    if (S.bgLayer) ctx.drawImage(S.bgLayer, 0, 0, W, H);
    else { ctx.fillStyle = '#0a121b'; ctx.fillRect(0, 0, W, H); }
    drawAmbient(ctx, now);
    // 타겟 링 + 유닛 정렬
    const sorted = S.units.slice().sort((a, b) => (a.hy + a.dy + a.ky) - (b.hy + b.dy + b.ky));
    // 바닥 마법진(발밑) 먼저
    drawGroundFx(ctx, now);
    sorted.forEach(u => drawUnit(ctx, u, now));
    // 스킬 암전(전장이 어두워지고 이펙트가 더 선명하게 빛남) — FX보다 먼저 깔아 FX는 밝게 유지
    const dimNow = Math.max(S.dimAlpha || 0, S.dimCur || 0);
    if (dimNow > 0.01) { ctx.fillStyle = 'rgba(2,4,10,' + Math.min(0.55, dimNow).toFixed(3) + ')'; ctx.fillRect(-40, -40, W + 80, H + 80); }
    // FX
    for (let i = S.fx.length - 1; i >= 0; i--) {
      const f = S.fx[i]; const p = (now - f.t0) / f.life;
      if (p >= 1) { S.fx.splice(i, 1); continue; }
      try { f.draw(ctx, clamp(p, 0, 1), dtRaw, now); } catch (e) { }
    }
    // 머리 위 HP바·배지
    sorted.forEach(u => drawOverhead(ctx, u, now));
    // 보스 HP바 / 웨이브 표시
    drawHudOnCanvas(ctx, now);
    // 화면 플래시
    if (S.flash) { const p = (now - S.flash.t0) / S.flash.life; if (p >= 1) S.flash = null; else { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(S.flash.color, 0.5 * (1 - p)); ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; } }
    ctx.restore();
  }

  /* ---------------- 앰비언트 파티클 ---------------- */
  function drawAmbient(ctx, now) {
    const th = THEME_TINT[S.theme]; if (!th || !S.amb) return;
    const t = now / 1000;
    ctx.save();
    for (const a of S.amb) {
      const sp = th.ambType === 'snow' ? 0.12 : th.ambType === 'ember' ? 0.16 : 0.05;
      let y = (a.y - t * a.v * sp * 6) % 1; if (y < 0) y += 1;
      const x = (a.x + Math.sin(t * 0.5 + a.ph) * 0.02) % 1;
      const px = x * S.W, py = y * S.H;
      if (th.ambType === 'ember') { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba('#ffb060', 0.55 * (0.5 + Math.sin(t * 3 + a.ph) * 0.5)); }
      else if (th.ambType === 'snow') { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(232,244,255,0.65)'; }
      else { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(th.amb, 0.22); }
      ctx.beginPath(); ctx.arc(px, py, a.r * a.s * (S.W / 390), 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }

  /* ---------------- 발밑(마법진/그림자) ---------------- */
  function drawGroundFx(ctx, now) {
    const t = now / 1000;
    const B2 = (typeof B !== 'undefined') ? B : null;
    // 현재 턴 아군 / 타겟 적
    S.units.forEach(u => {
      const x = u.hx + u.dx + u.kx, y = u.hy + u.dy + u.ky;
      if (u.dead) return;
      if (u.side === 'p') {
        const active = !!(B2 && B2.waiting && B2.waiting === u.ref && !B2.over);
        const rx = u.h * 0.44, ry = rx * (S.overlay ? 0.30 : 0.30);
        // 그림자
        ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.beginPath(); ctx.ellipse(x, y + u.h * 0.015, u.h * 0.31, u.h * 0.09, 0, 0, 6.283); ctx.fill(); ctx.restore();
        // 마법진
        ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.30); ctx.globalCompositeOperation = 'lighter';
        const col = active ? '#ffd76b' : u.ringColor;
        const baseA = u.alive ? (active ? 0.95 : 0.5) : 0.12;
        const pulse = active ? 1 + Math.sin(t * 5) * 0.05 : 1;
        ctx.strokeStyle = rgba(col, baseA * (active ? 0.28 : 0.16)); ctx.lineWidth = active ? 11 : 7;
        ctx.beginPath(); ctx.arc(0, 0, rx * pulse, 0, 6.283); ctx.stroke();
        ctx.strokeStyle = rgba(col, baseA); ctx.lineWidth = active ? 3.2 : 2.2;
        ctx.beginPath(); ctx.arc(0, 0, rx * pulse, 0, 6.283); ctx.stroke();
        ctx.lineWidth = 1.4; ctx.strokeStyle = rgba('#ffffff', baseA * 0.7);
        ctx.beginPath(); ctx.arc(0, 0, rx * 0.76 * pulse, 0, 6.283); ctx.stroke();
        // 회전 룬 눈금
        ctx.rotate(t * (active ? 1.1 : 0.35) + u.phase); ctx.strokeStyle = rgba(col, baseA * 0.9); ctx.lineWidth = 1.6;
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * rx * 0.80, Math.sin(a) * rx * 0.80); ctx.lineTo(Math.cos(a) * rx * 0.97, Math.sin(a) * rx * 0.97); ctx.stroke(); }
        if (u.bond) { ctx.rotate(-t * 0.9); ctx.strokeStyle = rgba('#ff9ad0', baseA * 0.85); ctx.beginPath(); ctx.arc(0, 0, rx * 0.58, 0, 6.283); ctx.stroke(); }
        if (u.tier >= 1) { ctx.rotate(t * 1.6); ctx.strokeStyle = rgba(u.tier >= 2 ? '#ffe08a' : '#d0a6ff', baseA); ctx.lineWidth = 2.4; ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = i * 2.094; ctx.moveTo(Math.cos(a) * rx * 0.9, Math.sin(a) * rx * 0.9); ctx.lineTo(Math.cos(a + 2.094) * rx * 0.9, Math.sin(a + 2.094) * rx * 0.9); } ctx.stroke(); }
        ctx.restore();
        if (active) { // 금빛 빛무리 (가벼운 2겹 타원)
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(255,215,107,' + (0.10 + Math.sin(t * 5) * 0.03) + ')'; ctx.beginPath(); ctx.ellipse(x, y, rx * 1.3, rx * 0.42, 0, 0, 6.283); ctx.fill();
          ctx.fillStyle = 'rgba(255,230,160,' + (0.12 + Math.sin(t * 5) * 0.04) + ')'; ctx.beginPath(); ctx.ellipse(x, y, rx * 0.85, rx * 0.27, 0, 0, 6.283); ctx.fill();
          ctx.restore();
        }
      } else if (u.side === 'e') {
        ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.beginPath(); ctx.ellipse(x, y + u.h * 0.01, u.h * 0.27, u.h * 0.075, 0, 0, 6.283); ctx.fill(); ctx.restore();
        const targeted = !!(B2 && B2.target === u.idx && u.alive && !B2.over);
        if (targeted || u.boss) {
          ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.30); ctx.globalCompositeOperation = 'lighter';
          const col = targeted ? '#ffb347' : '#ff5d6c'; const a = targeted ? 0.85 : 0.4;
          ctx.strokeStyle = rgba(col, a * 0.3); ctx.lineWidth = targeted ? 9 : 6;
          ctx.beginPath(); ctx.arc(0, 0, u.h * 0.42 * (targeted ? 1 + Math.sin(t * 6) * 0.05 : 1), 0, 6.283); ctx.stroke();
          ctx.strokeStyle = rgba(col, a); ctx.lineWidth = targeted ? 2.6 : 2;
          ctx.beginPath(); ctx.arc(0, 0, u.h * 0.42 * (targeted ? 1 + Math.sin(t * 6) * 0.05 : 1), 0, 6.283); ctx.stroke();
          ctx.setLineDash([6, 6]); ctx.lineDashOffset = -t * 20; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(0, 0, u.h * 0.34, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
          ctx.restore();
        }
      } else { // 신수
        ctx.save(); ctx.translate(x, y + Math.sin(t * 2) * 2); ctx.scale(1, 0.3); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba(u.ringColor, 0.16); ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(0, 0, u.h * 0.42, 0, 6.283); ctx.stroke();
        ctx.strokeStyle = rgba(u.ringColor, 0.5); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, u.h * 0.42, 0, 6.283); ctx.stroke();
        ctx.setLineDash([4, 5]); ctx.lineDashOffset = t * 14; ctx.beginPath(); ctx.arc(0, 0, u.h * 0.32, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
      }
    });
  }

  /* ---------------- 유닛 그리기 ---------------- */
  function drawUnit(ctx, u, now) {
    const t = now / 1000;
    if (u.dead) return;
    const sp = u.sp;
    const x = u.hx + u.dx + u.kx, y = u.hy + u.dy + u.ky;
    // 현재 y 기준 원근 스케일
    const scNow = scAt(y) / Math.max(0.01, scAt(u.hy));
    const hover = u.side === 'b' ? Math.sin(t * 2.2 + u.phase) * u.h * 0.05 : 0;
    const bob = Math.sin(t * 2.4 + u.phase) * u.h * 0.012;
    const br = 1 + Math.sin(t * 2.4 + u.phase) * 0.016;
    let alpha = u.alpha; let rot = u.rot; let sink = 0;
    if (u.dying > 0) { alpha *= (1 - u.dying); rot += u.dying * 1.1; sink = u.dying * u.h * 0.08; }
    if (u.side === 'p' && !u.alive && u.dying <= 0) return;

    // 오라(강화 단계·등급)
    if (u.glow > 0.02 || u.tier >= 1 || (u.side === 'b')) {
      const gc = u.glow > 0.02 ? u.glowColor : (u.tier >= 2 ? '#ffd76b' : u.tier >= 1 ? '#c9a6ff' : (u.beastColor || '#7fd0ff'));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const ga = Math.max((u.glow || 0) * 0.34, u.tier >= 2 ? 0.34 + Math.sin(t * 5 + u.phase) * 0.08 : u.tier >= 1 ? 0.24 : 0.13);
      const gk = 1 + (u.glow || 0) * 0.25;
      ctx.fillStyle = rgba(gc, ga * 0.55); ctx.beginPath(); ctx.ellipse(x, y - u.h * 0.45, u.h * 0.62 * gk, u.h * 0.72 * gk, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = rgba(gc, ga * 0.5); ctx.beginPath(); ctx.ellipse(x, y - u.h * 0.45, u.h * 0.40 * gk, u.h * 0.48 * gk, 0, 0, 6.283); ctx.fill();
      // tier2 불꽃 기운
      if (u.tier >= 2) {
        ctx.strokeStyle = rgba('#ffd76b', 0.55); ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) { const px = x + (i - 1) * u.h * 0.26 + Math.sin(t * 3 + i) * 3; const ph = ((t * 0.8 + i * 0.33) % 1); ctx.beginPath(); ctx.moveTo(px, y - u.h * (0.2 + ph * 0.9)); ctx.lineTo(px + Math.sin(t * 6 + i) * 5, y - u.h * (0.32 + ph * 0.9)); ctx.stroke(); }
      }
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y + hover + sink); ctx.rotate(rot);
    // 그림자(호버 시 작게)
    if (u.side === 'b') { ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(0, u.h * 0.06 - hover, u.h * 0.26, u.h * 0.07, 0, 0, 6.283); ctx.fill(); ctx.restore(); }
    ctx.scale(scNow * (u.flip ? -1 : 1) * u.sx, scNow * br * u.sy);
    const w = u.w / Math.max(0.01, scNow), h = u.h / Math.max(0.01, scNow);
    if (sp && sp.ok) {
      ctx.drawImage(sp.img, -w / 2, -h, w, h);
      if (u.flash > 0.02 && sp.white) { ctx.globalAlpha = alpha * Math.min(1, u.flash); ctx.drawImage(sp.white, -w / 2, -h, w, h); ctx.globalAlpha = alpha; }
    } else if (sp && sp.failed) {
      // 이미지 로드 실패 폴백: 색 원 + 이름 첫 글자
      ctx.fillStyle = rgba(u.gradeColor || '#8a9ab0', 0.85); ctx.beginPath(); ctx.ellipse(0, -h * 0.45, w * 0.42, h * 0.45, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '900 ' + Math.round(h * 0.4) + 'px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText((u.name || '?').charAt(0), 0, -h * 0.45);
    }
    ctx.restore();

    // 상태이상 별(기절)
    const st = u.ref && u.ref.status;
    if (u.alive && st && (st.stun || (u.side === 'e' && u.ref.broken && st.stun))) {
      ctx.save(); ctx.translate(x, y - u.h * 1.08); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { const a = t * 4 + i * 2.094; drawStar(ctx, Math.cos(a) * u.h * 0.24, Math.sin(a) * u.h * 0.07 - 2, u.h * 0.055, 5, '#ffe066'); }
      ctx.restore();
    }
  }
  function drawStar(ctx, x, y, r, n, color) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = color; ctx.beginPath();
    for (let i = 0; i < n * 2; i++) { const rr = i % 2 ? r * 0.45 : r; const a = i * Math.PI / n - Math.PI / 2; i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }

  /* ---------------- 머리 위 HP바 + 배지 ---------------- */
  function drawOverhead(ctx, u, now) {
    if (u.dead || u.dying > 0.4) return;
    const t = now / 1000;
    const x = u.hx + u.dx + u.kx, y = u.hy + u.dy + u.ky;
    const ref = u.ref;
    const bw = clamp(u.h * (u.side === 'e' && (u.boss) ? 0.86 : 0.78), 40, 170);
    const bh = clamp(u.h * 0.052, 4, 7);
    const bx = x - bw / 2, by = y - u.h * 1.02 - (u.side === 'b' ? u.h * 0.06 : 0);
    const isEnemy = u.side === 'e';
    ctx.save();
    // 이모지/문자 배지 (속성)
    const el = (typeof ELEMENTS !== 'undefined' && ELEMENTS[u.el]) || { color: '#9aa7b8', glyph: '?' };
    const br = Math.max(7, bh * 1.75);
    const badgeX = bx + br * 0.55, badgeY = by - bh * 0.5;
    ctx.beginPath(); ctx.arc(badgeX, badgeY, br, 0, 6.283); ctx.fillStyle = 'rgba(8,12,20,.88)'; ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = el.color; ctx.stroke();
    ctx.fillStyle = el.color; ctx.font = '900 ' + Math.round(br * 1.12) + 'px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(isEnemy ? el.glyph : el.glyph, badgeX, badgeY + 0.5);
    // 바
    const bx2 = bx + br * 1.3, bw2 = bw - br * 1.3;
    let hpPct = 1, hp = 0;
    if (ref) { hpPct = clamp(ref.hp / Math.max(1, ref.maxhp), 0, 1); hp = ref.hp; }
    ctx.fillStyle = 'rgba(4,8,14,.82)'; roundRect(ctx, bx2, by - bh / 2, bw2, bh, bh / 2); ctx.fill();
    if (isEnemy) { ctx.fillStyle = u.boss ? '#ff4d64' : '#ff6e64'; }
    else if (u.side === 'b') { ctx.fillStyle = '#7fd0ff'; }
    else { ctx.fillStyle = '#4fdc8c'; }
    if (hpPct > 0) { roundRect(ctx, bx2, by - bh / 2, Math.max(bh, bw2 * hpPct), bh, bh / 2); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1; roundRect(ctx, bx2, by - bh / 2, bw2, bh, bh / 2); ctx.stroke();
    if (!isEnemy && u.alive) {
      // 인연 배지
      if (u.bond) { ctx.fillStyle = '#ff9ad0'; ctx.font = '900 ' + Math.round(br * 0.95) + 'px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('💞', bx2 + bw2 + 3, badgeY); }
    }
    if (isEnemy) {
      // 약점 실드 칸
      const sm = ref ? (ref.shieldMax || 0) : 0;
      if (sm > 0) {
        const pips = sm; const pw = Math.max(8, bh * 1.5), ph = bh * 1.25, gap = 2;
        const totalW = pips * (pw + gap) - gap; let px0 = x - totalW / 2; const py = by - bh * 1.35;
        for (let i = 0; i < sm; i++) {
          const on = ref && !ref.broken && i < (ref.shield || 0);
          drawShieldPip(ctx, px0 + i * (pw + gap), py, pw, ph, on, el.color, ref && ref.broken);
        }
        if (ref && ref.broken) { ctx.fillStyle = '#ffd76b'; ctx.font = '900 ' + Math.round(bh * 2.1) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText('BREAK!', x, py - 1); }
      }
      // 강타 예고
      if (ref && ref.telegraph) {
        const pl = 0.6 + Math.sin(t * 10) * 0.4;
        ctx.fillStyle = rgba('#ff4d5e', 0.25 + pl * 0.25); ctx.beginPath(); ctx.arc(x, y - u.h * 0.5, u.h * 0.5, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = '900 ' + Math.round(bh * 2.9) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillText('⚠ ' + (ref.telegraph === 'aoe' ? '전체 강타' : '강공격') + ' 준비!', x, by - bh * 2.2);
      }
      // 이름 (보스/엘리트) — 가로 모드에서는 상단 컴팩트 보스 바가 이름을 대신 표시
      if ((u.boss || u.elite) && !S.overlay) {
        ctx.fillStyle = u.boss ? '#ffd0d5' : '#e6d4ff'; ctx.font = '900 ' + Math.round(clamp(u.h * 0.10, 9, 15)) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillText(ref ? ref.name : u.name, x, by - bh * 1.1 - (sm > 0 ? bh * 1.5 : 0));
      }
    } else if (u.side === 'p') {
      // 기절 등 상태 표시
      if (ref && ref.status && ref.status.stun) { ctx.fillStyle = '#ffd76b'; ctx.font = '900 ' + Math.round(bh * 2.0) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.fillText('기절', x, by - bh * 1.4); }
    }
    ctx.restore();
  }
  function drawShieldPip(ctx, x, y, w, h, on, color, broken) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.moveTo(w * 0.5, 0); ctx.lineTo(w, h * 0.22); ctx.lineTo(w, h * 0.62); ctx.quadraticCurveTo(w * 0.92, h, w * 0.5, h); ctx.quadraticCurveTo(w * 0.08, h, 0, h * 0.62); ctx.lineTo(0, h * 0.22); ctx.closePath();
    if (broken) { ctx.strokeStyle = 'rgba(255,215,107,.8)'; ctx.lineWidth = 1; ctx.stroke(); }
    else if (on) { ctx.fillStyle = '#8fd8ff'; ctx.fill(); ctx.strokeStyle = '#e8f8ff'; ctx.lineWidth = 1; ctx.stroke(); }
    else { ctx.fillStyle = 'rgba(10,16,26,.7)'; ctx.fill(); ctx.strokeStyle = rgba(color, 0.5); ctx.lineWidth = 1; ctx.stroke(); }
    ctx.restore();
  }

  /* ---------------- 캔버스 HUD (웨이브/보스 HP) ---------------- */
  function drawHudOnCanvas(ctx, now) {
    const B2 = (typeof B !== 'undefined') ? B : null;
    if (!B2) return;
    ctx.save();
    if (!S.overlay) {
      // 세로 모드: WAVE/라운드 표시 (상단 중앙)
      const txt = (B2.isTower ? '천마탑 ' + B2.towerFloor + '층' : B2.isPvp ? '비무대회' : 'Round ' + B2.round);
      ctx.font = '900 ' + Math.round(clamp(S.W * 0.034, 10, 17)) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tw = ctx.measureText(txt).width + 24, th = clamp(S.W * 0.05, 16, 26);
      const tx = S.W * 0.5 - tw / 2, ty = 6;
      ctx.fillStyle = 'rgba(6,10,18,.72)'; roundRect(ctx, tx, ty, tw, th, th / 2); ctx.fill();
      ctx.strokeStyle = 'rgba(245,198,107,.5)'; ctx.lineWidth = 1; roundRect(ctx, tx, ty, tw, th, th / 2); ctx.stroke();
      ctx.fillStyle = '#ffe9bd'; ctx.fillText(txt, S.W * 0.5, ty + th / 2 + 0.5);
    }
    // 보스 HP 바
    const boss = S.units.find(u => u.side === 'e' && u.boss && u.alive);
    if (boss && boss.ref) {
      const e = boss.ref;
      if (S.overlay) {
        // 가로·PC: 상단 DOM 바 바로 아래에 한 줄짜리 컴팩트 보스 바 (적 스프라이트 위를 덮지 않음)
        const bw = Math.min(S.W * 0.36, 300), bh = 13;
        const bx = S.W - bw - 12, by = 42;
        ctx.fillStyle = 'rgba(6,10,18,.82)'; roundRect(ctx, bx - 5, by - 3, bw + 10, bh + 6, 8); ctx.fill();
        ctx.strokeStyle = 'rgba(255,93,108,.6)'; ctx.lineWidth = 1; roundRect(ctx, bx - 5, by - 3, bw + 10, bh + 6, 8); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.12)'; roundRect(ctx, bx, by, bw, bh, bh / 2); ctx.fill();
        const pct = clamp(e.hp / Math.max(1, e.maxhp), 0, 1);
        ctx.fillStyle = '#ff5d5c'; roundRect(ctx, bx, by, Math.max(bh, bw * pct), bh, bh / 2); ctx.fill();
        ctx.font = '900 ' + Math.round(clamp(S.W * 0.019, 8, 11)) + 'px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        const label = e.name + '  ' + fmt(e.hp) + ' / ' + fmt(e.maxhp) + (e.shieldMax ? '  🛡 ' + e.shield + '/' + e.shieldMax : '');
        ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillText(label, bx + 7, by + bh / 2 + 1.6);
        ctx.fillStyle = '#fff6e2'; ctx.fillText(label, bx + 6, by + bh / 2 + 1);
      } else {
        const w = Math.min(S.W * 0.44, 360), h = clamp(S.W * 0.018, 7, 11);
        const bx = S.W - w - Math.max(10, S.W * 0.02), by = 6 + clamp(S.W * 0.05, 16, 26) + 8;
        ctx.fillStyle = 'rgba(6,10,18,.78)'; roundRect(ctx, bx - 6, by - 6, w + 12, h + 16, 8); ctx.fill();
        ctx.strokeStyle = 'rgba(255,93,108,.55)'; ctx.lineWidth = 1; roundRect(ctx, bx - 6, by - 6, w + 12, h + 16, 8); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.12)'; roundRect(ctx, bx, by, w, h, h / 2); ctx.fill();
        const pct = clamp(e.hp / Math.max(1, e.maxhp), 0, 1);
        ctx.fillStyle = '#ff5d5c'; roundRect(ctx, bx, by, Math.max(h, w * pct), h, h / 2); ctx.fill();
        ctx.fillStyle = '#ffe1a1'; ctx.font = '900 ' + Math.round(clamp(S.W * 0.021, 9, 12)) + 'px ' + FONT; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
        ctx.fillText(e.name + '  ' + fmt(e.hp) + ' / ' + fmt(e.maxhp) + (e.shieldMax ? '  🛡 ' + e.shield + '/' + e.shieldMax : ''), bx + w, by - 1);
      }
    }
    ctx.restore();
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2); ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /* ---------------- 화면 좌표(말풍선/데미지 숫자 앵커) ---------------- */
  function screenPosFor(ref) {
    if (!S.active) return null;
    const u = lookup(ref); if (!u) return null;
    return { x: u.hx + u.dx + u.kx, y: u.hy + u.dy + u.ky - u.h * 1.05, h: u.h, w: u.w };
  }
  function enemyAnchor(idx) {
    const u = S.units.find(x => x.side === 'e' && x.idx === idx); if (!u) return null;
    const r = S.cv.getBoundingClientRect();
    return { left: r.left + u.hx - u.w * 0.45, top: r.top + u.hy - u.h * 1.0, width: u.w * 0.9, height: u.h * 1.05 };
  }
  function focusCombo(actorRef) { /* no-op placeholder */ }

  return {
    get active() { return S.active; }, get S() { return S; },
    init, destroy, resize, sync, layout, setScene, lookup, screenPosFor, enemyAnchor,
    attack, enemyTurn, beastSummon, combo,
    breakFx, telegraphFx, enrageFx, healFx, shieldFx, qiFx, castGlow, screenFlash,
    hitReact, fSlash, fImpact, fShock, fBolt, fBeam, fCircle, fPillar, fDragon, fRainbow, fShards, fSparkBurst, fHeal, fShieldHex, addProj,
    wait, run, ms, spd, _styleFor: styleFor
  };
})();
window.BFX = BFX;
