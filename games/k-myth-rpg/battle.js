/* =====================================================================
   K-신화 판타지극 : 천부인 RPG — battle.js
   턴제 전투 엔진 · 약점 격파 실드 · 궁합기 · 신수 강림 · 천마탑 · 풀영상 컷인
   ===================================================================== */
'use strict';

let B = null;
let BATTLE_SEQ = 0;
let _anTimer = null;

function battleMode(on) { document.body.classList.toggle('battle-open', !!on); }
function sceneTheme() {
  if (!B) return 'village';
  if (B.isPvp) return 'pvp';
  if (B.isTower) return (B.towerFloor % 2) ? 'taebaek' : 'fortress';
  const n = chapterOf(B.stage).n; return n === 1 ? 'village' : n === 2 ? 'valley' : n === 3 ? 'taebaek' : 'fortress';
}
function protagonistCid() { return (state && state.protagonist === 'sister') ? 'danbi' : 'eulsol'; }

function T(ms) { return ms / ((state && state.settings.speed === 2) ? 2 : 1); }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function partyAlive() { return B ? B.party.filter(p => p.alive) : []; }
function enemiesAlive() { return B ? B.enemies.filter(e => e.alive) : []; }
function beastGainMult() { const list = partyAlive(); return list.some(p => (state.roster[p.cid] || {}).realm >= 4) ? 1.25 : 1; }
function skillUnlocked(cid, idx) { const C = CHARS[cid]; if (!C || !C.skills[idx]) return false; return idx === 0 ? true : !!state.books[cid]; }

/* ---------------- 인연(궁합) 게이지 헬퍼 ---------------- */
function bondPairMembers() {
  const set = {};
  if (!B) return set;
  COMBOS.forEach(c => {
    if (c.generic || !c.req || !c.req.length) return;
    if (c.need5 && B.party.length < 5) return;
    if (c.req.every(cid => B.party.some(p => p.cid === cid))) c.req.forEach(cid => { set[cid] = true; });
  });
  return set;
}
function bondGainMult() {
  let m = 1;
  const mb = mirrorBonus(); if (mb.bondGain) m += mb.bondGain / 100;
  const bb = bondLevelInfo().bonus || {}; if (bb.bondGain) m += bb.bondGain / 100;
  return m;
}
function bondGainFor(cid) {
  const pair = bondPairMembers();
  const base = pair[cid] ? BOND_GAUGE_GAIN.pairAction : BOND_GAUGE_GAIN.otherAction;
  return Math.round(base * bondGainMult());
}
function addBondGauge(n) {
  if (!B) return;
  const prev = B.combo;
  B.combo = clamp(B.combo + n, 0, 100);
  if (prev < 100 && B.combo >= 100) {
    banner('💞 인연 폭발 준비 완료!', false);
    log('인연 게이지 100% — 「인연 폭발」(합체 필살기) 발동 가능!');
    AudioSys.sfx('levelup');
  }
}
function sdBubbleLine() {
  const lines = (typeof SD_LINES !== 'undefined') ? SD_LINES.general.slice() : ['여기… 삼국시대 아니고?'];
  try {
    const cids = B.party.map(p => p.cid);
    // 여동생 현실 팩폭
    if (cids.includes('danbi') && typeof SD_LINES.danbi !== 'undefined') lines.push(...SD_LINES.danbi);
    // 이세계 콜라보 드립
    ['arc09', 'astra', 'luka', 'lumina', 'codezero', 'yakseon'].forEach(cid => { if (cids.includes(cid) && SD_LINES[cid]) lines.push(...SD_LINES[cid]); });
  } catch (e) { }
  return pick(lines);
}
function ultDmgBonus() {
  let v = 0; const mb = mirrorBonus(); if (mb.ultDmg) v += mb.ultDmg;
  const bb = bondLevelInfo().bonus || {}; if (bb.comboDmg) v += bb.comboDmg;
  return v;
}

/* ---------------- 천마탑 (무한 등반) ---------------- */
const TOWER_GIMMICKS = [
  { id: 'flame', name: '화염의 시련', desc: '적 공격력 +15%' },
  { id: 'gravity', name: '중력의 시련', desc: '아군 속도 -15%' },
  { id: 'regen', name: '회복의 시련', desc: '적이 매 턴 최대 HP 4% 회복' },
  { id: 'shield', name: '결계의 시련', desc: '적 방어력 +30%' }
];
function towerScale(f) { return { hp: 4.0 + 0.26 * f, atk: 2.9 + 0.15 * f, def: 2.1 + 0.08 * f }; }
function towerStage(floor) {
  const f = Math.max(1, floor);
  const g = TOWER_GIMMICKS[(f - 1) % 4];
  const normals = ['soldier', 'archer', 'firespirit', 'ironenforcer', 'mirrorwraith'];
  let type = 'normal', enemies;
  if (f % 10 === 0) { type = 'boss'; enemies = ['hwanungB', 'mirrorwraith', 'mirrorwraith']; }
  else if (f % 5 === 0) { type = 'boss'; enemies = ['manchunE', 'ironenforcer', 'mirrorwraith']; }
  else if (f % 3 === 0) { type = 'elite'; enemies = [pick(['mirrorofficer', 'gravityguard', 'ironstudent', 'biggoblin']), pick(normals), pick(normals)]; }
  else { enemies = [pick(normals), pick(normals), pick(normals)]; }
  return {
    id: 'tower', towerFloor: f, ch: 4, idx: f, cum: null, type, enemies,
    name: '천마탑 ' + f + '층', gimmick: g, hardZone: true,
    rec: Math.round((2600 + 430 * f) / 10) * 10,
    firstCoins: 0, firstBook: null, firstExtra: null
  };
}
function towerFloorRewards(f) {
  const milestone = f % 5 === 0;
  const rw = {
    exp: 200 + 40 * f, gold: 120 + 35 * f, stones: 1 + Math.floor(f / 5),
    coins: 45 + 10 * f + (milestone ? 150 : 0), items: {}, equips: [], books: [], beasts: [], lvUps: [], notes: []
  };
  if (milestone) {
    const pi = Math.min(5, Math.floor((f - 5) / 5));
    rw.items[PILLS[pi].id] = 1;
    rw.notes.push('5층 돌파 보상 — ' + PILLS[pi].name + ' ×1');
  }
  return rw;
}

/* ---------------- 전투 생성 ---------------- */
function buildEnemies(stage) {
  const isTower = !!stage.towerFloor;
  const scale = isTower ? towerScale(stage.towerFloor) : stageScale(stage.cum);
  const hard = isTower || stage.cum >= 17;
  return stage.enemies.map((key, i) => {
    const Tp = ENEMIES[key];
    const tk = Tp.boss ? 'boss' : Tp.elite ? 'elite' : 'normal';
    const tm = TYPE_MULT[tk];
    // 난이도 상향 패치: HP ×10 · ATK ×1.5 · DEF ×3.5 (PvP 덱은 별도 buildPvpEnemies 라 영향 없음)
    let hp = Tp.hp * scale.hp * tm.hp * ENEMY_HP_MULT;
    let atk = Tp.atk * scale.atk * tm.atk * ENEMY_ATK_MULT;
    let def = Tp.def * scale.def * tm.def * ENEMY_DEF_MULT;
    if (stage.gimmick) {
      if (stage.gimmick.id === 'flame') atk *= 1.15;
      if (stage.gimmick.id === 'shield') def *= 1.30;
    }
    if (!isTower && failAssistActive(stage.id) && state.assistOn) hp *= 0.95; // 3패 실패 보정: 적 체력 -5%
    const shieldMax = tk === 'elite' ? (hard ? SHIELD_PIPS.eliteHard : SHIELD_PIPS.elite) : tk === 'boss' ? SHIELD_PIPS.boss : 0;
    return {
      kind: 'e', idx: i, key, name: Tp.name, glyph: Tp.glyph, color: Tp.color, art: Tp.art || '',
      isBoss: tk === 'boss', isElite: tk === 'elite', isNormal: tk === 'normal',
      maxhp: Math.round(hp), hp: Math.round(hp), atk: Math.round(atk), def: Math.round(def), spd: Tp.spd,
      alive: true, weak: Tp.weak || (tk === 'normal' ? 'wind' : 'light'),
      shieldMax, shield: shieldMax, broken: false,
      status: {}, turnCount: 0, enraged: false,
      aoeEvery: (tk === 'boss' && hard) ? 3 : 0,
      heavyEvery: (tk === 'elite' && hard) ? 2 : 0,
      regen: !!(stage.gimmick && stage.gimmick.id === 'regen')
    };
  });
}

function buildPvpEnemies(snap) {
  const deck = (snap.deck || []).slice(0, 5);
  return deck.map((d, i) => {
    const C = CHARS[d.cid] || null;
    const mp = d.mp || 60; const atk = d.atk || 30;
    return {
      kind: 'e', idx: i, id: d.cid || ('pvp' + i), name: d.name || ('상대 ' + (i + 1)), glyph: d.glyph || (d.name || '?').charAt(0), color: d.color || '#9aa7b8', art: d.img || '',
      grade: d.grade != null ? d.grade : 3, collab: !!d.collab,
      maxhp: Math.max(1, d.hp || 100), hp: Math.max(1, d.hp || 100), atk: atk, def: d.def || 8, spd: d.spd || 11, mp: mp,
      crit: d.crit || 10, row: i < 2 ? 'front' : 'back',
      alive: true, status: {}, turnCount: 0, enraged: false, broken: false, shield: 0, shieldMax: 0, weak: ['fire', 'ice', 'water', 'wind'][i % 4],
      isBoss: false, isElite: false, pvp: true,
      aoeEvery: (i === 2 || i === 4) ? 4 : 0, heavyEvery: i < 2 ? 3 : 0,
      skills: d.skills || []
    };
  });
}
function startBattle(stage, opts) {
  opts = opts || {};
  resetDailyIfNeeded();
  const isPvp = !!opts.pvp;
  const enemies = isPvp ? buildPvpEnemies(opts.pvp.snapshot) : buildEnemies(stage);
  const merc = isPvp ? null : (opts.merc || null);
  let team = state.party.filter(c => state.roster[c]).slice(0, 5);
  let mercCid = null, mercBeastId = null, mercNames = [];
  if (merc && merc.type === 'char' && CHARS[merc.id]) {
    mercCid = merc.id;
    if (team.length >= 5) team = team.slice(0, 4);
    team = team.concat([mercCid]);
    mercNames.push(CHARS[mercCid].name + ' (동료)');
  } else if (merc && merc.type === 'beast' && beastById(merc.id)) {
    mercBeastId = merc.id;
    mercNames.push(beastById(mercBeastId).name + ' (신수)');
  }
  if (!team.length) { toast('파티에 동료를 편성해 주세요!', 'red'); return null; }
  // 용병 캐릭터는 파티 최고 레벨·경지로 임시 스탯 생성 (소유하지 않고 배틀 동안만 사용)
  let mercTmp = false, mercLv = 1, mercRealm = 0;
  if (mercCid && !state.roster[mercCid]) {
    state.party.forEach(c => { const R = state.roster[c]; if (R) { mercLv = Math.max(mercLv, R.lv); mercRealm = Math.max(mercRealm, R.realm); } });
    state.roster[mercCid] = { lv: mercLv, exp: 0, star: 1, realm: mercRealm, points: 0, alloc: { atk: 0, mp: 0, def: 0, spd: 0 }, equip: { weapon: null, armor: null, acc: null }, sinbi: {} };
    mercTmp = true;
  }
  const party = team.map((cid, idx) => {
    const st = battleStats(cid, team);
    let spd = st.spd;
    if (stage.gimmick && stage.gimmick.id === 'gravity') spd = Math.round(spd * 0.85 * 10) / 10;
    const C = CHARS[cid];
    return {
      kind: 'p', idx, cid, name: C.name, img: C.img || '', glyph: C.glyph || C.name.charAt(0), color: C.color || '#9aa7b8',
      grade: C.grade, collab: !!C.collab, merc: cid === mercCid,
      maxhp: st.hp, hp: st.hp, maxmp: st.mp, mp: Math.round(st.mp * 0.6),
      atk: st.atk, def: st.def, spd: spd, crit: st.crit || 0,
      alive: true, row: idx < 2 ? 'front' : 'back', status: {}, cheatUsed: false, turnCount: 0
    };
  });
  if (mercTmp) delete state.roster[mercCid];
  state.stats.battles = (state.stats.battles || 0) + 1;
  const mb = mirrorBonus();
  const bl = bondLevelInfo().bonus || {};
  const startLog = stage.towerFloor
    ? '천마탑 ' + stage.towerFloor + '층 — ' + (stage.gimmick ? stage.gimmick.name + ' (' + stage.gimmick.desc + ')' : '')
    : (stage.type === 'boss' ? 'BOSS — ' : stage.type === 'elite' ? 'ELITE — ' : '') + stage.id + ' 「' + stage.name + '」 전투 시작!';
  const assistOn = !isPvp && !stage.towerFloor && failAssistActive(stage.id) && state.assistOn;
  B = {
    _uid: ++BATTLE_SEQ, stage, stageId: stage.id, isTower: !!stage.towerFloor, towerFloor: stage.towerFloor || 0,
    hard: isPvp || !!stage.towerFloor || stage.cum >= 17,
    isPvp: isPvp, pvp: opts.pvp || null,
    enemies, party, round: 1, queue: [], qi: 0,
    combo: clamp(30 + (bl.bondStart || 0), 0, 100), beast: 25,
    target: 0, menu: null, waiting: null, busy: false, over: false, result: null,
    log: [isPvp ? '⚔️ 강호 비무대회 — ' + opts.pvp.snapshot.nickname + ' 님의 수비 덱과 5:5 대결 시작!' : startLog], rewards: null, assistActive: assistOn,
    guardian: mercBeastId || state.guardian, mercNames: mercNames,
    sd: (bl.sd ? sdBubbleLine() : ''), story: null, storyTimer: null, _anTimer: null, breakBoost: 0
  };
  if (!isPvp && state.breakBoost) { B.breakBoost = 1; state.breakBoost = 0; saveState(); }
  battleMode(true);
  if (isPvp) { log('상대 전투력 ' + fmt(opts.pvp.snapshot.power) + ' · 내 파티 ' + fmt(partyPower()) + ' — 승리 시 비무 랭킹 포인트 + 천부옥!'); }
  if (state.settings.bgm) { try { AudioSys.play(isPvp || stage.type === 'boss' || stage.towerFloor ? 'boss' : 'battle'); } catch (e) { } }
  if (mercNames.length) { log('🔥 용병 체험 출격 — ' + mercNames.join(', ') + ' (일 1회 무료)'); }
  if (assistOn) { log('🛠 실패 보정 적용 — 적 체력 -5%, 승리 시 천부인 거울 파편 확정!'); }
  clearAutoNext();
  const br = $('#battle-root');
  br.classList.remove('hidden');
  renderBattle();
  saveState();
  prepRound();
  return B;
}
function closeBattle() {
  clearAutoNext(); clearStoryTimer();
  if (window.BFX) BFX.destroy();
  battleMode(false);
  B = null;
  const br = $('#battle-root');
  br.classList.add('hidden'); br.innerHTML = ''; br.dataset.uid = ''; br.dataset.resultKey = '';
  const ur = $('#ult-root'); ur.classList.add('hidden'); ur.innerHTML = ''; ur.onclick = null;
  if (state) { if (state.settings.bgm) AudioSys.play('main'); else AudioSys.stopAll(); }
  render();
}

