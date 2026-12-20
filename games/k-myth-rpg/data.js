/* =====================================================================
   K-신화 판타지극 : 천부인 RPG — 게임 데이터
   100% 자체 제작 오리지널 IP (K-삼국시대 판타지 + 자체 콜라보)
   ===================================================================== */
'use strict';

/* ---------- 5단계 등급 ---------- */
const GRADES = [
  { n: 0, name: '무명', tier: '일반', color: '#9aa7b8', glow: 'rgba(154,167,184,.45)' },
  { n: 1, name: '명품', tier: '희귀', color: '#4db8ff', glow: 'rgba(77,184,255,.55)' },
  { n: 2, name: '보구', tier: '영웅', color: '#b07cff', glow: 'rgba(176,124,255,.6)' },
  { n: 3, name: '영기', tier: '전설', color: '#ffb347', glow: 'rgba(255,179,71,.65)' },
  { n: 4, name: '신기', tier: '신화', color: '#ff5d73', glow: 'rgba(255,93,115,.7)' }
];

/* 5종 뽑기 공통 확률 (낮은 등급이 흔하고 최상급은 희귀) */
const GACHA_RATES = [0.45, 0.30, 0.15, 0.085, 0.015];
const GACHA_COLLAB_SHARE = 0.70; // 신기(신화) 등급 중 콜라보 비중
const PULL_COST_1 = 100;
const PULL_COST_10 = 900;

/* ---------- 무공 7경지 × 9층(1층~9층) — 9층 도달 시 돌파단(승급환)으로 다음 경지 돌파 ---------- */
const REALMS = [
  { name: '삼류', han: '三流', cap: 9, floors: 9, mult: 1.00, desc: '무림 입문 · 첫 발걸음', bonus: '기본 능력' },
  { name: '이류', han: '二流', cap: 18, floors: 9, mult: 1.22, desc: '초식이 몸에 밴다', bonus: '공격 +10%' },
  { name: '일류', han: '一流', cap: 27, floors: 9, mult: 1.48, desc: '강호에 이름이 알려지다', bonus: '방어 +20%' },
  { name: '절정', han: '絶頂', cap: 36, floors: 9, mult: 1.78, desc: '검기(劍氣)가 뻗는다', bonus: '속도 +20%' },
  { name: '초절정', han: '超絶頂', cap: 45, floors: 9, mult: 2.12, desc: '일당천의 경지', bonus: '신수 게이지 획득 +25%' },
  { name: '화경', han: '化境', cap: 54, floors: 9, mult: 2.55, desc: '무아지경 · 만물을 꿰뚫는다', bonus: '전 스탯 +10%' },
  { name: '현경', han: '玄境', cap: 63, floors: 9, mult: 3.10, desc: '천부인을 깨우는 최종 초월', bonus: '치명타 +15%, 스킬 위력 +15%' }
];
/* 경지 내부 층(1~9층) */
function realmFloorOf(lv, realm) { const base = (REALMS[realm] ? REALMS[realm].cap - 9 : 0); return Math.max(1, Math.min(9, lv - base)); }

/* 경지 돌파단(승급환) 6종 (realm r → r+1) — 상점 구매 + 돌파 퀘스트 확률 드롭 */
const PILLS = [
  { id: 'pill_0', name: '이류 돌파단', han: '開脈丸', desc: '삼류 → 이류 돌파', price: 600, icon: '💠' },
  { id: 'pill_1', name: '일류 돌파단', han: '金剛丸', desc: '이류 → 일류 돌파', price: 2000, icon: '💠' },
  { id: 'pill_2', name: '절정 돌파단', han: '玄境丸', desc: '일류 → 절정 돌파', price: 6000, icon: '💠' },
  { id: 'pill_3', name: '초절정 돌파단', han: '太白丸', desc: '절정 → 초절정 돌파', price: 15000, icon: '💠' },
  { id: 'pill_4', name: '화경 돌파단', han: '天符昇級丸', desc: '초절정 → 화경 돌파', price: 35000, icon: '💠' },
  { id: 'pill_5', name: '현경 돌파단', han: '桓雄大覺丸', desc: '화경 → 현경 돌파', price: 80000, icon: '💠' }
];

/* ---------- 치료약 5등급 ---------- */
const POTIONS = [
  { id: 'potion_0', name: '생기환', grade: 0, heal: 0.30, target: 'one', desc: '아군 1명 HP 30% 회복', price: 150 },
  { id: 'potion_1', name: '회춘환', grade: 1, heal: 0.45, target: 'one', desc: '아군 1명 HP 45% 회복', price: 400 },
  { id: 'potion_2', name: '속골환', grade: 2, heal: 0.60, target: 'one', cleanse: true, desc: '아군 1명 HP 60% 회복 + 약화 1개 해제', price: 900 },
  { id: 'potion_3', name: '불사환', grade: 3, heal: 0.85, target: 'one', desc: '아군 1명 HP 85% 회복', price: 2000 },
  { id: 'potion_4', name: '신명단', grade: 4, heal: 0.70, target: 'all', cleanse: true, desc: '아군 전체 HP 70% 회복 + 약화 해제', price: 5000 }
];

/* ---------- 신비환 5등급 (영구 능력치 상승) ---------- */
const SINBI = [
  { id: 'sinbi_0', name: '청환', grade: 0, bonus: { hp: 12 }, desc: '복용 시 영구히 생명력 +12', price: 200 },
  { id: 'sinbi_1', name: '백환', grade: 1, bonus: { atk: 2 }, desc: '복용 시 영구히 공격 +2', price: 500 },
  { id: 'sinbi_2', name: '적환', grade: 2, bonus: { def: 2 }, desc: '복용 시 영구히 방어 +2', price: 1000 },
  { id: 'sinbi_3', name: '금환', grade: 3, bonus: { spd: 1 }, desc: '복용 시 영구히 속도 +1', price: 2500 },
  { id: 'sinbi_4', name: '천부환', grade: 4, bonus: { hp: 30, atk: 4, def: 3, spd: 2 }, desc: '복용 시 영구히 생명력 +30, 공격 +4, 방어 +3, 속도 +2', price: 8000 }
];

/* ---------- 장비 3슬롯 (무기 / 방어구 / 장신구) · 각 5등급 ---------- */
const EQUIP_ITEMS = [
  /* 무기 — 공격 중심 */
  { id: 'w0a', slot: 'weapon', grade: 0, name: '낡은 철검', stats: { atk: 7 }, desc: '고구려 병졸이 쓰던 철검' },
  { id: 'w0b', slot: 'weapon', grade: 0, name: '거친 사냥궁', stats: { atk: 6, spd: 1 }, desc: '산에서 주운 투박한 활' },
  { id: 'w0c', slot: 'weapon', grade: 0, name: '녹슨 철퇴', stats: { atk: 8 }, desc: '무거운 것만은 확실한 철퇴' },
  { id: 'w1a', slot: 'weapon', grade: 1, name: '단단한 환두대도', stats: { atk: 13, def: 2 }, desc: '고리가 달린 명품 백제 검' },
  { id: 'w1b', slot: 'weapon', grade: 1, name: '백제 강궁', stats: { atk: 12, spd: 2 }, desc: '시위가 단단한 명궁' },
  { id: 'w1c', slot: 'weapon', grade: 1, name: '정련 철퇴', stats: { atk: 14, def: 2 }, desc: '불에 잘 단련한 철퇴' },
  { id: 'w2a', slot: 'weapon', grade: 2, name: '환두대도 · 용문', stats: { atk: 22, spd: 2 }, desc: '용 문양이 새겨진 보구' },
  { id: 'w2b', slot: 'weapon', grade: 2, name: '백아궁', stats: { atk: 20, spd: 4, crit: 5 }, desc: '백제 진씨의 가보 각궁' },
  { id: 'w2c', slot: 'weapon', grade: 2, name: '울림퇴', stats: { atk: 23, def: 3 }, desc: '땅을 울리는 보구 철퇴' },
  { id: 'w3a', slot: 'weapon', grade: 3, name: '칠지도', stats: { atk: 33, def: 4, mp: 10 }, desc: '일곱 갈래 별자리를 새긴 영기' },
  { id: 'w3b', slot: 'weapon', grade: 3, name: '태백신궁', stats: { atk: 30, spd: 6, crit: 8 }, desc: '태백의 바람을 쏘는 영기 활' },
  { id: 'w3c', slot: 'weapon', grade: 3, name: '칠성 울림퇴', stats: { atk: 35, def: 5 }, desc: '북두칠성을 떨구는 영기 철퇴' },
  { id: 'w4a', slot: 'weapon', grade: 4, name: '고려 황제검', stats: { atk: 50, crit: 12 }, desc: '금빛 불꽃을 두른 신화의 검' },
  { id: 'w4b', slot: 'weapon', grade: 4, name: '삼족오 신궁', stats: { atk: 45, spd: 9, crit: 15 }, desc: '태양의 화살을 쏘는 신기' },
  { id: 'w4c', slot: 'weapon', grade: 4, name: '천공 붕철퇴', stats: { atk: 54, def: 8 }, desc: '하늘을 부수는 신기 철퇴' },

  /* 방어구 — 방어·생명력 중심 */
  { id: 'a0a', slot: 'armor', grade: 0, name: '가죽 갑옷', stats: { def: 4, hp: 20 }, desc: '무두질한 가죽 갑옷' },
  { id: 'a0b', slot: 'armor', grade: 0, name: '무명 도포', stats: { def: 3, hp: 25 }, desc: '이름 없는 이가 입던 도포' },
  { id: 'a0c', slot: 'armor', grade: 0, name: '베갑', stats: { def: 5, hp: 10 }, desc: '삼베를 겹쳐 꿰맨 갑옷' },
  { id: 'a1a', slot: 'armor', grade: 1, name: '쇠가죽 갑옷', stats: { def: 7, hp: 40 }, desc: '쇠가죽을 덧댄 명품 갑옷' },
  { id: 'a1b', slot: 'armor', grade: 1, name: '명주 전복', stats: { def: 6, hp: 50, mp: 5 }, desc: '명주실로 지은 전복' },
  { id: 'a1c', slot: 'armor', grade: 1, name: '철편 갑옷', stats: { def: 8, hp: 35 }, desc: '철편을 엮은 명품 갑옷' },
  { id: 'a2a', slot: 'armor', grade: 2, name: '흑철 찰갑', stats: { def: 12, hp: 75 }, desc: '흑철 비늘을 엮은 보구 찰갑' },
  { id: 'a2b', slot: 'armor', grade: 2, name: '은실 학 도포', stats: { def: 10, hp: 80, mp: 10 }, desc: '은실로 학을 수놓은 보구 도포' },
  { id: 'a2c', slot: 'armor', grade: 2, name: '백제 옥갑', stats: { def: 13, hp: 65 }, desc: '옥을 박은 백제의 보구 갑옷' },
  { id: 'a3a', slot: 'armor', grade: 3, name: '금실 도포', stats: { def: 18, hp: 120, mp: 15 }, desc: '금실로 구름을 수놓은 영기 도포' },
  { id: 'a3b', slot: 'armor', grade: 3, name: '용린 찰갑', stats: { def: 21, hp: 105 }, desc: '용 비늘을 닮은 영기 찰갑' },
  { id: 'a3c', slot: 'armor', grade: 3, name: '천마 갑주', stats: { def: 19, hp: 130, spd: 3 }, desc: '하늘을 나는 말의 갑주' },
  { id: 'a4a', slot: 'armor', grade: 4, name: '천부인 갑주', stats: { def: 30, hp: 210 }, desc: '천부인의 힘이 깃든 신기 갑주' },
  { id: 'a4b', slot: 'armor', grade: 4, name: '황금 운룡갑', stats: { def: 33, hp: 180 }, desc: '황금 용이 감싸는 신기 갑옷' },
  { id: 'a4c', slot: 'armor', grade: 4, name: '환웅 성갑', stats: { def: 28, hp: 230, mp: 20 }, desc: '환웅이 입었다는 성스러운 갑주' },

  /* 장신구 — 속도·기력·치명 등 */
  { id: 'c0a', slot: 'acc', grade: 0, name: '청동 방울', stats: { mp: 8 }, desc: '미르의 굿판에서 쓰던 작은 방울' },
  { id: 'c0b', slot: 'acc', grade: 0, name: '무명 팔찌', stats: { atk: 2 }, desc: '이름 없는 장인의 팔찌' },
  { id: 'c0c', slot: 'acc', grade: 0, name: '베 매듭', stats: { hp: 15 }, desc: '행운을 비는 삼베 매듭' },
  { id: 'c1a', slot: 'acc', grade: 1, name: '백제 옥패', stats: { spd: 3, hp: 20 }, desc: '허리춤에 차는 백제 옥패' },
  { id: 'c1b', slot: 'acc', grade: 1, name: '청동 반지', stats: { atk: 4 }, desc: '청동을 두드려 만든 반지' },
  { id: 'c1c', slot: 'acc', grade: 1, name: '은실 노리개', stats: { mp: 12, def: 2 }, desc: '은실로 엮은 노리개' },
  { id: 'c2a', slot: 'acc', grade: 2, name: '신수 팔찌', stats: { atk: 8, def: 4 }, desc: '신수의 기운이 감도는 팔찌' },
  { id: 'c2b', slot: 'acc', grade: 2, name: '다뉴세문경 파편', stats: { def: 7, hp: 40 }, desc: '청동 거울의 파편을 품은 보구' },
  { id: 'c2c', slot: 'acc', grade: 2, name: '팔주령', stats: { spd: 6, mp: 15 }, desc: '여덟 방향으로 울리는 청동 방울' },
  { id: 'c3a', slot: 'acc', grade: 3, name: '천부인 부적', stats: { atk: 14, def: 8, spd: 4 }, desc: '천부인의 문양을 새긴 영기 부적' },
  { id: 'c3b', slot: 'acc', grade: 3, name: '금강 반지', stats: { def: 12, hp: 70, crit: 6 }, desc: '금강불괴의 기운이 담긴 반지' },
  { id: 'c3c', slot: 'acc', grade: 3, name: '주작 깃장식', stats: { atk: 12, spd: 7, crit: 8 }, desc: '주작의 깃을 물들인 영기 장식' },
  { id: 'c4a', slot: 'acc', grade: 4, name: '천부인 인장', stats: { atk: 22, def: 14, spd: 6 }, desc: '천부인의 주인임을 증명하는 신기' },
  { id: 'c4b', slot: 'acc', grade: 4, name: '환웅의 옥패', stats: { hp: 120, mp: 25, spd: 8 }, desc: '환웅이 남긴 옥패' },
  { id: 'c4c', slot: 'acc', grade: 4, name: '삼족오 깃장식', stats: { atk: 20, spd: 10, crit: 12 }, desc: '태양의 깃을 담은 신기 장식' }
];

