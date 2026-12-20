/* =====================================================================
   K-신화 판타지극 : 천부인 RPG — game.js
   타이틀 · 탭 UI · 모달 · 가챠 결과 · 유튜브 15초 · 오프라인 보상 · 액션
   ===================================================================== */
'use strict';

const UI = {
  tab: 'stage', stageSub: 'stage', chapter: 1, growSub: 'party', eqTab: 'weapon',
  shopSub: 'shop', codexTab: 'chars', gachaBanner: 'char', highlightStage: null,
  modal: null, yt: null, quest: null, titleRaf: 0, rankAxis: 'power'
};

/* ---------------- 공통 UI 조각 ---------------- */
function gradePill(g) { return '<span class="pill" style="color:' + GRADES[g].color + ';border-color:' + GRADES[g].color + '55;background:' + GRADES[g].color + '1a">' + GRADES[g].name + ' · ' + GRADES[g].tier + '</span>'; }
function charPhotoHTML(cid, cls) {
  const C = CHARS[cid];
  if (C.img) return '<img src="' + C.img + '" alt="' + esc(C.name) + '">';
  return '<div class="sig" style="color:' + (C.color || '#9aa7b8') + '">' + esc(C.glyph || C.name.charAt(0)) + '</div>';
}
function beastArtHTML(b, cls) {
  if (b.img) return '<img src="' + b.img + '" alt="' + esc(b.name) + '">';
  return '<div class="beast-sigil" style="--bc:' + b.color + '"><span style="font-size:' + (cls === 'sm' ? '22px' : '30px') + '">' + esc(b.glyph) + '</span></div>';
}
function itemGlyph(it) { return it.slot === 'weapon' ? '劍' : it.slot === 'armor' ? '甲' : '飾'; }
function beastBuffText(b, star, evo) {
  const sm = (1 + ((star || 1) - 1) * 0.15) * (BEAST_EVO[evo || 0] ? BEAST_EVO[evo || 0].buffMult : 1);
  const p = [];
  if (b.buff.atk) p.push('공격 +' + Math.round(b.buff.atk * sm) + '%');
  if (b.buff.def) p.push('방어 +' + Math.round(b.buff.def * sm) + '%');
  if (b.buff.hp) p.push('생명 +' + Math.round(b.buff.hp * sm) + '%');
  if (b.buff.spd) p.push('속도 +' + Math.round(b.buff.spd * sm) + '%');
  if (b.buff.mp) p.push('기력 +' + Math.round(b.buff.mp * sm) + '%');
  return p.join(' · ');
}
function beastActiveText(b) {
  const a = b.active; const p = [];
  if (a.power > 0) p.push((a.target === 'all' ? '전체 적' : '단일 적') + ' ' + Math.round(a.power * 100) + '% 피해');
  if (a.healPct) p.push('아군 HP ' + a.healPct + '% 회복');
  if (a.shieldPct) p.push('결계 ' + a.shieldPct + '%');
  if (a.buff) p.push({ atk: '공격', def: '방어', spd: '속도' }[a.buff.stat] + ' +' + a.buff.val + '%(' + a.buff.turns + '턴)');
  if (a.debuff) p.push({ atk: '적 공격', def: '적 방어', spd: '적 속도' }[a.debuff.stat] + ' ' + a.debuff.val + '%(' + a.debuff.turns + '턴)');
  if (a.burn) p.push('화상 ' + a.burn + '턴');
  if (a.mpRestore) p.push('아군 기력 +' + a.mpRestore);
  return p.join(' + ');
}

/* ---------------- 타이틀 ---------------- */
function showTitle() {
  const ts = $('#title-screen'), app = $('#app');
  ts.classList.remove('hidden'); app.classList.add('hidden');
  const saved = hasSave();
  $('#btn-title-continue').classList.toggle('hidden', !saved);
  $('#btn-title-reset').classList.toggle('hidden', !saved);
  $('#btn-title-new').classList.toggle('hidden', saved);
  startTitleFx();
}
function startTitleFx() {
  const cv = $('#title-fx'); if (!cv) return;
  cancelAnimationFrame(UI.titleRaf);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = cv.clientWidth || 420, H = cv.clientHeight || 800;
  cv.width = W * dpr; cv.height = H * dpr;
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
  const parts = [];
  for (let i = 0; i < 44; i++) parts.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .5, vy: -0.3 - Math.random() * 0.9, r: 0.8 + Math.random() * 2.2, a: .2 + Math.random() * .7, h: Math.random() < .3 ? 200 : 38 });
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(40, now - last); last = now;
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.x += p.vx + Math.sin((now + p.y * 10) / 1400) * 0.25; p.y += p.vy * (dt / 16);
      if (p.y < -8) { p.y = H + 8; p.x = Math.random() * W; }
      ctx.beginPath(); ctx.fillStyle = 'hsla(' + p.h + ',100%,70%,' + p.a + ')';
      ctx.shadowBlur = 10; ctx.shadowColor = 'hsla(' + p.h + ',100%,60%,.9)';
      ctx.arc(p.x, p.y, p.r, 0, 6.3); ctx.fill();
    }
    ctx.shadowBlur = 0;
    UI.titleRaf = requestAnimationFrame(loop);
  };
  UI.titleRaf = requestAnimationFrame(loop);
}
function enterGame(fresh) {
  cancelAnimationFrame(UI.titleRaf);
  if (state && !state.nickname) { state.nickname = RANK_DEFAULT_NAME; state.rankName = RANK_DEFAULT_NAME; }
  if (state && !state.userId) state.userId = makeUserId();
  if (state) enforceProtagonist(state);
  AudioSys.unlock();
  resetDailyIfNeeded();
  checkOfflineOnEnter();
  $('#title-screen').classList.add('hidden');
  $('#app').classList.remove('hidden');
  UI.tab = 'stage'; UI.stageSub = 'stage'; UI.chapter = 1; UI.highlightStage = null;
  AudioSys.play('main');
  render();
  if (state.offlinePending) setTimeout(openOfflinePopup, 380);
  if (fresh) setTimeout(() => toast('🎁 첫 10연차 동료 소환으로 5인 파티를 완성해 보세요! (우측 상단 목표 배너)', 'gold'), 900);
}

/* ---------------- 상단바 / 퀘스트바 ---------------- */
function renderTopbar() {
  $('#coin-val').textContent = fmt(state.coins);
  $('#gold-val').textContent = fmt(state.gold);
  $('#stone-val').textContent = fmt(state.stones);
  $('#tb-power').textContent = '전투력 ' + fmt(partyPower());
  const sb = $('#btn-sound');
  if (sb) {
    const m = soundModeInfo();
    sb.textContent = m.icon;
    sb.classList.toggle('on', m.id === 'both'); sb.classList.toggle('muted', m.id === 'none' || m.id === 'music_off');
    sb.title = '소리: ' + m.label; sb.setAttribute('aria-label', '소리 설정 — ' + m.label);
  }
}
function renderQuestbar() {
  const q = computeQuest(); UI.quest = q;
  $('#quest-text').textContent = q.text;
  $('#questbar').classList.remove('hidden');
  const setDot = (tab, on) => { const b = $('#nav .nav-btn[data-tab="' + tab + '"] .nav-dot'); if (b) b.classList.toggle('hidden', !on); };
  setDot('grow', ['points', 'realm', 'party'].includes(q.key));
  setDot('gacha', q.key === 'pull');
  setDot('shop', q.key === 'yt');
  setDot('stage', q.key === 'stage' || q.key === 'tower');
}

/* ---------------- 메인 렌더 ---------------- */
function render() {
  if (!state || !$('#app') || $('#app').classList.contains('hidden')) return;
  resetDailyIfNeeded();
  renderTopbar();
  renderQuestbar();
  $$('#nav .nav-btn').forEach(b => b.classList.toggle('on', b.dataset.tab === UI.tab));
  const view = $('#view'); const sc = view.scrollTop;
  if (UI.tab === 'stage') view.innerHTML = renderStageTab();
  else if (UI.tab === 'grow') view.innerHTML = renderGrowTab();
  else if (UI.tab === 'gacha') view.innerHTML = renderGachaTab();
  else if (UI.tab === 'rank') view.innerHTML = renderRankTab();
  else view.innerHTML = renderShopTab();
  view.scrollTop = sc;
}

/* =====================================================================
   출격 탭 (스테이지 + 천마탑)
   ===================================================================== */
function renderStageTab() {
  let html = '<div class="view-pad">';
  html += '<div class="seg"><button class="seg-btn ' + (UI.stageSub === 'stage' ? 'on' : '') + '" data-act="stage-sub" data-sub="stage">⚔ 스테이지</button><button class="seg-btn ' + (UI.stageSub === 'tower' ? 'on' : '') + '" data-act="stage-sub" data-sub="tower">🗼 천마탑 (무한)</button></div>';
  if (UI.stageSub === 'tower') return html + renderTowerHTML() + '</div>';

  if (!chapterUnlocked(UI.chapter)) UI.chapter = 1;
  html += '<div class="ch-scroll">' + CHAPTERS.map(c => {
    const unlocked = chapterUnlocked(c.n);
    return '<button class="ch-tab ' + (UI.chapter === c.n ? 'on' : '') + (unlocked ? '' : ' locked') + '" data-act="ch-select" data-ch="' + c.n + '">' + (unlocked ? '' : '🔒 ') + '제' + c.n + '장 ' + esc(c.title) + '</button>';
  }).join('') + '</div>';
  const ch = CHAPTERS.find(c => c.n === UI.chapter) || CHAPTERS[0];
  const stages = STAGES.filter(s => s.ch === ch.n);
  const clearedN = stages.filter(s => state.stages[s.id] && state.stages[s.id].cleared).length;
  const pct = Math.round(clearedN / stages.length * 100);
  html += '<div class="ch-hero" style="background-image:url(\'' + ch.bg + '\')"><div class="ch-hero-in">' +
    '<div class="ch-sub">' + esc(ch.sub) + '</div><h2>' + esc(ch.title) + '</h2><p>' + esc(ch.desc) + '</p>' +
    '<div class="ch-prog"><span>진행 ' + clearedN + '/' + stages.length + '</span><div class="bar"><i style="width:' + pct + '%"></i></div><span>' + pct + '%</span></div>' +
    '</div></div>';

  const eLeft = DAILY_LIMITS.elite - (state.daily.eliteUsed || 0);
  const bLeft = DAILY_LIMITS.boss - (state.daily.bossUsed || 0);
  html += '<div class="daily-row">' +
    '<div class="daily-chip ' + (eLeft <= 0 ? 'zero' : '') + '">⚔ 엘리트 보상 <span class="n">' + eLeft + '/' + DAILY_LIMITS.elite + '</span></div>' +
    '<div class="daily-chip ' + (bLeft <= 0 ? 'zero' : '') + '">👑 보스 보상 <span class="n">' + bLeft + '/' + DAILY_LIMITS.boss + '</span></div>' +
    '<button class="daily-chip" data-act="mirror-open">🪞 거울 파편 <span class="n">' + mirrorFrags() + '/40</span></button>' +
    '</div>';
  html += '<p class="daily-note">일일 한도는 매일 자정(KST)에 초기화 · 한도를 다 썼다면 🗼 천마탑(무제한)이나 📺 유튜브 15초 시청으로 이어서 성장하세요!</p>';

  const power = partyPower();
  const ns = nextUnclearedStage();
  html += '<div class="stage-path">' + stages.map((s, i) => {
    const st = state.stages[s.id]; const cleared = !!(st && st.cleared);
    const prev = i === 0 ? null : stages[i - 1];
    const unlocked = i === 0 ? true : !!(state.stages[prev.id] && state.stages[prev.id].cleared);
    const isNext = unlocked && !cleared && ns && ns.id === s.id;
    const stars = cleared ? '★'.repeat(st.stars || 1) + '☆'.repeat(3 - (st.stars || 1)) : '';
    const lim = s.type === 'elite' ? (eLeft <= 0 ? ' · 보상 한도 소진' : ' · 남은 보상 ' + eLeft + '/' + DAILY_LIMITS.elite) : s.type === 'boss' ? (bLeft <= 0 ? ' · 보상 한도 소진' : ' · 남은 보상 ' + bLeft + '/' + DAILY_LIMITS.boss) : '';
    const rw = [];
    if (s.type !== 'normal') rw.push('<span class="coin">천부옥 확정</span>');
    if (s.firstBook) rw.push('<span class="book">비급</span>');
    if (s.type === 'boss') rw.push('<span class="book">🪞 거울 파편 확정</span>');
    else if (s.type === 'elite') rw.push('<span>🪞 파편 35%</span>');
    if (failCount(s.id) >= 3) rw.push('<span class="book" style="color:#ffe9bd">🛠 실패 보정</span>');
    return '<button class="stage-node type-' + s.type + (cleared ? ' cleared' : '') + (isNext ? ' next' : '') + (unlocked ? '' : ' locked') + '" data-act="stage-open" data-id="' + s.id + '">' +
      '<span class="sn-dot">' + s.id + '</span>' +
      '<div class="sn-card">' +
        '<div class="sn-top"><span class="sn-id">' + s.id + '</span><span class="sn-type">' + TYPE_NAMES[s.type] + '</span>' + (s.hardZone ? '<span class="pill red" style="font-size:8.5px;padding:1px 5px">난이도 급상승</span>' : '') + '<span class="sn-stars">' + stars + '</span></div>' +
        '<div class="sn-name">' + (unlocked ? '' : '🔒 ') + esc(s.name) + '</div>' +
        '<div class="sn-meta"><span class="mp ' + (power < s.rec ? 'short' : '') + '">권장 전투력 ' + fmt(s.rec) + '</span>' + (cleared ? '<span class="mp">' + esc(lim) + '</span>' : '') + '</div>' +
        '<div class="sn-rw">' + rw.join('') + (cleared ? '<span>반복 파밍 가능</span>' : (unlocked ? '' : '<span class="sn-lock">이전 스테이지 클리어 필요</span>')) + '</div>' +
      '</div></button>';
  }).join('') + '</div>';
  return html + '</div>';
}

function renderTowerHTML() {
  const f = state.tower.floor || 1;
  const st = towerStage(f);
  const power = partyPower();
  const best = state.tower.best || 0;
  const cleared = state.tower.clears || 0;
  const g = st.gimmick;
  const rwPreview = ['천부옥 +' + (45 + 10 * f + (f % 5 === 0 ? 150 : 0)), '골드 +' + fmt(120 + 35 * f), '강화석 +' + (1 + Math.floor(f / 5)), '경험치 +' + (200 + 40 * f)];
  if (f % 5 === 0) { const pi = Math.min(5, Math.floor((f - 5) / 5)); rwPreview.push(PILLS[pi].name + ' ×1'); rwPreview.push('🪞 거울 조각'); }
  const enemiesHTML = st.enemies.map((k, i) => { const e = ENEMIES[k]; const tk = e.boss ? 'boss' : e.elite ? 'elite' : 'normal'; return '<div class="sd-enemy"><span class="ee" style="color:' + e.color + '">' + e.glyph + '</span><span class="en">' + esc(e.name) + '</span><span class="et">' + (tk === 'boss' ? 'BOSS' : tk === 'elite' ? 'ELITE' : TYPE_NAMES[tk]) + '</span></div>'; }).join('');
  return '<div class="ch-hero" style="background-image:url(\'assets/img/bg_taebaek.webp\')"><div class="ch-hero-in">' +
    '<div class="ch-sub">무한 등반 · 일일 제한 없음</div><h2>천마탑</h2><p>보스 3회·엘리트 8회 일일 한도를 다 써도 계속 도전할 수 있는 무한 시련의 탑. 층마다 기믹이 바뀌고 5층마다 보스·보상이 기다린다.</p>' +
    '<div class="ch-prog"><span>현재 ' + f + '층</span><div class="bar"><i style="width:' + Math.min(100, (f % 10) * 10) + '%"></i></div><span>최고 ' + best + '층</span></div></div></div>' +
    '<div class="tower-card" style="border-color:rgba(176,124,255,.45);background:linear-gradient(180deg,rgba(30,22,48,.8),rgba(14,20,30,.9));border-radius:16px;padding:11px;margin-top:9px;border-width:1px;border-style:solid">' +
      '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><b style="font-family:var(--serif);font-size:17px">천마탑 ' + f + '층</b><span class="pill purple">' + TYPE_NAMES[st.type] + '</span><span class="pill">누적 돌파 ' + cleared + '회</span><span style="margin-left:auto;font-size:11px;font-weight:900;color:' + (power < st.rec ? '#ff8f9a' : '#9ff5b9') + '">권장 전투력 ' + fmt(st.rec) + '</span></div>' +
      '<div class="sd-warn" style="background:rgba(176,124,255,.12);border-color:rgba(176,124,255,.45);color:#e6d9ff;margin:8px 0 6px"><b>이번 층 기믹 — ' + esc(g.name) + '</b>' + esc(g.desc) + '</div>' +
      '<div class="bl" style="font-size:10.5px;font-weight:900;color:var(--gold);margin:6px 2px 4px">등장 적</div><div class="sd-enemies">' + enemiesHTML + '</div>' +
      '<div class="sd-rw-list" style="margin-top:7px">' + rwPreview.map(x => '<span class="pill gold">' + esc(x) + '</span>').join('') + '</div>' +
      '<button class="btn btn-gold btn-lg" style="margin-top:9px" data-act="tower-sortie">🗼 천마탑 ' + f + '층 등반 시작</button>' +
      (power < st.rec ? '<div class="sd-warn" style="margin-top:8px"><b>전투력이 부족할 수 있습니다!</b>유튜브 15초 코인으로 소환·장비 강화에 도전해 보세요.<div class="wbtns"><button class="btn btn-xs gold" data-act="goto-yt">📺 유튜브 15초 보고 코인 받기</button><button class="btn btn-xs" data-act="goto-tab" data-tab="gacha">✨ 소환 화면</button></div></div>' : '') +
    '</div>' +
    '<div class="card" style="margin-top:8px;font-size:11px;color:#cfdae7;line-height:1.55">' +
      '<b class="gold">천마탑 안내</b><br>· 패배해도 층이 내려가지 않고 일일 제한도 없습니다.<br>· 3층마다 엘리트, 5층마다 보스(약점 격파 실드 5칸)가 등장합니다.<br>· 5층 돌파마다 승급환 1종 + 미보유 천부인 거울 조각을 드립니다.<br>· 층이 오를수록 보상(천부옥·골드·강화석)이 커집니다.' +
    '</div>';
}