/* ---------------- 상태·데미지 헬퍼 ---------------- */
function pctStatus(a, stat) {
  let p = 0; const s = a.status || {};
  if (s[stat + 'Up']) p += s[stat + 'Up'].val;
  if (s[stat + 'Down']) p += s[stat + 'Down'].val;
  return p;
}
function effAtk(a) { return a.atk * (1 + pctStatus(a, 'atk') / 100); }
function effDef(a) { return a.def * (1 + pctStatus(a, 'def') / 100); }
function effSpd(a) { let s = a.spd * (1 + pctStatus(a, 'spd') / 100); if (a.status && a.status.freeze) s *= 0.7; return s; }
function addBuff(stat, val, turns, target) {
  const key = stat + (val >= 0 ? 'Up' : 'Down');
  const s = target.status;
  if (s[key]) { if (Math.abs(val) >= Math.abs(s[key].val)) s[key].val = val; s[key].turns = Math.max(s[key].turns, turns); }
  else s[key] = { val, turns };
}
function addShield(target, amount, turns) {
  if (amount <= 0) return;
  if (target.status.shield) { target.status.shield.val += amount; target.status.shield.turns = Math.max(target.status.shield.turns, turns || 2); }
  else target.status.shield = { val: amount, turns: turns || 2 };
  floatText(target, '결계 +' + amount, 'shield');
}
function cleanseOne(target) {
  const s = target.status; const bad = ['atkDown', 'defDown', 'spdDown', 'burn', 'stun', 'freeze', 'shock', 'bleed'];
  for (const k of bad) { if (s[k]) { delete s[k]; return true; } }
  return false;
}
function applyStatus(t, key, turns) {
  if (!t || !t.alive || !STATUS_DEFS[key]) return;
  if (key === 'burn') t.status.burn = { val: Math.max(1, Math.round(t.maxhp * 0.04)), turns: turns || 2 };
  else if (key === 'bleed') t.status.bleed = { val: Math.max(1, Math.round(t.maxhp * 0.03)), turns: turns || 3 };
  else if (key === 'shock') t.status.shock = { val: Math.max(1, Math.round(effAtk(t) * 0.12)), turns: turns || 2 };
  else if (key === 'freeze') t.status.freeze = { val: 1, turns: turns || 2 };
}
/* 추가 도트(출혈·감전) — 턴 시작 시 처리, 사망 시 true 반환 */
function tickExtraDots(a) {
  const s = a.status; if (!s) return false;
  for (const k of ['bleed', 'shock']) {
    if (!s[k]) continue;
    const d = Math.max(1, Math.min(s[k].val, a.hp));
    a.hp -= d; floatText(a, d, 'bad');
    log(a.name + ' — ' + STATUS_DEFS[k].name + '으로 ' + d + ' 피해를 입었다.');
    s[k].turns--; if (s[k].turns <= 0) delete s[k];
    if (a.hp <= 0) { a.hp = 0; a.alive = false; log(a.name + '이(가) ' + STATUS_DEFS[k].name + '으로 쓰러졌다!'); return true; }
  }
  return false;
}
function tickRoundEndStatuses(a) {
  const s = a.status || {};
  ['atkUp', 'atkDown', 'defUp', 'defDown', 'spdUp', 'spdDown', 'concentration'].forEach(k => {
    if (s[k]) { s[k].turns--; if (s[k].turns <= 0) delete s[k]; }
  });
  if (s.shield) { s.shield.turns--; if (s.shield.turns <= 0) delete s.shield; }
}
function statusIcons(a) {
  const s = a.status || {}; const out = [];
  const map = { atkUp: ['공↑', 'good'], atkDown: ['공↓', 'bad'], defUp: ['방↑', 'good'], defDown: ['방↓', 'bad'], spdUp: ['속↑', 'good'], spdDown: ['속↓', 'bad'], concentration: ['내공', 'good'], shield: ['결계', 'good'] };
  for (const k in s) {
    if (!s[k] || (k !== 'shield' && k !== 'stun' && !s[k].turns && s[k].turns !== 0)) continue;
    if (k === 'concentration') continue;
    if (STATUS_DEFS[k]) out.push('<span class="status-ic bad">' + STATUS_DEFS[k].name + (s[k].turns ? s[k].turns + 'T' : '') + '</span>');
    else if (k === 'shield') out.push('<span class="status-ic good">결계</span>');
    else if (k === 'stun') out.push('<span class="status-ic bad">기절</span>');
    else if (s[k].turns > 0 && map[k]) out.push('<span class="status-ic ' + map[k][1] + '">' + map[k][0] + s[k].val + '</span>');
  }
  return out.join('');
}
function log(msg) {
  if (!B) return;
  B.log.push(msg);
  if (B.log.length > 3) B.log.shift();
}
function firstAliveEnemyIdx() { const e = B.enemies.find(x => x.alive); return e ? e.idx : -1; }
function pickTargetEnemy() {
  if (!B) return null;
  let t = B.enemies[B.target];
  if (!t || !t.alive) { const i = firstAliveEnemyIdx(); if (i < 0) return null; B.target = i; t = B.enemies[i]; }
  return t;
}
function weightedPartyTarget() {
  const al = partyAlive(); if (!al.length) return null;
  const weights = al.map(p => p.row === 'front' ? 2.2 : 0.8);
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < al.length; i++) { r -= weights[i]; if (r <= 0) return al[i]; }
  return al[al.length - 1];
}
function lowestAlly() {
  const al = partyAlive(); if (!al.length) return null;
  return al.slice().sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0];
}

function floatText(target, text, cls) {
  const root = $('#battle-root'); if (!root) return;
  const frame = $('#frame'); const fr = frame.getBoundingClientRect();
  let cx = null, cy = null;
  if (window.BFX && BFX.active) {
    const p = BFX.screenPosFor(target);
    if (p) { const cv = root.querySelector('#bfx-canvas'); const cr = cv.getBoundingClientRect(); cx = cr.left - fr.left + p.x; cy = cr.top - fr.top + p.y - 8; }
  }
  if (cx == null) {
    const sel = target.kind === 'e' ? '.enemy-card[data-eidx="' + target.idx + '"]' : '.p-card[data-pidx="' + target.idx + '"]';
    const el = root.querySelector(sel); if (!el) return;
    const r = el.getBoundingClientRect(); cx = r.left - fr.left + r.width / 2; cy = r.top - fr.top + r.height * 0.22;
  }
  const layer = root.querySelector('.fx-layer') || root;
  const lr = layer === root ? { left: fr.left, top: fr.top } : layer.getBoundingClientRect();
  const n = document.createElement('div');
  n.className = 'float-num ' + (cls || 'dmg');
  n.textContent = text;
  n.style.left = (cx + (rnd(24) - 12)) + 'px';
  n.style.top = (cy - (lr.top - fr.top)) + 'px';
  layer.appendChild(n);
  setTimeout(() => n.remove(), 1000);
}
function flash(cls) {
  const ar = $('#battle-root .b-arena'); if (!ar) return;
  const d = document.createElement('div'); d.className = 'b-flash ' + (cls || '');
  ar.appendChild(d); setTimeout(() => d.remove(), 320);
}
function banner(text, bad) {
  const ar = $('#battle-root .b-arena'); if (!ar) return;
  $$('.skill-banner', ar).forEach(x => x.remove());
  const d = document.createElement('div'); d.className = 'skill-banner' + (bad ? ' bad' : '');
  d.textContent = text; ar.appendChild(d); setTimeout(() => d.remove(), 950);
}
function fxSfx(fx) {
  if (fx === 'fire') return 'fire';
  if (fx === 'ice') return 'slash';
  if (fx === 'dark') return 'slash';
  if (fx === 'heal') return 'heal';
  if (fx === 'shield') return 'shield';
  return 'slash';
}

/* ---------------- 강화 단계별 전투 이펙트 (저→중→고 진화) ---------------- */
function weaponEnhOf(cid) {
  const R = state.roster && state.roster[cid]; if (!R || !R.equip) return 0;
  const uid = R.equip.weapon; const inst = uid ? invItem(uid) : null;
  return inst ? (inst.enh || 0) : 0;
}
function skillLvOf(cid, skill) {
  const C = CHARS[cid]; if (!C) return 1;
  const idx = C.skills.indexOf(skill);
  return typeof skillLv === 'function' ? skillLv(cid, idx < 0 ? 0 : idx) : 1;
}
function fxBurstHTML(tier, color) {
  const n = tier === 2 ? 14 : tier === 1 ? 9 : 5;
  let inner = '<div class="fx-ring"></div><div class="fx-core"></div>';
  for (let i = 0; i < n; i++) inner += '<i style="--a:' + Math.round(i * (360 / n)) + 'deg;--d:' + (tier === 2 ? 74 : tier === 1 ? 52 : 34) + 'px;--dl:' + (i * 24) + 'ms"></i>';
  if (tier === 2) inner += '<div class="fx-dragon">龍</div><div class="fx-rainbow"></div>';
  return '<div class="fx-burst t' + tier + ' ' + (color || '') + '">' + inner + '</div>';
}
function fxTierBurst(tier, color) {
  const ar = $('#battle-root .fx-layer') || $('#battle-root .b-arena'); const frame = $('#frame');
  if (B) B.fx = { tier: tier, color: color || '', ts: Date.now() };
  if (ar) {
    $$('.fx-burst', ar).forEach(x => x.remove());
    const tmp = document.createElement('div'); tmp.innerHTML = fxBurstHTML(tier, color);
    if (tmp.firstChild) { ar.appendChild(tmp.firstChild); setTimeout(() => { if (tmp.firstChild && tmp.firstChild.parentNode) tmp.firstChild.parentNode.removeChild(tmp.firstChild); }, 1100); }
  }
  if (frame && tier >= 1) {
    frame.classList.remove('shake1', 'shake2');
    void frame.offsetWidth;
    frame.classList.add(tier === 2 ? 'shake2' : 'shake1');
    setTimeout(() => frame.classList.remove('shake1', 'shake2'), tier === 2 ? 520 : 340);
  }
  if (window.BFX && BFX.active && tier >= 2) { BFX.screenFlash('#ffe9a8'); }
  return tier;
}

/* ---------------- 약점 격파 (브레이크) ---------------- */
function breakEnemy(e) {
  e.broken = true; e.shield = 0;
  e.status.stun = { val: 1, turns: 1 };
  if (B) B.breaks = (B.breaks || 0) + 1;
  // 보스 필살기 예고 중 브레이크 → 강공격/전체 강타 캔슬
  if (e.telegraph) {
    const tp = e.telegraph; e.telegraph = null; e.canceled = (e.canceled || 0) + 1;
    if (B) B.cancels = (B.cancels || 0) + 1;
    log('⚡ ' + e.name + '의 ' + (tp === 'aoe' ? '전체 강타' : '강공격') + '가 브레이크로 캔슬되었다!');
    banner('브레이크 — 강타 캔슬!', false);
  }
  addBondGauge(BOND_GAUGE_GAIN.breakBonus);
  B.beast = clamp(B.beast + 25, 0, 100);
  log(e.name + ' 약점 격파! 1턴 기절 + 받는 피해 2배!');
  banner('약점 격파 · 브레이크!', false);
  AudioSys.sfx('break'); flash('gold');
  if (window.BFX && BFX.active) BFX.breakFx(e);
  floatText(e, 'BREAK!', 'crit');
  toast('⚡ ' + e.name + ' 약점 격파! 인연 게이지 대폭 충전 (+' + BOND_GAUGE_GAIN.breakBonus + '%)', 'gold');
}

/* ---------------- 데미지 적용 ---------------- */
function applyDamageTo(dst, dmg, src, meta) {
  meta = meta || {};
  let remaining = dmg;
  // 결계 흡수
  if (dst.status.shield && dst.status.shield.val > 0) {
    const absorb = Math.min(dst.status.shield.val, remaining);
    dst.status.shield.val -= absorb; remaining -= absorb;
    if (dst.status.shield.val <= 0) delete dst.status.shield;
    if (remaining <= 0) { floatText(dst, '결계 흡수', 'shield'); return 0; }
  }
  // 단비 절대 방어 (전투당 1회)
  if (dst.kind === 'p' && dst.cid === 'danbi' && !dst.cheatUsed && dst.hp - remaining <= 0) {
    dst.cheatUsed = true;
    dst.hp = 1;
    addShield(dst, Math.round(dst.maxhp * 0.18), 2);
    log('단비의 「절대 방어」 발동! 쓰러지지 않고 결계를 두른다!');
    banner('절대 방어!', false);
    AudioSys.sfx('shield');
    renderBattle();
    return 0;
  }
  dst.hp = Math.max(0, dst.hp - remaining);
  floatText(dst, (meta.crit ? '치명 ' : '') + dmg, meta.crit ? 'crit' : 'dmg');
  if (dst.hp <= 0 && dst.alive) {
    dst.alive = false;
    log(dst.name + '이(가) 쓰러졌다' + (dst.kind === 'p' ? '…' : '!'));
  }
  return remaining;
}