const SLOT_NAMES = { weapon: '무기', armor: '방어구', acc: '장신구' };

/* ---------- 캐릭터 25인 (오리지널 19 + 자체 콜라보 6) ---------- */
const CHARS = {
  /* 주인공 남매 */
  eulsol: {
    id: 'eulsol', sprite: 'assets/img/sprites/s_p_eulsol.webp', name: '을솔', title: '천부인 각성자', grade: 4, role: '근접 딜러', img: 'assets/img/char_eulsol.webp', starter: true,
    base: { hp: 150, atk: 32, def: 11, spd: 12, mp: 60 },
    passive: { name: '만배반환', key: 'reflect15', desc: '피격 시 받은 피해의 15%를 적에게 돌려준다.' },
    skills: [
      { name: '천부인 일격', cost: 15, power: 1.9, target: 'one', desc: '적 하나에게 공격력 190% 피해', fx: 'slash' },
      { name: '고려황제검 · 불꽃 참격', cost: 34, power: 2.1, target: 'all', desc: '전체 적에게 210% 불꽃 피해', fx: 'fire', book: true }
    ]
  },
  danbi: {
    id: 'danbi', sprite: 'assets/img/sprites/s_p_danbi.webp', name: '단비', title: '예언의 계승자', grade: 4, role: '지원 · 결계', img: 'assets/img/char_danbi.webp', starter: true,
    base: { hp: 120, atk: 24, def: 10, spd: 14, mp: 70 },
    passive: { name: '절대 방어', key: 'cheatDeath', desc: '전투당 1회, 쓰러지는 공격을 HP 1로 버티고 결계를 두른다.' },
    skills: [
      { name: '예언 · 검은 물', cost: 16, power: 1.5, target: 'one', debuff: { stat: 'spd', val: -20, turns: 2 }, desc: '적 하나에게 150% 피해 + 속도 -20%(2턴)', fx: 'water' },
      { name: '천부인 결계', cost: 30, power: 0, target: 'ally', shieldPct: 18, healPct: 12, desc: '아군 전체 결계(최대HP 18%) + HP 12% 회복', fx: 'shield', book: true }
    ]
  },
  /* 조연 · 명장 */
  noel: {
    id: 'noel', sprite: 'assets/img/sprites/s_p_noel.webp', name: '진노을', title: '백제의 각궁', grade: 3, role: '원거리 딜러', img: 'assets/img/char_noel.webp', starter: true,
    base: { hp: 115, atk: 34, def: 8, spd: 15, mp: 55 },
    passive: { name: '명사수', key: 'crit20', desc: '치명타 확률 +20%' },
    skills: [
      { name: '백아 관통궁', cost: 15, power: 2.0, target: 'one', ignoreDef: 40, desc: '적 하나에게 200% 피해 (방어 40% 무시)', fx: 'arrow' },
      { name: '달빛 연사', cost: 32, power: 1.3, target: 'random', hits: 3, desc: '무작위 적에게 130% 피해 ×3', fx: 'arrow', book: true }
    ]
  },
  ureuk: {
    id: 'ureuk', sprite: 'assets/img/sprites/s_p_ureuk.webp', name: '우륵', title: '가야의 음공 대가', grade: 2, role: '서포터', img: 'assets/img/char_ureuk.webp', starter: true,
    base: { hp: 110, atk: 26, def: 8, spd: 13, mp: 75 },
    passive: { name: '음공의 울림', key: 'mpRegen3', desc: '매 턴 시작 시 아군 전체 기력 +3' },
    skills: [
      { name: '청풍곡', cost: 20, power: 0, target: 'ally', buff: { stat: 'atk', val: 25, turns: 3 }, mpRestore: 10, desc: '아군 전체 공격 +25%(3턴) + 기력 +10', fx: 'music' },
      { name: '12현 진혼곡', cost: 36, power: 1.95, target: 'all', stun: 25, desc: '전체 적에게 195% 피해 + 25% 확률 기절', fx: 'music', book: true }
    ]
  },
  heukchi: {
    id: 'heukchi', sprite: 'assets/img/sprites/s_p_heukchi.webp', name: '흑치', title: '거울회의 배신자', grade: 3, role: '암살 · 검', img: 'assets/img/char_heukchi.webp',
    base: { hp: 125, atk: 35, def: 9, spd: 14, mp: 55 },
    passive: { name: '처형인', key: 'execute25', desc: 'HP 30% 이하의 적에게 주는 피해 +25%' },
    skills: [
      { name: '거울검 · 참영', cost: 16, power: 2.05, target: 'one', desc: '적 하나에게 205% 피해', fx: 'dark' },
      { name: '흑철 연참', cost: 34, power: 1.65, target: 'all', burn: 2, desc: '전체 적에게 165% 피해 + 화상 2턴', fx: 'dark', book: true }
    ]
  },
  manchun: {
    id: 'manchun', sprite: 'assets/img/sprites/s_p_manchun.webp', name: '만춘', title: '거친 거울', grade: 2, role: '중병 탱커', img: 'assets/img/char_manchun.webp',
    base: { hp: 170, atk: 30, def: 16, spd: 9, mp: 50 },
    passive: { name: '철벽', key: 'def20', desc: '방어 +20%' },
    skills: [
      { name: '울림퇴', cost: 18, power: 1.75, target: 'one', debuff: { stat: 'def', val: -20, turns: 2 }, desc: '적 하나에게 175% 피해 + 방어 -20%(2턴)', fx: 'earth' },
      { name: '천공 붕철퇴', cost: 35, power: 2.8, target: 'one', stun: 35, desc: '적 하나에게 280% 피해 + 35% 확률 기절', fx: 'earth', book: true }
    ]
  },
  gyebaek: {
    id: 'gyebaek', sprite: 'assets/img/sprites/s_p_gyebaek.webp', name: '계백', title: '백제의 결사대장', grade: 3, role: '근접 딜러', img: 'assets/img/char_gyebaek.webp',
    base: { hp: 140, atk: 34, def: 12, spd: 12, mp: 55 },
    passive: { name: '결사', key: 'frenzy20', desc: 'HP 50% 이하일 때 공격 +20%' },
    skills: [
      { name: '황산벌 일섬', cost: 17, power: 2.15, target: 'one', desc: '적 하나에게 215% 피해', fx: 'slash' },
      { name: '결사대 돌격', cost: 34, power: 1.75, target: 'all', buff: { stat: 'atk', val: 15, turns: 2 }, desc: '전체 적에게 175% 피해 + 아군 공격 +15%(2턴)', fx: 'fire', book: true }
    ]
  },
  eulji: {
    id: 'eulji', sprite: 'assets/img/sprites/s_p_eulji.webp', name: '을지문덕', title: '고구려의 명장', grade: 3, role: '균형 딜탱', img: 'assets/img/char_eulji.webp',
    base: { hp: 145, atk: 33, def: 13, spd: 11, mp: 55 },
    passive: { name: '명장의 지략', key: 'teamDef8', desc: '파티 전체 방어 +8%' },
    skills: [
      { name: '살수 대검', cost: 17, power: 2.05, target: 'one', debuff: { stat: 'atk', val: -15, turns: 2 }, desc: '적 하나에게 205% 피해 + 공격 -15%(2턴)', fx: 'slash' },
      { name: '살수대첩', cost: 35, power: 1.85, target: 'all', buff: { stat: 'def', val: 15, turns: 2 }, desc: '전체 적에게 185% 피해 + 아군 방어 +15%(2턴)', fx: 'water', book: true }
    ]
  },
  ondal: {
    id: 'ondal', sprite: 'assets/img/sprites/s_p_ondal.webp', name: '온달', title: '아차산의 미련', grade: 2, role: '근접 탱커', img: 'assets/img/char_ondal.webp',
    base: { hp: 150, atk: 29, def: 13, spd: 10, mp: 50 },
    passive: { name: '근골', key: 'hp15', desc: '생명력 +15%' },
    skills: [
      { name: '아차산 대검', cost: 16, power: 1.9, target: 'one', desc: '적 하나에게 190% 피해', fx: 'slash' },
      { name: '바보온달의 분노', cost: 32, power: 2.4, target: 'one', selfHeal: 15, desc: '적 하나에게 240% 피해 + 자신 HP 15% 회복', fx: 'earth', book: true }
    ]
  },
  seondeok: {
    id: 'seondeok', sprite: 'assets/img/sprites/s_p_seondeok.webp', name: '선덕', title: '첨성대의 별', grade: 2, role: '마법 · 지원', img: 'assets/img/char_seondeok.webp',
    base: { hp: 115, atk: 27, def: 9, spd: 13, mp: 72 },
    passive: { name: '통찰', key: 'teamMp5', desc: '파티 전체 기력 +5%' },
    skills: [
      { name: '첨성대의 별빛', cost: 18, power: 1.4, target: 'all', desc: '전체 적에게 140% 피해', fx: 'star' },
      { name: '여왕의 계책', cost: 30, power: 0, target: 'ally', mpRestore: 20, buff: { stat: 'def', val: 25, turns: 2 }, desc: '아군 전체 기력 +20 + 방어 +25%(2턴)', fx: 'star', book: true }
    ]
  },
  seolwon: {
    id: 'seolwon', sprite: 'assets/img/sprites/s_p_seolwon.webp', name: '설원', title: '설원의 무녀', grade: 2, role: '빙결 마법', img: 'assets/img/char_seolwon.webp',
    base: { hp: 110, atk: 30, def: 8, spd: 14, mp: 65 },
    passive: { name: '서리', key: 'frost15', desc: '공격 시 15% 확률로 적 속도 -10%(2턴)' },
    skills: [
      { name: '설원한빙창', cost: 16, power: 1.9, target: 'one', debuff: { stat: 'spd', val: -15, turns: 2 }, desc: '적 하나에게 190% 피해 + 속도 -15%(2턴)', fx: 'ice' },
      { name: '빙하 폭풍', cost: 34, power: 1.7, target: 'all', stun: 20, desc: '전체 적에게 170% 피해 + 20% 확률 빙결(기절)', fx: 'ice', book: true }
    ]
  },
  eulpaso: {
    id: 'eulpaso', sprite: 'assets/img/sprites/s_p_eulpaso.webp', name: '을파소', title: '고구려의 재상', grade: 2, role: '서포터', img: 'assets/img/char_eulpaso.webp',
    base: { hp: 120, atk: 26, def: 10, spd: 12, mp: 70 },
    passive: { name: '현명', key: 'teamDef5', desc: '파티 전체 방어 +5%' },
    skills: [
      { name: '상서의 가르침', cost: 18, power: 0, target: 'ally', buff: { stat: 'atk', val: 20, turns: 2 }, healPct: 10, desc: '아군 전체 공격 +20%(2턴) + HP 10% 회복', fx: 'light' },
      { name: '을파소의 지혜', cost: 32, power: 0, target: 'ally', mpRestore: 25, shieldPct: 12, desc: '아군 전체 기력 +25 + 결계(최대HP 12%)', fx: 'light', book: true }
    ]
  },
  soseono: {
    id: 'soseono', sprite: 'assets/img/sprites/s_p_soseono.webp', name: '소서노', title: '부여의 불씨', grade: 1, role: '마법', img: 'assets/img/char_soseono.webp',
    base: { hp: 110, atk: 22, def: 8, spd: 11, mp: 50 },
    passive: { name: '온기', key: 'hp5', desc: '생명력 +5%' },
    skills: [
      { name: '불씨의 노래', cost: 15, power: 1.1, target: 'all', desc: '전체 적에게 110% 피해', fx: 'fire' }
    ]
  },
  nangrang: {
    id: 'nangrang', sprite: 'assets/img/sprites/s_p_nangrang.webp', name: '낭랑', title: '화랑의 꽃', grade: 1, role: '검사', img: 'assets/img/char_nangrang.webp',
    base: { hp: 105, atk: 24, def: 8, spd: 13, mp: 45 },
    passive: { name: '민첩', key: 'spd8', desc: '속도 +8%' },
    skills: [
      { name: '풍월검', cost: 14, power: 1.65, target: 'one', desc: '적 하나에게 165% 피해', fx: 'slash' }
    ]
  },
  hongryeon: {
    id: 'hongryeon', sprite: 'assets/img/sprites/s_p_hongryeon.webp', name: '홍련', title: '붉은 매', grade: 1, role: '궁사', img: 'assets/img/char_hongryeon.webp',
    base: { hp: 100, atk: 26, def: 7, spd: 14, mp: 45 },
    passive: { name: '매의 눈', key: 'crit10', desc: '치명타 확률 +10%' },
    skills: [
      { name: '홍련화살', cost: 14, power: 1.7, target: 'one', desc: '적 하나에게 170% 피해', fx: 'arrow' }
    ]
  },
  dolsoe: {
    id: 'dolsoe', sprite: 'assets/img/sprites/s_p_dolsoe.webp', name: '돌쇠', title: '마을 소년', grade: 0, role: '견습 검객', img: 'assets/img/char_dolsoe.webp', glyph: '石', color: '#8a7a5c',
    base: { hp: 95, atk: 18, def: 7, spd: 10, mp: 35 },
    passive: { name: '용기', key: 'hp5', desc: '생명력 +5%' },
    skills: [
      { name: '나무 몽둥이', cost: 12, power: 1.4, target: 'one', desc: '적 하나에게 140% 피해', fx: 'slash' }
    ]
  },
  mireu: {
    id: 'mireu', sprite: 'assets/img/sprites/s_p_mireu.webp', name: '미르', title: '약초꾼', grade: 0, role: '회복', img: 'assets/img/char_mireu.webp', glyph: '藥', color: '#5c8a6b',
    base: { hp: 90, atk: 16, def: 6, spd: 10, mp: 45 },
    passive: { name: '약초 지식', key: 'heal10', desc: '회복량 +10%' },
    skills: [
      { name: '약초 달인 물', cost: 14, power: 0, target: 'allyOne', healPct: 20, desc: '아군 1명 HP 20% 회복', fx: 'heal' }
    ]
  },
  bau: {
    id: 'bau', sprite: 'assets/img/sprites/s_p_bau.webp', name: '바우', title: '대장장이', grade: 0, role: '탱커', img: 'assets/img/char_bau.webp', glyph: '鐵', color: '#8a6a4f',
    base: { hp: 100, atk: 19, def: 8, spd: 8, mp: 35 },
    passive: { name: '쇠의 혼', key: 'def8', desc: '방어 +8%' },
    skills: [
      { name: '대장간 망치', cost: 12, power: 1.45, target: 'one', debuff: { stat: 'def', val: -10, turns: 1 }, desc: '적 하나에게 145% 피해 + 방어 -10%', fx: 'earth' }
    ]
  },
  hwanung: {
    id: 'hwanung', sprite: 'assets/img/sprites/s_p_hwanung.webp', name: '환웅', title: '천부인 수호신', grade: 4, role: '만능 딜러', img: 'assets/img/char_hwanung.webp',
    base: { hp: 160, atk: 38, def: 14, spd: 14, mp: 70 },
    passive: { name: '천부의 가호', key: 'all8', desc: '모든 능력치 +8%' },
    skills: [
      { name: '천부인 개천', cost: 18, power: 2.1, target: 'one', desc: '적 하나에게 210% 피해', fx: 'gold' },
      { name: '홍익인간', cost: 38, power: 2.3, target: 'all', healPct: 15, desc: '전체 적에게 230% 피해 + 아군 HP 15% 회복', fx: 'gold', book: true }
    ]
  },

  /* ===== v3 신규 오리지널 퓨전 한복 동료 (화월 · 청운) ===== */
  hwawol: {
    id: 'hwawol', sprite: 'assets/img/sprites/s_p_hwawol.webp', name: '화월', title: '화월의 무희', grade: 4, role: '불꽃 · 환술 부채', img: 'assets/img/char_hwawol.webp',
    base: { hp: 150, atk: 37, def: 12, spd: 15, mp: 72 },
    passive: { name: '화접', key: 'all8', desc: '모든 능력치 +8%' },
    skills: [
      { name: '화선일도', cost: 18, power: 2.15, target: 'one', burn: 2, desc: '적 하나에게 215% 피해 + 화상 2턴', fx: 'fire' },
      { name: '홍련화월무', cost: 36, power: 2.25, target: 'all', burn: 2, desc: '전체 적에게 225% 피해 + 화상 2턴', fx: 'fire', book: true }
    ]
  },
  cheongun: {
    id: 'cheongun', sprite: 'assets/img/sprites/s_p_cheongun.webp', name: '청운', title: '청운의 검객', grade: 3, role: '번개 · 검', img: 'assets/img/char_cheongun.webp',
    base: { hp: 140, atk: 35, def: 11, spd: 15, mp: 56 },
    passive: { name: '뇌명보', key: 'spd8', desc: '속도 +8%' },
    skills: [
      { name: '청운일검', cost: 16, power: 2.05, target: 'one', desc: '적 하나에게 205% 피해', fx: 'thunder' },
      { name: '뇌운 연참', cost: 34, power: 1.7, target: 'all', stun: 25, desc: '전체 적에게 170% 피해 + 25% 확률 감전(기절)', fx: 'thunder', book: true }
    ]
  },

  /* ===== 자체 콜라보 (100% 오리지널 · 🌌 이세계 콜라보 / ✨ SPECIAL COLLAB) ===== */
  arc09: {
    id: 'arc09', sprite: 'assets/img/sprites/s_p_arc09.webp', name: '아크-09', title: '사이버 메카 요원', grade: 4, role: '레이저 · 드론 딜러', img: 'assets/img/collab_arc09.webp',
    collab: true, tag: '🌌 이세계 콜라보 · 오리지널', lines: ['이 세계의 기(氣)라… 흥미로운 에너지 데이터네.', '좌표 고정. 레이저 랜스, 전개.'],
    base: { hp: 130, atk: 36, def: 10, spd: 15, mp: 65 },
    passive: { name: '전술 프로토콜', key: 'crit12spd10', desc: '치명타 +12%, 속도 +10%' },
    skills: [
      { name: '레이저 랜스', cost: 16, power: 2.1, target: 'one', desc: '적 하나에게 210% 레이저 피해', fx: 'laser' },
      { name: '드론 일제 사격', cost: 34, power: 1.85, target: 'all', desc: '드론 편대가 전체 적에게 185% 피해', fx: 'laser', book: true }
    ]
  },
  astra: {
    id: 'astra', sprite: 'assets/img/sprites/s_p_astra.webp', name: '아스트라', title: '우주 성좌 기사', grade: 4, role: '성간 베기 딜러', img: 'assets/img/collab_astra.webp',
    collab: true, tag: '🌌 이세계 콜라보 · 오리지널', lines: ['별들이 그대의 검을 지켜보고 있다.', '블랙홀조차 이 일격은 삼키지 못한다.'],
    base: { hp: 150, atk: 37, def: 13, spd: 12, mp: 60 },
    passive: { name: '성좌의 가호', key: 'regen5', desc: '매 턴 시작 시 자신의 HP 5% 회복' },
    skills: [
      { name: '성간 베기', cost: 17, power: 2.2, target: 'one', desc: '적 하나에게 220% 성광 피해', fx: 'cosmic' },
      { name: '블랙홀 참', cost: 38, power: 2.4, target: 'all', debuff: { stat: 'def', val: -25, turns: 2 }, desc: '전체 적에게 240% 피해 + 방어 -25%(2턴)', fx: 'cosmic', book: true }
    ]
  },
  luka: {
    id: 'luka', sprite: 'assets/img/sprites/s_p_luka.webp', name: '루카', title: '현대 네온 격투가', grade: 4, role: '음속 연격 딜러', img: 'assets/img/collab_luka.webp',
    collab: true, tag: '🌌 이세계 콜라보 · 오리지널', lines: ['박자 맞춰, 한 대 더!', '음속보다 빠르면, 안 맞아.'],
    base: { hp: 125, atk: 36, def: 9, spd: 17, mp: 55 },
    passive: { name: '질풍', key: 'spd15', desc: '속도 +15%' },
    skills: [
      { name: '음속 콤보', cost: 15, power: 0.76, target: 'one', hits: 3, desc: '적 하나에게 76% 피해 ×3 연격', fx: 'sonic' },
      { name: '네온 브레이커', cost: 33, power: 3.0, target: 'one', stun: 30, desc: '적 하나에게 300% 피해 + 30% 확률 기절', fx: 'sonic', book: true }
    ]
  },
  lumina: {
    id: 'lumina', sprite: 'assets/img/sprites/s_p_lumina.webp', name: '루미나', title: '차원 연금술사', grade: 4, role: '차원 마법 · 지원', img: 'assets/img/collab_lumina.webp',
    collab: true, tag: '🌌 이세계 콜라보 · 오리지널', lines: ['차원의 문이 열렸어. 연성 시작!', '현자의 돌은, 어떤 세계에서도 통하거든.'],
    base: { hp: 115, atk: 34, def: 9, spd: 13, mp: 80 },
    passive: { name: '연금술', key: 'mpBoost15', desc: '스킬 사용 시 소모 기력 15% 감소' },
    skills: [
      { name: '차원 연성진', cost: 18, power: 1.75, target: 'all', mpRestore: 8, desc: '전체 적에게 175% 피해 + 아군 기력 +8', fx: 'alchemy' },
      { name: '현자의 돌', cost: 36, power: 0, target: 'ally', buff: { stat: 'atk', val: 30, turns: 3 }, healPct: 15, desc: '아군 전체 공격 +30%(3턴) + HP 15% 회복', fx: 'alchemy', book: true }
    ]
  },
  codezero: {
    id: 'codezero', sprite: 'assets/img/sprites/s_p_codezero.webp', name: '한지우 & 노에마', title: '코드 제로', grade: 4, role: '데이터 예측 딜러', img: 'assets/img/collab_codezero.webp',
    collab: true, tag: '✨ 콜라보 · 웃고있는AI 「코드 제로」', lines: ['내 목소리가 곧 명령이다. — 노에마', '이 세계의 코드는… 읽을 수 있어.'],
    base: { hp: 135, atk: 35, def: 11, spd: 14, mp: 70 },
    passive: { name: 'AI의 예측', key: 'teamSpd8', desc: '파티 전체 속도 +8%' },
    skills: [
      { name: '마지막 프롬프트', cost: 17, power: 2.15, target: 'one', desc: '적 하나에게 215% 데이터 절단 피해', fx: 'code' },
      { name: '코드 제로', cost: 36, power: 2.1, target: 'all', debuff: { stat: 'atk', val: -20, turns: 2 }, desc: '전체 적에게 210% 피해 + 공격 -20%(2턴)', fx: 'code', book: true }
    ]
  },
  yakseon: {
    id: 'yakseon', sprite: 'assets/img/sprites/s_p_yakseon.webp', name: '약선도사', title: '하루한입 건강', grade: 4, role: '힐러 · 결계', img: 'assets/img/collab_yakseon.webp',
    collab: true, tag: '✨ 콜라보 · 하루한입 건강', lines: ['한 입의 약초가, 하루를 살린다.', '몸의 기운을 먼저 돌보게.'],
    base: { hp: 125, atk: 30, def: 11, spd: 12, mp: 75 },
    passive: { name: '양생의 도', key: 'teamHp8', desc: '파티 전체 생명력 +8%' },
    skills: [
      { name: '약선 처방', cost: 16, power: 0, target: 'ally', healPct: 18, cleanse: true, desc: '아군 전체 HP 18% 회복 + 약화 해제', fx: 'heal' },
      { name: '백초 영단', cost: 32, power: 0, target: 'ally', healPct: 35, shieldPct: 15, desc: '아군 전체 HP 35% 회복 + 결계(최대HP 15%)', fx: 'heal', book: true }
    ]
  }
};

