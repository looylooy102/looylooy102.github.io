/* =====================================================================
   K-신화 판타지극 : 천부인 RPG — core.js
   상태·저장·오디오·스탯·가챠·보상·퀘스트
   ===================================================================== */
'use strict';

/* ---------------- 유틸 ---------------- */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function fmt(n) { return Math.round(Number(n) || 0).toLocaleString('ko-KR'); }
function rnd(n) { return Math.floor(Math.random() * n); }
function pick(arr) { return arr[rnd(arr.length)]; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function todayKey() {
  try { return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }); }
  catch (e) { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
}

/* ---------------- 등급·속성 메타 ---------------- */
const ELEMENTS = {
  fire: { name: '화', label: '화(火)', color: '#ff7a4d', glyph: '火' },
  ice: { name: '빙', label: '빙(氷)', color: '#7fd6ff', glyph: '氷' },
  water: { name: '수', label: '수(水)', color: '#4fa8ff', glyph: '水' },
  thunder: { name: '뢰', label: '뢰(雷)', color: '#ffe066', glyph: '雷' },
  wind: { name: '풍', label: '풍(風)', color: '#8fe3a8', glyph: '風' },
  dark: { name: '암', label: '암(暗)', color: '#b07cff', glyph: '暗' },
  light: { name: '광', label: '광(光)', color: '#ffd76b', glyph: '光' }
};
const FX_EL = {
  fire: 'fire', ice: 'ice', water: 'water', thunder: 'thunder', earth: 'wind', wind: 'wind', arrow: 'wind', slash: 'wind', music: 'wind',
  dark: 'dark', gold: 'light', star: 'light', light: 'light', shield: 'light', heal: 'light',
  cosmic: 'dark', laser: 'light', code: 'dark', sonic: 'thunder', alchemy: 'light', rainbow: 'light'
};
function elemOf(fx) { return FX_EL[fx] || 'wind'; }

/* ---------- 상태이상 & 원소 연계 콤보 (불·빙·뢰·풍/암) ---------- */
const STATUS_DEFS = {
  burn: { name: '화상', icon: '火', color: '#ff7a4d', el: ['fire'], combo: '화염 폭풍!', mult: 1.5, desc: '턴마다 최대 체력 4% 피해' },
  freeze: { name: '빙결', icon: '氷', color: '#7fd6ff', el: ['ice', 'water'], combo: '빙하 붕괴!', mult: 1.5, desc: '속도 -30% · 35% 확률 빙결로 턴 손실' },
  shock: { name: '감전', icon: '雷', color: '#ffe066', el: ['thunder'], combo: '뇌전 파쇄!', mult: 1.5, desc: '턴마다 공격력 12% 피해' },
  bleed: { name: '출혈', icon: '血', color: '#ff6b81', el: ['wind', 'dark'], combo: '혈염 참격!', mult: 1.5, desc: '턴마다 최대 체력 3% 피해' }
};
function elToStatus(el) {
  if (el === 'fire') return 'burn';
  if (el === 'ice' || el === 'water') return 'freeze';
  if (el === 'thunder') return 'shock';
  if (el === 'wind' || el === 'dark') return 'bleed';
  return null;
}
function elemComboFor(target, el) {
  if (!target || !target.status || !el) return null;
  for (const k in STATUS_DEFS) {
    if (target.status[k] && STATUS_DEFS[k].el.includes(el)) return { key: k, name: STATUS_DEFS[k].combo, mult: STATUS_DEFS[k].mult };
  }
  return null;
}

const FORMATIONS = {
  balanced: { name: '기본 진형', icon: '⚔', desc: '전열 2 · 후열 3 기본 배치', buffs: '전열 방어 +15% / 후열 공격·기력 +10%' },
  hawk: { name: '학익진', icon: '🦅', desc: '날개를 펼친 공격 진형', buffs: '파티 전체 공격 +10% · 치명타 +8%' },
  iron: { name: '철벽진', icon: '🛡', desc: '흔들리지 않는 수비 진형', buffs: '파티 전체 방어 +20% · 생명력 +12%' },
  spear: { name: '일점돌파진', icon: '🗡', desc: '에이스에게 힘을 몰아주는 진형', buffs: '전열 1번(에이스) 공격 +35% · 치명타 +12% · 속도 +10% / 아군 방어 +5%' }
};

const VIDEO_MODES = [
  { id: 'on', label: '항상 ON', short: '항상 ON', desc: '모든 궁합기·신수 강림에서 풀스크린 영상 연출' },
  { id: 'smart', label: '스마트', short: '스마트', desc: '오늘 첫 1회 · 보스 브레이크 시에만 풀스크린 연출' },
  { id: 'off', label: '항상 OFF', short: 'OFF', desc: '빠른 배너만 표시 (파밍용)' }
];

/* ---------------- 상태 ---------------- */
const SAVE_KEY = 'kmyth_rpg_save_v2';
let state = null;
let _saveTimer = null;

function newCharState() {
  return { lv: 1, exp: 0, star: 1, realm: 0, points: 0, alloc: { atk: 0, mp: 0, def: 0, spd: 0 }, equip: { weapon: null, armor: null, acc: null }, sinbi: {} };
}
function defaultState() {
  const st = {
    v: 2, created: Date.now(),
    coins: 1500, gold: 800, stones: 5,
    items: { potion_0: 3, sinbi_0: 1 },
    books: {},
    roster: {},
    party: ['eulsol', 'danbi', 'noel', 'ureuk'],
    formation: 'balanced',
    inv: [], invSeq: 1,
    beasts: { deer: { star: 1 } },
    guardian: 'deer',
    tower: { floor: 1, best: 0, clears: 0 },
    stages: {},
    gacha: { char: 0, weapon: 0, armor: 0, acc: 0, beast: 0 },
    gachaPity: { char: 0, weapon: 0, armor: 0, acc: 0, beast: 0 },
    seen: { chars: {}, items: {}, beasts: {} },
    daily: { date: todayKey(), eliteUsed: 0, bossUsed: 0, yt: [], revives: 0, offline2x: 0, mercenaryUsed: 0, rankClaimed: false, pvpUsed: 0, ultFirstShown: false },
    settings: { bgm: true, sfx: true, videoMode: 'on', speed: 1, auto: false, autoNext: false, bgmVol: 0.26 },
    rankName: RANK_DEFAULT_NAME, pvpPoints: 0, pvpStats: { wins: 0, losses: 0 }, rankRewards: {}, userId: '',
    nickname: '', protagonist: 'brother', master: false, storySeen: {}, breakBoost: 0, breakQuest: { counts: {} },
    codexClaimed: [],
    usedCoupons: [],
    beastShards: {},
    skillLv: {},
    bookDup: {},
    enhBoost: 0,
    stats: { battles: 0, wins: 0 },
    mirrorFrags: 0,
    bondPoints: 0,
    failCounts: {},
    assistOn: true,
    offlinePending: null,
    lastActiveAt: Date.now(),
    firstPullDone: false
  };
  ['eulsol', 'danbi', 'noel', 'ureuk'].forEach(id => { st.roster[id] = newCharState(); st.seen.chars[id] = true; });
  st.seen.beasts.deer = true;
  // 초기 무명 장비 몇 점 (장비 시스템 안내용)
  ['w0a', 'w0b', 'a0a', 'a0b', 'c0a', 'c0b'].forEach(id => addEquipTo(st, id, 0));
  return st;
}
function addEquipTo(st, itemId, enh) {
  const uid = 'eq' + (st.invSeq++);
  st.inv.push({ uid, id: itemId, enh: enh || 0, by: null });
  st.seen.items[itemId] = true;
  return uid;
}
function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || s.v !== 2 || !s.roster || !s.party) return null;
    // 누락 필드 보정
    const d = { settings: { bgm: true, sfx: true, videoMode: 'on', speed: 1, auto: false }, daily: { date: todayKey(), eliteUsed: 0, bossUsed: 0, yt: [], revives: 0, offline2x: 0, mercenaryUsed: 0, rankClaimed: false, pvpUsed: 0, ultFirstShown: false }, rankName: RANK_DEFAULT_NAME, pvpPoints: 0, pvpStats: { wins: 0, losses: 0 }, rankRewards: {}, tower: { floor: 1, best: 0, clears: 0 }, seen: { chars: {}, items: {}, beasts: {} }, stats: { battles: 0, wins: 0 }, items: {}, books: {}, codexClaimed: [], usedCoupons: [], beastShards: {}, skillLv: {}, bookDup: {}, enhBoost: 0, inv: [], gacha: { char: 0, weapon: 0, armor: 0, acc: 0, beast: 0 }, gachaPity: { char: 0, weapon: 0, armor: 0, acc: 0, beast: 0 }, failCounts: {} };
    for (const k in d) if (s[k] == null) s[k] = d[k];
    for (const k in d.daily) if (s.daily[k] == null) s.daily[k] = Array.isArray(d.daily[k]) ? [] : d.daily[k];
    for (const id in s.beasts) if (s.beasts[id] && s.beasts[id].evo == null) s.beasts[id].evo = 0;
    for (const k in d.gacha) if (s.gacha[k] == null) s.gacha[k] = 0;
    for (const k in d.gachaPity) if (s.gachaPity[k] == null) s.gachaPity[k] = 0;
    if (s.offlinePending === undefined) s.offlinePending = null;
    if (s.mirrorFrags == null) { s.mirrorFrags = Array.isArray(s.mirrors) ? Math.min(MIRROR_FRAGS_TOTAL, s.mirrors.length * MIRROR_FRAGS_PER_SLOT) : 0; delete s.mirrors; }
    if (s.bondPoints == null) s.bondPoints = 0;
    if (s.assistOn == null) s.assistOn = true;
    if (s.enhBoost == null) s.enhBoost = 0;
    if (s.lastActiveAt == null) s.lastActiveAt = Date.now();
    for (const k in d.settings) if (s.settings[k] == null) s.settings[k] = d.settings[k];
    for (const k in d.daily) if (s.daily[k] == null) s.daily[k] = d.daily[k];
    for (const k in d.tower) if (s.tower[k] == null) s.tower[k] = d.tower[k];
    for (const k in d.seen) if (!s.seen[k]) s.seen[k] = {};
    for (const k in d.stats) if (s.stats[k] == null) s.stats[k] = d.stats[k];
    if (s.formation == null || !FORMATIONS[s.formation]) s.formation = 'balanced';
    if (!['on', 'smart', 'off'].includes(s.settings.videoMode)) s.settings.videoMode = 'on';
    if (s.settings.autoNext == null) s.settings.autoNext = false;
    if (s.settings.bgmVol == null) s.settings.bgmVol = 0.26;
    if (s.nickname == null) s.nickname = '';
    if (s.userId == null || s.userId === 'local-player') s.userId = '';
    if (s.protagonist !== 'sister' && s.protagonist !== 'brother') s.protagonist = 'brother';
    if (s.master == null) s.master = false;
    if (s.storySeen == null) s.storySeen = {};
    if (s.breakBoost == null) s.breakBoost = 0;
    if (s.breakQuest == null) s.breakQuest = { counts: {} };
    if (s.breakQuest.counts == null) s.breakQuest.counts = {};
    if (!s.nickname && s.rankName && s.rankName !== RANK_DEFAULT_NAME) { s.nickname = s.rankName; }
    if (!s.userId) s.userId = makeUserId();
    if (s.master) { s.protagonist = s.protagonist || 'brother'; }
    return s;
  } catch (e) { return null; }
}
function saveState() {
  if (!state) return;
  saveNow();
}
function saveNow() {
  if (!state) return;
  if (_saveTimer) { clearTimeout(_saveTimer); _saveTimer = null; }
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { }
}
function resetDailyIfNeeded() {
  if (!state) return;
  const tk = todayKey();
  if (state.daily.date !== tk) {
    state.daily = { date: tk, eliteUsed: 0, bossUsed: 0, yt: [], revives: 0, offline2x: 0, mercenaryUsed: 0, rankClaimed: false, pvpUsed: 0, ultFirstShown: false };
    saveState();
  }
}
function hasSave() { return !!localStorage.getItem(SAVE_KEY); }