/* ---------------- 스테이지 상세 모달 ---------------- */
function stageUnlocked(id) {
  const stage = STAGE_MAP[id]; if (!stage) return false;
  if (!chapterUnlocked(stage.ch)) return false;
  if (stage.idx === 1) return true;
  const prev = STAGES.find(s => s.ch === stage.ch && s.idx === stage.idx - 1);
  return !!(prev && state.stages[prev.id] && state.stages[prev.id].cleared);
}
function openStageDetail(id) {
  const stage = STAGE_MAP[id]; if (!stage) return;
  if (!stageUnlocked(id)) { toast('🔒 이전 스테이지를 먼저 클리어하면 열립니다.', 'red'); return; }
  resetDailyIfNeeded();
  const st = state.stages[id]; const cleared = !!(st && st.cleared);
  const power = partyPower(); const short = power < stage.rec;
  const ch = chapterOf(stage);
  const eLeft = DAILY_LIMITS.elite - (state.daily.eliteUsed || 0);
  const bLeft = DAILY_LIMITS.boss - (state.daily.bossUsed || 0);
  const limLeft = stage.type === 'elite' ? eLeft : stage.type === 'boss' ? bLeft : null;
  const limMax = stage.type === 'elite' ? DAILY_LIMITS.elite : DAILY_LIMITS.boss;
  const blocked = limLeft !== null && cleared && limLeft <= 0;
  const enemiesHTML = stage.enemies.map(k => {
    const e = ENEMIES[k]; const tk = e.boss ? 'boss' : e.elite ? 'elite' : 'normal';
    const elm = ELEMENTS[e.weak || 'light'];
    return '<div class="sd-enemy"><span class="ee ee-art" style="border-color:' + e.color + '55">' + (e.art ? '<img src="' + e.art + '" alt="">' : e.glyph) + '</span><span class="en">' + esc(e.name) + '</span>' + (tk !== 'normal' ? '<span class="et">' + (tk === 'boss' ? 'BOSS' : 'ELITE') + ' · 약점 ' + elm.glyph + '</span>' : '<span class="et" style="color:var(--mute)">' + TYPE_NAMES[tk] + '</span>') + '</div>';
  }).join('');
  const rwList = [];
  rwList.push('<span class="pill green">경험치 +' + fmt(stage.type === 'normal' ? Math.round(26 * stage.ch * (1 + stage.idx * 0.04)) : stage.type === 'elite' ? 110 * stage.ch : 320 * stage.ch) + '</span>');
  rwList.push('<span class="pill gold">골드 +' + fmt(stage.type === 'normal' ? Math.round(35 * stage.ch + 6 * stage.idx) : stage.type === 'elite' ? 140 * stage.ch : 380 * stage.ch) + '</span>');
  if (stage.type !== 'normal') rwList.push('<span class="pill green">천부옥 코인 확정</span>');
  else rwList.push('<span class="pill">천부옥 낮은 확률</span>');
  if (!cleared) {
    rwList.push('<span class="pill gold">첫 클리어 +' + stage.firstCoins + '</span>');
    if (stage.firstBook) rwList.push('<span class="pill gold">📜 ' + esc(BOOKS[stage.firstBook].name) + '</span>');
    if (stage.firstExtra && stage.firstExtra.beast) { const b = beastById(stage.firstExtra.beast); rwList.push('<span class="pill purple">🐉 ' + esc(b.name) + ' 영입</span>'); }
  }
  if (stage.type === 'boss') rwList.push('<span class="pill purple">🪞 천부인 거울 파편 확정 1개</span>');
  else if (stage.type === 'elite') rwList.push('<span class="pill purple">🪞 천부인 거울 파편 35% 확률</span>');
  rwList.push('<span class="pill">' + esc(DROP_INFO[stage.type].split(' · ').slice(-2).join(' · ')) + '</span>');

  const partyHTML = state.party.map(cid => '<div class="spc g' + CHARS[cid].grade + '">' + charPhotoHTML(cid) + '</div>').join('');
  let html = '<div class="sd-hero" style="background-image:url(\'' + ch.bg + '\')"><div class="sd-hin">' +
    '<div class="sd-id">' + stage.id + ' · ' + TYPE_NAMES[stage.type] + (stage.hardZone ? ' · 난이도 급상승' : '') + '</div><h4>' + esc(stage.name) + '</h4><div class="sd-sub">' + esc(ch.title) + ' · ' + (stage.type === 'elite' ? '엘리트 몹' : stage.type === 'boss' ? '챕터 보스' : '전투 스테이지') + '</div></div></div>';
  html += '<div class="pw-row"><div class="pw-cell ' + (short ? 'short' : 'ok') + '"><small>내 파티 전투력</small><b>' + fmt(power) + '</b></div><div class="pw-cell"><small>권장 전투력</small><b>' + fmt(stage.rec) + '</b></div></div>';
  if (short) {
    html += '<div class="sd-warn"><b>전투력이 부족합니다!</b>엘리트 몹 재도전이나 [📺 유튜브 15초 보고 코인 받기]로 소환(뽑기)을 진행해 보세요! 장비 3슬롯 강화·경지 돌파·신수 강림·궁합 스킬이 큰 힘이 됩니다.' +
      '<div class="wbtns"><button class="btn btn-xs gold" data-act="goto-elite">⚔ 엘리트 재도전</button><button class="btn btn-xs red" data-act="goto-yt">📺 유튜브 15초 코인</button><button class="btn btn-xs" data-act="goto-tab" data-tab="gacha">✨ 소환 화면</button><button class="btn btn-xs" data-act="goto-tab" data-tab="grow">🛡 파티 강화</button></div></div>';
  }
  if (limLeft !== null) {
    html += '<div class="sd-limit ' + (limLeft <= 0 ? 'zero' : '') + '">' + (stage.type === 'elite' ? '⚔ 엘리트' : '👑 보스') + ' 보상 획득 잔여 <b>' + limLeft + '/' + limMax + '</b>' + (limLeft <= 0 ? ' — 오늘 보상 한도를 모두 사용했어요!' : ' (승리 시 1회 차감 · 패배 시 차감 없음)') + '</div>';
    if (limLeft <= 0) {
      html += '<div class="sd-warn" style="background:rgba(176,124,255,.12);border-color:rgba(176,124,255,.42);color:#e6d9ff"><b>다른 성장 루트를 이어가세요!</b>🗼 천마탑(무제한)에 도전하거나 📺 유튜브 15초 시청으로 천부옥을 충전해 소환해 보세요.<div class="wbtns"><button class="btn btn-xs gold" data-act="goto-tower">🗼 천마탑 가기</button><button class="btn btn-xs red" data-act="goto-yt">📺 유튜브 15초 코인</button><button class="btn btn-xs" data-act="goto-tab" data-tab="gacha">✨ 소환 화면</button></div></div>';
    }
  }
  html += '<div class="sd-block"><div class="bl">등장 적</div><div class="sd-enemies">' + enemiesHTML + '</div>' + (stage.type !== 'normal' ? '<div style="font-size:10px;color:var(--mute);margin-top:4px">※ 엘리트·보스는 <b style="color:#ffe1a1">약점 격파 실드</b>(' + (stage.type === 'boss' ? (stage.cum >= 17 || stage.id === '4-5' ? 5 : 4) : (stage.cum >= 17 ? 4 : 3)) + '칸)를 가집니다. 약점 속성 공격은 2칸, 일반 공격은 1칸을 깎으며 0이 되면 1턴 기절 + 받는 피해 2배 + 인연 게이지 +25%!</div>' : '') + '</div>';
  if (failAssistActive(id)) {
    html += '<div class="sd-warn" style="background:rgba(245,198,107,.13);border-color:rgba(245,198,107,.55);color:#ffe9bd"><b>🛠 실패 보정 발동! (같은 스테이지 ' + failCount(id) + '패)</b>다음 도전은 🪞 천부인 거울 파편 확정 드롭 + 적 체력 -5% 완화 선택이 적용됩니다. (완화를 끄고 정공법으로 도전할 수도 있어요)<div class="wbtns"><button class="btn btn-xs ' + (state.assistOn ? 'gold' : '') + '" data-act="toggle-assist" data-id="' + id + '">적 체력 -5% 완화: ' + (state.assistOn ? 'ON' : 'OFF') + '</button></div></div>';
  } else if (failCount(id) > 0) {
    html += '<div class="sd-limit">🛠 실패 보정 ' + failCount(id) + '/3 — 3패 시 다음 도전에 거울 파편 확정 + 적 체력 -5% 완화</div>';
  }
  html += '<div class="sd-block"><div class="bl">보상 정보' + (cleared ? ' (반복 파밍 가능)' : ' (첫 클리어 보너스 포함)') + '</div><div class="sd-rw-list">' + rwList.join('') + '</div></div>';
  html += '<div class="sd-block"><div class="bl">출격 파티 (전열 2 · 후열 3)</div><div class="sd-party">' + partyHTML + '</div></div>';
  // 용병 체험 (15스테이지 이후 또는 패배 시 — 일 1회 신기급 콜라보 무료 체험)
  const mercLeft = Math.max(0, MERCENARY_DAILY - (state.daily.mercenaryUsed || 0));
  const mercSel = UI.merc;
  if ((stage.cum >= 15 || failCount(id) > 0) && mercSel) {
    const mn = mercSel.type === 'char' ? CHARS[mercSel.id].name + ' (신기 동료)' : beastById(mercSel.id).name + ' (신기 신수)';
    html += '<div class="sd-warn" style="background:rgba(255,93,108,.13);border-color:rgba(255,93,108,.55);color:#ffd4d8"><b>🔥 용병 체험 출격 준비됨</b>다음 전투에 <b>' + esc(mn) + '</b> 합류 — 이번 전투 후 자동 해제.<div class="wbtns"><button class="btn btn-xs gold" data-act="merc-open" data-id="' + id + '">용병 변경</button><button class="btn btn-xs" data-act="merc-clear" data-id="' + id + '">해제</button></div></div>';
  } else if (stage.cum >= 15 || failCount(id) > 0) {
    html += '<div class="merc-box"><div class="mb-top"><b>🔥 [일 1회] 신기급 콜라보 동료/신수 무료 체험 출격</b></div>' +
      '<p>최고 등급(신기·콜라보) 용병을 하루 1번 무료로 체험! 동료는 5인 파티의 5번째 자리에 합류(파티 최고 레벨·경지 동기화), 신수는 수호 신수로 강림합니다.</p>' +
      '<button class="btn btn-xs gold" data-act="merc-open" data-id="' + id + '" ' + (mercLeft > 0 ? '' : 'disabled') + '>🔥 용병 체험 선택 (오늘 ' + mercLeft + '/' + MERCENARY_DAILY + ')</button></div>';
  }
  // 💠 돌파단 퀘스트(확률 드롭) + 선택형 유튜브 부스트
  const bq = breakQuestStageInfo(id);
  if (bq) {
    const pill = PILLS.find(p => p.id === bq.pillId);
    const boost = state.breakBoost ? 1 : 0;
    const baseRate = stage.type === 'boss' ? 45 : Math.max(40, bq.rate || 40);
    html += '<div class="sd-block break-quest"><div class="bl">💠 경지 돌파단 퀘스트 — ' + esc(bq.title) + '</div>' +
      '<div class="bq-desc">' + esc(bq.desc) + ' · 이 스테이지 클리어 시 <b>' + esc(pill.name) + '</b> 확률 드롭 <b>' + baseRate + '%</b>' + (boost ? ' <span class="pill gold">📺 부스트 적용 +' + BREAK_BOOST_PCT + '%p → ' + Math.min(100, baseRate + BREAK_BOOST_PCT) + '%</span>' : '') + '</div>' +
      '<div class="bq-progress">이 스테이지 클리어 횟수: ' + breakQuestProgress(id) + '회 · 돌파 퀘스트 스테이지: ' + bq.stages.join(', ') + '</div>' +
      '<button class="btn btn-red" style="width:100%;margin-top:5px" data-act="break-boost-yt" data-id="' + id + '" ' + (boost ? 'disabled' : '') + '>' + (boost ? '📺 돌파단 드롭 확률 +' + BREAK_BOOST_PCT + '% 부스트 적용 중 (이번 판)' : '📺 유튜브 15초 보고 돌파단 드롭 확률 +' + BREAK_BOOST_PCT + '% 부스트 (선택)') + '</button>' +
      '<div class="bq-note">※ 돌파단은 100% 확정 드롭이 아닌 확률 드롭입니다. 누르지 않아도 기본 확률 그대로 출격할 수 있어요.</div></div>';
  }
  html += '<div class="sd-btns">' +
    (blocked
      ? '<button class="btn btn-gold btn-lg" disabled>오늘 보상 한도 소진</button>'
      : '<button class="btn btn-gold btn-lg" data-act="sd-sortie" data-id="' + id + '">⚔ ' + (cleared ? '다시 출격 (파밍)' : '출격!') + ' — ' + esc(stage.id) + (mercSel && stage.cum >= 15 ? ' · 🔥 용병 ' + esc(mercSel.type === 'char' ? CHARS[mercSel.id].name : beastById(mercSel.id).name) : '') + '</button>') +
    '<div class="row"><button class="btn btn-ghost" style="flex:1" data-act="modal-close">닫기</button></div></div>';
  openSheet((stage.type === 'boss' ? '👑 ' : stage.type === 'elite' ? '⚔ ' : '') + stage.id + ' ' + stage.name, html, { center: true });
}

/* =====================================================================
   파티·육성 탭
   ===================================================================== */
function renderGrowTab() {
  const sub = UI.growSub;
  let html = '<div class="view-pad">';
  html += '<div class="seg">' + [['party', '파티'], ['roster', '동료'], ['equip', '장비'], ['beast', '신수']].map(([k, l]) => '<button class="seg-btn ' + (sub === k ? 'on' : '') + '" data-act="grow-sub" data-sub="' + k + '">' + l + '</button>').join('') + '</div>';
  if (sub === 'party') html += renderPartyHTML();
  else if (sub === 'roster') html += renderRosterHTML();
  else if (sub === 'equip') html += renderEquipHTML();
  else html += renderBeastListHTML();
  return html + '</div>';
}

function renderPartyHTML() {
  const power = partyPower();
  const cb = codexBonus(), mb = mirrorBonus();
  let html = '<div class="power-box"><div><div class="pb-l">파티 전투력</div><div class="pb-val">' + fmt(power) + '</div></div>' +
    '<div class="pb-r">진법 ' + FORMATIONS[state.formation].name + '<br>도감 +' + (cb.all || cb.atk || 0) + '% · 거울 ' + mirrorSlots() + '/8칸</div></div>';
  // 인연(궁합) 레벨 박스
  const bi = bondLevelInfo();
  const nextTxt = bi.next ? '다음 Lv.' + bi.next.lv + ' 「' + bi.next.name + '」까지 ' + (bi.next.need - bi.points) + 'P' : '최고 레벨 달성!';
  const bondPct = bi.next ? Math.min(100, Math.max(0, Math.round((bi.points - bi.curNeed) / (bi.next.need - bi.curNeed) * 100))) : 100;
  html += '<div class="bond-box"><div class="bb-top"><b>💞 인연 Lv.' + bi.lv + ' · ' + bi.name + '</b><span>' + bi.points + 'P</span></div>' +
    '<div class="bond-bar"><i style="width:' + bondPct + '%"></i></div>' +
    '<div class="bb-desc">현재: ' + esc(bi.desc) + ' · ' + nextTxt + '</div>' +
    '<div class="bb-note">궁합 쌍 동반 승리 +10P · 중복 동료 +50P · 레벨별 SD 속마음 대사/컷신/코스튬 색상 보너스</div></div>';
  const slotHTML = (idx, rowName) => {
    const cid = state.party[idx];
    if (!cid) return '<button class="slot-card empty" data-act="slot-open" data-idx="' + idx + '"><span class="plus">+</span><span class="sc-sub">' + (rowName === 'front' ? '전열' : '후열') + ' ' + (idx === 0 ? 1 : idx === 1 ? 2 : idx - 1) + '</span></button>';
    const C = CHARS[cid], R = state.roster[cid];
    const isMain = idx === 0;
    return '<div class="slot-card filled g' + C.grade + (C.collab ? ' collab' : '') + (isMain ? ' main-hero' : '') + '" data-act="slot-open" data-idx="' + idx + '" role="button" tabindex="0">' +
      '<span class="sc-row">' + (isMain ? '👑 주인공' : (rowName === 'front' ? '전열' : '후열')) + (!isMain && idx === 1 && state.formation === 'spear' ? ' · 에이스' : '') + '</span>' +
      '<span class="sc-star">★' + R.star + '</span>' +
      '<div class="sc-photo">' + charPhotoHTML(cid) + '</div>' +
      '<div class="sc-name">' + esc(C.name) + '</div>' +
      '<div class="sc-sub">Lv.' + R.lv + ' · ' + REALMS[R.realm].name + '</div>' +
      '<div style="display:flex;gap:3px;align-items:center"><span class="sc-role">' + esc(C.role) + '</span><button class="btn btn-xs" data-act="char-open" data-cid="' + cid + '" style="padding:2px 5px;font-size:8.5px">상세</button></div>' +
      '</div>';
  };
  html += '<div class="auto-eq-row"><button class="btn btn-gold" data-act="auto-equip">✨ 추천 장착 (5명 × 3칸 최적 장비 자동 장착)</button></div>';
  html += '<div class="form-row"><div class="form-label front">🔥 전열 (2명) <small>피격 확률 ↑ · 방어 +15% · 반격 15%</small></div><div class="form-slots two">' + slotHTML(0, 'front') + slotHTML(1, 'front') + '</div></div>';
  html += '<div class="form-row"><div class="form-label back">❄ 후열 (3명) <small>피격 확률 ↓ · 공격 +10% · 기력 +10%</small></div><div class="form-slots three">' + slotHTML(2, 'back') + slotHTML(3, 'back') + slotHTML(4, 'back') + '</div></div>';

  // 수호 신수
  const gid = state.guardian;
  const gb = gid ? beastById(gid) : null; const gs = gid ? state.beasts[gid] : null;
  html += '<div class="sec-head"><h2>🐉 파티 수호 신수</h2><small>전투 중 「신수 강림」 발동</small></div>';
  if (gb && gs) {
    const gevo = gs.evo || 0; const gei = BEAST_EVO[gevo];
    html += '<div class="guardian-card g' + gb.grade + ' evo' + gevo + '"><div class="gb-art">' + beastArtHTML(gb, 'sm') + '</div><div class="gb-info">' +
      '<div class="gb-name">' + esc(gb.name) + (gb.collab ? ' <span class="collab-badge">' + esc(gb.tag || 'SPECIAL COLLAB') + '</span>' : '') + ' <span class="pill" style="color:' + GRADES[gb.grade].color + '">' + GRADES[gb.grade].name + ' ★' + gs.star + '</span> <span class="evo-badge e' + gevo + '">' + gei.title + '</span></div>' +
      '<div class="gb-buff">파티 버프: ' + esc(beastBuffText(gb, gs.star, gevo)) + '</div>' +
      '<div class="gb-desc">강림기 「' + esc(gb.active.name) + '」 — ' + esc(beastActiveText(gb)) + '</div>' +
      '</div><button class="btn btn-xs gold" data-act="guardian-open">변경</button></div>';
  } else {
    html += '<button class="guardian-card" data-act="guardian-open" style="width:100%;text-align:left"><div class="gb-info"><div class="gb-name">수호 신수가 없습니다</div><div class="gb-desc">신수를 장착해 주세요</div></div></button>';
  }

  // 진법
  html += '<div class="sec-head"><h2>🌀 무협 진법 선택</h2><small>탭하여 즉시 적용</small></div><div class="formation-grid">';
  Object.keys(FORMATIONS).forEach(k => {
    const f = FORMATIONS[k];
    html += '<button class="form-btn ' + (state.formation === k ? 'on' : '') + '" data-act="formation-select" data-f="' + k + '"><b>' + f.icon + ' ' + f.name + '</b><small>' + esc(f.buffs) + '</small></button>';
  });
  html += '</div><p class="daily-note">진법은 파티 전원에게 즉시 적용되며 전투력에도 반영됩니다.</p>';
  return html;
}

function renderRosterHTML() {
  const ids = Object.keys(state.roster).sort((a, b) => {
    const ga = CHARS[a].grade, gb = CHARS[b].grade;
    if (ga !== gb) return gb - ga;
    return STATE_LEVEL(b) - STATE_LEVEL(a);
  });
  function STATE_LEVEL(id) { const R = state.roster[id]; return R.realm * 100 + R.lv; }
  let html = '<div class="sec-head"><h2>🗡 보유 동료 ' + ids.length + '명</h2><small>탭 → 장비·경지·스탯 육성</small></div><div class="roster-grid">';
  ids.forEach(cid => {
    const C = CHARS[cid], R = state.roster[cid];
    const inParty = state.party.includes(cid);
    html += '<button class="roster-card g' + C.grade + (C.collab ? ' collab' : '') + '" data-act="char-open" data-cid="' + cid + '">' +
      '<div class="rc-photo">' + charPhotoHTML(cid) + '<span class="rc-grade">' + GRADES[C.grade].name + '</span><span class="rc-star">★' + R.star + '</span>' + (inParty ? '<span class="rc-inparty">출격 중</span>' : '') + '</div>' +
      '<div class="rc-body"><div class="rc-name">' + esc(C.name) + '</div><div class="rc-meta"><span>Lv.' + R.lv + ' · ' + REALMS[R.realm].name + '</span></div><div class="rc-role">' + esc(C.role) + (C.collab ? ' <span class="collab-badge">COLLAB</span>' : '') + '</div></div>' +
      '<span class="rc-pt">전투력 ' + fmt(charPower(cid)) + '</span>' +
      '</button>';
  });
  return html + '</div>';
}

function renderEquipHTML() {
  const slot = UI.eqTab;
  const list = state.inv.filter(x => itemById(x.id) && itemById(x.id).slot === slot).sort((a, b) => {
    const ga = itemById(a.id).grade, gb = itemById(b.id).grade;
    if (ga !== gb) return gb - ga;
    return b.enh - a.enh;
  });
  let html = '<div class="eq-tabs">' + ['weapon', 'armor', 'acc'].map(k => '<button class="ch-tab ' + (slot === k ? 'on' : '') + '" data-act="eq-tab" data-slot="' + k + '">' + SLOT_NAMES[k] + ' (' + state.inv.filter(x => itemById(x.id) && itemById(x.id).slot === k).length + ')</button>').join('') + '</div>';
  html += '<div class="eq-toolbar"><span>보유 강화석 <b class="gold">' + fmt(state.stones) + '</b>개 · 골드 <b class="gold">' + fmt(state.gold) + '</b></span><span style="display:flex;gap:4px"><button class="btn btn-xs gold" data-act="auto-equip">✨ 추천 장착</button><button class="btn btn-xs red" data-act="eq-decompose-all">무명 이하 일괄 분해</button></span></div>';
  if (!list.length) {
    html += '<div class="card muted" style="font-size:11.5px;text-align:center;padding:22px 10px">보유한 ' + SLOT_NAMES[slot] + ' 장비가 없습니다.<br>소환(뽑기)이나 스테이지 보상으로 모아 보세요!</div>';
  } else {
    html += '<div class="eq-list">' + list.map(inst => {
      const it = itemById(inst.id); const st = enhancedStats(it, inst.enh);
      const byCid = inst.by; const v = decomposeValue(inst);
      return '<div class="eq-row g' + it.grade + (byCid ? ' equipped' : '') + '">' +
        '<div class="eq-ico">' + itemGlyph(it) + '</div>' +
        '<div class="eq-info"><div class="eq-name"><span class="gc">[' + GRADES[it.grade].name + ']</span> ' + esc(it.name) + (inst.enh ? ' <span class="enh">+' + inst.enh + '</span>' : '') + '</div>' +
        '<div class="eq-stats">' + esc(statsText(st)) + '</div>' +
        '<div class="eq-by ' + (byCid ? '' : 'none') + '">' + (byCid ? '장착 중: ' + esc(CHARS[byCid].name) : '미장착') + '</div></div>' +
        '<div class="eq-actions"><button class="btn btn-xs gold" data-act="eq-enh-open" data-uid="' + inst.uid + '">강화</button><button class="btn btn-xs red" data-act="eq-decompose" data-uid="' + inst.uid + '">분해</button></div></div>';
    }).join('') + '</div>';
    html += '<p class="daily-note">분해: 강화석 +' + '(등급+1)×2+강화/2, 골드 환급 · 장착은 동료 상세에서 슬롯을 눌러 교체합니다.</p>';
  }
  return html;
}