/* 무공법서 (비급) — 캐릭터별 2번째 스킬 해금 */
const BOOKS = {
  hwawol: { name: '화월선무 비급', desc: '화월 · 「홍련화월무」 해금' },
  cheongun: { name: '청운뇌검 비급', desc: '청운 · 「뇌운 연참」 해금' },
  eulsol: { name: '고려황제검 비급', desc: '을솔 · 「고려황제검 · 불꽃 참격」 해금' },
  danbi: { name: '천부 예언서', desc: '단비 · 「천부인 결계」 해금' },
  noel: { name: '백아궁 비급', desc: '진노을 · 「달빛 연사」 해금' },
  ureuk: { name: '청풍곡 비급', desc: '우륵 · 「12현 진혼곡」 해금' },
  heukchi: { name: '거울검 비급', desc: '흑치 · 「흑철 연참」 해금' },
  manchun: { name: '울림퇴 비급', desc: '만춘 · 「천공 붕철퇴」 해금' },
  gyebaek: { name: '황산벌 결사록', desc: '계백 · 「결사대 돌격」 해금' },
  eulji: { name: '살수대첩 비급', desc: '을지문덕 · 「살수대첩」 해금' },
  ondal: { name: '아차산 검결', desc: '온달 · 「바보온달의 분노」 해금' },
  seondeok: { name: '첨성대 성서', desc: '선덕 · 「여왕의 계책」 해금' },
  seolwon: { name: '설원한빙공', desc: '설원 · 「빙하 폭풍」 해금' },
  eulpaso: { name: '을파소 상서', desc: '을파소 · 「을파소의 지혜」 해금' },
  hwanung: { name: '천부인 태초 경전', desc: '환웅 · 「홍익인간」 해금' },
  arc09: { name: '궤도 전술 데이터', desc: '아크-09 · 「드론 일제 사격」 해금' },
  astra: { name: '성좌의 서약', desc: '아스트라 · 「블랙홀 참」 해금' },
  luka: { name: '네온 비트북', desc: '루카 · 「네온 브레이커」 해금' },
  lumina: { name: '차원 연성서', desc: '루미나 · 「현자의 돌」 해금' },
  codezero: { name: '제로 프로토콜', desc: '한지우 & 노에마 · 「코드 제로」 해금' },
  yakseon: { name: '백초 영단 비방', desc: '약선도사 · 「백초 영단」 해금' }
};

