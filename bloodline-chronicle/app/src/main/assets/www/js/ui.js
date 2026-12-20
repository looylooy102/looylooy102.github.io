/* =========================================================================
 * Bloodline Chronicle — ui.js
 * DOM UI: title/class screens, HUD, panels (shop/inventory/enhance/gacha/map/settings)
 * ========================================================================= */
(function () {
  'use strict';
  var BC = (window.BC = window.BC || {});
  var D = BC.DATA, S = BC.Sprites;
  function $(id) { return document.getElementById(id); }
  function G() { return BC.G; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  var UI = {
    selectedCls: 'warrior',
    activePanel: null,
    enhSlot: 'weapon',
    hudT: 0,
    resetArmed: false, resetTimer: null
  };

  /* ============================== toast / loot / banner ============================== */
  UI.toast = function (msg, type) {
    var root = $('toast-root'); if (!root) return;
    var d = document.createElement('div');
    d.className = 'toast' + (type ? ' ' + type : '');
    d.textContent = msg;
    root.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 2500);
  };

  UI.loot = function (msg, color) {
    var feed = $('loot-feed'); if (!feed) return;
    var d = document.createElement('div');
    d.className = 'loot-line';
    d.style.color = color || '#ffd77a';
    d.textContent = msg;
    feed.appendChild(d);
    while (feed.children.length > 6) feed.removeChild(feed.firstChild);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 3200);
  };

  UI.banner = function (title, sub) {
    var el = $('zone-banner'); if (!el) return;
    el.querySelector('.zb-title').textContent = title;
    el.querySelector('.zb-sub').textContent = sub || '';
    el.classList.add('hidden');
    void el.offsetWidth;
    el.classList.remove('hidden');
    clearTimeout(UI._bannerT);
    UI._bannerT = setTimeout(function () { el.classList.add('hidden'); }, 2700);
  };

  UI.flashSave = function () {
    var el = $('save-indicator'); if (!el) return;
    el.classList.add('on');
    clearTimeout(UI._saveT);
    UI._saveT = setTimeout(function () { el.classList.remove('on'); }, 900);
  };

  /* ============================== screens ============================== */
  UI.initTitle = function () {
    var crest = $('crest-canvas'); if (crest) S.drawCrest(crest);
    var save = G().loadSave();
    var cont = $('btn-continue');
    if (save) { cont.classList.remove('hidden'); cont.textContent = '이어하기 (Lv.' + save.level + ' ' + (D.CLASSES[save.cls] ? D.CLASSES[save.cls].name : '') + ')'; }
    else cont.classList.add('hidden');
  };

  UI.showTitle = function () {
    G().screen = 'title'; G().setPaused(false);
    $('screen-title').classList.remove('hidden');
    $('screen-class').classList.add('hidden');
    $('hud').classList.add('hidden');
    $('screen-death').classList.add('hidden');
    UI.initTitle();
  };

  UI.showClassSelect = function () {
    G().screen = 'class';
    $('screen-title').classList.add('hidden');
    $('screen-class').classList.remove('hidden');
    UI.renderClassCards();
  };

  UI.renderClassCards = function () {
    var root = $('class-cards');
    var html = '';
    var order = ['warrior', 'elf', 'mage'];
    for (var i = 0; i < order.length; i++) {
      var id = order[i], c = D.CLASSES[id];
      var skills = c.skills.map(function (s) { return D.SKILLS[s].name; }).join(' · ');
      html += '<div class="ccard' + (UI.selectedCls === id ? ' selected' : '') + '" data-cls="' + id + '">' +
        '<canvas width="192" height="192" data-cls-art="' + id + '"></canvas>' +
        '<div class="cc-name">' + c.name + '</div>' +
        '<div class="cc-title">' + c.title + '</div>' +
        '<div class="cc-desc">' + esc(c.desc) + '</div>' +
        '<div class="cc-stats">' +
        '<div><b>' + c.hp + '</b><span>체력</span></div>' +
        '<div><b>' + c.atk + '</b><span>공격</span></div>' +
        '<div><b>' + c.def + '</b><span>방어</span></div>' +
        '<div><b>' + (c.range >= 4 ? '원거리' : '근접') + '</b><span>사거리</span></div>' +
        '</div>' +
        '<div class="cc-skills">스킬: ' + skills + '</div>' +
        '</div>';
    }
    root.innerHTML = html;
    var cards = root.querySelectorAll('.ccard');
    for (var k = 0; k < cards.length; k++) {
      (function (el) {
        el.addEventListener('click', function () {
          UI.selectedCls = el.getAttribute('data-cls');
          var all = root.querySelectorAll('.ccard');
          for (var q = 0; q < all.length; q++) all[q].classList.toggle('selected', all[q] === el);
          BC.Audio.play('click');
        });
      })(cards[k]);
    }
    var arts = root.querySelectorAll('canvas[data-cls-art]');
    for (var a = 0; a < arts.length; a++) S.drawClassCardArt(arts[a], arts[a].getAttribute('data-cls-art'));
  };

  UI.showGame = function () {
    $('screen-title').classList.add('hidden');
    $('screen-class').classList.add('hidden');
    $('screen-death').classList.add('hidden');
    $('hud').classList.remove('hidden');
    G().screen = 'game';
    UI.activePanel = null;
    UI.refreshHud(true);
    var pc = $('portrait-canvas');
    if (pc && G().state) S.drawPortrait(pc, G().state.cls);
    if (G().state) UI.banner(D.MAPS[G().state.mapId].name, D.MAPS[G().state.mapId].sub);
    G().drawMinimap();
  };

  /* ============================== HUD ============================== */
  UI.refreshHud = function (full) {
    var st = G().state; if (!st) return;
    var p = G().player;
    var mh = G().player ? BC.debug.eff().maxHp : st.hp;
    if (full) {
      $('hud-name').textContent = st.name;
      $('hud-class').textContent = D.CLASSES[st.cls].name;
      var pc = $('portrait-canvas'); if (pc) S.drawPortrait(pc, st.cls);
      if (p) {
        var skills = D.CLASSES[st.cls].skills;
        $('btn-skill1').querySelector('.sname').textContent = D.SKILLS[skills[0]].name;
        $('btn-skill2').querySelector('.sname').textContent = D.SKILLS[skills[1]].name;
      }
    }
    var eff = BC.debug.eff();
    var hpPct = Math.max(0, Math.min(100, st.hp / eff.maxHp * 100));
    $('hud-hp-fill').style.width = hpPct + '%';
    $('hud-hp-text').textContent = Math.ceil(st.hp) + ' / ' + eff.maxHp;
    var need = D.xpNext(st.level);
    var xpPct = Math.max(0, Math.min(100, st.xp / need * 100));
    $('hud-exp-fill').style.width = xpPct + '%';
    $('hud-exp-text').textContent = 'EXP ' + Math.floor(xpPct) + '%';
    $('hud-lv').textContent = 'Lv.' + st.level;
    $('hud-gold').textContent = D.fmt(st.gold);
    $('hud-map-name').textContent = D.MAPS[st.mapId].name;
    var c = st.consumables;
    var pot = (c.potion_s || 0) + (c.potion_m || 0) + (c.potion_l || 0);
    $('potion-count').textContent = pot;
    $('potion-threshold').textContent = st.autoPotion > 0 ? ('자동 ' + st.autoPotion + '%') : '자동 꺼짐';
    // auto button
    $('btn-auto').classList.toggle('on', !!st.autoHunt);
    $('auto-badge').classList.toggle('hidden', !st.autoHunt);
    // skills
    var cls = D.CLASSES[st.cls];
    var btns = [$('btn-skill1'), $('btn-skill2')];
    for (var i = 0; i < btns.length; i++) {
      var sk = cls.skills[i], cd = p ? (p.skillCd[sk] || 0) : 0;
      btns[i].classList.toggle('cooling', cd > 0);
      btns[i].classList.toggle('ready', cd <= 0);
      btns[i].querySelector('.cd').textContent = cd > 0 ? (cd >= 3 ? Math.ceil(cd) : cd.toFixed(1)) : '';
    }
    // boss bar
    var boss = G().bossShown;
    var bb = $('boss-bar');
    if (boss && boss.alive) {
      bb.classList.remove('hidden');
      $('boss-name').textContent = boss.def.name;
      $('boss-lv').textContent = 'Lv.' + boss.def.lv;
      $('boss-hp-fill').style.width = Math.max(0, Math.min(100, boss.hp / boss.maxHp * 100)) + '%';
      $('boss-hp-text').textContent = D.fmt(Math.max(0, boss.hp)) + ' / ' + D.fmt(boss.maxHp);
    } else bb.classList.add('hidden');
    // card badge
    var cb = $('card-badge');
    if (st.activeCard && D.CARDS[st.activeCard]) {
      cb.classList.remove('hidden');
      cb.textContent = '변신: ' + D.CARDS[st.activeCard].name + '  ' + D.mmss(st.cards[st.activeCard] || 0);
    } else cb.classList.add('hidden');
  };

  UI.tick = function (dt) {
    if (G().screen !== 'game') return;
    UI.hudT += dt;
    if (UI.hudT >= 0.09) { UI.hudT = 0; UI.refreshHud(false); }
  };

  /* ============================== PANELS ============================== */
  var PANEL_IDS = ['panel-shop', 'panel-scroll', 'panel-blacksmith', 'panel-inventory', 'panel-enhance', 'panel-gacha', 'panel-map', 'panel-settings', 'panel-npc'];

  UI.closePanels = function () {
    for (var i = 0; i < PANEL_IDS.length; i++) { var el = $(PANEL_IDS[i]); if (el) el.classList.add('hidden'); }
    $('panel-backdrop').classList.add('hidden');
    $('fx-overlay').classList.add('hidden');
    UI.activePanel = null;
    G().setPaused(false);
    UI.refreshHud(false);
  };

  function openPanel(id, renderFn) {
    for (var i = 0; i < PANEL_IDS.length; i++) { var el = $(PANEL_IDS[i]); if (el) el.classList.add('hidden'); }
    var panel = $(id);
    renderFn && renderFn();
    panel.classList.remove('hidden');
    $('panel-backdrop').classList.remove('hidden');
    UI.activePanel = id;
    G().setPaused(true);
    BC.Audio.play('click');
  }
  UI.openPanel = openPanel;

  UI.openNPC = function (npc) {
    if (npc.id === 'grocer') openPanel('panel-shop', UI.renderShop);
    else if (npc.id === 'scroll') openPanel('panel-scroll', UI.renderScrollShop);
    else if (npc.id === 'blacksmith') openPanel('panel-enhance', UI.renderEnhance);
    else if (npc.id === 'gacha') openPanel('panel-gacha', UI.renderGacha);
  };

  function paintIcons(root) {
    var cs = root.querySelectorAll('canvas[data-kind]');
    for (var i = 0; i < cs.length; i++) {
      var cv = cs[i];
      S.drawItemIcon(cv.getContext('2d'), { kind: cv.getAttribute('data-kind'), id: cv.getAttribute('data-id') }, cv.width);
    }
  }

  /* ---------- shop ---------- */
  function shopRow(id) {
    var def = D.CONSUMABLES[id];
    var st = G().state;
    var owned = st.consumables[id] || 0;
    return '<div class="shop-item">' +
      '<div class="ico"><canvas width="72" height="72" data-kind="' + def.kind + '" data-id="' + id + '"></canvas></div>' +
      '<div><div class="si-name">' + def.name + '</div><div class="si-desc">' + def.desc + ' · 보유 ' + owned + '</div></div>' +
      '<div class="si-right"><span class="price">' + D.fmt(def.price) + ' 아데나</span>' +
      '<button class="btn small primary shop-buy" data-id="' + id + '" data-qty="1">구매</button>' +
      '<button class="btn small ghost shop-buy" data-id="' + id + '" data-qty="10">x10</button></div></div>';
  }

  UI.renderShop = function () {
    var body = $('shop-body');
    body.innerHTML = '<div class="row between"><span class="muted">여명의 성채 잡화점 — 모험에 필요한 회복제를 판매합니다.</span><span class="gold-txt">보유: ' + D.fmt(G().state.gold) + ' 아데나</span></div>' +
      '<div class="sec-title">회복제</div>' + D.SHOP_GROCER.map(shopRow).join('') +
      '<div class="muted" style="margin-top:8px">회복제는 설정에서 자동 사용 임계치를 정하면 전투 중 자동으로 마십니다.</div>';
    paintIcons(body);
    body.querySelectorAll('.shop-buy').forEach(function (b) {
      b.addEventListener('click', function () {
        G().buy(b.getAttribute('data-id'), parseInt(b.getAttribute('data-qty'), 10));
        UI.renderShop();
      });
    });
  };

  UI.renderScrollShop = function () {
    var body = $('scroll-body');
    body.innerHTML = '<div class="row between"><span class="muted">여명의 성채 주문서 상점 — 장비 강화 주문서를 판매합니다.</span><span class="gold-txt">보유: ' + D.fmt(G().state.gold) + ' 아데나</span></div>' +
      '<div class="sec-title">강화 주문서</div>' + D.SHOP_SCROLL.map(shopRow).join('') +
      '<div class="enh-info" style="margin-top:8px">일반 주문서는 <b>+6까지 안전</b>, <b>+7부터는 실패 시 장비가 파괴</b>됩니다.<br>축복받은 주문서는 한 번에 <b>+1~+3</b> 강화되며, +7 이상 도전에서 실패해도 <b>장비는 보존</b>됩니다.</div>';
    paintIcons(body);
    body.querySelectorAll('.shop-buy').forEach(function (b) {
      b.addEventListener('click', function () {
        G().buy(b.getAttribute('data-id'), parseInt(b.getAttribute('data-qty'), 10));
        UI.renderScrollShop();
      });
    });
  };

  /* ---------- inventory ---------- */
  UI.renderInventory = function () {
    var st = G().state, body = $('inventory-body');
    var eff = BC.debug.eff();
    var wdef = D.WEAPONS[st.weapon.id], adef = D.ARMORS[st.armor.id];
    var html = '';
    html += '<div class="sec-title">능력치</div>';
    html += '<div class="enh-info">공격력 <b>' + Math.round(eff.atk) + '</b> (기본 ' + Math.round(D.CLASSES[st.cls].atk + D.CLASSES[st.cls].atkPer * (st.level - 1)) + ' + 무기 ' + Math.round(eff.weaponAtk) + ') · 방어력 <b>' + Math.round(eff.def) + '</b> (방어구 ' + eff.armorDef + ') · 공격속도 <b>' + (1 / eff.atkInterval).toFixed(2) + '/s</b> · 이동속도 <b>' + eff.moveSpeed.toFixed(2) + '</b> · 치명타 <b>' + Math.round(eff.crit * 100) + '%</b></div>';
    html += '<div class="sec-title">장착 중</div>';
    html += '<div class="inv-item"><div class="ico"><canvas width="72" height="72" data-kind="weapon" data-id="' + st.weapon.id + '"></canvas></div>' +
      '<div><div class="ii-name"><span class="g-' + wdef.grade + '">' + D.equipName(st.weapon.id, st.weapon.enh) + '</span> <span class="muted">' + D.GRADE_NAMES[wdef.grade] + '</span></div>' +
      '<div class="ii-sub">공격력 +' + Math.round(eff.weaponAtk) + ' (기본 ' + wdef.base + ' + 강화 ' + (eff.weaponAtk - wdef.base) + ')</div></div></div>';
    html += '<div class="inv-item"><div class="ico"><canvas width="72" height="72" data-kind="armor" data-id="' + st.armor.id + '"></canvas></div>' +
      '<div><div class="ii-name"><span class="g-' + adef.grade + '">' + D.equipName(st.armor.id, st.armor.enh) + '</span> <span class="muted">' + D.GRADE_NAMES[adef.grade] + '</span></div>' +
      '<div class="ii-sub">방어력 +' + eff.armorDef + ' (기본 ' + adef.base + ' + 강화 ' + (eff.armorDef - adef.base) + ')</div></div></div>';
    html += '<div class="sec-title">가방 — 장비 (' + st.bag.length + ')</div>';
    if (!st.bag.length) html += '<div class="muted">보관 중인 장비가 없습니다. 사냥터에서 장비를 획득해 보세요.</div>';
    for (var i = 0; i < st.bag.length; i++) {
      var it = st.bag[i], edef = D.EQUIP[it.id];
      var wrong = it.kind === 'weapon' && edef.cls !== st.cls;
      var stat = it.kind === 'weapon' ? ('공격력 +' + D.weaponAtk(it.id, it.enh)) : ('방어력 +' + D.armorDef(it.id, it.enh));
      html += '<div class="inv-item"><div class="ico"><canvas width="72" height="72" data-kind="' + it.kind + '" data-id="' + it.id + '"></canvas></div>' +
        '<div><div class="ii-name"><span class="g-' + edef.grade + '">' + D.equipName(it.id, it.enh) + '</span> <span class="muted">' + D.GRADE_NAMES[edef.grade] + '</span></div><div class="ii-sub">' + stat + (wrong ? ' · 다른 직업 전용' : '') + '</div></div>' +
        '<div class="si-right"><button class="btn small ghost bag-equip" data-uid="' + it.uid + '"' + (wrong ? ' disabled' : '') + '>장착</button></div></div>';
    }
    html += '<div class="sec-title">소모품</div>';
    var cons = [['potion_s', 'potion'], ['potion_m', 'potion'], ['potion_l', 'potion'], ['scroll_w', 'scroll'], ['scroll_a', 'scroll'], ['scroll_b', 'scroll']];
    html += '<div class="enh-info">';
    html += cons.map(function (q) { return D.CONSUMABLES[q[0]].name + ' <b>' + (st.consumables[q[0]] || 0) + '</b>'; }).join(' · ');
    html += '</div>';
    if (st.activeCard) {
      var cd = D.CARDS[st.activeCard];
      html += '<div class="sec-title">변신</div><div class="enh-info"><b>' + cd.name + '</b> (' + D.CARD_GRADE_NAMES[cd.grade] + ') — 남은 시간 <b>' + D.mmss(st.cards[st.activeCard]) + '</b><br>공격속도 +' + Math.round(cd.atkSpd * 100) + '% · 이동속도 +' + Math.round(cd.move * 100) + '%' + (cd.atkPct ? ' · 공격력 +' + Math.round(cd.atkPct * 100) + '%' : '') + (cd.crit ? ' · 치명타 +' + Math.round(cd.crit * 100) + '%' : '') + '</div>';
    }
    body.innerHTML = html;
    paintIcons(body);
    body.querySelectorAll('.bag-equip').forEach(function (b) {
      b.addEventListener('click', function () {
        var r = G().equipFromBag(b.getAttribute('data-uid'));
        if (!r.ok && r.reason === 'wrong_class') UI.toast('다른 직업 전용 장비입니다.', 'warn');
        UI.renderInventory();
      });
    });
  };

  /* ---------- enhance ---------- */
  UI.renderEnhance = function () {
    var st = G().state, body = $('enhance-body');
    var slot = UI.enhSlot;
    var item = slot === 'weapon' ? st.weapon : st.armor;
    var def = D.EQUIP[item.id];
    var cur = item.enh;
    var maxed = cur >= D.ENHANCE.max;
    var normalId = slot === 'weapon' ? 'scroll_w' : 'scroll_a';
    var normalCnt = st.consumables[normalId] || 0;
    var blessedCnt = st.consumables.scroll_b || 0;
    var isDanger = cur >= D.ENHANCE.safeMax;
    var nextRate = D.normalSuccessRate(cur, cur + 1);
    var statNow = slot === 'weapon' ? D.weaponAtk(item.id, cur) : D.armorDef(item.id, cur);

    function slotRow(sl) {
      var it = sl === 'weapon' ? st.weapon : st.armor;
      var d = D.EQUIP[it.id];
      var stat = sl === 'weapon' ? ('공격력 +' + D.weaponAtk(it.id, it.enh)) : ('방어력 +' + D.armorDef(it.id, it.enh));
      return '<div class="enh-slot' + (slot === sl ? ' sel' : '') + '" data-slot="' + sl + '">' +
        '<div class="ico"><canvas width="72" height="72" data-kind="' + sl + '" data-id="' + it.id + '"></canvas></div>' +
        '<div style="flex:1"><div class="ii-name"><span class="g-' + d.grade + '">' + d.name + '</span> <span class="muted">' + (sl === 'weapon' ? '무기' : '방어구') + '</span></div><div class="ii-sub">' + stat + ' · 최대 +10</div></div>' +
        '<div class="enh-plus ' + (it.enh >= 7 ? 'danger' : (it.enh >= 1 ? '' : 'safe')) + '">+' + it.enh + '</div></div>';
    }

    var html = '<div class="sec-title">강화할 장비 선택</div>' + slotRow('weapon') + slotRow('armor');
    html += '<div class="sec-title">강화 정보</div><div class="enh-info">';
    if (maxed) html += '<b>+10</b> — 최대 강화 단계에 도달했습니다.';
    else if (!isDanger) html += '현재 <b>+' + cur + '</b> → <b>+' + (cur + 1) + '</b><br>일반 주문서: <b>성공 확률 100%</b> ( +6까지 안전 구간 · 실패해도 파괴 없음 )<br>축복받은 주문서: <b>+1~+3</b> (60% / 30% / 10%)';
    else html += '현재 <b>+' + cur + '</b> → <b>+' + (cur + 1) + '</b><br>일반 주문서: 성공 확률 <b style="color:#ff9b7a">' + Math.round(nextRate * 100) + '%</b> · <b style="color:#ff6b6b">실패 시 장비 파괴(증발)!</b><br>축복받은 주문서: <b>+1~+3</b>, 성공확률 70% · 실패 시 주문서만 소모 (장비 보존)';
    html += '<br>강화 시 ' + (slot === 'weapon' ? '무기 공격력 +2' : '방어구 방어력 +1') + ', <b>+7 이상</b>부터 추가 각성 보너스.</div>';
    html += '<div class="enh-actions">';
    html += '<button class="enh-btn enh-do" data-scroll="normal" data-testid="enh-normal"' + (maxed || normalCnt <= 0 ? ' disabled' : '') + '><b>일반 ' + (slot === 'weapon' ? '무기' : '방어구') + ' 강화 주문서 <span class="cnt">×' + normalCnt + '</span></b><small>' + (maxed ? '최대 강화' : (isDanger ? '성공 ' + Math.round(nextRate * 100) + '% · 실패 시 파괴!' : '100% 안전 강화')) + '</small></button>';
    html += '<button class="enh-btn blessed enh-do" data-scroll="blessed" data-testid="enh-blessed"' + (maxed || blessedCnt <= 0 ? ' disabled' : '') + '><b>축복받은 주문서 <span class="cnt">×' + blessedCnt + '</span></b><small>' + (maxed ? '최대 강화' : (isDanger ? '+1~+3 · 성공 70% · 실패해도 보존' : '성공 확정 +1~+3')) + '</small></button>';
    html += '</div>';
    html += '<div class="sec-title">강화 기록</div><div class="enh-log">';
    if (!st.enhanceLog.length) html += '<div>아직 강화 기록이 없습니다.</div>';
    for (var i = 0; i < Math.min(st.enhanceLog.length, 12); i++) {
      var lg = st.enhanceLog[i];
      var cls2 = lg.destroyed ? 'fail' : (lg.preserved ? 'fail' : (lg.scrollType === 'blessed' ? 'great' : 'ok'));
      var txt = (lg.scrollType === 'blessed' ? '[축복]' : '[일반]') + ' ' + lg.name + ' +' + lg.from + ' → ' + (lg.destroyed ? '파괴됨' : (lg.preserved ? '실패(장비 보존)' : '+' + lg.to));
      html += '<div class="' + cls2 + '">' + txt + '</div>';
    }
    html += '</div>';
    body.innerHTML = html;
    paintIcons(body);
    body.querySelectorAll('.enh-slot').forEach(function (el) {
      el.addEventListener('click', function () { UI.enhSlot = el.getAttribute('data-slot'); BC.Audio.play('click'); UI.renderEnhance(); });
    });
    body.querySelectorAll('.enh-do').forEach(function (b) {
      b.addEventListener('click', function () {
        var res = G().enhance(UI.enhSlot, b.getAttribute('data-scroll'));
        if (!res.ok) { UI.toast(res.reason === 'max' ? '최대 강화 단계입니다.' : '주문서가 부족합니다.', 'warn'); return; }
        UI.renderEnhance();
        UI.showEnhanceFX(res);
      });
    });
  };

  UI.showEnhanceFX = function (res) {
    var ov = $('fx-overlay'), c = $('fx-content');
    var html = '';
    if (res.destroyed) {
      BC.Audio.play('enhanceFail');
      html += '<div class="fx-burst">✹</div><div class="fx-title fail">장비 파괴!</div>';
      html += '<div class="fx-result-item destroyed">' + esc(res.itemName) + ' +' + res.from + '</div>';
      html += '<div class="fx-sub">강화에 실패하여 장비가 <b>증발</b>했습니다…<br>대장장이가 낡은 장비를 쥐어주었습니다: <b>' + esc(res.fallback) + '</b></div>';
    } else if (res.preserved) {
      BC.Audio.play('enhanceFail');
      html += '<div class="fx-title fail">강화 실패</div>';
      html += '<div class="fx-result-item">' + esc(res.itemName) + ' +' + res.from + '</div>';
      html += '<div class="fx-sub">축복의 힘이 장비를 지켜냈습니다.<br>주문서만 소모되고 장비는 <b>보존</b>되었습니다.</div>';
    } else {
      BC.Audio.play('enhanceSuccess');
      html += '<div class="fx-burst">✦</div><div class="fx-title good">' + (res.scrollType === 'blessed' ? '축복 강화 성공!' : '강화 성공!') + '</div>';
      html += '<div class="fx-result-item ok">' + esc(res.itemName) + ' +' + res.to + (res.amount > 1 ? ' <small>(+' + res.amount + ')</small>' : '') + '</div>';
      if (res.safe) html += '<div class="fx-sub">안전 구간(+6까지) 강화 성공!<br>다음 단계 <b>+' + (res.to + 1) + '</b>부터는 실패 시 장비가 파괴됩니다.</div>';
      else if (res.scrollType === 'blessed') html += '<div class="fx-sub">축복받은 주문서가 <b>+' + res.amount + '</b> 만큼 강화했습니다.</div>';
      else html += '<div class="fx-sub">+7 이상 도전 성공! <b>+' + res.to + '</b> 각성 보너스가 적용되었습니다.</div>';
    }
    html += '<button class="btn primary" id="fx-ok" style="margin-top:10px">확인</button>';
    c.innerHTML = html;
    ov.classList.remove('hidden');
    $('fx-ok').addEventListener('click', function () {
      ov.classList.add('hidden');
      BC.Audio.play('click');
      UI.refreshHud(false);
    });
  };

  /* ---------- gacha ---------- */
  function cardRowHtml(id) {
    var st = G().state, card = D.CARDS[id];
    var left = st.cards[id] || 0;
    var active = st.activeCard === id;
    var buffs = '공속 +' + Math.round(card.atkSpd * 100) + '% · 이동 +' + Math.round(card.move * 100) + '%' + (card.atkPct ? ' · 공격 +' + Math.round(card.atkPct * 100) + '%' : '') + (card.crit ? ' · 치명 +' + Math.round(card.crit * 100) + '%' : '');
    return '<div class="card-row' + (active ? ' active' : '') + '" data-card="' + id + '">' +
      '<div class="ico" style="width:46px;height:46px"><canvas width="120" height="120" data-card-art="' + id + '"></canvas></div>' +
      '<div><div class="ii-name"><span class="g-' + card.grade + '">' + card.name + '</span><span class="grade g-' + card.grade + '">' + D.CARD_GRADE_NAMES[card.grade] + '</span></div>' +
      '<div class="card-buffs">' + buffs + '</div></div>' +
      '<span class="time">' + D.mmss(left) + '</span>' +
      '<button class="btn small ' + (active ? 'ghost' : 'primary') + ' gacha-transform" data-card="' + id + '">' + (active ? '해제' : '변신') + '</button>' +
      '</div>';
  }

  UI.renderGacha = function () {
    var st = G().state, body = $('gacha-body');
    var ownedIds = Object.keys(st.cards).filter(function (id) { return st.cards[id] > 0 && D.CARDS[id]; });
    var html = '<div class="gacha-banner"><h4>변신 카드 뽑기</h4><div class="muted">변신하면 외형과 함께 <b>공격속도·이동속도</b>가 실제로 빨라집니다.</div></div>';
    html += '<div class="row between"><span class="muted">보유 아데나</span><span class="gold-txt">' + D.fmt(st.gold) + ' 아데나</span></div>';
    html += '<div class="gacha-buttons" style="margin-top:8px">' +
      '<button class="gacha-btn" data-pull="1" data-testid="gacha-1"><b>1회 뽑기</b><small>' + D.fmt(D.GACHA.cost1) + ' 아데나</small></button>' +
      '<button class="gacha-btn" data-pull="11" data-testid="gacha-11"><b>11회 뽑기</b><small>' + D.fmt(D.GACHA.cost11) + ' 아데나</small></button></div>';
    html += '<div class="rate-line">일반 55% · 희귀 30% · 영웅 12% · 전설 3% — 중복 카드는 남은 시간 +2분</div>';
    html += '<div class="sec-title">보유 변신 카드 (' + ownedIds.length + ')</div>';
    if (!ownedIds.length) html += '<div class="muted">보유한 변신 카드가 없습니다. 뽑기로 첫 변신을 얻어 보세요.</div>';
    // sort by grade
    var order = { legend: 0, epic: 1, rare: 2, common: 3 };
    ownedIds.sort(function (a, b) { return order[D.CARDS[a].grade] - order[D.CARDS[b].grade]; });
    html += ownedIds.map(cardRowHtml).join('');
    body.innerHTML = html;
    var arts = body.querySelectorAll('canvas[data-card-art]');
    for (var i = 0; i < arts.length; i++) S.drawCardArt(arts[i], D.CARDS[arts[i].getAttribute('data-card-art')], st.cls);
    body.querySelectorAll('.gacha-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        var count = parseInt(b.getAttribute('data-pull'), 10);
        var r = G().gacha(count);
        if (!r.ok) return;
        BC.Audio.play('gacha');
        UI.renderGacha();
        UI.showGachaReveal(r.pulls);
      });
    });
    body.querySelectorAll('.gacha-transform').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-card');
        if (st.activeCard === id) G().cancelTransform(); else G().transformCard(id);
        UI.renderGacha();
        UI.refreshHud(false);
      });
    });
  };

  UI.showGachaReveal = function (pulls) {
    var ov = $('fx-overlay'), c = $('fx-content');
    var best = 'common';
    var order = { common: 0, rare: 1, epic: 2, legend: 3 };
    var html = '<div class="fx-title good">변신 카드 획득!</div><div class="pull-grid">';
    for (var i = 0; i < pulls.length; i++) {
      var p = pulls[i], card = D.CARDS[p.cardId];
      if (order[p.grade] > order[best]) best = p.grade;
      html += '<div class="pull-card ' + p.grade + '"><canvas width="160" height="160" data-pull-art="' + p.cardId + '"></canvas>' +
        '<div class="pn g-' + p.grade + '">' + card.name + '</div>' +
        '<div class="muted g-' + p.grade + '">' + D.CARD_GRADE_NAMES[p.grade] + (p.isNew ? ' · NEW' : ' · 시간 +2분') + '</div></div>';
    }
    html += '</div><button class="btn primary" id="fx-ok" style="margin-top:14px">확인</button>';
    c.innerHTML = html;
    var arts = c.querySelectorAll('canvas[data-pull-art]');
    for (var k = 0; k < arts.length; k++) S.drawCardArt(arts[k], D.CARDS[arts[k].getAttribute('data-pull-art')], G().state.cls);
    ov.classList.remove('hidden');
    if (best === 'legend') BC.Audio.play('legend'); else if (best === 'epic') BC.Audio.play('rare');
    $('fx-ok').addEventListener('click', function () { ov.classList.add('hidden'); BC.Audio.play('click'); UI.renderGacha(); UI.refreshHud(false); });
  };

  /* ---------- map ---------- */
  UI.renderMap = function () {
    var st = G().state, body = $('map-body');
    var html = '<div class="muted" style="margin-bottom:8px">현재 위치: <b class="gold-txt">' + D.MAPS[st.mapId].name + '</b></div>';
    for (var i = 0; i < D.MAP_ORDER.length; i++) {
      var id = D.MAP_ORDER[i], m = D.MAPS[id];
      var cur = st.mapId === id;
      var locked = st.level < (m.req || 0);
      html += '<div class="map-item' + (cur ? ' cur' : '') + '">' +
        '<div class="mi-ico">' + (id === 'town' ? '城' : (id === 'field1' ? '野' : (id === 'field2' ? '廢' : '墓'))) + '</div>' +
        '<div><div class="mi-name">' + m.name + (cur ? ' <span class="muted">(현재 위치)</span>' : '') + '</div><div class="mi-sub">' + m.sub + ' — ' + esc(m.desc) + '</div></div>' +
        (cur ? '<button class="btn small ghost" disabled>이동 중</button>' : '<button class="btn small primary map-go" data-map="' + id + '"' + (locked ? ' disabled' : '') + '>' + (locked ? 'Lv.' + m.req + ' 필요' : '이동') + '</button>') +
        '</div>';
    }
    body.innerHTML = html;
    body.querySelectorAll('.map-go').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-map');
        if (G().travel(id)) { UI.closePanels(); }
      });
    });
  };

  /* ---------- settings ---------- */
  UI.renderSettings = function () {
    var st = G().state, body = $('settings-body');
    var html = '';
    html += '<div class="set-row"><span>효과음 (SFX)</span><div class="toggle' + (st.settings.sfx ? ' on' : '') + '" id="set-sfx"></div></div>';
    html += '<div class="set-row"><span>배경음악 (BGM)</span><div class="toggle' + (st.settings.music ? ' on' : '') + '" id="set-music"></div></div>';
    html += '<div class="set-row"><span>회복제 자동 사용<br><small class="muted">HP가 이 비율 이하일 때 자동 복용 (0% = 끄기)</small></span><span><input type="range" id="set-potion" min="0" max="90" step="10" value="' + st.autoPotion + '"> <b class="gold-txt" id="set-potion-val">' + (st.autoPotion > 0 ? st.autoPotion + '%' : '꺼짐') + '</b></span></div>';
    html += '<div class="set-row"><span>자동 저장</span><span class="muted">localStorage · 변경 즉시 / 화면 이탈 시 저장</span></div>';
    html += '<div class="set-row"><span>플레이 시간</span><span class="muted">' + D.mmss(st.stats.playTime || 0) + '</span></div>';
    html += '<div class="enh-info" style="margin-top:10px"><b>혈맹의 검 : 크로니클</b> v0.1.0 (프로토타입)<br>100% 오리지널 그래픽·효과음 · 오프라인 실행 · 서버 수집 없음<br>원작 게임의 명칭·이미지·음원은 일절 사용하지 않았습니다.</div>';
    html += '<div style="margin-top:12px;text-align:center"><button class="btn small ghost danger-btn" id="set-reset">' + (UI.resetArmed ? '정말 초기화하려면 한 번 더 누르세요!' : '저장 데이터 초기화 (새 게임)') + '</button></div>';
    body.innerHTML = html;
    $('set-sfx').addEventListener('click', function () {
      st.settings.sfx = !st.settings.sfx; BC.Audio.setSfx(st.settings.sfx); G().markDirty(); UI.renderSettings();
    });
    $('set-music').addEventListener('click', function () {
      st.settings.music = !st.settings.music; BC.Audio.setMusic(st.settings.music); G().markDirty(); UI.renderSettings();
    });
    $('set-potion').addEventListener('input', function (e) {
      st.autoPotion = parseInt(e.target.value, 10) || 0;
      $('set-potion-val').textContent = st.autoPotion > 0 ? st.autoPotion + '%' : '꺼짐';
      $('potion-threshold').textContent = st.autoPotion > 0 ? ('자동 ' + st.autoPotion + '%') : '자동 꺼짐';
      G().markDirty();
    });
    $('set-reset').addEventListener('click', function () {
      if (!UI.resetArmed) {
        UI.resetArmed = true; UI.renderSettings();
        clearTimeout(UI.resetTimer); UI.resetTimer = setTimeout(function () { UI.resetArmed = false; if (UI.activePanel === 'panel-settings') UI.renderSettings(); }, 3000);
      } else {
        UI.resetArmed = false;
        G().wipeSave();
        location.reload();
      }
    });
  };

  /* ---------- death ---------- */
  UI.showDeath = function () {
    $('screen-death').classList.remove('hidden');
  };
  UI.hideDeath = function () { $('screen-death').classList.add('hidden'); };

  /* ---------- back handling (Android hardware back / browser back) ---------- */
  BC.handleBack = function () {
    if (G().screen === 'game') {
      if (!$('fx-overlay').classList.contains('hidden')) { $('fx-overlay').classList.add('hidden'); return true; }
      if (UI.activePanel) { UI.closePanels(); return true; }
      return false;
    }
    if (G().screen === 'class') { UI.showTitle(); return true; }
    return false;
  };

  /* ============================== WIRING ============================== */
  UI.init = function () {
    // hooks
    var g = G();
    g.hooks.onToast = UI.toast;
    g.hooks.onLoot = UI.loot;
    g.hooks.onBanner = UI.banner;
    g.hooks.onDeath = UI.showDeath;
    g.hooks.onSave = UI.flashSave;
    g.hooks.onFrame = UI.tick;
    g.hooks.onHudDirty = function () { UI.refreshHud(false); };

    // title
    $('btn-newgame').addEventListener('click', function () { BC.Audio.unlock(); BC.Audio.play('click'); UI.showClassSelect(); });
    $('btn-continue').addEventListener('click', function () {
      BC.Audio.unlock(); BC.Audio.play('click');
      if (g.continueGame()) UI.showGame(); else UI.toast('저장 데이터를 불러오지 못했습니다.', 'warn');
    });
    $('btn-class-back').addEventListener('click', function () { BC.Audio.play('click'); UI.showTitle(); });
    $('btn-class-start').addEventListener('click', function () {
      BC.Audio.unlock(); BC.Audio.play('click');
      var name = $('input-name').value || '모험가';
      g.startNewGame(UI.selectedCls, name);
      UI.showGame();
      UI.toast(D.CLASSES[UI.selectedCls].name + ' ' + g.state.name + ' — 모험이 시작됩니다!', 'good');
    });

    // HUD buttons
    $('btn-map').addEventListener('click', function () { openPanel('panel-map', UI.renderMap); });
    $('btn-bag').addEventListener('click', function () { openPanel('panel-inventory', UI.renderInventory); });
    $('btn-enhance').addEventListener('click', function () { openPanel('panel-enhance', UI.renderEnhance); });
    $('btn-gacha').addEventListener('click', function () { openPanel('panel-gacha', UI.renderGacha); });
    $('btn-settings').addEventListener('click', function () { openPanel('panel-settings', UI.renderSettings); });

    // close buttons & backdrop
    document.querySelectorAll('.panel-close').forEach(function (b) { b.addEventListener('click', function () { BC.Audio.play('click'); UI.closePanels(); }); });
    $('panel-backdrop').addEventListener('click', function () { UI.closePanels(); });

    // bottom-right actions
    $('btn-auto').addEventListener('click', function () { BC.Audio.unlock(); BC.Audio.play('click'); g.toggleAuto(); UI.refreshHud(false); });
    $('btn-potion').addEventListener('click', function () { BC.Audio.unlock(); g.usePotion(false); UI.refreshHud(false); });
    $('btn-skill1').addEventListener('click', function () { BC.Audio.unlock(); g.castSkill(D.CLASSES[g.state.cls].skills[0]); UI.refreshHud(false); });
    $('btn-skill2').addEventListener('click', function () { BC.Audio.unlock(); g.castSkill(D.CLASSES[g.state.cls].skills[1]); UI.refreshHud(false); });

    // death revive
    $('btn-revive').addEventListener('click', function () { BC.Audio.play('click'); UI.hideDeath(); g.revive(); UI.refreshHud(true); });
  };

  BC.UI = UI;
})();