function renderBeastListHTML() {
  const ids = Object.keys(state.beasts).sort((a, b) => {
    const ba = beastById(a), bb = beastById(b);
    if (ba.grade !== bb.grade) return bb.grade - ba.grade;
    return (state.beasts[b].star || 1) - (state.beasts[a].star || 1);
  });
  let html = '<div class="sec-head"><h2>🐉 보유 신수 ' + ids.length + '종</h2><small>파티 수호 신수 1종 장착</small></div><div class="beast-list">';
  ids.forEach(bid => {
    const b = beastById(bid), g = state.beasts[bid]; const eq = state.guardian === bid;
    html += '<div class="beast-row g' + b.grade + (eq ? ' equipped' : '') + '">' +
      '<div class="beast-art' + (b.img ? '' : ' sigil') + ' g' + b.grade + ' evo' + (g.evo || 0) + '">' + (b.img ? '<img src="' + b.img + '" alt="">' : '<span style="color:' + b.color + '">' + esc(b.glyph) + '</span>') + '</div>' +
      '<div class="beast-info"><div class="beast-name"><span class="gc">[' + GRADES[b.grade].name + ']</span> ' + esc(b.name) + ' ★' + (g.star || 1) + ' <span class="evo-badge e' + (g.evo || 0) + '">' + BEAST_EVO[g.evo || 0].title + '</span>' + (b.collab ? ' <span class="collab-badge">COLLAB</span>' : '') + (beastShardCount(bid) ? ' <span class="pill purple">조각 ' + beastShardCount(bid) + '</span>' : '') + '</div>' +
      '<div class="beast-buff">버프: ' + esc(beastBuffText(b, g.star, g.evo || 0)) + (beastEvo(bid) ? ' (×' + beastActiveMult(bid) + ' 강림)' : '') + '</div>' +
      '<div class="beast-desc">강림기 「' + esc(b.active.name) + '」 — ' + esc(beastActiveText(b)) + '</div>' +
      '<div class="beast-evo-row">' + (beastEvo(bid) < 2 ? '<button class="btn btn-xs gold" data-act="beast-evolve" data-id="' + bid + '">🐉 ' + (beastEvo(bid) === 0 ? '성체 진화' : '신화 각성') + ' (강화석 ' + (beastEvoCost(bid) ? beastEvoCost(bid).stones : '?') + ')' + (beastEvoCost(bid) && beastEvoCost(bid).useShard ? ' + 조각 ' + beastEvoCost(bid).shard : '') + '</button>' : '<span class="evo-max">✨ 3단계 신화 각성 완료 — 버프 ×1.6 · 강림 위력 ×1.8</span>') + '</div></div>' +
      '<button class="btn btn-xs ' + (eq ? 'ghost' : 'gold') + '" data-act="beast-equip" data-id="' + bid + '" ' + (eq ? 'disabled' : '') + '>' + (eq ? '장착 중' : '장착') + '</button></div>';
  });
  html += '</div><p class="daily-note">★성급 돌파: 중복 신수 획득 시 최대 ★5까지 강화(버프·강림 위력 +15%/★). 신수 게이지는 매 턴·스킬 사용으로 차오르며 100%에서 「신수 강림」!</p>';
  return html;
}

/* ---------------- 슬롯/신수 픽커 ---------------- */
function openSlotPicker(idx) {
  if (idx === 0) { toast('👑 ' + CHARS[mainProtagonist()].name + '은(는) 선택한 메인 주인공이라 교체할 수 없어요. 나머지 4자리는 자유롭게 편성할 수 있습니다!', 'gold'); return; }
  const cur = state.party[idx]; const rowName = idx < 2 ? '전열' : '후열';
  const ids = Object.keys(state.roster).sort((a, b) => CHARS[b].grade - CHARS[a].grade || charPower(b) - charPower(a));
  let html = '<p class="daily-note" style="margin-bottom:6px">' + rowName + ' ' + (idx < 2 ? idx + 1 : idx - 1) + '번 자리 — 배치할 동료를 선택하세요. 파티에 이미 있는 동료를 고르면 서로 자리를 맞바꿉니다.</p><div class="pick-list">';
  ids.forEach(cid => {
    const C = CHARS[cid], R = state.roster[cid]; const pIdx = state.party.indexOf(cid);
    const isCur = cur === cid;
    if (cid === mainProtagonist()) return;
    html += '<button class="pick-row g' + C.grade + (isCur ? ' sel' : '') + '" data-act="pick-char" data-cid="' + cid + '" data-idx="' + idx + '">' +
      '<div class="pr-photo">' + charPhotoHTML(cid) + '</div>' +
      '<div class="pr-info"><div class="pr-name"><span class="gc">[' + GRADES[C.grade].name + ']</span> ' + esc(C.name) + ' <span class="muted" style="font-size:9.5px">Lv.' + R.lv + ' · ' + REALMS[R.realm].name + '</span></div><div class="pr-sub">' + esc(C.role) + ' · 전투력 ' + fmt(charPower(cid)) + (pIdx >= 0 ? ' · ' + (pIdx < 2 ? '전열' : '후열') + (pIdx < 2 ? pIdx + 1 : pIdx - 1) + '번' : '') + '</div></div>' +
      '<span class="pr-btn ' + (isCur ? 'on' : '') + '">' + (isCur ? '현재' : pIdx >= 0 ? '맞바꾸기' : '배치') + '</span></button>';
  });
  html += '</div>';
  openSheet('파티 편성 — ' + rowName + ' 슬롯', html, { center: true });
}
function openGuardianPicker() {
  const ids = Object.keys(state.beasts).sort((a, b) => beastById(b).grade - beastById(a).grade);
  let html = '<p class="daily-note" style="margin-bottom:6px">파티 수호 신수로 장착할 신수를 선택하세요. 파티 전체 버프 + 전투 중 「신수 강림」을 쓸 수 있습니다.</p><div class="pick-list">';
  ids.forEach(bid => {
    const b = beastById(bid), g = state.beasts[bid]; const eq = state.guardian === bid;
    html += '<button class="pick-row g' + b.grade + (eq ? ' sel' : '') + '" data-act="beast-equip" data-id="' + bid + '">' +
      '<div class="pr-photo">' + (b.img ? '<img src="' + b.img + '" alt="">' : '<span class="sig" style="color:' + b.color + '">' + b.glyph + '</span>') + '</div>' +
      '<div class="pr-info"><div class="pr-name"><span class="gc">[' + GRADES[b.grade].name + ']</span> ' + esc(b.name) + ' ★' + (g.star || 1) + ' <span class="evo-badge e' + (g.evo || 0) + '">' + BEAST_EVO[g.evo || 0].title + '</span></div><div class="pr-sub">버프: ' + esc(beastBuffText(b, g.star, g.evo || 0)) + ' · 「' + esc(b.active.name) + '」</div></div>' +
      '<span class="pr-btn ' + (eq ? 'on' : '') + '">' + (eq ? '장착 중' : '장착') + '</span></button>';
  });
  openSheet('파티 수호 신수 선택', html, { center: true });
}

/* ---------------- 캐릭터 상세 모달 ---------------- */
function openCharDetail(cid) {
  const C = CHARS[cid], R = state.roster[cid]; if (!C || !R) return;
  const s = charStats(cid); const bs = battleStats(cid);
  const realm = REALMS[R.realm]; const nextRealm = REALMS[R.realm + 1];
  const curCap = realm.cap;
  const bt = canBreakthrough(cid);
  const expNeed = needExp(R.lv);
  const capNow = R.lv >= curCap;

  let html = '<div class="cd-head g' + C.grade + (C.collab ? ' collab' : '') + '">' +
    '<div class="cd-bg">' + (C.img ? '<img src="' + C.img + '" alt="">' : '<div class="bigsig" style="color:' + (C.color || '#9aa7b8') + '">' + esc(C.glyph || '') + '</div>') + '</div>' +
    '<div class="cd-top"><span class="pill" style="color:' + GRADES[C.grade].color + ';border-color:' + GRADES[C.grade].color + '77;background:rgba(0,0,0,.55)">' + GRADES[C.grade].name + ' · ' + GRADES[C.grade].tier + '</span>' + (C.collab ? '<span class="collab-badge">' + esc(C.tag || 'SPECIAL COLLAB') + '</span>' : '') + '</div>' +
    '<div class="cd-info"><div class="nm"><h4>' + esc(C.name) + '</h4><div class="tt">' + esc(C.title) + ' · ' + esc(C.role) + '</div></div><div class="cd-lv"><b>Lv.' + R.lv + '</b><small>' + realm.name + ' ' + realmFloorOf(R.lv, R.realm) + '층 · ★' + R.star + '</small></div></div></div>';
  if (C.collab && C.lines) html += '<div class="cd-lines">' + C.lines.map(l => '"' + esc(l) + '"').join('<br>') + '</div>';

  html += '<div class="sec-head" style="margin-top:4px"><h2>능력치</h2><small>' + (state.party.includes(cid) ? '파티 반영(진형·신수·도감 포함) 전투력 ' + fmt(calcPower(bs)) : '전투력 ' + fmt(calcPower(s))) + '</small></div>';
  html += '<div class="stats-grid">' +
    '<div class="stat-card"><small>생명력</small><b>' + fmt(bs.hp) + '</b></div>' +
    '<div class="stat-card"><small>공격</small><b>' + fmt(bs.atk) + '</b></div>' +
    '<div class="stat-card"><small>방어</small><b>' + fmt(bs.def) + '</b></div>' +
    '<div class="stat-card"><small>속도</small><b>' + bs.spd + '</b></div>' +
    '<div class="stat-card"><small>기력</small><b>' + fmt(bs.mp) + '</b></div>' +
    '<div class="stat-card"><small>치명타</small><b>' + bs.crit + '%</b></div>' +
    '</div>';
  html += '<div class="stats-grid" style="grid-template-columns:1fr 1fr;font-size:10px;color:var(--mute)"><div>경험치: ' + (capNow ? '<span style="color:#ffb3ba">경지 최대 — 돌파 필요</span>' : R.exp + ' / ' + expNeed) + '</div><div>전열 시 방어+15% · 후열 시 공격+10%</div></div>';

  // 자유 스탯 포인트
  html += '<div class="alloc-box"><div class="ab-top"><span>자유 스탯 포인트</span><b>' + R.points + ' P</b></div><div class="alloc-grid">' +
    [['atk', '공격 +2.5'], ['mp', '기력 +4'], ['def', '방어 +2'], ['spd', '속도 +1.2']].map(([k, l]) =>
      '<button class="alloc-btn" data-act="alloc" data-cid="' + cid + '" data-stat="' + k + '" ' + (R.points > 0 ? '' : 'disabled') + '>' + l + '<b>+</b></button>'
    ).join('') + '</div></div>';

  // 경지 돌파
  html += '<div class="realm-box"><div class="rb-top"><b>경지 · ' + realm.name + ' (' + realm.han + ')</b><span class="pill gold">' + realm.desc + '</span></div>' +
    '<div class="rb-desc">현재 보너스: ' + esc(realm.bonus) + (nextRealm ? ' → 다음 <b style="color:#ffe9bd">' + nextRealm.name + '</b>: ' + esc(nextRealm.bonus) + ' (능력치 ×' + nextRealm.mult + ')' : '') + '</div>';
  if (nextRealm) {
    const pill = PILLS[R.realm]; const have = state.items[pill.id] || 0;
    const fl = realmFloorOf(R.lv, R.realm);
    const bq = breakQuestForRealm(R.realm);
    html += '<div class="rb-floors">' + Array.from({ length: 9 }, (_, i) => '<span class="rb-floor' + (i < fl ? ' on' : '') + (i === 8 && capNow ? ' full' : '') + '">' + (i + 1) + '</span>').join('') + '<small>' + realm.name + ' ' + fl + '/9층' + (capNow ? ' — 🔒 돌파단 필요' : '') + '</small></div>';
    html += '<div class="rb-req">돌파 조건: <span class="' + (bt.lvOk ? 'yes' : 'no') + '">' + realm.name + ' 9층(최대 Lv.' + curCap + ')' + (bt.lvOk ? ' ✓' : ' · 현재 ' + fl + '층') + '</span> · <span class="' + (have > 0 ? 'yes' : 'no') + '">' + pill.name + ' ' + have + '/1' + (have > 0 ? ' ✓' : ' (돌파 퀘스트 확률 드롭 · 상점)') + '</span></div>';
    if (bq) {
      const baseRate = 40;
      html += '<div class="rb-quest"><b>💠 ' + esc(bq.title) + '</b><small>' + esc(bq.desc) + ' — 아래 스테이지 클리어 시 <b style="color:#ffe1a1">' + pill.name + '</b> 확률 <b style="color:#9ff5b9">' + baseRate + '~45%</b> 드롭 (천마탑 ' + bq.towerFloors[0] + '층 포함) · 출격 전 [📺 유튜브 15초] 부스트 시 +' + BREAK_BOOST_PCT + '%p</small><div class="rb-q-stages">' + bq.stages.map(sid => '<span class="pill' + (state.stages[sid] && state.stages[sid].cleared ? ' green' : '') + '">' + sid + ' · 클리어 ' + breakQuestProgress(sid) + '회</span>').join('') + '</div></div>';
    }
    html += '<button class="btn btn-gold" style="width:100%" data-act="realm-up" data-cid="' + cid + '" ' + (bt.ok ? '' : 'disabled') + '>⚡ ' + (bt.ok ? '[' + nextRealm.name + '] 경지 돌파!' : (bt.lvOk ? '경지 돌파 (' + pill.name + ' 필요)' : '🔒 돌파단 필요 — ' + realm.name + ' 9층 도달 (' + fl + '/9)')) + '</button>';
  } else {
    html += '<div class="rb-floors">' + Array.from({ length: 9 }, (_, i) => '<span class="rb-floor on">' + (i + 1) + '</span>').join('') + '<small>현경 9/9층</small></div>';
    html += '<div class="rb-desc" style="color:#ffe9bd;font-weight:800">최종 경지 달성 — 현경(玄境)! (치명타 +15%, 스킬 위력 +15%)</div>';
  }
  html += '</div>';

  // 스킬
  html += '<div class="sec-head"><h2>무공 · 패시브</h2><small>무공법서(비급)로 2번째 무공 해금</small></div><div class="skill-list">';
  C.skills.forEach((sk, i) => {
    const unlocked = skillUnlocked(cid, i);
    const cost = i === 0 ? sk.cost : (cid === 'lumina' ? Math.round(sk.cost * 0.85) : sk.cost);
    const lv = skillLv(cid, i); const pm = Math.round(skillPowerMult(lv) * 100);
    const upc = unlocked ? skillUpCost(cid, i) : null;
    const dupN = (state.bookDup && state.bookDup[cid]) || 0;
    const canUp = upc && state.stones >= upc.stones && state.gold >= upc.gold;
    html += '<div class="skill-row ' + (unlocked ? '' : 'locked') + '"><span class="sk-tag">' + (i === 0 ? '기본' : unlocked ? '비급 ✓' : '비급 🔒') + '</span><div class="sk-body"><div class="sk-name">' + esc(sk.name) + ' <span class="skill-lv">Lv.' + lv + '/5</span> <span class="cost">기력 ' + cost + ' · 계수 ' + pm + '%' + (lv >= 3 ? ' · 실드 파괴↑' : '') + ' · 상태 ' + (45 + (lv - 1) * 13) + '%</span></div><div class="sk-desc">' + esc(sk.desc) + '</div>' + (!unlocked && BOOKS[cid] ? '<div class="sk-passive">필요 비급: ' + esc(BOOKS[cid].name) + ' — 미보유 (상점 무공법서 두루마리 또는 챕터 드롭)</div>' : '') +
      (unlocked ? '<div class="skill-up-row">' + (upc ? '<button class="btn btn-xs gold" data-act="skill-up" data-cid="' + cid + '" data-i="' + i + '" ' + (canUp ? '' : 'disabled') + '>⬆ 무공 강화 Lv.' + (lv + 1) + ' · 성공 ' + Math.min(100, enhanceBaseRate(lv + 1) + (state.enhBoost ? ENHANCE_BOOST_PCT : 0)) + '% (강화석 ' + upc.stones + ' · 골드 ' + fmt(upc.gold) + (upc.useDup ? ' · 중복 비급 1' : '') + ')</button>' : '<span class="evo-max">✨ 최대 Lv.5 달성</span>') + '</div>' : '') + '</div></div>';
  });
  if ((state.bookDup && state.bookDup[cid]) || true) html += '<p class="daily-note" style="margin-top:2px">무공 강화 재료: 중복 비급 보유 ' + ((state.bookDup && state.bookDup[cid]) || 0) + '장 (있으면 강화석 절반 대체) · 강화석 ' + state.stones + '개 · Lv.3부터 약점 실드 파괴 +1칸, Lv.5에서 추가 +1칸 & 전투 이펙트 진화!</p>';
  html += '<div class="skill-row"><span class="sk-tag" style="background:rgba(176,124,255,.2);color:#dcc6ff">패시브</span><div class="sk-body"><div class="sk-name">' + esc(C.passive.name) + '</div><div class="sk-desc">' + esc(C.passive.desc) + '</div></div></div></div>';

  // 장비 3슬롯
  html += '<div class="sec-head"><h2>장비 3슬롯</h2><small>무기 · 방어구 · 장신구 각각 장착/강화</small></div><div class="eqslots">';
  ['weapon', 'armor', 'acc'].forEach(slot => {
    const uid = R.equip[slot]; const inst = uid ? invItem(uid) : null;
    if (inst) {
      const it = itemById(inst.id); const st = enhancedStats(it, inst.enh);
      html += '<div class="eqslot g' + it.grade + '" data-slot="' + slot + '"><span class="es-slot">' + SLOT_NAMES[slot] + '</span><div class="es-ico">' + itemGlyph(it) + '</div><div class="es-info"><div class="es-name"><span class="gc">[' + GRADES[it.grade].name + ']</span> ' + esc(it.name) + (inst.enh ? ' <span style="color:#ffd76b">+' + inst.enh + '</span>' : '') + '</div><div class="es-stats">' + esc(statsText(st)) + '</div></div><div class="es-btns"><button class="btn btn-xs" data-act="cd-eq-pick" data-cid="' + cid + '" data-slot="' + slot + '">교체</button><button class="btn btn-xs gold" data-act="cd-eq-enh" data-cid="' + cid + '" data-slot="' + slot + '">강화</button><button class="btn btn-xs red" data-act="cd-eq-unequip" data-cid="' + cid + '" data-slot="' + slot + '">해제</button></div></div>';
    } else {
      html += '<button class="eqslot empty" data-act="cd-eq-pick" data-cid="' + cid + '" data-slot="' + slot + '"><span class="es-slot">' + SLOT_NAMES[slot] + '</span><div class="es-info"><div class="es-name muted">비어 있음 — 장비 선택</div><div class="es-stats">탭하여 장착</div></div><span class="pr-btn">장착</span></button>';
    }
  });
  html += '</div>';

  // 신비환
  html += '<div class="sec-head"><h2>신비환 복용</h2><small>영구 능력치 상승 (5등급)</small></div><div class="sinbi-row">';
  SINBI.forEach(S => {
    const n = state.items[S.id] || 0;
    html += '<button class="btn btn-xs ' + (n > 0 ? 'gold' : '') + '" data-act="sinbi-use" data-cid="' + cid + '" data-id="' + S.id + '" ' + (n > 0 ? '' : 'disabled') + '>' + S.name + ' ×' + n + '</button>';
  });
  html += '</div><p class="daily-note">' + SINBI.map(S => S.name + ': ' + S.desc.replace('복용 시 영구히 ', '')).join(' · ') + '</p>';
  html += '<div style="display:flex;gap:6px;margin-top:10px"><button class="btn btn-ghost" style="flex:1" data-act="modal-close">닫기</button></div>';

  openSheet('동료 상세 — ' + C.name, html, { center: true, wide: true });
}

function openMercPicker(stageId) {
  const collabChars = Object.keys(CHARS).filter(c => CHARS[c].collab);
  const collabBeasts = BEASTS.filter(b => b.collab);
  const left = Math.max(0, MERCENARY_DAILY - (state.daily.mercenaryUsed || 0));
  let html = '<p class="daily-note" style="margin-bottom:6px">오늘 남은 무료 체험 <b>' + left + '/' + MERCENARY_DAILY + '회</b> · 용병은 이번 전투에서만 함께하고 영구 소유되지 않습니다. (동료는 파티 최고 레벨·경지로 동기화, 신수는 수호 신수로 강림)</p><div class="merc-grid">';
  collabChars.forEach(cid => {
    const C = CHARS[cid]; const own = !!state.roster[cid];
    html += '<button class="merc-card' + (own ? ' owned' : '') + '" data-act="merc-pick" data-type="char" data-id="' + cid + '" data-stage="' + stageId + '">' +
      (C.img ? '<img src="' + C.img + '" alt="">' : '<span class="sig">' + esc(C.glyph || C.name[0]) + '</span>') +
      '<div class="mc-body"><b>' + esc(C.name) + '</b><small>' + esc(C.title || '') + ' · ' + esc(C.role) + '</small><span>' + (own ? '보유 중 · 그래도 체험 가능' : '🔥 5번째 자리 합류 체험') + '</span></div></button>';
  });
  collabBeasts.forEach(b => {
    html += '<button class="merc-card" data-act="merc-pick" data-type="beast" data-id="' + b.id + '" data-stage="' + stageId + '">' +
      (b.img ? '<img src="' + b.img + '" alt="">' : '<span class="sig">' + esc(b.glyph) + '</span>') +
      '<div class="mc-body"><b>' + esc(b.name) + '</b><small>수호 신수 · 강림기 「' + esc(b.active.name) + '」</small><span>🔥 신수 강림 체험</span></div></button>';
  });
  html += '</div>';
  openSheet('🔥 신기급 콜라보 용병 체험 (일 1회 무료)', html, { center: true });
}