function dealDamage(src, dst, power, opts) {
  opts = opts || {};
  if (!dst || !dst.alive) return { dmg: 0, crit: false, killed: false };
  let atk = effAtk(src);
  if (src.status && src.status.concentration) { atk *= 1.25; delete src.status.concentration; }
  if (src.kind === 'p' && src.cid === 'gyebaek' && src.hp / src.maxhp <= 0.5) atk *= 1.2;
  let def = effDef(dst);
  if (opts.ignoreDef) def *= (1 - opts.ignoreDef / 100);
  let base = Math.max(atk * power - def * 0.55, atk * power * 0.15);
  let critRate = 0.06 + ((src.kind === 'p' ? (src.crit || 0) : 0) / 100);
  const crit = Math.random() < critRate;
  if (crit) base *= 1.6;
  if (dst.kind === 'e' && dst.broken) base *= 2;
  if (src.kind === 'p' && src.cid === 'heukchi' && dst.hp / dst.maxhp <= 0.3) base *= 1.25;
  if (src.kind === 'p' && state.roster[src.cid] && state.roster[src.cid].realm >= 6) base *= 1.15;
  if (opts.comboDmg) base *= (1 + opts.comboDmg / 100);
  base *= 0.92 + Math.random() * 0.16;
  const dmg = Math.max(1, Math.round(base));
  const before = dst.hp;
  applyDamageTo(dst, dmg, src, { crit });
  const dealt = Math.max(0, before - dst.hp);
  if (B) { if (src.kind === 'p') B.dmgDealt = (B.dmgDealt || 0) + dealt; if (dst.kind === 'p') B.dmgTaken = (B.dmgTaken || 0) + dealt; }
  // 약점 격파 실드 (무공 Lv.3+ 약점 시 +1칸, Lv.5 +1칸)
  if (dst.kind === 'e' && dst.alive && dst.shield > 0 && !dst.broken) {
    const weakHit = !!(opts.el && opts.el === dst.weak);
    let pips = weakHit ? 2 : 1;
    if (opts.skillLv) { if (opts.skillLv >= 5) pips += 1; if (opts.skillLv >= 3 && weakHit) pips += 1; }
    dst.shield = Math.max(0, dst.shield - pips);
    if (dst.shield <= 0) breakEnemy(dst);
  }
  // 원소 연계 콤보 — 상태이상(화상·빙결·감전·출혈) 적을 연계 속성으로 타격하면 『화염 폭풍!』 등 추가 피해
  if (src.kind === 'p' && dst.kind === 'e' && opts.el && dst.alive !== undefined) {
    const ec = elemComboFor(dst, opts.el);
    if (ec) {
      const extra = Math.max(1, Math.round(dmg * (ec.mult - 1)));
      dst.hp = Math.max(0, dst.hp - extra);
      floatText(dst, '『' + ec.name + '』 +' + extra, 'crit');
      banner('『' + ec.name + '』 원소 연계!', false);
      log('원소 연계 — 『' + ec.name + '』 ' + dst.name + '에게 추가 ' + extra + ' 피해!');
      AudioSys.sfx('crit'); flash(ec.key === 'burn' ? 'fire' : ec.key === 'freeze' ? 'ice' : ec.key === 'shock' ? 'gold' : 'dark');
      if (B) { B.elemCombos = (B.elemCombos || 0) + 1; B.dmgDealt = (B.dmgDealt || 0) + extra; }
      if (dst.hp <= 0 && dst.alive) { dst.alive = false; log(dst.name + '이(가) 원소 연계에 쓰러졌다!'); }
    }
  }
  // 을솔 만배반환 (적이 을솔을 때릴 때)
  if (dst.kind === 'p' && src.kind === 'e' && dst.alive && src.alive && dst.cid === 'eulsol' && dealt > 0) {
    const rf = Math.max(1, Math.round(dealt * 0.15));
    const b2 = src.hp; applyDamageTo(src, rf, dst, {});
    log('을솔의 만배반환 — ' + rf + ' 피해를 되돌려준다!');
    if (!src.alive) log(src.name + '이(가) 반환 피해로 쓰러졌다!');
  }
  return { dmg, crit, killed: !dst.alive };
}

/* ---------------- 스킬·궁합·신수·약 ---------------- */
function fxTierOf(src, sk) {
  let slv = 1, enh = 0;
  if (src && src.cid && CHARS[src.cid]) { try { slv = skillLvOf(src.cid, sk); } catch (e) { slv = 1; } try { enh = weaponEnhOf(src.cid); } catch (e) { enh = 0; } }
  return Math.max(slv >= 5 ? 2 : slv >= 3 ? 1 : 0, enh >= 8 ? 2 : enh >= 4 ? 1 : 0);
}
function attackStyleOf(cid, sk) {
  const fx = (sk && sk.fx) || 'slash';
  if (fx === 'fire' && (cid === 'eulsol' || cid === 'gyebaek')) return 'melee';
  if (fx === 'gold' && cid === 'hwanung') return 'melee';
  if (fx === 'shield' || fx === 'heal') return 'support';
  if (fx === 'arrow') return 'shot';
  if (fx === 'laser') return 'beam';
  if (fx === 'music') return 'cast';
  if (['slash', 'wind', 'earth', 'dark', 'sonic', 'code', 'cosmic'].includes(fx)) return 'melee';
  return 'cast';
}
function isRangedCid(cid) { return cid === 'noel' || cid === 'hongryeon' || cid === 'arc09' || cid === 'lumina' || cid === 'seondeok' || cid === 'soseono' || cid === 'mireu' || cid === 'yakseon' || cid === 'codezero' || cid === 'hwawol'; }

/* 데미지·상태이상 적용 (동기) */
function applyHitEffects(src, e, sk, el, comboOpts) {
  if (!e || !e.alive) return { dmg: 0, crit: false, killed: false };
  const r = dealDamage(src, e, sk.power, { ignoreDef: sk.ignoreDef, el: el, comboDmg: comboOpts && comboOpts.comboDmg, skillLv: comboOpts && comboOpts.skillLv });
  if (e.alive) {
    if (sk.debuff) addBuff(sk.debuff.stat, sk.debuff.val, sk.debuff.turns, e);
    if (sk.debuffDef) addBuff(sk.debuffDef.stat, sk.debuffDef.val, sk.debuffDef.turns, e);
    if (sk.stun && Math.random() * 100 < sk.stun) { e.status.stun = { val: 1, turns: 1 }; log(e.name + ' 기절!'); }
    if (sk.burn) { e.status.burn = { val: Math.max(1, Math.round(e.maxhp * 0.04)), turns: sk.burn }; }
    if (el) {
      const stKey = elToStatus(el);
      if (stKey && !e.status[stKey]) {
        const lvBonus = comboOpts && comboOpts.skillLv ? (comboOpts.skillLv - 1) * 13 : 0;
        const chance = ((comboOpts && comboOpts.isCombo) ? 100 : 45 + lvBonus);
        if (Math.random() * 100 < chance) { applyStatus(e, stKey, stKey === 'bleed' ? 3 : 2); log(e.name + ' — ' + STATUS_DEFS[stKey].name + ' 상태 부여!'); }
      }
    }
  }
  AudioSys.sfx(r.crit ? 'crit' : 'hit');
  renderBattle();
  return r;
}

async function hitEnemy(src, e, sk, el, comboOpts) {
  if (!e || !e.alive) return { dmg: 0, crit: false, killed: false };
  if (!window.BFX || !BFX.active) { const r = applyHitEffects(src, e, sk, el, comboOpts); await sleep(T(280)); return r; }
  let r = null;
  const fx = (sk && sk.fx) || (comboOpts && comboOpts.fx) || 'slash';
  await BFX.attack(src, [e], { fx: fx, el: el, tier: fxTierOf(src, sk), hits: 1, style: attackStyleOf(src.cid, sk), aoe: false,
    onHit: (ref) => { r = applyHitEffects(src, ref, sk, el, comboOpts); } });
  await sleep(T(20));
  return r;
}

/* 공격 애니메이션 래퍼 — BFX 미사용 시 즉시 적용 폴백 */
async function animAttack(actor, targets, opts) {
  if (window.BFX && BFX.active) { await BFX.attack(actor, targets, opts); return; }
  const onHit = opts.onHit;
  if (opts.aoe) { for (const t of (targets || [])) { if (!t || !t.alive) continue; if (B && B.over) break; onHit && onHit(t, 0); await sleep(T(220)); } }
  else {
    const hits = opts.hits || 1; let t0 = (targets || [])[0];
    for (let h = 0; h < hits; h++) {
      if (!t0 || !t0.alive) { t0 = opts.nextTarget ? opts.nextTarget(h) : null; }
      if (!t0) break;
      onHit && onHit(t0, h); await sleep(T(220));
    }
  }
}
async function animSupport(actor, skill, apply) {
  if (window.BFX && BFX.active) {
    const allied = skill && (skill.target === 'ally' || skill.target === 'self' || skill.target === 'allyOne');
    await BFX.attack(actor, partyAlive(), { fx: skill.fx || 'heal', style: 'support', kind: skill.shieldPct ? 'shield' : 'heal', onApply: apply });
    if (apply) { try { apply(); } catch (e) { } }
  } else { if (apply) apply(); await sleep(T(300)); }
}

function applySupport(actor, sk) {
  const allies = partyAlive();
  const tgt = sk.target === 'ally' ? allies : sk.target === 'allyOne' ? [lowestAlly()].filter(Boolean) : sk.target === 'self' ? [actor] : [];
  if (sk.healPct) {
    const mult = actor.cid === 'mireu' ? 1.1 : 1;
    tgt.forEach(a => { const amt = Math.round(a.maxhp * sk.healPct / 100 * mult); a.hp = Math.min(a.maxhp, a.hp + amt); floatText(a, '+' + amt, 'heal'); });
    AudioSys.sfx('heal');
  }
  if (sk.shieldPct) allies.forEach(a => addShield(a, Math.round(a.maxhp * sk.shieldPct / 100), 2));
  if (sk.buff && (sk.target === 'ally' || sk.target === 'self')) {
    (sk.target === 'ally' ? allies : [actor]).forEach(a => addBuff(sk.buff.stat, sk.buff.val, sk.buff.turns, a));
  }
  if (sk.selfHeal && actor.alive) { const amt = Math.round(actor.maxhp * sk.selfHeal / 100); actor.hp = Math.min(actor.maxhp, actor.hp + amt); floatText(actor, '+' + amt, 'heal'); }
  if (sk.mpRestore) allies.forEach(a => { a.mp = Math.min(a.maxmp, a.mp + sk.mpRestore); });
  if (sk.cleanse) allies.forEach(a => cleanseOne(a));
}
function skillCost(actor, sk) { let c = sk.cost || 0; if (actor.cid === 'lumina') c = Math.round(c * 0.85); return c; }

async function useSkillAction(actor, skill) {
  const cost = skillCost(actor, skill);
  if (actor.mp < cost) { toast('기력이 부족합니다.', 'red'); return false; }
  actor.mp -= cost;
  banner(skill.name, false);
  AudioSys.sfx(fxSfx(skill.fx));
  if (skill.fx === 'fire') flash('fire'); else if (skill.fx === 'ice') flash('ice'); else if (skill.fx === 'dark' || skill.fx === 'cosmic' || skill.fx === 'code') flash('dark'); else if (skill.fx === 'gold' || skill.fx === 'star' || skill.fx === 'light') flash('gold');
  log(actor.name + ' — 「' + skill.name + '」!');
  renderBattle();
  await sleep(T(120));
  if (!B || B.over) return false;
  const el = elemOf(skill.fx);
  const slv = skillLvOf(actor.cid, skill);
  const powerM = 1 + 0.12 * (slv - 1);
  const boosted = Object.assign({}, skill, { power: (skill.power || 0) * powerM });
  const tier = fxTierOf(actor, skill);
  fxTierBurst(Math.max(tier, weaponEnhOf(actor.cid) >= 8 ? 2 : weaponEnhOf(actor.cid) >= 4 ? 1 : 0), skill.fx || 'sloth');
  const isAttack = skill.power > 0;
  if (isAttack) {
    const style = attackStyleOf(actor.cid, skill);
    const fx = skill.fx || 'slash';
    if (skill.target === 'all') {
      const al = enemiesAlive().slice();
      await animAttack(actor, al, { fx: fx, el: el, tier: tier, aoe: true, style: style, onHit: (ref) => applyHitEffects(actor, ref, boosted, el, { skillLv: slv }) });
    } else if (skill.target === 'random') {
      const hits = skill.hits || 1;
      const picks = []; for (let i = 0; i < hits; i++) { const al = enemiesAlive(); if (al.length) picks.push(pick(al)); }
      if (picks.length) await animAttack(actor, picks, { fx: fx, el: el, tier: tier, aoe: false, hits: hits, style: style,
        nextTarget: (i) => { const al = enemiesAlive(); return al.length ? pick(al) : null; },
        onHit: (ref) => applyHitEffects(actor, ref, boosted, el, { skillLv: slv }) });
    } else {
      const t = pickTargetEnemy();
      if (t) {
        const hits = skill.hits || 1;
        await animAttack(actor, [t], { fx: fx, el: el, tier: tier, aoe: false, hits: hits, style: style,
          nextTarget: () => { const al = enemiesAlive(); return al.length ? al[0] : null; },
          onHit: (ref) => applyHitEffects(actor, ref, boosted, el, { skillLv: slv }) });
      }
    }
  }
  const supportLike = !isAttack && (skill.healPct || skill.shieldPct || skill.buff || skill.mpRestore || skill.cleanse || skill.selfHeal);
  if (supportLike) {
    await animSupport(actor, skill, () => { applySupport(actor, skill); renderBattle(); });
  } else {
    applySupport(actor, skill);
    if (isAttack && (skill.healPct || skill.shieldPct)) { if (window.BFX && BFX.active) { if (skill.shieldPct) BFX.shieldFx(partyAlive()); if (skill.healPct) BFX.healFx(partyAlive()); } }
  }
  if (actor.cid === 'seolwon' && skill.power > 0) {
    const t = pickTargetEnemy(); if (t && t.alive && Math.random() < 0.15) addBuff('spd', -10, 2, t);
  }
  addBondGauge(bondGainFor(actor.cid));
  if (B) B.beast = clamp(B.beast + Math.round(10 * beastGainMult()), 0, 100);
  renderBattle();
  await sleep(T(90));
  await checkEnd();
  return true;
}

async function basicAttack(actor) {
  const t = pickTargetEnemy(); if (!t) { await checkEnd(); return true; }
  banner('일반 타격', false);
  log(actor.name + '의 일반 타격!');
  const enhTier = weaponEnhOf(actor.cid) >= 8 ? 2 : weaponEnhOf(actor.cid) >= 4 ? 1 : 0;
  fxTierBurst(enhTier, 'wind');
  const ranged = isRangedCid(actor.cid);
  const apply = () => {
    const r = dealDamage(actor, t, 1.0, { el: 'wind' });
    AudioSys.sfx(r.crit ? 'crit' : 'slash');
    if (actor.cid === 'seolwon' && t.alive && Math.random() < 0.15) addBuff('spd', -10, 2, t);
    renderBattle();
    return r;
  };
  await animAttack(actor, [t], { fx: ranged ? 'arrow' : 'slash', el: 'wind', tier: enhTier, style: ranged ? 'shot' : 'melee', hits: 1, onHit: apply });
  actor.mp = Math.min(actor.maxmp, actor.mp + 10);
  addBondGauge(bondGainFor(actor.cid));
  if (B) B.beast = clamp(B.beast + Math.round(6 * beastGainMult()), 0, 100);
  renderBattle(); await sleep(T(50));
  await checkEnd();
  return true;
}

async function gatherQi(actor) {
  banner('내공 모으기', false);
  actor.mp = Math.min(actor.maxmp, actor.mp + 35);
  addBondGauge(bondGainFor(actor.cid));
  if (B) B.beast = clamp(B.beast + Math.round(20 * beastGainMult()), 0, 100);
  actor.status.concentration = { val: 25, turns: 2 };
  if (window.BFX && BFX.active) BFX.qiFx(actor);
  floatText(actor, '기력 +35', 'shield');
  log(actor.name + '이(가) 내공을 모은다 — 기력 +35, 인연 게이지 +' + bondGainFor(actor.cid) + '%');
  AudioSys.sfx('shield');
  renderBattle(); await sleep(T(220));
  await checkEnd();
  return true;
}