/* ---------- 신수 14종 ---------- */
const BEASTS = [
  { id: 'dokkaebi', sprite: 'assets/img/sprites/s_b_dokkaebi.webp', name: '한국 도깨비불 신수', grade: 4, collab: true, tag: '✨ SPECIAL COLLAB · 공식 마스코트', img: 'assets/img/beast_dokkaebi.webp', glyph: '鬼', color: '#4da6ff',
    buff: { atk: 15, spd: 8 }, active: { name: '도깨비불 만발', target: 'all', power: 3.0, mpRestore: 25 },
    desc: '우리 팀 공식 마스코트! 푸른 도깨비불로 적을 태우고 아군의 기력을 되살린다.', quote: '도깨비불, 만발!' },
  { id: 'samjoko', sprite: 'assets/img/sprites/s_b_samjoko.webp', name: '삼족오', grade: 4, img: 'assets/img/beast_samjoko.webp', glyph: '烏', color: '#ff9d3d',
    buff: { atk: 18, spd: 6 }, active: { name: '태양의 불날개', target: 'all', power: 3.3, burn: 2 },
    desc: '태양을 품은 세 발 까마귀. 불날개로 전장을 태운다.', quote: '태양의 불날개!' },
  { id: 'cheongu', sprite: 'assets/img/sprites/s_b_cheongu.webp', name: '황금천우', grade: 4, collab: true, tag: '🌌 이세계 콜라보 · 삼전닉스 데일리', img: 'assets/img/collab_cheongu.webp', glyph: '牛', color: '#ffcf4d',
    buff: { atk: 16, hp: 8 }, active: { name: '황금 폭등 · 천우강림', target: 'all', power: 3.2, buff: { stat: 'atk', val: 20, turns: 2 } },
    desc: '삼전닉스 데일리에서 달려온 황금빛 천상의 소. 상승의 기운을 몰고 온다.', quote: '황금 폭등, 천우강림!' },
  { id: 'cheongryong', sprite: 'assets/img/sprites/s_b_cheongryong.webp', name: '청룡', grade: 3, img: 'assets/img/beast_cheongryong.webp', glyph: '龍', color: '#3fb6ff',
    buff: { spd: 12, mp: 10 }, active: { name: '청룡의 폭풍', target: 'all', power: 2.5, buff: { stat: 'spd', val: 20, turns: 2 } },
    desc: '동방을 지키는 푸른 용. 폭풍으로 아군의 발을 빠르게 한다.' },
  { id: 'baekho', sprite: 'assets/img/sprites/s_b_baekho.webp', name: '백호', grade: 3, img: 'assets/img/beast_baekho.webp', glyph: '虎', color: '#e8eef7',
    buff: { atk: 10, def: 8 }, active: { name: '백호의 포효', target: 'one', power: 4.3, debuff: { stat: 'def', val: -25, turns: 2 } },
    desc: '서방의 흰 호랑이. 단일 적을 갈기갈기 찢는다.' },
  { id: 'jujak', sprite: 'assets/img/sprites/s_b_jujak.webp', name: '주작', grade: 3, img: 'assets/img/beast_jujak.webp', glyph: '雀', color: '#ff5d4d',
    buff: { atk: 12 }, active: { name: '주작의 화염', target: 'all', power: 2.7, burn: 2 },
    desc: '남방의 붉은 봉황. 화염으로 전장을 덮는다.' },
  { id: 'hyeonmu', sprite: 'assets/img/sprites/s_b_hyeonmu.webp', name: '현무', grade: 3, img: 'assets/img/beast_hyeonmu.webp', glyph: '武', color: '#6f8cff',
    buff: { def: 18, hp: 8 }, active: { name: '현무의 결계', target: 'ally', power: 0, shieldPct: 25, healPct: 15 },
    desc: '북방의 검은 거북과 뱀. 단단한 결계로 아군을 지킨다.' },
  { id: 'haetae', sprite: 'assets/img/sprites/s_b_haetae.webp', name: '해태', grade: 2, img: 'assets/img/beast_haetae.webp', glyph: '獬', color: '#7fe0c3',
    buff: { def: 12 }, active: { name: '해태의 심판', target: 'one', power: 3.3, debuff: { stat: 'atk', val: -20, turns: 2 } },
    desc: '정의를 수호하는 신수. 불의를 심판한다.' },
  { id: 'bulgasari', sprite: 'assets/img/sprites/s_b_bulgasari.webp', name: '불가사리', grade: 2, img: 'assets/img/beast_bulgasari.webp', glyph: '鐵', color: '#c98b5a',
    buff: { hp: 14 }, active: { name: '불가사리 강철', target: 'all', power: 2.0, buff: { stat: 'def', val: 25, turns: 2 } },
    desc: '쇠를 먹고 자라는 상상의 짐승. 강철 같은 가호를 내린다.' },
  { id: 'imugi', sprite: 'assets/img/sprites/s_b_imugi.webp', name: '이무기', grade: 1, img: 'assets/img/beast_imugi.webp', glyph: '蟒', color: '#4fbf8f',
    buff: { mp: 10 }, active: { name: '이무기의 물결', target: 'all', power: 1.6 },
    desc: '용이 되려는 이무기. 거친 물결을 일으킨다.' },
  { id: 'yeongno', sprite: 'assets/img/sprites/s_b_yeongno.webp', name: '영노', grade: 1, img: 'assets/img/beast_yeongno.webp', glyph: '靈', color: '#b58cff',
    buff: { spd: 6 }, active: { name: '영노의 외침', target: 'one', power: 2.5 },
    desc: '영노의 외침이 적 하나를 꿰뚫는다.' },
  { id: 'deer', sprite: 'assets/img/sprites/s_b_deer.webp', name: '산신의 사슴', grade: 0, img: 'assets/img/beast_deer.webp', glyph: '鹿', color: '#9fd08a',
    buff: { hp: 5 }, active: { name: '산신의 가호', target: 'ally', power: 0, healPct: 15 },
    desc: '산신을 따르는 사슴. 아군 전체의 HP를 회복한다.' },
  { id: 'crow', sprite: 'assets/img/sprites/s_b_crow.webp', name: '까마귀 영수', grade: 0, img: 'assets/img/beast_crow.webp', glyph: '鴉', color: '#8794a8',
    buff: { atk: 4 }, active: { name: '까마귀 떼', target: 'all', power: 1.3 },
    desc: '까마귀 떼가 떼로 몰려든다.' },
  { id: 'toad', sprite: 'assets/img/sprites/s_b_toad.webp', name: '두꺼비 정령', grade: 0, img: 'assets/img/beast_toad.webp', glyph: '蟾', color: '#8fae6f',
    buff: { def: 4 }, active: { name: '두꺼비 독액', target: 'one', power: 1.9 },
    desc: '독액을 뿜는 두꺼비 정령.' }
];

/* ---------- 인연(궁합) 게이지 · 인연 포인트/레벨 (v2 밸런스) ---------- */
const BOND_GAUGE_GAIN = { pairAction: 12, otherAction: 6, comboUse: 20, pairHit: 6, breakBonus: 25 };
const BOND_LEVELS = [
  { lv: 1, need: 0, name: '첫 인연', desc: '인연 게이지 시작 +10', bonus: { bondStart: 10 } },
  { lv: 2, need: 50, name: '이어지는 인연', desc: '파티 공격 +3% · SD 속마음 대사 해금', bonus: { atk: 3, sd: true } },
  { lv: 3, need: 150, name: '깊어가는 인연', desc: '파티 생명력 +3% · 인연 게이지 획득 +10%', bonus: { hp: 3, bondGain: 10 } },
  { lv: 4, need: 300, name: '운명의 인연', desc: '궁합·필살기 피해 +10% · 코스튬 색상 보너스(금빛 카드)', bonus: { comboDmg: 10, costume: true } },
  { lv: 5, need: 500, name: '천생연분', desc: '파티 전체 스탯 +5% · 인연 폭발 전용 컷신', bonus: { all: 5, cutin: true } }
];
const BOND_DUP_POINTS = 50;
const BOND_WIN_POINTS = 10;

/* ---------- 천부인(청동거울) 유물 — 8칸 × 파편 5개 = 40개 ---------- */
const MIRROR_FRAGS_PER_SLOT = 5;
const MIRROR_FRAGS_TOTAL = 40;
const MIRROR_SLOTS = [
  { n: 1, name: '첫째 칸 · 거울의 심', buff: '파티 공격 +3%', short: '공격 +3%' },
  { n: 2, name: '둘째 칸 · 검은 물', buff: '파티 생명력 +3%', short: '체력 +3%' },
  { n: 3, name: '셋째 칸 · 불타는 소나무', buff: '궁합(인연) 게이지 획득 +20%', short: '게이지 +20%' },
  { n: 4, name: '넷째 칸 · 재가 눈처럼', buff: '파티 공격 +6%', short: '공격 +6%' },
  { n: 5, name: '다섯째 칸 · 석을성', buff: '파티 치명타 +5%', short: '치명 +5%' },
  { n: 6, name: '여섯째 칸 · 사비의 열두 달', buff: '파티 생명력 +6%', short: '체력 +6%' },
  { n: 7, name: '일곱째 칸 · 서(西)의 눈금', buff: '필살기(궁합·신수) 피해 +10%', short: '필살기 +10%' },
  { n: 8, name: '여덟째 칸 · 환웅의 빛', buff: '8칸 최종 합공 해금 — 전 스탯 +5% · 궁합·필살기 피해 +15%', short: '최종 합공' }
];