/* ---------------- 장비 선택 / 강화 모달 ---------------- */
function openEquipPicker(cid, slot) {
  const R = state.roster[cid];
  const curUid = R.equip[slot];
  const list = state.inv.filter(x => itemById(x.id) && itemById(x.id).slot === slot).sort((a, b) => itemById(b.id).grade - itemById(a.id).grade || b.enh - a.enh);
  let html = '<div class="pick-list">';
  if (curUid) html += '<button class="pick-row" data-act="cd-eq-unequip" data-cid="' + cid + '" data-slot="' + slot + '" style="border-color:rgba(255,93,108,.45)"><div class="pr-info"><div class="pr-name">현재 장비 해제</div><div class="pr-sub">' + esc(CHARS[cid].name) + '의 ' + SLOT_NAMES[slot] + ' 슬롯을 비웁니다</div></div><span class="pr-btn" style="background:rgba(255,93,108,.16);border-color:rgba(255,93,108,.5);color:#ffb3ba">해제</span></button>';
  if (!list.length) html += '<div class="muted" style="font-size:11.5px;padding:12px">보유한 ' + SLOT_NAMES[slot] + ' 장비가 없습니다.</div>';
  list.forEach(inst => {
    const it = itemById(inst.id); const st = enhancedStats(it, inst.enh);
    const mine = inst.by === cid;
    html += '<button class="pick-row g' + it.grade + (mine ? ' sel' : '') + '" data-act="pick-equip" data-uid="' + inst.uid + '" data-cid="' + cid + '">' +
      '<div class="pr-photo">' + itemGlyph(it) + '</div>' +
      '<div class="pr-info"><div class="pr-name"><span class="gc">[' + GRADES[it.grade].name + ']</span> ' + esc(it.name) + (inst.enh ? ' +' + inst.enh : '') + '</div><div class="pr-sub">' + esc(statsText(st)) + (inst.by && !mine ? ' · ' + esc(CHARS[inst.by].name) + ' 장착 중' : '') + '</div></div>' +
      '<span class="pr-btn ' + (mine ? 'on' : '') + '">' + (mine ? '장착 중' : '장착') + '</span></button>';
  });
  html += '</div><button class="cmd-back" style="margin-top:8px" data-act="char-open" data-cid="' + cid + '">‹ ' + esc(CHARS[cid].name) + ' 상세로</button>';
  openSheet(SLOT_NAMES[slot] + ' 선택 — ' + CHARS[cid].name, html, { center: true });
}
function openEnhanceModal(uid, backCid) {
  const inst = invItem(uid); if (!inst) return;
  const it = itemById(inst.id);
  const cur = enhancedStats(it, inst.enh);
  const maxed = inst.enh >= 10;
  const next = maxed ? cur : enhancedStats(it, inst.enh + 1);
  const c = maxed ? null : enhanceCost(inst);
  const delta = {};
  for (const k in next) delta[k] = Math.round((next[k] - (cur[k] || 0)) * 10) / 10;
  const baseRate = maxed ? 100 : enhanceBaseRate(inst.enh + 1);
  const rate = maxed ? 100 : enhanceRateFor(inst);
  const boostOn = !!state.enhBoost;
  let html = '<div class="enh-box g' + it.grade + '">' +
    '<div class="enh-art">' + itemGlyph(it) + '</div>' +
    '<h4><span class="gc">[' + GRADES[it.grade].name + ']</span> ' + esc(it.name) + '</h4>' +
    '<div class="enh-lv">강화 +' + inst.enh + ' / +10</div>' +
    '<div class="enh-compare"><div class="ec-col">현재<br>' + esc(statsText(cur)) + '</div><div>➜</div><div class="ec-col after">' + (maxed ? '최대' : '+' + (inst.enh + 1) + ' 강화') + '<br>' + esc(statsText(next)) + '<br><span style="color:#9ff5b9">+' + esc(statsText(delta)) + '</span></div></div>' +
    (maxed ? '<div class="enh-cost">이미 최대 강화(+10)에 도달했습니다.</div>' :
      '<div class="enh-rate ' + (rate >= 100 ? 'max' : rate >= 60 ? 'mid' : 'low') + '">성공 확률 <b>' + rate + '%</b>' + (boostOn ? ' <span class="pill gold">🔥 부스트 +' + ENHANCE_BOOST_PCT + '% 적용 중 (기본 ' + baseRate + '%)</span>' : (baseRate < 100 ? ' <small>(기본 ' + baseRate + '% · +1~+3은 100%)</small>' : '')) + '<br><small>실패해도 장비는 파괴되지 않고, 소모한 강화석의 50%를 환급합니다.</small></div>' +
      '<div class="enh-cost">필요 재료: <b class="gold">강화석 ' + c.stones + '개</b> (보유 ' + state.stones + ') · <b class="gold">골드 ' + fmt(c.gold) + '</b> (보유 ' + fmt(state.gold) + ')</div>' +
      '<button class="btn btn-gold btn-lg" data-act="enh-do" data-uid="' + uid + '" data-back="' + (backCid || '') + '" ' + (state.stones < c.stones || state.gold < c.gold ? 'disabled' : '') + '>⬆ 강화 시도 (+' + (inst.enh + 1) + ' · 성공 ' + rate + '%)</button>' +
      '<button class="btn btn-red" style="width:100%;margin-top:6px" data-act="enh-boost-yt" data-uid="' + uid + '" data-back="' + (backCid || '') + '" ' + (boostOn || rate >= 100 ? 'disabled' : '') + '>' + (boostOn ? '🔥 강화 확률 +' + ENHANCE_BOOST_PCT + '% 적용 중' : '📺 유튜브 15초 보고 강화 확률 +' + ENHANCE_BOOST_PCT + '% (최대 100%)') + '</button>') +
    '</div><div style="display:flex;gap:6px;margin-top:8px"><button class="btn btn-ghost" style="flex:1" data-act="' + (backCid ? 'cd-eq-pick-back' : 'modal-close') + '" ' + (backCid ? 'data-cid="' + backCid + '" data-slot="' + it.slot + '"' : '') + '>‹ 돌아가기</button></div>';
  openSheet('장비 강화', html, { center: true });
}

/* =====================================================================
   소환 탭
   ===================================================================== */
const BANNER_BG = { char: 'assets/img/collab_arc09.webp', weapon: 'assets/img/weapon_emperor.webp', armor: 'assets/img/bg_fortress.webp', acc: 'assets/img/char_noel.webp', beast: 'assets/img/beast_samjoko.webp' };
function renderGachaTab() {
  const bid = UI.gachaBanner; const b = BANNERS[bid];
  const left = SHORTS.filter(s => !(state.daily.yt || []).includes(s.id)).length;
  let html = '<div class="view-pad">';
  html += '<div class="gacha-tabs">' + Object.keys(BANNERS).map(k => {
    const Bn = BANNERS[k];
    return '<button class="g-tab ' + (k === 'beast' ? 'beast ' : '') + (bid === k ? 'on' : '') + '" data-act="gtab" data-banner="' + k + '"><i>' + Bn.icon + '</i>' + Bn.label + '</button>';
  }).join('') + '</div>';
  const isCollabBanner = (bid === 'char' || bid === 'beast');
  const pity = state.gachaPity[bid] || 0;
  const toPity = Math.max(0, 50 - pity);
  html += '<div class="gacha-banner ' + (isCollabBanner ? 'collab ' : '') + 'g' + (isCollabBanner ? '4' : '3') + '">' +
    '<div class="gb-bg" style="background-image:url(\'' + BANNER_BG[bid] + '\')"></div>' +
    '<div class="gb-top"><div class="gb-kicker">5-TIER SUMMON · ' + b.label.toUpperCase() + '</div><div class="gb-featured">✨ ' + esc(b.featured) + '</div></div>' +
    '<div class="gb-in">' +
      '<div class="gb-title"><small>' + esc(b.sub) + '</small>' + esc(b.title) + '</div>' +
      '<div class="gb-desc">' + esc(b.desc) + '</div>' +
      '<div class="gb-rate">' + GRADES.slice().reverse().map((g, i) => { const r = GACHA_RATES[4 - i] * 100; return '<span style="color:' + g.color + ';border-color:' + g.color + '55">' + g.name + '(' + g.tier + ') ' + (r % 1 === 0 ? r : r.toFixed(1)) + '%</span>'; }).join('') + '</div>' +
      '<div class="gb-pity ' + (pity >= 40 ? 'hot' : '') + '">✨ 신기(신화) 확정까지 <b>' + toPity + '회</b>' + (pity >= 40 ? ' · ⚡ 소프트 천장 발동! 신기 확률 +' + Math.min(100, Math.round((pity - 39) * 12)) + '%' : ' (40뽑부터 확률 상승 → 50뽑 확정)') + '</div>' +
      '<div class="gb-btns">' +
        '<button class="btn-pull" data-act="pull" data-banner="' + bid + '" data-n="1" ' + (state.coins < PULL_COST_1 ? 'disabled' : '') + '>1회 소환<small>천부옥 ' + PULL_COST_1 + '</small></button>' +
        '<button class="btn-pull ten" data-act="pull" data-banner="' + bid + '" data-n="10" ' + (state.coins < PULL_COST_10 ? 'disabled' : '') + '>10연차 소환<small>천부옥 ' + PULL_COST_10 + ' · 보구 이상 1종 확정</small></button>' +
      '</div>' +
    '</div></div>';
  // 확률표 공개 (상시 표시)
  html += '<div class="rate-table"><div class="rt-head">📊 ' + esc(b.label) + ' 소환 확률표 (기본 · 5등급)</div>' +
    [['신기', '신화', 1.5, '#ff5d73', '50뽑 확정 천장 · 40뽑부터 소프트 천장'], ['영기', '전설', 8.5, '#ffb347', '최고 등급 다음'], ['보구', '영웅', 15, '#b07cff', '10연차 이상 1종 확정'], ['명품', '희귀', 30, '#4db8ff', ''], ['무명', '일반', 45, '#9aa7b8', '가장 자주 등장']].map(r => '<div class="rt-row"><span class="rt-badge" style="color:' + r[3] + ';border-color:' + r[3] + '66">' + r[0] + ' · ' + r[1] + '</span><b style="color:' + r[3] + '">' + r[2] + '%</b><small>' + r[4] + '</small></div>').join('') +
    '<div class="rt-note">' + (isCollabBanner ? '신기(신화) 등급 중 70%는 🌌 이세계 콜라보 / ✨ 특별 콜라보(한국 도깨비불 신수·황금천우·한지우 & 노에마·약선도사·아크-09·아스트라·루카·루미나). ' : '') + '뽑기 카운터는 배너별로 독립 적용됩니다. 현재 이 배너: ' + pity + '뽑 / 50뽑 확정 (확정까지 ' + toPity + '회)</div></div>';
  html += '<button class="gacha-youtube" data-act="goto-yt"><span class="gy-ic">📺</span><span><b>유튜브 쇼츠 15초 보고 천부옥 +' + YT_REWARD + ' 받기</b><small>하루 5개 시청 가능 (오늘 ' + left + '개 남음) — 우리 채널 최신 쇼츠</small></span><span class="gy-go">보러 가기 ›</span></button>';
  html += '<details class="rate-details"><summary>확률·천장·중복·분해 상세 보기</summary>' +
    '<p>· 등급 확률(5종 공통 기본): 무명(일반) 45% · 명품(희귀) 30% · 보구(영웅) 15% · 영기(전설) 8.5% · 신기(신화) 1.5%</p>' +
    '<p>· <b>천장</b>: 배너별 40뽑부터 소프트 천장(뽑을수록 신기 확률 +12%p씩 상승) → 50뽑째 신기(최고 등급) 확정. 신기가 나오면 카운터 초기화.</p>' +
    '<p>· 10연차 소환 시 보구(영웅) 이상 1종을 확정 지급합니다.</p>' +
    '<p>· <b>중복 동료</b>는 인연 포인트 +50 또는 천부인 거울 파편 +2로 자동 변환(거울 40개 완성 시 인연 포인트 +50 고정). <b>중복 신수</b>는 ★성급 돌파(최대 ★5, 버프·강림 위력 +15%/★) 후 ★5 초과분은 천부옥·강화석으로 환급.</p>' +
    '<p>· 남는 장비는 [파티·육성 → 장비]에서 분해해 강화석·골드로 환급할 수 있습니다.</p>' +
    '<p>· 천부옥은 100% 게임 내 무료 재화입니다. 엘리트·보스 스테이지와 유튜브 쇼츠 15초 시청으로만 획득하며 실제 결제가 없습니다. 누적 소환: 동료 ' + (state.gacha.char || 0) + ' · 무기 ' + (state.gacha.weapon || 0) + ' · 방어구 ' + (state.gacha.armor || 0) + ' · 장신구 ' + (state.gacha.acc || 0) + ' · 신수 ' + (state.gacha.beast || 0) + '</p>' +
    '</details>';
  html += '<p class="gacha-foot">💡 17스테이지(2-9)부터는 난이도가 크게 올라갑니다. 동료·장비 3슬롯·신수·비급·경지 돌파를 고루 갖춰야 돌파할 수 있어요.</p>';
  return html + '</div>';
}

function showGachaResult(bannerId, results) {
  const isChar = bannerId === 'char', isBeast = bannerId === 'beast';
  const cards = results.map((r, i) => {
    const obj = r.obj || (isChar ? CHARS[r.id] : isBeast ? beastById(r.id) : itemById(r.id));
    const collab = !!(obj && obj.collab);
    const g = GRADES[r.grade];
    let art = '';
    if (isChar) art = obj.img ? '<img src="' + obj.img + '" alt="">' : '<div class="sig" style="color:' + (obj.color || g.color) + '">' + esc(obj.glyph || obj.name.charAt(0)) + '</div>';
    else if (isBeast) art = obj.img ? '<img src="' + obj.img + '" alt="">' : '<div class="sig" style="color:' + obj.color + '">' + esc(obj.glyph) + '</div>';
    else art = '<div class="grc-ico" style="color:' + g.color + '">' + itemGlyph(obj) + '</div>';
    const sub = isChar ? obj.role : isBeast ? ('강림기 「' + obj.active.name + '」') : statsText(obj.stats);
    const badge = r.new ? '<span class="grc-new">NEW</span>' : '<span class="grc-badge dup">중복</span>';
    const tag = collab ? '<span class="gr-collab-tag">' + esc(obj.tag || (isChar ? '🌌 이세계 콜라보' : '✨ SPECIAL COLLAB')) + '</span>' : '';
    return '<div class="gr-card g' + r.grade + (collab ? ' collab' : '') + '" style="animation-delay:' + (i * 0.06) + 's">' +
      '<div class="grc-glow"></div>' + tag + badge +
      '<div class="grc-art">' + art + '</div>' +
      '<div class="grc-body"><div class="grc-grade">' + g.name + ' · ' + g.tier + (isBeast || isChar ? ' · ★' : '') + '</div><div class="grc-name">' + esc(obj.name) + '</div><div class="grc-sub">' + esc(sub) + (r.guaranteed ? ' · 확정' : '') + '</div>' +
      (r.dup && r.msg ? '<div class="grc-sub" style="color:#ffd76b">' + esc(r.msg) + '</div>' : '') + '</div></div>';
  }).join('');
  const bname = BANNERS[bannerId].label;
  const html = '<div class="result-layer">' +
    '<div class="rl-head"><small>' + esc(bname.toUpperCase()) + ' SUMMON RESULT</small><h3>' + (results.length === 10 ? '10연차 소환 결과' : '소환 결과') + '</h3></div>' +
    '<div class="rl-grid ten">' + cards + '</div>' +
    '<div class="rl-btns">' +
      '<button class="btn btn-gold" data-act="result-again" data-banner="' + bannerId + '" data-n="' + results.length + '" ' + (state.coins < (results.length === 10 ? PULL_COST_10 : PULL_COST_1) ? 'disabled' : '') + '>↻ 한 번 더 (' + results.length + '회)</button>' +
      '<button class="btn btn-ghost" data-act="modal-close">확인</button>' +
    '</div></div>';
  const mr = $('#modal-root'); mr.classList.remove('hidden'); mr.classList.remove('center'); mr.innerHTML = html;
  UI.modal = { type: 'result' };
}

/* =====================================================================
   도감·상점 탭
   ===================================================================== */
function renderShopTab() {
  const sub = UI.shopSub;
  let html = '<div class="view-pad">';
  html += '<div class="seg">' + [['shop', '🛒 상점'], ['codex', '📖 도감'], ['settings', '⚙ 설정·안내']].map(([k, l]) => '<button class="seg-btn ' + (sub === k ? 'on' : '') + '" data-act="shop-sub" data-sub="' + k + '">' + l + '</button>').join('') + '</div>';
  if (sub === 'shop') html += renderShopHTML();
  else if (sub === 'codex') html += renderCodexHTML();
  else html += renderSettingsHTML();
  return html + '</div>';
}

function renderShopHTML() {
  const ytDone = state.daily.yt || [];
  const usedCp = state.usedCoupons || [];
  let html = '<div class="coupon-box"><h3>🎁 비밀 암호(쿠폰) 입력</h3><p>유튜브 쇼츠 고정댓글에 숨겨진 암호를 입력하면 천부옥·강화석을 드려요! (대소문자·공백 무관)</p>' +
    '<div class="coupon-row"><input id="coupon-input" type="text" maxlength="24" placeholder="암호 입력 (예: KMYTH2026)" autocomplete="off" spellcheck="false" enterkeyhint="done"><button class="btn btn-gold" data-act="coupon-apply">등록</button></div>' +
    (usedCp.length ? '<div class="coupon-used">사용한 암호: ' + usedCp.map(esc).join(' · ') + '</div>' : '') + '</div>';
  html += '<div class="shorts-box"><h3>📺 유튜브 쇼츠 15초 보고 천부옥 받기</h3><p>우리 채널(보노 · 하루한입 건강 · 웃고있는AI · SnapLaugh · 삼전닉스 데일리)의 최신 쇼츠를 15초 시청하면 쇼츠당 <b>천부옥 +' + YT_REWARD + '</b>! 하루 5개(최대 +' + (YT_REWARD * 5) + ')까지 받을 수 있어요.</p>' +
    '<div class="shorts-list">' + SHORTS.map(s => {
      const done = ytDone.includes(s.id);
      return '<button class="short-card" data-act="yt-open" data-id="' + s.id + '">' +
        '<div class="sc-thumb" style="background-image:url(\'https://i.ytimg.com/vi/' + s.id + '/hqdefault.jpg\'),linear-gradient(135deg,' + s.color + '55,#0a121b)"></div>' +
        '<div class="sc-info"><div class="sc-ch" style="color:' + s.color + '">' + esc(s.ch) + ' ' + esc(s.handle) + '</div><div class="sc-title">' + esc(s.title) + '</div></div>' +
        '<span class="sc-state ' + (done ? 'done' : '') + '">' + (done ? '시청 완료 ✓' : '15초 → +' + YT_REWARD) + '</span></button>';
    }).join('') + '</div></div>';

  const cats = ['승급환', '치료약', '신비환', '재료', '비급'];
  cats.forEach(cat => {
    const items = SHOP_ITEMS.filter(i => i.tag === cat);
    html += '<div class="shop-cat">' + (cat === '승급환' ? '⚡ ' : cat === '치료약' ? '💊 ' : cat === '신비환' ? '🧪 ' : cat === '재료' ? '💎 ' : '📜 ') + cat + '</div><div class="shop-list">';
    items.forEach(it => {
      const g = it.id.startsWith('pill_') ? PILLS.find(p => p.id === it.id) : it.id.startsWith('potion_') ? POTIONS.find(p => p.id === it.id) : it.id.startsWith('sinbi_') ? SINBI.find(p => p.id === it.id) : null;
      const grade = g ? g.grade : (it.id === 'bookbox' ? 3 : 1);
      const canAfford = it.currency === 'coins' ? state.coins >= it.price : state.gold >= it.price;
      const curLabel = it.currency === 'coins' ? '천부옥' : '골드';
      const own = state.items[it.id] || 0;
      html += '<div class="shop-row g' + grade + '"><div class="shop-ico">' + (cat === '승급환' ? '丹' : cat === '치료약' ? '藥' : cat === '신비환' ? '丸' : cat === '재료' ? '晶' : '卷') + '</div>' +
        '<div class="shop-info"><b>' + esc(it.name) + (own ? ' <span class="muted" style="font-size:9.5px">보유 ' + own + '</span>' : '') + '</b><small>' + esc(it.desc) + '</small></div>' +
        '<button class="shop-buy" data-act="buy" data-id="' + it.id + '" ' + (canAfford ? '' : 'disabled') + '>' + fmt(it.price) + '<small>' + curLabel + '</small></button></div>';
    });
    html += '</div>';
  });
  html += '<p class="gacha-foot">골드·천부옥은 스테이지, 천마탑, 오프라인 보상, 유튜브 쇼츠 15초 시청으로 무료로 얻습니다.</p>';
  return html;
}

function renderCodexHTML() {
  const c = codexCounts();
  const cb = codexBonus();
  let html = '<div class="codex-head"><div class="cx-ring" style="--p:' + c.pct + '%"><b>' + c.pct + '%</b></div><div class="cx-info"><b>도감 달성률 ' + c.seen + ' / ' + c.total + '종</b><small>모을수록 파티 전체 영구 스탯 보너스! 현재 적용: ' + (Object.keys(cb).length ? Object.keys(cb).map(k => ({ atk: '공격', hp: '생명', def: '방어', spd: '속도', all: '전체' }[k] || k) + ' +' + cb[k] + '%').join(' · ') : '아직 없음') + '</small></div></div>';
  html += '<div class="codex-tiers">' + CODEX_TIERS.map(t => {
    const on = c.pct >= t.pct; const claimed = (state.codexClaimed || []).includes(t.pct);
    const bonusTxt = Object.keys(t.bonus).map(k => ({ atk: '공격', hp: '생명', def: '방어', spd: '속도', all: '전체' }[k] || k) + '+' + t.bonus[k] + '%').join(' ');
    return '<div class="ctier ' + (on ? 'on' : '') + '"><span class="ct-pct">' + t.pct + '%</span><span class="ct-name">' + t.name + '</span><span class="ct-bonus">' + bonusTxt + '</span>' +
      (claimed ? '<button class="ct-claim" disabled>수령 완료</button>' : '<button class="ct-claim" data-act="codex-claim" data-pct="' + t.pct + '" ' + (on ? '' : 'disabled') + '>+' + t.reward + ' 옥</button>') + '</div>';
  }).join('') + '</div>';
  html += '<div class="seg" style="margin-bottom:8px">' + [['chars', '동료'], ['weapon', '무기'], ['armor', '방어구'], ['acc', '장신구'], ['beasts', '신수']].map(([k, l]) => '<button class="seg-btn ' + (UI.codexTab === k ? 'on' : '') + '" data-act="codex-tab" data-tab="' + k + '">' + l + '</button>').join('') + '</div><div class="codex-grid">';
  const tb = UTCOLLECT(); function UTCOLLECT() { return UI.codexTab; }
  if (tb === 'chars') {
    Object.keys(CHARS).sort((a, b) => CHARS[b].grade - CHARS[a].grade).forEach(cid => {
      const C = CHARS[cid]; const owned = !!(state.seen.chars && state.seen.chars[cid]);
      html += '<div class="codex-card g' + C.grade + (owned ? ' owned' : '') + (C.collab ? ' collab' : '') + '"><div class="cc-photo">' + (owned ? charPhotoHTML(cid) : (C.img ? '<img src="' + C.img + '" alt="">' : '<div class="sig">' + esc(C.glyph || '?') + '</div>') + '<div class="cc-q">?</div>') + '<span class="cc-grade">' + GRADES[C.grade].name + '</span></div><div class="cc-name">' + (owned ? esc(C.name) : '??? 미발견') + '</div></div>';
    });
  } else if (tb === 'beasts') {
    BEASTS.slice().sort((a, b) => b.grade - a.grade).forEach(b => {
      const owned = !!(state.seen.beasts && state.seen.beasts[b.id]);
      html += '<div class="codex-card g' + b.grade + (owned ? ' owned' : '') + (b.collab ? ' collab' : '') + '"><div class="cc-photo">' + (owned ? (b.img ? '<img src="' + b.img + '" alt="">' : '<span class="sig" style="color:' + b.color + '">' + b.glyph + '</span>') : '<span class="sig">' + b.glyph + '</span><div class="cc-q">?</div>') + '<span class="cc-grade">' + GRADES[b.grade].name + '</span></div><div class="cc-name">' + (owned ? esc(b.name) : '??? 미발견') + '</div></div>';
    });
  } else {
    EQUIP_ITEMS.filter(i => i.slot === tb).sort((a, b) => b.grade - a.grade).forEach(it => {
      const owned = !!(state.seen.items && state.seen.items[it.id]);
      html += '<div class="codex-card g' + it.grade + (owned ? ' owned' : '') + '"><div class="cc-photo">' + (owned ? '<span class="sig">' + itemGlyph(it) + '</span>' : '<span class="sig">' + itemGlyph(it) + '</span><div class="cc-q">?</div>') + '<span class="cc-grade">' + GRADES[it.grade].name + '</span></div><div class="cc-name">' + (owned ? esc(it.name) : '??? 미발견') + '</div></div>';
    });
  }
  html += '</div>';
  return html;
}