function comboUsable(c) {
  if (!B || B.combo < 100) return { ok: false, why: '인연 게이지 100% 필요' };
  if (c.generic) return { ok: true };
  const aliveM = partyAlive();
  if (c.need5 && (B.party.length < 5 || aliveM.length < 5)) return { ok: false, why: '5인 파티 전원 생존 필요' };
  for (const cid of c.req) {
    const m = B.party.find(p => p.cid === cid);
    if (!m || !m.alive) return { ok: false, why: CHARS[cid].name + ' 생존 필요' };
  }
  for (const cid of c.req) {
    const m = B.party.find(p => p.cid === cid);
    const cost = cid === 'lumina' ? Math.round(c.mp * 0.85) : c.mp;
    if (m.mp < cost) return { ok: false, why: CHARS[cid].name + ' 기력 부족' };
  }
  return { ok: true };
}
function availableCombos() { return COMBOS.filter(c => !c.generic && comboUsable(c).ok); }
function bestBondBurst() {
  const usable = availableCombos();
  if (usable.length) { usable.sort((a, b) => b.power - a.power); return usable[0]; }
  const gen = COMBOS.find(c => c.generic);
  return comboUsable(gen).ok ? gen : null;
}

async function useCombo(actor, combo) {
  const chk = comboUsable(combo);
  if (!chk.ok) { toast(chk.why, 'red'); return false; }
  if (!combo.generic) {
    combo.req.forEach(cid => {
      const m = B.party.find(p => p.cid === cid);
      m.mp -= (cid === 'lumina' ? Math.round(combo.mp * 0.85) : combo.mp);
    });
  }
  B.combo = 0;
  const bossBroken = B.enemies.some(e => e.alive && e.isBoss && e.broken);
  log((combo.generic ? '💞 인연 폭발 — 「' : '궁합 발동 — 「') + combo.name + '」!');
  const bl = bondLevelInfo().bonus || {};
  await playCinematic({
    kind: combo.generic ? 'bond' : 'combo', title: combo.name, sub: combo.sub || '궁합 합동기', quote: combo.quote,
    fx: combo.fx, collab: combo.collab, tag: combo.collab ? '🌌 이세계 콜라보' : '',
    actorCid: combo.generic ? actor.cid : combo.req[0], video: combo.video, videoStart: combo.videoStart, videoDur: combo.videoDur, bossBroken, bondCutin: !!bl.cutin
  });
  if (!B || B.over) return true;
  banner(combo.generic ? '💞 인연 폭발!' : combo.name, false);
  const fl = { fire: 'fire', ice: 'ice', dark: 'dark', cosmic: 'dark', code: 'dark', gold: 'gold', rainbow: 'gold' }[combo.fx] || 'gold';
  flash(fl);
  const srcM = combo.generic ? actor : (combo.req.map(cid => B.party.find(p => p.cid === cid)).filter(m => m && m.alive).sort((a, b) => effAtk(b) - effAtk(a))[0] || actor);
  const el = elemOf(combo.fx);
  const targets = combo.target === 'all' ? enemiesAlive().slice() : [pickTargetEnemy()].filter(Boolean);
  if (window.BFX && BFX.active) {
    await BFX.combo(combo, targets, { actorCid: combo.generic ? actor.cid : combo.req[0], onHit: (ref) => { applyHitEffects(srcM, ref, combo, el, { comboDmg: ultDmgBonus(), isCombo: true }); } });
  } else {
    for (const e of targets) {
      if (!B || B.over) break;
      if (!e || !e.alive) continue;
      await hitEnemy(srcM, e, combo, el, { comboDmg: ultDmgBonus(), isCombo: true });
    }
  }
  if (B) B.combosUsed = (B.combosUsed || 0) + 1;
  // 지원 효과
  const al = partyAlive();
  if (combo.healPct) { al.forEach(a => { const amt = Math.round(a.maxhp * combo.healPct / 100); a.hp = Math.min(a.maxhp, a.hp + amt); floatText(a, '+' + amt, 'heal'); }); if (window.BFX && BFX.active) BFX.healFx(al); }
  if (combo.buff) al.forEach(a => addBuff(combo.buff.stat, combo.buff.val, combo.buff.turns, a));
  if (combo.mpRestore) al.forEach(a => { a.mp = Math.min(a.maxmp, a.mp + combo.mpRestore); });
  if (combo.cleanse) al.forEach(cleanseOne);
  if (combo.healPct) AudioSys.sfx('heal');
  addBondGauge(BOND_GAUGE_GAIN.comboUse);
  if (B) B.beast = clamp(B.beast + Math.round(15 * beastGainMult()), 0, 100);
  renderBattle();
  await sleep(T(200));
  await checkEnd();
  return true;
}

function activeGuardianId() { return (B && B.guardian) || state.guardian; }
function activeGuardianStar() { const gid = activeGuardianId(); return (state.beasts[gid] && state.beasts[gid].star) || 1; }
function beastUsable() { const gid = activeGuardianId(); return !!(B && B.beast >= 100 && gid && (state.beasts[gid] || (B && B.guardian === gid))); }
async function useBeastAction(actor) {
  if (!beastUsable()) { toast('신수 게이지가 100%가 되어야 강림할 수 있습니다.', 'red'); return false; }
  const gid = activeGuardianId();
  const b = beastById(gid), g = state.beasts[gid] || { star: 1 };
  if (!b) return false;
  B.beast = 0;
  const bossBroken = B.enemies.some(e => e.alive && e.isBoss && e.broken);
  log('신수 강림 — 「' + b.name + ' · ' + b.active.name + '」!');
  await playCinematic({ kind: 'beast', title: b.active.name, sub: b.name + ' 강림', quote: b.quote, beast: b, collab: b.collab, tag: b.tag || '', fx: 'beast', bossBroken });
  if (!B || B.over) return true;
  banner('신수 강림 · ' + b.active.name, false);
  AudioSys.sfx('beast'); flash('gold');
  const evo = g.evo || 0;
  const starM = (1 + ((g.star || 1) - 1) * 0.15) * beastActiveMult(gid) * (1 + ultDmgBonus() / 100);
  fxTierBurst(evo >= 2 ? 2 : evo === 1 ? 1 : 0, 'gold');
  const a = b.active;
  const el = fxElFromName(a.name);
  const targets = a.target === 'all' ? enemiesAlive().slice() : [pickTargetEnemy()].filter(Boolean);
  if (window.BFX && BFX.active) {
    await BFX.beastSummon(a.power > 0 ? targets : [], { onHit: (ref) => { applyHitEffects(actor, ref, { power: a.power * starM, debuff: a.debuff, burn: a.burn, fx: 'gold' }, el); } });
  } else if (a.power > 0) {
    for (const e of targets) {
      if (!B || B.over) break;
      if (!e || !e.alive) continue;
      await hitEnemy(actor, e, { power: a.power * starM, debuff: a.debuff, burn: a.burn, fx: 'gold' }, el);
    }
  }
  const al = partyAlive();
  if (a.healPct) { al.forEach(x => { const amt = Math.round(x.maxhp * a.healPct * starM / 100); x.hp = Math.min(x.maxhp, x.hp + amt); floatText(x, '+' + amt, 'heal'); }); if (window.BFX && BFX.active) BFX.healFx(al); }
  if (a.shieldPct) { al.forEach(x => addShield(x, Math.round(x.maxhp * a.shieldPct * starM / 100), 2)); if (window.BFX && BFX.active) BFX.shieldFx(al); }
  if (a.buff) al.forEach(x => addBuff(a.buff.stat, a.buff.val, a.buff.turns, x));
  if (a.mpRestore) al.forEach(x => { x.mp = Math.min(x.maxmp, x.mp + a.mpRestore); });
  if (a.healPct) AudioSys.sfx('heal');
  renderBattle();
  await sleep(T(180));
  await checkEnd();
  return true;
}
function fxElFromName(n) {
  if (/불|화염|불날개|폭등/.test(n)) return 'fire';
  if (/폭풍|물결|결계|가호/.test(n)) return 'water';
  if (/심판|포효|외침|독액|강철/.test(n)) return 'light';
  return 'light';
}

async function useItemAction(actor, itemId) {
  const P = POTIONS.find(p => p.id === itemId); if (!P) return false;
  if ((state.items[itemId] || 0) <= 0) { toast(P.name + '이(가) 없습니다.', 'red'); return false; }
  state.items[itemId]--; if (state.items[itemId] <= 0) delete state.items[itemId];
  banner(P.name + ' 사용', false);
  log(actor.name + '이(가) ' + P.name + '을(를) 사용했다.');
  const targets = P.target === 'all' ? partyAlive() : [lowestAlly()].filter(Boolean);
  targets.forEach(a => {
    const amt = Math.round(a.maxhp * P.heal);
    a.hp = Math.min(a.maxhp, a.hp + amt);
    floatText(a, '+' + amt, 'heal');
    if (P.cleanse) cleanseOne(a);
  });
  AudioSys.sfx('heal');
  renderBattle(); await sleep(T(320));
  await checkEnd();
  return true;
}

/* ---------------- 전투 흐름 ---------------- */
function prepRound() {
  if (!B || B.over) return;
  const actors = [];
  B.party.forEach(p => { if (p.alive) actors.push({ side: 'p', idx: p.idx }); });
  B.enemies.forEach(e => { if (e.alive) actors.push({ side: 'e', idx: e.idx }); });
  actors.sort((a, b) => {
    const sa = a.side === 'p' ? effSpd(B.party[a.idx]) : effSpd(B.enemies[a.idx]);
    const sb = b.side === 'p' ? effSpd(B.party[b.idx]) : effSpd(B.enemies[b.idx]);
    return (sb - sa) + (Math.random() - 0.5) * 2;
  });
  B.queue = actors; B.qi = 0;
  const aliveP = partyAlive();
  if (aliveP.some(p => p.cid === 'ureuk')) aliveP.forEach(p => { p.mp = Math.min(p.maxmp, p.mp + 3); });
  B.combo = clamp(B.combo, 0, 100);
  B.beast = clamp(B.beast + Math.round(12 * beastGainMult()), 0, 100);
  renderBattle();
  processNext();
}
async function endRound() {
  if (!B || B.over) return;
  [...B.party, ...B.enemies].forEach(a => { if (a.alive) tickRoundEndStatuses(a); });
  B.round++;
  renderBattle();
  await sleep(T(240));
  if (B && !B.over) prepRound();
}
async function processNext() {
  if (!B || B.over) return;
  if (B.qi >= B.queue.length) { await endRound(); return; }
  const cur = B.queue[B.qi];
  if (cur.side === 'p') {
    const p = B.party[cur.idx];
    if (!p || !p.alive) { B.qi++; return processNext(); }
    // 턴 시작 효과
    if (p.cid === 'astra' && p.hp < p.maxhp) { const h = Math.round(p.maxhp * 0.05); p.hp = Math.min(p.maxhp, p.hp + h); floatText(p, '+' + h, 'heal'); }
    if (p.status.burn) {
      const d = Math.max(1, Math.min(p.status.burn.val, p.hp));
      p.hp -= d; floatText(p, d, 'bad');
      log(p.name + '이(가) 화상으로 ' + d + ' 피해를 입었다.');
      if (p.hp <= 0) { p.hp = 0; p.alive = false; log(p.name + '이(가) 쓰러졌다…'); }
      p.status.burn.turns--; if (p.status.burn.turns <= 0) delete p.status.burn;
      renderBattle(); await sleep(T(280));
      if (!B || B.over) return;
      if (!p.alive) { const ended = await checkEnd(); if (!ended && B && !B.over) { B.qi++; processNext(); } return; }
    }
    if (p.status.bleed || p.status.shock) {
      const died2 = tickExtraDots(p);
      renderBattle(); await sleep(T(220));
      if (!B || B.over) return;
      if (died2) { const ended2 = await checkEnd(); if (!ended2 && B && !B.over) { B.qi++; processNext(); } return; }
    }
    if (p.status.stun) {
      delete p.status.stun;
      log(p.name + '은(는) 기절해 움직이지 못한다.');
      banner(p.name + ' 기절!', true);
      renderBattle(); await sleep(T(420));
      if (!B || B.over) return;
      B.qi++; return processNext();
    }
    B.waiting = p; B.menu = null;
    renderBattle();
    if (state.settings.auto) { await sleep(T(120)); if (B && !B.over && B.waiting === p && state.settings.auto) await autoTurn(p); }
    return;
  } else {
    const e = B.enemies[cur.idx];
    B.waiting = null; B.menu = null;
    renderBattle();
    if (!e || !e.alive) { B.qi++; return processNext(); }
    await sleep(T(460));
    if (!B || B.over) return;
    await enemyAct(e);
    if (B && !B.over) { B.qi++; processNext(); }
  }
}