/* ---------------- 토스트 ---------------- */
function toast(msg, type) {
  const root = $('#toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast ' + (type || '');
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 320); }, 2300);
  while (root.children.length > 3) root.firstChild.remove();
}

/* ---------------- 오디오 (BGM 3트랙 + Web Audio 효과음) ---------------- */
/* ---------------- 오디오 (부드러운 BGM 루프 + 은은한 Web Audio 효과음) ----------------
   · BGM 기본 볼륨 0.26 (이전 0.42 → 대폭 은은하게), 트랙도 -22 LUFS로 리마스터
   · 사운드는 [둘 다 켜기 / 음악만 끄기 / 타격음만 끄기 / 둘 다 끄기] 4모드로 완전 분리  */
const BGM_DEFAULT_VOL = 0.26;
const SOUND_MODES = [
  { id: 'both', label: '둘 다 켜기', short: '전체 ON', bgm: true, sfx: true, icon: '🔊' },
  { id: 'music_off', label: '음악만 끄기 (타격음만)', short: '타격음만', bgm: false, sfx: true, icon: '🥁' },
  { id: 'sfx_off', label: '타격음만 끄기 (음악만)', short: '음악만', bgm: true, sfx: false, icon: '🎵' },
  { id: 'none', label: '둘 다 끄기', short: '전체 끔', bgm: false, sfx: false, icon: '🔇' }
];
function soundModeId() {
  const bgm = !state || state.settings.bgm !== false, sfx = !state || state.settings.sfx !== false;
  if (bgm && sfx) return 'both';
  if (!bgm && sfx) return 'music_off';
  if (bgm && !sfx) return 'sfx_off';
  return 'none';
}
function soundModeInfo() { return SOUND_MODES.find(m => m.id === soundModeId()) || SOUND_MODES[0]; }
function applySoundMode(id) {
  const m = SOUND_MODES.find(x => x.id === id); if (!m || !state) return;
  state.settings.bgm = m.bgm; state.settings.sfx = m.sfx;
  if (m.bgm) AudioSys.resumeCurrent(); else AudioSys.stopAll();
  if (m.sfx) { AudioSys.unlock(); AudioSys.sfx('click'); }
  saveState(); renderTopbar();
  if (typeof UI !== 'undefined' && UI.tab === 'shop' && UI.shopSub === 'settings' && typeof render === 'function') render();
}
const AudioSys = {
  ctx: null, tracks: {}, cur: null, curName: '', _fade: null,
  init() {
    if (this.ctx) { this.applyVol(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    } catch (e) { }
    const mk = (src) => { const a = new Audio(); a.src = src; a.loop = true; a.preload = 'auto'; a.volume = BGM_DEFAULT_VOL; return a; };
    this.tracks = {
      main: mk('assets/audio/bgm_main.mp3'),
      battle: mk('assets/audio/bgm_battle.mp3'),
      boss: mk('assets/audio/bgm_boss.mp3')
    };
    this.applyVol();
  },
  bgmVol() { const v = (state && state.settings && state.settings.bgmVol != null) ? Number(state.settings.bgmVol) : BGM_DEFAULT_VOL; return clamp(isFinite(v) ? v : BGM_DEFAULT_VOL, 0, 0.6); },
  applyVol() { const v = this.bgmVol(); Object.keys(this.tracks).forEach(k => { try { this.tracks[k].volume = v; } catch (e) { } }); },
  unlock() {
    this.init();
    try { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); } catch (e) { }
  },
  play(name) {
    if (!state || !state.settings.bgm) { this.stopAll(); this.curName = name || this.curName; return; }
    this.init();
    if (this.curName === name && this.cur && !this.cur.paused) return;
    this.stopAll();
    this.curName = name || 'main';
    const t = this.tracks[this.curName];
    if (!t) return;
    try {
      t.currentTime = 0; this.applyVol(); t.volume = 0.0001;
      const p = t.play(); if (p && p.catch) p.catch(() => { });
      // 0.9초 페이드 인 (갑자기 크게 터지지 않도록)
      const target = this.bgmVol(); const t0 = performance.now();
      const fade = () => { if (this.cur !== t) return; const k = Math.min(1, (performance.now() - t0) / 900); try { t.volume = target * k; } catch (e) { } if (k < 1) requestAnimationFrame(fade); };
      this.cur = t; requestAnimationFrame(fade);
    } catch (e) { }
  },
  stopAll() {
    Object.keys(this.tracks).forEach(k => { try { this.tracks[k].pause(); } catch (e) { } });
    this.cur = null;
  },
  resumeCurrent() {
    if (!state || !state.settings.bgm) return;
    const name = this.curName || 'main';
    this.curName = ''; this.play(name);
  },
  syncVolume() { this.applyVol(); },
  /* 은은한 효과음 — 날카로운 sawtooth/square 제거, 사인/트라이앵글 위주 + 낮은 게인 */
  sfx(kind) {
    if (!state || !state.settings.sfx) return;
    this.init();
    const ctx = this.ctx; if (!ctx) return;
    try { if (ctx.state === 'suspended') ctx.resume(); } catch (e) { }
    const t = ctx.currentTime;
    const MASTER = 0.42;
    const master = ctx.createGain(); master.gain.value = MASTER; master.connect(ctx.destination);
    const tone = (freq, dur, type, gain, slideTo, delay) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t + (delay || 0));
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + (delay || 0) + dur);
      g.gain.setValueAtTime(0.0001, t + (delay || 0));
      g.gain.exponentialRampToValueAtTime(gain || 0.1, t + (delay || 0) + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (delay || 0) + dur);
      o.connect(g); g.connect(master);
      o.start(t + (delay || 0)); o.stop(t + (delay || 0) + dur + 0.04);
    };
    const noise = (dur, gain, filterFreq, delay) => {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.6);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const f = ctx.createBiquadFilter(); f.type = filterFreq > 1500 ? 'highpass' : 'lowpass'; f.frequency.value = filterFreq || 1200; f.Q.value = 0.7;
      const g = ctx.createGain(); g.gain.value = gain || 0.1;
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t + (delay || 0));
    };
    switch (kind) {
      case 'click': tone(740, 0.05, 'sine', 0.05); break;
      case 'hit': noise(0.08, 0.13, 700); tone(120, 0.12, 'triangle', 0.09, 70); break;
      case 'crit': noise(0.11, 0.16, 1100); tone(720, 0.14, 'triangle', 0.08, 240); break;
      case 'slash': noise(0.13, 0.12, 2400); tone(980, 0.10, 'triangle', 0.05, 360); break;
      case 'fire': noise(0.24, 0.13, 600); tone(150, 0.28, 'triangle', 0.07, 70); break;
      case 'heal': tone(587, 0.16, 'sine', 0.08, 880); tone(880, 0.2, 'sine', 0.06, 1175, 0.09); break;
      case 'shield': tone(392, 0.2, 'sine', 0.08, 784); break;
      case 'break': noise(0.26, 0.17, 400); tone(196, 0.3, 'triangle', 0.1, 70); tone(1175, 0.24, 'sine', 0.07, 440, 0.05); break;
      case 'coin': tone(988, 0.07, 'sine', 0.07); tone(1319, 0.12, 'sine', 0.07, null, 0.06); break;
      case 'open': tone(523, 0.09, 'sine', 0.07, 784); tone(784, 0.14, 'sine', 0.06, 1047, 0.08); break;
      case 'levelup': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'sine', 0.08, null, i * 0.08)); break;
      case 'gacha': [440, 554, 659, 880].forEach((f, i) => tone(f, 0.22, 'sine', 0.07, null, i * 0.07)); noise(0.3, 0.04, 4000, 0.1); break;
      case 'gacha5': [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.3, 'sine', 0.085, null, i * 0.07)); noise(0.45, 0.05, 5000, 0.15); break;
      case 'ult': tone(110, 0.7, 'triangle', 0.12, 62); noise(0.5, 0.13, 420); tone(880, 0.5, 'sine', 0.07, 260, 0.1); break;
      case 'beast': tone(196, 0.6, 'triangle', 0.1, 392); noise(0.45, 0.1, 320, 0.05); tone(784, 0.4, 'sine', 0.07, 1175, 0.15); break;
      case 'promote': [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.34, 'sine', 0.085, null, i * 0.09)); noise(0.6, 0.05, 3600, 0.2); break;
      case 'error': tone(196, 0.12, 'sine', 0.07); tone(165, 0.16, 'sine', 0.07, null, 0.1); break;
      case 'win': [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.28, 'sine', 0.085, null, i * 0.1)); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'sine', 0.085, null, i * 0.14)); break;
      default: tone(660, 0.05, 'sine', 0.045);
    }
  }
};