function renderSettingsHTML() {
  const vm = state.settings.videoMode;
  let html = '<div class="settings-box">' +
    '<div class="set-row" style="flex-direction:column;align-items:stretch;gap:6px"><div class="sr-info"><b>🔊 사운드 (음악 · 타격음 분리)</b><small>BGM 「Still Waters」·「도깨비 난장」 은은한 리마스터 루프 / 타격·스킬 효과음 — 둘을 완전히 따로 켜고 끌 수 있습니다.</small></div>' +
      '<div class="sound-grid">' + SOUND_MODES.map(m => '<button class="sound-opt ' + (soundModeId() === m.id ? 'on' : '') + '" data-act="sound-mode" data-mode="' + m.id + '"><span class="so-ic">' + m.icon + '</span><b>' + m.label + '</b></button>').join('') + '</div>' +
      '<div class="vol-row"><span>🎚 BGM 볼륨</span><input id="bgm-vol" type="range" min="0" max="0.6" step="0.02" value="' + (state.settings.bgmVol != null ? state.settings.bgmVol : 0.26) + '"><b id="bgm-vol-val">' + Math.round((state.settings.bgmVol != null ? state.settings.bgmVol : 0.26) * 100) + '%</b></div>' +
      '<div style="font-size:9.5px;color:var(--dim);line-height:1.45">기본 음량은 26%로 은은하게 설정되어 있습니다. 상단 🔊 버튼을 누르면 전투·어느 화면에서든 4가지 모드를 원터치로 고를 수 있어요.</div></div>' +
    (state.master ? '<div class="set-row" style="flex-direction:column;align-items:stretch;gap:6px"><div class="sr-info"><b>' + MASTER_TITLE + ' 마스터 모드 활성</b><small>전용 GM 패널에서 재화 지급·전체 스테이지 해금 등 테스트 기능을 쓸 수 있습니다.</small></div><button class="btn btn-gold" data-act="gm-open">🛠 GM 패널 열기</button></div>' : '') +
    '<div class="set-row" style="flex-direction:column;align-items:stretch;gap:6px"><div class="sr-info"><b>🎬 필살기 풀영상 연출 (3단계)</b><small>' + esc(VIDEO_MODES.find(v => v.id === vm).desc) + '</small></div>' +
      '<div class="seg" style="margin-bottom:0">' + VIDEO_MODES.map(v => '<button class="seg-btn ' + (vm === v.id ? 'on' : '') + '" data-act="video-mode" data-mode="' + v.id + '">' + v.label + '</button>').join('') + '</div>' +
      '<div style="font-size:9.5px;color:var(--dim);line-height:1.45">ON: 모든 궁합기·신수 강림 풀스크린 컷인/영상 · 스마트: 오늘 첫 1회와 보스 브레이크 시에만 · OFF: 빠른 배너만. 전투 중 상단 🎬 버튼으로도 3단 순환 가능합니다.</div></div>' +
    '<div class="set-row"><div class="sr-info"><b>전투 1배속 / 2배속 · AUTO</b><small>전투 화면 상단에서 즉시 전환됩니다. AUTO는 신수 강림 → 궁합기 → 무공 순으로 자동 사용합니다.</small></div><span class="pill">' + state.settings.speed + '배속</span></div>' +
    '<div class="set-row"><div class="sr-info"><b>저장 데이터</b><small>localStorage 즉시 자동 저장 · 호명 ' + esc(state.nickname || rankName()) + ' · ID ' + esc(state.userId || '-') + ' · 마지막 접속 ' + esc(state.daily.date) + ' · 무한 등반 최고 ' + (state.tower.best || 0) + '층 · 도감 ' + codexCounts().pct + '% · 거울 파편 ' + mirrorFrags() + '/40 · 인연 ' + (state.bondPoints || 0) + 'P</small></div><button class="btn btn-xs red" data-act="reset-save">초기화</button></div>' +
    '</div>';
  if (!state.master) html += '<div class="master-box"><b>👑 운영자 마스터 인증</b><small>단 1명 전용 마스터 코드를 입력하면 ' + MASTER_TITLE + ' ID와 GM 패널이 열립니다.</small><div class="coupon-row"><input id="master-code-input" type="text" placeholder="마스터 코드" autocomplete="off" spellcheck="false"><button class="btn btn-gold" data-act="master-login">인증</button></div></div>';
  html += '<div class="sec-head"><h2>📞 도움말 · 고객센터</h2><small>앱 심사·이용자 문의 대응</small></div><div class="support-box">' +
    '<button class="btn btn-gold" style="flex:1" data-act="open-support">📞 고객센터 / 버그·문의</button>' +
    '<button class="btn btn-ghost" style="flex:1" data-act="open-privacy">🔒 개인정보 처리방침</button>' +
    '</div>';
  html += '<div class="guide"><h3>📜 게임 안내</h3>' +
    '<p><b>① 32 스테이지</b> — 제1장 1-1~1-8, 제2장 2-1~2-9, 제3장 3-1~3-10, 제4장(최종결전) 4-1~4-5. 1~16스테이지는 쾌적한 초보·성장 구간, <b>17스테이지(2-9)부터 난이도가 급상승</b>해 뽑기·장비·신수·비급·경지 돌파·궁합 전략이 필요합니다.</p>' +
    '<p><b>② 5종 소환</b> — 동료 / 무기 / 방어구 / 장신구 / 신수. 모두 무명(일반) → 명품(희귀) → 보구(영웅) → 영기(전설) → 신기(신화) 5등급이며 10연차는 보구 이상 1종 확정. 신기 등급에는 🌌 [이세계 콜라보] 오리지널 캐릭터(아크-09·아스트라·루카·루미나)와 ✨ 콜라보(한지우 & 노에마·약선도사·한국 도깨비불 신수·황금천우)가 등장합니다.</p>' +
    '<p><b>③ 일일 한도</b> — 엘리트 보상 8회/일, 보스 보상 3회/일(승리 시 차감, 패배 시 차감 없음, 매일 자정 리셋). 한도를 다 써도 <b>천마탑(무한 등반)</b>과 유튜브 15초 시청이 계속 열려 있습니다.</p>' +
    '<p><b>④ 유튜브 15초 보상</b> — 쇼츠 시청 15초마다 천부옥 +' + YT_REWARD + ' (하루 5개). 17스테이지 이상·보스전 전멸 시 하루 2회 <b>유튜브 15초 보고 체력 50% 부활 이어하기</b>를 쓸 수 있고, 오프라인 보상도 15초 시청으로 2배 수령!</p>' +
    '<p><b>⑤ 성장 루프</b> — 레벨업(자유 스탯 3P) + 무공 7경지 × 9층(삼류→이류→일류→절정→초절정→화경→현경, 9층에서 레벨업 정지 → 돌파단으로 돌파) + 장비 3슬롯(무기/방어구/장신구) 각각 강화(+10)·분해 + 신비환 5등급 영구 강화 + 무공법서 비급 스킬 해금 + 신수 성급 돌파.</p>' +
    '<p><b>⑥ 전투</b> — 전열 2(피격↑·방어+15%·반격)·후열 3(피격↓·공격+10%·기력+10%), 진법 4종(기본/학익진/철벽진/일점돌파진), 엘리트·보스의 <b>약점 격파 실드</b>(3~5칸 → 0이면 1턴 기절 + 피해 2배 + 인연 게이지 +25%), 1·2배속·AUTO. <b>상태이상 연계</b>: 무공·궁합으로 화상·빙결·감전·출혈을 부여하고, 해당 상태의 적을 연계 속성(불·빙/수·뢰·풍/암)으로 타격하면 『화염 폭풍!』·『빙하 붕괴!』·『뇌전 파쇄!』·『혈염 참격!』 추가 피해가 터집니다.</p>' +
    '<p><b>⑦ 인연(궁합) 게이지 「인연 폭발」</b> — 궁합 쌍 같은 턴 공격 +12, 궁합 스킬 사용 +20, 궁합 쌍 피격 +6, 일반 파티 +6. 100% 도달 시 합체 필살기 「인연 폭발」(궁합 쌍 280% + 전용 연출, 궁합 쌍이 없으면 일반 180%). <b>인연 포인트</b>는 궁합 쌍 동반 승리 +10, 중복 동료 +50으로 쌓이며 0/50/150/300/500에서 레벨 업 (SD 속마음 대사 · 컷신 · 코스튬 색상 · 스탯 보너스).</p>' +
    '<p><b>⑧ 천부인 거울 유물 & 실패 보정</b> — 8칸 × 칸당 파편 5개 = 40파편. 보스 클리어 확정 1개 · 엘리트 35% · 천마탑 5층 +2. 칸마다 공격+3% → 체력+3% → 인연 게이지+20% → 공격+6% → 치명+5% → 체력+6% → 필살기 피해+10% → 8칸 최종 합공. 같은 스테이지 <b>3패 시</b> 다음 도전은 거울 파편 확정 + 적 체력 -5% 완화 선택지가 표시됩니다.</p>' +
    '<p><b>⑨ 수집·방치·천장</b> — 도감 달성률 보너스 + 코인 보상. 오프라인 보상은 최대 12시간, 시간당 천부옥 = 최고 클리어 스테이지 × 10이며 복귀 팝업에서 일반 수령 또는 유튜브 15초 2배 수령(하루 3회). 5종 소환은 40뽑부터 소프트 천장 → 50뽑 최고 등급 확정(배너별 독립 카운터, 확률표 공개).</p>' +
    '<p><b>⑩ 비밀 암호 & 용병 체험</b> — 상점의 🎁 비밀 암호(쿠폰) 칸에 유튜브 쇼츠 고정댓글의 암호(예: KMYTH2026 · CODEZERO · BONO100 · SNAPLAUGH)를 입력하면 천부옥·강화석 지급! 15스테이지 이후 또는 스테이지 패배 시, 하루 1회 신기급 콜라보 동료/신수를 무료 용병으로 체험 출격할 수 있습니다.</p>' +
    '<h3>🎨 저작권 · 자산 안내</h3>' +
    '<p>이 게임의 모든 캐릭터·신수·스토리·스킬·명칭·일러스트는 100% 자체 제작 오리지널 IP입니다. K-삼국시대 세계관 기준 스틸(v4 남매·조연 4인), 세계관 에셋, 공식 마스코트(한국 도깨비불 신수 아트토이), 조선팝 음원(도깨비 난장·Still Waters), 콜드오픈 영상 클립을 웹용으로 최적화해 사용했습니다. 외부 타사 캐릭터·저작물은 포함되지 않습니다.</p>' +
    '</div>';
  return html;
}

/* =====================================================================
   🏆 천하제일 랭킹 & ⚔️ 강호 비무대회
   ===================================================================== */
function renderRankTab() {
  const axis = UI.rankAxis || 'power';
  const list = rankingEntries(axis);
  const me = list.find(e => e.isMe) || list[0];
  const dr = rankDailyReward();
  const usedDaily = !!state.daily.rankClaimed;
  let html = '<div class="view-pad">';
  html += '<div class="rank-me">' +
    '<div class="rm-top"><div class="rm-name">🏆 ' + esc(rankName()) + ' <button class="btn btn-xs" data-act="rank-name-open">✏️ 닉네임</button></div><div class="rm-power">' + fmt(me.power) + '</div></div>' +
    '<div class="rm-grid">' +
      '<div class="rm-cell"><small>전투력</small><b>' + fmt(me.power) + '</b><em>' + myRank('power') + '위</em></div>' +
      '<div class="rm-cell"><small>최고 스테이지</small><b>' + me.stage + '</b><em>' + myRank('stage') + '위</em></div>' +
      '<div class="rm-cell"><small>천마탑</small><b>' + me.tower + '층</b><em>' + myRank('tower') + '위</em></div>' +
      '<div class="rm-cell"><small>비무 포인트</small><b>' + fmt(me.pts) + 'P</b><em>' + myRank('pvp') + '위</em></div>' +
    '</div>' +
    '<div class="rm-rewards">' +
      RANK_REWARDS_ONETIME.map(r => {
        const claimed = !!(state.rankRewards && state.rankRewards[r.key]); const reached = myRank('power') <= r.rank;
        return '<button class="rank-rw ' + (claimed ? 'done' : reached ? 'ready' : '') + '" data-act="rank-claim" data-key="' + r.key + '" ' + ((!reached || claimed) ? 'disabled' : '') + '>' + r.name + ' ' + (claimed ? '수령 ✓' : '+' + r.coins + '옥 +' + r.stones + '석') + '</button>';
      }).join('') +
      '<button class="rank-rw daily ' + (usedDaily ? 'done' : 'ready') + '" data-act="rank-daily-claim" ' + (usedDaily ? 'disabled' : '') + '>일일 ' + dr.label + ' 보상 ' + (usedDaily ? '수령 ✓' : '+' + dr.coins + '옥 +' + dr.stones + '석') + '</button>' +
    '</div>' +
    '<p class="daily-note">전투력 Top 10 · Top 3 · 1위 달성 시 일회성 칭호·보상! 일일 랭킹 보상은 매일 자정(KST)에 다시 받을 수 있습니다. (현재 전투력 순위 ' + myRank('power') + '위 / ' + list.length + '명)</p>' +
    '</div>';
  html += '<div class="seg rank-seg">' + [['power', '🏆 전투력'], ['stage', '🗺 스테이지'], ['tower', '🗼 천마탑'], ['pvp', '⚔️ 비무대회']].map(([k, l]) => '<button class="seg-btn ' + (axis === k ? 'on' : '') + '" data-act="rank-axis" data-axis="' + k + '">' + l + '</button>').join('') + '</div>';
  if (axis === 'pvp') {
    html += '<div class="pvp-banner"><b>⚔️ 강호 비무대회 — 5:5 비동기 PvP</b><p>랭킹 상대의 <b>수비 덱 스냅샷</b>에 내 5인 파티로 도전! 승리 시 <b>비무 랭킹 포인트</b>와 <b>천부옥 +' + PVP_REWARD.coins + ' · 강화석 +' + PVP_REWARD.stones + '</b>(하루 ' + PVP_REWARD.dailyLimit + '회 보상)을 받습니다. 패배 시 포인트 -' + PVP_REWARD.lose + '.</p><div class="pvp-stat">내 비무 포인트 <b>' + fmt(me.pts) + 'P</b> · 전적 ' + ((state.pvpStats && state.pvpStats.wins) || 0) + '승 ' + ((state.pvpStats && state.pvpStats.losses) || 0) + '패 · 오늘 보상 ' + ((state.daily.pvpUsed || 0)) + '/' + PVP_REWARD.dailyLimit + '</div></div>';
  }
  html += '<div class="rank-list">' + list.map(e => {
    const main = axis === 'power' ? fmt(e.power) : axis === 'stage' ? e.stage + ' <small>(' + e.stageCum + '/32)</small>' : axis === 'tower' ? e.tower + '층' : fmt(e.pts) + 'P';
    const sub = axis === 'power' ? (e.stage + ' · ' + e.tower + '층') : (fmt(e.power) + ' · ' + e.tower + '층');
    return '<div class="rank-row ' + (e.isMe ? 'me ' : '') + (e.rank <= 3 ? 'top' + e.rank : '') + '" ' + (e.isMe ? '' : 'data-act="pvp-confirm" data-id="' + e.id + '" role="button" tabindex="0"') + '>' +
      '<div class="rr-rank">' + (e.rank === 1 ? '🥇' : e.rank === 2 ? '🥈' : e.rank === 3 ? '🥉' : e.rank) + '</div>' +
      '<div class="rr-info"><div class="rr-name">' + esc(e.name) + (e.isMe ? ' <span class="me-badge">나</span>' : '') + '</div><div class="rr-title">' + esc(e.title) + '</div></div>' +
      '<div class="rr-right"><b>' + main + '</b><small>' + sub + '</small></div>' +
      (e.isMe ? '' : '<span class="rr-go">⚔️</span>') + '</div>';
  }).join('') + '</div>';
  html += '<p class="daily-note">상대를 누르면 수비 덱(pvp_deck_v1 스냅샷)을 확인하고 5:5 비무대회에 도전할 수 있습니다. 내 수비 덱 스냅샷도 자동 저장됩니다.</p>';
  return html + '</div>';
}
function openPvpConfirm(defId) {
  const def = opponentByDefId(defId); if (!def) return;
  const snap = rankerSnapshot(def);
  const gain = pvpPointsForWin(def.pts || 0);
  const used = state.daily.pvpUsed || 0;
  const myPow = partyPower();
  const gap = snap.power / Math.max(1, myPow);
  const gapTxt = myPow >= snap.power
    ? '압도적 우세! 내 전투력 ' + (snap.power ? (myPow / snap.power).toFixed(1) + '배' : '무한대')
    : (gap > 1.6 ? '전투력 차이가 큽니다 (상대가 ' + gap.toFixed(1) + '배)' : gap > 1.15 ? '상대가 조금 더 강합니다 (상대가 ' + gap.toFixed(2) + '배)' : '호각입니다! (상대 대비 ' + Math.round(myPow / snap.power * 100) + '%)');
  const deckHTML = snap.deck.map(d => '<div class="pvp-deck-card g' + d.grade + '">' + (d.img ? '<img src="' + d.img + '" alt="">' : '<span class="sig">' + esc(d.glyph) + '</span>') + '<b>' + esc(d.name) + '</b><small>Lv.' + d.lv + ' · ' + (GRADES[d.grade] ? GRADES[d.grade].name : '') + '</small></div>').join('');
  const html = '<div class="pvp-confirm-head"><div class="pc-title"><b>' + esc(def.name) + ' · ' + esc(def.title) + '</b><small>전투력 ' + fmt(def.power) + ' · ' + def.stage + ' · 천마탑 ' + def.tower + '층 · 비무 ' + fmt(def.pts) + 'P</small></div></div>' +
    '<div class="bl" style="font-size:10.5px;font-weight:900;color:var(--gold);margin:0 2px 4px">상대 수비 덱 (5인 저장 스냅샷)</div>' + '<div class="pvp-deck">' + deckHTML + '</div>' +
    '<div class="sd-warn" style="' + (gap > 1.6 ? 'background:rgba(255,93,108,.12);border-color:rgba(255,93,108,.5);color:#ffd4d8' : 'background:rgba(95,214,139,.1);border-color:rgba(95,214,139,.45);color:#c9f7d9') + '"><b>' + (gap > 1.6 ? '⚠️ ' : '✅ ') + gapTxt + '</b>승리 보상: 🏆 비무 랭킹 포인트 +' + gain + ' · ' + (used < PVP_REWARD.dailyLimit ? '천부옥 +' + PVP_REWARD.coins + ' · 강화석 +' + PVP_REWARD.stones + ' (오늘 ' + used + '/' + PVP_REWARD.dailyLimit + ')' : '일일 코인 보상 소진 (포인트만 적립)') + '</div>' +
    '<div class="pvp-confirm-btns"><button class="btn btn-red btn-lg" data-act="pvp-start" data-id="' + def.id + '">⚔️ 5:5 비무대회 도전!</button><button class="btn btn-ghost" data-act="modal-close">닫기</button></div>';
  openSheet('⚔️ 강호 비무대회 — 상대 수비 덱 확인', html, { center: true });
}
function startPvpBattle(defId) {
  const def = opponentByDefId(defId); if (!def) return;
  const snap = rankerSnapshot(def);
  const pseudo = { id: 'pvp', name: snap.nickname + '의 수비 덱', type: 'pvp', cum: 24, rec: snap.power, bg: 'assets/img/bg_fortress.webp', ch: 2, idx: 1, enemies: [], hardZone: true };
  closeModal();
  startBattle(pseudo, { pvp: { snapshot: snap, defId: defId } });
}

/* =====================================================================
   모달 공통
   ===================================================================== */
function openSheet(title, html, opts) {
  opts = opts || {};
  const mr = $('#modal-root');
  mr.classList.remove('hidden');
  mr.classList.toggle('center', !!opts.center);
  mr.innerHTML = '<div class="backdrop" data-act="modal-close"></div><div class="sheet" style="' + (opts.wide ? 'max-height:92%' : '') + '"><div class="sheet-head"><h3>' + title + '</h3><button class="sh-close" data-act="modal-close" aria-label="닫기">✕</button></div><div class="sheet-body">' + html + '</div></div>';
  UI.modal = { type: 'sheet', title: title };
}
function openCenter(title, bodyHTML) { openSheet(title, bodyHTML, { center: true }); }
function closeModal() {
  const ts = $('#title-screen'); if (ts) ts.classList.remove('nick-open');
  if (UI.yt && UI.yt.timer) { clearInterval(UI.yt.timer); UI.yt.timer = null; }
  UI.yt = null;
  const mr = $('#modal-root');
  mr.classList.add('hidden'); mr.classList.remove('center'); mr.innerHTML = '';
  UI.modal = null;
}