async function enemyAct(e) {
  if (!B || B.over || !e.alive) return;
  // 턴 시작: 회복 기믹 / 화상
  if (e.regen) { const h = Math.round(e.maxhp * 0.04); e.hp = Math.min(e.maxhp, e.hp + h); floatText(e, '+' + h, 'heal'); }
  if (e.status.burn) {
    const d = Math.max(1, Math.min(e.status.burn.val, e.hp));
    e.hp -= d; floatText(e, d, 'bad'); log(e.name + '이(가) 화상으로 ' + d + ' 피해.');
    e.status.burn.turns--; if (e.status.burn.turns <= 0) delete e.status.burn;
    if (e.hp <= 0) { e.hp = 0; e.alive = false; log(e.name + '이(가) 화상으로 쓰러졌다!'); renderBattle(); await sleep(T(260)); await checkEnd(); return; }
    renderBattle(); await sleep(T(240));
  }
  if (e.status.bleed || e.status.shock) {
    const diedE = tickExtraDots(e);
    renderBattle(); await sleep(T(220));
    if (!B || B.over) return;
    if (diedE) { await checkEnd(); return; }
  }
  if (e.status.freeze) {
    e.status.freeze.turns--; if (e.status.freeze.turns <= 0) delete e.status.freeze;
    if (Math.random() < 0.35) { log(e.name + '이(가) 빙결로 얼어붙어 움직이지 못한다!'); banner(e.name + ' 빙결!', true); renderBattle(); await sleep(T(320)); return; }
  }
  if (e.status.stun) {
    delete e.status.stun;
    log(e.name + '은(는) 기절해 움직이지 못한다!');
    banner(e.name + ' 기절!', true);
    renderBattle(); await sleep(T(380));
    return;
  }
  e.turnCount++;
  if (e.isBoss && B.hard && !e.enraged && e.hp / e.maxhp <= 0.5) {
    e.enraged = true; e.atk = Math.round(e.atk * 1.3); e.spd = Math.round(e.spd * 1.15);
    log(e.name + '이(가) 격노한다! 공격력이 치솟는다!');
    banner('격노!', true); flash('dark');
    if (window.BFX && BFX.active) BFX.enrageFx(e);
    renderBattle(); await sleep(T(420));
  }
  const al = partyAlive(); if (!al.length) { await checkEnd(); return; }
  // 보스 필살기 예고: 강공격/전체 강타 차례에는 먼저 예고→다음 턴 발동 (약점 실드 격파 시 캔슬)
  if (!e.telegraph) {
    if (e.aoeEvery && e.turnCount % e.aoeEvery === 0) {
      e.telegraph = 'aoe';
      log('⚠️ ' + e.name + ' — 전체 강타 준비 중! 약점 실드를 격파하면 캔슬됩니다!');
      banner('⚠️ ' + e.name + ' 강타 준비 중!', true); AudioSys.sfx('shield'); if (window.BFX && BFX.active) BFX.telegraphFx(e, 'aoe'); renderBattle(); await sleep(T(360)); return;
    }
    if (e.heavyEvery && e.turnCount % e.heavyEvery === 0) {
      e.telegraph = 'heavy';
      log('⚠️ ' + e.name + ' — 강공격 준비 중! 약점 실드를 격파하면 캔슬됩니다!');
      banner('⚠️ ' + e.name + ' 강타 준비 중!', true); AudioSys.sfx('shield'); if (window.BFX && BFX.active) BFX.telegraphFx(e, 'heavy'); renderBattle(); await sleep(T(360)); return;
    }
  }
  let mode = 'single';
  if (e.telegraph) { mode = e.telegraph; e.telegraph = null; }
  const pairSet = bondPairMembers();
  if (mode === 'aoe') {
    log(e.name + ' — 전체 공격!');
    banner(e.name + ' — 전체 공격!', true);
    AudioSys.sfx('fire'); flash('dark');
    const applied = [];
    const doHit = (p) => { if (!p || !p.alive) return; dealDamage(e, p, 0.78, { el: 'dark' }); if (pairSet[p.cid]) addBondGauge(BOND_GAUGE_GAIN.pairHit); renderBattle(); };
    if (window.BFX && BFX.active) await BFX.enemyTurn(e, { mode: 'aoe', onHit: (ref) => doHit(ref) });
    else { for (const p of al) { if (!B || B.over) break; if (!p.alive) continue; doHit(p); } }
  } else {
    const tgt = weightedPartyTarget(); if (!tgt) return;
    const pw = mode === 'heavy' ? 1.6 : 1.0;
    log(e.name + (mode === 'heavy' ? ' — 강공격!' : '의 공격!'));
    if (mode === 'heavy') banner(e.name + ' — 강공격!', true);
    AudioSys.sfx('hit');
    const doHit = () => { dealDamage(e, tgt, pw, { el: elemOf(e.isBoss ? 'dark' : 'wind') }); if (pairSet[tgt.cid]) addBondGauge(BOND_GAUGE_GAIN.pairHit); renderBattle(); };
    if (window.BFX && BFX.active) await BFX.enemyTurn(e, { mode: mode, target: tgt, onHit: doHit });
    else doHit();
  }
  renderBattle();
  await sleep(T(380));
  await checkEnd();
}

function autoTurn(p) {
  if (!B || B.over || B.busy || !B.waiting || B.waiting !== p) return;
  B.busy = true;
  (async () => {
    let ok = false;
    try {
      if (beastUsable()) ok = await useBeastAction(p);
      if (!ok && !B.over) {
        const burst = bestBondBurst();
        if (burst) ok = await useCombo(p, burst);
      }
      if (!ok && !B.over) {
        const C = CHARS[p.cid];
        const s2 = skillUnlocked(p.cid, 1) ? C.skills[1] : null;
        const s1 = C.skills[0];
        if (s2 && s2.power > 0 && p.mp >= skillCost(p, s2)) ok = await useSkillAction(p, s2);
        else if (s1 && p.mp >= skillCost(p, s1)) ok = await useSkillAction(p, s1);
        else if (p.mp < 25) ok = await gatherQi(p);
        else ok = await basicAttack(p);
      }
    } catch (err) { console.error(err); }
    if (!B || B.over) return;
    B.busy = false;
    if (ok !== false) { B.waiting = null; B.menu = null; B.qi++; processNext(); }
    else renderBattle();
  })();
}

/* ---------------- 플레이어 커맨드 ---------------- */
function runPlayerAction(fn) {
  if (!B || B.over || !B.waiting || B.busy) return;
  B.busy = true;
  if (B.menu) { B.menu = null; renderBattle(); }
  (async () => {
    let ok = false;
    try { ok = await fn(); } catch (err) { console.error(err); toast('전투 처리 중 오류가 발생했습니다.', 'red'); }
    if (!B) return;
    B.busy = false;
    if (B.over) return;
    if (ok !== false) { B.waiting = null; B.menu = null; B.qi++; processNext(); }
    else renderBattle();
  })();
}
function fleeBattle() {
  if (!B || B.over) return;
  if (B.stage.type !== 'normal' || B.isTower) { toast('엘리트·보스·천마탑에서는 도망칠 수 없습니다.', 'red'); return; }
  B.over = true;
  toast('전투에서 도망쳤습니다.', '');
  closeBattle();
}

async function checkEnd() {
  if (!B || B.over) return false;
  if (!enemiesAlive().length) { await finishBattle('win'); return true; }
  if (!partyAlive().length) { await finishBattle('lose'); return true; }
  return false;
}

/* ---------------- 전투 종료 & 보상 ---------------- */
async function finishBattle(result) {
  if (!B || B.over) return;
  B.over = true; B.waiting = null; B.menu = null; B.result = result; B.reviveUsedNow = false;
  if (result === 'win') {
    state.stats.wins = (state.stats.wins || 0) + 1;
    try { B.rewards = applyBattleVictory(B); } catch (e) { console.error(e); B.rewards = null; }
    AudioSys.sfx('win');
  } else {
    if (B.result === 'lose' && B.isPvp) {
      state.pvpPoints = Math.max(0, (state.pvpPoints || 0) - PVP_REWARD.lose);
      state.pvpStats = state.pvpStats || { wins: 0, losses: 0 }; state.pvpStats.losses = (state.pvpStats.losses || 0) + 1;
    } else if (B.result === 'lose' && !B.isTower) {
      state.failCounts = state.failCounts || {};
      state.failCounts[B.stage.id] = (state.failCounts[B.stage.id] || 0) + 1;
    }
    AudioSys.sfx('lose');
  }
  renderBattle();
  saveState();
}

function finalizePvpRewards(battle) {
  const snap = battle.pvp.snapshot; const oppPts = snap.pvp_points || 0;
  const gain = pvpPointsForWin(oppPts);
  state.pvpPoints = (state.pvpPoints || 0) + gain;
  state.pvpStats = state.pvpStats || { wins: 0, losses: 0 }; state.pvpStats.wins = (state.pvpStats.wins || 0) + 1;
  const out = { exp: 120, gold: 150, coins: 0, stones: 0, items: [], equips: [], books: [], beasts: [], lvUps: [], notes: [], first: false, stars: 3, frags: 0, title: '⚔️ 비무 승리!', stageLabel: '강호 비무대회 vs ' + snap.nickname, pvp: true };
  out.notes.push('🏆 비무 랭킹 포인트 +' + gain + ' (현재 ' + state.pvpPoints + 'P' + (oppPts > 0 ? ' · 상대 ' + oppPts + 'P' : '') + ')');
  const used = state.daily.pvpUsed || 0;
  if (used < PVP_REWARD.dailyLimit) {
    state.daily.pvpUsed = used + 1;
    out.coins = PVP_REWARD.coins; out.stones = PVP_REWARD.stones;
    out.notes.push('⚔️ 일일 비무 보상 (' + state.daily.pvpUsed + '/' + PVP_REWARD.dailyLimit + ') — 천부옥 +' + out.coins + ' · 강화석 +' + out.stones);
  } else {
    out.notes.push('오늘 비무 보상(' + PVP_REWARD.dailyLimit + '/' + PVP_REWARD.dailyLimit + ') 소진 — 랭킹 포인트는 계속 적립됩니다.');
  }
  state.gold += out.gold; state.coins += out.coins; state.stones += out.stones;
  battle.party.forEach(p => {
    if (!state.roster[p.cid]) return;
    const r = gainExp(p.cid, out.exp);
    if (r.lvUps > 0) out.lvUps.push(CHARS[p.cid].name + ' Lv.' + state.roster[p.cid].lv);
  });
  out.notes.push('상대 덱: ' + snap.deck.map(d => d.name + ' Lv.' + d.lv).join(' · '));
  saveState();
  return out;
}
function applyBattleVictory(battle) {
  if (battle.isPvp) return finalizePvpRewards(battle);
  const stage = battle.stage;
  const deaths = battle.party.filter(p => !p.alive).length;
  const stars = deaths === 0 ? 3 : deaths <= 2 ? 2 : 1;
  const out = { exp: 0, gold: 0, coins: 0, stones: 0, items: [], equips: [], books: [], beasts: [], lvUps: [], notes: [], first: false, stars, frags: 0, title: '', stageLabel: '' };

  if (battle.isTower) {
    const f = battle.towerFloor;
    const rw = towerFloorRewards(f);
    out.exp = rw.exp; out.gold = rw.gold; out.stones = rw.stones; out.coins = rw.coins;
    for (const id in rw.items) addItem(id, rw.items[id]);
    for (const id in rw.items) { const nm = itemName(id); out.items.push({ name: nm, n: rw.items[id] }); }
    // 5층마다 천부인 거울 파편 +2
    if (f % 5 === 0) {
      const fr = addMirrorFrags(2, { silent: true });
      if (fr.added) { out.frags += fr.added; out.notes.push('🪞 천부인 거울 파편 +' + fr.added + ' (' + fr.after + '/40)' + (fr.completed.length ? ' · 칸 완성: ' + fr.completed.map(x => x.short).join(', ') : '')); }
    }
    state.tower.clears = (state.tower.clears || 0) + 1;
    state.tower.best = Math.max(state.tower.best || 0, f);
    if (state.tower.floor <= f) state.tower.floor = f + 1;
    out.stageLabel = '천마탑 ' + f + '층';
    out.title = '천마탑 ' + f + '층 돌파!';
    out.first = true;
  } else {
    const prev = state.stages[stage.id];
    const first = !prev || !prev.cleared;
    out.first = first;
    const rw = rollStageDrops(stage);
    out.exp = rw.exp; out.gold = rw.gold; out.stones = rw.stones; out.coins = rw.coins;
    rw.equips.forEach(id => out.equips.push(id));
    rw.books.forEach(cid => out.books.push(cid));
    for (const id in rw.items) out.items.push({ name: itemName(id), n: rw.items[id] });
    // 첫 클리어 보상
    if (first) {
      out.coins += stage.firstCoins || 0;
      out.notes.push('첫 클리어 보너스 — 천부옥 +' + (stage.firstCoins || 0));
      if (stage.firstBook) out.books.push(stage.firstBook);
      const fx = stage.firstExtra;
      if (fx) {
        if (fx.stones) { out.stones += fx.stones; out.notes.push('강화석 +' + fx.stones); }
        if (fx.coins) { out.coins += fx.coins; out.notes.push('천부옥 +' + fx.coins); }
        for (const k in fx) {
          if (['stones', 'coins', 'beast', 'bookRandom'].includes(k)) continue;
          out.items.push({ name: itemName(k), n: fx[k] });
        }
        if (fx.beast) out.beasts.push(fx.beast);
        if (fx.bookRandom) { const bk = rollAnyUnownedBook(); if (bk) out.books.push(bk); }
      }
    }
    // 천부인 거울 파편 — 보스 클리어 확정 1개 / 엘리트 35% 확률 1개 / 3패 보정 확정
    let frags = 0; const reasons = [];
    if (stage.type === 'boss') { frags += 1; reasons.push('보스 확정'); }
    else if (stage.type === 'elite' && Math.random() < 0.35) { frags += 1; reasons.push('엘리트 35%'); }
    if (battle.assistActive) { frags += 1; reasons.push('3패 실패 보정'); }
    if (frags > 0) {
      const fr = addMirrorFrags(frags, { silent: true });
      if (fr.added) { out.frags += fr.added; out.notes.push('🪞 천부인 거울 파편 +' + fr.added + ' (' + fr.after + '/40) [' + reasons.join(', ') + ']' + (fr.completed.length ? ' · 칸 완성: ' + fr.completed.map(x => x.name + ' — ' + x.buff).join(' / ') : '')); }
    }
    if (state.failCounts && state.failCounts[stage.id]) delete state.failCounts[stage.id];
    // 일일 한도 차감
    if (stage.type === 'elite') state.daily.eliteUsed = (state.daily.eliteUsed || 0) + 1;
    if (stage.type === 'boss') state.daily.bossUsed = (state.daily.bossUsed || 0) + 1;
    // 별점·클리어 기록
    state.stages[stage.id] = { cleared: true, stars: Math.max((prev && prev.stars) || 0, stars), clears: ((prev && prev.clears) || 0) + 1 };
    out.stageLabel = stage.id + ' 「' + stage.name + '」';
    out.title = first ? '첫 클리어!' : '승리!';
  }

  // 인연 포인트 — 궁합 쌍 동반 승리 +10
  if (battle.mercNames && battle.mercNames.length) out.notes.push('🔥 용병 체험 출격: ' + battle.mercNames.join(', '));
  const pairSet = bondPairMembers();
  if (Object.keys(pairSet).length > 0) {
    addBondPoints(BOND_WIN_POINTS, true);
    out.notes.push('💞 인연 포인트 +' + BOND_WIN_POINTS + ' (궁합 쌍 동반 승리 · 현재 ' + state.bondPoints + ')');
  }

  // 보상 반영 (장비/비급/신수)
  out.equips.forEach(id => {
    const r = acquireEquip(id);
    if (r) { out.notes.push('장비 획득 — [' + GRADES[r.item.grade].name + '] ' + r.item.name); }
  });
  out.books.forEach(cid => {
    const r = acquireBook(cid);
    if (r && r.msg) out.notes.push('무공법서 — ' + r.msg);
  });
  out.beasts.forEach(bid => {
    const r = acquireBeast(bid);
    const b = beastById(bid);
    if (r && b) out.notes.push('신수 획득 — ' + (r.dup ? b.name + ' ' + r.msg : '[' + GRADES[b.grade].name + '] ' + b.name + ' 영입!'));
  });
  try { rollBreakPillDrops(battle, out); } catch (e) { console.error(e); }
  return finalizeRewards(out, battle);
}

/* 스테이지 드롭 반영을 확실히 하기 위한 보조: applyBattleVictory 에서 items 반영 */
function itemName(id) {
  if (id === 'stones') return '강화석';
  if (id === 'coins') return '천부옥';
  const p = PILLS.find(x => x.id === id) || POTIONS.find(x => x.id === id) || SINBI.find(x => x.id === id);
  if (p) return p.name;
  return id;
}

