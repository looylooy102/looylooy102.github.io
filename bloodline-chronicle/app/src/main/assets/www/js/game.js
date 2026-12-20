/* =========================================================================
 * Bloodline Chronicle — game.js
 * Core simulation: world, combat, drops, enhancement, gacha, save/load, render
 * ========================================================================= */
(function () {
  'use strict';
  var BC = (window.BC = window.BC || {});
  var D = BC.DATA, S = BC.Sprites;
  var HW = D.HW, HH = D.HH;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function dist(x1, y1, x2, y2) { var dx = x1 - x2, dy = y1 - y2; return Math.sqrt(dx * dx + dy * dy); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ======================================================================
   * GAME OBJECT
   * ====================================================================== */
  var G = {
    screen: 'title', paused: false, running: false,
    state: null, runtime: null, player: null,
    view: { cssW: 360, cssH: 640, dpr: 1, scale: 1, cw: 360, ch: 640 },
    cam: { x: 0, y: 0, sx: 0, sy: 0, shakeAmp: 0, shakeT: 0 },
    input: { joyActive: false, joyId: null, joyX: 0, joyY: 0, keys: {}, keysX: 0, keysY: 0 },
    time: 0, rollQueue: [],
    rng: function () { if (G.rollQueue.length) return G.rollQueue.shift(); return Math.random(); },
    dirty: false, saveT: 0, lastSaveAt: 0,
    test: { floatingTexts: 0, crits: 0, lastEnhance: null, enhanceHistory: [], hits: 0, kills: 0, pickups: 0, gachaPulls: 0, skillCasts: 0 },
    minimapT: 0,
    hooks: { onToast: null, onLoot: null, onBanner: null, onDeath: null, onLevelUp: null, onSave: null, onZoneChange: null, onHudDirty: null }
  };
  window.BC.G = G;

  /* ======================================================================
   * STATE / STATS
   * ====================================================================== */
  function newState(clsId, name) {
    var c = D.CLASSES[clsId];
    var st = {
      v: 1, name: (name || '모험가').trim().slice(0, 10) || '모험가', cls: clsId,
      level: 1, xp: 0, hp: c.hp, gold: 300,
      mapId: 'town', px: D.MAPS.town.spawn.x, py: D.MAPS.town.spawn.y,
      weapon: { id: D.STARTER_WEAPON[clsId], enh: 0 },
      armor: { id: 'armor_0', enh: 0 },
      bag: [],
      consumables: { potion_s: 5, potion_m: 0, potion_l: 0, scroll_w: 2, scroll_a: 1, scroll_b: 0 },
      cards: {}, activeCard: null,
      autoPotion: 50, autoHunt: false,
      settings: { sfx: true, music: true },
      enhanceLog: [],
      stats: { kills: 0, bossKills: 0, deaths: 0, goldEarned: 0, crits: 0, transforms: 0, gachaPulls: 0, playTime: 0 },
      uidSeq: 1, createdAt: Date.now()
    };
    return st;
  }

  function clsDef() { return D.CLASSES[G.state.cls]; }
  function maxHp() { return Math.round(clsDef().hp + clsDef().hpPer * (G.state.level - 1)); }
  function weaponAtk() { return D.weaponAtk(G.state.weapon.id, G.state.weapon.enh); }
  function armorDef() { return D.armorDef(G.state.armor.id, G.state.armor.enh); }
  function activeCardDef() { return G.state && G.state.activeCard ? D.CARDS[G.state.activeCard] : null; }
  function atkTotal() {
    var c = clsDef();
    var base = c.atk + c.atkPer * (G.state.level - 1) + weaponAtk();
    var card = activeCardDef();
    if (card && card.atkPct) base *= (1 + card.atkPct);
    return base;
  }
  function defTotal() {
    var c = clsDef();
    var d = c.def + c.defPer * (G.state.level - 1) + armorDef();
    if (G.player && G.player.buffs.ironwall > 0) d *= 2.5;
    return d;
  }
  function atkSpeedMult() {
    var card = activeCardDef();
    return 1 + (card && card.atkSpd ? card.atkSpd : 0);
  }
  function atkInterval() { return clsDef().atkInt / atkSpeedMult(); }
  function moveSpeed() {
    var m = clsDef().move;
    var card = activeCardDef();
    if (card && card.move) m *= (1 + card.move);
    if (G.player && G.player.buffs.windwalk > 0) m *= 1.4;
    return m;
  }
  function critChance() {
    var cc = clsDef().crit;
    var card = activeCardDef();
    if (card && card.crit) cc += card.crit;
    return cc;
  }

  /* ======================================================================
   * SAVE / LOAD
   * ====================================================================== */
  G.markDirty = function () { G.dirty = true; };
  G.save = function () {
    if (!G.state) return;
    if (G.player) { G.state.px = G.player.x; G.state.py = G.player.y; }
    try { localStorage.setItem(D.SAVE_KEY, JSON.stringify(G.state)); } catch (e) {}
    G.dirty = false; G.lastSaveAt = Date.now();
    if (G.hooks.onSave) G.hooks.onSave();
  };
  G.loadSave = function () {
    try {
      var raw = localStorage.getItem(D.SAVE_KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || s.v !== 1 || !s.cls || !D.CLASSES[s.cls]) return null;
      // migrate defaults
      if (!s.consumables) s.consumables = {};
      if (!s.settings) s.settings = { sfx: true, music: true };
      if (!s.stats) s.stats = {};
      if (!s.cards) s.cards = {};
      if (!s.bag) s.bag = [];
      if (!s.enhanceLog) s.enhanceLog = [];
      return s;
    } catch (e) { return null; }
  };
  G.wipeSave = function () { try { localStorage.removeItem(D.SAVE_KEY); } catch (e) {} };

  /* ======================================================================
   * WORLD GENERATION
   * ====================================================================== */
  function makeGrid(w, h, fill) {
    var g = new Array(h);
    for (var y = 0; y < h; y++) { g[y] = new Array(w); for (var x = 0; x < w; x++) g[y][x] = typeof fill === 'function' ? fill(x, y) : fill; }
    return g;
  }

  function buildTown(def) {
    var w = def.w, h = def.h, rng = mulberry32(def.seed);
    var tiles = makeGrid(w, h, function (x, y) { return S.hash2(x, y) > 0.45 ? 'grass' : 'grass_d'; });
    var blocked = makeGrid(w, h, 0);
    var props = [], portals = [], npcs = [];
    var i, x, y;

    // border
    for (x = 0; x < w; x++) { blocked[0][x] = 1; blocked[h - 1][x] = 1; }
    for (y = 0; y < h; y++) { blocked[y][0] = 1; blocked[y][w - 1] = 1; }

    // plaza
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var dx = (x - 12.5) / 8.2, dy = (y - 11.5) / 5.6;
      if (dx * dx + dy * dy <= 1) tiles[y][x] = (S.hash2(x, y) > 0.5) ? 'cobble' : 'cobble_d';
    }
    // roads: south road & east-west road
    for (y = 15; y <= 22; y++) for (x = 11; x <= 14; x++) tiles[y][x] = 'cobble';
    for (x = 5; x <= 20; x++) for (y = 11; y <= 12; y++) tiles[y][x] = 'cobble';
    for (x = 20; x <= 22; x++) for (y = 18; y <= 20; y++) tiles[y][x] = 'cobble';
    for (x = 5; x <= 8; x++) for (y = 18; y <= 20; y++) tiles[y][x] = 'cobble';

    function house(tx, ty, tw, th, opts) {
      for (var yy = ty; yy < ty + th; yy++) for (var xx = tx; xx < tx + tw; xx++) blocked[yy][xx] = 1;
      props.push(Object.assign({ type: 'house', x: tx + tw / 2, y: ty + th / 2 + 0.35, s: opts.s || 1, wallL: opts.wallL, wallR: opts.wallR, roofL: opts.roofL, roofR: opts.roofR, emblem: opts.emblem, chimney: opts.chimney }, opts));
    }
    // buildings
    house(5, 7, 2, 1, { roofL: '#7a5a22', roofR: '#9c752f', wallL: '#6a5c48', wallR: '#564a3a', emblem: '#ffd15e', chimney: true, s: 1.0 }); // 잡화점
    house(18, 7, 2, 1, { roofL: '#2c4a7a', roofR: '#3c62a0', wallL: '#5c5a6c', wallR: '#4a4858', emblem: '#8fd0ff', s: 1.0 }); // 주문서 상점
    house(4, 14, 2, 1, { roofL: '#4a2420', roofR: '#6b302a', wallL: '#55505a', wallR: '#45404a', emblem: '#ff7a3a', chimney: true, s: 1.0 }); // 대장장이
    house(19, 13, 2, 1, { roofL: '#4a2a6b', roofR: '#6a3f96', wallL: '#4a4260', wallR: '#3c3550', emblem: '#c78bff', s: 1.0 }); // 변신 신전
    house(11, 4, 3, 2, { roofL: '#3a3520', roofR: '#5a522f', wallL: '#55505a', wallR: '#44404c', emblem: '#ffe08a', s: 1.55, chimney: true }); // 성채 본관
    // pillars flanking keep
    props.push({ type: 'pillar', x: 10.2, y: 5.6, s: 0.95 });
    props.push({ type: 'pillar', x: 14.8, y: 5.6, s: 0.95 });

    // fountain (blocked 2x2)
    for (y = 11; y <= 12; y++) for (x = 12; x <= 13; x++) blocked[y][x] = 1;
    props.push({ type: 'fountain', x: 12.5, y: 11.5 });

    // lamps
    [[9.5, 12.8], [15.5, 12.8], [9.5, 10.2], [15.5, 10.2], [10.2, 16.5], [14.8, 16.5], [10.2, 20.5], [14.8, 20.5]].forEach(function (p) { props.push({ type: 'lamp', x: p[0], y: p[1] }); });
    // braziers near blacksmith & portals
    [[6.6, 15.6], [18.2, 16.2], [21.6, 11.6], [7.4, 21.6], [20.2, 20.6]].forEach(function (p) { props.push({ type: 'brazier', x: p[0], y: p[1], x0: p[0] }); });
    // decorative stalls
    props.push({ type: 'stall', x: 9.6, y: 13.6, awn: '#8a2f2f', awn2: '#e6d5a8', accent: '#d65a4a' });
    props.push({ type: 'stall', x: 15.4, y: 9.2, awn: '#2f4a8a', awn2: '#e6d5a8', accent: '#5e9cff' });

    // NPCs
    npcs.push({ id: 'grocer', name: '잡화상인 로웬', x: 8.2, y: 8.9, look: 'grocer', color: '#e0a83a' });
    npcs.push({ id: 'scroll', name: '주문서 상인 세라', x: 17.8, y: 8.9, look: 'scroll', color: '#6fb4ff' });
    npcs.push({ id: 'blacksmith', name: '대장장이 그루크', x: 7.2, y: 15.4, look: 'smith', color: '#ff7a3a' });
    npcs.push({ id: 'gacha', name: '변신술사 카르마', x: 18.2, y: 15.8, look: 'gacha', color: '#c78bff' });

    // portals
    portals.push({ x: 7.5, y: 20.5, to: 'field1', color: '#7fe08a', label: '초보 들판' });
    portals.push({ x: 21.5, y: 10.5, to: 'field2', color: '#ffb03a', label: '고블린 폐허' });
    portals.push({ x: 21.5, y: 19.5, to: 'field3', color: '#b48cff', label: '해골 던전' });
    portals.forEach(function (p) { props.push({ type: 'portal', x: p.x, y: p.y, color: p.color, label: p.label }); });

    // scatter trees on free grass tiles
    for (i = 0; i < 260; i++) {
      x = 1 + Math.floor(rng() * (w - 2)); y = 1 + Math.floor(rng() * (h - 2));
      if (blocked[y][x]) continue;
      if (tiles[y][x] !== 'grass' && tiles[y][x] !== 'grass_d') continue;
      if (dist(x, y, 12.5, 11.5) < 9) continue;
      var nearBuilding = false;
      for (var yy = -1; yy <= 1 && !nearBuilding; yy++) for (var xx = -1; xx <= 1; xx++) if (blocked[y + yy] && blocked[y + yy][x + xx] && yy !== 0 && xx !== 0) nearBuilding = true;
      if (nearBuilding) continue;
      blocked[y][x] = 1;
      var r = rng();
      props.push({ type: r < 0.4 ? 'pine' : (r < 0.8 ? 'tree' : 'bush'), x: x + 0.5, y: y + 0.5, s: 0.85 + rng() * 0.3, x0: x });
    }
    // border trees
    for (x = 1; x < w - 1; x++) {
      if (rng() < 0.75) props.push({ type: rng() < 0.5 ? 'pine' : 'tree', x: x + 0.5, y: 0.5, s: 1.0, x0: x });
      if (rng() < 0.75) props.push({ type: rng() < 0.5 ? 'pine' : 'tree', x: x + 0.5, y: h - 0.5, s: 1.0, x0: x });
    }
    for (y = 1; y < h - 1; y++) {
      if (rng() < 0.7) props.push({ type: rng() < 0.5 ? 'pine' : 'tree', x: 0.5, y: y + 0.5, s: 1.0, x0: y });
      if (rng() < 0.7) props.push({ type: rng() < 0.5 ? 'pine' : 'tree', x: w - 0.5, y: y + 0.5, s: 1.0, x0: y });
    }
    return { tiles: tiles, blocked: blocked, props: props, portals: portals, npcs: npcs, bg: '#121722' };
  }

  function buildField(def) {
    var w = def.w, h = def.h, rng = mulberry32(def.seed);
    var theme = def.theme;
    var tiles, blocked = makeGrid(w, h, 0), props = [], portals = [], npcs = [];
    var x, y, i;
    var bg = '#0d1117';
    if (theme === 'grass') {
      bg = '#10160f';
      tiles = makeGrid(w, h, function (x2, y2) { return S.hash2(x2 * 3 + 1, y2 * 5 + 2) > 0.42 ? 'grass' : 'grass_d'; });
      // dirt path from spawn north to center
      var px = def.spawn.x, py = def.spawn.y;
      for (var step = 0; step < 26; step++) {
        var ty = py - step;
        if (ty < 1) break;
        for (var ox = -1; ox <= 1; ox++) {
          var tx = Math.round(px + Math.sin(step * 0.5) * 3) + ox;
          if (tx > 0 && tx < w - 1 && ty > 0 && ty < h - 1) tiles[ty][tx] = (ox === 0) ? 'dirt' : 'grass_d';
        }
      }
      // pond
      var pcx = 9 + Math.floor(rng() * 6), pcy = 12 + Math.floor(rng() * 6);
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        var d = Math.sqrt((x - pcx) * (x - pcx) + ((y - pcy) * 1.4) * ((y - pcy) * 1.4));
        if (d < 2.6) { tiles[y][x] = 'water'; blocked[y][x] = 1; }
      }
    } else if (theme === 'ruins') {
      bg = '#14110d';
      tiles = makeGrid(w, h, function (x2, y2) { return S.hash2(x2 * 7 + 3, y2 * 11 + 5) > 0.45 ? 'ruin' : 'ruin_d'; });
      // central broken road
      for (y = 10; y < h - 1; y++) for (x = def.spawn.x - 2; x <= def.spawn.x + 2; x++) if (S.hash2(x, y) > 0.25) tiles[y][x] = 'stone';
      for (y = 1; y < h - 1; y++) for (x = 0; x < w; x++) if (tiles[y][x] === 'ruin' || tiles[y][x] === 'ruin_d') { if (S.hash2(x * 2, y * 3) > 0.93) tiles[y][x] = 'lava'; }
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (tiles[y][x] === 'lava') blocked[y][x] = 1;
    } else {
      bg = '#0a0912';
      tiles = makeGrid(w, h, function (x2, y2) { return S.hash2(x2 * 5 + 7, y2 * 9 + 1) > 0.5 ? 'dungeon' : 'dungeon_d'; });
      for (y = 14; y < h - 1; y++) for (x = def.spawn.x - 1; x <= def.spawn.x + 1; x++) tiles[y][x] = 'dungeon_path';
      for (y = 9; y <= 13; y++) for (x = def.spawn.x - 1; x <= def.spawn.x + 1; x++) tiles[y][x] = 'dungeon_path';
      if (S.hash2(3, 3) > 0) { /* stable */ }
      // magma cracks
      for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) {
        if (S.hash2(x * 13 + 2, y * 17 + 4) > 0.965) { tiles[y][x] = 'lava'; blocked[y][x] = 1; }
      }
    }

    // border walls
    for (x = 0; x < w; x++) { blocked[0][x] = 1; blocked[h - 1][x] = 1; }
    for (y = 0; y < h; y++) { blocked[y][0] = 1; blocked[y][w - 1] = 1; }

    // boss arena
    var boss = def.boss;
    if (boss) {
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        var dd = dist(x + 0.5, y + 0.5, boss.at.x, boss.at.y);
        if (dd < 5.2) { tiles[y][x] = theme === 'dungeon' ? 'dungeon_path' : 'stone'; blocked[y][x] = 0; }
      }
      for (var k = 0; k < 8; k++) {
        var a = k * Math.PI / 4 + 0.4;
        var bx = Math.round(boss.at.x + Math.cos(a) * 4.6), by = Math.round(boss.at.y + Math.sin(a) * 4.6);
        if (bx > 1 && by > 1 && bx < w - 2 && by < h - 2) {
          blocked[by][bx] = 1;
          props.push(theme === 'dungeon' ? { type: 'brazier', x: bx + 0.5, y: by + 0.5, x0: k } : { type: 'pillar', x: bx + 0.5, y: by + 0.5, s: 1.0, broken: k % 2 === 0 });
        }
      }
    }

    // scatter obstacles
    var scatterCount = theme === 'grass' ? 70 : (theme === 'ruins' ? 75 : 60);
    for (i = 0; i < scatterCount * 3; i++) {
      x = 2 + Math.floor(rng() * (w - 4)); y = 2 + Math.floor(rng() * (h - 4));
      if (blocked[y][x]) continue;
      if (dist(x, y, def.spawn.x, def.spawn.y) < 4.5) continue;
      if (boss && dist(x, y, boss.at.x, boss.at.y) < 6.5) continue;
      var r = rng(); blocked[y][x] = 1;
      if (theme === 'grass') props.push({ type: r < 0.42 ? 'tree' : (r < 0.72 ? 'pine' : (r < 0.9 ? 'rock' : 'bush')), x: x + 0.5, y: y + 0.5, s: 0.85 + rng() * 0.35, x0: x });
      else if (theme === 'ruins') props.push(r < 0.35 ? { type: 'ruinwall', x: x + 0.5, y: y + 0.5, h: 26 + Math.round(rng() * 26) } : (r < 0.6 ? { type: 'pillar', x: x + 0.5, y: y + 0.5, broken: true, s: 0.9 } : (r < 0.85 ? { type: 'deadtree', x: x + 0.5, y: y + 0.5, s: 0.9 + rng() * 0.3 } : { type: 'bones', x: x + 0.5, y: y + 0.5 })));
      else props.push(r < 0.4 ? { type: 'pillar', x: x + 0.5, y: y + 0.5, s: 1.0, broken: rng() > 0.6 } : (r < 0.65 ? { type: 'tomb', x: x + 0.5, y: y + 0.5, s: 0.9 + rng() * 0.3 } : (r < 0.85 ? { type: 'crystal', x: x + 0.5, y: y + 0.5, s: 0.8 + rng() * 0.3, x0: i } : { type: 'bones', x: x + 0.5, y: y + 0.5 })));
    }
    // border decor
    var borderProp = theme === 'grass' ? ['pine', 'tree'] : (theme === 'ruins' ? ['deadtree', 'ruinwall'] : ['pillar', 'crystal']);
    for (x = 1; x < w - 1; x++) {
      var t1 = borderProp[x % 2]; props.push({ type: t1, x: x + 0.5, y: 0.4, s: 1.05, h: 30, broken: true, x0: x });
      var t2 = borderProp[(x + 1) % 2]; props.push({ type: t2, x: x + 0.5, y: h - 0.5, s: 1.05, h: 30, broken: true, x0: x });
    }
    for (y = 1; y < h - 1; y++) {
      props.push({ type: borderProp[y % 2], x: 0.4, y: y + 0.5, s: 1.05, h: 30, broken: true, x0: y });
      props.push({ type: borderProp[(y + 1) % 2], x: w - 0.5, y: y + 0.5, s: 1.05, h: 30, broken: true, x0: y });
    }
    // portal back to town at spawn
    portals.push({ x: def.spawn.x, y: def.spawn.y + 1.6 < h - 1 ? def.spawn.y + 1.4 : def.spawn.y - 1.4, to: 'town', color: '#ffd77a', label: '여명의 성채', noTrigger: true });
    // light sources
    if (theme === 'dungeon') { [[def.spawn.x - 2, def.spawn.y - 2], [def.spawn.x + 2, def.spawn.y - 4], [def.spawn.x - 3, 16], [def.spawn.x + 3, 20]].forEach(function (q, k) { if (!blocked[q[1]] && !blocked[q[1]][q[0]]) props.push({ type: 'brazier', x: q[0] + 0.5, y: q[1] + 0.5, x0: k }); }); }
    if (theme === 'ruins') { [[def.spawn.x - 3, 20], [def.spawn.x + 3, 16], [8, 22]].forEach(function (q, k) { if (!blocked[q[1]] && !blocked[q[1]][q[0]]) props.push({ type: 'brazier', x: q[0] + 0.5, y: q[1] + 0.5, x0: k }); }); }

    // clear spawn area
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (dist(x + 0.5, y + 0.5, def.spawn.x, def.spawn.y) < 3.2) blocked[y][x] = 0;

    return { tiles: tiles, blocked: blocked, props: props, portals: portals, npcs: npcs, bg: bg };
  }

  function buildMap(def) {
    var base = def.theme === 'town' ? buildTown(def) : buildField(def);
    base.def = def; base.w = def.w; base.h = def.h;
    base.monsters = []; base.drops = []; base.respawnQueue = []; base.boss = null; base.npcTalkCd = 0;
    base.walkable = [];
    for (var y = 0; y < def.h; y++) for (var x = 0; x < def.w; x++) if (!base.blocked[y][x]) base.walkable.push([x + 0.5, y + 0.5]);
    return base;
  }

  function ensureMap(mapId) {
    var rt = G.runtime.maps;
    if (!rt[mapId]) {
      var map = buildMap(D.MAPS[mapId]);
      rt[mapId] = map;
      // spawn monsters
      var def = D.MAPS[mapId];
      if (def.monsters) {
        Object.keys(def.monsters).forEach(function (mobId) {
          for (var i = 0; i < def.monsters[mobId]; i++) spawnMonster(map, mobId, null);
        });
      }
      if (def.boss) {
        var bm = spawnMonster(map, def.boss.mob, { x: def.boss.at.x, y: def.boss.at.y });
        map.boss = bm;
      }
    }
    return rt[mapId];
  }

  function randomWalkable(map, minDistFrom, minDist) {
    for (var i = 0; i < 200; i++) {
      var t = map.walkable[Math.floor(Math.random() * map.walkable.length)];
      if (!t) continue;
      if (minDistFrom && dist(t[0], t[1], minDistFrom.x, minDistFrom.y) < minDist) continue;
      return t;
    }
    var t2 = map.walkable[Math.floor(Math.random() * map.walkable.length)] || [2, 2];
    return t2;
  }

  function spawnMonster(map, defId, at) {
    var def = D.MONSTERS[defId];
    var pos = at ? { x: at.x + 0.5, y: at.y + 0.5 } : (function () { var t = randomWalkable(map, D.MAPS[map.def.id].spawn, 8); return { x: t[0], y: t[1] }; })();
    var m = {
      uid: 'm' + (++G.runtime.uidSeq), def: def, defId: defId, mapId: map.def.id,
      x: pos.x, y: pos.y, homeX: pos.x, homeY: pos.y,
      hp: def.hp, maxHp: def.hp, alive: true, deadT: 0,
      state: 'idle', aggro: false, target: null, targeted: false,
      atkCd: rand(0.2, 0.9), atkAnim: 0, hitFlash: 0, stun: 0, anim: Math.random() * 5,
      moving: false, faceX: 1, wanderT: rand(1, 4), wx: pos.x, wy: pos.y,
      slamCd: 3, slam: null, boss: !!def.boss, seed: Math.random() * 10, spawnT: 0.6
    };
    map.monsters.push(m);
    return m;
  }

  /* ======================================================================
   * COLLISION
   * ====================================================================== */
  function collides(map, x, y, r) {
    var x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
    for (var ty = y0; ty <= y1; ty++) for (var tx = x0; tx <= x1; tx++) {
      if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return true;
      if (map.blocked[ty][tx]) {
        var cx = clamp(x, tx, tx + 1), cy = clamp(y, ty, ty + 1);
        var dx = x - cx, dy = y - cy;
        if (dx * dx + dy * dy < r * r) return true;
      }
    }
    return false;
  }
  function moveEntity(map, ent, dx, dy, r) {
    if (dx !== 0) { var nx = ent.x + dx; if (!collides(map, nx, ent.y, r)) ent.x = nx; }
    if (dy !== 0) { var ny = ent.y + dy; if (!collides(map, ent.x, ny, r)) ent.y = ny; }
    ent.x = clamp(ent.x, 0.3, map.w - 0.3); ent.y = clamp(ent.y, 0.3, map.h - 0.3);
  }

  /* ======================================================================
   * GAME START / MAP ENTER
   * ====================================================================== */
  G.startNewGame = function (clsId, name) {
    G.state = newState(clsId, name);
    G.runtime = { maps: {}, uidSeq: 1, floats: [], particles: [], effects: [], projectiles: [], portalCd: 1.5, bannerT: 0 };
    G.initPlayer();
    G.enterMap('town', true);
    G.screen = 'game';
    if (BC.Audio) { BC.Audio.setSfx(G.state.settings.sfx); BC.Audio.setMusic(G.state.settings.music); }
    G.save();
  };

  G.continueGame = function () {
    var s = G.loadSave();
    if (!s) return false;
    G.state = s;
    G.runtime = { maps: {}, uidSeq: 1, floats: [], particles: [], effects: [], projectiles: [], portalCd: 1.5, bannerT: 0 };
    if (G.state.hp == null || G.state.hp <= 0) G.state.hp = maxHp();
    G.initPlayer();
    G.enterMap(G.state.mapId || 'town', true);
    G.screen = 'game';
    if (BC.Audio) { BC.Audio.setSfx(G.state.settings.sfx); BC.Audio.setMusic(G.state.settings.music); }
    return true;
  };

  G.initPlayer = function () {
    G.player = {
      x: G.state.px || 13, y: G.state.py || 19, face: 1, anim: 0, moving: false,
      atkCd: 0, atkAnim: -1, hitFlash: 0, potionCd: 0, dead: false,
      mvx: 0, mvy: 0, skillCd: {}, buffs: { ironwall: 0, windwalk: 0 },
      target: null, targetDrop: null, moveTarget: null, autoTarget: null, manualMoveT: 0,
      stepT: 0, portalCd: 1.5
    };
    var sk = clsDef().skills;
    for (var i = 0; i < sk.length; i++) G.player.skillCd[sk[i]] = 0;
  };

  function currentMap() { return G.runtime.maps[G.state.mapId]; }
  G.currentMap = currentMap;

  G.enterMap = function (mapId, silent) {
    var def = D.MAPS[mapId]; if (!def) return;
    var prev = G.state.mapId;
    G.state.mapId = mapId;
    var map = ensureMap(mapId);
    var p = G.player;
    if (mapId === prev && silent) {
      // keep saved position (continue)
      p.x = G.state.px; p.y = G.state.py;
    } else {
      p.x = def.spawn.x; p.y = def.spawn.y;
    }
    if (collides(map, p.x, p.y, 0.3)) { var t = randomWalkable(map, null, 0); p.x = def.spawn.x; p.y = def.spawn.y; }
    G.state.px = p.x; G.state.py = p.y;
    p.target = null; p.targetDrop = null; p.moveTarget = null; p.autoTarget = null; p.atkCd = 0; p.atkAnim = -1; p.dead = false; p.portalCd = 2.0;
    G.runtime.floats = []; G.runtime.particles = []; G.runtime.effects = []; G.runtime.projectiles = [];
    var pr = project(p.x, p.y); G.cam.x = pr[0]; G.cam.y = pr[1];
    if (def.safe && G.state.autoHunt) { G.state.autoHunt = false; }
    if (BC.Audio) BC.Audio.setMood(mapId === 'town' ? 'town' : (mapId === 'field3' ? 'dungeon' : 'field'));
    if (G.hooks.onBanner && !silent) G.hooks.onBanner(def.name, def.sub);
    if (G.hooks.onHudDirty) G.hooks.onHudDirty();
    G.markDirty();
  };

  /* ======================================================================
   * FX HELPERS
   * ====================================================================== */
  function addFloat(x, y, text, color, big) {
    G.runtime.floats.push({ x: x, y: y, z: 0, text: String(text), color: color || '#ffffff', life: big ? 1.15 : 0.95, maxLife: big ? 1.15 : 0.95, size: big ? 22 : 14, dx: rand(-0.25, 0.25) });
    G.test.floatingTexts++;
  }
  function burst(x, y, n, color, opts) {
    opts = opts || {};
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = (opts.speed || 2.2) * (0.4 + Math.random() * 0.8);
      G.runtime.particles.push({
        x: x, y: y, z: opts.z != null ? opts.z : 22, vx: -Math.sin(a) * sp * 0.4 + rand(-0.3, 0.3), vy: Math.cos(a) * sp * 0.4 + rand(-0.3, 0.3),
        vz: (opts.vz != null ? opts.vz : 60) + rand(0, 70), life: (opts.life || 0.55) * (0.6 + Math.random() * 0.7), maxLife: opts.life || 0.55,
        size: (opts.size || 3) * (0.6 + Math.random() * 0.8), color: color, grav: opts.grav != null ? opts.grav : 190, shape: opts.shape || 'circle'
      });
    }
  }
  function ringFx(x, y, r0, r1, color, dur, lw) {
    G.runtime.effects.push({ type: 'ring', x: x, y: y, r0: r0, r1: r1, color: color, life: dur || 0.4, maxLife: dur || 0.4, lw: lw || 3 });
  }
  function shake(amp, dur) { G.cam.shakeAmp = Math.max(G.cam.shakeAmp, amp); G.cam.shakeT = Math.max(G.cam.shakeT, dur); }

  /* ======================================================================
   * COMBAT — PLAYER
   * ====================================================================== */
  function nearestMonster(map, maxDist, fromX, fromY) {
    var best = null, bd = maxDist;
    for (var i = 0; i < map.monsters.length; i++) {
      var m = map.monsters[i]; if (!m.alive) continue;
      var d = dist(m.x, m.y, fromX != null ? fromX : G.player.x, fromY != null ? fromY : G.player.y);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }

  function attackRangeVs(m) { return clsDef().range + 0.3 * (m.def.scale || 1); }

  function playerAttack(map, target) {
    var p = G.player, c = clsDef();
    p.atkCd = atkInterval();
    p.atkAnim = 0;
    p.face = (target.x < p.x) ? -1 : 1;
    var dmgBase = atkTotal();
    if (c.weaponType === 'sword') {
      BC.Audio.play('swing');
      // slight lunge
      var ang = Math.atan2(target.y - p.y, target.x - p.x);
      if (!collides(map, p.x + Math.cos(ang) * 0.2, p.y + Math.sin(ang) * 0.2, 0.28)) { p.x += Math.cos(ang) * 0.2; p.y += Math.sin(ang) * 0.2; }
      dealDamage(map, target, dmgBase, 1.0, { type: 'melee' });
    } else if (c.weaponType === 'bow') {
      BC.Audio.play('bow');
      spawnProjectile(map, { type: 'arrow', x: p.x, y: p.y + 0.05, target: target, speed: 15, dmg: dmgBase, mult: 1.0, color: activeCardDef() ? activeCardDef().aura : '#8fd0ff' });
    } else {
      BC.Audio.play('magic');
      spawnProjectile(map, { type: 'bolt', x: p.x, y: p.y, target: target, speed: 10.5, dmg: dmgBase, mult: 1.0, color: activeCardDef() ? activeCardDef().aura : '#8fd0ff' });
    }
  }

  function spawnProjectile(map, o) {
    o.vx = 0; o.vy = 0; o.life = 3.0; o.t = 0;
    G.runtime.projectiles.push(o);
    return o;
  }

  function dealDamage(map, m, rawAtk, mult, opts) {
    opts = opts || {};
    var def = m.def;
    var dmg = rawAtk * mult * (0.92 + Math.random() * 0.16) - def.def * 0.6;
    dmg = Math.max(1, dmg);
    var crit = !opts.noCrit && Math.random() < critChance();
    if (crit) { dmg *= 1.9; G.state.stats.crits++; G.test.crits++; }
    dmg = Math.round(dmg);
    m.hp -= dmg; m.hitFlash = 0.15; m.aggro = true; m.state = m.state === 'return' ? 'chase' : m.state;
    m.targeted = true;
    G.test.hits++;
    addFloat(m.x + rand(-0.15, 0.15), m.y + rand(-0.1, 0.1), (crit ? '✦' : '') + dmg, crit ? '#ffe04a' : (opts.color || '#ffffff'), crit);
    burst(m.x, m.y, crit ? 10 : 5, crit ? '#ffd54a' : '#ffb08a', { z: 26, speed: 1.6, life: 0.4, size: crit ? 3.4 : 2.6 });
    if (crit) { shake(9, 0.28); BC.Audio.play('crit'); } else { BC.Audio.play('hit'); }
    if (m.hp <= 0) killMonster(map, m);
    G.markDirty();
    return dmg;
  }

  function killMonster(map, m) {
    m.alive = false; m.deadT = 0.55; m.hp = 0;
    G.state.stats.kills++; G.test.kills++;
    if (m.def.boss) G.state.stats.bossKills++;
    if (map.boss === m) map.boss = null;
    addXp(m.def.xp);
    spawnDrops(map, m);
    burst(m.x, m.y, m.def.boss ? 40 : 14, m.def.boss ? '#ff9a2e' : '#d9d3c4', { z: 24, speed: m.def.boss ? 3.4 : 2.2, life: 0.7, size: m.def.boss ? 4 : 3 });
    ringFx(m.x, m.y, 0.2, m.def.boss ? 3.2 : 1.0, m.def.boss ? 'rgba(255,150,60,0.8)' : 'rgba(255,255,255,0.5)', m.def.boss ? 0.7 : 0.35);
    if (m.def.boss) { shake(14, 0.5); BC.Audio.play('magicBig'); addFloat(m.x, m.y, 'BOSS 처치!', '#ffcf4a', true); }
    if (G.hooks.onLoot && m.def.boss) G.hooks.onLoot('필드 보스 ' + m.def.name + ' 처치!', '#ffcf4a');
    map.respawnQueue.push({ t: m.def.respawn, defId: m.def.id, boss: !!m.def.boss, at: m.def.boss ? { x: m.homeX, y: m.homeY } : null });
    if (G.player.target === m) G.player.target = null;
    if (G.player.autoTarget === m) G.player.autoTarget = null;
    G.markDirty();
  }

  function addXp(n) {
    var st = G.state;
    st.xp += n;
    addFloat(G.player.x, G.player.y, '+' + n + ' EXP', '#ffe08a', false);
    var leveled = false;
    while (st.xp >= D.xpNext(st.level)) {
      st.xp -= D.xpNext(st.level); st.level++; leveled = true;
    }
    if (leveled) {
      st.hp = maxHp();
      BC.Audio.play('levelup');
      ringFx(G.player.x, G.player.y, 0.3, 3.0, 'rgba(255,215,100,0.9)', 0.9, 4);
      burst(G.player.x, G.player.y, 30, '#ffe08a', { z: 10, vz: 130, speed: 1.2, life: 1.1, size: 3.4, grav: 30 });
      addFloat(G.player.x, G.player.y, 'LEVEL UP!', '#ffe04a', true);
      if (G.hooks.onToast) G.hooks.onToast('레벨 업! Lv.' + st.level + ' — 체력이 회복되었습니다.', 'good');
      if (G.hooks.onLevelUp) G.hooks.onLevelUp(st.level);
      if (G.hooks.onHudDirty) G.hooks.onHudDirty();
    }
    G.markDirty();
  }

  function hurtPlayer(dmg, src) {
    var p = G.player;
    if (p.dead) return;
    dmg = Math.max(1, Math.round(dmg - defTotal() * 0.5));
    G.state.hp -= dmg;
    p.hitFlash = 0.18;
    addFloat(p.x + rand(-0.1, 0.1), p.y, '-' + dmg, '#ff6b6b', false);
    burst(p.x, p.y, 4, '#ff6b6b', { z: 24, speed: 1.4, life: 0.35, size: 2.4 });
    shake(4, 0.14);
    BC.Audio.play('hurt');
    if (G.state.hp <= 0) { G.state.hp = 0; playerDie(); }
    G.markDirty();
  }

  function playerDie() {
    var p = G.player;
    p.dead = true; G.state.stats.deaths++;
    BC.Audio.play('death');
    addFloat(p.x, p.y, '쓰러졌습니다…', '#ff8a8a', true);
    if (G.hooks.onDeath) G.hooks.onDeath();
    G.markDirty();
  }

  G.revive = function () {
    G.state.hp = Math.max(1, Math.round(maxHp() * 0.5));
    G.player.dead = false;
    BC.Audio.play('revive');
    G.enterMap('town');
  };

  /* ======================================================================
   * SKILLS
   * ====================================================================== */
  G.castSkill = function (skillId) {
    var p = G.player; if (!p || p.dead) return false;
    var def = D.SKILLS[skillId]; if (!def) return false;
    if ((p.skillCd[skillId] || 0) > 0) return false;
    var map = currentMap();
    var target = p.target && p.target.alive ? p.target : nearestMonster(map, clsDef().range + 2.5, p.x, p.y);
    switch (skillId) {
      case 'smash': {
        if (!target) return false;
        var d = dist(target.x, target.y, p.x, p.y);
        if (d > attackRangeVs(target) + 0.6) return false;
        p.skillCd[skillId] = def.cd; p.atkAnim = 0; p.face = target.x < p.x ? -1 : 1;
        BC.Audio.play('swing');
        dealDamage(map, target, atkTotal(), def.mult, { color: '#ffe08a' });
        if (target.alive) { target.stun = 1.2; addFloat(target.x, target.y, '기절!', '#ffe08a', false); }
        ringFx(target.x, target.y, 0.2, 1.3, 'rgba(255,200,90,0.9)', 0.35, 4);
        shake(10, 0.3); G.test.skillCasts++;
        return true;
      }
      case 'ironwall': {
        p.skillCd[skillId] = def.cd; p.buffs.ironwall = 5.0;
        var heal = Math.round(maxHp() * 0.15);
        G.state.hp = Math.min(maxHp(), G.state.hp + heal);
        addFloat(p.x, p.y, '+' + heal, '#9fe6a8', false);
        ringFx(p.x, p.y, 0.3, 1.6, 'rgba(255,215,120,0.9)', 0.6, 4);
        BC.Audio.play('potion'); G.test.skillCasts++; G.markDirty();
        return true;
      }
      case 'pierce': {
        if (!target) return false;
        p.skillCd[skillId] = def.cd; p.atkAnim = 0; p.face = target.x < p.x ? -1 : 1;
        BC.Audio.play('bow');
        var list = map.monsters.filter(function (m2) { return m2.alive && dist(m2.x, m2.y, p.x, p.y) <= clsDef().range + 2.5; })
          .sort(function (a, b) { return dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y); }).slice(0, 3);
        if (!list.length) list = [target];
        for (var i = 0; i < list.length; i++) spawnProjectile(map, { type: 'arrow', x: p.x, y: p.y + 0.05, target: list[i], speed: 18, dmg: atkTotal(), mult: def.mult, color: activeCardDef() ? activeCardDef().aura : '#9fe6a8', pierce: true });
        G.test.skillCasts++;
        return true;
      }
      case 'windwalk': {
        p.skillCd[skillId] = def.cd; p.buffs.windwalk = 5.0;
        ringFx(p.x, p.y, 0.2, 1.4, 'rgba(150,240,180,0.9)', 0.5, 3);
        burst(p.x, p.y, 14, '#9fe6a8', { z: 18, speed: 1.6, life: 0.6, size: 2.6, grav: 20 });
        BC.Audio.play('portal'); G.test.skillCasts++;
        return true;
      }
      case 'fireburst': {
        if (!target) return false;
        p.skillCd[skillId] = def.cd; p.atkAnim = 0; p.face = target.x < p.x ? -1 : 1;
        BC.Audio.play('magic');
        spawnProjectile(map, { type: 'fireball', x: p.x, y: p.y, target: target, tx: target.x, ty: target.y, speed: 11, dmg: atkTotal(), mult: def.mult, color: '#ff8a2a', explode: 2.2 });
        G.test.skillCasts++;
        return true;
      }
      case 'heal': {
        p.skillCd[skillId] = def.cd;
        var h2 = Math.round(maxHp() * 0.35);
        G.state.hp = Math.min(maxHp(), G.state.hp + h2);
        addFloat(p.x, p.y, '+' + h2, '#9fe6a8', true);
        ringFx(p.x, p.y, 0.2, 1.5, 'rgba(120,255,170,0.9)', 0.6, 4);
        burst(p.x, p.y, 16, '#9fe6a8', { z: 10, vz: 90, speed: 1.0, life: 0.8, size: 2.8, grav: -20 });
        BC.Audio.play('potion'); G.test.skillCasts++; G.markDirty();
        return true;
      }
    }
    return false;
  };

  /* ======================================================================
   * POTIONS
   * ====================================================================== */
  G.usePotion = function (auto) {
    var st = G.state, p = G.player;
    if (!p || p.dead) return false;
    if (p.potionCd > 0) return false;
    if (st.hp >= maxHp()) { if (!auto && G.hooks.onToast) G.hooks.onToast('체력이 이미 가득 찼습니다.', 'warn'); return false; }
    var c = st.consumables;
    var missing = maxHp() - st.hp;
    var pick = null;
    if ((c.potion_s || 0) > 0 && missing <= 120) pick = 'potion_s';
    else if ((c.potion_m || 0) > 0 && missing <= 300) pick = 'potion_m';
    else if ((c.potion_l || 0) > 0) pick = 'potion_l';
    else if ((c.potion_s || 0) > 0) pick = 'potion_s';
    else if ((c.potion_m || 0) > 0) pick = 'potion_m';
    if (!pick) { if (!auto && G.hooks.onToast) G.hooks.onToast('회복제가 없습니다.', 'warn'); return false; }
    var def = D.CONSUMABLES[pick];
    c[pick]--;
    var heal = def.healPct ? Math.round(maxHp() * def.healPct) : def.heal;
    var before = st.hp;
    st.hp = Math.min(maxHp(), st.hp + heal);
    p.potionCd = 0.9;
    addFloat(p.x, p.y, '+' + (st.hp - before), '#7fe08a', false);
    burst(p.x, p.y, 8, '#7fe08a', { z: 20, vz: 60, life: 0.5, size: 2.6, grav: -30 });
    BC.Audio.play('potion');
    G.markDirty();
    return true;
  };

  /* ======================================================================
   * DROPS & LOOT
   * ====================================================================== */
  function scatterDrop(m, data) {
    var a = Math.random() * Math.PI * 2, r = rand(0.35, 1.15);
    var map = currentMap();
    var x = m.x + Math.cos(a) * r, y = m.y + Math.sin(a) * r;
    if (collides(map, x, y, 0.2)) { x = m.x; y = m.y; }
    data.uid = 'd' + (++G.runtime.uidSeq);
    data.fromX = m.x; data.fromY = m.y; data.x = x; data.y = y; data.t = 0; data.dur = 0.42; data.life = 120; data.seed = Math.random(); data.landed = false;
    map.drops.push(data);
    return data;
  }

  function spawnDrops(map, m) {
    var d = m.def.drop, lv = m.def.lv;
    // gold
    var gRange = m.def.gold || [10, 30];
    scatterDrop(m, { type: 'gold', value: randInt(gRange[0], gRange[1]), color: '#ffd77a', rarity: 'common', label: '' });
    // potion
    if (Math.random() < d.potion) {
      var pid = lv >= 11 ? 'potion_l' : (lv >= 6 ? 'potion_m' : 'potion_s');
      var pn = m.def.boss ? 2 : 1;
      for (var i = 0; i < pn; i++) scatterDrop(m, { type: 'potion', id: pid, color: '#ff8a7a', rarity: 'common', label: D.CONSUMABLES[pid].name });
    }
    // scroll
    if (Math.random() < d.scroll) {
      var sn = d.scrollN || 1;
      for (var s = 0; s < sn; s++) {
        var sid = Math.random() < 0.5 ? 'scroll_w' : 'scroll_a';
        scatterDrop(m, { type: 'scroll', id: sid, color: sid === 'scroll_w' ? '#ff8a5e' : '#7fb8ff', rarity: 'rare', label: D.CONSUMABLES[sid].name });
      }
    }
    // blessed
    if (Math.random() < d.blessed) scatterDrop(m, { type: 'scroll', id: 'scroll_b', color: '#ffcf4a', rarity: 'epic', label: '축복받은 주문서' });
    // equipment
    if (Math.random() < d.equip.p) {
      var grades = d.equip.grades;
      var grade = grades[Math.floor(Math.random() * grades.length)];
      var isWeapon = Math.random() < 0.55;
      var defId;
      if (isWeapon) {
        var idx = grade === 'common' ? 0 : (grade === 'rare' ? 1 : 2);
        defId = clsDef().weaponType + '_' + idx;
      } else {
        defId = 'armor_' + (grade === 'common' ? 0 : (grade === 'rare' ? 1 : 2));
      }
      var edef = D.EQUIP[defId];
      scatterDrop(m, { type: 'equip', kind: edef.kind, defId: defId, enh: 0, color: grade === 'epic' ? '#e0b04a' : (grade === 'rare' ? '#58a6ff' : '#d7dde8'), rarity: grade === 'common' ? 'common' : (grade === 'rare' ? 'rare' : 'epic'), label: edef.name });
    }
  }

  function collectDrop(map, drop) {
    var st = G.state;
    G.test.pickups++;
    var idx = map.drops.indexOf(drop); if (idx >= 0) map.drops.splice(idx, 1);
    if (G.player.targetDrop === drop) G.player.targetDrop = null;
    if (drop.type === 'gold') {
      st.gold += drop.value; st.stats.goldEarned += drop.value;
      BC.Audio.play('coin');
      addFloat(G.player.x, G.player.y, '+' + drop.value + ' 아데나', '#ffd77a', false);
      if (G.hooks.onLoot) G.hooks.onLoot('아데나 +' + drop.value, '#ffd77a');
      burst(drop.x, drop.y, 5, '#ffd77a', { z: 14, speed: 1.3, life: 0.4, size: 2.4 });
    } else if (drop.type === 'potion' || drop.type === 'scroll') {
      st.consumables[drop.id] = (st.consumables[drop.id] || 0) + 1;
      BC.Audio.play(drop.id === 'scroll_b' ? 'rare' : 'item');
      addFloat(G.player.x, G.player.y, drop.label + ' 획득', drop.color, false);
      if (G.hooks.onLoot) G.hooks.onLoot(drop.label + ' 획득', drop.color);
      burst(drop.x, drop.y, 8, drop.color, { z: 16, speed: 1.5, life: 0.5, size: 2.6 });
    } else if (drop.type === 'equip') {
      var item = { uid: 'i' + (st.uidSeq++), kind: drop.kind, id: drop.defId, enh: drop.enh || 0 };
      st.bag.push(item);
      BC.Audio.play(drop.rarity === 'epic' ? 'rare' : 'item');
      addFloat(G.player.x, G.player.y, drop.label + ' 획득!', drop.color, drop.rarity !== 'common');
      if (G.hooks.onLoot) G.hooks.onLoot(drop.label + (drop.rarity === 'epic' ? ' (영웅)' : drop.rarity === 'rare' ? ' (희귀)' : '') + ' 획득!', drop.color);
      burst(drop.x, drop.y, 12, drop.color, { z: 16, speed: 1.8, life: 0.6, size: 2.8 });
    }
    if (G.hooks.onHudDirty) G.hooks.onHudDirty();
    G.markDirty();
  }

  /* ======================================================================
   * SHOP / INVENTORY / ENHANCE / GACHA
   * ====================================================================== */
  G.buy = function (id, qty) {
    var st = G.state, def = D.CONSUMABLES[id]; if (!def) return false;
    qty = qty || 1;
    var cost = def.price * qty;
    if (st.gold < cost) { if (G.hooks.onToast) G.hooks.onToast('아데나가 부족합니다.', 'warn'); return false; }
    st.gold -= cost; st.consumables[id] = (st.consumables[id] || 0) + qty;
    BC.Audio.play('coin');
    if (G.hooks.onToast) G.hooks.onToast(def.name + ' x' + qty + ' 구매 (' + D.fmt(cost) + ' 아데나)', 'good');
    G.markDirty(); if (G.hooks.onHudDirty) G.hooks.onHudDirty();
    return true;
  };

  G.equipFromBag = function (uid) {
    var st = G.state;
    var idx = -1;
    for (var i = 0; i < st.bag.length; i++) if (st.bag[i].uid === uid) { idx = i; break; }
    if (idx < 0) return { ok: false, reason: 'not_found' };
    var item = st.bag[idx];
    if (item.kind === 'weapon') {
      var wdef = D.WEAPONS[item.id];
      if (wdef.cls !== st.cls) return { ok: false, reason: 'wrong_class' };
      var old = st.weapon;
      st.weapon = { id: item.id, enh: item.enh };
      st.bag.splice(idx, 1); st.bag.push({ uid: old.uid || ('i' + (st.uidSeq++)), kind: 'weapon', id: old.id, enh: old.enh });
    } else if (item.kind === 'armor') {
      var oldA = st.armor;
      st.armor = { id: item.id, enh: item.enh };
      st.bag.splice(idx, 1); st.bag.push({ uid: oldA.uid || ('i' + (st.uidSeq++)), kind: 'armor', id: oldA.id, enh: oldA.enh });
    }
    BC.Audio.play('item');
    if (G.hooks.onToast) G.hooks.onToast(D.equipName(item.kind === 'weapon' ? st.weapon.id : st.armor.id, item.enh) + ' 장착!', 'good');
    G.markDirty();
    return { ok: true };
  };

  G.enhance = function (slot, scrollType) {
    var st = G.state;
    var item = slot === 'weapon' ? st.weapon : st.armor;
    var def = D.EQUIP[item.id];
    var cur = item.enh;
    if (cur >= D.ENHANCE.max) return { ok: false, reason: 'max' };
    var scrollId = scrollType === 'blessed' ? 'scroll_b' : (slot === 'weapon' ? 'scroll_w' : 'scroll_a');
    if ((st.consumables[scrollId] || 0) <= 0) return { ok: false, reason: 'no_scroll' };
    st.consumables[scrollId]--;
    var res = { ok: true, slot: slot, scrollType: scrollType, scrollId: scrollId, from: cur, to: cur, itemId: item.id, itemName: def.name, destroyed: false, success: false, at: Date.now() };
    if (scrollType === 'normal') {
      if (cur < D.ENHANCE.safeMax) {
        item.enh = cur + 1; res.success = true; res.to = item.enh; res.safe = true;
      } else {
        var rate = D.normalSuccessRate(cur, cur + 1);
        var roll = G.rng();
        res.roll = roll; res.rate = rate;
        if (roll < rate) { item.enh = cur + 1; res.success = true; res.to = item.enh; }
        else {
          res.destroyed = true;
          if (slot === 'weapon') { item.id = D.STARTER_WEAPON[st.cls]; item.enh = 0; }
          else { item.id = 'armor_0'; item.enh = 0; }
          res.fallback = D.EQUIP[item.id].name + ' +0';
        }
      }
    } else {
      var topFail = false;
      if (cur >= D.ENHANCE.safeMax) {
        var sroll = G.rng();
        res.successRoll = sroll;
        if (sroll >= D.ENHANCE.blessedTopRate) topFail = true;
      }
      if (!topFail) {
        var aroll = G.rng();
        var amt = aroll < 0.6 ? 1 : (aroll < 0.9 ? 2 : 3);
        var to = Math.min(D.ENHANCE.max, cur + amt);
        res.amountRoll = aroll; res.amount = to - cur;
        item.enh = to; res.success = true; res.to = to; res.capped = (cur + amt > D.ENHANCE.max);
      } else {
        res.success = false; res.preserved = true; res.consumedOnly = true;
      }
    }
    res.toItemId = item.id; res.toName = D.equipName(item.id, item.enh);
    st.enhanceLog.unshift({ slot: res.slot, scrollType: res.scrollType, from: res.from, to: res.to, name: res.itemName, destroyed: res.destroyed, success: res.success, preserved: !!res.preserved, at: res.at });
    if (st.enhanceLog.length > 30) st.enhanceLog.pop();
    G.test.lastEnhance = res; G.test.enhanceHistory.push(res);
    G.markDirty(); if (G.hooks.onHudDirty) G.hooks.onHudDirty();
    return res;
  };

  G.cardPool = function () { return Object.keys(D.CARDS); };

  G.gacha = function (count) {
    var st = G.state;
    count = count === 11 ? 11 : 1;
    var cost = count === 11 ? D.GACHA.cost11 : D.GACHA.cost1;
    if (st.gold < cost) { if (G.hooks.onToast) G.hooks.onToast('아데나가 부족합니다. (필요: ' + D.fmt(cost) + ')', 'warn'); return { ok: false, reason: 'gold' }; }
    st.gold -= cost;
    var pulls = [];
    for (var i = 0; i < count; i++) {
      var r = G.rng();
      var grade = r < 0.55 ? 'common' : (r < 0.85 ? 'rare' : (r < 0.97 ? 'epic' : 'legend'));
      var pool = Object.keys(D.CARDS).filter(function (id) { return D.CARDS[id].grade === grade; });
      var pickR = G.rng();
      var cardId = pool[Math.min(pool.length - 1, Math.floor(pickR * pool.length))];
      var def = D.CARDS[cardId];
      var isNew = !(st.cards[cardId] > 0);
      if (isNew) st.cards[cardId] = def.dur; else st.cards[cardId] += D.GACHA.dupExtendSec;
      pulls.push({ cardId: cardId, grade: grade, isNew: isNew });
    }
    st.stats.gachaPulls += count; G.test.gachaPulls += count;
    G.markDirty(); if (G.hooks.onHudDirty) G.hooks.onHudDirty();
    return { ok: true, pulls: pulls, cost: cost };
  };

  G.transformCard = function (cardId) {
    var st = G.state, def = D.CARDS[cardId];
    if (!def) return false;
    if (!(st.cards[cardId] > 0)) { if (G.hooks.onToast) G.hooks.onToast('남은 변신 시간이 없습니다.', 'warn'); return false; }
    st.activeCard = cardId; st.stats.transforms++;
    var p = G.player;
    BC.Audio.play('transform');
    ringFx(p.x, p.y, 0.2, 2.6, S.hexA(def.aura, 0.9), 0.8, 5);
    burst(p.x, p.y, 26, def.aura, { z: 12, vz: 120, speed: 1.4, life: 0.9, size: 3.2, grav: 20 });
    addFloat(p.x, p.y, '변신! ' + def.name, def.c2, true);
    if (G.hooks.onToast) G.hooks.onToast('변신! ' + def.name + ' — 공격속도 +' + Math.round(def.atkSpd * 100) + '% · 이동속도 +' + Math.round(def.move * 100) + '%', 'good');
    G.markDirty();
    return true;
  };

  G.cancelTransform = function () {
    if (!G.state.activeCard) return;
    G.state.activeCard = null;
    if (G.hooks.onToast) G.hooks.onToast('변신을 해제했습니다.', 'warn');
    G.markDirty();
  };

  G.toggleAuto = function () {
    var def = D.MAPS[G.state.mapId];
    if (def.safe) { if (G.hooks.onToast) G.hooks.onToast('안전 구역에서는 자동사냥을 켤 수 없습니다.', 'warn'); return false; }
    G.state.autoHunt = !G.state.autoHunt;
    if (G.hooks.onToast) G.hooks.onToast(G.state.autoHunt ? 'AUTO 자동사냥 시작' : 'AUTO 자동사냥 종료', G.state.autoHunt ? 'good' : 'warn');
    if (G.hooks.onHudDirty) G.hooks.onHudDirty();
    G.markDirty();
    return G.state.autoHunt;
  };

  G.travel = function (mapId) {
    var def = D.MAPS[mapId]; if (!def) return false;
    if (G.state.level < (def.req || 0)) { if (G.hooks.onToast) G.hooks.onToast('레벨 ' + def.req + ' 이상 필요합니다.', 'warn'); return false; }
    BC.Audio.play('portal');
    G.enterMap(mapId);
    return true;
  };

  /* ======================================================================
   * UPDATE
   * ====================================================================== */
  function update(dt) {
    G.time += dt;
    if (G.screen !== 'game' || !G.player) return;

    // FX always animate (floats/particles/effects/projectiles only when not paused)
    if (!G.paused) {
      updateFloats(dt); updateParticles(dt);
    }
    if (G.paused) return;

    var st = G.state, p = G.player, map = currentMap(), def = D.MAPS[st.mapId];

    // camera shake decay
    if (G.cam.shakeT > 0) { G.cam.shakeT -= dt; if (G.cam.shakeT <= 0) { G.cam.shakeT = 0; G.cam.shakeAmp = 0; } }

    // active card timer
    if (st.activeCard) {
      var cdef = D.CARDS[st.activeCard];
      if (st.cards[st.activeCard] == null) st.cards[st.activeCard] = cdef.dur;
      if (!p.dead) st.cards[st.activeCard] -= dt;
      if (st.cards[st.activeCard] <= 0) {
        delete st.cards[st.activeCard]; st.activeCard = null;
        if (G.hooks.onToast) G.hooks.onToast('변신 효과가 종료되었습니다.', 'warn');
        G.markDirty();
      }
    }
    st.stats.playTime += dt;

    if (p.dead) { updateMonstersDead(dt); return; }

    // player timers
    p.atkCd = Math.max(0, p.atkCd - dt);
    p.potionCd = Math.max(0, p.potionCd - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.portalCd = Math.max(0, p.portalCd - dt);
    if (p.atkAnim >= 0) { p.atkAnim += dt / 0.28; if (p.atkAnim >= 1) p.atkAnim = -1; }
    for (var sk in p.skillCd) if (p.skillCd[sk] > 0) p.skillCd[sk] = Math.max(0, p.skillCd[sk] - dt);
    if (p.buffs.ironwall > 0) p.buffs.ironwall = Math.max(0, p.buffs.ironwall - dt);
    if (p.buffs.windwalk > 0) p.buffs.windwalk = Math.max(0, p.buffs.windwalk - dt);

    // safe zone regen
    if (def.safe && st.hp < maxHp()) {
      st.hp = Math.min(maxHp(), st.hp + maxHp() * 0.07 * dt);
    }

    // auto potion
    if (st.autoPotion > 0 && p.potionCd <= 0 && (st.hp / maxHp()) * 100 <= st.autoPotion) {
      G.usePotion(true);
    }

    // ---- target selection ----
    if (p.target && !p.target.alive) p.target = null;
    if (p.targetDrop && map.drops.indexOf(p.targetDrop) < 0) p.targetDrop = null;
    if (st.autoHunt && !def.safe) {
      if (!p.autoTarget || !p.autoTarget.alive) p.autoTarget = nearestMonster(map, 30, p.x, p.y);
    } else { p.autoTarget = null; }
    if (p.target && !p.autoTarget && st.autoHunt) p.autoTarget = p.target;
    var target = (p.target && p.target.alive) ? p.target : (p.autoTarget && p.autoTarget.alive ? p.autoTarget : null);
    if (p.targetDrop && map.drops.indexOf(p.targetDrop) < 0) p.targetDrop = null;

    // ---- movement ----
    var mvx = 0, mvy = 0, hasInput = false;
    var inp = G.input;
    if (inp.joyActive && (Math.abs(inp.joyX) > 0.12 || Math.abs(inp.joyY) > 0.12)) {
      mvx = inp.joyX; mvy = inp.joyY; hasInput = true;
      p.moveTarget = null; p.targetDrop = null;
    } else if (inp.keysX !== 0 || inp.keysY !== 0) {
      mvx = inp.keysX; mvy = inp.keysY; hasInput = true;
      p.moveTarget = null; p.targetDrop = null;
    }
    if (hasInput) {
      var mag = Math.sqrt(mvx * mvx + mvy * mvy); if (mag > 1) { mvx /= mag; mvy /= mag; }
    } else if (p.targetDrop) {
      var td = p.targetDrop;
      var tdx = td.x - p.x, tdy = td.y - p.y, tdd = Math.sqrt(tdx * tdx + tdy * tdy);
      if (tdd > 0.05) { mvx = tdx / tdd; mvy = tdy / tdd; }
    } else if (p.moveTarget) {
      var mtx = p.moveTarget.x - p.x, mty = p.moveTarget.y - p.y, mtd = Math.sqrt(mtx * mtx + mty * mty);
      if (mtd < 0.15) { p.moveTarget = null; }
      else { mvx = mtx / mtd; mvy = mty / mtd; p.manualMoveT = 0.4; }
    } else if (target && (st.autoHunt || p.target)) {
      var rng = attackRangeVs(target) * 0.88;
      var dx = target.x - p.x, dy = target.y - p.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d > rng) { mvx = dx / d; mvy = dy / d; }
    }
    // autonomous steering: go around obstacles instead of oscillating
    if (!hasInput && (mvx !== 0 || mvy !== 0)) {
      var probe = moveSpeed() * dt * 2.2 + 0.22;
      if (collides(map, p.x + mvx * probe, p.y + mvy * probe, 0.3)) {
        var baseAng = Math.atan2(mvy, mvx);
        var offs = [0.55, -0.55, 1.05, -1.05, 1.55, -1.55, 2.1, -2.1];
        for (var oi = 0; oi < offs.length; oi++) {
          var a2 = baseAng + offs[oi];
          var cx2 = Math.cos(a2), cy2 = Math.sin(a2);
          if (!collides(map, p.x + cx2 * probe, p.y + cy2 * probe, 0.3)) { mvx = cx2; mvy = cy2; break; }
        }
      }
    }
    if (p.manualMoveT > 0) p.manualMoveT -= dt;

    var speed = moveSpeed();
    if (mvx !== 0 || mvy !== 0) {
      moveEntity(map, p, mvx * speed * dt, mvy * speed * dt, 0.28);
      p.moving = true;
      p.anim += dt;
      if (Math.abs(mvx) > 0.1) p.face = mvx > 0 ? 1 : -1;
      // footsteps dust
      p.stepT -= dt;
      if (p.stepT <= 0) { p.stepT = 0.22; G.runtime.particles.push({ x: p.x, y: p.y, z: 2, vx: rand(-0.3, 0.3), vy: rand(-0.3, 0.3), vz: 14, life: 0.4, maxLife: 0.4, size: 2.4, color: 'rgba(200,190,170,0.5)', grav: 20 }); }
    } else { p.moving = false; }
    p.mvx = mvx; p.mvy = mvy;

    // ---- attack ----
    if (target) {
      var rng2 = attackRangeVs(target);
      var tdx2 = target.x - p.x, tdy2 = target.y - p.y, td2 = Math.sqrt(tdx2 * tdx2 + tdy2 * tdy2);
      if (td2 <= rng2 && p.atkCd <= 0 && p.atkAnim < 0.55) {
        if (p.atkAnim < 0) { p.atkCd = 0.05; playerAttack(map, target); }
      }
    }

    // ---- auto skill ----
    if (st.autoHunt && !def.safe && target) {
      var skills = clsDef().skills;
      for (var si = 0; si < skills.length; si++) {
        var sid2 = skills[si], sdef = D.SKILLS[sid2];
        if ((p.skillCd[sid2] || 0) > 0) continue;
        var td3 = dist(target.x, target.y, p.x, p.y);
        if (sdef.auto === 'attack' && td3 <= clsDef().range + 1.6) G.castSkill(sid2);
        else if (sdef.auto === 'lowHp' && (st.hp / maxHp()) < 0.6) G.castSkill(sid2);
        else if (sdef.auto === 'chase' && td3 > 2.2) G.castSkill(sid2);
      }
    }

    // ---- portal triggers (town) ----
    if (map.portals && map.portals.length && p.portalCd <= 0) {
      for (var pi = 0; pi < map.portals.length; pi++) {
        var portal = map.portals[pi];
        if (portal.noTrigger) continue;
        if (dist(p.x, p.y, portal.x, portal.y) < 0.75) { BC.Audio.play('portal'); G.enterMap(portal.to); return; }
      }
    }

    // ---- drops update ----
    updateDrops(map, dt);

    // ---- monsters update ----
    updateMonsters(map, dt);

    // ---- projectiles ----
    updateProjectiles(map, dt);

    // ---- effects ----
    updateEffects(dt);

    // ---- respawn queue ----
    for (var qi = map.respawnQueue.length - 1; qi >= 0; qi--) {
      var q = map.respawnQueue[qi];
      q.t -= dt;
      if (q.t <= 0) {
        map.respawnQueue.splice(qi, 1);
        var nm;
        if (q.boss) {
          nm = spawnMonster(map, q.defId, { x: Math.floor(q.at.x), y: Math.floor(q.at.y) });
          map.boss = nm;
          if (G.hooks.onToast) G.hooks.onToast('필드 보스가 다시 깨어났습니다: ' + nm.def.name, 'warn');
          BC.Audio.play('bossRoar');
        } else {
          var tpos = randomWalkable(map, { x: p.x, y: p.y }, 7);
          spawnMonster(map, q.defId, null);
        }
      }
    }

    // ---- camera ----
    var pr = project(p.x, p.y);
    G.cam.x = lerp(G.cam.x, pr[0], Math.min(1, dt * 7));
    G.cam.y = lerp(G.cam.y, pr[1], Math.min(1, dt * 7));

    // ---- autosave ----
    G.saveT += dt;
    if (G.dirty && G.saveT > 0.35) { G.save(); G.saveT = 0; }
  }

  function updateMonstersDead(dt) {
    var map = currentMap(); if (!map) return;
    for (var i = 0; i < map.monsters.length; i++) { var m = map.monsters[i]; if (!m.alive && m.deadT > 0) m.deadT -= dt; }
    updateEffects(dt);
    updateProjectiles(map, dt);
  }

  function updateMonsters(map, dt) {
    var p = G.player, st = G.state;
    var arr = map.monsters;
    for (var i = arr.length - 1; i >= 0; i--) {
      var m = arr[i];
      if (!m.alive) {
        if (m.deadT > 0) m.deadT -= dt;
        if (m.deadT <= 0) arr.splice(i, 1);
        continue;
      }
      var d = m.def;
      m.hitFlash = Math.max(0, m.hitFlash - dt);
      if (m.atkAnim > 0) m.atkAnim = Math.max(0, m.atkAnim - dt * 2.6);
      if (m.spawnT > 0) { m.spawnT -= dt; continue; }
      if (m.stun > 0) { m.stun -= dt; m.moving = false; continue; }
      m.atkCd = Math.max(0, m.atkCd - dt);
      m.slamCd = Math.max(0, m.slamCd - dt);
      m.anim += dt;
      var dp = dist(m.x, m.y, p.x, p.y);
      var phase = (typeof performance !== 'undefined' && performance.now) ? performance.now() / 1000 : G.time;

      if (m.slam) {
        m.slam.t -= dt; m.moving = false;
        if (m.slam.t <= 0) {
          // explode
          G.runtime.effects.push({ type: 'ring', x: m.slam.x, y: m.slam.y, r0: 0.4, r1: m.slam.r, color: 'rgba(255,90,60,0.9)', life: 0.45, maxLife: 0.45, lw: 6 });
          burst(m.slam.x, m.slam.y, 26, '#ff6b3a', { z: 8, speed: 2.6, life: 0.7, size: 3.6 });
          shake(14, 0.4); BC.Audio.play('magicBig');
          if (dist(p.x, p.y, m.slam.x, m.slam.y) <= m.slam.r) hurtPlayer(d.atk * 1.8, m);
          m.slam = null;
        }
        continue;
      }

      if (m.state === 'idle') {
        // wander
        m.wanderT -= dt;
        if (m.wanderT <= 0) {
          m.wanderT = rand(2.0, 4.5);
          var wa = Math.random() * Math.PI * 2, wr = rand(0.5, 2.2);
          var wx = m.homeX + Math.cos(wa) * wr, wy = m.homeY + Math.sin(wa) * wr;
          if (!collides(map, wx, wy, 0.3)) { m.wx = wx; m.wy = wy; }
        }
        var wd = dist(m.x, m.y, m.wx, m.wy);
        if (wd > 0.15) {
          var ws = d.spd * 0.35;
          moveEntity(map, m, (m.wx - m.x) / wd * ws * dt, (m.wy - m.y) / wd * ws * dt, 0.28);
          m.moving = true; m.faceX = m.wx < m.x ? -1 : 1;
        } else m.moving = false;
        if (dp < d.aggro) { m.state = 'chase'; m.aggro = true; m.target = 'player'; }
      } else if (m.state === 'chase') {
        if (m.spawnT <= 0 && (dist(m.x, m.y, m.homeX, m.homeY) > (m.boss ? 12 : 9) || dp > 16)) { m.state = 'return'; m.aggro = false; continue; }
        var atkRange = d.range + 0.35 * (d.scale || 1) * 0.6;
        if (m.boss && d.id === 'skeleton_lord' && m.slamCd <= 0 && dp < 3.6) {
          m.slam = { t: 0.85, x: p.x, y: p.y, r: 2.4 }; m.slamCd = 6.5;
          G.runtime.effects.push({ type: 'telegraph', x: p.x, y: p.y, r: 2.4, life: 0.85, maxLife: 0.85, color: '#ff4a3a' });
          BC.Audio.play('bossRoar');
          continue;
        }
        if (dp <= atkRange) {
          m.moving = false; m.faceX = p.x < m.x ? -1 : 1;
          if (m.atkCd <= 0) {
            m.atkCd = d.atkInt; m.atkAnim = 0.4;
            if (d.ranged) {
              BC.Audio.play(d.kind === 'shaman' ? 'magic' : 'bow');
              G.runtime.projectiles.push({ type: 'enemy', x: m.x, y: m.y, target: p.x, targetY: p.y, tx: p.x, ty: p.y, speed: 8.5, dmg: d.atk, color: d.col2, life: 2.6, homing: true, vx: 0, vy: 0 });
            } else {
              BC.Audio.play('hit');
              hurtPlayer(d.atk * (m.boss ? 1.0 : 1.0), m);
            }
          }
        } else {
          var dx = p.x - m.x, dy = p.y - m.y, dd = dp || 1;
          moveEntity(map, m, dx / dd * d.spd * dt, dy / dd * d.spd * dt, 0.28);
          m.moving = true; m.faceX = dx < 0 ? -1 : 1;
        }
      } else if (m.state === 'return') {
        var hx = m.homeX - m.x, hy = m.homeY - m.y, hd = Math.sqrt(hx * hx + hy * hy);
        if (hd < 0.4) { m.state = 'idle'; m.hp = m.maxHp; m.moving = false; }
        else { moveEntity(map, m, hx / hd * d.spd * 0.9 * dt, hy / hd * d.spd * 0.9 * dt, 0.28); m.moving = true; m.faceX = hx < 0 ? -1 : 1; }
        if (dp < d.aggro * 0.7) m.state = 'chase';
      }
      // boss presence keeps aggressive
      if (m.boss && dp < 14 && m.state === 'idle') { m.state = 'chase'; m.aggro = true; }
    }
    // boss bar selection: nearest alive boss within 16 tiles
    var boss = null, bd = 18;
    for (var j = 0; j < arr.length; j++) { var b = arr[j]; if (b.alive && b.boss) { var bdd = dist(b.x, b.y, p.x, p.y); if (bdd < bd) { bd = bdd; boss = b; } } }
    G.bossShown = boss;
  }

  function updateDrops(map, dt) {
    var p = G.player, st = G.state;
    var auto = st.autoHunt && !D.MAPS[st.mapId].safe;
    for (var i = map.drops.length - 1; i >= 0; i--) {
      var dr = map.drops[i];
      if (dr.t < dr.dur) {
        dr.t += dt; var k = Math.min(1, dr.t / dr.dur);
        // arc
        if (!dr.landed) {
          dr.x = lerp(dr.fromX, dr.x, 0.0); // x,y are final landing positions; keep
          dr.landed = false;
        }
        continue;
      }
      dr.life -= dt;
      if (dr.life <= 0) { map.drops.splice(i, 1); continue; }
      var d = dist(dr.x, dr.y, p.x, p.y);
      var magnetR = auto ? 3.4 : 0.85;
      if (d < magnetR && d > 0.01) {
        var pullSp = auto ? 9.0 : 7.0;
        var step = Math.min(d, pullSp * dt);
        dr.x += (p.x - dr.x) / d * step; dr.y += (p.y - dr.y) / d * step;
      }
      if (d < 0.5) collectDrop(map, dr);
    }
  }

  function updateProjectiles(map, dt) {
    var p = G.player;
    var arr = G.runtime.projectiles;
    for (var i = arr.length - 1; i >= 0; i--) {
      var pr = arr[i];
      pr.t += dt; pr.life -= dt;
      if (pr.life <= 0) { arr.splice(i, 1); continue; }
      if (pr.type === 'enemy') {
        // homing toward player position
        var ex = p.x - pr.x, ey = p.y - pr.y, ed = Math.sqrt(ex * ex + ey * ey) || 1;
        if (pr.homing) { pr.vx = ex / ed; pr.vy = ey / ed; }
        pr.x += pr.vx * pr.speed * dt; pr.y += pr.vy * pr.speed * dt;
        if (ed < 0.5 && !p.dead) {
          BC.Audio.play('hit');
          hurtPlayer(pr.dmg);
          burst(pr.x, pr.y, 8, pr.color || '#c27bff', { z: 22, speed: 1.4, life: 0.4, size: 2.6 });
          arr.splice(i, 1);
        }
        continue;
      }
      // player projectiles
      var tx = pr.target ? pr.target.x : pr.tx, ty = pr.target ? pr.target.y : pr.ty;
      if (pr.target && !pr.target.alive && !pr.explode) { arr.splice(i, 1); continue; }
      var dx = tx - pr.x, dy = ty - pr.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      pr.vx = dx / d; pr.vy = dy / d;
      var sp = pr.speed * dt;
      if (d <= sp + 0.25) {
        // hit!
        pr.x = tx; pr.y = ty;
        if (pr.explode) {
          explodeFire(map, tx, ty, pr.explode, pr.dmg, pr.mult);
        } else if (pr.target && pr.target.alive) {
          dealDamage(map, pr.target, pr.dmg, pr.mult || 1.0, { color: pr.type === 'arrow' ? '#d7f0ff' : '#bfe6ff' });
        }
        arr.splice(i, 1);
        continue;
      }
      pr.x += pr.vx * sp; pr.y += pr.vy * sp;
    }
  }

  function explodeFire(map, x, y, radius, dmg, mult) {
    BC.Audio.play('magicBig');
    ringFx(x, y, 0.3, radius, 'rgba(255,140,50,0.95)', 0.5, 6);
    ringFx(x, y, 0.1, radius * 0.65, 'rgba(255,220,120,0.9)', 0.35, 4);
    burst(x, y, 34, '#ff9a2e', { z: 14, speed: 3.0, life: 0.7, size: 4.2 });
    burst(x, y, 16, '#ffe08a', { z: 14, speed: 2.0, life: 0.5, size: 3.0 });
    shake(12, 0.35);
    for (var i = 0; i < map.monsters.length; i++) {
      var m = map.monsters[i];
      if (m.alive && dist(m.x, m.y, x, y) <= radius + 0.3 * (m.def.scale || 1)) dealDamage(map, m, dmg, mult, { color: '#ffb866' });
    }
  }

  function updateEffects(dt) {
    var e = G.runtime.effects;
    for (var i = e.length - 1; i >= 0; i--) { e[i].life -= dt; if (e[i].life <= 0) e.splice(i, 1); }
  }
  function updateFloats(dt) {
    var f = G.runtime.floats;
    for (var i = f.length - 1; i >= 0; i--) { f[i].life -= dt; if (f[i].life <= 0) f.splice(i, 1); }
  }
  function updateParticles(dt) {
    var arr = G.runtime.particles;
    for (var i = arr.length - 1; i >= 0; i--) {
      var q = arr[i];
      q.life -= dt; if (q.life <= 0) { arr.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vz -= (q.grav || 0) * dt;
      if (q.z < 0) { q.z = 0; q.vz = 0; }
    }
  }

  /* ======================================================================
   * RENDER
   * ====================================================================== */
  function project(x, y) { return [(x - y) * HW, (x + y) * HH]; }

  function render() {
    var ctx = BC.ctx, v = G.view;
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    ctx.clearRect(0, 0, v.cssW, v.cssH);
    if (G.screen !== 'game' || !G.state) { ctx.fillStyle = '#07060d'; ctx.fillRect(0, 0, v.cssW, v.cssH); return; }
    var map = currentMap(), p = G.player, st = G.state;
    ctx.save();
    ctx.setTransform(v.dpr * v.scale, 0, 0, v.dpr * v.scale, 0, 0);
    var cw = v.cw, ch = v.ch;
    ctx.fillStyle = map.bg || '#0c0f14';
    ctx.fillRect(0, 0, cw, ch);

    var shx = 0, shy = 0;
    if (G.cam.shakeT > 0) { var k = G.cam.shakeT; shx = (Math.random() - 0.5) * 2 * G.cam.shakeAmp * k * 4; shy = (Math.random() - 0.5) * 2 * G.cam.shakeAmp * k * 4; }
    var camX = G.cam.x + shx, camY = G.cam.y + shy;
    function scr(px, py) { return [(px - py) * HW - camX + cw / 2, (px + py) * HH - camY + ch / 2]; }

    // --- tiles ---
    var R = Math.ceil((cw + ch) / (HW * 2) + 3);
    var cx = Math.floor(p.x), cy = Math.floor(p.y);
    var t0 = G.time;
    var i, j, tx0, ty0, tx1, ty1;
    for (j = cy - R; j <= cy + R; j++) {
      for (i = cx - R; i <= cx + R; i++) {
        if (i < 0 || j < 0 || i >= map.w || j >= map.h) continue;
        var t = map.tiles[j][i];
        var sx = (i - j) * HW - camX + cw / 2;
        var sy = (i + j + 1) * HH - camY + ch / 2; // center of tile (i,j) top? tile drawn with center at (i+0.5,j+0.5)
        if (sx < -HW * 2 - 60 || sx > cw + HW * 2 + 60 || sy < -HH * 2 - 140 || sy > ch + HH * 2 + 120) continue;
        S.drawTile(ctx, t, i, j, sx, sy, t0);
      }
    }
    // void beyond bounds: dark vignette
    var vg = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, cw, ch);

    // --- draw list ---
    var list = [];
    var margin = 220;
    for (i = 0; i < map.props.length; i++) {
      var pr = map.props[i];
      var s2 = scr(pr.x, pr.y);
      if (s2[0] < -margin || s2[0] > cw + margin || s2[1] < -margin || s2[1] > ch + margin) continue;
      list.push({ d: pr.x + pr.y, k: 0, o: pr, sx: s2[0], sy: s2[1] });
    }
    for (i = 0; i < map.npcs.length; i++) {
      var npc = map.npcs[i]; var s3 = scr(npc.x, npc.y);
      list.push({ d: npc.x + npc.y, k: 1, o: npc, sx: s3[0], sy: s3[1] });
    }
    for (i = 0; i < map.monsters.length; i++) {
      var m = map.monsters[i];
      if (!m.alive && m.deadT <= 0) continue;
      var s4 = scr(m.x, m.y);
      if (s4[0] < -margin || s4[0] > cw + margin || s4[1] < -margin || s4[1] > ch + margin) continue;
      list.push({ d: m.x + m.y, k: 2, o: m, sx: s4[0], sy: s4[1] });
    }
    for (i = 0; i < map.drops.length; i++) {
      var dr = map.drops[i]; var s5 = scr(dr.x, dr.y);
      if (s5[0] < -margin || s5[0] > cw + margin || s5[1] < -margin || s5[1] > ch + margin) continue;
      list.push({ d: dr.x + dr.y + 0.01, k: 3, o: dr, sx: s5[0], sy: s5[1] });
    }
    var ps = scr(p.x, p.y);
    list.push({ d: p.x + p.y, k: 4, o: p, sx: ps[0], sy: ps[1] });
    list.sort(function (a, b) { return a.d - b.d; });

    // effects under entities (telegraph)
    for (i = 0; i < G.runtime.effects.length; i++) {
      var ef = G.runtime.effects[i];
      if (ef.type !== 'telegraph') continue;
      var es = scr(ef.x, ef.y);
      var prog = 1 - ef.life / ef.maxLife;
      ctx.save();
      ctx.globalAlpha = 0.35 + prog * 0.35;
      ctx.fillStyle = 'rgba(255,60,40,0.35)';
      ctx.beginPath(); ctx.ellipse(es[0], es[1], ef.r * HW, ef.r * HH, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff5a3a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(es[0], es[1], ef.r * HW * prog, ef.r * HH * prog, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    for (i = 0; i < list.length; i++) {
      var it = list[i];
      if (it.k === 0) {
        S.drawProp(ctx, it.o, it.sx, it.sy, t0);
        if (it.o.type === 'portal') {
          ctx.font = '700 11px "Noto Sans KR", sans-serif'; ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillText(it.o.label || '', it.sx + 1, it.sy + 33);
          ctx.fillStyle = it.o.color || '#9fd0ff'; ctx.fillText(it.o.label || '', it.sx, it.sy + 32);
        }
      } else if (it.k === 1) {
        drawNpc(ctx, it.o, it.sx, it.sy, t0);
      } else if (it.k === 2) {
        var mm = it.o;
        if (!mm.alive) { ctx.save(); ctx.globalAlpha = Math.max(0, mm.deadT / 0.55); S.drawMonster(ctx, it.sx, it.sy + (1 - mm.deadT / 0.55) * 10, mm, t0); ctx.restore(); }
        else S.drawMonster(ctx, it.sx, it.sy, mm, t0);
      } else if (it.k === 3) {
        var dd = it.o;
        if (dd.t < dd.dur) {
          var kk = dd.t / dd.dur;
          var a = scr(dd.fromX, dd.fromY);
          var jx = lerp(a[0], it.sx, kk), jy = lerp(a[1], it.sy, kk) - Math.sin(kk * Math.PI) * 34;
          ctx.save(); ctx.globalAlpha = 0.9; drawDropAt(ctx, dd, jx, jy, t0); ctx.restore();
        } else if (dd.life < 12 && Math.floor(dd.life * 6) % 2 === 0) {
          ctx.save(); ctx.globalAlpha = 0.45; S.drawDrop(ctx, it.sx, it.sy, dd, t0); ctx.restore();
        } else S.drawDrop(ctx, it.sx, it.sy, dd, t0);
      } else if (it.k === 4) {
        drawPlayerEntity(ctx, p, it.sx, it.sy, st, t0);
      }
    }

    // projectiles
    for (i = 0; i < G.runtime.projectiles.length; i++) {
      var pj = G.runtime.projectiles[i];
      var pjS = scr(pj.x, pj.y);
      // projectiles in world space: y offset - z
      var obj = { type: pj.type, vx: pj.vx, vy: pj.vy, color: pj.color };
      // convert world direction to screen direction for arrow
      if (pj.type === 'arrow') { obj.vx = (pj.vx - pj.vy) * HW; obj.vy = (pj.vx + pj.vy) * HH; }
      S.drawProjectile(ctx, pjS[0], pjS[1] - 26, obj, t0);
      if (pj.type === 'fireball') {
        if (Math.random() < 0.6) G.runtime.particles.push({ x: pj.x, y: pj.y, z: 20 + rand(-4, 4), vx: rand(-0.4, 0.4), vy: rand(-0.4, 0.4), vz: rand(10, 40), life: 0.35, maxLife: 0.35, size: 3.2, color: '#ff8a2a', grav: 0 });
      }
    }

    // ring / burst effects
    for (i = 0; i < G.runtime.effects.length; i++) {
      var ef2 = G.runtime.effects[i];
      if (ef2.type !== 'ring') continue;
      var s6 = scr(ef2.x, ef2.y);
      var pe = 1 - ef2.life / ef2.maxLife;
      var rr = lerp(ef2.r0, ef2.r1, 1 - Math.pow(1 - pe, 2));
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - pe);
      ctx.strokeStyle = ef2.color; ctx.lineWidth = ef2.lw || 3;
      ctx.beginPath(); ctx.ellipse(s6[0], s6[1], rr * HW, rr * HH, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // particles
    for (i = 0; i < G.runtime.particles.length; i++) {
      var q = G.runtime.particles[i];
      var qs = scr(q.x, q.y);
      ctx.globalAlpha = Math.max(0, Math.min(1, q.life / q.maxLife));
      ctx.fillStyle = q.color;
      ctx.beginPath(); ctx.arc(qs[0], qs[1] - q.z, q.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // floating texts
    for (i = 0; i < G.runtime.floats.length; i++) {
      var f = G.runtime.floats[i];
      var fs = scr(f.x, f.y);
      var pf = 1 - f.life / f.maxLife;
      var yOff = fs[1] - 44 - pf * 30;
      var sc = 1 + (1 - Math.min(1, pf * 5)) * 0.5;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 2.2));
      ctx.font = '900 ' + Math.round(f.size * sc) + 'px "Noto Sans KR", "Noto Sans CJK KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(f.text, fs[0], yOff);
      ctx.fillStyle = f.color; ctx.fillText(f.text, fs[0], yOff);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawDropAt(ctx, dd, sx, sy, t) {
    S.drawDrop(ctx, sx, sy, dd, t);
  }

  function drawNpc(ctx, npc, sx, sy, t) {
    // simple robed villager using hero sprite with class map
    var cls = npc.look === 'smith' ? 'warrior' : (npc.look === 'gacha' ? 'mage' : (npc.look === 'scroll' ? 'mage' : 'elf'));
    var card = npc.look === 'gacha' ? { c1: '#3a2a6b', c2: '#e6c6ff', aura: '#c78bff' } : null;
    S.drawHero(ctx, sx, sy, { cls: cls, time: t + (npc.x || 0), moving: false, face: npc.x < 13 ? 1 : -1, atk: -1, enh: 0, card: card });
    ctx.font = '700 11px "Noto Sans KR", sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText(npc.name, sx, sy - 66);
    ctx.fillStyle = npc.color || '#ffe6ad'; ctx.fillText(npc.name, sx, sy - 66);
    // quest mark
    var bob = Math.sin(t * 3 + sx * 0.05) * 2;
    ctx.fillStyle = '#ffe08a'; ctx.font = '900 15px sans-serif';
    ctx.strokeText('!', sx, sy - 80 + bob); ctx.fillText('!', sx, sy - 80 + bob);
  }

  function drawPlayerEntity(ctx, p, sx, sy, st, t) {
    var card = activeCardDef();
    var cls = st.cls;
    if (p.dead) {
      ctx.save(); ctx.globalAlpha = 0.5;
      S.drawHero(ctx, sx, sy + 4, { cls: cls, time: t, moving: false, face: p.face, atk: -1, card: card, enh: st.weapon.enh });
      ctx.restore();
      return;
    }
    var atkP = p.atkAnim >= 0 ? p.atkAnim : -1;
    // trails when transformed / windwalk
    if (p.moving && (card || p.buffs.windwalk > 0)) {
      var col = card ? card.aura : '#9fe6a8';
      if (Math.random() < 0.5) G.runtime.particles.push({ x: p.x + rand(-0.1, 0.1), y: p.y + rand(-0.1, 0.1), z: rand(6, 26), vx: 0, vy: 0, vz: rand(10, 30), life: 0.35, maxLife: 0.35, size: 2.6, color: col, grav: 0 });
    }
    // buff glow
    if (p.buffs.ironwall > 0) {
      ctx.save(); ctx.globalAlpha = 0.5 + Math.sin(t * 6) * 0.15;
      ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(sx, sy - 26, 30, 36, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    S.drawHero(ctx, sx, sy, { cls: cls, time: p.anim + t * 0, moving: p.moving, face: p.face, atk: atkP, card: card, enh: st.weapon.enh, hit: p.hitFlash > 0 });
    // name & hp
    var hpFrac = st.hp / maxHp();
    ctx.font = '700 11px "Noto Sans KR", sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText(st.name, sx, sy - 74);
    ctx.fillStyle = '#fff3d6'; ctx.fillText(st.name, sx, sy - 74);
    if (hpFrac < 1) {
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(sx - 22, sy - 70, 44, 5);
      ctx.fillStyle = hpFrac > 0.35 ? '#5ad06a' : '#e04a3a'; ctx.fillRect(sx - 21, sy - 69, 42 * hpFrac, 3);
    }
  }

  /* ---------- minimap ---------- */
  function drawMinimap() {
    var cv = document.getElementById('minimap'); if (!cv) return;
    var ctx = cv.getContext('2d');
    var W = cv.width, H = cv.height;
    var map = currentMap(); if (!map) return;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(8,8,14,0.9)'; ctx.fillRect(0, 0, W, H);
    var scale = Math.min((W - 8) / map.w, (H - 8) / map.h);
    var ox = (W - map.w * scale) / 2, oy = (H - map.h * scale) / 2;
    // draw every 2nd tile for speed
    for (var y = 0; y < map.h; y += 2) for (var x = 0; x < map.w; x += 2) {
      var b = map.blocked[y][x];
      ctx.fillStyle = b ? 'rgba(70,64,92,0.55)' : 'rgba(120,130,110,0.28)';
      ctx.fillRect(ox + x * scale, oy + y * scale, scale * 2, scale * 2);
    }
    // portals
    if (map.portals) for (var i = 0; i < map.portals.length; i++) { var pr = map.portals[i]; ctx.fillStyle = pr.color || '#7fb8ff'; ctx.beginPath(); ctx.arc(ox + pr.x * scale, oy + pr.y * scale, 3, 0, 7); ctx.fill(); }
    // npcs
    if (map.npcs) for (var n = 0; n < map.npcs.length; n++) { var npc = map.npcs[n]; ctx.fillStyle = '#ffe08a'; ctx.fillRect(ox + npc.x * scale - 2, oy + npc.y * scale - 2, 4, 4); }
    // drops
    for (var d = 0; d < map.drops.length; d++) { var dr = map.drops[d]; ctx.fillStyle = dr.rarity === 'epic' ? '#ff9a2e' : (dr.rarity === 'rare' ? '#58a6ff' : '#ffd77a'); ctx.fillRect(ox + dr.x * scale - 1.5, oy + dr.y * scale - 1.5, 3, 3); }
    // monsters
    for (var m = 0; m < map.monsters.length; m++) {
      var mo = map.monsters[m]; if (!mo.alive) continue;
      ctx.fillStyle = mo.boss ? '#ff3a3a' : '#e05a4a';
      var r = mo.boss ? 4.5 : 2.2;
      ctx.beginPath(); ctx.arc(ox + mo.x * scale, oy + mo.y * scale, r, 0, 7); ctx.fill();
    }
    // player
    var p = G.player;
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(ox + p.x * scale, oy + p.y * scale, 3.4, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(230,184,92,0.8)'; ctx.lineWidth = 1.5; ctx.strokeRect(ox, oy, map.w * scale, map.h * scale);
  }
  G.drawMinimap = drawMinimap;

  /* ======================================================================
   * MAIN LOOP + RESIZE + PUBLIC API
   * ====================================================================== */
  G.resize = function () {
    var cv = BC.canvas;
    var cssW = window.innerWidth, cssH = window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
    cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px';
    var scale;
    if (cssH >= cssW) scale = clamp(Math.min(cssW / 430, cssH / 760), 0.62, 1.25);
    else scale = clamp(Math.min(cssW / 860, cssH / 460), 0.62, 1.4);
    G.view = { cssW: cssW, cssH: cssH, dpr: dpr, scale: scale, cw: cssW / scale, ch: cssH / scale };
  };

  G.frame = function (ts) {
    if (!G.lastTs) G.lastTs = ts;
    var dt = Math.min(0.05, (ts - G.lastTs) / 1000);
    G.lastTs = ts;
    update(dt);
    render();
    G.minimapT += dt;
    if (G.screen === 'game' && G.minimapT > 0.2) { G.minimapT = 0; drawMinimap(); }
    if (G.hooks.onFrame) G.hooks.onFrame(dt);
    requestAnimationFrame(G.frame);
  };

  G.setPaused = function (v) { G.paused = !!v; };

  /* screen -> world conversion */
  G.screenToWorld = function (clientX, clientY) {
    var cv = BC.canvas, rect = cv.getBoundingClientRect(), v = G.view;
    var lx = (clientX - rect.left) / v.scale, ly = (clientY - rect.top) / v.scale;
    var wx = lx - v.cw / 2 + G.cam.x, wy = ly - v.ch / 2 + G.cam.y;
    var tx = (wx / HW + wy / HH) / 2, ty = (wy / HH - wx / HW) / 2;
    return { x: tx, y: ty, sx: lx, sy: ly };
  };

  G.handleTap = function (clientX, clientY) {
    if (G.screen !== 'game' || !G.player || G.player.dead || G.paused) return;
    var w = G.screenToWorld(clientX, clientY);
    var map = currentMap(), p = G.player;
    // NPC?
    for (var i = 0; i < map.npcs.length; i++) {
      var npc = map.npcs[i];
      if (dist(w.x, w.y, npc.x, npc.y) < 1.1) { if (BC.UI && BC.UI.openNPC) BC.UI.openNPC(npc); return; }
    }
    // Drop?
    var bestDrop = null, bdd = 1.0;
    for (var d = 0; d < map.drops.length; d++) { var dr = map.drops[d]; var dd = dist(w.x, w.y, dr.x, dr.y); if (dd < bdd) { bdd = dd; bestDrop = dr; } }
    if (bestDrop) { p.targetDrop = bestDrop; p.moveTarget = null; p.target = null; return; }
    // Monster? (generous hit radius)
    var bestM = null, bmd = 1.25;
    for (var m = 0; m < map.monsters.length; m++) {
      var mo = map.monsters[m]; if (!mo.alive) continue;
      var md = dist(w.x, w.y, mo.x, mo.y);
      if (md < bmd * (mo.def.scale || 1)) { bmd = md; bestM = mo; }
    }
    if (bestM) { p.target = bestM; p.targetDrop = null; p.moveTarget = null; return; }
    // ground move
    if (!collides(map, w.x, w.y, 0.28)) { p.moveTarget = { x: w.x, y: w.y }; p.targetDrop = null; p.target = null; p.autoTarget = null; }
  };

  /* ======================================================================
   * DEBUG / TEST API
   * ====================================================================== */
  BC.debug = {
    state: function () { return G.state; },
    player: function () { return G.player; },
    map: function () { return currentMap(); },
    eff: function () {
      return { atk: atkTotal(), def: defTotal(), atkInterval: atkInterval(), moveSpeed: moveSpeed(), crit: critChance(), atkSpdMult: atkSpeedMult(), maxHp: maxHp(), weaponAtk: weaponAtk(), armorDef: armorDef() };
    },
    giveGold: function (n) { G.state.gold += n; G.markDirty(); if (G.hooks.onHudDirty) G.hooks.onHudDirty(); },
    addConsumable: function (id, n) { G.state.consumables[id] = (G.state.consumables[id] || 0) + (n == null ? 1 : n); G.markDirty(); if (G.hooks.onHudDirty) G.hooks.onHudDirty(); },
    addEquip: function (kind, id, enh) { G.state.bag.push({ uid: 'i' + (G.state.uidSeq++), kind: kind, id: id, enh: enh || 0 }); G.markDirty(); },
    setHp: function (v) { G.state.hp = v; },
    hpFraction: function (f) { G.state.hp = Math.max(1, Math.round(maxHp() * f)); G.markDirty(); },
    damagePlayer: function (n) { hurtPlayer(n + defTotal() * 0.5, null); },
    pushRolls: function (arr) { for (var i = 0; i < arr.length; i++) G.rollQueue.push(arr[i]); },
    clearRolls: function () { G.rollQueue.length = 0; },
    teleport: function (mapId) { return G.travel(mapId); },
    moveTo: function (x, y) { var p = G.player; p.x = x; p.y = y; p.moveTarget = null; p.target = null; p.autoTarget = null; var pr = project(x, y); G.cam.x = pr[0]; G.cam.y = pr[1]; G.markDirty(); },
    npcScreen: function (id) {
      var map = currentMap(); var npc = null;
      for (var i = 0; i < map.npcs.length; i++) if (map.npcs[i].id === id) npc = map.npcs[i];
      if (!npc) return null;
      var v = G.view, rect = BC.canvas.getBoundingClientRect();
      var sx = (npc.x - npc.y) * HW - G.cam.x + v.cw / 2;
      var sy = (npc.x + npc.y) * HH - G.cam.y + v.ch / 2;
      return { x: rect.left + sx * v.scale, y: rect.top + (sy - 18) * v.scale, wx: npc.x, wy: npc.y };
    },
    worldToClient: function (x, y) {
      var v = G.view, rect = BC.canvas.getBoundingClientRect();
      var sx = (x - y) * HW - G.cam.x + v.cw / 2;
      var sy = (x + y) * HH - G.cam.y + v.ch / 2;
      return { x: rect.left + sx * v.scale, y: rect.top + sy * v.scale };
    },
    spawnMonster: function (defId, x, y) {
      var map = currentMap();
      var m = spawnMonster(map, defId, (x != null) ? { x: x, y: y } : { x: Math.round(G.player.x + 2), y: Math.round(G.player.y) });
      m.state = 'chase'; m.aggro = true; m.target = 'player'; m.spawnT = 0;
      if (m.def.boss) map.boss = m;
      return m;
    },
    killAllMonsters: function () { var map = currentMap(); for (var i = 0; i < map.monsters.length; i++) { var m = map.monsters[i]; if (m.alive) killMonster(map, m); } },
    clearDrops: function () { currentMap().drops.length = 0; },
    setLevel: function (lv) { G.state.level = lv; G.state.xp = 0; G.state.hp = maxHp(); G.markDirty(); },
    autoHunt: function (on) { if (G.state.autoHunt !== !!on) G.toggleAuto(); return G.state.autoHunt; },
    stats: function () { return { test: JSON.parse(JSON.stringify(G.test)), stats: G.state ? G.state.stats : null, mapId: G.state ? G.state.mapId : null, paused: G.paused, screen: G.screen }; },
    forceSave: function () { G.save(); },
    loadRaw: function () { try { return JSON.parse(localStorage.getItem(D.SAVE_KEY)); } catch (e) { return null; } },
    monsters: function () { return currentMap().monsters.filter(function (m) { return m.alive; }).map(function (m) { return { id: m.defId, hp: m.hp, maxHp: m.maxHp, x: m.x, y: m.y, boss: !!m.boss }; }); },
    drops: function () { return currentMap().drops.map(function (d) { return { type: d.type, id: d.id || d.defId, value: d.value, x: d.x, y: d.y }; }); }
  };
  BC.Game = G;
})();