/* ---------------- 스탯 계산 ---------------- */
function itemById(id) { return EQUIP_ITEMS.find(i => i.id === id) || null; }
function beastById(id) { return BEASTS.find(b => b.id === id) || null; }
function invItem(uid) { return state.inv.find(x => x.uid === uid) || null; }
function enhancedStats(item, enh) {
  const out = {};
  for (const k in item.stats) out[k] = Math.round(item.stats[k] * (1 + 0.12 * enh) * 10) / 10;
  return out;
}
function statsText(st) {
  const parts = [];
  if (st.atk) parts.push('공격 +' + (Math.round(st.atk * 10) / 10));
  if (st.def) parts.push('방어 +' + (Math.round(st.def * 10) / 10));
  if (st.hp) parts.push('생명 +' + (Math.round(st.hp * 10) / 10));
  if (st.spd) parts.push('속도 +' + (Math.round(st.spd * 10) / 10));
  if (st.mp) parts.push('기력 +' + (Math.round(st.mp * 10) / 10));
  if (st.crit) parts.push('치명 +' + (Math.round(st.crit * 10) / 10) + '%');
  return parts.join(' · ');
}
function charStats(cid) {
  const C = CHARS[cid], R = state.roster[cid];
  if (!C || !R) return null;
  const realm = REALMS[R.realm] || REALMS[0];
  const lvF = 1 + (R.lv - 1) * 0.085;
  const starF = 1 + (R.star - 1) * 0.12;
  const rm = realm.mult;
  const s = {
    hp: C.base.hp * lvF * rm * starF,
    atk: C.base.atk * lvF * rm * starF,
    def: C.base.def * lvF * rm * starF,
    spd: C.base.spd * (1 + (R.lv - 1) * 0.05) * starF,
    mp: C.base.mp * (1 + (R.lv - 1) * 0.05) * (1 + (rm - 1) * 0.5) * starF
  };
  if (R.realm >= 1) s.atk *= 1.10;
  if (R.realm >= 2) s.def *= 1.20;
  if (R.realm >= 3) s.spd *= 1.20;
  if (R.realm >= 5) { s.hp *= 1.10; s.atk *= 1.10; s.def *= 1.10; s.spd *= 1.10; }
  // 자유 스탯 포인트
  s.atk += (R.alloc.atk || 0) * 2.5; s.mp += (R.alloc.mp || 0) * 4; s.def += (R.alloc.def || 0) * 2; s.spd += (R.alloc.spd || 0) * 1.2;
  // 신비환 영구 보너스
  let sbHp = 0, sbAtk = 0, sbDef = 0, sbSpd = 0;
  for (const id in (R.sinbi || {})) {
    const n = R.sinbi[id] || 0; if (!n) continue;
    const S = SINBI.find(x => x.id === id); if (!S) continue;
    sbHp += (S.bonus.hp || 0) * n; sbAtk += (S.bonus.atk || 0) * n; sbDef += (S.bonus.def || 0) * n; sbSpd += (S.bonus.spd || 0) * n;
  }
  s.hp += sbHp; s.atk += sbAtk; s.def += sbDef; s.spd += sbSpd;
  // 캐릭터 패시브 스탯
  const pk = C.passive ? C.passive.key : '';
  if (pk === 'def20') s.def *= 1.20;
  if (pk === 'def8') s.def *= 1.08;
  if (pk === 'hp15') s.hp *= 1.15;
  if (pk === 'hp5') s.hp *= 1.05;
  if (pk === 'spd8') s.spd *= 1.08;
  if (pk === 'spd15') s.spd *= 1.15;
  if (pk === 'all8') { s.hp *= 1.08; s.atk *= 1.08; s.def *= 1.08; s.spd *= 1.08; }
  if (pk === 'crit12spd10') s.spd *= 1.10;
  // 장비 3슬롯
  let crit = 0;
  ['weapon', 'armor', 'acc'].forEach(slot => {
    const uid = R.equip[slot]; if (!uid) return;
    const inst = invItem(uid); if (!inst || inst.by !== cid) return;
    const it = itemById(inst.id); if (!it) return;
    const st = enhancedStats(it, inst.enh);
    s.hp += st.hp || 0; s.atk += st.atk || 0; s.def += st.def || 0; s.spd += st.spd || 0; s.mp += st.mp || 0; crit += st.crit || 0;
  });
  if (pk === 'crit20') crit += 20;
  if (pk === 'crit10') crit += 10;
  if (pk === 'crit12spd10') crit += 12;
  if (R.realm >= 6) crit += 15;
  return { hp: Math.round(s.hp), atk: Math.round(s.atk), def: Math.round(s.def), spd: Math.round(s.spd * 10) / 10, mp: Math.round(s.mp), crit: Math.min(80, Math.round(crit)) };
}
function codexCounts() {
  const total = Object.keys(CHARS).length + EQUIP_ITEMS.length + BEASTS.length;
  let seen = 0;
  seen += Object.keys(state.seen.chars || {}).filter(k => state.seen.chars[k] && CHARS[k]).length;
  seen += EQUIP_ITEMS.filter(i => state.seen.items && state.seen.items[i.id]).length;
  seen += BEASTS.filter(b => state.seen.beasts && state.seen.beasts[b.id]).length;
  return { seen, total, pct: Math.floor(seen / total * 100) };
}
function codexBonus() {
  const { pct } = codexCounts();
  const b = {};
  for (const t of CODEX_TIERS) {
    if (pct >= t.pct) {
      for (const k in t.bonus) b[k] = (b[k] || 0) + t.bonus[k];
    }
  }
  return b;
}
function markSeen(kind, id) {
  if (!state.seen[kind]) state.seen[kind] = {};
  if (state.seen[kind][id]) return false;
  const before = codexCounts().pct;
  state.seen[kind][id] = true;
  const after = codexCounts().pct;
  const crossed = CODEX_TIERS.filter(t => t.pct > before && t.pct <= after);
  if (crossed.length) toast('📖 도감 달성률 ' + after + '% — 영구 보너스 획득! 상점·도감에서 보상 수령', 'gold');
  return true;
}
function applyDoctrineStats(s, cid, idx) {
  const f = state.formation;
  if (f === 'hawk') { s.atk *= 1.10; s.crit += 8; }
  else if (f === 'iron') { s.def *= 1.20; s.hp *= 1.12; }
  else if (f === 'spear') {
    if (idx === 0) { s.atk *= 1.35; s.crit += 12; s.spd *= 1.10; }
    else s.def *= 1.05;
  }
}
function battleStats(cid, party) {
  const s = charStats(cid); if (!s) return null;
  party = party || state.party;
  // 파티 전체 패시브
  for (const m of party) {
    const P = CHARS[m]; if (!P || !P.passive) continue;
    const k = P.passive.key;
    if (k === 'teamDef8') s.def *= 1.08;
    if (k === 'teamDef5') s.def *= 1.05;
    if (k === 'teamSpd8') s.spd *= 1.08;
    if (k === 'teamHp8') s.hp *= 1.08;
    if (k === 'teamMp5') s.mp *= 1.05;
  }
  const idx = party.indexOf(cid);
  if (idx >= 0 && idx < 2) s.def = Math.round(s.def * 1.15);       // 전열: 방어 +15%
  else if (idx >= 2) { s.atk = Math.round(s.atk * 1.10); s.mp = Math.round(s.mp * 1.10); } // 후열: 공격·기력 +10%
  applyDoctrineStats(s, cid, idx);
  // 도감 보너스 + 천부인 거울 유물 보너스 + 인연 레벨 보너스
  const cb = codexBonus();
  const mb = mirrorBonus();
  const bb = bondLevelInfo().bonus || {};
  const allF = 1 + ((cb.all || 0) + (mb.all || 0) + (bb.all || 0)) / 100;
  s.atk = Math.round(s.atk * allF * (1 + ((cb.atk || 0) + (mb.atk || 0) + (bb.atk || 0)) / 100));
  s.hp = Math.round(s.hp * allF * (1 + ((cb.hp || 0) + (mb.hp || 0) + (bb.hp || 0)) / 100));
  s.def = Math.round(s.def * allF * (1 + ((cb.def || 0) + (mb.def || 0)) / 100));
  s.spd = Math.round(s.spd * allF * (1 + ((cb.spd || 0) + (mb.spd || 0)) / 100) * 10) / 10;
  s.mp = Math.round(s.mp * allF);
  s.crit = Math.min(85, Math.round((s.crit || 0) + (mb.crit || 0)));
  // 수호 신수 버프
  if (state.guardian && state.beasts[state.guardian]) {
    const B = beastById(state.guardian), g = state.beasts[state.guardian];
    if (B) {
      const sm = (1 + ((g.star || 1) - 1) * 0.15) * (BEAST_EVO[g.evo || 0] ? BEAST_EVO[g.evo || 0].buffMult : 1);
      if (B.buff.atk) s.atk = Math.round(s.atk * (1 + B.buff.atk * sm / 100));
      if (B.buff.def) s.def = Math.round(s.def * (1 + B.buff.def * sm / 100));
      if (B.buff.hp) s.hp = Math.round(s.hp * (1 + B.buff.hp * sm / 100));
      if (B.buff.spd) s.spd = Math.round(s.spd * (1 + B.buff.spd * sm / 100) * 10) / 10;
      if (B.buff.mp) s.mp = Math.round(s.mp * (1 + B.buff.mp * sm / 100));
    }
  }
  s.crit = Math.min(85, Math.round(s.crit || 0));
  s.spd = Math.round(s.spd * 10) / 10;
  return s;
}
function calcPower(s) { return Math.round(s.hp * 0.22 + s.atk * 2.4 + s.def * 2.0 + s.spd * 1.6 + s.mp * 0.25); }
function charPower(cid) { const s = battleStats(cid); return s ? calcPower(s) : 0; }
function partyPower() { let p = 0; (state.party || []).forEach(c => { if (state.roster[c]) p += charPower(c); }); return p; }
function rosterPower(cid) { return calcPower(charStats(cid) || {}); }

/* ---------------- 경험치·레벨·경지 ---------------- */
function needExp(lv) { return 35 + lv * 20; }
function maxLevelOf(cid) { const R = state.roster[cid]; return REALMS[R.realm].cap; }
function gainExp(cid, amount) {
  const R = state.roster[cid]; if (!R) return { lvUps: 0, capped: false };
  const cap = REALMS[R.realm].cap;
  if (R.lv >= cap) { return { lvUps: 0, capped: true }; }
  R.exp += amount; let ups = 0;
  while (R.lv < cap && R.exp >= needExp(R.lv)) {
    R.exp -= needExp(R.lv); R.lv++; R.points += 3; ups++;
  }
  if (R.lv >= cap) R.exp = 0;
  return { lvUps: ups, capped: R.lv >= cap };
}
function canBreakthrough(cid) {
  const R = state.roster[cid]; if (!R) return { ok: false, reason: '' };
  if (R.realm >= REALMS.length - 1) return { ok: false, reason: '이미 최종 경지(현경)에 도달했습니다.' };
  const realm = REALMS[R.realm]; const cap = realm.cap;
  const floorNow = realmFloorOf(R.lv, R.realm);
  const pill = PILLS[R.realm];
  const have = state.items[pill.id] || 0;
  if (R.lv < cap) return { ok: false, lvOk: false, pillOk: have > 0, reason: '🔒 ' + realm.name + ' ' + realm.floors + '층 도달 필요 (현재 ' + floorNow + '층)', pill, have };
  if (have <= 0) return { ok: false, lvOk: true, pillOk: false, reason: '🔒 돌파단 필요 — ' + pill.name + ' (돌파 퀘스트 확률 드롭 · 상점)', pill, have };
  return { ok: true, lvOk: true, pillOk: true, pill, have };
}
function doBreakthrough(cid) {
  const chk = canBreakthrough(cid); if (!chk.ok) { toast(chk.reason || '아직 돌파할 수 없습니다.', 'red'); return false; }
  const R = state.roster[cid];
  const C = CHARS[cid];
  const fromRealm = R.realm;
  const before = { power: calcPower(charStats(cid) || {}), stats: charStats(cid) || {} };
  state.items[chk.pill.id]--;
  if (state.items[chk.pill.id] <= 0) delete state.items[chk.pill.id];
  R.realm++; R.points += 5; R.exp = 0;
  const after = { power: calcPower(charStats(cid) || {}), stats: charStats(cid) || {} };
  saveState();
  const info = { type: 'realm', cid: cid, name: C.name, img: C.img || (C.sprite || ''), grade: C.grade, collab: !!C.collab, color: C.color || '#ffd76b',
    fromName: REALMS[fromRealm].name, fromHan: REALMS[fromRealm].han, toName: REALMS[R.realm].name, toHan: REALMS[R.realm].han,
    toBonus: REALMS[R.realm].bonus, toDesc: REALMS[R.realm].desc, mult: REALMS[R.realm].mult, before: before, after: after, points: 5 };
  toast('⚡ ' + C.name + ' — [' + REALMS[R.realm].name + '] 경지 돌파! 능력치가 대폭 상승했습니다.', 'gold');
  AudioSys.sfx('levelup');
  if (typeof showPromotionCinematic === 'function') showPromotionCinematic(info);
  return true;
}
function allocatePoint(cid, stat) {
  const R = state.roster[cid]; if (!R || R.points <= 0) return false;
  if (!['atk', 'mp', 'def', 'spd'].includes(stat)) return false;
  R.points--; R.alloc[stat] = (R.alloc[stat] || 0) + 1;
  AudioSys.sfx('click'); saveState(); return true;
}
function useSinbi(cid, sinbiId) {
  const S = SINBI.find(x => x.id === sinbiId); if (!S) return false;
  if ((state.items[sinbiId] || 0) <= 0) { toast(S.name + '이(가) 부족합니다.', 'red'); return false; }
  const R = state.roster[cid]; if (!R) return false;
  state.items[sinbiId]--; if (state.items[sinbiId] <= 0) delete state.items[sinbiId];
  R.sinbi = R.sinbi || {}; R.sinbi[sinbiId] = (R.sinbi[sinbiId] || 0) + 1;
  toast('💊 ' + CHARS[cid].name + '이(가) ' + S.name + '을(를) 복용 — 영구 능력치 상승!', 'green');
  AudioSys.sfx('heal'); saveState(); return true;
}

