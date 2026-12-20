/* =========================================================================
 * Bloodline Chronicle — data.js
 * 100% original data tables (no lineage names / assets / sounds used)
 * ========================================================================= */
(function () {
  'use strict';
  var BC = (window.BC = window.BC || {});

  var HW = 48; // iso tile half width (projected px)
  var HH = 24; // iso tile half height
  var SAVE_KEY = 'bloodline_chronicle_save_v1';

  /* ----------------------------- classes ----------------------------- */
  var CLASSES = {
    warrior: {
      id: 'warrior', name: '기사', title: '강철의 수호자', weaponType: 'sword',
      hp: 240, hpPer: 28, atk: 20, atkPer: 2.6, def: 8, defPer: 1.0,
      range: 1.25, atkInt: 0.95, move: 3.15, crit: 0.10,
      skills: ['smash', 'ironwall'],
      desc: '가장 단단한 몸으로 적의 한가운데를 가른다. 강타로 적을 기절시키고 철벽으로 버텨낸다.',
      color: '#c83232', armor: '#7d8794', accent: '#e6b85c'
    },
    elf: {
      id: 'elf', name: '요정', title: '바람의 궁수', weaponType: 'bow',
      hp: 160, hpPer: 18, atk: 15, atkPer: 2.2, def: 4, defPer: 0.7,
      range: 6.8, atkInt: 0.55, move: 3.75, crit: 0.16,
      skills: ['pierce', 'windwalk'],
      desc: '빠른 연사와 긴 사거리의 활로 원거리에서 적을 몰아붙인다. 관통 사격과 바람 걸음으로 필드를 지배한다.',
      color: '#2f7d4f', armor: '#3f6b4c', accent: '#9fe6a8'
    },
    mage: {
      id: 'mage', name: '마법사', title: '원소의 현자', weaponType: 'staff',
      hp: 140, hpPer: 15, atk: 24, atkPer: 2.9, def: 3, defPer: 0.6,
      range: 5.6, atkInt: 1.0, move: 3.3, crit: 0.12,
      skills: ['fireburst', 'heal'],
      desc: '강력한 원소 마법으로 다수를 한 번에 불태운다. 화염 폭발과 자가 치유로 혼자서도 살아남는다.',
      color: '#4a3aa8', armor: '#3a2f7a', accent: '#8fd0ff'
    }
  };

  /* ----------------------------- skills ----------------------------- */
  var SKILLS = {
    smash: { id: 'smash', name: '강타', cd: 4.0, mult: 2.6, desc: '대상에게 260% 피해와 1.2초 기절', auto: 'attack' },
    ironwall: { id: 'ironwall', name: '철벽', cd: 18.0, desc: '5초간 방어력 2.5배 + 최대 체력 15% 회복', auto: 'lowHp' },
    pierce: { id: 'pierce', name: '관통 사격', cd: 5.0, mult: 1.7, desc: '최대 3명의 적에게 170% 관통 화살', auto: 'attack' },
    windwalk: { id: 'windwalk', name: '바람 걸음', cd: 16.0, desc: '5초간 이동속도 +40%', auto: 'chase' },
    fireburst: { id: 'fireburst', name: '화염 폭발', cd: 5.0, mult: 2.0, desc: '대상 주변 2.2타일 폭발, 200% 피해', auto: 'attack' },
    heal: { id: 'heal', name: '치유', cd: 12.0, desc: '최대 체력의 35% 즉시 회복', auto: 'lowHp' }
  };

  /* ----------------------------- equipment ----------------------------- */
  var GRADE_NAMES = { common: '일반', rare: '희귀', epic: '영웅' };

  // weapon: base ATK; every +1 = +2 ATK, plus awakening bonus from +7
  var WEAPON_AWAKE = [0, 0, 0, 0, 0, 0, 0, 2, 5, 9, 14];
  var ARMOR_AWAKE = [0, 0, 0, 0, 0, 0, 0, 1, 2, 4, 6];

  var WEAPONS = {
    sword_0: { id: 'sword_0', kind: 'weapon', cls: 'warrior', name: '낡은 철검', base: 6, grade: 'common', style: 'sword' },
    sword_1: { id: 'sword_1', kind: 'weapon', cls: 'warrior', name: '기사단 장검', base: 13, grade: 'rare', style: 'sword' },
    sword_2: { id: 'sword_2', kind: 'weapon', cls: 'warrior', name: '혈맹의 대검', base: 22, grade: 'epic', style: 'sword' },
    bow_0: { id: 'bow_0', kind: 'weapon', cls: 'elf', name: '사냥꾼의 단궁', base: 5, grade: 'common', style: 'bow' },
    bow_1: { id: 'bow_1', kind: 'weapon', cls: 'elf', name: '정령의 장궁', base: 11, grade: 'rare', style: 'bow' },
    bow_2: { id: 'bow_2', kind: 'weapon', cls: 'elf', name: '폭풍의 시위', base: 19, grade: 'epic', style: 'bow' },
    staff_0: { id: 'staff_0', kind: 'weapon', cls: 'mage', name: '견습 지팡이', base: 6, grade: 'common', style: 'staff' },
    staff_1: { id: 'staff_1', kind: 'weapon', cls: 'mage', name: '원소의 홀', base: 12, grade: 'rare', style: 'staff' },
    staff_2: { id: 'staff_2', kind: 'weapon', cls: 'mage', name: '현자의 수정 지팡이', base: 21, grade: 'epic', style: 'staff' }
  };
  var ARMORS = {
    armor_0: { id: 'armor_0', kind: 'armor', name: '가죽 갑옷', base: 4, grade: 'common' },
    armor_1: { id: 'armor_1', kind: 'armor', name: '사슬 갑옷', base: 8, grade: 'rare' },
    armor_2: { id: 'armor_2', kind: 'armor', name: '미스릴 판금 갑옷', base: 14, grade: 'epic' }
  };
  var EQUIP = {};
  Object.keys(WEAPONS).forEach(function (k) { EQUIP[k] = WEAPONS[k]; });
  Object.keys(ARMORS).forEach(function (k) { EQUIP[k] = ARMORS[k]; });

  var STARTER_WEAPON = { warrior: 'sword_0', elf: 'bow_0', mage: 'staff_0' };

  function weaponAtk(defId, enh) {
    var d = EQUIP[defId]; if (!d) return 0;
    enh = Math.max(0, Math.min(10, enh | 0));
    return d.base + enh * 2 + (WEAPON_AWAKE[enh] || 0);
  }
  function armorDef(defId, enh) {
    var d = EQUIP[defId]; if (!d) return 0;
    enh = Math.max(0, Math.min(10, enh | 0));
    return d.base + enh + (ARMOR_AWAKE[enh] || 0);
  }
  function equipName(defId, enh) {
    var d = EQUIP[defId]; if (!d) return '???';
    return d.name + ' +' + (enh | 0);
  }
  function isAwakened(enh) { return enh >= 7; }

  /* ----------------------------- consumables / shop ----------------------------- */
  var CONSUMABLES = {
    potion_s: { id: 'potion_s', name: '체력 회복제 (소)', short: '회복제', desc: '체력을 120 회복', heal: 120, price: 120, kind: 'potion' },
    potion_m: { id: 'potion_m', name: '체력 회복제 (중)', short: '회복제', desc: '체력을 300 회복', heal: 300, price: 300, kind: 'potion' },
    potion_l: { id: 'potion_l', name: '체력 회복제 (대)', short: '회복제', desc: '최대 체력의 40% 회복', healPct: 0.40, price: 600, kind: 'potion' },
    scroll_w: { id: 'scroll_w', name: '무기 강화 주문서', desc: '+6까지 안전 강화 · +7부터 실패 시 파괴', price: 700, kind: 'scroll' },
    scroll_a: { id: 'scroll_a', name: '방어구 강화 주문서', desc: '+6까지 안전 강화 · +7부터 실패 시 파괴', price: 700, kind: 'scroll' },
    scroll_b: { id: 'scroll_b', name: '축복받은 주문서', desc: '+1~+3 강화 · +7 이상 도전 실패 시에도 장비 보존', price: 4500, kind: 'scroll' }
  };
  var SHOP_GROCER = ['potion_s', 'potion_m', 'potion_l'];
  var SHOP_SCROLL = ['scroll_w', 'scroll_a', 'scroll_b'];

  /* ----------------------------- enhancement rules ----------------------------- */
  var ENHANCE = {
    max: 10,
    safeMax: 6, // +6 까지 안전 (0→6)
    normalRates: { 7: 0.50, 8: 0.40, 9: 0.30, 10: 0.20 }, // key = 도전 후 단계
    blessedTopRate: 0.70, // +6 이상에서 축복 주문서 성공 확률
    blessedAmount: [0.60, 0.30, 0.10], // +1, +2, +3
    blessedDestroy: false
  };
  function normalSuccessRate(cur, target) {
    if (target <= ENHANCE.safeMax) return 1.0;
    return ENHANCE.normalRates[target] || 0;
  }

  /* ----------------------------- monsters ----------------------------- */
  /* kind: beast | goblin | skeleton | lord | shaman | archer */
  var MONSTERS = {
    wild_dog: { id: 'wild_dog', name: '들개', lv: 1, hp: 42, atk: 6, def: 0, spd: 2.3, range: 1.05, aggro: 4.0, atkInt: 1.3, xp: 12, gold: [16, 38], kind: 'beast', col: '#8a6b4a', col2: '#5e4630', respawn: 8, scale: 0.9, drop: { potion: 0.10, scroll: 0.035, blessed: 0.0, equip: { p: 0.03, grades: ['common'] } } },
    meadow_wolf: { id: 'meadow_wolf', name: '초원 늑대', lv: 3, hp: 88, atk: 10, def: 2, spd: 2.9, range: 1.1, aggro: 4.6, atkInt: 1.2, xp: 26, gold: [34, 72], kind: 'beast', col: '#7c8794', col2: '#4c5561', respawn: 10, scale: 1.0, drop: { potion: 0.14, scroll: 0.05, blessed: 0.002, equip: { p: 0.05, grades: ['common'] } } },
    boar: { id: 'boar', name: '야생 멧돼지', lv: 4, hp: 140, atk: 13, def: 4, spd: 2.2, range: 1.15, aggro: 4.0, atkInt: 1.5, xp: 40, gold: [50, 96], kind: 'beast', col: '#6b4a36', col2: '#3d2a1f', respawn: 11, scale: 1.15, drop: { potion: 0.16, scroll: 0.06, blessed: 0.003, equip: { p: 0.06, grades: ['common', 'rare'] } } },

    goblin_scout: { id: 'goblin_scout', name: '고블린 척후병', lv: 6, hp: 190, atk: 17, def: 5, spd: 3.0, range: 1.1, aggro: 4.8, atkInt: 1.15, xp: 70, gold: [80, 150], kind: 'goblin', col: '#5d8a3a', col2: '#3c5c25', respawn: 10, scale: 0.95, drop: { potion: 0.18, scroll: 0.075, blessed: 0.006, equip: { p: 0.08, grades: ['common', 'rare'] } } },
    goblin_warrior: { id: 'goblin_warrior', name: '고블린 전사', lv: 8, hp: 320, atk: 24, def: 8, spd: 2.7, range: 1.2, aggro: 4.8, atkInt: 1.35, xp: 112, gold: [110, 210], kind: 'goblin', col: '#4f7a34', col2: '#7a2a24', respawn: 12, scale: 1.1, drop: { potion: 0.20, scroll: 0.09, blessed: 0.01, equip: { p: 0.10, grades: ['common', 'rare', 'rare'] } } },
    goblin_shaman: { id: 'goblin_shaman', name: '고블린 주술사', lv: 9, hp: 230, atk: 28, def: 5, spd: 2.5, range: 5.0, aggro: 5.2, atkInt: 1.8, xp: 132, gold: [130, 240], kind: 'shaman', col: '#4d6e8a', col2: '#6b3f9e', respawn: 13, scale: 1.0, ranged: true, drop: { potion: 0.20, scroll: 0.12, blessed: 0.02, equip: { p: 0.10, grades: ['rare'] } } },
    goblin_chief: { id: 'goblin_chief', name: '고블린 족장', lv: 12, hp: 2100, atk: 40, def: 12, spd: 2.6, range: 1.6, aggro: 7.0, atkInt: 1.5, xp: 850, gold: [900, 1500], kind: 'goblin', col: '#3f7a2c', col2: '#b0301f', respawn: 150, scale: 1.85, boss: true, drop: { potion: 1.0, scroll: 1.0, scrollN: 2, blessed: 0.55, equip: { p: 1.0, grades: ['rare', 'rare', 'epic'] } } },

    skeleton_soldier: { id: 'skeleton_soldier', name: '해골 병사', lv: 11, hp: 440, atk: 31, def: 12, spd: 2.7, range: 1.2, aggro: 4.8, atkInt: 1.25, xp: 190, gold: [150, 290], kind: 'skeleton', col: '#d8d3c4', col2: '#8a8472', respawn: 11, scale: 1.05, drop: { potion: 0.22, scroll: 0.11, blessed: 0.015, equip: { p: 0.11, grades: ['rare', 'rare', 'epic'] } } },
    skeleton_archer: { id: 'skeleton_archer', name: '해골 궁수', lv: 13, hp: 340, atk: 36, def: 9, spd: 2.8, range: 6.0, aggro: 5.6, atkInt: 1.6, xp: 230, gold: [190, 330], kind: 'archer', col: '#cfc9b8', col2: '#5a6b7a', respawn: 12, scale: 1.0, ranged: true, drop: { potion: 0.22, scroll: 0.12, blessed: 0.02, equip: { p: 0.11, grades: ['rare', 'epic'] } } },
    skeleton_mage: { id: 'skeleton_mage', name: '해골 마법사', lv: 15, hp: 400, atk: 44, def: 11, spd: 2.5, range: 5.5, aggro: 5.8, atkInt: 1.9, xp: 300, gold: [230, 420], kind: 'shaman', col: '#4a3f6b', col2: '#8fd0ff', respawn: 13, scale: 1.05, ranged: true, drop: { potion: 0.24, scroll: 0.14, blessed: 0.03, equip: { p: 0.12, grades: ['rare', 'epic'] } } },
    skeleton_lord: { id: 'skeleton_lord', name: '해골 대군주', lv: 20, hp: 5600, atk: 64, def: 20, spd: 2.5, range: 1.7, aggro: 8.0, atkInt: 1.5, xp: 2600, gold: [3000, 5000], kind: 'lord', col: '#e2dcc8', col2: '#c72e2e', respawn: 180, scale: 2.1, boss: true, drop: { potion: 1.0, scroll: 1.0, scrollN: 3, blessed: 1.0, equip: { p: 1.0, grades: ['epic', 'epic', 'epic'] } } }
  };

  /* ----------------------------- polymorph cards ----------------------------- */
  /* grade: common | rare | epic | legend */
  var CARDS = {
    red_infantry: { id: 'red_infantry', name: '붉은 보병', grade: 'common', atkSpd: 0.06, move: 0.06, dur: 480, c1: '#b6382f', c2: '#e6b85c', aura: '#ff8a5e' },
    forest_ranger: { id: 'forest_ranger', name: '숲의 추적자', grade: 'common', atkSpd: 0.08, move: 0.05, dur: 480, c1: '#2f7d4f', c2: '#cfe8a8', aura: '#8fe6a0' },
    blue_knight: { id: 'blue_knight', name: '푸른 기사단원', grade: 'rare', atkSpd: 0.12, move: 0.10, dur: 600, c1: '#2f5fa8', c2: '#cfe4ff', aura: '#6fb4ff' },
    shadow_panther: { id: 'shadow_panther', name: '그림자 표범', grade: 'rare', atkSpd: 0.10, move: 0.18, dur: 600, c1: '#2b2438', c2: '#9a7cff', aura: '#9a7cff' },
    flame_knight: { id: 'flame_knight', name: '화염 기사', grade: 'epic', atkSpd: 0.20, move: 0.15, atkPct: 0.10, dur: 720, c1: '#8a2a12', c2: '#ffb03a', aura: '#ff7a2a' },
    frost_oracle: { id: 'frost_oracle', name: '서리 예언자', grade: 'epic', atkSpd: 0.18, move: 0.12, atkPct: 0.12, dur: 720, c1: '#1f4a6b', c2: '#a8e6ff', aura: '#7fe0ff' },
    dragonblood: { id: 'dragonblood', name: '고룡 혈족', grade: 'legend', atkSpd: 0.35, move: 0.25, atkPct: 0.18, crit: 0.10, dur: 900, c1: '#5a1208', c2: '#ffcf4a', aura: '#ff9a2e' },
    dark_lord: { id: 'dark_lord', name: '어둠의 군주', grade: 'legend', atkSpd: 0.30, move: 0.30, atkPct: 0.15, crit: 0.08, dur: 900, c1: '#1a1030', c2: '#c27bff', aura: '#b04dff' }
  };
  var CARD_GRADE_NAMES = { common: '일반', rare: '희귀', epic: '영웅', legend: '전설' };
  var GACHA = {
    cost1: 3000, cost11: 27000,
    rates: { common: 0.55, rare: 0.30, epic: 0.12, legend: 0.03 },
    dupExtendSec: 120
  };

  /* ----------------------------- maps ----------------------------- */
  var MAPS = {
    town: { id: 'town', name: '여명의 성채', sub: 'SAFE ZONE · 안전 마을', theme: 'town', safe: true, w: 26, h: 24, seed: 7, spawn: { x: 12.5, y: 16.5 }, req: 0, desc: '성채의 불빛이 어둠을 막아선 안전 구역. 머무는 동안 체력이 빠르게 회복된다.', monsters: {}, boss: null },
    field1: { id: 'field1', name: '초보 들판', sub: 'LV.1+ · 초원 지대', theme: 'grass', safe: false, w: 38, h: 34, seed: 21, spawn: { x: 19, y: 30 }, req: 1, desc: '어둠이 옅게 내려앉은 초원. 들개와 초원 늑대, 야생 멧돼지가 배회한다.', monsters: { wild_dog: 7, meadow_wolf: 5, boar: 4 }, boss: null },
    field2: { id: 'field2', name: '고블린 폐허', sub: 'LV.5+ · 몰락한 성채터', theme: 'ruins', safe: false, w: 40, h: 36, seed: 37, spawn: { x: 20, y: 32 }, req: 5, desc: '무너진 성벽 사이로 고블린 무리가 웅거한다. 폐허 깊은 곳에는 족장이 포효한다.', monsters: { goblin_scout: 6, goblin_warrior: 5, goblin_shaman: 3 }, boss: { mob: 'goblin_chief', at: { x: 20, y: 8 } } },
    field3: { id: 'field3', name: '해골 던전', sub: 'LV.10+ · 지하 묘역', theme: 'dungeon', safe: false, w: 38, h: 34, seed: 53, spawn: { x: 19, y: 30 }, req: 10, desc: '푸른 안개가 도는 지하 묘역. 해골 병사들이 끝없이 깨어나며, 최심부에 해골 대군주가 군림한다.', monsters: { skeleton_soldier: 6, skeleton_archer: 4, skeleton_mage: 3 }, boss: { mob: 'skeleton_lord', at: { x: 19, y: 8 } } }
  };
  var MAP_ORDER = ['town', 'field1', 'field2', 'field3'];

  /* ----------------------------- utils ----------------------------- */
  function xpNext(level) { return Math.round(70 * Math.pow(level, 1.38)); }
  function fmt(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function mmss(sec) {
    sec = Math.max(0, Math.floor(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  BC.DATA = {
    HW: HW, HH: HH, SAVE_KEY: SAVE_KEY,
    CLASSES: CLASSES, SKILLS: SKILLS,
    WEAPONS: WEAPONS, ARMORS: ARMORS, EQUIP: EQUIP, GRADE_NAMES: GRADE_NAMES,
    WEAPON_AWAKE: WEAPON_AWAKE, ARMOR_AWAKE: ARMOR_AWAKE,
    STARTER_WEAPON: STARTER_WEAPON,
    weaponAtk: weaponAtk, armorDef: armorDef, equipName: equipName, isAwakened: isAwakened,
    CONSUMABLES: CONSUMABLES, SHOP_GROCER: SHOP_GROCER, SHOP_SCROLL: SHOP_SCROLL,
    ENHANCE: ENHANCE, normalSuccessRate: normalSuccessRate,
    MONSTERS: MONSTERS, CARDS: CARDS, CARD_GRADE_NAMES: CARD_GRADE_NAMES, GACHA: GACHA,
    MAPS: MAPS, MAP_ORDER: MAP_ORDER,
    xpNext: xpNext, fmt: fmt, mmss: mmss
  };
})();