function finalizeRewards(out, battle) {
  // 통화 반영
  state.gold += out.gold || 0;
  state.coins += out.coins || 0;
  state.stones += out.stones || 0;
  if (!battle.isTower) {
    // 아이템은 rollStageDrops 때 이미 state.items 에 반영되지 않았으므로 여기서 반영
    out.items.forEach(it => {
      const found = PILLS.find(p => p.name === it.name) || POTIONS.find(p => p.name === it.name) || SINBI.find(p => p.name === it.name);
      if (found) state.items[found.id] = (state.items[found.id] || 0) + it.n;
    });
  } else {
    // 천마탑 아이템은 towerFloorRewards 에서 addItem 으로 이미 반영됨 → 중복 반영 방지
  }
  // 경험치
  const exp = out.exp || 0;
  battle.party.forEach(p => {
    const r = gainExp(p.cid, exp);
    if (r.lvUps > 0) { out.lvUps.push(CHARS[p.cid].name + ' Lv.' + state.roster[p.cid].lv + (r.capped ? ' (경지 최대 — 돌파 필요)' : '') + (r.lvUps > 1 ? ' (+' + r.lvUps + ')' : '')); }
  });
  if (out.lvUps.length) AudioSys.sfx('levelup');
  return out;
}

function reviveBattleAndContinue() {
  if (!B || !B.over || B.result !== 'lose') return;
  if ((state.daily.revives || 0) >= 2) { toast('오늘 부활 이어하기 횟수(2회)를 모두 사용했습니다.', 'red'); return; }
  state.daily.revives = (state.daily.revives || 0) + 1;
  B.party.forEach(p => { p.alive = true; p.hp = Math.round(p.maxhp * 0.5); p.mp = Math.min(p.maxmp, p.mp + 30); p.status = {}; p.cheatUsed = false; });
  B.over = false; B.result = null; B.rewards = null; B.round++; B.menu = null; B.waiting = null; B.busy = false;
  B.target = firstAliveEnemyIdx() >= 0 ? firstAliveEnemyIdx() : 0;
  B.log = ['📺 유튜브 15초 시청 보상 — 파티가 체력 50%로 부활해 전투를 이어갑니다!'];
  toast('💫 체력 50%로 부활! 전투를 이어갑니다. (오늘 ' + state.daily.revives + '/2)', 'green');
  AudioSys.sfx('heal');
  saveState();
  renderBattle();
  prepRound();
}

/* ---------------- 필살기 풀영상 3단 토글 ---------------- */
function shouldPlayFullscreen(opts) {
  const mode = state.settings.videoMode;
  if (state.settings.auto) return false; // AUTO 전투 중에는 컷인을 빠른 배너로 줄여 쾌적하게 자동 파밍
  if (mode === 'off') return false;
  if (mode === 'on') return true;
  // 스마트: 오늘 첫 1회 · 보스 브레이크 시에만
  if (opts.bossBroken) return true;
  if (!state.daily.ultFirstShown) { state.daily.ultFirstShown = true; saveState(); return true; }
  return false;
}
function playCinematic(opts) {
  return new Promise(resolve => {
    const root = $('#ult-root');
    if (!root) { resolve(false); return; }
    const full = shouldPlayFullscreen(opts);
    const kindTag = opts.kind === 'beast' ? '신수 강림' : '궁합 필살기';
    if (!full) {
      root.innerHTML = '<div class="ult quick"><div class="quick-bar"><div class="qb1">' + esc(opts.collab ? (opts.tag || '🌌 이세계 콜라보') : kindTag) + '</div><div class="qb2">' + esc(opts.title) + '</div><div class="qb3">' + esc(opts.sub || '') + '</div></div></div>';
      root.classList.remove('hidden');
      let done = false;
      const finish = () => { if (done) return; done = true; root.classList.add('hidden'); root.innerHTML = ''; root.onclick = null; resolve(false); };
      const t = setTimeout(finish, T(640));
      root.onclick = () => { clearTimeout(t); finish(); };
      return;
    }
    const fx = opts.fx || 'gold';
    const fxColors = { gold: '#ffd27a', fire: '#ff8a4d', ice: '#7fd6ff', dark: '#b07cff', cosmic: '#c49bff', laser: '#66e0ff', sonic: '#b6ff5c', code: '#7fe0ff', alchemy: '#ffd76b', rainbow: '#ffb0e8', beast: '#7fd0ff', wind: '#a8f0c0', water: '#7fd0ff' };
    const col = fxColors[fx] || '#ffd27a';
    let cutHTML = '';
    if (opts.kind === 'beast' && opts.beast) {
      const b = opts.beast;
      if (b.img) cutHTML = '<div class="ult-cut"><div class="uc-img"><img src="' + b.img + '" alt="' + esc(b.name) + '"></div><div class="uc-slash"></div></div>';
      else cutHTML = '<div class="ult-cut"><div class="uc-img sigil" style="--uc:' + (b.color || '#356') + '">' + esc(b.glyph || '獸') + '</div><div class="uc-slash"></div></div>';
    } else {
      const C = CHARS[opts.actorCid];
      if (C) {
        if (C.img) cutHTML = '<div class="ult-cut"><div class="uc-img"><img src="' + C.img + '" alt="' + esc(C.name) + '"></div><div class="uc-slash"></div></div>';
        else cutHTML = '<div class="ult-cut"><div class="uc-img sigil" style="--uc:' + (C.color || '#567') + '">' + esc(C.glyph || '') + '</div><div class="uc-slash"></div></div>';
      }
    }
    const videoHTML = opts.video ? '<video class="ult-video" id="ult-play-video" src="assets/video/ultimate.mp4" playsinline autoplay></video>' : '';
    const badge = opts.collab ? '<span class="u-badge collab">' + esc(opts.tag || '🌌 이세계 콜라보') + '</span>' : '<span class="u-badge">' + esc(kindTag) + '</span>';
    root.innerHTML = '<div class="ult" style="--uc:' + col + '">' + videoHTML +
      '<canvas class="ult-fx"></canvas><div class="ult-dark"></div>' + cutHTML +
      '<div class="ult-copy">' + badge + '<div class="u-sub">' + esc(opts.sub || '') + '</div><div class="u-title">' + esc(opts.title) + '</div>' + (opts.quote ? '<div class="u-quote">"' + esc(opts.quote) + '"</div>' : '') + '</div>' +
      '<div class="ult-skip">탭하여 스킵 ▸</div></div>';
    root.classList.remove('hidden');
    AudioSys.sfx(opts.kind === 'beast' ? 'beast' : 'ult');
    const v = root.querySelector('#ult-play-video');
    if (v) {
      try { v.currentTime = opts.videoStart || 0; v.volume = 0.85; if (state.settings.speed === 2) v.playbackRate = 1.35; } catch (e) { }
      const p = v.play();
      if (p && p.catch) p.catch(() => { try { v.muted = true; const p2 = v.play(); if (p2 && p2.catch) p2.catch(() => { }); } catch (e) { } });
    }
    const cv = root.querySelector('.ult-fx');
    let raf = 0, t0 = performance.now();
    const W = cv.width = root.clientWidth || 480, H = cv.height = root.clientHeight || 840;
    const ctx = cv.getContext('2d');
    const parts = [];
    for (let i = 0; i < 46; i++) parts.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * 4, vy: -1 - Math.random() * 4.5, r: 1 + Math.random() * 3, a: .3 + Math.random() * .6 });
    const loop = (now) => {
      const el = (now - t0) / 1000;
      ctx.clearRect(0, 0, W, H);
      const cx = W * .5, cy = H * .42;
      const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, W * .8);
      g.addColorStop(0, col + '55'); g.addColorStop(1, 'transparent');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(el * .6);
      ctx.strokeStyle = col + '33'; ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -W); ctx.stroke(); }
      ctx.restore();
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy;
        if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
        ctx.fillStyle = col; ctx.globalAlpha = p.a;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.3); ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    let done = false;
    const finish = () => {
      if (done) return; done = true;
      cancelAnimationFrame(raf); clearTimeout(timer);
      try { if (v) v.pause(); } catch (e) { }
      root.classList.add('hidden'); root.innerHTML = ''; root.onclick = null;
      resolve(true);
    };
    const dur = opts.video ? T(opts.videoDur || 6000) : (state.settings.speed === 2 ? 3600 : 5200);
    const timer = setTimeout(finish, dur);
    root.onclick = finish;
    if (v) { v.addEventListener('ended', finish); }
  });
}

/* =====================================================================
   전투 UI 렌더링
   ===================================================================== */
function enemyEmblemStyle(e) { return 'style="--ec:' + (e.color || '#8a9ab0') + '"'; }
function enemyCardHTML(e) {
  const isTarget = B.target === e.idx;
  const cls = ['enemy-card', e.isBoss ? 'boss' : e.isElite ? 'elite' : '', e.alive ? '' : 'dead', isTarget && e.alive ? 'target' : '', e.broken ? 'broken' : '', e.telegraph ? 'telegraph' : ''].join(' ');
  const elm = ELEMENTS[e.weak] || ELEMENTS.light;
  const art = e.art ? '<img src="' + e.art + '" alt="">' : '<div class="ec-emblem">' + esc(e.glyph) + '</div>';
  let shieldHTML = '';
  if (e.shieldMax > 0) {
    const pips = [];
    for (let i = 0; i < e.shieldMax; i++) pips.push('<span class="sh-pip' + (i < e.shield ? ' on' : '') + '"></span>');
    shieldHTML = '<div class="ec-shield" data-el="' + e.weak + '">' + (e.broken ? '<span class="sh-pip"></span><span class="sh-weak" style="color:' + elm.color + ';border-color:' + elm.color + '">브레이크!</span>' : pips.join('') + '<span class="sh-weak" style="color:' + elm.color + ';border-color:' + elm.color + '">약점 ' + elm.glyph + '</span>') + '</div>';
  }
  const hpPct = Math.max(0, Math.round(e.hp / e.maxhp * 100));
  return '<div class="' + cls + '" data-act="b-target" data-idx="' + e.idx + '" ' + enemyEmblemStyle(e) + '>' +
    (e.isBoss ? '<span class="ec-tag">BOSS</span>' : e.isElite ? '<span class="ec-tag">ELITE</span>' : '') +
    (e.broken ? '<span class="ec-break-tag">BREAK</span>' : '') +
    '<div class="ec-art">' + art + '</div>' +
    '<div class="ec-name">' + esc(e.name) + '</div>' +
    '<div class="ec-hp"><i style="width:' + hpPct + '%"></i></div>' +
    '<div class="ec-hptxt">' + fmt(e.hp) + ' / ' + fmt(e.maxhp) + '</div>' +
    shieldHTML +
    '<div class="ec-status">' + (e.telegraph ? '<span class="status-ic bad" style="background:#ff5d73;color:#fff;font-weight:900">⚠️ ' + (e.telegraph === 'aoe' ? '전체 강타' : '강공격') + ' 준비!</span>' : '') + statusIcons(e) + '</div>' +
    '</div>';
}
function turnIconHTML(a) {
  if (a.side === 'p') {
    const p = B.party[a.idx];
    return '<div class="turn-ic' + (a === B.queue[B.qi] ? ' now' : '') + '">' + (p.img ? '<img src="' + p.img + '">' : '<span>' + esc(p.glyph) + '</span>') + '</div>';
  }
  const e = B.enemies[a.idx];
  return '<div class="turn-ic enemy' + (a === B.queue[B.qi] ? ' now' : '') + '"><span>' + esc(e.glyph || '?') + '</span></div>';
}
function partyCardHTML(p) {
  const C = CHARS[p.cid];
  const cls = ['p-card', 'g' + C.grade, p.row, B.waiting === p && !B.over ? 'active' : '', p.alive ? '' : 'dead', bondCostumeOn() ? 'bond4' : ''].join(' ');
  const hpPct = Math.max(0, Math.round(p.hp / p.maxhp * 100));
  const mpPct = p.maxmp ? Math.max(0, Math.round(p.mp / p.maxmp * 100)) : 0;
  const art = p.img ? '<img src="' + p.img + '" alt="">' : '<div class="sig">' + esc(p.glyph) + '</div>';
  return '<div class="' + cls + '" data-pidx="' + p.idx + '">' +
    '<div class="pc-photo">' + art + '<span class="pc-rowtag">' + (p.row === 'front' ? '전열' : '후열') + '</span>' + (p.merc ? '<span class="pc-rowtag" style="left:auto;right:2px;background:rgba(255,93,108,.9);color:#fff">🔥</span>' : '') + '</div>' +
    '<div class="pc-body"><div class="pc-name">' + esc(p.name) + '</div>' +
    '<div class="pc-bar hp' + (p.hp / p.maxhp < 0.35 ? ' low' : '') + '"><i style="width:' + hpPct + '%"></i></div>' +
    '<div class="pc-bar mp"><i style="width:' + mpPct + '%"></i></div>' +
    '<div class="pc-num">' + fmt(p.hp) + ' / ' + fmt(p.maxhp) + ' · 기력 ' + p.mp + '</div>' +
    '<div class="pc-status">' + statusIcons(p) + '</div></div></div>';
}
function cmdPanelHTML() {
  if (!B || B.over) return '';
  if (!B.waiting) return '<div class="cmd-auto-note">⏳ 턴 진행 중…</div>';
  const p = B.waiting;
  if (state.settings.auto) return '<div class="cmd-auto-note">⚡ <b>AUTO</b> 전투 중 — ' + esc(p.name) + '의 턴</div>';
  const C = CHARS[p.cid];
  const who = '<div class="cmd-who">' + esc(p.name) + '의 턴 <small>기력 ' + p.mp + '/' + p.maxmp + ' · ' + (p.row === 'front' ? '전열' : '후열') + '</small></div>';
  if (!B.menu) {
    const canBeast = beastUsable();
    return who + '<div class="cmd-grid">' +
      '<button class="cmd-btn" data-act="b-basic"><span class="ci">⚔</span>일반 타격</button>' +
      '<button class="cmd-btn" data-act="b-gather"><span class="ci">🧘</span>내공 모으기</button>' +
      '<button class="cmd-btn" data-act="b-menu" data-menu="skill"><span class="ci">📜</span>무공</button>' +
      '<button class="cmd-btn hot" data-act="b-menu" data-menu="combo"><span class="ci">🔗</span>궁합 ' + (B.combo >= 100 ? '<b style="color:#fff">ON</b>' : '') + '</button>' +
      '<button class="cmd-btn" data-act="b-menu" data-menu="item"><span class="ci">🧪</span>약 사용</button>' +
      '<button class="cmd-btn beast" data-act="b-beast" ' + (canBeast ? '' : 'disabled') + '><span class="ci">🐉</span>신수 강림</button>' +
      '<button class="cmd-btn" data-act="b-menu" data-menu="guard"><span class="ci">💠</span>대상: ' + esc((pickTargetEnemy() || {}).name || '-') + '</button>' +
      '</div>';
  }
  if (B.menu === 'skill') {
    let html = who + '<div class="cmd-sub">';
    C.skills.forEach((sk, i) => {
      const unlocked = skillUnlocked(p.cid, i);
      const cost = skillCost(p, sk);
      if (!unlocked) {
        html += '<button class="cmd-list-btn" disabled><span class="cl-tag">비급</span><div class="cl-info"><div class="cl-name">' + esc(sk.name) + ' <span class="muted" style="font-size:9px">— ' + esc(BOOKS[p.cid] ? BOOKS[p.cid].name + ' 필요' : '비급 필요') + '</span></div><div class="cl-desc">' + esc(sk.desc) + '</div></div></button>';
      } else {
        html += '<button class="cmd-list-btn" data-act="b-skill" data-i="' + i + '" ' + (p.mp < cost ? 'disabled' : '') + '><span class="cl-tag">무공</span><div class="cl-info"><div class="cl-name">' + esc(sk.name) + '</div><div class="cl-desc">' + esc(sk.desc) + '</div></div><span class="cl-cost">기력 ' + cost + '</span></button>';
      }
    });
    html += '</div><button class="cmd-back" data-act="b-menu" data-menu="back">‹ 뒤로</button>';
    return html;
  }
  if (B.menu === 'combo') {
    let html = who + '<div class="cmd-sub">';
    const burst = bestBondBurst();
    const burstOK = comboUsable({ generic: true }).ok;
    const burstName = burst ? burst.name : '인연 폭발';
    html += '<button class="cmd-list-btn combo' + (burst && burst.collab ? ' collab' : '') + '" data-act="b-bond-burst" ' + (burstOK && burst ? '' : 'disabled') + '>' +
      '<span class="cl-tag">💥 인연 폭발</span><div class="cl-info"><div class="cl-name">인연 폭발 — ' + esc(burstName) + (burst && burst.generic ? ' <span class="muted" style="font-size:9px">(일반 180%)</span>' : ' <span class="muted" style="font-size:9px">(궁합 쌍 280%)</span>') + '</div><div class="cl-desc">' + (burst ? esc(burst.desc) : '게이지 100%가 되면 발동 가능') + '</div></div></button>';
    COMBOS.forEach(cb => {
      if (cb.generic) return;
      const chk = comboUsable(cb);
      const names = cb.req.map(cid => CHARS[cid].name).join(' + ') + (cb.need5 ? ' (+5인)' : '');
      html += '<button class="cmd-list-btn combo' + (cb.collab ? ' collab' : '') + '" data-act="b-combo" data-id="' + cb.id + '" ' + (chk.ok ? '' : 'disabled') + '>' +
        '<span class="cl-tag">' + (cb.collab ? '🌌 콜라보' : '궁합') + '</span><div class="cl-info"><div class="cl-name">' + esc(cb.name) + (cb.collab ? ' <span class="collab-badge">SPECIAL COLLAB</span>' : '') + '</div><div class="cl-desc">' + esc(names) + ' · ' + esc(cb.desc) + (chk.ok ? '' : ' <b class="red">(' + esc(chk.why) + ')</b>') + '</div></div><span class="cl-cost">기력 ' + cb.mp + '</span></button>';
    });
    html += '</div><button class="cmd-back" data-act="b-menu" data-menu="back">‹ 뒤로</button>';
    return html;
  }
  if (B.menu === 'item') {
    let html = who + '<div class="cmd-sub">';
    let any = false;
    POTIONS.forEach(P => {
      const n = state.items[P.id] || 0; if (n <= 0) return; any = true;
      html += '<button class="cmd-list-btn" data-act="b-item" data-id="' + P.id + '"><span class="cl-tag">' + GRADES[P.grade].name + '</span><div class="cl-info"><div class="cl-name">' + esc(P.name) + ' <span class="muted" style="font-size:9px">×' + n + '</span></div><div class="cl-desc">' + esc(P.desc) + '</div></div></button>';
    });
    if (!any) html += '<div class="muted" style="font-size:11px;padding:8px 4px">보유한 치료약이 없습니다. 상점에서 구매하세요.</div>';
    html += '</div><button class="cmd-back" data-act="b-menu" data-menu="back">‹ 뒤로</button>';
    return html;
  }
  if (B.menu === 'guard') {
    let html = who + '<div class="cmd-sub">';
    B.enemies.forEach(e => {
      if (!e.alive) return;
      html += '<button class="cmd-list-btn' + (B.target === e.idx ? ' collab' : '') + '" data-act="b-target-pick" data-idx="' + e.idx + '"><span class="cl-tag">' + (B.target === e.idx ? '선택됨' : '대상') + '</span><div class="cl-info"><div class="cl-name">' + esc(e.name) + '</div><div class="cl-desc">HP ' + fmt(e.hp) + ' / ' + fmt(e.maxhp) + (e.shieldMax ? ' · 실드 ' + e.shield + '/' + e.shieldMax : '') + (e.broken ? ' · 브레이크(피해 2배)' : '') + '</div></div></button>';
    });
    html += '</div><button class="cmd-back" data-act="b-menu" data-menu="back">‹ 뒤로</button>';
    return html;
  }
  return who;
}