/* ---------- 궁합(합동) 스킬 ---------- */
const COMBOS = [
  { id: 'bond_generic', name: '인연 폭발', generic: true, req: [], mp: 0, power: 1.8, target: 'all', fx: 'gold',
    desc: '일반 인연 폭발 — 전체 적 180% 피해', quote: '쌓인 인연이, 폭발한다!', sub: '일반 인연 폭발 (궁합 쌍이 없을 때)' },
  { id: 'ssanggeuk', name: '천부인 쌍극진', req: ['eulsol', 'danbi'], mp: 20, power: 2.8, target: 'one', debuff: { stat: 'def', val: -25, turns: 2 }, fx: 'gold',
    desc: '단일 적 280% 피해 + 방어 -25%(2턴)', quote: '받은 것을, 만 배로 돌려드리죠.', sub: '오빠의 검과 여동생의 예언이 하나로' },
  { id: 'hwayeom', name: '화염검무', req: ['eulsol', 'noel'], mp: 20, power: 2.8, target: 'all', burn: 2, fx: 'fire',
    desc: '전체 적 280% 피해 + 화상 2턴', quote: '불꽃이, 길을 그린다.', sub: '을솔과 진노을, 불과 활의 합' },
  { id: 'baegak', name: '백아청풍 합주', req: ['noel', 'ureuk'], mp: 20, power: 2.8, target: 'all', mpRestore: 15, fx: 'wind',
    desc: '전체 적 280% 피해 + 아군 기력 +15', quote: '활시위에 바람을 얹어.', sub: '백아궁과 가야금의 화음' },
  { id: 'geomun', name: '거울연화참', req: ['heukchi', 'ureuk'], mp: 20, power: 2.8, target: 'all', debuff: { stat: 'atk', val: -15, turns: 2 }, fx: 'dark',
    desc: '전체 적 280% 피해 + 공격 -15%(2턴)', quote: '거울 속에서, 베어낸다.', sub: '거울검과 진혼곡의 이중주' },
  { id: 'taesan', name: '태산 압쇄', req: ['manchun', 'eulji'], mp: 20, power: 2.8, target: 'one', stun: 40, fx: 'earth',
    desc: '단일 적 280% 피해 + 40% 확률 기절', quote: '태산이, 무너진다.', sub: '두 명장의 중병 합격' },
  { id: 'samgeuk', name: '천부인 삼극진', req: ['eulsol', 'noel', 'ureuk'], mp: 20, power: 3.2, target: 'all', fx: 'gold',
    desc: '3인 합동 — 전체 적 320% 피해', quote: '세 개의 극이, 하나의 별이 된다.', sub: '을솔 · 진노을 · 우륵' },
  { id: 'ohaeng', name: '오행 대연환 · 천부 만배반환', req: ['eulsol', 'danbi'], need5: true, mp: 20, power: 3.8, target: 'all', healPct: 25, fx: 'gold',
    desc: '5인 파티 합동 — 전체 적 380% 피해 + 아군 HP 25% 회복', quote: '다섯의 기가 하나의 빛이 되어 — 만 배로 돌려준다!', sub: '5인 파티 합동기 · 풀영상 연출', video: true, videoStart: 0, videoDur: 6500 },
  /* 콜라보 전용 궁합기 (🌌 이세계 콜라보) */
  { id: 'orbit', name: '궤도 레이저 · 천궁', req: ['arc09', 'noel'], mp: 20, power: 2.8, target: 'all', ignoreDef: 30, fx: 'laser', collab: true,
    desc: '전체 적 280% 피해 (방어 30% 무시)', quote: '좌표 락. 궤도 레이저, 발사.', sub: '아크-09 × 진노을' },
  { id: 'starbh', name: '성간 예언 · 블랙홀', req: ['astra', 'danbi'], mp: 20, power: 2.8, target: 'one', debuff: { stat: 'def', val: -30, turns: 2 }, fx: 'cosmic', collab: true,
    desc: '단일 적 280% 피해 + 방어 -30%(2턴)', quote: '별이 말했다. 저 자가 무너질 곳을.', sub: '아스트라 × 단비' },
  { id: 'sonic', name: '음속 연격 · 천부', req: ['luka', 'eulsol'], mp: 20, power: 2.8, target: 'all', fx: 'sonic', collab: true,
    desc: '전체 적 280% 피해', quote: '박자 맞춰 — 천부의 불꽃!', sub: '루카 × 을솔' },
  { id: 'alchem', name: '차원 연금 · 진혼', req: ['lumina', 'ureuk'], mp: 20, power: 2.8, target: 'all', buff: { stat: 'atk', val: 20, turns: 2 }, healPct: 15, fx: 'alchemy', collab: true,
    desc: '전체 적 280% 피해 + 아군 공격 +20%(2턴) + HP 15% 회복', quote: '차원의 문이, 노래를 삼킨다.', sub: '루미나 × 우륵' },
  { id: 'prompt', name: '코드 제로 · 천부인 해킹', req: ['codezero', 'eulsol'], mp: 20, power: 2.8, target: 'all', debuff: { stat: 'atk', val: -20, turns: 2 }, debuffDef: { stat: 'def', val: -20, turns: 2 }, fx: 'code', collab: true,
    desc: '전체 적 280% 피해 + 공격·방어 -20%(2턴)', quote: '이 세계의 코드는 — 내가 쓴다.', sub: '한지우 & 노에마 × 을솔' },
  { id: 'yakgok', name: '약선 음공 · 치유의 곡', req: ['yakseon', 'ureuk'], mp: 20, power: 2.8, target: 'all', healPct: 30, cleanse: true, fx: 'heal', collab: true,
    desc: '전체 적 280% 피해 + 아군 HP 30% 회복 + 약화 해제', quote: '몸과 마음을, 함께 돌보게.', sub: '약선도사 × 우륵' },
  { id: 'multiverse', name: '멀티버스 크로스', req: ['arc09', 'astra', 'luka', 'lumina'], mp: 20, power: 3.6, target: 'all', fx: 'rainbow', collab: true,
    desc: '4인 이세계 합동 — 전체 적 360% 피해', quote: '네 개의 세계가, 하나의 일격으로.', sub: '아크-09 · 아스트라 · 루카 · 루미나' }
];

/* ---------- 적 템플릿 (기본 능력치는 1스테이지 일반 몹 기준) ---------- */
const ENEMIES = {
  /* 챕터 1 — 돌모루의 역병 */
  dog: { art: 'assets/img/enemy_dog.webp', sprite: 'assets/img/sprites/s_e_dog.webp', name: '길 잃은 들개', glyph: '犬', color: '#b08968', hp: 48, atk: 10, def: 3, spd: 11 },
  crow: { art: 'assets/img/enemy_crow.webp', sprite: 'assets/img/sprites/s_e_crow.webp', name: '역병 까마귀', glyph: '鴉', color: '#6b7c93', hp: 40, atk: 11, def: 2, spd: 13 },
  wraith: { art: 'assets/img/enemy_wraith.webp', sprite: 'assets/img/sprites/s_e_wraith.webp', name: '역병 망령', glyph: '疫', color: '#4f8f7a', hp: 62, atk: 12, def: 4, spd: 9 },
  bandit: { art: 'assets/img/enemy_bandit.webp', sprite: 'assets/img/sprites/s_e_bandit.webp', name: '숯가마 산적', glyph: '賊', color: '#8a6a4f', hp: 58, atk: 12, def: 4, spd: 10 },
  jibang: { art: 'assets/img/enemy_jibang.webp', sprite: 'assets/img/sprites/s_e_jibang.webp', name: '징발대장', glyph: '徵', color: '#c96a4a', hp: 120, atk: 14, def: 5, spd: 10, elite: true, weak: 'ice' },
  tracker: { art: 'assets/img/enemy_tracker.webp', sprite: 'assets/img/sprites/s_e_tracker.webp', name: '거울의 추적자', glyph: '鏡', color: '#8f7ad6', hp: 130, atk: 15, def: 6, spd: 12, elite: true, weak: 'light' },
  plagueking: { art: 'assets/img/enemy_plagueking.webp', sprite: 'assets/img/sprites/s_e_plagueking.webp', name: '역병 귀왕', glyph: '鬼', color: '#58b089', hp: 300, atk: 18, def: 7, spd: 12, boss: true, weak: 'fire' },
  /* 챕터 2 — 물레방앗간 협곡 */
  goblin: { art: 'assets/img/enemy_goblin.webp', sprite: 'assets/img/sprites/s_e_goblin.webp', name: '숲그늘 도깨비', glyph: '怪', color: '#6aa36f', hp: 55, atk: 12, def: 3, spd: 11 },
  boar: { art: 'assets/img/enemy_boar.webp', sprite: 'assets/img/sprites/s_e_boar.webp', name: '협곡 멧돼지', glyph: '猪', color: '#9a7a5c', hp: 66, atk: 13, def: 4, spd: 9 },
  serpent: { art: 'assets/img/enemy_serpent.webp', sprite: 'assets/img/sprites/s_e_serpent.webp', name: '늪지 이무기', glyph: '蛇', color: '#4f9a8a', hp: 70, atk: 14, def: 4, spd: 12 },
  banditleader: { art: 'assets/img/enemy_banditleader.webp', sprite: 'assets/img/sprites/s_e_banditleader.webp', name: '산적 두목', glyph: '魁', color: '#a05a4f', hp: 78, atk: 14, def: 5, spd: 11 },
  biggoblin: { art: 'assets/img/enemy_biggoblin.webp', sprite: 'assets/img/sprites/s_e_biggoblin.webp', name: '큰도깨비 장수', glyph: '鬼', color: '#c98b4a', hp: 150, atk: 15, def: 6, spd: 11, elite: true, weak: 'fire' },
  mirrorofficer: { art: 'assets/img/enemy_mirrorofficer.webp', sprite: 'assets/img/sprites/s_e_mirrorofficer.webp', name: '거울회 집행관', glyph: '鏡', color: '#9578e0', hp: 160, atk: 17, def: 7, spd: 13, elite: true, weak: 'light' },
  serpentking: { art: 'assets/img/enemy_serpentking.webp', sprite: 'assets/img/sprites/s_e_serpentking.webp', name: '이무기 왕', glyph: '蟒', color: '#3fb08f', hp: 330, atk: 20, def: 8, spd: 14, boss: true, weak: 'ice' },
  /* 챕터 3 — 태백 중력 수련장 */
  icewolf: { art: 'assets/img/enemy_icewolf.webp', sprite: 'assets/img/sprites/s_e_icewolf.webp', name: '얼음 늑대', glyph: '狼', color: '#7fb6d9', hp: 64, atk: 14, def: 4, spd: 14 },
  gravity: { art: 'assets/img/enemy_gravity.webp', sprite: 'assets/img/sprites/s_e_gravity.webp', name: '중력 정령', glyph: '重', color: '#7a8fe0', hp: 56, atk: 15, def: 3, spd: 10 },
  golem: { art: 'assets/img/enemy_golem.webp', sprite: 'assets/img/sprites/s_e_golem.webp', name: '수련 골렘', glyph: '巖', color: '#8a8f9a', hp: 85, atk: 14, def: 7, spd: 7 },
  swordsman: { art: 'assets/img/enemy_swordsman.webp', sprite: 'assets/img/sprites/s_e_swordsman.webp', name: '검객 수련생', glyph: '劍', color: '#c9a25c', hp: 72, atk: 15, def: 5, spd: 12 },
  ironstudent: { art: 'assets/img/enemy_ironstudent.webp', sprite: 'assets/img/sprites/s_e_ironstudent.webp', name: '철갑 수련생', glyph: '鐵', color: '#9aa7b8', hp: 170, atk: 16, def: 7, spd: 12, elite: true, weak: 'fire' },
  gravityguard: { art: 'assets/img/enemy_gravityguard.webp', sprite: 'assets/img/sprites/s_e_gravityguard.webp', name: '중력 수호자', glyph: '守', color: '#6f7fe0', hp: 190, atk: 18, def: 8, spd: 11, elite: true, weak: 'dark' },
  golemking: { art: 'assets/img/enemy_golemking.webp', sprite: 'assets/img/sprites/s_e_golemking.webp', name: '태백 골렘왕', glyph: '王', color: '#b0a68f', hp: 380, atk: 21, def: 10, spd: 10, boss: true, weak: 'fire' },
  /* 챕터 4 — 석을성 · 최종결전 */
  soldier: { art: 'assets/img/enemy_soldier.webp', sprite: 'assets/img/sprites/s_e_soldier.webp', name: '거울회 병사', glyph: '兵', color: '#8a708a', hp: 80, atk: 16, def: 6, spd: 11 },
  archer: { art: 'assets/img/enemy_archer.webp', sprite: 'assets/img/sprites/s_e_archer.webp', name: '성벽 궁수', glyph: '弓', color: '#9a7a6a', hp: 62, atk: 17, def: 4, spd: 13 },
  firespirit: { art: 'assets/img/enemy_firespirit.webp', sprite: 'assets/img/sprites/s_e_firespirit.webp', name: '불꽃 사자', glyph: '炎', color: '#e0704a', hp: 70, atk: 18, def: 4, spd: 12 },
  ironenforcer: { art: 'assets/img/enemy_ironenforcer.webp', sprite: 'assets/img/sprites/s_e_ironenforcer.webp', name: '철갑 집행관', glyph: '甲', color: '#8f8f9f', hp: 100, atk: 17, def: 8, spd: 10 },
  mirrorwraith: { art: 'assets/img/enemy_mirrorwraith.webp', sprite: 'assets/img/sprites/s_e_mirrorwraith.webp', name: '거울 회랑의 망령', glyph: '影', color: '#9f8fe0', hp: 76, atk: 18, def: 5, spd: 13 },
  manchunE: { name: '거친 거울 · 만춘', glyph: '砕', color: '#d06a5a', hp: 210, atk: 19, def: 9, spd: 11, elite: true, weak: 'light', art: 'assets/img/char_manchun.webp', sprite: 'assets/img/sprites/s_p_manchun.webp', flip: true },
  hwanungB: { name: '환웅·대각 · 천외의 거울', glyph: '桓', color: '#ffb347', hp: 460, atk: 24, def: 12, spd: 15, boss: true, weak: 'dark', art: 'assets/img/char_hwanung.webp', sprite: 'assets/img/sprites/s_p_hwanung.webp', flip: true }
};