/* ---------------- 장비 ---------------- */
function equipItem(cid, uid) {
  const inst = invItem(uid); if (!inst) return false;
  const it = itemById(inst.id); if (!it) return false;
  const R = state.roster[cid]; if (!R) return false;
  const slot = it.slot;
  // 다른 캐릭터가 장착 중이면 해제
  if (inst.by && inst.by !== cid) { const prev = state.roster[inst.by]; if (prev) prev.equip[slot] = null; }
  // 이 캐릭터의 기존 장비 해제
  const oldUid = R.equip[slot];
  if (oldUid) { const old = invItem(oldUid); if (old) old.by = null; }
  R.equip[slot] = uid; inst.by = cid;
  AudioSys.sfx('open'); saveState(); return true;
}
function unequipSlot(cid, slot) {
  const R = state.roster[cid]; if (!R) return false;
  const uid = R.equip[slot]; if (!uid) return false;
  const inst = invItem(uid); if (inst) inst.by = null;
  R.equip[slot] = null; saveState(); return true;
}
function enhanceCost(inst) {
  const it = itemById(inst.id);
  return { stones: 1 + Math.floor(inst.enh / 2), gold: Math.round((inst.enh + 1) * 35 * (it.grade + 1)) };
}
/* ---------- 강화 성공 확률: +1~+3 100% · +4부터 80→65→50→35→30→25→20% (실패해도 장비 파괴 없음) ---------- */
const ENHANCE_RATES = { 1: 100, 2: 100, 3: 100, 4: 80, 5: 65, 6: 50, 7: 35, 8: 30, 9: 25, 10: 20 };
const ENHANCE_BOOST_PCT = 25;
function enhanceBaseRate(targetLv) { return ENHANCE_RATES[targetLv] != null ? ENHANCE_RATES[targetLv] : 20; }
function enhanceRateFor(inst) {
  const base = enhanceBaseRate(inst.enh + 1);
  return Math.min(100, base + (state.enhBoost ? ENHANCE_BOOST_PCT : 0));
}
/* 보상형 시청 부스트 진입점 — 추후 AdMob 보상형 광고로 그대로 치환 가능 */
function rewardedViewAvailable() { return true; }
function applyEnhanceBoost() { state.enhBoost = 1; saveState(); return true; }
function enhanceItem(uid) {
  const inst = invItem(uid); if (!inst) return { ok: false, success: false, msg: '장비를 찾을 수 없습니다.' };
  if (inst.enh >= 10) return { ok: false, success: false, msg: '이미 최대 강화(+10)입니다.' };
  const c = enhanceCost(inst);
  if (state.stones < c.stones) { toast('강화석이 부족합니다. (필요 ' + c.stones + '개)', 'red'); AudioSys.sfx('error'); return { ok: false, success: false, msg: '강화석이 부족합니다.' }; }
  if (state.gold < c.gold) { toast('골드가 부족합니다. (필요 ' + fmt(c.gold) + ')', 'red'); AudioSys.sfx('error'); return { ok: false, success: false, msg: '골드가 부족합니다.' }; }
  const target = inst.enh + 1;
  const rate = enhanceRateFor(inst);
  const usedBoost = !!state.enhBoost;
  state.stones -= c.stones; state.gold -= c.gold;
  if (usedBoost) state.enhBoost = 0;
  const success = rate >= 100 || Math.random() * 100 < rate;
  if (success) {
    inst.enh = target;
    AudioSys.sfx('levelup'); saveState();
    return { ok: true, success: true, rate, target, usedBoost, msg: '⬆ 강화 성공! +' + target + ' 달성! (성공률 ' + rate + '%)' };
  }
  // 실패: 장비 파괴 없음 · 강화석 50% 환급
  const refund = Math.ceil(c.stones * 0.5); state.stones += refund;
  AudioSys.sfx('error'); saveState();
  return { ok: true, success: false, rate, target, usedBoost, msg: '💥 강화 실패… (성공률 ' + rate + '%) 장비는 무사! 강화석 ' + refund + '개 환급' };
}
/* 구 함수 호환용 */
function enhanceItemOld(uid) {
  const inst = invItem(uid); if (!inst) return false;
  if (inst.enh >= 10) { toast('이미 최대 강화(+10)입니다.', 'red'); return false; }
  const c = enhanceCost(inst);
  if (state.stones < c.stones) { toast('강화석이 부족합니다. (필요 ' + c.stones + '개)', 'red'); AudioSys.sfx('error'); return false; }
  if (state.gold < c.gold) { toast('골드가 부족합니다. (필요 ' + fmt(c.gold) + ')', 'red'); AudioSys.sfx('error'); return false; }
  state.stones -= c.stones; state.gold -= c.gold; inst.enh++;
  AudioSys.sfx('levelup'); saveState(); return true;
}
/* ---------- ✨ 추천 장착: 파티 5명 × 3슬롯(무기·방어구·장신구) 최적 장비 일괄 장착 ---------- */
function equipFitScore(inst, cid, slot) {
  const it = itemById(inst.id); if (!it || it.slot !== slot) return 0;
  const st = enhancedStats(it, inst.enh || 0);
  const C = CHARS[cid]; const role = (C && C.role) || '';
  let s = it.grade * 100000 + (inst.enh || 0) * 1000;
  const has = (w) => role.indexOf(w) >= 0;
  if (slot === 'weapon') {
    const atkFocused = has('근접') || has('원거리') || has('암살') || has('균형') || has('탱커') || has('딜탱') || has('딜러');
    s += (st.atk || 0) * 10 * (atkFocused ? 2.2 : 1);
    s += (st.crit || 0) * 14 * (atkFocused ? 1.5 : 1);
    s += (st.mp || 0) * 4 * (atkFocused ? 0.5 : 2.5);
    s += (st.spd || 0) * 8;
  } else if (slot === 'armor') {
    s += (st.hp || 0) * 2.4 + (st.def || 0) * 12 + (st.mp || 0) * 1.5;
  } else {
    s += (st.atk || 0) * 10 + (st.crit || 0) * 16 + (st.spd || 0) * 14 + (st.hp || 0) * 1.2 + (st.mp || 0) * 3 + (st.def || 0) * 4;
  }
  return s;
}
function recommendEquip() {
  const party = state.party.filter(c => state.roster[c]).slice(0, 5);
  const slots = ['weapon', 'armor', 'acc'];
  let changed = 0; const before = partyPower();
  // 파티원 장비 초기화 (비파티원 장착분은 유지)
  party.forEach(cid => {
    const R = state.roster[cid];
    slots.forEach(sl => { const uid = R.equip[sl]; if (uid) { const inst = invItem(uid); if (inst) inst.by = null; R.equip[sl] = null; } });
  });
  slots.forEach(slot => {
    const items = state.inv.filter(x => { const it = itemById(x.id); return it && it.slot === slot && !x.by; });
    items.sort((a, b) => { const ia = itemById(a.id), ib = itemById(b.id); return (ib.grade - ia.grade) || ((b.enh || 0) - (a.enh || 0)); });
    const assigned = {};
    for (const inst of items) {
      let best = null, bestScore = -1;
      for (const cid of party) { if (assigned[cid]) continue; const sc = equipFitScore(inst, cid, slot); if (sc > bestScore) { bestScore = sc; best = cid; } }
      if (!best) break;
      assigned[best] = inst.uid;
    }
    for (const cid in assigned) {
      const R = state.roster[cid]; R.equip[slot] = assigned[cid];
      const inst = invItem(assigned[cid]); if (inst) inst.by = cid;
      changed++;
    }
  });
  const after = partyPower();
  saveState();
  return { changed, before, after };
}
function decomposeValue(inst) {
  const it = itemById(inst.id);
  return { stones: (it.grade + 1) * 2 + Math.floor(inst.enh / 2), gold: 50 * (it.grade + 1) + inst.enh * 20 };
}
function decomposeItem(uid) {
  const idx = state.inv.findIndex(x => x.uid === uid); if (idx < 0) return false;
  const inst = state.inv[idx];
  if (inst.by) { toast('장착 중인 장비는 먼저 해제해 주세요.', 'red'); return false; }
  const it = itemById(inst.id); const v = decomposeValue(inst);
  state.inv.splice(idx, 1);
  state.stones += v.stones; state.gold += v.gold;
  toast('♻ ' + it.name + ' 분해 — 강화석 +' + v.stones + ', 골드 +' + fmt(v.gold), 'green');
  AudioSys.sfx('coin'); saveState(); return true;
}
function decomposeGrade(gradeMax) {
  const targets = state.inv.filter(x => !x.by && itemById(x.id).grade <= gradeMax);
  if (!targets.length) { toast('분해할 여분 장비가 없습니다.', ''); return 0; }
  let s = 0, g = 0;
  targets.forEach(t => { const v = decomposeValue(t); s += v.stones; g += v.gold; state.inv.splice(state.inv.indexOf(t), 1); });
  state.stones += s; state.gold += g;
  toast('♻ 여분 장비 ' + targets.length + '개 분해 — 강화석 +' + s + ', 골드 +' + fmt(g), 'green');
  AudioSys.sfx('coin'); saveState(); return targets.length;
}