function defeatDiagnosis() {
  if (!B) return '';
  const frontDead = B.party.filter(p => p.row === 'front' && !p.alive).length;
  const totalMax = B.enemies.reduce((s, e) => s + e.maxhp, 0) || 1;
  const hpLeftPct = Math.round(B.enemies.reduce((s, e) => s + Math.max(0, e.hp), 0) / totalMax * 100);
  const hasShieldMob = B.enemies.some(e => e.shieldMax > 0);
  const shieldLeft = B.enemies.some(e => e.alive && e.shield > 0 && !e.broken);
  let cause, fix;
  if (frontDead >= 2 && B.round <= 4) {
    cause = '전열 붕괴 — 전열 2명이 초반에 무너졌습니다';
    fix = '진법을 「철벽진」으로 바꾸고 방어구 강화·치료약·단비(절대 방어)를 전열에 배치하세요';
  } else if (hasShieldMob && !B.breaks && shieldLeft) {
    cause = '브레이크 실패 — 약점 격파 실드를 깨지 못했습니다';
    fix = '적 약점 속성(화·빙·수·풍·광·암) 무공/동료로 실드를 깨 1턴 기절 + 피해 2배를 노리세요';
  } else if (hpLeftPct >= 55) {
    cause = '무기 공격력 부족 — 적 체력이 ' + hpLeftPct + '% 남았습니다';
    fix = '무기 소환·강화(+10)와 승급환 경지 돌파, 인연 게이지 100% 「인연 폭발」을 활용하세요';
  } else if (!B.combosUsed && B.round >= 3) {
    cause = '궁합 부족 — 「인연 폭발」을 한 번도 쓰지 못했습니다';
    fix = '궁합 쌍(예: 을솔×단비)을 함께 편성하고 게이지 100%에서 궁합 버튼을 누르세요';
  } else {
    cause = '종합 전투력 부족 — 적 체력 ' + hpLeftPct + '%까지 몰았습니다';
    fix = '동료·장비 3슬롯 소환, 방어구·장신구 강화, 수호신수 ★돌파, 더 높은 등급 동료로 교체하세요';
  }
  return '💡 패배 진단: ' + cause + ' → 해결: ' + fix;
}

function resultHTML() {
  if (B.isPvp && B.result === 'win' && B.rewards) {
    const rw = B.rewards;
    const notes = (rw.notes || []).map(n => '<div style="font-size:10.5px;color:#ffe1a1;margin-top:3px;font-weight:800;text-align:left">• ' + esc(n) + '</div>').join('');
    const lv = (rw.lvUps || []).length ? '<div class="br-lvups">⬆ 레벨 업! ' + rw.lvUps.map(esc).join(' / ') + '</div>' : '';
    return '<div class="b-result win">' +
      '<div class="br-title">⚔️ ' + esc(rw.title) + '</div>' +
      '<div class="br-sub">' + esc(rw.stageLabel) + ' · ' + fmt(state.pvpPoints) + 'P</div>' +
      '<div class="br-stars">★★★</div>' +
      '<div class="br-panel">' +
      '<div class="br-row"><span>비무 랭킹 포인트</span><b>' + fmt(state.pvpPoints) + 'P</b></div>' +
      '<div class="br-row"><span>천부옥</span><b>+' + fmt(rw.coins) + '</b></div>' +
      '<div class="br-row"><span>강화석</span><b>+' + fmt(rw.stones) + '</b></div>' +
      '<div class="br-row"><span>골드</span><b>+' + fmt(rw.gold) + '</b></div>' +
      notes + lv + '</div>' +
      '<div class="br-btns"><button class="btn btn-gold btn-lg" data-act="b-retry">↻ 재도전</button>' +
      '<div class="row"><button class="btn btn-teal" style="flex:1" data-act="b-to-rank">🏆 랭킹으로</button></div></div></div>';
  }
  const rw = B.rewards;
  const r = B.result;
  if (r === 'win' && rw) {
    const stars = '★'.repeat(rw.stars) + '☆'.repeat(3 - rw.stars);
    const dropPills = [];
    (rw.items || []).forEach(it => dropPills.push('<span class="pill gold">' + esc(it.name) + ' ×' + it.n + '</span>'));
    if (rw.frags) dropPills.push('<span class="pill purple">🪞 거울 파편 +' + rw.frags + ' (' + mirrorFrags() + '/40)</span>');
    const notes = (rw.notes || []).map(n => '<div style="font-size:10.5px;color:#ffe1a1;margin-top:3px;font-weight:800">• ' + esc(n) + '</div>').join('');
    const lv = (rw.lvUps || []).length ? '<div class="br-lvups">⬆ 레벨 업! ' + rw.lvUps.map(esc).join(' / ') + '</div>' : '';
    const nextStage = B.isTower ? null : STAGES[STAGES.indexOf(B.stage) + 1];
    const nextUnlocked = B.isTower ? true : (nextStage && (!nextStage.hardZone || true));
    const towerCleared = B.isTower ? B.towerFloor : 0;
    const firstClear = !!rw.first && !B.isTower && !B.isPvp;
    const cine = firstClear && BOSS_CINEMATICS && BOSS_CINEMATICS[B.stage.id] ? BOSS_CINEMATICS[B.stage.id] : null;
    const storyOK = firstClear && STORY && STORY[B.stage.id] && !(state.storySeen && state.storySeen[B.stage.id]);
    const cineHTML = cine ? ('<div class="br-cine"><video class="br-cine-vid" src="assets/video/ultimate.mp4" muted autoplay loop playsinline></video><div class="br-cine-copy"><div class="br-cine-title">' + esc(cine.title) + '</div><div class="br-cine-sub">' + esc(cine.sub) + '</div><div class="br-cine-quote">"' + esc(cine.quote) + '"</div></div></div>') : '';
    const storyHTML = storyOK ? storyPanelHTML(B.stage.id) : '';
    const anHTML = (!B.isPvp) ? ('<div class="an-box"><button class="an-toggle' + (state.settings.autoNext ? ' on' : '') + '" data-act="b-autonext">🔁 자동 다음 스테이지(연속 진행) : ' + (state.settings.autoNext ? 'ON' : 'OFF') + '</button><div class="an-count" id="an-count"></div></div>') : '';
    return '<div class="b-result win">' +
      '<div class="br-title">' + esc(rw.title || '승리!') + '</div>' +
      '<div class="br-sub">' + esc(rw.stageLabel) + '</div>' +
      '<div class="br-stars">' + stars + '</div>' +
      cineHTML + storyHTML +
      '<div class="br-panel">' +
      '<div class="br-row"><span>경험치</span><b>+' + fmt(rw.exp) + ' (파티 전원)</b></div>' +
      '<div class="br-row"><span>골드</span><b>+' + fmt(rw.gold) + '</b></div>' +
      '<div class="br-row"><span>천부옥 (뽑기 코인)</span><b>+' + fmt(rw.coins) + '</b></div>' +
      '<div class="br-row"><span>강화석</span><b>+' + fmt(rw.stones) + '</b></div>' +
      (dropPills.length ? '<div class="br-drops">' + dropPills.join('') + '</div>' : '') +
      notes + lv +
      '</div>' +
      anHTML +
      '<div class="br-btns">' +
      (B.isTower
        ? '<button class="btn btn-gold btn-lg" data-act="b-tower-next">▶ 천마탑 ' + (towerCleared + 1) + '층 도전</button>'
        : '<button class="btn btn-gold btn-lg" data-act="b-retry">↻ 계속 파밍 (재도전)</button>') +
      '<div class="row">' +
      (B.isTower
        ? '<button class="btn btn-ghost" style="flex:1" data-act="b-to-tower">천마탑으로</button>'
        : (nextStage ? '<button class="btn btn-teal" style="flex:1" data-act="b-next" data-next="' + nextStage.id + '">다음 스테이지 ›</button>' : '') + '<button class="btn btn-ghost" style="flex:1" data-act="b-to-stage">출격 화면</button>') +
      '</div></div></div>';
  }
  if (r === 'lose') {
    const eligible = !B.isPvp && (B.hard || B.stage.type === 'boss');
    const used = state.daily.revives || 0;
    const canRevive = eligible && used < 2;
    const reviveBtn = canRevive
      ? '<button class="btn btn-red btn-lg" data-act="b-revive">📺 유튜브 15초 보고 체력 50%로 부활 이어하기 (오늘 ' + (2 - used) + '/2)</button>'
      : '';
    const fc = (!B.isTower && !B.isPvp) ? failCount(B.stage.id) : 0;
    const failNote = fc > 0 ? '<div class="sd-limit" style="margin:8px 0 0;' + (fc >= 3 ? 'border-color:rgba(245,198,107,.55);color:#ffe9bd' : '') + '">🛠 실패 보정 ' + Math.min(fc, 3) + '/3' + (fc >= 3 ? ' — 다음 도전: 🪞 거울 파편 확정 + 적 체력 -5% 완화 선택!' : ' (3패 시 다음 도전 파편 확정 + 적 체력 -5% 완화)') + '</div>' : '';
    return '<div class="b-result lose">' +
      '<div class="br-title">패배…</div>' +
      '<div class="br-sub">' + (B.isPvp ? '강호 비무대회 — ' + esc(B.pvp.snapshot.nickname) + '의 수비 덱에 패했습니다. (비무 포인트 -' + PVP_REWARD.lose + ')' : esc(B.stage.id + ' 「' + B.stage.name + '」 — 파티가 전멸했습니다.')) + '</div>' +
      '<div class="defeat-diag">' + esc(defeatDiagnosis()) + '</div>' +
      reviveBtn + failNote +
      '<div class="br-guide"><b>전투력이 부족합니다!</b>엘리트 몹 재도전이나 [📺 유튜브 15초 보고 코인 받기]로 소환(뽑기)을 진행해 보세요! 장비 3슬롯(무기·방어구·장신구) 강화와 경지 돌파, 신수 강림도 큰 힘이 됩니다.' +
      '<div class="gbtns">' +
      '<button class="btn btn-sm btn-gold" data-act="b-goto-gacha">✨ 소환 화면 바로가기</button>' +
      '<button class="btn btn-sm btn-red" data-act="b-yt-result">📺 유튜브 15초 보고 코인 받기</button>' +
      '<button class="btn btn-sm btn-ghost" data-act="b-goto-grow">🛡 파티 강화</button>' +
      '</div></div>' +
      '<div class="br-btns"><div class="row">' +
      '<button class="btn btn-gold" style="flex:1" data-act="b-retry">↻ 다시 도전</button>' +
      '<button class="btn btn-ghost" style="flex:1" data-act="b-to-stage">출격 화면으로</button>' +
      '</div></div></div>';
  }
  return '';
}