/* ---------------- 오프라인 보상 팝업 ---------------- */
function openOfflinePopup() {
  const rw = state.offlinePending; if (!rw) return;
  const h = Math.floor(rw.seconds / 3600), m = Math.floor((rw.seconds % 3600) / 60);
  const used2x = state.daily.offline2x || 0; const can2x = used2x < OFFLINE_2X_DAILY;
  let pillsTxt = '';
  for (const id in (rw.pills || {})) if (rw.pills[id] > 0) pillsTxt += '<span class="pill gold">' + esc(itemName(id)) + ' ×' + rw.pills[id] + '</span>';
  const body = '<div style="text-align:center;padding:4px 0 10px">' +
    '<div style="font-size:44px;line-height:1">🌙</div>' +
    '<h3 style="margin:6px 0 2px;font-family:var(--serif);font-size:20px;color:#ffe9bd">오프라인 수련 보상</h3>' +
    '<p style="font-size:11.5px;color:#dbe5ef;margin:0 0 6px">자리를 비운 <b>' + (h ? h + '시간 ' : '') + m + '분</b> 동안 파티가 수련을 쌓았습니다! (최대 12시간)</p>' +
    '<p style="font-size:10.5px;color:#9fd6ff;margin:0 0 8px;font-weight:800">시간당 천부옥 = 최고 클리어 스테이지 × 10 (현재 ' + rw.perHourCoin + '개/시간)</p>' +
    '<div class="sd-rw-list" style="justify-content:center;margin-bottom:10px">' +
    '<span class="pill green">천부옥 +' + fmt(rw.coins) + '</span><span class="pill gold">골드 +' + fmt(rw.gold) + '</span><span class="pill blue">강화석 +' + fmt(rw.stones) + '</span>' + pillsTxt + '</div>' +
    '<button class="btn btn-gold btn-lg" data-act="offline-claim" data-mult="1">일반 수령 (+1배)</button>' +
    '<button class="btn btn-red btn-lg" style="margin-top:7px" data-act="offline-2x" ' + (can2x ? '' : 'disabled') + '>📺 유튜브 15초 보고 2배 수령! (오늘 ' + used2x + '/' + OFFLINE_2X_DAILY + ')</button>' +
    '<p class="daily-note" style="margin-top:8px">' + (can2x ? '유튜브 쇼츠 15초 시청 후 2배 보상을 받을 수 있어요. (하루 3회)' : '오늘 2배 수령(3/3)을 모두 사용했어요. 일반 수령만 가능합니다.') + '</p>' +
    '</div>';
  openSheet('🌙 오프라인 수련 보상', body, { center: true });
}

/* ---------------- 천부인 거울 조각 모달 ---------------- */
function openMirrorModal() {
  const frags = mirrorFrags(); const slots = mirrorSlots();
  const mb = mirrorBonus();
  let html = '<div style="text-align:center;margin-bottom:9px"><div style="font-size:36px">🪞</div><h4 style="margin:3px 0;font-family:var(--serif);font-size:18px;color:#ffe9bd">천부인(청동거울) 유물 ' + frags + ' / 40 파편</h4>' +
    '<p style="font-size:11px;color:#dbe5ef;line-height:1.45;margin:2px 0 6px">8칸 × 칸당 파편 5개.<br>보스 클리어 확정 1개 · 엘리트 35% 확률 · 천마탑 5층마다 +2 · 3패 실패 보정 확정.</p>' +
    '<div class="sd-limit" style="justify-content:center">완성 칸 <b>' + slots + ' / 8</b> · 누적 버프: 공격 +' + ((mb.atk || 0)) + '% · 생명 +' + ((mb.hp || 0)) + '%' + (mb.crit ? ' · 치명 +' + mb.crit + '%' : '') + (mb.bondGain ? ' · 게이지 획득 +' + mb.bondGain + '%' : '') + (mb.ultDmg ? ' · 필살기 피해 +' + mb.ultDmg + '%' : '') + (mb.all ? ' · 전 스탯 +' + mb.all + '%' : '') + '</div>' +
    (slots >= 8 ? '<div class="sd-warn" style="background:rgba(245,198,107,.14);border-color:rgba(245,198,107,.55);color:#ffe9bd;text-align:center"><b>8칸 최종 합공 해금 — 칭호 「천부인 계승자」!</b>전 스탯 +5% · 궁합·필살기 피해 +15% · 인연 게이지 획득 +20%</div>' : '') +
    '</div><div class="mirror-list">';
  MIRROR_SLOTS.forEach(sl => {
    const idx = sl.n - 1; const got = clamp(frags - idx * MIRROR_FRAGS_PER_SLOT, 0, MIRROR_FRAGS_PER_SLOT);
    const full = got >= MIRROR_FRAGS_PER_SLOT;
    const pips = []; for (let i = 0; i < MIRROR_FRAGS_PER_SLOT; i++) pips.push('<span class="frag-pip' + (i < got ? ' on' : '') + '"></span>');
    html += '<div class="mirror-slot ' + (full ? 'full' : (got > 0 ? 'part' : '')) + '">' +
      '<div class="ms-head"><b>' + sl.n + '. ' + esc(sl.name) + '</b><span class="ms-cnt">' + got + '/' + MIRROR_FRAGS_PER_SLOT + '</span></div>' +
      '<div class="frag-pips">' + pips.join('') + '</div>' +
      '<div class="ms-buff">' + (full ? '✓ ' : '') + esc(sl.buff) + '</div></div>';
  });
  html += '</div><button class="cmd-back" style="margin-top:8px" data-act="modal-close">닫기</button>';
  openSheet('🪞 천부인 거울 유물 (8칸 × 5파편)', html, { center: true });
}

/* ---------------- 유튜브 15초 모달 ---------------- */
function openYouTubeModal(opts) {
  opts = opts || { mode: 'coins' };
  if (opts.mode === 'coins' && opts.shortId == null) {
    // 시청할 쇼츠 선택 목록을 먼저 보여줌
    UI.yt = { mode: 'coins', onDone: opts.onDone || null, shortId: null, timer: null, remain: 0, done: false };
    renderYtSelect();
    return;
  }
  if (opts.mode === 'revive' || opts.mode === 'offline2x' || opts.mode === 'enhance' || opts.mode === 'breakboost') {
    UI.yt = { mode: opts.mode, onDone: opts.onDone || null, shortId: null, timer: null, remain: 0, done: false };
    renderYtSelect();
    return;
  }
  // coins + shortId 지정
  UI.yt = { mode: 'coins', onDone: opts.onDone || null, shortId: null, timer: null, remain: 0, done: false };
  renderYtSelect();
  startYtWatch(opts.shortId);
}
function ytTitle() {
  const mode = UI.yt ? UI.yt.mode : 'coins';
  if (mode === 'revive') return '📺 유튜브 15초 보고 부활 이어하기';
  if (mode === 'offline2x') return '📺 유튜브 15초 보고 2배 수령';
  if (mode === 'enhance') return '📺 유튜브 15초 보고 강화 확률 +' + ENHANCE_BOOST_PCT + '% 받기';
  if (mode === 'breakboost') return '📺 유튜브 15초 보고 돌파단 드롭 확률 +' + BREAK_BOOST_PCT + '% 부스트';
  return '📺 유튜브 쇼츠 15초 보고 천부옥 받기';
}
function renderYtSelect() {
  const yt = UI.yt; const watched = state.daily.yt || [];
  let sub = '';
  if (yt.mode === 'coins') sub = '우리 채널 최신 쇼츠를 15초 시청하면 천부옥 +' + YT_REWARD + '! 하루 5개까지 (오늘 ' + SHORTS.filter(s => !watched.includes(s.id)).length + '개 남음)';
  else if (yt.mode === 'revive') sub = '쇼츠를 15초 시청하면 파티 전원이 <b>체력 50%</b>로 부활해 전투를 이어갑니다! (오늘 ' + (2 - (state.daily.revives || 0)) + '/2회 남음)';
  else if (yt.mode === 'enhance') sub = '쇼츠를 15초 시청하면 다음 장비·무공 강화 1회에 <b>성공 확률 +' + ENHANCE_BOOST_PCT + '% (최대 100%)</b> 부스트가 적용됩니다!';
  else if (yt.mode === 'breakboost') sub = '쇼츠를 15초 시청하면 <b>이번 출격 1판</b>의 돌파단(승급환) 드롭 확률이 <b>+' + BREAK_BOOST_PCT + '%p</b> 상승합니다! (선택형 · 누르지 않아도 기본 확률로 출격 가능)';
  else sub = '쇼츠를 15초 시청하면 오프라인 수련 보상을 <b>2배</b>로 받습니다!';
  let body = '<div class="yt-wrap"><p style="font-size:11px;color:#dbe5ef;line-height:1.45;margin:0 0 4px">' + sub + '</p><div class="yt-list">';
  SHORTS.forEach(s => {
    const done = yt.mode === 'coins' && watched.includes(s.id);
    body += '<button class="short-card" data-act="yt-watch" data-id="' + s.id + '" ' + (done ? 'disabled style="opacity:.55"' : '') + '>' +
      '<div class="sc-thumb" style="background-image:url(\'https://i.ytimg.com/vi/' + s.id + '/hqdefault.jpg\'),linear-gradient(135deg,' + s.color + '55,#0a121b)"></div>' +
      '<div class="sc-info"><div class="sc-ch" style="color:' + s.color + '">' + esc(s.ch) + ' ' + esc(s.handle) + '</div><div class="sc-title">' + esc(s.title) + '</div></div>' +
      '<span class="sc-state ' + (done ? 'done' : '') + '">' + (done ? '완료 ✓' : '▶ 15초 시청') + '</span></button>';
  });
  body += '</div><p class="daily-note">※ 실제 유튜브 앱/웹에서 시청하는 것과 함께, 이 모달에서 15초 카운트다운이 끝나면 보상이 지급됩니다. 네트워크가 느리면 영상 대신 카운트다운만 진행됩니다.</p></div>';
  openSheet(ytTitle(), body, { center: true });
}
function startYtWatch(shortId) {
  const s = SHORTS.find(x => x.id === shortId); if (!s) return;
  const yt = UI.yt;
  if (yt.mode === 'coins' && (state.daily.yt || []).includes(shortId)) { toast('오늘 이미 시청 완료한 쇼츠입니다. 다른 쇼츠를 보세요!', ''); return; }
  yt.shortId = shortId; yt.remain = YT_SECONDS; yt.done = false;
  if (yt.timer) clearInterval(yt.timer);
  const embed = 'https://www.youtube.com/embed/' + s.id + '?autoplay=1&playsinline=1&rel=0&modestbranding=1';
  const body = '<div class="yt-wrap">' +
    '<div class="yt-viewer"><iframe src="' + embed + '" title="' + esc(s.title) + '" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>' +
    '<div class="yt-count-box"><div class="yt-ring" id="yt-ring" style="--p:0%"><b id="yt-num">' + YT_SECONDS + '</b></div>' +
    '<div class="yc-info"><b>' + esc(s.ch) + '</b>' + esc(s.title) + '<div id="yt-msg" style="margin-top:2px;color:#ffe1a1">15초 동안 시청하면 보상이 지급됩니다…</div></div>' +
    '<span class="yc-done" id="yt-done" style="display:none">완료 ✓</span></div>' +
    '<div style="font-size:10px;color:var(--dim);text-align:center"><a href="https://www.youtube.com/shorts/' + s.id + '" target="_blank" rel="noopener noreferrer" style="color:#9fd6ff;text-decoration:underline">유튜브에서 열기 ↗</a></div>' +
    '</div>';
  openSheet(ytTitle(), body, { center: true });
  yt.timer = setInterval(() => {
    if (!UI.yt || UI.yt !== yt) { clearInterval(yt.timer); return; }
    yt.remain--;
    updateYtCountdown();
    if (yt.remain <= 0) { clearInterval(yt.timer); yt.timer = null; completeYtWatch(); }
  }, 1000);
}
function updateYtCountdown() {
  const yt = UI.yt; if (!yt) return;
  const ring = $('#yt-ring'), num = $('#yt-num');
  if (ring) ring.style.setProperty('--p', Math.round((YT_SECONDS - yt.remain) / YT_SECONDS * 100) + '%');
  if (num) num.textContent = Math.max(0, yt.remain);
}
function completeYtWatch() {
  const yt = UI.yt; if (!yt) return;
  yt.done = true;
  const id = yt.shortId; const s = SHORTS.find(x => x.id === id);
  if (yt.mode === 'coins') {
    if (!(state.daily.yt || []).includes(id)) { state.daily.yt.push(id); state.coins += YT_REWARD; }
    AudioSys.sfx('coin'); saveState();
    const ring = $('#yt-ring'), num = $('#yt-num'), msg = $('#yt-msg'), doneEl = $('#yt-done');
    if (ring) ring.style.setProperty('--p', '100%');
    if (num) num.textContent = '✓';
    if (msg) msg.innerHTML = '✅ 시청 완료! <b style="color:#9ff5b9">천부옥 +' + YT_REWARD + '</b> 지급! (오늘 ' + state.daily.yt.length + '/5)';
    if (doneEl) doneEl.style.display = '';
    toast('📺 유튜브 쇼츠 15초 시청 완료! 천부옥 +' + YT_REWARD, 'green');
    renderTopbar(); if (UI.tab === 'gacha' || UI.tab === 'shop') render();
    // 닫기/다음 쇼츠 버튼 영역 추가
    const box = document.querySelector('.yt-wrap');
    if (box && !box.querySelector('.yt-actions')) {
      const btn = document.createElement('button'); btn.className = 'btn btn-ghost yt-actions'; btn.style.marginTop = '4px'; btn.textContent = '‹ 다른 쇼츠 보기';
      btn.addEventListener('click', () => { renderYtSelect(); });
      box.appendChild(btn);
    }
    if (yt.onDone) { const cb = yt.onDone; yt.onDone = null; cb(); }
  } else if (yt.mode === 'revive') {
    AudioSys.sfx('heal');
    const cb = yt.onDone; closeModal(); if (cb) cb();
  } else if (yt.mode === 'offline2x') {
    AudioSys.sfx('coin');
    const cb = yt.onDone; closeModal(); if (cb) cb();
  } else if (yt.mode === 'enhance') {
    AudioSys.sfx('levelup');
    const cb = yt.onDone; closeModal(); if (cb) cb();
  } else if (yt.mode === 'breakboost') {
    AudioSys.sfx('levelup');
    const cb = yt.onDone; closeModal(); if (cb) cb();
  }
}


/* =====================================================================
   v3: 온보딩(무림 호명·주인공 선택) · 사운드 4모드 메뉴 · GM 패널 · 승급 시네마틱
   ===================================================================== */
function openNickModal() {
  UI.nickHero = (state && state.protagonist === 'sister') ? 'sister' : 'brother';
  const body = '<div class="nick-modal"><div class="nm-kicker">⚔ K-신화 판타지극 : 천부인 RPG</div>' +
    '<h3 class="nm-title">무림 호명(닉네임) 생성</h3>' +
    '<p class="nm-sub">강호에 오를 이름을 정해 주세요. 랭킹과 비무대회(pvp_deck_v1)에 그대로 사용되며, 로그인 없이 이 기기에 자동 저장됩니다.</p>' +
    '<div class="nm-input-row"><input id="nick-input" type="text" maxlength="12" placeholder="예: 만배반환 대협" autocomplete="off" spellcheck="false" enterkeyhint="done"><button class="btn btn-xs" data-act="nick-suggest">🎲 추천</button></div>' +
    '<div class="nm-err" id="nick-err"></div>' +
    '<div class="nm-label">주인공 선택 <small>(선택한 주인공은 파티 1번에 고정!)</small></div>' +
    '<div class="nm-heroes">' +
      '<button class="nm-hero' + (UI.nickHero === 'brother' ? ' on' : '') + '" data-act="nick-hero" data-hero="brother" id="nh-brother"><img src="assets/img/char_eulsol.webp" alt=""><b>👨 오빠 주인공</b><small>을솔 · 천부인 각성자<br>여동생 단비가 2번 파트너로 출전</small></button>' +
      '<button class="nm-hero' + (UI.nickHero === 'sister' ? ' on' : '') + '" data-act="nick-hero" data-hero="sister" id="nh-sister"><img src="assets/img/char_danbi.webp" alt=""><b>👩 여동생 주인공</b><small>단비 · 예언의 계승자<br>오빠 을솔이 2번 파트너로 출전</small></button>' +
    '</div>' +
    '<button class="btn btn-gold btn-lg nm-go" data-act="nick-confirm">⚔ 이 호명으로 모험 시작!</button>' +
    '<div class="nm-master"><input id="master-code-input" type="text" placeholder="👑 운영자 마스터 코드 (선택)" autocomplete="off" spellcheck="false"><button class="btn btn-xs" data-act="master-login">인증</button></div>' +
    '</div>';
  const ts = $('#title-screen'); if (ts) ts.classList.add('nick-open');
  openSheet('무림 호명 생성', body, { center: true });
  setTimeout(() => { const i = $('#nick-input'); if (i) { i.value = (state && state.nickname) || suggestNickname(); i.focus(); i.select(); } }, 80);
}
function openSoundMenu() {
  const existing = $('#sound-menu');
  if (existing) { existing.remove(); return; }
  const cur = soundModeId();
  const menu = document.createElement('div'); menu.id = 'sound-menu'; menu.className = 'sound-menu';
  menu.innerHTML = '<div class="sm-title">🔊 소리 설정 <button class="sm-x" data-act="sound-menu">✕</button></div>' +
    SOUND_MODES.map(m => '<button class="sm-opt' + (cur === m.id ? ' on' : '') + '" data-act="sound-mode" data-mode="' + m.id + '"><span>' + m.icon + '</span><b>' + m.label + '</b>' + (cur === m.id ? '<i>✓</i>' : '') + '</button>').join('') +
    '<div class="vol-row"><span>🎚 BGM</span><input id="bgm-vol-top" type="range" min="0" max="0.6" step="0.02" value="' + (state.settings.bgmVol != null ? state.settings.bgmVol : 0.26) + '"><b id="bgm-vol-top-val">' + Math.round((state.settings.bgmVol != null ? state.settings.bgmVol : 0.26) * 100) + '%</b></div>';
  $('#frame').appendChild(menu);
  AudioSys.unlock(); AudioSys.sfx('click');
  const sl = $('#bgm-vol-top'); if (sl) sl.addEventListener('input', (e) => { state.settings.bgmVol = Number(e.target.value); AudioSys.syncVolume(); const v = $('#bgm-vol-top-val'); if (v) v.textContent = Math.round(state.settings.bgmVol * 100) + '%'; });
  if (sl) sl.addEventListener('change', () => saveState());
}
function closeSoundMenu() { const m = $('#sound-menu'); if (m) m.remove(); }
function openGmPanel() {
  if (!state.master) { toast('👑 운영자 마스터만 사용할 수 있습니다.', 'red'); return; }
  const body = '<div class="gm-panel"><div class="gm-head">' + MASTER_TITLE + ' · GM 패널</div>' +
    '<p class="daily-note">테스트·검수용 지급 기능입니다. 변경 사항은 즉시 localStorage에 저장됩니다.</p>' +
    '<div class="gm-grid">' +
      '<button class="btn btn-gold" data-act="gm-give" data-kind="coins" data-n="10000">🪙 천부옥 +10,000</button>' +
      '<button class="btn btn-gold" data-act="gm-give" data-kind="gold" data-n="100000">💰 골드 +100,000</button>' +
      '<button class="btn btn-gold" data-act="gm-give" data-kind="stones" data-n="100">💎 강화석 +100</button>' +
      '<button class="btn btn-gold" data-act="gm-give" data-kind="pills" data-n="1">💠 돌파단 6종 각 +1</button>' +
      '<button class="btn btn-teal" data-act="gm-unlock-all">🗺 32스테이지 전체 해금</button>' +
      '<button class="btn btn-purple" data-act="gm-give" data-kind="boost" data-n="1">⚡ 파티 Lv.40 · 경지 6 · ★5</button>' +
    '</div>' +
    '<div class="sd-limit" style="margin-top:8px">현재: 천부옥 ' + fmt(state.coins) + ' · 골드 ' + fmt(state.gold) + ' · 강화석 ' + fmt(state.stones) + ' · 돌파단 ' + PILLS.map(p => (state.items[p.id] || 0)).join('/') + '</div>' +
    '<button class="cmd-back" data-act="modal-close">닫기</button></div>';
  openSheet('🛠 ' + MASTER_TITLE + ' GM 패널', body, { center: true });
}
function rgbaHex(h, a) { h = String(h || '#ffd76b').replace('#', ''); if (h.length === 3) h = h.replace(/./g, c => c + c); const n = parseInt(h, 16); return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
function closePromotion() { const root = $('#promo-root'); if (!root) return; root.classList.add('hidden'); root.innerHTML = ''; root.onclick = null; if (UI.promoRaf) cancelAnimationFrame(UI.promoRaf); }
/* 승급/진화 전용 시네마틱 연출 (어두운 배경 + 캐릭터 단독 + 빛의 마법진/오라 폭발 + 스탯 상승) */
function showPromotionCinematic(info) {
  const root = $('#promo-root'); if (!root) return;
  const isBeast = info.type === 'beast';
  const fromTxt = isBeast ? info.fromName : (info.fromName + ' ' + info.fromHan);
  const toTxt = isBeast ? info.toName : (info.toName + ' ' + info.toHan);
  let statsHTML = '';
  if (isBeast) {
    statsHTML = '<div class="promo-stat"><small>파티 버프</small><b>' + esc(info.beforeTxt) + ' ➜ ' + esc(info.afterTxt) + '</b></div>' +
      (info.powerAfter !== info.powerBefore ? '<div class="promo-stat"><small>파티 전투력</small><b>' + fmt(info.powerBefore) + ' ➜ ' + fmt(info.powerAfter) + ' <span class="up">+' + fmt(info.powerAfter - info.powerBefore) + '</span></b></div>' : '');
  } else {
    const b = info.before.stats, a = info.after.stats;
    const row = (label, x, y) => '<div class="promo-stat"><small>' + label + '</small><b>' + fmt(x) + ' ➜ ' + fmt(y) + ' <span class="up">+' + fmt(y - x) + '</span></b></div>';
    statsHTML = row('생명력', b.hp, a.hp) + row('공격', b.atk, a.atk) + row('방어', b.def, a.def) + row('전투력', info.before.power, info.after.power) +
      '<div class="promo-stat"><small>경지 보너스</small><b>' + esc(info.toBonus) + ' · 능력치 ×' + info.mult + ' · 자유 스탯 +' + info.points + 'P</b></div>';
  }
  root.innerHTML = '<canvas class="promo-fx"></canvas><div class="promo-inner">' +
    '<div class="promo-kicker">' + (isBeast ? '🐉 신수 진화 각성' : '⚔ 무공 경지 승급') + '</div>' +
    '<div class="promo-art ' + (isBeast ? 'beast' : 'char') + '" style="--pc:' + esc(info.color || '#ffd76b') + '"><div class="promo-ring"></div><img src="' + esc(info.img) + '" alt=""></div>' +
    '<div class="promo-name">' + esc(info.name) + '</div>' +
    '<div class="promo-awaken"><span class="pa-from">' + esc(fromTxt) + '</span><span class="pa-arrow">➜</span><span class="pa-to">' + esc(toTxt) + ' 각성!</span></div>' +
    (info.toDesc ? '<div class="promo-desc">' + esc(info.toDesc) + '</div>' : '') +
    '<div class="promo-stats">' + statsHTML + '</div>' +
    '<div class="promo-close">화면을 터치하면 닫힙니다</div>' +
    '</div>';
  root.classList.remove('hidden');
  try { AudioSys.sfx('promote'); } catch (e) { }
  const cv = root.querySelector('.promo-fx'); const ctx = cv.getContext('2d');
  const W = root.clientWidth || 390, H = root.clientHeight || 800; const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr; ctx.scale(dpr, dpr);
  const col = info.color || '#ffd76b';
  const parts = []; for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, v = 40 + Math.random() * 260; parts.push({ a, v, r: 1 + Math.random() * 2.6, d: Math.random() * 0.35, c: Math.random() < .45 ? '#ffffff' : col }); }
  const t0 = performance.now();
  const loop = (now) => {
    if (root.classList.contains('hidden')) return;
    const t = (now - t0) / 1000; ctx.clearRect(0, 0, W, H);
    const cx = W * 0.5, cy = H * 0.36;
    for (let k = 0; k < 3; k++) {
      const rr = 60 + k * 36 + Math.sin(t * 2 + k) * 5; ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * (k % 2 ? -0.5 : 0.7) + k); ctx.scale(1, 0.42);
      ctx.strokeStyle = rgbaHex(col, 0.55 - k * 0.1); ctx.lineWidth = 3; ctx.shadowColor = col; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.arc(0, 0, rr, 0, 6.283); ctx.stroke();
      ctx.setLineDash([8, 10]); ctx.beginPath(); ctx.arc(0, 0, rr * 0.82, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }
    ctx.save(); ctx.translate(cx, cy); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.fillStyle = rgbaHex(col, 0.06 + 0.04 * Math.sin(t * 3 + i)); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(14, -H); ctx.lineTo(-14, -H); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    parts.forEach(p => { const tt = Math.max(0, t - p.d); const x = cx + Math.cos(p.a) * p.v * tt, y = cy + Math.sin(p.a) * p.v * tt * 0.8 - 40 * tt; ctx.fillStyle = rgbaHex(p.c, Math.max(0, 0.8 - tt * 0.6)); ctx.beginPath(); ctx.arc(x, y, p.r, 0, 6.283); ctx.fill(); });
    ctx.restore();
    UI.promoRaf = requestAnimationFrame(loop);
  };
  UI.promoRaf = requestAnimationFrame(loop);
  root.onclick = () => closePromotion();
}