/* ---------------- 입수 처리 (캐릭터/신수/비급/장비) ---------------- */
function acquireChar(cid, isPull) {
  const C = CHARS[cid]; if (!C) return null;
  if (state.roster[cid]) {
    // 중복 캐릭터 → 인연 포인트 +50 또는 천부인 거울 파편 +2로 자동 변환
    const fragsFull = (state.mirrorFrags || 0) >= MIRROR_FRAGS_TOTAL;
    const bondFull = (state.bondPoints || 0) >= 500;
    let toFrag;
    if (fragsFull) toFrag = false;
    else if (bondFull) toFrag = true;
    else toFrag = Math.random() < 0.5;
    if (toFrag) {
      const r = addMirrorFrags(2, { silent: true });
      return { cid, dup: true, msg: '중복 → 🪞 거울 파편 +2' + (r.completed.length ? ' · 칸 완성!' : '') };
    }
    addBondPoints(BOND_DUP_POINTS, true);
    return { cid, dup: true, msg: '중복 → 💞 인연 포인트 +' + BOND_DUP_POINTS };
  }
  state.roster[cid] = newCharState();
  markSeen('chars', cid);
  if (state.party.length < 5) state.party.push(cid);
  let extra = '';
  if (state.books[cid]) extra = ' (비급 보유 중 → 2번째 스킬 즉시 개방)';
  return { cid, dup: false, msg: 'NEW!' + extra };
}
function acquireBeast(bid, isPull) {
  const B = beastById(bid); if (!B) return null;
  state.beastShards = state.beastShards || {};
  if (state.beasts[bid]) {
    const g = state.beasts[bid];
    if (g.evo == null) g.evo = 0;
    let msg;
    if ((g.star || 1) < 5) { g.star = (g.star || 1) + 1; state.beastShards[bid] = (state.beastShards[bid] || 0) + 1; msg = '★' + g.star + ' 성급 돌파! 진화 조각 +1'; }
    else { state.beastShards[bid] = (state.beastShards[bid] || 0) + 2; state.coins += 50; state.stones += 4; msg = '★5 최대 — 진화 조각 +2, 천부옥 +50, 강화석 +4 환급'; }
    return { bid, dup: true, msg };
  }
  state.beasts[bid] = { star: 1, evo: 0 };
  markSeen('beasts', bid);
  return { bid, dup: false, msg: 'NEW!' };
}
/* ---------- 신수 진화 (유체 → 성체 → 신화 각성) ---------- */
function beastEvo(id) { const g = state.beasts[id]; return g ? (g.evo || 0) : 0; }
function beastShardCount(id) { return (state.beastShards && state.beastShards[id]) || 0; }
function beastBuffMult(id) { const e = BEAST_EVO[beastEvo(id)]; return e ? e.buffMult : 1; }
function beastActiveMult(id) { const e = BEAST_EVO[beastEvo(id)]; return e ? e.activeMult : 1; }
function beastEvoCost(id) {
  const g = state.beasts[id]; if (!g) return null;
  const evo = g.evo || 0; if (evo >= BEAST_EVO.length - 1) return null;
  const base = BEAST_EVO[evo + 1].cost;
  const shards = beastShardCount(id);
  if (shards >= base.shard) return { stones: base.stones, gold: base.gold, shard: base.shard, useShard: true };
  return { stones: base.stoneNoShard || base.stones, gold: base.gold, shard: 0, useShard: false };
}
function evolveBeast(id) {
  const g = state.beasts[id]; const B = beastById(id); if (!g || !B) return { ok: false, msg: '보유하지 않은 신수입니다.' };
  const evo = g.evo || 0;
  if (evo >= BEAST_EVO.length - 1) return { ok: false, msg: '이미 3단계 신화 각성에 도달했습니다.' };
  const c = beastEvoCost(id);
  if (state.stones < c.stones) return { ok: false, msg: '강화석이 부족합니다. (필요 ' + c.stones + '개, 보유 ' + state.stones + ')' };
  if (state.gold < c.gold) return { ok: false, msg: '골드가 부족합니다. (필요 ' + fmt(c.gold) + ')' };
  const fromEvo = evo;
  const beforeBuff = beastBuffText(B, g.star, evo), beforeAct = beastActiveMult(id);
  const powerBefore = partyPower();
  state.stones -= c.stones; state.gold -= c.gold;
  if (c.useShard) { state.beastShards[id] = (state.beastShards[id] || 0) - c.shard; if (state.beastShards[id] <= 0) delete state.beastShards[id]; }
  g.evo = evo + 1;
  const info = BEAST_EVO[g.evo];
  const afterBuff = beastBuffText(B, g.star, g.evo), afterAct = beastActiveMult(id);
  saveState();
  toast('🐉 ' + B.name + ' — ' + info.title + ' 진화 성공! ' + info.desc, 'gold');
  if (typeof showPromotionCinematic === 'function') showPromotionCinematic({
    type: 'beast', bid: id, name: B.name, img: B.img || (B.sprite || ''), grade: B.grade, collab: !!B.collab, color: B.color || '#7fd0ff', glyph: B.glyph,
    fromName: BEAST_EVO[fromEvo].title, toName: info.title, toDesc: info.desc,
    beforeTxt: beforeBuff + ' · 강림 ×' + beforeAct, afterTxt: afterBuff + ' · 강림 ×' + afterAct,
    fromEvo: fromEvo, toEvo: g.evo, powerBefore: powerBefore, powerAfter: partyPower()
  });
  return { ok: true, msg: '🐉 ' + B.name + ' — ' + info.title + ' 진화 성공! ' + info.desc };
}
function acquireBook(cid) {
  const bk = BOOKS[cid]; if (!bk) return { msg: '' };
  if (state.books[cid]) { state.bookDup = state.bookDup || {}; state.bookDup[cid] = (state.bookDup[cid] || 0) + 1; return { dup: true, msg: bk.name + ' 중복 → 무공 중복 비급 +1 (무공 강화 재료)' }; }
  state.books[cid] = true;
  const owned = !!state.roster[cid];
  return { dup: false, msg: bk.name + (owned ? ' 습득! ' + CHARS[cid].name + ' 2번째 무공 해금' : ' 보관 (동료 영입 시 해금)') };
}
/* ---------- 무공(스킬) 등급 강화 Lv.1~Lv.5 ---------- */
const SKILL_UP_COSTS = [
  { stones: 3, gold: 300 },   // Lv1 -> Lv2
  { stones: 6, gold: 900 },   // Lv2 -> Lv3
  { stones: 10, gold: 2000 }, // Lv3 -> Lv4
  { stones: 16, gold: 4000 }  // Lv4 -> Lv5
];
function skillLv(cid, idx) { const a = state.skillLv && state.skillLv[cid]; return (a && a[idx]) || 1; }
function skillPowerMult(lv) { return 1 + 0.12 * (lv - 1); }
function skillUpCost(cid, idx) {
  const lv = skillLv(cid, idx); if (lv >= 5) return null;
  const base = SKILL_UP_COSTS[lv - 1];
  const dup = (state.bookDup && state.bookDup[cid]) || 0;
  if (dup >= 1) return { stones: Math.ceil(base.stones / 2), gold: base.gold, useDup: 1 };
  return { stones: base.stones, gold: base.gold, useDup: 0 };
}
function upgradeSkill(cid, idx) {
  const C = CHARS[cid]; if (!C || !C.skills[idx]) return { ok: false, msg: '존재하지 않는 무공입니다.' };
  if (idx === 1 && !state.books[cid]) return { ok: false, msg: '무공법서(비급)를 먼저 습득해야 강화할 수 있습니다.' };
  const lv = skillLv(cid, idx);
  if (lv >= 5) return { ok: false, msg: '이미 최대 레벨(Lv.5)입니다.' };
  const c = skillUpCost(cid, idx);
  if (state.stones < c.stones) return { ok: false, msg: '강화석이 부족합니다. (필요 ' + c.stones + '개)' };
  if (state.gold < c.gold) return { ok: false, msg: '골드가 부족합니다. (필요 ' + fmt(c.gold) + ')' };
  const targetLv = lv + 1;
  const rate = Math.min(100, enhanceBaseRate(targetLv) + (state.enhBoost ? ENHANCE_BOOST_PCT : 0));
  const usedBoost = !!state.enhBoost;
  state.stones -= c.stones; state.gold -= c.gold;
  if (c.useDup) { state.bookDup[cid] = (state.bookDup[cid] || 0) - 1; if (state.bookDup[cid] <= 0) delete state.bookDup[cid]; }
  if (usedBoost) state.enhBoost = 0;
  const success = rate >= 100 || Math.random() * 100 < rate;
  if (!success) {
    const refund = Math.ceil(c.stones * 0.5); state.stones += refund;
    AudioSys.sfx('error'); saveState();
    return { ok: true, success: false, msg: '💥 무공 강화 실패… (성공률 ' + rate + '%) 레벨 유지 · 강화석 ' + refund + '개 환급' };
  }
  state.skillLv = state.skillLv || {};
  const arr = (state.skillLv[cid] || [1, 1]).slice(); arr[idx] = targetLv; state.skillLv[cid] = arr;
  saveState();
  const sk = C.skills[idx];
  return { ok: true, success: true, msg: '「' + sk.name + '」 Lv.' + targetLv + ' 강화 성공! (성공률 ' + rate + '%) 계수 +12% · 실드 파괴력·상태이상 확률 상승' };
}
function acquireEquip(itemId) {
  const it = itemById(itemId); if (!it) return null;
  const uid = 'eq' + (state.invSeq++);
  state.inv.push({ uid, id: itemId, enh: 0, by: null });
  const isNew = markSeen('items', itemId);
  return { uid, item: it, isNew };
}
function addItem(id, n) {
  if (!n) return;
  if (id === 'stones') { state.stones += n; return; }
  if (id === 'coins') { state.coins += n; return; }
  if (id === 'gold') { state.gold += n; return; }
  state.items[id] = (state.items[id] || 0) + n;
}