function shellHTML() {
  return '<div class="b-top"><div class="bt-title"><b></b><small></small></div><div class="bt-btns"></div></div>' +
    '<div class="b-arena"><canvas id="bfx-canvas" aria-label="2D 전투 전장"></canvas>' +
      '<div class="fx-layer"></div>' +
      '<div class="enemy-row"></div>' +
      '<div class="stage-tags"></div>' +
    '</div>' +
    '<div class="b-mid"><div class="turn-strip"></div><div class="gauge-row"></div><div class="b-log"></div></div>' +
    '<div class="b-bottom"><div class="b-party"></div><div class="b-cmd"></div></div>' +
    '<div class="b-result-host"></div>';
}
function updateTop() {
  const root = $('#battle-root');
  const vm = state.settings.videoMode;
  const vmLabel = vm === 'on' ? 'ON' : vm === 'smart' ? '스마트' : 'OFF';
  const cap = B.isPvp ? '⚔️ 강호 비무대회 — ' + B.pvp.snapshot.nickname + '의 수비 덱' : ((B.stage.towerFloor ? '천마탑 ' + B.stage.towerFloor + '층' : B.stage.id + ' ' + (B.stage.type === 'boss' ? '[BOSS] ' : B.stage.type === 'elite' ? '[ELITE] ' : '')) + B.stage.name);
  root.querySelector('.bt-title b').textContent = cap;
  root.querySelector('.bt-title small').textContent = B.round + '라운드 · ' + (B.isTower && B.stage.gimmick ? B.stage.gimmick.name + ' · ' : '') + '턴 ' + Math.min(B.qi + 1, Math.max(1, B.queue.length)) + '/' + Math.max(1, B.queue.length);
  root.querySelector('.bt-btns').innerHTML =
    '<button class="bt-btn' + (state.settings.speed === 2 ? ' on' : '') + '" data-act="b-speed">' + (state.settings.speed === 2 ? '⏩ ' : '') + state.settings.speed + 'x</button>' +
    '<button class="bt-btn' + (state.settings.auto ? ' on' : '') + '" data-act="b-auto">AUTO</button>' +
    '<button class="bt-btn' + (state.settings.videoMode !== 'off' ? ' on' : '') + '" data-act="b-video">🎬 ' + vmLabel + '</button>' +
    '<button class="bt-btn' + (state.settings.autoNext ? ' on' : '') + '" data-act="b-autonext">🔁 연속</button>' +
    '<button class="bt-btn" data-act="sound-menu" aria-label="소리 설정">' + (typeof soundModeInfo === 'function' ? soundModeInfo().icon : '🔊') + '</button>' +
    '<button class="bt-btn danger" data-act="b-flee">도망</button>';
}
function updateAnchors() {
  const root = $('#battle-root'); const row = root.querySelector('.enemy-row');
  if (!row) return;
  const S = (window.BFX && BFX.active) ? BFX.S : null;
  row.innerHTML = B.enemies.map(e => {
    const cls = ['enemy-card', e.isBoss ? 'boss' : e.isElite ? 'elite' : '', e.alive ? '' : 'dead', B.target === e.idx && e.alive ? 'target' : '', e.broken ? 'broken' : '', e.telegraph ? 'telegraph' : ''].join(' ');
    let st = '';
    if (S && S.units) { const u = S.units.find(x => x.key === 'e' + e.idx); if (u) st = 'left:' + Math.round(u.hx - u.w * 0.52) + 'px;top:' + Math.round(u.hy - u.h * 1.05) + 'px;width:' + Math.round(u.w) + 'px;height:' + Math.round(u.h * 1.05) + 'px'; }
    return '<div class="' + cls + '" data-act="b-target" data-idx="' + e.idx + '" style="' + st + '"></div>';
  }).join('');
}
function updateMid() {
  const root = $('#battle-root');
  const queueView = B.queue.slice(B.qi, B.qi + 10);
  const ts = root.querySelector('.turn-strip'); if (ts) ts.innerHTML = '<span class="tl">턴 순서</span>' + queueView.map(turnIconHTML).join('');
  const gaugeBeastName = (B.guardian && beastById(B.guardian)) ? beastById(B.guardian).name : '신수 없음';
  const gr = root.querySelector('.gauge-row'); if (gr) gr.innerHTML =
    '<div class="gauge combo' + (B.combo >= 100 ? ' full' : '') + '" data-act="b-menu" data-menu="combo"><div class="g-fill" style="width:' + B.combo + '%"></div><span>💞 인연 게이지' + (B.combo >= 100 ? ' — 인연 폭발!' : '') + '</span><span class="g-r">' + B.combo + '%</span></div>' +
    '<div class="gauge beast' + (B.beast >= 100 ? ' full' : '') + '" data-act="b-beast" data-kb="1"><div class="g-fill" style="width:' + B.beast + '%"></div><span>🐉 ' + esc(gaugeBeastName) + '</span><span class="g-r">' + B.beast + '%</span></div>';
  const lg = root.querySelector('.b-log'); if (lg) lg.innerHTML = '<div><b>' + esc(B.log[B.log.length - 1] || '') + '</b></div>' + (B.log.length > 1 ? '<div class="muted">' + esc(B.log[B.log.length - 2]) + '</div>' : '');
}
function updateParty() {
  const root = $('#battle-root'); const pp = root.querySelector('.b-party'); if (pp) pp.innerHTML = B.party.map(partyCardHTML).join('');
}
function updateCmd() {
  const root = $('#battle-root'); const cm = root.querySelector('.b-cmd'); if (cm) cm.innerHTML = cmdPanelHTML();
}
function updateTags() {
  const root = $('#battle-root'); const tg = root.querySelector('.stage-tags'); if (!tg) return;
  tg.innerHTML = (B.assistActive ? '<div class="assist-tag">🛠 실패 보정: 적 체력 -5% · 거울 파편 확정</div>' : '') +
    (B.sd && B.round <= 2 ? '<div class="sd-bubble">💭 "' + esc(B.sd) + '"</div>' : '');
}
function updateResult(force) {
  const root = $('#battle-root'); const host = root.querySelector('.b-result-host'); if (!host) return;
  const key = B.over ? (B.result + ':' + (B.rewards ? 'rw' : 'nr') + ':' + B.round) : '';
  if (!force && host.dataset.key === key) return;
  host.dataset.key = key;
  if (!B.over) { host.innerHTML = ''; B.story = null; clearStoryTimer(); return; }
  host.innerHTML = resultHTML();
  if (B.over && B.result === 'win') setupResultExtras();
}

function renderBattle() {
  const root = $('#battle-root');
  if (!root) return;
  if (!B) { root.classList.add('hidden'); root.innerHTML = ''; root.dataset.uid = ''; if (window.BFX) BFX.destroy(); battleMode(false); return; }
  root.classList.remove('hidden');
  battleMode(true);
  const uid = String(B._uid || 1);
  if (root.dataset.uid !== uid) {
    root.dataset.uid = uid;
    root.dataset.resultKey = '';
    root.innerHTML = shellHTML();
    const cv = root.querySelector('#bfx-canvas');
    if (window.BFX) {
      BFX.init(cv);
      BFX.setScene(sceneTheme());
      BFX.sync(B);
    }
  }
  if (window.BFX && BFX.active) { BFX.sync(B); BFX.resize(); }
  updateTop(); updateAnchors(); updateMid(); updateTags(); updateParty(); updateCmd(); updateResult();
}


/* =====================================================================
   v3: 승리 스토리 컷신 패널 · 보스 시네마틱 · 자동 다음 스테이지(연속 진행)
   ===================================================================== */
function storyLineInfo(line) {
  const heroCid = protagonistCid(); const partnerCid = heroCid === 'eulsol' ? 'danbi' : 'eulsol';
  if (!line || line.w === 'narr') return { narr: true, name: '나레이션', img: '', color: '#cfdae7' };
  let cid = line.w;
  if (cid === 'hero') cid = heroCid; else if (cid === 'partner') cid = partnerCid;
  const C = CHARS[cid]; if (!C) return { name: line.w, img: '', color: '#ffe1a1' };
  let name = C.name;
  if (cid === heroCid && state.nickname) name = state.nickname + ' (' + C.name + ')';
  return { name: name, img: C.img || '', color: (GRADES[C.grade] || GRADES[0]).color, cid: cid };
}
function storyPanelHTML(stageId) {
  const lines = STORY[stageId]; if (!lines || !lines.length) return '';
  B.story = { id: stageId, lines: lines, i: 0, done: false };
  return '<div class="br-story" id="br-story"><div class="bs-row"><div class="bs-art" id="bs-art"></div><div class="bs-body"><div class="bs-tag">📖 K-신화 판타지극 — 메인 스토리</div><div class="bs-who" id="bs-who"></div><div class="bs-text" id="bs-text"></div><div class="bs-foot"><span class="bs-step" id="bs-step"></span><span class="bs-btns"><button class="bs-btn" data-act="story-next">다음 ▸</button><button class="bs-btn ghost" data-act="story-skip">스킵</button></span></div></div></div></div>';
}
function paintStoryLine() {
  if (!B || !B.story || B.story.done) return;
  const st = B.story; const line = st.lines[st.i]; if (!line) return;
  const info = storyLineInfo(line);
  const art = $('#bs-art'), who = $('#bs-who'), tx = $('#bs-text'), step = $('#bs-step');
  if (!tx) return;
  if (art) art.innerHTML = info.narr ? '<div class="bs-narr-ic">📜</div>' : (info.img ? '<img src="' + info.img + '" alt="">' : '<div class="bs-narr-ic">✦</div>');
  if (who) { who.textContent = info.narr ? '나레이션' : info.name; who.style.color = info.narr ? '#cfdae7' : info.color; }
  tx.textContent = line.t; tx.className = 'bs-text' + (info.narr ? ' narr' : '');
  if (step) step.textContent = (st.i + 1) + ' / ' + st.lines.length;
  const box = $('#br-story'); if (box) box.classList.toggle('narr', !!info.narr);
  tx.style.animation = 'none'; void tx.offsetWidth; tx.style.animation = '';
}
function clearStoryTimer() { if (B && B.storyTimer) { clearInterval(B.storyTimer); B.storyTimer = null; } }
function setupStoryPanel() {
  if (!B || !B.story) return;
  paintStoryLine();
  clearStoryTimer();
  B.storyTimer = setInterval(() => { if (!B || !B.story || B.story.done) { clearStoryTimer(); return; } storyNext(); }, 3600);
}
function storyNext() {
  if (!B || !B.story || B.story.done) return;
  B.story.i++;
  if (B.story.i >= B.story.lines.length) { storyDone(); return; }
  paintStoryLine();
}
function storySkip() { if (!B || !B.story) return; storyDone(); }
function storyDone() {
  if (!B || !B.story) return;
  const id = B.story.id; B.story.done = true;
  clearStoryTimer();
  state.storySeen = state.storySeen || {}; state.storySeen[id] = true; saveState();
  if (B && B.over && B.result === 'win' && state.settings.autoNext && !_anTimer) setupAutoNext();
  const box = $('#br-story'); if (!box) return;
  box.classList.add('done');
  const art = $('#bs-art'), who = $('#bs-who'), tx = $('#bs-text'), step = $('#bs-step'), btns = box.querySelector('.bs-btns');
  if (art) art.innerHTML = '<div class="bs-narr-ic">✦</div>';
  if (who) { who.textContent = '스토리 완료'; who.style.color = '#ffe9a8'; }
  if (tx) { tx.className = 'bs-text narr'; tx.textContent = '다음 이야기는 스테이지를 클리어하면 이어집니다.'; }
  if (step) step.textContent = '✔';
  if (btns) btns.innerHTML = '<span class="bs-done-tag">✔ 확인</span>';
}

function nextStageOf(battle) {
  if (!battle || battle.isPvp) return null;
  if (battle.isTower) return towerStage(battle.towerFloor + 1);
  const i = STAGES.indexOf(battle.stage);
  return i >= 0 ? (STAGES[i + 1] || null) : null;
}
function autoNextBlockReason(battle) {
  if (!battle || battle.result !== 'win') return '패배 — 자동 진행 정지';
  const next = nextStageOf(battle);
  if (!next) return battle.isTower ? '' : '마지막 스테이지 완료 — 자동 진행 정지';
  if (!battle.isTower) {
    if (next.ch !== battle.stage.ch) return '새 챕터 「' + chapterOf(next).title + '」 진입 — 자동 진행 정지';
    resetDailyIfNeeded();
    if (next.type === 'boss' && state.daily.bossUsed >= DAILY_LIMITS.boss) return '보스 일일 한도 소진 — 자동 진행 정지';
  }
  return '';
}
function clearAutoNext() { if (_anTimer) { clearInterval(_anTimer); _anTimer = null; } if (B && B._anTimer) B._anTimer = null; }
function setupAutoNext() {
  clearAutoNext();
  const box = $('#an-count'); if (!box) return;
  if (!state.settings.autoNext || !B || !B.over || B.result !== 'win') { box.textContent = ''; return; }
  if (B.story && !B.story.done) { box.textContent = '📖 스토리 컷신이 끝나면 자동 다음 스테이지가 시작됩니다…'; return; }
  const why = autoNextBlockReason(B);
  if (why) { box.textContent = '⏹ ' + why; return; }
  const next = nextStageOf(B);
  let left = 3;
  const label = next ? (B.isTower ? next.name : next.id + ' ' + next.name) : '';
  const show = () => { box.textContent = '▶ ' + (left > 0 ? left + '초 후 ' : '') + '「' + label + '」 자동 출격!'; };
  show();
  _anTimer = setInterval(() => {
    if (!B || !B.over || B.result !== 'win' || !state.settings.autoNext) { clearAutoNext(); return; }
    left--;
    if (left > 0) { show(); return; }
    clearAutoNext();
    const nx = nextStageOf(B);
    if (!nx) return;
    startBattle(nx);
  }, 1000);
}
function setupResultExtras() {
  if (!B) return;
  if (B.result === 'win') {
    if (B.story && !B.story.done) setupStoryPanel();
    setupAutoNext();
  }
}