/* =====================================================================
   액션 핸들러
   ===================================================================== */
const ACTIONS = {
  /* ---- v3: 온보딩 · 사운드 · GM · 승급 · 돌파단 부스트 · 스토리 · 연속진행 ---- */
  'nick-hero': (el) => { UI.nickHero = el.dataset.hero === 'sister' ? 'sister' : 'brother'; $$('.nm-hero').forEach(b => b.classList.toggle('on', b.dataset.hero === UI.nickHero)); AudioSys.sfx('click'); },
  'nick-suggest': () => { const i = $('#nick-input'); if (i) { i.value = suggestNickname(); i.focus(); } },
  'nick-confirm': () => {
    const inp = $('#nick-input'); const v = (inp ? inp.value : '').trim().slice(0, NICK_MAX);
    const err = $('#nick-err');
    if (!state.master) { const vr = validateNickname(v); if (!vr.ok) { if (err) err.textContent = vr.msg; toast(vr.msg, 'red'); AudioSys.sfx('error'); return; } }
    state.nickname = v || RANK_DEFAULT_NAME; state.rankName = state.nickname; state.userId = state.userId || makeUserId();
    state.protagonist = UI.nickHero === 'sister' ? 'sister' : 'brother';
    enforceProtagonist(state);
    state.settings.autoNext = state.settings.autoNext || false;
    saveNow(); closeModal();
    enterGame(true);
    toast('⚔ 무림 호명 「' + state.nickname + '」 — ' + (state.protagonist === 'sister' ? '👩 여동생 단비' : '👨 오빠 을솔') + ' 주인공으로 모험 시작! (자동 저장)', 'gold');
  },
  'master-login': async () => {
    const inp = $('#master-code-input'); const code = inp ? inp.value : '';
    const r = await unlockMaster(code);
    toast(r.msg, r.ok ? 'gold' : 'red');
    if (!r.ok) return;
    AudioSys.sfx('promote');
    if (UI.modal && $('#nick-input')) {
      const ni = $('#nick-input'); if (ni) ni.value = MASTER_TITLE;
      const err = $('#nick-err'); if (err) err.textContent = '👑 운영자 마스터 인증 완료 — 아래 [모험 시작]을 누르면 GM 패널이 활성화됩니다.';
    } else {
      renderTopbar(); openGmPanel();
    }
  },
  'gm-open': () => openGmPanel(),
  'gm-give': (el) => {
    if (!state.master) return;
    const k = el.dataset.kind, n = parseInt(el.dataset.n, 10) || 1;
    if (k === 'coins') state.coins += n; else if (k === 'gold') state.gold += n; else if (k === 'stones') state.stones += n;
    else if (k === 'pills') PILLS.forEach(p => { state.items[p.id] = (state.items[p.id] || 0) + n; });
    else if (k === 'boost') Object.keys(state.roster).forEach(c => { const R = state.roster[c]; R.lv = 40; R.realm = 6; R.star = 5; });
    saveState(); AudioSys.sfx('coin');
    toast('🛠 GM 지급 완료: ' + k + ' +' + n, 'gold'); renderTopbar();
    if (UI.tab === 'shop' && UI.shopSub === 'settings') render(); openGmPanel();
  },
  'gm-unlock-all': () => {
    if (!state.master) return;
    STAGES.forEach(s => { state.stages[s.id] = { cleared: true, stars: 3, clears: Math.max(1, ((state.stages[s.id] || {}).clears) || 1) }; });
    saveState(); AudioSys.sfx('levelup'); toast('🗺 32스테이지 전체 해금 완료!', 'gold'); render(); openGmPanel();
  },
  'sound-menu': () => openSoundMenu(),
  'sound-mode': (el) => { applySoundMode(el.dataset.mode); toast('🔊 사운드 — ' + soundModeInfo().label, 'gold'); closeSoundMenu(); const m = $('#sound-menu'); if (m) m.remove(); },
  'break-boost-yt': (el) => {
    if (state.breakBoost) return;
    const id = el.dataset.id;
    openYouTubeModal({ mode: 'breakboost', onDone: () => { state.breakBoost = 1; saveState(); toast('📺 돌파단(승급환) 드롭 확률 +' + BREAK_BOOST_PCT + '%p 부스트 적용! 이번 출격 1판에 적용됩니다.', 'gold'); if (id && STAGE_MAP[id]) openStageDetail(id); } });
  },
  'story-next': () => { if (typeof storyNext === 'function') storyNext(); },
  'story-skip': () => { if (typeof storySkip === 'function') storySkip(); },
  'b-autonext': () => {
    state.settings.autoNext = !state.settings.autoNext; AudioSys.sfx('click'); saveState();
    toast(state.settings.autoNext ? '🔁 자동 다음 스테이지 ON — 클리어 후 3초 카운트다운 뒤 다음 스테이지로 자동 출격! (패배·보스 일일 한도 소진·새 챕터 진입 시 정지)' : '🔁 자동 다음 스테이지 OFF', 'gold');
    if (typeof B !== 'undefined' && B) { const host = document.querySelector('#battle-root .b-result-host'); if (host) host.dataset.key = ''; renderBattle(); }
  },
  'promo-close': () => closePromotion(),
  /* ---- 모달/탭 공통 ---- */
  'modal-close': () => closeModal(),
  'goto-tab': (el) => { closeModal(); switchTab(el.dataset.tab); },
  'goto-yt': () => { openYouTubeModal({ mode: 'coins' }); },
  'goto-elite': () => {
    closeModal();
    // 가장 최근에 클리어한 엘리트 스테이지로 이동
    const el = STAGES.filter(s => s.type === 'elite' && state.stages[s.id] && state.stages[s.id].cleared).pop() || STAGES.find(s => s.type === 'elite');
    if (el) { UI.tab = 'stage'; UI.stageSub = 'stage'; UI.chapter = el.ch; UI.highlightStage = el.id; render(); openStageDetail(el.id); }
    else { UI.tab = 'stage'; render(); }
  },
  'goto-tower': () => { closeModal(); UI.tab = 'stage'; UI.stageSub = 'tower'; render(); },

  /* ---- 출격 ---- */
  'stage-sub': (el) => { UI.stageSub = el.dataset.sub; render(); },
  'ch-select': (el) => {
    const n = parseInt(el.dataset.ch, 10);
    if (!chapterUnlocked(n)) { toast('🔒 이전 챕터의 보스를 클리어하면 열립니다.', 'red'); return; }
    UI.chapter = n; UI.highlightStage = null; render();
  },
  'stage-open': (el) => openStageDetail(el.dataset.id),
  'sd-sortie': (el) => {
    const stage = STAGE_MAP[el.dataset.id]; if (!stage) return;
    resetDailyIfNeeded();
    const cleared = !!(state.stages[stage.id] && state.stages[stage.id].cleared);
    if (stage.type === 'elite' && cleared && state.daily.eliteUsed >= DAILY_LIMITS.elite) { toast('오늘 엘리트 보상 8회를 모두 사용했어요! 📺 유튜브 15초 시청이나 🗼 천마탑에 도전해 보세요.', 'red'); return; }
    if (stage.type === 'boss' && cleared && state.daily.bossUsed >= DAILY_LIMITS.boss) { toast('오늘 보스 보상 3회를 모두 사용했어요! 📺 유튜브 15초 시청이나 🗼 천마탑에 도전해 보세요.', 'red'); return; }
    let merc = null;
    if (UI.merc && stage.cum >= 15 && (state.daily.mercenaryUsed || 0) < MERCENARY_DAILY) {
      merc = UI.merc; state.daily.mercenaryUsed = (state.daily.mercenaryUsed || 0) + 1; UI.merc = null; saveState();
    }
    closeModal();
    UI.highlightStage = null;
    startBattle(stage, { merc });
  },
  'coupon-apply': () => {
    const inp = $('#coupon-input'); const val = inp ? inp.value : '';
    const r = applyCoupon(val);
    toast(r.msg, r.ok ? 'gold' : 'red');
    if (r.ok) { AudioSys.sfx('coin'); renderTopbar(); render(); }
  },
  'merc-open': (el) => openMercPicker(el.dataset.id),
  'merc-pick': (el) => {
    const type = el.dataset.type, id = el.dataset.id;
    if ((state.daily.mercenaryUsed || 0) >= MERCENARY_DAILY) { toast('오늘 용병 체험(1/1)을 이미 사용했어요. 내일 다시 도전해 보세요!', 'red'); return; }
    UI.merc = { type, id };
    AudioSys.sfx('open');
    toast('🔥 용병 선택 — ' + (type === 'char' ? CHARS[id].name : beastById(id).name) + (type === 'char' ? ' (5번째 자리 합류)' : ' (수호 신수 강림)'), 'gold');
    openStageDetail(el.dataset.stage);
  },
  'merc-clear': (el) => { UI.merc = null; render(); if (el.dataset.id && STAGE_MAP[el.dataset.id]) openStageDetail(el.dataset.id); },
  'mirror-open': () => openMirrorModal(),
  'tower-sortie': () => {
    resetDailyIfNeeded();
    const st = towerStage(state.tower.floor || 1);
    startBattle(st);
  },

  /* ---- 파티·육성 ---- */
  'grow-sub': (el) => { UI.growSub = el.dataset.sub; render(); },
  'slot-open': (el) => openSlotPicker(parseInt(el.dataset.idx, 10)),
  'pick-char': (el) => {
    const cid = el.dataset.cid; const idx = parseInt(el.dataset.idx, 10);
    if (idx === 0 || cid === mainProtagonist()) { toast('👑 선택한 메인 주인공은 파티에서 고정입니다. 나머지 4자리만 교체할 수 있어요.', 'red'); return; }
    const pIdx = state.party.indexOf(cid);
    if (pIdx >= 0) {
      if (pIdx === idx) { /* no-op */ }
      else if (idx < state.party.length) { const tmp = state.party[idx]; state.party[idx] = cid; state.party[pIdx] = tmp; }
      else { state.party.splice(pIdx, 1); state.party.push(cid); }
    } else {
      if (idx < state.party.length) state.party[idx] = cid;
      else state.party.push(cid);
    }
    if (state.party.length > 5) state.party.length = 5;
    enforceProtagonist(state);
    AudioSys.sfx('click'); saveState(); closeModal(); render();
  },
  'char-open': (el) => { const cid = el.dataset.cid; if (state.roster[cid]) openCharDetail(cid); },
  'alloc': (el) => { const cid = el.dataset.cid; if (allocatePoint(cid, el.dataset.stat)) openCharDetail(cid); },
  'realm-up': (el) => { const cid = el.dataset.cid; if (doBreakthrough(cid)) { openCharDetail(cid); renderTopbar(); } },
  'sinbi-use': (el) => { const cid = el.dataset.cid; if (useSinbi(cid, el.dataset.id)) openCharDetail(cid); },
  'cd-eq-pick': (el) => openEquipPicker(el.dataset.cid, el.dataset.slot),
  'cd-eq-pick-back': (el) => openEquipPicker(el.dataset.cid, el.dataset.slot),
  'pick-equip': (el) => { const uid = el.dataset.uid, cid = el.dataset.cid; if (equipItem(cid, uid)) { toast('장비 장착 완료', 'green'); openCharDetail(cid); renderTopbar(); } },
  'cd-eq-unequip': (el) => { const cid = el.dataset.cid, slot = el.dataset.slot; if (unequipSlot(cid, slot)) { toast('장비를 해제했습니다.', ''); openCharDetail(cid); renderTopbar(); } },
  'cd-eq-enh': (el) => { const cid = el.dataset.cid, slot = el.dataset.slot; const uid = state.roster[cid].equip[slot]; if (uid) openEnhanceModal(uid, cid); },
  'eq-enh-open': (el) => openEnhanceModal(el.dataset.uid, ''),
  'enh-do': (el) => {
    const uid = el.dataset.uid; const back = el.dataset.back;
    const r = enhanceItem(uid);
    if (r.ok) { toast(r.msg, r.success ? 'green' : 'red'); renderTopbar(); if (back) openEnhanceModal(uid, back); else openEnhanceModal(uid, ''); if (UI.tab === 'grow' && UI.growSub === 'equip') render(); }
  },
  'enh-boost-yt': (el) => {
    if (!rewardedViewAvailable()) { toast('지금은 시청 보상을 이용할 수 없습니다.', 'red'); return; }
    const uid = el.dataset.uid, back = el.dataset.back || '';
    openYouTubeModal({ mode: 'enhance', onDone: () => {
      applyEnhanceBoost(); AudioSys.sfx('levelup');
      toast('🔥 강화 확률 부스트 +' + ENHANCE_BOOST_PCT + '% 획득! (다음 강화 1회 적용)', 'gold');
      renderTopbar(); openEnhanceModal(uid, back);
    } });
  },
  'eq-decompose': (el) => { if (decomposeItem(el.dataset.uid)) render(); },
  'eq-decompose-all': () => { if (decomposeGrade(0)) render(); },
  'eq-tab': (el) => { UI.eqTab = el.dataset.slot; render(); },
  'guardian-open': () => openGuardianPicker(),
  'beast-equip': (el) => {
    const id = el.dataset.id; if (!state.beasts[id]) return;
    state.guardian = id; AudioSys.sfx('open'); saveState();
    toast('🐉 파티 수호 신수 — ' + beastById(id).name + ' 장착!', 'green');
    closeModal(); if (UI.tab === 'grow') render(); renderTopbar();
  },
  'beast-evolve': (el) => {
    const r = evolveBeast(el.dataset.id);
    toast(r.msg, r.ok ? 'gold' : 'red');
    if (r.ok) { AudioSys.sfx('levelup'); openCharDetail; if (UI.tab === 'grow') render(); renderTopbar(); if (UI.modal && $('.sheet')) openGuardianPicker(); }
  },
  'skill-up': (el) => {
    const cid = el.dataset.cid, i = parseInt(el.dataset.i, 10);
    const r = upgradeSkill(cid, i);
    toast(r.msg, r.ok ? (r.success === false ? 'red' : 'gold') : 'red');
    if (r.ok) { renderTopbar(); openCharDetail(cid); }
  },
  'auto-equip': () => {
    const r = recommendEquip();
    if (!r.changed) { toast('장착할 장비가 없습니다. 소환(뽑기)이나 스테이지 보상으로 장비를 모아 보세요!', ''); return; }
    AudioSys.sfx('levelup');
    const cap = state.party.filter(c => state.roster[c]).length * 3;
    toast('✨ 추천 장착 완료! ' + r.changed + '/' + cap + '칸 장비 장착 · 파티 전투력 ' + fmt(r.before) + ' → ' + fmt(r.after) + (r.changed < cap ? ' (장비가 부족한 슬롯은 비어 있음)' : ''), 'gold');
    renderTopbar(); if (UI.tab === 'grow') render();
  },
  'formation-select': (el) => {
    state.formation = el.dataset.f; AudioSys.sfx('click'); saveState();
    toast('🌀 진법 변경 — ' + FORMATIONS[state.formation].name + ' : ' + FORMATIONS[state.formation].buffs, 'gold');
    render();
  },

  /* ---- 소환 ---- */
  'gtab': (el) => { UI.gachaBanner = el.dataset.banner; render(); },
  'pull': (el) => {
    const bid = el.dataset.banner, n = parseInt(el.dataset.n, 10);
    const res = doPull(bid, n); if (!res) return;
    AudioSys.sfx(n === 10 ? 'gacha5' : 'gacha');
    showGachaResult(bid, res);
    render();
  },
  'result-again': (el) => {
    const bid = el.dataset.banner, n = parseInt(el.dataset.n, 10);
    closeModal();
    const res = doPull(bid, n); if (!res) { render(); return; }
    AudioSys.sfx(n === 10 ? 'gacha5' : 'gacha');
    showGachaResult(bid, res); render();
  },

  /* ---- 도감·상점·설정 ---- */
  'shop-sub': (el) => { UI.shopSub = el.dataset.sub; render(); },
  'rank-axis': (el) => { UI.rankAxis = el.dataset.axis; render(); $('#view').scrollTop = 0; },
  'rank-name-open': () => {
    const body = '<div style="padding:4px 0 8px"><p style="font-size:11.5px;color:#dbe5ef;margin-bottom:8px">랭킹에 표시할 닉네임을 입력하세요. (최대 12자)</p>' +
      '<div class="coupon-row"><input id="rank-name-input" type="text" maxlength="12" value="' + esc(rankName()) + '" autocomplete="off" spellcheck="false" enterkeyhint="done"><button class="btn btn-gold" data-act="rank-name-save">저장</button></div></div>';
    openSheet('🏆 랭킹 닉네임 변경', body, { center: true });
    setTimeout(() => { const i = $('#rank-name-input'); if (i) { i.focus(); i.select(); } }, 60);
  },
  'rank-name-save': () => {
    const inp = $('#rank-name-input'); const v = (inp ? inp.value : '').trim().slice(0, 12);
    if (!state.master) { const vr = validateNickname(v); if (!vr.ok) { toast(vr.msg, 'red'); return; } }
    else if (!v) { toast('닉네임을 입력해 주세요.', 'red'); return; }
    state.rankName = v; state.nickname = v; saveState(); closeModal(); AudioSys.sfx('open');
    toast('🏆 랭킹 닉네임이 「' + v + '」 (으)로 변경되었습니다!', 'gold');
    render();
  },
  'rank-claim': (el) => {
    const r = RANK_REWARDS_ONETIME.find(x => x.key === el.dataset.key); if (!r) return;
    state.rankRewards = state.rankRewards || {};
    if (state.rankRewards[r.key]) return;
    if (myRank('power') > r.rank) { toast('전투력 ' + r.name + ' 달성 시 수령할 수 있습니다. (현재 ' + myRank('power') + '위)', 'red'); return; }
    state.rankRewards[r.key] = true; state.coins += r.coins; state.stones += r.stones;
    AudioSys.sfx('levelup'); saveState();
    toast('🏆 ' + r.name + ' 달성! 칭호 ' + r.title + ' 획득 — 천부옥 +' + r.coins + ' · 강화석 +' + r.stones, 'gold');
    renderTopbar(); render();
  },
  'rank-daily-claim': () => {
    resetDailyIfNeeded();
    if (state.daily.rankClaimed) { toast('오늘 일일 랭킹 보상은 이미 수령했습니다.', ''); return; }
    const dr = rankDailyReward(); state.daily.rankClaimed = true; state.coins += dr.coins; state.stones += dr.stones;
    AudioSys.sfx('coin'); saveState();
    toast('🏆 일일 랭킹 보상(' + dr.label + ') — 천부옥 +' + dr.coins + ' · 강화석 +' + dr.stones, 'gold');
    renderTopbar(); render();
  },
  'pvp-confirm': (el) => openPvpConfirm(el.dataset.id),
  'pvp-start': (el) => startPvpBattle(el.dataset.id),
  'b-to-rank': () => { B = null; const br = $('#battle-root'); br.classList.add('hidden'); br.innerHTML = ''; const ur = $('#ult-root'); ur.classList.add('hidden'); ur.innerHTML = ''; if (state.settings.bgm) AudioSys.play('main'); UI.tab = 'rank'; UI.rankAxis = 'pvp'; render(); $('#view').scrollTop = 0; },
  'codex-tab': (el) => { UI.codexTab = el.dataset.tab; render(); },
  'codex-claim': (el) => {
    const pct = parseInt(el.dataset.pct, 10);
    const t = CODEX_TIERS.find(x => x.pct === pct); if (!t) return;
    if ((state.codexClaimed || []).includes(pct)) return;
    if (codexCounts().pct < pct) { toast('도감 달성률이 부족합니다.', 'red'); return; }
    state.codexClaimed.push(pct); state.coins += t.reward;
    toast('📖 도감 보상 수령 — 천부옥 +' + t.reward, 'gold'); AudioSys.sfx('coin'); saveState(); render();
  },
  'buy': (el) => {
    const it = SHOP_ITEMS.find(x => x.id === el.dataset.id); if (!it) return;
    const cur = it.currency === 'coins' ? state.coins : state.gold;
    if (cur < it.price) { toast((it.currency === 'coins' ? '천부옥' : '골드') + '이(가) 부족합니다.', 'red'); AudioSys.sfx('error'); return; }
    if (it.id === 'bookbox') {
      const cid = rollAnyUnownedBook();
      if (!cid) { toast('이미 모든 무공법서를 보유하고 있습니다!', ''); return; }
      state.coins -= it.price;
      const r = acquireBook(cid);
      toast('📜 무공법서 두루마리 — ' + r.msg, 'gold'); AudioSys.sfx('open'); saveState(); render(); return;
    }
    if (it.currency === 'coins') state.coins -= it.price; else state.gold -= it.price;
    if (it.id === 'stones5') state.stones += 5; else addItem(it.id, 1);
    toast('🛒 ' + it.name + ' 구매 완료!', 'green'); AudioSys.sfx('coin'); saveState(); render();
  },
  'toggle-setting': (el) => {
    const k = el.dataset.key; state.settings[k] = !state.settings[k];
    if (k === 'bgm') { if (state.settings.bgm) AudioSys.resumeCurrent(); else AudioSys.stopAll(); }
    AudioSys.sfx('click'); saveState(); render(); renderTopbar();
  },
  'video-mode': (el) => {
    state.settings.videoMode = el.dataset.mode; AudioSys.sfx('click'); saveState();
    toast('🎬 필살기 풀영상 모드 — ' + VIDEO_MODES.find(v => v.id === state.settings.videoMode).label, 'gold');
    render();
  },
  'reset-save': () => {
    const body = '<div style="text-align:center;padding:6px 0 8px"><p style="font-size:12.5px;color:#ffd4d8;line-height:1.5;margin:0 0 10px">저장된 모든 진행(동료·장비·스테이지·천부옥)이 삭제되고 처음부터 시작합니다.<br>되돌릴 수 없습니다.</p>' +
      '<button class="btn btn-red btn-lg" data-act="reset-save-yes">정말 초기화</button><button class="btn btn-ghost btn-lg" style="margin-top:6px" data-act="modal-close">취소</button></div>';
    openCenter('⚠ 저장 초기화', body);
  },
  'reset-save-yes': () => {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { }
    state = defaultState(); saveNow(); closeModal();
    UI.tab = 'stage'; UI.stageSub = 'stage'; UI.chapter = 1; UI.growSub = 'party'; UI.shopSub = 'shop'; UI.gachaBanner = 'char';
    render(); toast('새 게임을 시작했습니다!', 'gold');
  },

  /* ---- 오프라인 ---- */
  'offline-claim': (el) => {
    const mult = parseInt(el.dataset.mult, 10) || 1;
    const got = claimOffline(mult); if (!got) { closeModal(); return; }
    closeModal(); AudioSys.sfx('coin'); renderTopbar();
    toast('🌙 오프라인 보상 수령 — 천부옥 +' + got.coins + ', 골드 +' + fmt(got.gold) + ', 강화석 +' + got.stones, 'green');
    render();
  },
  'offline-2x': () => {
    const used = state.daily.offline2x || 0;
    if (used >= OFFLINE_2X_DAILY) { toast('오늘 2배 수령(3/3)을 모두 사용했어요. 일반 수령만 가능합니다.', 'red'); return; }
    openYouTubeModal({ mode: 'offline2x', onDone: () => {
      if ((state.daily.offline2x || 0) >= OFFLINE_2X_DAILY) return;
      state.daily.offline2x = (state.daily.offline2x || 0) + 1;
      const got = claimOffline(2); if (!got) return;
      AudioSys.sfx('coin'); renderTopbar();
      toast('🌙 2배 수령 완료 — 천부옥 +' + got.coins + ', 골드 +' + fmt(got.gold) + ', 강화석 +' + got.stones + ' (오늘 ' + state.daily.offline2x + '/' + OFFLINE_2X_DAILY + ')', 'gold');
      render();
    } });
  },
  'open-support': () => {
    const body = '<div class="support-modal">' +
      '<p style="font-size:12px;color:#dbe5ef;line-height:1.55;margin:0 0 10px"><b>K-신화 판타지극 : 천부인 RPG</b>를 이용해 주셔서 감사합니다. 게임 진행이 막히거나 오류를 발견하셨다면 아래 이메일로 알려주세요.</p>' +
      '<div class="sd-limit">📧 문의 이메일 <b>looylooy102@gmail.com</b></div>' +
      '<a class="btn btn-gold btn-lg" style="text-decoration:none" href="mailto:looylooy102@gmail.com?subject=' + encodeURIComponent('[천부인 RPG] 문의 / 버그 신고') + '&body=' + encodeURIComponent('[문의 유형] 버그 / 오류 / 건의 / 기타\n[기기·브라우저] (예: Galaxy S24, Chrome)\n[발생 상황]\n\n') + '">📮 메일 앱으로 문의하기</a>' +
      '<div class="guide" style="margin-top:10px"><h3>문의 시 함께 알려주세요</h3><ul>' +
      '<li>사용 기기 · 브라우저 (예: Galaxy, Chrome / PC, Edge)</li>' +
      '<li>어느 화면에서, 어떤 버튼을 눌렀을 때 문제가 생겼는지</li>' +
      '<li>가능하면 화면 캡처 한 장</li></ul>' +
      '<h3>운영 안내</h3><p>· 무료 게임이며 결제·환불·광고가 없습니다.<br>· 게임 데이터는 사용자의 기기(브라우저 localStorage)에만 저장되며, 문의 시 저장 데이터가 필요하면 스스로 전달해 주셔야 합니다.<br>· 영업일 기준 순차적으로 답변드립니다.</p></div>' +
      '<p class="daily-note" style="margin-top:8px">버전 1.0.0 · © 2026 길동님</p></div>';
    openSheet('📞 고객센터 / 버그·문의', body, { center: true });
  },
  'open-privacy': () => {
    const body = '<div class="privacy-modal guide" style="margin-top:0">' +
      '<h3>개인정보 처리방침 (K-신화 판타지극 : 천부인 RPG)</h3>' +
      '<p><b>시행일: 2026년 12월 20일</b></p>' +
      '<p>본 게임은 <b>회원가입·로그인·결제가 없으며, 이름·전화번호·이메일·주소·위치·연락처 등 개인정보를 서버로 수집하거나 저장하지 않습니다.</b></p>' +
      '<h3>1. 게임 데이터의 보관</h3><p>게임 진행 상황(동료·장비·천부옥·스테이지 등)은 이용자의 기기 브라우저 <b>localStorage</b>에만 저장됩니다. 서버로 전송되지 않으며, 앱 데이터 삭제 또는 저장 데이터 초기화 시 즉시 삭제됩니다.</p>' +
      '<h3>2. 외부 연결</h3><p>· 「📺 유튜브 15초 시청 보상」을 선택한 경우에만 유튜브 임베드 재생을 위해 www.youtube.com 에 접속합니다(Google 개인정보 처리방침 적용).<br>· 그 외의 외부 광고·분석 SDK·결제 연동은 없습니다.</p>' +
      '<h3>3. 광고·결제</h3><p>본 게임은 광고를 표시하지 않으며, 유료 결제·현금성 재화가 전혀 없습니다. 게임 내 천부옥은 무료 재화입니다.</p>' +
      '<h3>4. 아동 및 만14세 미만</h3><p>개인정보를 수집하지 않으므로 아동 이용자도 안전하게 이용할 수 있습니다.</p>' +
      '<h3>5. 문의처</h3><p>개인정보 관련 문의: <b>looylooy102@gmail.com</b></p>' +
      '<h3>6. 방침 변경</h3><p>본 방침이 변경되면 게임 내 이 화면에 게시합니다.</p></div>' +
      '<button class="cmd-back" style="margin-top:8px" data-act="modal-close">확인</button>';
    openSheet('🔒 개인정보 처리방침', body, { center: true });
  },

  /* ---- 유튜브 ---- */
  'yt-open': (el) => {
    const id = el.dataset.id;
    openYouTubeModal({ mode: 'coins', shortId: id || null });
  },
  'yt-watch': (el) => startYtWatch(el.dataset.id),

  /* ---- 전투 ---- */
  'b-target': (el) => {
    if (!B || B.over) return;
    const i = parseInt(el.dataset.idx, 10);
    if (B.enemies[i] && B.enemies[i].alive) { B.target = i; renderBattle(); }
  },
  'b-target-pick': (el) => { if (!B) return; const i = parseInt(el.dataset.idx, 10); if (B.enemies[i] && B.enemies[i].alive) { B.target = i; B.menu = null; renderBattle(); } },
  'b-basic': () => { if (!B || !B.waiting) return; const p = B.waiting; runPlayerAction(() => basicAttack(p)); },
  'b-gather': () => { if (!B || !B.waiting) return; const p = B.waiting; runPlayerAction(() => gatherQi(p)); },
  'b-menu': (el) => {
    if (!B || B.over) return;
    const m = el.dataset.menu;
    if (m === 'back') { B.menu = null; renderBattle(); return; }
    if (m === 'combo' && !B.waiting) return;
    B.menu = m; renderBattle();
  },
  'b-skill': (el) => {
    if (!B || !B.waiting) return;
    const p = B.waiting; const i = parseInt(el.dataset.i, 10);
    const sk = CHARS[p.cid].skills[i]; if (!sk || !skillUnlocked(p.cid, i)) return;
    runPlayerAction(() => useSkillAction(p, sk));
  },
  'b-combo': (el) => {
    if (!B || !B.waiting) return;
    const p = B.waiting; const cb = COMBOS.find(c => c.id === el.dataset.id); if (!cb) return;
    runPlayerAction(() => useCombo(p, cb));
  },
  'b-item': (el) => {
    if (!B || !B.waiting) return;
    const p = B.waiting; runPlayerAction(() => useItemAction(p, el.dataset.id));
  },
  'b-beast': () => {
    if (!B || !B.waiting) return;
    if (!beastUsable()) { toast('신수 게이지가 100%가 되어야 강림할 수 있습니다.', ''); return; }
    const p = B.waiting; runPlayerAction(() => useBeastAction(p));
  },
  'b-bond-burst': () => {
    if (!B || !B.waiting) return;
    const p = B.waiting; const burst = bestBondBurst();
    if (!burst) { toast('인연 게이지가 100%가 되어야 인연 폭발을 쓸 수 있습니다.', 'red'); return; }
    runPlayerAction(() => useCombo(p, burst));
  },
  'toggle-assist': (el) => {
    state.assistOn = !state.assistOn; AudioSys.sfx('click'); saveState();
    toast('🛠 3패 실패 보정 완화 — ' + (state.assistOn ? 'ON (적 체력 -5% + 거울 파편 확정)' : 'OFF (정공법 도전 · 거울 파편 확정은 유지)'), 'gold');
    const id = el.dataset.id; if (id && STAGE_MAP[id]) openStageDetail(id); else render();
  },
  'b-speed': () => { state.settings.speed = state.settings.speed === 2 ? 1 : 2; AudioSys.sfx('click'); saveState(); renderBattle(); toast('⏩ 전투 배속 — ' + state.settings.speed + '배속', ''); },
  'b-auto': () => {
    state.settings.auto = !state.settings.auto; AudioSys.sfx('click'); saveState(); renderBattle();
    toast(state.settings.auto ? '⚡ AUTO 전투 ON — 자동으로 싸웁니다' : 'AUTO 전투 OFF', '');
    if (state.settings.auto && B && !B.over && B.waiting && !B.busy) { const p = B.waiting; setTimeout(() => autoTurn(p), T(260)); }
  },
  'b-video': () => {
    const order = ['on', 'smart', 'off']; const cur = state.settings.videoMode;
    state.settings.videoMode = order[(order.indexOf(cur) + 1) % 3];
    AudioSys.sfx('click'); saveState(); renderBattle();
    toast('🎬 필살기 풀영상 — ' + VIDEO_MODES.find(v => v.id === state.settings.videoMode).label + ' (' + VIDEO_MODES.find(v => v.id === state.settings.videoMode).desc + ')', 'gold');
  },
  'b-flee': () => fleeBattle(),
  'b-retry': () => {
    if (!B) return;
    if (B.isPvp) { const pvp = B.pvp; const st = B.stage; B = null; startBattle(st, { pvp }); return; }
    const stage = B.stage;
    resetDailyIfNeeded();
    if (!B.isTower) {
      const cleared = !!(state.stages[stage.id] && state.stages[stage.id].cleared);
      if (stage.type === 'elite' && cleared && state.daily.eliteUsed >= DAILY_LIMITS.elite) { toast('오늘 엘리트 보상 8회를 모두 사용했어요! 📺 유튜브 15초 시청이나 🗼 천마탑에 도전해 보세요.', 'red'); return; }
      if (stage.type === 'boss' && cleared && state.daily.bossUsed >= DAILY_LIMITS.boss) { toast('오늘 보스 보상 3회를 모두 사용했어요! 📺 유튜브 15초 시청이나 🗼 천마탑에 도전해 보세요.', 'red'); return; }
    }
    const keep = stage; B = null;
    startBattle(keep);
  },
  'b-next': (el) => {
    const nextId = el.dataset.next; const st = STAGE_MAP[nextId];
    if (!st) return;
    B = null; $('#battle-root').classList.add('hidden'); $('#battle-root').innerHTML = '';
    if (state.settings.bgm) AudioSys.play('main');
    UI.tab = 'stage'; UI.stageSub = 'stage'; UI.chapter = st.ch; UI.highlightStage = st.id; render();
    if (stageUnlocked(nextId)) openStageDetail(nextId);
  },
  'b-tower-next': () => {
    if (!B) return; const f = B.towerFloor + 1;
    B = null; startBattle(towerStage(f));
  },
  'b-to-stage': () => closeBattle(),
  'b-to-tower': () => { B = null; $('#battle-root').classList.add('hidden'); $('#battle-root').innerHTML = ''; if (state.settings.bgm) AudioSys.play('main'); UI.tab = 'stage'; UI.stageSub = 'tower'; render(); },
  'b-revive': () => {
    if (!B || B.result !== 'lose') return;
    if ((state.daily.revives || 0) >= 2) { toast('오늘 부활 이어하기 횟수(2회)를 모두 사용했습니다.', 'red'); return; }
    openYouTubeModal({ mode: 'revive', onDone: () => { if (B && B.over && B.result === 'lose') reviveBattleAndContinue(); } });
  },
  'b-yt-result': () => { openYouTubeModal({ mode: 'coins' }); },
  'b-goto-gacha': () => { B = null; $('#battle-root').classList.add('hidden'); $('#battle-root').innerHTML = ''; if (state.settings.bgm) AudioSys.play('main'); UI.tab = 'gacha'; render(); },
  'b-goto-grow': () => { B = null; $('#battle-root').classList.add('hidden'); $('#battle-root').innerHTML = ''; if (state.settings.bgm) AudioSys.play('main'); UI.tab = 'grow'; UI.growSub = 'roster'; render(); }
};