/* ---------- 챕터 & 32 스테이지 ---------- */
const CHAPTERS = [
  { n: 1, title: '돌모루의 역병', sub: '제1장 · 초보 구간', bg: 'assets/img/bg_village.webp', color: '#2f6f7e', desc: '역병이 지나간 산골 마을 돌모루. 남매의 첫 출격이 시작된다.' },
  { n: 2, title: '물레방앗간 협곡', sub: '제2장 · 협곡의 안개', bg: 'assets/img/bg_valley.webp', color: '#3f7a4f', desc: '안개 낀 협곡 너머에서 거울회의 그림자가 움직인다.' },
  { n: 3, title: '태백 중력 수련장', sub: '제3장 · 중력의 시험', bg: 'assets/img/bg_taebaek.webp', color: '#4a5fb0', desc: '하늘에 뜬 석주와 중력의 룬 — 태백에서 진정한 승급이 기다린다.' },
  { n: 4, title: '석을성 · 최종결전', sub: '제4장 · 거친 거울', bg: 'assets/img/bg_fortress.webp', color: '#9a3f2f', desc: '불타는 석을성. 모든 거울의 끝에서 환웅·대각이 기다린다.' }
];

const STAGE_DEFS = [
  /* [id, 제목, 타입, 적 목록] */
  ['1-1', '길 잃은 들개', 'normal', ['dog', 'dog']],
  ['1-2', '안개 낀 약방길', 'normal', ['crow', 'crow', 'dog']],
  ['1-3', '우물가의 그림자', 'normal', ['wraith', 'wraith']],
  ['1-4', '징발대장', 'elite', ['jibang', 'bandit', 'bandit']],
  ['1-5', '숯가마 산적', 'normal', ['bandit', 'bandit', 'bandit']],
  ['1-6', '검은 물의 전조', 'normal', ['wraith', 'wraith', 'crow']],
  ['1-7', '거울의 추적자', 'elite', ['tracker', 'wraith', 'wraith']],
  ['1-8', '역병 귀왕', 'boss', ['plagueking', 'wraith', 'wraith']],
  ['2-1', '물레방아 입구', 'normal', ['goblin', 'goblin', 'boar']],
  ['2-2', '젖은 숲길', 'normal', ['serpent', 'serpent']],
  ['2-3', '버려진 수레', 'normal', ['banditleader', 'banditleader', 'goblin']],
  ['2-4', '협곡의 안개', 'normal', ['serpent', 'goblin', 'crow']],
  ['2-5', '큰도깨비 장수', 'elite', ['biggoblin', 'goblin', 'goblin']],
  ['2-6', '돌다리 위', 'normal', ['boar', 'boar', 'serpent']],
  ['2-7', '거울회의 그림자', 'normal', ['banditleader', 'serpent', 'serpent']],
  ['2-8', '거울회 집행관', 'elite', ['mirrorofficer', 'serpent', 'serpent']],
  ['2-9', '이무기 왕', 'boss', ['serpentking', 'serpent', 'serpent']],
  ['3-1', '태백 입구', 'normal', ['icewolf', 'icewolf']],
  ['3-2', '중력의 계단', 'normal', ['gravity', 'gravity']],
  ['3-3', '눈보라 능선', 'normal', ['icewolf', 'icewolf', 'gravity']],
  ['3-4', '수련생의 시험', 'normal', ['swordsman', 'swordsman', 'swordsman']],
  ['3-5', '철갑 수련생', 'elite', ['ironstudent', 'swordsman', 'swordsman']],
  ['3-6', '부서진 석문', 'normal', ['golem', 'golem']],
  ['3-7', '중력 폭풍', 'normal', ['gravity', 'gravity', 'gravity']],
  ['3-8', '골렘의 길', 'normal', ['golem', 'golem', 'icewolf']],
  ['3-9', '중력 수호자', 'elite', ['gravityguard', 'gravity', 'gravity']],
  ['3-10', '태백 골렘왕', 'boss', ['golemking', 'golem', 'golem']],
  ['4-1', '석을성 성문', 'normal', ['soldier', 'soldier', 'soldier']],
  ['4-2', '불타는 외성', 'normal', ['firespirit', 'firespirit', 'archer']],
  ['4-3', '거울 회랑', 'normal', ['ironenforcer', 'ironenforcer', 'mirrorwraith']],
  ['4-4', '거친 거울 · 만춘', 'elite', ['manchunE', 'ironenforcer', 'ironenforcer']],
  ['4-5', '환웅·대각 · 천외의 거울', 'boss', ['hwanungB', 'mirrorwraith', 'mirrorwraith']]
];

/* 첫 클리어 보상 (기본 코인 외 추가) */
const FIRST_BOOKS = {
  '1-2': 'eulsol', '1-4': 'noel', '1-6': 'danbi', '1-7': 'ureuk',
  '2-1': 'manchun', '2-2': 'heukchi', '2-3': 'ondal', '2-4': 'seondeok', '2-6': 'eulpaso', '2-7': 'seolwon', '2-8': 'gyebaek', '2-9': 'eulji',
  '3-1': 'hwanung', '3-2': 'luka', '3-4': 'astra', '3-6': 'lumina', '3-8': 'arc09',
  '4-1': 'codezero', '4-2': 'yakseon'
};
const FIRST_EXTRAS = {
  '1-1': { potion_0: 2 },
  '1-3': { pill_0: 1, stones: 3 },
  '1-5': { sinbi_0: 2 },
  '1-8': { beast: 'dokkaebi', pill_1: 1, stones: 5 },
  '2-5': { pill_1: 1, bookRandom: true },
  '2-9': { pill_2: 1, stones: 8 },
  '3-5': { pill_2: 1, bookRandom: true },
  '3-9': { pill_3: 1, bookRandom: true },
  '3-10': { pill_3: 1, stones: 12 },
  '4-4': { pill_4: 1, bookRandom: true },
  '4-5': { pill_5: 1, stones: 20, coins: 1000 }
};

/* 난이도 스케일 — 1~16 완만, 17(2-9)부터 급상승 */
function stageScale(n) {
  if (n <= 16) return { hp: 1 + 0.10 * (n - 1), atk: 1 + 0.07 * (n - 1), def: 1 + 0.06 * (n - 1) };
  return { hp: 4.3 + 0.15 * (n - 17), atk: 2.95 + 0.095 * (n - 17), def: 2.15 + 0.075 * (n - 17) };
}
const TYPE_MULT = { normal: { hp: 1, atk: 1, def: 1 }, elite: { hp: 2.3, atk: 1.35, def: 1.25 }, boss: { hp: 3.2, atk: 1.5, def: 1.4 } };
const TYPE_NAMES = { normal: '일반', elite: '엘리트', boss: '보스' };

/* ---------- 난이도 상향 패치 (2026-12-21 길동님 지시: "게임중 몹이 너무 약해" → "훨씬 피통을 키우자" → "10배" + "방어력도 올리고") ----------
   기존 맵(32스테이지)·스케일 곡선은 그대로 두고, 모든 적(일반·엘리트·보스·천마탑) 생성 시 아래 배율을 적용한다.
   - HP  ×10  : 1-1부터도 한 방 컷 없이 치고받고, 엘리트·보스는 실드 브레이크·궁합·필살기 총동원 장기전
   - ATK ×1.5 : 아군이 첫 턴에 원킬 당하지 않고 버티며 치고받을 수 있는 선
   - DEF ×3.5 : 장비 강화·무공 레벨·브레이크로 뚫는 체감 (dealDamage 최소 피해 15% 보장 → 0·1뎀으로 막히지 않음)
   - 실드   : 엘리트 5칸(17스테이지 이후 6칸) · 보스 8칸
   기존 저장 데이터(localStorage)에도 즉시 적용되도록 buildEnemies() 공식 안에서 곱한다. */
const ENEMY_HP_MULT = 10;
const ENEMY_ATK_MULT = 1.5;
const ENEMY_DEF_MULT = 3.5;
const SHIELD_PIPS = { elite: 5, eliteHard: 6, boss: 8 };
function shieldMaxForStage(stage) {
  if (!stage) return 0;
  const hard = !!stage.towerFloor || stage.cum >= 17;
  if (stage.type === 'boss') return SHIELD_PIPS.boss;
  if (stage.type === 'elite') return hard ? SHIELD_PIPS.eliteHard : SHIELD_PIPS.elite;
  return 0;
}

function recPowerFor(n, type) {
  const base = n <= 16 ? 380 + 85 * n : 3000 + 420 * (n - 16);
  const m = type === 'elite' ? 1.3 : type === 'boss' ? 1.6 : 1;
  return Math.round(base * m / 10) * 10;
}

const STAGES = STAGE_DEFS.map((d, i) => {
  const [id, name, type, enemies] = d;
  const ch = parseInt(id.split('-')[0], 10);
  const idx = parseInt(id.split('-')[1], 10);
  const cum = i + 1;
  return {
    id, name, type, enemies, ch, idx, cum,
    rec: recPowerFor(cum, type),
    firstCoins: type === 'normal' ? 100 : type === 'elite' ? 200 : 400,
    firstBook: FIRST_BOOKS[id] || null,
    firstExtra: FIRST_EXTRAS[id] || null,
    hardZone: cum >= 17
  };
});
const STAGE_MAP = {}; STAGES.forEach(s => { STAGE_MAP[s.id] = s; });

/* ---------- 유튜브 15초 시청 보상 (content_attribution_map.json 최신 공개 쇼츠) ---------- */
const SHORTS = [
  { ch: '보노 · 길동보노', handle: '@길동보노', title: "보일러 '외출' 버튼, 절전 버튼 아닙니다 | 겨울 원리 ⑤", id: 'e_53g-0Oc78', color: '#4dc3ff', contentId: 'winter-05' },
  { ch: '하루한입 건강', handle: '@haru_hanip_health', title: '실내 습도 40% 아래, 코 점막 방어막이 무너진다 | 하루한입 건강 ⑪', id: 'gTtKWBe9EUM', color: '#7ee787', contentId: 'health-11' },
  { ch: '웃고있는AI', handle: '@smiling_ai_kr', title: 'AI를 학습시킨 목소리는, 사람의 것이 아니었다 | 코드 제로 EP.08', id: '4CIdEVaROKc', color: '#ff7b6b', contentId: 'codezero-ep08' },
  { ch: 'SnapLaugh', handle: '@snaplaugh_shorts', title: 'The Heater Woke Up — He Turned It Off. It Turned Back On. #shorts', id: 'Or7DUU3wZ-I', color: '#ffd166', contentId: 'global-comedy-09' },
  { ch: '삼전닉스 데일리', handle: '@samjeonnix_daily', title: '마이크론 -6.22% 급락…美 반도체 랠리 꺾였다 (12/18 총정리)', id: 'QYkyNiXLjuE', color: '#b197ff', contentId: 'samjeon-17' }
];
const YT_REWARD = 80;
const YT_SECONDS = 15;

/* ---------- 도감 수집 보너스 ---------- */
const CODEX_TIERS = [
  { pct: 10, bonus: { atk: 2 }, reward: 200, name: '첫 수집가' },
  { pct: 25, bonus: { hp: 4 }, reward: 300, name: '견문을 넓히다' },
  { pct: 40, bonus: { def: 5 }, reward: 500, name: '박물사' },
  { pct: 55, bonus: { atk: 5 }, reward: 600, name: '무공 수집가' },
  { pct: 70, bonus: { spd: 5 }, reward: 800, name: '신화의 기록자' },
  { pct: 85, bonus: { all: 6 }, reward: 1200, name: '천부의 현자' },
  { pct: 100, bonus: { all: 12 }, reward: 2000, name: '만물의 도감' }
];

/* 일일 한도 */
const DAILY_LIMITS = { elite: 8, boss: 3 };

/* 상점 목록 */
const SHOP_ITEMS = [
  ...PILLS.map(p => ({ id: p.id, name: p.name, desc: p.desc, price: p.price, currency: 'gold', tag: '승급환' })),
  ...POTIONS.map(p => ({ id: p.id, name: p.name, desc: p.desc, price: p.price, currency: 'gold', tag: '치료약' })),
  ...SINBI.map(s => ({ id: s.id, name: s.name, desc: s.desc, price: s.price, currency: 'gold', tag: '신비환' })),
  { id: 'stones5', name: '강화석 ×5', desc: '장비 강화에 쓰이는 강화석 5개', price: 450, currency: 'gold', tag: '재료' },
  { id: 'bookbox', name: '무공법서 두루마리', desc: '아직 익히지 못한 비급 1종을 무작위로 획득', price: 450, currency: 'coins', tag: '비급' }
];

/* ---------- 비밀 암호(쿠폰) — 유튜브 쇼츠 고정댓글 연동용 ---------- */
const COUPONS = {
  KMYTH2026: { coins: 500, stones: 5, note: '천부인 RPG 공식 출시 기념 암호' },
  CODEZERO: { coins: 300, stones: 3, note: '웃고있는AI 「코드 제로」 콜라보 암호' },
  BONO100: { coins: 300, stones: 3, note: '보노 채널 암호' },
  SNAPLAUGH: { coins: 300, stones: 3, note: 'SnapLaugh 글로벌 코미디 암호' },
  HEALTH100: { coins: 300, stones: 3, note: '하루한입 건강 암호' },
  SAMJEON100: { coins: 300, stones: 3, note: '삼전닉스 데일리 암호' }
};
const MERCENARY_DAILY = 1;