/* ---------------- 가챠 (5종 배너) ---------------- */
const BANNERS = {
  char: {
    id: 'char', label: '동료 캐릭터', icon: '👥', title: '동료 소환', sub: '삼국시대 영웅과 이세계 콜라보!',
    desc: '무명(일반)부터 신기(신화)까지 25인의 동료. 중복 동료는 ★성급 돌파, ★5 초과분은 천부옥·강화석으로 환급됩니다.',
    pool: () => Object.keys(CHARS), featured: '🌌 이세계 콜라보 6인 픽업!'
  },
  weapon: {
    id: 'weapon', label: '무기', icon: '⚔', title: '무기 소환', sub: '무명 → 명품 → 보구 → 영기 → 신기',
    desc: '캐릭터의 무기 슬롯에 장착하는 검·활·철퇴. 여분 무기는 분해해 강화석·골드로 환급하거나 강화 재료로 씁니다.',
    pool: () => EQUIP_ITEMS.filter(i => i.slot === 'weapon').map(i => i.id), featured: '고려 황제검 · 삼족오 신궁 · 천공 붕철퇴'
  },
  armor: {
    id: 'armor', label: '방어구', icon: '🛡', title: '방어구 소환', sub: '무명 → 명품 → 보구 → 영기 → 신기',
    desc: '캐릭터의 방어구 슬롯에 장착하는 갑주·도포. 방어와 생명력을 올려 17스테이지 이후 높은 공격을 버팁니다.',
    pool: () => EQUIP_ITEMS.filter(i => i.slot === 'armor').map(i => i.id), featured: '천부인 갑주 · 황금 운룡갑 · 환웅 성갑'
  },
  acc: {
    id: 'acc', label: '장신구', icon: '💍', title: '장신구 소환', sub: '무명 → 명품 → 보구 → 영기 → 신기',
    desc: '속도·기력·치명타를 올리는 장신구. 백제 옥패, 신수 팔찌, 천부인 부적, 금강 반지 등 5등급.',
    pool: () => EQUIP_ITEMS.filter(i => i.slot === 'acc').map(i => i.id), featured: '천부인 인장 · 환웅의 옥패 · 삼족오 깃장식'
  },
  beast: {
    id: 'beast', label: '신수', icon: '🐉', title: '신수 소환', sub: '청룡 · 백호 · 주작 · 현무 · 삼족오 · 도깨비불',
    desc: '파티 수호 신수로 장착하면 파티 전체 버프 + 턴제 전투에서 신수 강림(액티브 신수기)을 쓸 수 있습니다. 중복 신수는 ★성급 돌파.',
    pool: () => BEASTS.map(b => b.id), featured: '도깨비불 신수 · 황금천우 · 삼족오'
  }
};
function gachaPoolByGrade(bannerId) {
  const pool = BANNERS[bannerId].pool();
  const byGrade = [[], [], [], [], []];
  pool.forEach(id => {
    const obj = bannerId === 'char' ? CHARS[id] : (bannerId === 'beast' ? beastById(id) : itemById(id));
    if (!obj) return;
    byGrade[obj.grade].push(id);
  });
  return byGrade;
}
function rollOne(bannerId, byGrade, pity) {
  const p = pity || 0;
  let topProb = GACHA_RATES[4];
  if (p >= 49) topProb = 1;                       // 50뽑 하드 천장 — 최고 등급 확정
  else if (p >= 40) topProb = Math.min(1, GACHA_RATES[4] + (p - 39) * 0.12); // 40뽑부터 소프트 천장
  let grade;
  if (Math.random() < topProb) grade = 4;
  else {
    const lowSum = 1 - GACHA_RATES[4];
    const r = Math.random() * lowSum; let acc = 0; grade = 3;
    for (let i = 0; i < 4; i++) { acc += GACHA_RATES[i]; if (r < acc) { grade = i; break; } }
  }
  let list = byGrade[grade];
  if ((bannerId === 'char' || bannerId === 'beast') && grade === 4) {
    const collabList = list.filter(id => (bannerId === 'char' ? CHARS[id] : beastById(id)).collab);
    const normalList = list.filter(id => !(bannerId === 'char' ? CHARS[id] : beastById(id)).collab);
    if (collabList.length && (Math.random() < GACHA_COLLAB_SHARE || !normalList.length)) list = collabList;
    else if (normalList.length) list = normalList;
  }
  const id = pick(list);
  return { bannerId, id, grade, soft: p >= 40 && p < 49, hard: p >= 49 };
}
function doPull(bannerId, count) {
  const cost = count === 10 ? PULL_COST_10 : PULL_COST_1;
  if (state.coins < cost) { toast('천부옥이 부족합니다. 엘리트·보스 스테이지나 유튜브 15초 시청으로 모아 보세요!', 'red'); AudioSys.sfx('error'); return null; }
  state.coins -= cost;
  const byGrade = gachaPoolByGrade(bannerId);
  const results = [];
  let pity = state.gachaPity[bannerId] || 0;
  for (let i = 0; i < count; i++) {
    const res = rollOne(bannerId, byGrade, pity);
    results.push(res);
    pity = res.grade === 4 ? 0 : pity + 1;
  }
  if (count === 10) {
    const hasRare = results.some(r => r.grade >= 2);
    if (!hasRare) { const last = results[results.length - 1]; const id = pick(byGrade[2]); last.id = id; last.grade = 2; last.guaranteed = true; }
  }
  state.gachaPity[bannerId] = pity;
  // 반영
  results.forEach(res => {
    if (bannerId === 'char') { const r = acquireChar(res.id, true); res.new = !r.dup; res.msg = r.msg; res.obj = CHARS[res.id]; }
    else if (bannerId === 'beast') { const r = acquireBeast(res.id, true); res.new = !r.dup; res.msg = r.msg; res.obj = beastById(res.id); }
    else { const r = acquireEquip(res.id); res.uid = r.uid; res.new = r.isNew; res.msg = (r.isNew ? 'NEW!' : '도감 등록'); res.obj = itemById(res.id); }
  });
  state.gacha[bannerId] = (state.gacha[bannerId] || 0) + count;
  if (bannerId === 'char' && !state.firstPullDone) { state.firstPullDone = true; }
  saveState();
  return results;
}

/* ---------------- 스테이지 보상 계산 ---------------- */
function chapterOf(s) { return CHAPTERS.find(c => c.n === s.ch) || CHAPTERS[0]; }
function stageDropList(stage) {
  // UI 표시용 요약
  const out = [];
  if (stage.type === 'normal') out.push('골드', '경험치', '치료약·신비환', '비급·장비(낮은 확률)');
  else if (stage.type === 'elite') out.push('천부옥 코인', '골드', '치료약·신비환', '비급·장비', '승급환');
  else out.push('천부옥 대량', '승급환', '비급', '장비', '강화석');
  return out;
}
function rollStageDrops(stage) {
  const ch = stage.ch, hard = stage.cum >= 17;
  const drops = { coins: 0, gold: 0, stones: 0, exp: 0, items: {}, equips: [], books: [], beasts: [], notes: [] };
  const t = stage.type;
  // 경험치·골드
  drops.exp = t === 'normal' ? Math.round(26 * ch * (1 + stage.idx * 0.04)) : t === 'elite' ? Math.round(110 * ch) : Math.round(320 * ch);
  if (hard && t === 'normal') drops.exp = Math.round(drops.exp * 1.25);
  drops.gold = t === 'normal' ? Math.round(35 * ch + 6 * stage.idx) : t === 'elite' ? Math.round(140 * ch) : Math.round(380 * ch);
  // 천부옥(뽑기 코인)
  if (t === 'normal') { if (Math.random() < 0.30) drops.coins += 3 + 2 * ch + (hard ? 8 : 0); }
  else if (t === 'elite') drops.coins += 70 + 25 * ch + (hard ? 30 : 0);
  else drops.coins += 240 + 70 * ch + (hard ? 100 : 0);
  // 재료·약·비급·장비
  const potMax = Math.min(4, ch - 1 + (t === 'boss' ? 1 : 0));
  const potPool = POTIONS.slice(0, Math.max(1, potMax + 1)).map(p => p.id);
  const sinbiPool = SINBI.slice(0, Math.min(5, ch + (t === 'boss' ? 1 : 0))).map(s => s.id);
  const addItemDrop = (id, n) => { drops.items[id] = (drops.items[id] || 0) + n; };
  if (t === 'normal') {
    if (Math.random() < 0.38) addItemDrop(pick(potPool), 1);
    if (Math.random() < 0.16) addItemDrop(pick(sinbiPool), 1);
    if (Math.random() < 0.10) drops.stones += 1;
    if (Math.random() < 0.08) drops.equips.push(rollEquipId(stage, 0, 1));
    if (Math.random() < 0.06) { const bk = rollBookForChapter(ch); if (bk) drops.books.push(bk); }
  } else if (t === 'elite') {
    addItemDrop(pick(potPool), 1 + rnd(2));
    if (Math.random() < 0.6) addItemDrop(pick(sinbiPool), 1);
    drops.stones += 2 + rnd(3);
    if (Math.random() < 0.65) drops.equips.push(rollEquipId(stage, 1, 2));
    if (Math.random() < 0.3) { const bk = rollBookForChapter(ch); if (bk) drops.books.push(bk); }
  } else {
    addItemDrop(pick(potPool), 2 + rnd(2));
    addItemDrop(pick(sinbiPool), 1 + rnd(2));
    drops.stones += 5 + rnd(4);
    drops.equips.push(rollEquipId(stage, 2, 3));
    if (Math.random() < 0.5) drops.equips.push(rollEquipId(stage, 1, 2));
    const bk = rollBookForChapter(ch); if (bk) drops.books.push(bk);
  }
  return drops;
}
function rollEquipId(stage, minG, maxG) {
  // 챕터에 따라 등급 상한 보정
  const list = EQUIP_ITEMS.filter(i => i.grade >= minG && i.grade <= maxG);
  if (!list.length) return EQUIP_ITEMS[0].id;
  // 높은 등급은 희귀하게
  const weights = list.map(i => 1 / Math.pow(1.8, i.grade - minG));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < list.length; i++) { r -= weights[i]; if (r <= 0) return list[i].id; }
  return list[0].id;
}
function rollBookForChapter(ch) {
  const pool = Object.keys(BOOKS).filter(cid => !state.books[cid]);
  if (!pool.length) return null;
  // 챕터별 등장 비급 우선
  const chBooks = {
    1: ['eulsol', 'danbi', 'noel', 'ureuk', 'manchun', 'heukchi', 'ondal', 'seondeok', 'eulpaso', 'seolwon'],
    2: ['manchun', 'heukchi', 'ondal', 'seondeok', 'eulpaso', 'seolwon', 'gyebaek', 'eulji', 'soseono', 'nangrang', 'hongryeon'],
    3: ['gyebaek', 'eulji', 'hwanung', 'luka', 'astra', 'lumina', 'arc09', 'codezero', 'yakseon'],
    4: ['hwanung', 'arc09', 'astra', 'luka', 'lumina', 'codezero', 'yakseon', 'gyebaek', 'eulji']
  };
  const prefer = (chBooks[Math.min(4, ch)] || []).filter(c => pool.includes(c));
  return prefer.length ? pick(prefer) : pick(pool);
}
function rollAnyUnownedBook() {
  const pool = Object.keys(BOOKS).filter(cid => !state.books[cid]);
  return pool.length ? pick(pool) : null;
}

/* ---------------- 인연 포인트 & 레벨 (궁합 쌍 동반 승리 +10 / 중복 +50) ---------------- */
function addBondPoints(n, silent) {
  const before = bondLevelInfo().lv;
  state.bondPoints = Math.min(9999, (state.bondPoints || 0) + n);
  const after = bondLevelInfo();
  if (after.lv > before) {
    toast('💞 인연 레벨 상승! Lv.' + after.lv + ' 「' + after.name + '」 — ' + after.desc, 'gold');
    AudioSys.sfx('levelup');
  } else if (!silent) toast('💞 인연 포인트 +' + n + ' (현재 ' + state.bondPoints + ')', 'gold');
  saveState();
  return after;
}
function bondLevelInfo() {
  const pts = state ? (state.bondPoints || 0) : 0;
  let idx = 0;
  for (let i = 0; i < BOND_LEVELS.length; i++) { if (pts >= BOND_LEVELS[i].need) idx = i; }
  const cur = BOND_LEVELS[idx]; const next = BOND_LEVELS[idx + 1] || null;
  // 달성한 레벨의 보너스는 누적 적용
  const bonus = {};
  for (let i = 0; i <= idx; i++) {
    const b = BOND_LEVELS[i].bonus || {};
    for (const k in b) {
      const v = b[k];
      if (typeof v === 'number') { if (k === 'bondStart') bonus[k] = Math.max(bonus[k] || 0, v); else bonus[k] = (bonus[k] || 0) + v; }
      else bonus[k] = v;
    }
  }
  return { lv: cur.lv, name: cur.name, desc: cur.desc, bonus: bonus, points: pts, curNeed: cur.need, next: next, idx: idx };
}
function bondCostumeOn() { return bondLevelInfo().lv >= 4; }