function switchTab(tab) {
  UI.tab = tab;
  if (tab === 'stage') { UI.stageSub = 'stage'; }
  render();
  $('#view').scrollTop = 0;
}

/* ---------------- 퀘스트 배너 원터치 내비게이션 ---------------- */
function navigateQuest() {
  const q = UI.quest || computeQuest();
  const a = q.action || {};
  if (a.type === 'gacha') { UI.tab = 'gacha'; UI.gachaBanner = a.banner || 'char'; render(); $('#view').scrollTop = 0; toast('✨ 소환 화면으로 이동 — 첫 10연차를 노려 보세요!', 'gold'); }
  else if (a.type === 'stage') {
    const st = STAGE_MAP[a.stageId]; if (!st) return;
    UI.tab = 'stage'; UI.stageSub = 'stage'; UI.chapter = st.ch; UI.highlightStage = st.id; render();
    setTimeout(() => {
      const el = $('#view .stage-node.next') || $('#view .stage-node[data-id="' + st.id + '"]');
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      openStageDetail(st.id);
    }, 60);
  }
  else if (a.type === 'char') { UI.tab = 'grow'; UI.growSub = 'roster'; render(); $('#view').scrollTop = 0; openCharDetail(a.cid); }
  else if (a.type === 'party') { UI.tab = 'grow'; UI.growSub = 'party'; render(); $('#view').scrollTop = 0; }
  else if (a.type === 'yt') { openYouTubeModal({ mode: 'coins' }); }
  else if (a.type === 'tower') { UI.tab = 'stage'; UI.stageSub = 'tower'; render(); $('#view').scrollTop = 0; }
}

/* =====================================================================
   초기화 & 전역 이벤트
   ===================================================================== */
function init() {
  // 전역 클릭 위임
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (el) {
      const act = el.dataset.act;
      if (act !== 'sound-mode' && act !== 'sound-menu' && act !== 'btn-sound') closeSoundMenu();
      if (ACTIONS[act]) {
        if (el.disabled) return;
        try { ACTIONS[act](el, e); } catch (err) { console.error('[action ' + act + ']', err); toast('처리 중 오류가 발생했습니다.', 'red'); }
        return;
      }
      // 탭 버튼 등
      return;
    }
    const nb = e.target.closest('#nav .nav-btn');
    if (nb) { AudioSys.unlock(); AudioSys.sfx('click'); UI.tab = nb.dataset.tab; if (UI.tab === 'stage') UI.stageSub = 'stage'; render(); $('#view').scrollTop = 0; return; }
    if (e.target.closest('#questbar')) { AudioSys.unlock(); AudioSys.sfx('click'); navigateQuest(); return; }
    if (e.target.closest('#cur-coin-btn')) { openYouTubeModal({ mode: 'coins' }); return; }
    if (e.target.closest('#btn-sound')) { openSoundMenu(); return; }
    closeSoundMenu();
    if (e.target.closest('#btn-title-new')) { state = defaultState(); UI.nickHero = state.protagonist; AudioSys.unlock(); openNickModal(); return; }
    if (e.target.closest('#btn-title-continue')) { state = loadState() || defaultState(); if (!state.nickname) { state.nickname = RANK_DEFAULT_NAME; } if (!state.rankName || state.rankName === RANK_DEFAULT_NAME) state.rankName = state.nickname; if (!state.userId) state.userId = makeUserId(); saveNow(); enterGame(false); return; }
    if (e.target.closest('#btn-title-reset')) {
      const body = '<div style="text-align:center;padding:6px 0 8px"><p style="font-size:12.5px;color:#ffd4d8;line-height:1.5;margin:0 0 10px">기존 저장 데이터를 지우고 새로 시작할까요?</p><button class="btn btn-red btn-lg" data-act="title-reset-yes">새로 시작</button><button class="btn btn-ghost btn-lg" style="margin-top:6px" data-act="modal-close">취소</button></div>';
      openCenter('⚠ 새 게임 시작', body);
      return;
    }
    if (e.target.closest('[data-act="title-reset-yes"]')) { closeModal(); try { localStorage.removeItem(SAVE_KEY); } catch (err) { } state = defaultState(); UI.nickHero = state.protagonist; openNickModal(); return; }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target && e.target.id === 'coupon-input') { e.preventDefault(); ACTIONS['coupon-apply'](); }
    if (e.key === 'Enter' && e.target && e.target.id === 'rank-name-input') { e.preventDefault(); ACTIONS['rank-name-save'](); }
    if (e.key === 'Enter' && e.target && e.target.id === 'nick-input') { e.preventDefault(); ACTIONS['nick-confirm'](); }
    if (e.key === 'Enter' && e.target && e.target.id === 'master-code-input') { e.preventDefault(); ACTIONS['master-login'](); }
    if (e.key === 'Enter' && e.target && e.target.id === 'coupon-input') { e.preventDefault(); ACTIONS['coupon-apply'](); }
  });
  document.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'bgm-vol') { state.settings.bgmVol = Number(e.target.value); AudioSys.syncVolume(); const v = $('#bgm-vol-val'); if (v) v.textContent = Math.round(state.settings.bgmVol * 100) + '%'; saveState(); }
  });
  // 첫 터치 시 오디오 잠금 해제
  const unlock = () => { AudioSys.unlock(); if (state && state.settings.bgm) AudioSys.play('main'); };
  document.addEventListener('pointerdown', unlock, { once: true });
  document.addEventListener('keydown', unlock, { once: true });

  // 마지막 활동 시각 기록 / 저장
  const markActive = () => { if (state) { state.lastActiveAt = Date.now(); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { markActive(); saveNow(); } else if (state) { resetDailyIfNeeded(); saveNow(); } });
  window.addEventListener('pagehide', () => { if (state) { markActive(); saveNow(); } });
  window.addEventListener('beforeunload', () => { if (state) { markActive(); saveNow(); } });
  setInterval(() => { if (state && !document.hidden) { state.lastActiveAt = Date.now(); saveState(); } }, 30000);

  state = loadState();
  showTitle();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