/* ---------- 신수 진화 (1단계 유체 → 2단계 성체 → 3단계 신화 각성) ---------- */
const BEAST_EVO = [
  { stage: 1, name: '유체', title: '1단계 · 유체', desc: '갓 태어난 신수의 모습', buffMult: 1, activeMult: 1, cost: null },
  { stage: 2, name: '성체', title: '2단계 · 성체', desc: '버프 ×1.25 · 강림 위력 ×1.35', buffMult: 1.25, activeMult: 1.35, cost: { stones: 20, gold: 1000, shard: 1, stoneNoShard: 30 } },
  { stage: 3, name: '신화 각성', title: '3단계 · 신화 각성', desc: '버프 ×1.6 · 강림 위력 ×1.8', buffMult: 1.6, activeMult: 1.8, cost: { stones: 60, gold: 4000, shard: 2, stoneNoShard: 90 } }
];

/* 스테이지 보상 확률 정보 (UI 표시용) */
const DROP_INFO = {
  normal: '골드 · 경험치 · 소량의 치료약/신비환 · 낮은 확률로 비급·장비(무명~명품)',
  elite: '천부옥 코인 확정 · 골드 · 치료약/신비환 · 비급/장비(명품~보구) · 승급환',
  boss: '천부옥 코인 대량 확정 · 승급환 · 비급 · 장비(보구~영기)'
};

/* =====================================================================
   🏆 천하제일 랭킹 — 시뮬레이션 K-삼국 랭커 24명 (정적 웹 / 추후 Supabase pvp_decks 호환)
   ===================================================================== */
const RANK_DEFAULT_NAME = '천부인 후계자';
const RANKER_DEFS = [
  { id: 'r01', name: '환웅천제', title: '천하제일인', power: 32400, stage: '4-5', stageCum: 32, tower: 60, pts: 4820, chars: ['hwanung', 'arc09', 'yakseon', 'danbi', 'seondeok'], lv: 62, realm: 6, star: 5 },
  { id: 'r02', name: '천마검성', title: '마교 교주', power: 28900, stage: '4-5', stageCum: 32, tower: 56, pts: 4310, chars: ['eulsol', 'noel', 'luka', 'astra', 'ureuk'], lv: 58, realm: 6, star: 5 },
  { id: 'r03', name: '태백검선', title: '은하 문주', power: 25600, stage: '4-4', stageCum: 31, tower: 52, pts: 3980, chars: ['arc09', 'astra', 'lumina', 'luka', 'danbi'], lv: 55, realm: 6, star: 4 },
  { id: 'r04', name: '고구려의 별', title: '을지문덕 후예', power: 21800, stage: '4-3', stageCum: 30, tower: 49, pts: 3520, chars: ['eulji', 'gyebaek', 'eulsol', 'danbi', 'noel'], lv: 52, realm: 5, star: 4 },
  { id: 'r05', name: '백제 최후의 검', title: '계백의 후예', power: 19500, stage: '4-2', stageCum: 29, tower: 45, pts: 3210, chars: ['gyebaek', 'eulsol', 'manchun', 'danbi', 'ureuk'], lv: 50, realm: 5, star: 4 },
  { id: 'r06', name: '달빛 궁수', title: '백아궁 계승자', power: 17600, stage: '4-1', stageCum: 28, tower: 43, pts: 2950, chars: ['noel', 'ureuk', 'danbi', 'eulsol', 'seondeok'], lv: 48, realm: 5, star: 4 },
  { id: 'r07', name: '신라의 여왕', title: '선덕의 빛', power: 15800, stage: '3-10', stageCum: 27, tower: 40, pts: 2720, chars: ['seondeok', 'danbi', 'noel', 'mireu', 'ureuk'], lv: 45, realm: 5, star: 3 },
  { id: 'r08', name: '거울회 추적자', title: '그림자 사냥꾼', power: 14200, stage: '3-9', stageCum: 26, tower: 38, pts: 2480, chars: ['heukchi', 'ureuk', 'noel', 'eulsol', 'manchun'], lv: 43, realm: 5, star: 3 },
  { id: 'r09', name: '도깨비 사냥꾼', title: '요괴 퇴치사', power: 13100, stage: '3-8', stageCum: 25, tower: 36, pts: 2300, chars: ['manchun', 'eulsol', 'danbi', 'noel', 'heukchi'], lv: 41, realm: 4, star: 3 },
  { id: 'r10', name: '가야의 가객', title: '12현의 주인', power: 12200, stage: '3-7', stageCum: 24, tower: 35, pts: 2150, chars: ['ureuk', 'noel', 'danbi', 'seolwon', 'eulpaso'], lv: 40, realm: 4, star: 3 },
  { id: 'r11', name: '신궁의 명사수', title: '백발의 사수', power: 10600, stage: '3-6', stageCum: 23, tower: 32, pts: 1950, chars: ['seolwon', 'noel', 'ureuk', 'eulsol', 'danbi'], lv: 38, realm: 4, star: 3 },
  { id: 'r12', name: '고구려 철기장', title: '철갑 명장', power: 9200, stage: '3-5', stageCum: 22, tower: 30, pts: 1760, chars: ['eulji', 'eulsol', 'manchun', 'gyebaek', 'danbi'], lv: 36, realm: 4, star: 3 },
  { id: 'r13', name: '낭랑의 후예', title: '화랑의 검', power: 7900, stage: '3-4', stageCum: 21, tower: 28, pts: 1580, chars: ['nangrang', 'noel', 'eulsol', 'danbi', 'ureuk'], lv: 34, realm: 3, star: 3 },
  { id: 'r14', name: '마녀 홍련', title: '붉은 저주의 대가', power: 6800, stage: '3-3', stageCum: 20, tower: 26, pts: 1400, chars: ['hongryeon', 'seondeok', 'danbi', 'mireu', 'noel'], lv: 32, realm: 3, star: 3 },
  { id: 'r15', name: '하늘의 점성관', title: '별을 읽는 자', power: 5800, stage: '3-2', stageCum: 19, tower: 24, pts: 1250, chars: ['seondeok', 'danbi', 'ureuk', 'noel', 'eulsol'], lv: 30, realm: 3, star: 2 },
  { id: 'r16', name: '광개토의 기상', title: '천하를 품은 자', power: 4900, stage: '3-1', stageCum: 18, tower: 22, pts: 1100, chars: ['ondal', 'eulsol', 'danbi', 'noel', 'manchun'], lv: 28, realm: 3, star: 2 },
  { id: 'r17', name: '관문의 수호자', title: '들모루 검객', power: 4100, stage: '2-9', stageCum: 17, tower: 20, pts: 960, chars: ['eulsol', 'danbi', 'noel', 'ureuk', 'heukchi'], lv: 26, realm: 2, star: 2 },
  { id: 'r18', name: '간계골 의병장', title: '을지 후예의 벗', power: 3400, stage: '2-8', stageCum: 16, tower: 18, pts: 820, chars: ['eulsol', 'danbi', 'manchun', 'noel', 'ureuk'], lv: 24, realm: 2, star: 2 },
  { id: 'r19', name: '가야 악사', title: '청풍의 선율', power: 2850, stage: '2-7', stageCum: 15, tower: 16, pts: 700, chars: ['ureuk', 'noel', 'danbi', 'eulsol', 'dolsoe'], lv: 22, realm: 2, star: 2 },
  { id: 'r20', name: '산채 두목', title: '숯가마 산적', power: 2350, stage: '2-6', stageCum: 14, tower: 14, pts: 590, chars: ['manchun', 'heukchi', 'eulsol', 'danbi', 'bau'], lv: 20, realm: 2, star: 1 },
  { id: 'r21', name: '초보 무사', title: '갓 검을 잡은 자', power: 1750, stage: '2-4', stageCum: 12, tower: 12, pts: 470, chars: ['eulsol', 'danbi', 'noel', 'ureuk', 'dolsoe'], lv: 18, realm: 1, star: 1 },
  { id: 'r22', name: '떠돌이 약초꾼', title: '산길의 길잡이', power: 1300, stage: '2-2', stageCum: 10, tower: 10, pts: 360, chars: ['danbi', 'mireu', 'eulsol', 'noel', 'ureuk'], lv: 15, realm: 1, star: 1 },
  { id: 'r23', name: '마을 견습생', title: '들모루 소년', power: 950, stage: '1-7', stageCum: 7, tower: 8, pts: 260, chars: ['eulsol', 'danbi', 'noel', 'ureuk', 'bau'], lv: 12, realm: 1, star: 1 },
  { id: 'r24', name: '천부인 지망생', title: '꿈 많은 신입', power: 720, stage: '1-5', stageCum: 5, tower: 6, pts: 180, chars: ['eulsol', 'danbi', 'noel', 'ureuk', 'dolsoe'], lv: 10, realm: 0, star: 1 }
];
/* 랭킹 축: power(전투력) · stage(최고 스테이지) · tower(천마탑) · pvp(비무 포인트) */
const RANK_REWARDS_ONETIME = [
  { key: 'top10', rank: 10, name: 'Top 10', title: '『천하십걸』', coins: 500, stones: 5 },
  { key: 'top3', rank: 3, name: 'Top 3', title: '『천하삼절』', coins: 1200, stones: 12 },
  { key: 'first', rank: 1, name: '1위', title: '『천하제일인』', coins: 3000, stones: 30 }
];
const RANK_DAILY_TIERS = [
  { max: 1, coins: 300, stones: 5, label: '1위' },
  { max: 3, coins: 200, stones: 3, label: '2~3위' },
  { max: 10, coins: 120, stones: 2, label: '4~10위' },
  { max: 50, coins: 60, stones: 1, label: '11~50위' }
];
const RANK_DAILY_DEFAULT = { coins: 30, stones: 0, label: '51위 이하' };
const PVP_REWARD = { coins: 60, stones: 1, dailyLimit: 5, winBase: 18, winGiant: 28, lose: 5 };

/* =====================================================================
   v3 추가 데이터 — 스토리 컷신 · SD 속마음 · 돌파단 퀘스트 · 운영자 규칙
   ===================================================================== */