/* ---------------- 천부인(청동거울) 유물 — 8칸 × 파편 5개 = 40개 ---------------- */
function mirrorFrags() { return Math.min(MIRROR_FRAGS_TOTAL, state.mirrorFrags || 0); }
function mirrorSlots() { return Math.min(MIRROR_SLOTS.length, Math.floor(mirrorFrags() / MIRROR_FRAGS_PER_SLOT)); }
function mirrorBonus() {
  const s = mirrorSlots();
  if (!s) return {};
  const b = {};
  if (s >= 1) b.atk = (b.atk || 0) + 3;
  if (s >= 2) b.hp = (b.hp || 0) + 3;
  if (s >= 3) b.bondGain = 20;
  if (s >= 4) b.atk = (b.atk || 0) + 6;
  if (s >= 5) b.crit = 5;
  if (s >= 6) b.hp = (b.hp || 0) + 6;
  if (s >= 7) b.ultDmg = 10;
  if (s >= 8) { b.all = 5; b.ultDmg = (b.ultDmg || 0) + 15; b.final = true; }
  return b;
}
function addMirrorFrags(n, opts) {
  opts = opts || {};
  const before = mirrorFrags();
  const after = Math.min(MIRROR_FRAGS_TOTAL, before + n);
  state.mirrorFrags = after;
  const sb = Math.floor(before / MIRROR_FRAGS_PER_SLOT), sa = Math.floor(after / MIRROR_FRAGS_PER_SLOT);
  const completed = [];
  for (let k = sb; k < sa; k++) completed.push(MIRROR_SLOTS[k]);
  if (!opts.silent) {
    if (completed.length) {
      completed.forEach(sl => toast('🪞 천부인 거울 ' + sl.n + '번째 칸 「' + sl.name + '」 완성! ' + sl.buff, 'gold'));
      AudioSys.sfx('levelup');
    } else {
      toast('🪞 천부인 거울 파편 +' + (after - before) + ' (현재 ' + after + '/' + MIRROR_FRAGS_TOTAL + ')', 'gold');
      AudioSys.sfx('open');
    }
  }
  if (after >= MIRROR_FRAGS_TOTAL && before < MIRROR_FRAGS_TOTAL) {
    toast('🪞 8칸 최종 합공 해금! 전 스탯 +5% · 궁합·필살기 피해 +15% · 칭호 「천부인 계승자」', 'gold');
  }
  saveState();
  return { added: after - before, before, after, completed, slots: sa };
}

/* ---------------- 오프라인 방치(수련) 보상 (최대 12시간, 시간당 코인 = 최고 클리어 스테이지 × 10) ---------------- */
const OFFLINE_MAX_MS = 12 * 3600 * 1000;
const OFFLINE_2X_DAILY = 3;
function bestClearedCum() {
  let best = 0;
  for (const s of STAGES) { if (state.stages && state.stages[s.id] && state.stages[s.id].cleared && s.cum > best) best = s.cum; }
  if (state.tower && state.tower.best) best = Math.max(best, Math.min(32, 16 + Math.floor(state.tower.best / 2)));
  return best;
}
function calcOfflineRewards(elapsedMs) {
  const ms = Math.min(Math.max(0, elapsedMs), OFFLINE_MAX_MS);
  const hours = ms / 3600000;
  if (hours < 0.15) return null; // 9분 미만은 보상 없음
  const pillIdx = (state.stages && state.stages['1-8'] && state.stages['1-8'].cleared) ? 1 : 0;
  const pills = Math.floor(hours / 3);
  const best = Math.max(1, bestClearedCum());
  return {
    seconds: Math.round(ms / 1000),
    coins: Math.floor(hours * best * 10),   // 시간당 = 최고 클리어 스테이지 × 10
    gold: Math.floor(hours * 220),
    stones: Math.floor(hours * 1.5),
    pills: { [PILLS[pillIdx].id]: pills },
    pillName: PILLS[pillIdx].name,
    perHourCoin: best * 10
  };
}
function checkOfflineOnEnter() {
  if (!state) return;
  const now = Date.now();
  if (!state.offlinePending) {
    const el = now - (state.lastActiveAt || now);
    const rw = calcOfflineRewards(el);
    if (rw && (rw.coins > 0 || rw.gold > 0 || rw.stones > 0)) state.offlinePending = rw;
  }
  state.lastActiveAt = now;
  saveState();
}
function claimOffline(mult) {
  const rw = state.offlinePending; if (!rw) return null;
  const m = mult === 2 ? 2 : 1;
  state.coins += rw.coins * m; state.gold += rw.gold * m; state.stones += rw.stones * m;
  for (const id in (rw.pills || {})) { if (rw.pills[id] > 0) state.items[id] = (state.items[id] || 0) + rw.pills[id] * m; }
  state.offlinePending = null;
  state.lastActiveAt = Date.now();
  saveState();
  return { coins: rw.coins * m, gold: rw.gold * m, stones: rw.stones * m, pills: rw.pills, pillName: rw.pillName, mult: m };
}
function touchActive() { if (state) state.lastActiveAt = Date.now(); }

/* ---------------- 비밀 암호(쿠폰) ---------------- */
function applyCoupon(raw) {
  const code = String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!code) return { ok: false, msg: '암호를 입력해 주세요.' };
  const cp = COUPONS[code];
  if (!cp) return { ok: false, msg: '존재하지 않는 암호입니다. 유튜브 쇼츠 고정댓글의 암호를 확인해 주세요!' };
  state.usedCoupons = state.usedCoupons || [];
  if (state.usedCoupons.includes(code)) return { ok: false, msg: '이미 사용한 암호입니다.' };
  state.usedCoupons.push(code);
  state.coins += cp.coins; state.stones += cp.stones;
  saveState();
  return { ok: true, msg: '🎁 암호 등록 완료! 천부옥 +' + cp.coins + ', 강화석 +' + cp.stones + ' (' + cp.note + ')', code };
}

/* ---------------- 실패 보정 (같은 스테이지 3패 → 다음 도전 파편 확정 + 적 체력 -5% 완화) ---------------- */
function failCount(id) { return (state.failCounts && state.failCounts[id]) || 0; }
function failAssistActive(id) { return failCount(id) >= 3; }

/* ---------------- 퀘스트 (원터치 내비게이션) ---------------- */
function nextUnclearedStage() {
  for (const s of STAGES) { if (!state.stages[s.id] || !state.stages[s.id].cleared) return s; }
  return null;
}
function chapterUnlocked(ch) {
  if (ch === 1) return true;
  const prev = CHAPTERS.find(c => c.n === ch - 1);
  if (!prev) return false;
  const last = STAGES.filter(s => s.ch === prev.n).pop();
  return !!(last && state.stages[last.id] && state.stages[last.id].cleared);
}
function computeQuest() {
  // 1) 첫 10연차 소환
  if (!state.firstPullDone) {
    return { text: '🎁 첫 10연차 동료 소환으로 5인 파티를 완성하자!', action: { type: 'gacha', banner: 'char' }, key: 'pull' };
  }
  // 2) 다음 스테이지
  const ns = nextUnclearedStage();
  if (ns) {
    return { text: '⚔ ' + ns.id + ' 「' + ns.name + '」 출격하자!', action: { type: 'stage', stageId: ns.id }, key: 'stage', stageId: ns.id };
  }
  // 3) 스탯 포인트
  for (const cid in state.roster) {
    const R = state.roster[cid];
    if (R.points > 0 && state.party.includes(cid)) return { text: '📈 ' + CHARS[cid].name + ' 스탯 포인트 ' + R.points + ' 사용 가능!', action: { type: 'char', cid }, key: 'points' };
  }
  // 4) 경지 돌파 가능
  for (const cid of state.party) {
    if (canBreakthrough(cid).ok) return { text: '⚡ ' + CHARS[cid].name + ' 경지 돌파 가능! (승급환 보유)', action: { type: 'char', cid }, key: 'realm' };
  }
  // 5) 유튜브 보상
  const left = SHORTS.filter(s => !(state.daily.yt || []).includes(s.id)).length;
  if (left > 0) return { text: '📺 유튜브 쇼츠 15초 보고 천부옥 ' + YT_REWARD + ' 받기 (오늘 ' + left + '개 남음)', action: { type: 'yt' }, key: 'yt' };
  // 6) 빈 파티 자리
  if (state.party.length < 5) {
    const extra = Object.keys(state.roster).find(c => !state.party.includes(c));
    if (extra) return { text: '🛡 파티에 ' + CHARS[extra].name + '을(를) 편성하자!', action: { type: 'party' }, key: 'party' };
  }
  // 7) 천마탑 도전 안내
  const eliteLeft = DAILY_LIMITS.elite - state.daily.eliteUsed, bossLeft = DAILY_LIMITS.boss - state.daily.bossUsed;
  if (eliteLeft <= 0 && bossLeft <= 0) return { text: '🗼 오늘 한도 소진 — 천마탑에 도전하자! (무제한)', action: { type: 'tower' }, key: 'tower' };
  return { text: '🏆 모든 스테이지 클리어! 엘리트·보스·천마탑으로 더 성장하자', action: { type: 'tower' }, key: 'tower' };
}


/* =====================================================================
   🏆 천하제일 랭킹 & ⚔️ 강호 비무대회 (5:5 비동기 PvP) — deckSnapshot JSON
   추후 Supabase `pvp_decks` 테이블 연동 호환: { schema, user_id, nickname, power, stage, stage_cum, tower_floor, pvp_points, formation, guardian, deck[], updated_at }
   ===================================================================== */
function rankName() { return String(state.rankName || RANK_DEFAULT_NAME).trim() || RANK_DEFAULT_NAME; }
function bestStageCum() { let cum = 0; for (const s of STAGES) { if (state.stages && state.stages[s.id] && state.stages[s.id].cleared && s.cum > cum) cum = s.cum; } return cum; }
function bestStageId() { let best = null, cum = 0; for (const s of STAGES) { if (state.stages && state.stages[s.id] && state.stages[s.id].cleared && s.cum > cum) { cum = s.cum; best = s; } } return best ? best.id : '1-1'; }
function calcPowerObj(s) { return Math.round(s.hp * 0.22 + s.atk * 2.4 + s.def * 2.0 + s.spd * 1.6 + s.mp * 0.25); }
function rankerStats(cid, lv, realmIdx, star) {
  const C = CHARS[cid]; if (!C) return { hp: 100, atk: 20, def: 8, spd: 10, mp: 50, crit: 6 };
  const realm = REALMS[realmIdx] || REALMS[0];
  const lvF = 1 + (lv - 1) * 0.085, starF = 1 + (star - 1) * 0.12, rm = realm.mult;
  let hp = C.base.hp * lvF * rm * starF, atk = C.base.atk * lvF * rm * starF, def = C.base.def * lvF * rm * starF;
  let spd = C.base.spd * (1 + (lv - 1) * 0.05) * starF, mp = C.base.mp * (1 + (lv - 1) * 0.05) * (1 + (rm - 1) * 0.5) * starF;
  if (realmIdx >= 1) atk *= 1.10; if (realmIdx >= 2) def *= 1.20; if (realmIdx >= 3) spd *= 1.20;
  if (realmIdx >= 5) { hp *= 1.1; atk *= 1.1; def *= 1.1; spd *= 1.1; }
  return { hp: Math.round(hp), atk: Math.round(atk), def: Math.round(def), spd: Math.round(spd * 10) / 10, mp: Math.round(mp), crit: 6 + Math.round(star * 2 + (realmIdx >= 6 ? 15 : 0)) };
}
const _rankerSnapCache = {};
function rankerSnapshot(def) {
  if (_rankerSnapCache[def.id]) return _rankerSnapCache[def.id];
  const raw = def.chars.map(cid => rankerStats(cid, def.lv, def.realm, def.star));
  const rawPower = raw.reduce((a, s) => a + calcPowerObj(s), 0) || 1;
  const k = def.power / rawPower;
  const deck = def.chars.map((cid, i) => {
    const C = CHARS[cid] || {}; const s = raw[i];
    const st = { hp: Math.round(s.hp * k), atk: Math.round(s.atk * k), def: Math.round(s.def * k), spd: s.spd, mp: s.mp, crit: Math.min(60, s.crit) };
    return {
      cid, name: C.name || cid, grade: C.grade != null ? C.grade : 3, collab: !!C.collab, img: C.img || '', glyph: C.glyph || (C.name || cid).charAt(0), color: C.color || '#9aa7b8',
      lv: def.lv, realm: def.realm, star: def.star, hp: st.hp, atk: st.atk, def: st.def, spd: st.spd, mp: st.mp, crit: st.crit, power: calcPowerObj(st),
      skills: (C.skills || []).map((sk, idx) => ({ name: sk.name, power: sk.power || 0, fx: sk.fx || 'slash', target: sk.target || 'one', unlocked: idx === 0 }))
    };
  });
  const snap = {
    schema: 'pvp_deck_v1', user_id: 'sim-' + def.id, nickname: def.name, title: def.title,
    power: def.power, stage: def.stage, stage_cum: def.stageCum, tower_floor: def.tower, pvp_points: def.pts,
    formation: 'balanced', guardian: null, deck: deck, is_sim: true, updated_at: '2026-12-20T00:00:00.000Z'
  };
  _rankerSnapCache[def.id] = snap; return snap;
}
function equipSnap(uid) { const inst = uid ? invItem(uid) : null; if (!inst) return null; const it = itemById(inst.id); return { id: inst.id, name: it.name, grade: it.grade, enh: inst.enh || 0 }; }
function myDeckSnapshot() {
  const party = (state.party || []).filter(c => state.roster[c]).slice(0, 5);
  const deck = party.map(cid => {
    const C = CHARS[cid], R = state.roster[cid]; const s = battleStats(cid, state.party);
    return {
      cid, name: C.name, grade: C.grade, collab: !!C.collab, img: C.img || '', glyph: C.glyph || C.name.charAt(0), color: C.color || '#9aa7b8',
      lv: R.lv, realm: R.realm, star: R.star, hp: s.hp, atk: s.atk, def: s.def, spd: s.spd, mp: s.mp, crit: s.crit, power: calcPower(s),
      skills: C.skills.map((sk, idx) => ({ name: sk.name, power: Math.round((sk.power || 0) * skillPowerMult(skillLv(cid, idx)) * 100) / 100, fx: sk.fx, target: sk.target, unlocked: skillUnlocked(cid, idx), lv: skillLv(cid, idx) })),
      equip: { weapon: equipSnap(R.equip.weapon), armor: equipSnap(R.equip.armor), acc: equipSnap(R.equip.acc) }
    };
  });
  return {
    schema: 'pvp_deck_v1', user_id: state.userId || 'local-player', nickname: rankName(), title: '천부인 계승자 후보',
    power: partyPower(), stage: bestStageId(), stage_cum: bestStageCum(), tower_floor: state.tower.best || 0, pvp_points: state.pvpPoints || 0,
    formation: state.formation, guardian: state.guardian ? { id: state.guardian, star: (state.beasts[state.guardian] || {}).star || 1, evo: (state.beasts[state.guardian] || {}).evo || 0 } : null,
    deck: deck, is_sim: false, updated_at: new Date().toISOString()
  };
}
function rankingEntries(axis) {
  axis = axis || 'power';
  const list = RANKER_DEFS.map(def => ({ id: def.id, name: def.name, title: def.title, power: def.power, stage: def.stage, stageCum: def.stageCum, tower: def.tower, pts: def.pts, isMe: false, def: def }));
  list.push({ id: 'me', name: rankName(), title: '나 · 천부인 후계자', power: partyPower(), stage: bestStageId(), stageCum: bestStageCum(), tower: state.tower.best || 0, pts: state.pvpPoints || 0, isMe: true });
  const cmp = {
    power: (a, b) => (b.power - a.power) || (b.tower - a.tower) || String(a.id).localeCompare(String(b.id)),
    stage: (a, b) => (b.stageCum - a.stageCum) || (b.power - a.power),
    tower: (a, b) => (b.tower - a.tower) || (b.power - a.power),
    pvp: (a, b) => (b.pts - a.pts) || (b.power - a.power)
  }[axis] || ((a, b) => b.power - a.power);
  list.sort(cmp);
  list.forEach((e, i) => { e.rank = i + 1; });
  return list;
}
function myRank(axis) { const e = rankingEntries(axis).find(x => x.isMe); return e ? e.rank : 99; }
function rankDailyReward() { const r = myRank('power'); for (const t of RANK_DAILY_TIERS) { if (r <= t.max) return t; } return RANK_DAILY_DEFAULT; }
function opponentByDefId(defId) { return RANKER_DEFS.find(d => d.id === defId) || null; }
function pvpPointsForWin(oppPts) { return (oppPts || 0) > (state.pvpPoints || 0) ? PVP_REWARD.winGiant : PVP_REWARD.winBase; }


/* =====================================================================
   v3: 닉네임·주인공·마스터 ID·돌파단 퀘스트·즉시 저장 헬퍼
   ===================================================================== */
function makeUserId() {
  try { if (window.crypto && crypto.randomUUID) return 'u-' + crypto.randomUUID().slice(0, 13); } catch (e) { }
  return 'u-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
function mainProtagonist(st) { st = st || state; return (st && st.protagonist === 'sister') ? 'danbi' : 'eulsol'; }
function partnerCidOf(st) { return mainProtagonist(st) === 'eulsol' ? 'danbi' : 'eulsol'; }
/* 선택한 주인공(1명)은 파티 0번 고정 · 나머지 4자리는 자유 교체 */
function enforceProtagonist(st) {
  st = st || state; if (!st) return;
  if (st.protagonist !== 'sister' && st.protagonist !== 'brother') st.protagonist = 'brother';
  const main = mainProtagonist(st);
  if (!st.roster[main]) { st.roster[main] = newCharState(); st.seen = st.seen || {}; st.seen.chars = st.seen.chars || {}; st.seen.chars[main] = true; }
  if (!Array.isArray(st.party)) st.party = [main];
  if (st.party[0] !== main) {
    const i = st.party.indexOf(main);
    if (i > 0) { st.party[i] = st.party[0]; st.party[0] = main; }
    else { st.party.unshift(main); if (st.party.length > 5) st.party.length = 5; }
  }
  st.party = st.party.filter((c, i) => c && st.roster[c] && st.party.indexOf(c) === i);
  if (st.party[0] !== main) st.party.unshift(main);
  if (st.party.length > 5) st.party.length = 5;
}
function nickBlocked(nick) {
  const low = String(nick || '').toLowerCase().replace(/\s+/g, '');
  return NICK_BLOCK_WORDS.some(w => low.includes(String(w).toLowerCase()));
}
function validateNickname(nick) {
  const v = String(nick || '').trim();
  if (v.length < 2) return { ok: false, msg: '닉네임은 2자 이상 입력해 주세요.' };
  if (v.length > NICK_MAX) return { ok: false, msg: '닉네임은 ' + NICK_MAX + '자 이하로 입력해 주세요.' };
  if (/[<>\[\]{}]/.test(v)) return { ok: false, msg: '사용할 수 없는 문자가 포함되어 있습니다.' };
  if (nickBlocked(v)) return { ok: false, msg: '사용할 수 없는 닉네임입니다' };
  return { ok: true, msg: '' };
}
function suggestNickname() { return pick(NICK_SUGGEST); }
/* SHA-256 (마스터 코드는 해시로만 비교) */
async function sha256Hex(str) {
  const data = new TextEncoder().encode(String(str));
  if (window.crypto && crypto.subtle && crypto.subtle.digest) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  // 폴백: 순수 JS 구현
  const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  const ror = (x, n) => (x >>> n) | (x << (32 - n));
  let H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const bytes = Array.from(data); const bitLen = bytes.length * 8;
  bytes.push(0x80); while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i--) bytes.push((bitLen / Math.pow(2, i * 8)) & 255);
  for (let off = 0; off < bytes.length; off += 64) {
    const w = new Array(64); for (let i = 0; i < 16; i++) w[i] = (bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) | (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3];
    for (let i = 16; i < 64; i++) { const s0 = ror(w[i - 15], 7) ^ ror(w[i - 15], 18) ^ (w[i - 15] >>> 3); const s1 = ror(w[i - 2], 17) ^ ror(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) { const S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25); const ch = (e & f) ^ (~e & g); const t1 = (h + S1 + ch + K[i] + w[i]) | 0; const S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22); const maj = (a & b) ^ (a & c) ^ (b & c); const t2 = (S0 + maj) | 0; h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0; }
    H = [H[0] + a | 0, H[1] + b | 0, H[2] + c | 0, H[3] + d | 0, H[4] + e | 0, H[5] + f | 0, H[6] + g | 0, H[7] + h | 0];
  }
  return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
async function unlockMaster(code) {
  const v = String(code || '').trim();
  if (!v) return { ok: false, msg: '마스터 코드를 입력해 주세요.' };
  const h = await sha256Hex(v);
  if (h !== MASTER_CODE_SHA256) return { ok: false, msg: '유효하지 않은 마스터 코드입니다.' };
  state.master = true; state.nickname = MASTER_TITLE; state.rankName = MASTER_TITLE; state.userId = state.userId || makeUserId();
  saveState();
  return { ok: true, msg: '👑 운영자 마스터 ID로 전환되었습니다! GM 패널이 열렸습니다.' };
}
/* ---------- 돌파단(승급환) 확률 드롭: 돌파 퀘스트 스테이지/천마탑 5층 ---------- */
function breakQuestProgress(stageId) { return (state.breakQuest && state.breakQuest.counts && state.breakQuest.counts[stageId]) || 0; }
function rollBreakPillDrops(battle, out) {
  // out: rewards out object (notes 배열 등)
  if (!battle || battle.isPvp) return;
  const boost = battle.breakBoost ? BREAK_BOOST_PCT : 0;
  const items = out.items || [];
  const addPill = (q, chance, label) => {
    const roll = Math.random() * 100;
    const pill = PILLS.find(p => p.id === q.pillId);
    const ok = roll < chance;
    if (ok) {
      if (battle.isTower) addItem(q.pillId, 1);
      items.push({ name: itemName(q.pillId), n: 1, breakPill: true });
      out.notes.push('🔓 돌파단 획득! ' + pill.name + ' ×1 (' + label + ' · 확률 ' + chance + '%)');
    } else {
      out.notes.push('💠 돌파단 드롭 실패… (' + label + ' · 확률 ' + chance + '%) — 다시 도전하거나 [📺 유튜브 15초] 부스트를 쓰면 +' + BREAK_BOOST_PCT + '%p!');
    }
  };
  if (battle.isTower) {
    const f = battle.towerFloor || 0;
    if (f % 5 === 0) {
      BREAK_QUESTS.forEach(q => { if (f >= q.towerFloors[0]) addPill(q, 45 + boost, '천마탑 ' + f + '층' + (boost ? ' · 유튜브 부스트 +' + boost + '%p' : '')); });
    }
    return;
  }
  const id = battle.stage && battle.stage.id; if (!id) return;
  const qs = BREAK_QUESTS.filter(q => q.stages.includes(id));
  if (!qs.length) return;
  state.breakQuest = state.breakQuest || { counts: {} }; state.breakQuest.counts = state.breakQuest.counts || {};
  state.breakQuest.counts[id] = (state.breakQuest.counts[id] || 0) + 1;
  const stage = battle.stage;
  const baseRate = stage.type === 'boss' ? 45 : Math.max(40, qs[0].rate || 40);
  qs.forEach(q => addPill(q, baseRate + boost, stage.id + (boost ? ' · 유튜브 부스트 +' + boost + '%p' : '')));
}