/* ---------- 메인 스토리 「K-신화 판타지극」 (스테이지 첫 클리어 시 컷신) ---------- */
const STORY = {
  '1-1': [
    { w: 'narr', t: '역병이 지나간 산골 마을, 돌모루. 사람들은 하나둘 쓰러지고 있었다.' },
    { w: 'danbi', t: '오빠! 저 이상한 빛… 천부인이 깨어나고 있어!' },
    { w: 'eulsol', t: '천부인? 우리 창고에 굴러다니던 그 청동거울 말이야?' },
    { w: 'danbi', t: '내가 예언했잖아. 「거울이 빛나면 오빠가 시스템을 각성한다」고.' },
    { w: 'eulsol', t: '그건 예언이 아니라 그냥 눈앞에 벌어진 일을 말한 거 아니었어…? 아무튼 간다!' },
    { w: 'narr', t: '— 천부인 각성! 「만배반환」: 받은 것을 만 배로 돌려준다.' }
  ],
  '1-2': [
    { w: 'noel', t: '백제의 각궁, 진노을. 너희가 그 천부인 아이들이구나?' },
    { w: 'danbi', t: '활 솜씨… 마을 최고야! 우리 같이 가자!' },
    { w: 'noel', t: '쓸모 있어 보이니 따라가 주지. 대신 활시위 앞에서는 뒤로 물러서 있어.' },
    { w: 'eulsol', t: '오케이. 나는 1열에서 맞아주는 담당이니까.' }
  ],
  '1-4': [
    { w: 'narr', t: '징발대장을 꺾자, 쓰러진 산적의 품에서 거울 문양의 푯말이 떨어졌다.' },
    { w: 'eulsol', t: '거울회…? 역병이 자연 발생이 아니라 누가 퍼뜨린 거라고?' },
    { w: 'noel', t: '징발 대장이 「거울의 추적자」에게 보고하던 말이 들렸어. 천부인을 찾고 있다더군.' },
    { w: 'danbi', t: '그럼 우리, 표적이 된 거네. 딱 좋아. 찾아오면 정면으로 받아주자.' }
  ],
  '1-7': [
    { w: 'ureuk', t: '후후, 젊은 친구들. 이 소리 좀 들어보게나. 가야금 한 줄로 망령이 고개를 숙이지.' },
    { w: 'eulsol', t: '우륵 선생님…! 그런데 방금 그 음은 아직망령들이 다 죽었는데 다시 나오는 거 아니에요?' },
    { w: 'ureuk', t: '진혼곡은 삼국시대부터 반복 재생이 기본이지. 기력도 +3씩 회복된다네.' },
    { w: 'danbi', t: '현실 체크: 이 할아버지, 방금 기력 +10 아껴드리려고 일부러 한 음 쉬었어요.' }
  ],
  '1-8': [
    { w: 'narr', t: '역병 귀왕이 무너지자, 마을에 깃들었던 푸른 불꽃이 하나 둘 피어났다.' },
    { w: 'narr', t: '— 수호신수 「한국 도깨비불 신수」 강림!' },
    { w: 'eulsol', t: '도깨비불이… 우리 편이라고? 어제 물뿌려서 꺼버린 불인데.' },
    { w: 'danbi', t: '오빠, 물 뿌리는 꿈은 꿨나 보네요. 현실은 이 도깨비가 오늘 우리를 살렸습니다.' },
    { w: 'narr', t: '제1장 「돌모루의 역병」 완료 — 다음은 안개 낀 물레방앗간 협곡이다.' }
  ],
  '2-1': [
    { w: 'manchun', t: '거친 거울, 만춘. 큰 철퇴 하나면 앞길은 내가 열어주지.' },
    { w: 'eulsol', t: '와, 철퇴가 사람만 하네!' },
    { w: 'manchun', t: '방어는 내게 맡기고, 뒤에 있는 녀석들은 목소리만 내게.' },
    { w: 'danbi', t: '목소리만…? 오빠, 그거 우리한테 하는 말이에요?' }
  ],
  '2-2': [
    { w: 'heukchi', t: '…거울회의 배신자, 흑치. 내 검이 가리키는 곳이 이제 너희 편이다.' },
    { w: 'eulsol', t: '믿어도 되는 거야? 방금까지 우리 뒤통수를 노렸잖아.' },
    { w: 'heukchi', t: '배신은 내 전공이다. 이번엔 거울회 것을 배신한다.' },
    { w: 'danbi', t: '흑치 씨, 그 대사 외울 필요 없었어요. 그냥 같이 가요.' }
  ],
  '2-5': [
    { w: 'narr', t: '큰도깨비 장수가 쓰러지며 복슬복슬한 도깨비 패거리가 길을 열었다.' },
    { w: 'eulsol', t: '아까 도깨비불이랑 비슷한 냄새 나는데? 친척인가?' },
    { w: 'danbi', t: '오빠, 아무 동물이나 친척이라고 부르면 안 돼요. 사람들이 진짜 봐요.' }
  ],
  '2-9': [
    { w: 'narr', t: '이무기 왕의 비늘이 터지자, 협곡의 안개가 걷히며 거대한 거울이 드러났다.' },
    { w: 'narr', t: '거울 속 환웅·대각 — 천부인의 수호신이, 이번엔 우리를 가리키고 있다.' },
    { w: 'eulsol', t: '잠깐. 우리 편이라던 환웅이… 거울회를 이끌고 있었다고?' },
    { w: 'heukchi', t: '거울회는 환웅을 막는 조직이 아니었다. 환웅이 만든 시험이다.' },
    { w: 'danbi', t: '오빠, 17스테이지 반전이라더니… 진짜 반전이네요. 나, 예언에 이런 건 없었는데.' },
    { w: 'eulsol', t: '괜찮아. 예언 밖 전개는 우리가 쓴다. 어차피 우리가 제일 세잖아.' }
  ],
  '3-1': [
    { w: 'narr', t: '태백 중력 수련장. 하늘에 뜬 석주들이 낯선 이들을 내려다본다.' },
    { w: 'eulsol', t: '몸이 무거워…! 중력이 두 배야!' },
    { w: 'danbi', t: '오빠, 이 정도면 성장 아직 안 하신 거예요? 저는 가볍던데요.' },
    { w: 'eulsol', t: '…선덕 누나, 저 여동생 입 좀 다물게 해 줄 수 있어?' }
  ],
  '3-5': [
    { w: 'narr', t: '철갑 수련생의 갑옷이 갈라지며, 태백의 룬이 파란 불빛을 뿜었다.' },
    { w: 'eulsol', t: '수련생이 이 정도로 강하다고? 대체 뭘 배우는 곳이야 여기.' },
    { w: 'danbi', t: '중력 적응 훈련이래요. 오빠한테 딱 좋겠다. 무거우면 기억도 무거워지니까.' }
  ],
  '3-10': [
    { w: 'narr', t: '태백 골렘왕이 무릎을 꿇자, 하늘의 석주들이 일제히 길을 열었다.' },
    { w: 'narr', t: '— 제3장 완료. 다음은 불타는 석을성, 최종결전이다.' },
    { w: 'eulsol', t: '석을성. 거울회의 본거지가… 환웅의 시험장이라고?' },
    { w: 'heukchi', t: '환웅·대각은 심판을 받으려는 자다. 우리가 가서 마무리하자.' },
    { w: 'danbi', t: '오빠, 마지막이래요. 화 좀 풀어. 지금까지 보정 다 받았어요.' }
  ],
  '4-1': [
    { w: 'narr', t: '불타는 석을성 성문 앞. 성벽 위로 거울회 병사들이 빽빽하다.' },
    { w: 'eulsol', t: '시작하자. 여기까지 온 김에 끝까지 간다.' },
    { w: 'noel', t: '활은 내가 열어줄게. 성문을 뚫고 들어가!' }
  ],
  '4-4': [
    { w: 'narr', t: '거친 거울 앞에 선 것은… 또 다른 만춘이었다.' },
    { w: 'manchun', t: '거울 속의 나라니. 철퇴가 좀 더 크군.' },
    { w: 'eulsol', t: '만춘 형, 저거 이길 자신 있어?' },
    { w: 'manchun', t: '내가 나보다 약하면 모를까. 저건 내 주먹 씨를 안 받았다.' }
  ],
  '4-5': [
    { w: 'hwanung', t: '천부인의 주인이여, 여기까지 왔구나. 나는 심판을 기다리는 거울일 뿐.' },
    { w: 'eulsol', t: '환웅… 아니, 환웅·대각. 네가 시험을 만들었어도, 우리는 통과한다.' },
    { w: 'danbi', t: '오빠가 각성한 뒤로 아직 한 번도 진 게 없어요. 예언보다는 실적이 확실하죠.' },
    { w: 'hwanung', t: '좋다. 이 거울을 깨고, 진짜 천부인의 힘을 보여라!' },
    { w: 'narr', t: '— 최종결전. K-신화 판타지극의 마지막 막이 오른다.' }
  ]
};

/* ---------- 전투 중 SD 속마음/팩폭 · 콜라보 드립 ---------- */
const SD_LINES = {
  hwawol: ['부채 한 번에 봄꽃이 피고, 두 번에 불꽃이 진다~ 🪭🔥', '아저씨, 그렇게 귀엽게 쳐다보면… 다칠라? 💋', '환술은 눈이 아니라 마음을 속이는 거란다.'],
  cheongun: ['청운(靑雲) — 구름을 가르는 한 검. ⚡', '번개는 기다리지 않는다. 내가 먼저 베고, 소리는다음이다.', '…호흡이 흐트러졌군. 다시 서라.'],
  general: [
    '여기… 삼국시대 아니고?', '오늘도 무사히 이기는 계산이야.', '받은 것을 만 배로 돌려주자.', '쟤네 약점이 보여…!',
    '쇠처럼 생각하면 이길 수 있어.', '도깨비불도 우리 편이야!', '이건 계산에 없었는데… 뭐, 되면 되지.'
  ],
  danbi: [
    '오빠, 그거 스킬이 아니라 평타 세 번이에요.', '현실 체크: 기력 0%는 마법이 아니라 휴식입니다.',
    '예언보다 빡센 건 오빠의 무작정 돌격이에요.', '지금 이겼다고 좋아할 시점 아니에요. 다음 맵 더 세요.'
  ],
  eulsol: [
    '선! 풍! 천부인!', '이 정도는 내 몸이 기억한다.', '한 번 맞으면 만 배로 돌려준다, 진짜로.'
  ],
  arc09: ['이 세계에 전력이 아니라 기(氣)라… 데이터가 부족하다.', '레이저 랜스는 여전히 최신 사양이다.', '좌표 고정 — 육체를 가진 적은 반응이 느리군.'],
  astra: ['성좌는 이미 이 승리를 예측했다.', '우주에서도 이런 화력은 흔치 않다.', '블랙홀이 삼키지 못하는 일격이다.'],
  luka: ['박자 좋은데? 한 박자 더 빠르게 간다!', '음속보다 빠르면 맞을 일도 없지.', '네온은 언제나 켜져 있다.'],
  lumina: ['이 세계의 연금술은… 대충 만들어도 되나 보네?', '현자의 돌은 어떤 차원에서도 통한다.', '차원의 문이 열렸어. 계산은 끝났다.'],
  codezero: ['이 전투의 코드는 이미 읽었어.', '명령은 내 목소리로 — 지금이 최적 타이밍이야. 노에마.', '데이터 예측: 승률 99.2%. 0.8%는 오빠 변수.'],
  yakseon: ['한 입의 약초가 하루를 살린다. 오늘도 건강.', '몸이 먼저다. 피가 얼마 안 남았어요.', '도리·도리! 하루한입!']
};

/* ---------- 챕터 보스 격파 시네마틱(승리 결과에 표시) ---------- */
const BOSS_CINEMATICS = {
  '1-8': { title: '제1장 완료 · 역병 귀왕 격파!', sub: '돌모루의 역병이 걷혔다', quote: '도깨비불이 우리 편이래. …어제 물 뿌려서 미안해.' },
  '2-9': { title: '제2장 완료 · 이무기 왕 격파!', sub: '안갯속 협곡의 진실 — 거울 속 환웅·대각', quote: '우리 편이던 신이 적이 되다니. 다음은 태백이다.' },
  '3-10': { title: '제3장 완료 · 태백 골렘왕 격파!', sub: '하늘의 석주가 길을 열었다', quote: '중력 두 배, 우리 팀은 어쩐지 세 배로 컸다.' },
  '4-5': { title: '최종결전 승리 · 환웅·대각 격파!', sub: '천부인의 진정한 주인이 되다', quote: '천부인 RPG — 이야기는 여기까지. 이제 무한에 도전하자!' }
};

/* ---------- 경지 돌파단 퀘스트 (확률 드롭) ---------- */
const BREAK_QUEST_RATE = 40;      // 기본 드롭 확률(%) — 엘리트 40 / 보스 45 / 천마탑 45
const BREAK_BOOST_PCT = 35;       // 유튜브 15초 시청 선택형 부스트(+35%p)
const BREAK_QUESTS = [
  { realm: 0, pillId: 'pill_0', title: '이류 돌파단 퀘스트', desc: '돌모루의 역병을 잠재우고 이류로 오른다',
    stages: ['1-4', '1-7', '1-8'], towerFloors: [5], rate: 40 },
  { realm: 1, pillId: 'pill_1', title: '일류 돌파단 퀘스트', desc: '협곡의 주인을 꺾고 일류가 된다',
    stages: ['2-5', '2-8', '2-9'], towerFloors: [10], rate: 40 },
  { realm: 2, pillId: 'pill_2', title: '절정 돌파단 퀘스트', desc: '태백의 시험을 통과하고 절정에 오른다',
    stages: ['3-5', '3-9', '3-10'], towerFloors: [15], rate: 40 },
  { realm: 3, pillId: 'pill_3', title: '초절정 돌파단 퀘스트', desc: '석을성의 문을 부수고 초절정이 된다',
    stages: ['4-2', '4-3', '4-4'], towerFloors: [20], rate: 45 },
  { realm: 4, pillId: 'pill_4', title: '화경 돌파단 퀘스트', desc: '거울의 끝에 닿아 화경에 든다',
    stages: ['4-4', '4-5'], towerFloors: [25], rate: 45 },
  { realm: 5, pillId: 'pill_5', title: '현경 돌파단 퀘스트', desc: '천외의 거울을 깨고 현경에 오른다',
    stages: ['4-5'], towerFloors: [30], rate: 45 }
];
function breakQuestForRealm(realm) { return BREAK_QUESTS.find(q => q.realm === realm) || null; }
function breakQuestStageInfo(stageId) {
  for (const q of BREAK_QUESTS) { if (q.stages.includes(stageId)) return q; }
  return null;
}

/* ---------- 닉네임 규칙 · 운영자 마스터(단 1명) ---------- */
const NICK_BLOCK_WORDS = ['운영자', '관리자', 'gm', 'admin', 'administrator', 'master', '개발자', '반짝이운영', '반짝이', '운영팀', '고객센터', '공식', 'staff', 'moderator'];
const NICK_MAX = 12;
/* 마스터 코드는 평문 저장 대신 SHA-256 해시로만 비교한다 (소스 노출 방지) */
const MASTER_CODE_SHA256 = '243e217faafde69073cc1eef51868bb04bc5b70f941993fea8f10391241d011b';
const MASTER_TITLE = '👑 운영자';
const NICK_SUGGEST = ['천부인 후계자', '무림의 별', '돌모루 검객', '만배반환 대협', '천부인 주인', '태백의 바람', '도깨비불 친구', '화경의 검'];
