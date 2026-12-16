/* 톡피드 — 데이터 어댑터 (store.js)
 *
 *  ┌───────────────────────────────────────────────────────────────────┐
 *  │  백엔드 연동 준비 완료 (Supabase 무료 티어)                        │
 *  │                                                                   │
 *  │  지금은 LocalAdapter 가 눈에 보이는 앱을 완성하는 체험 모드입니다. │
 *  │  아래 CFG.supabaseUrl 과 CFG.supabaseAnonKey 두 줄만 채우면       │
 *  │  SupabaseAdapter 로 자동 전환되어 모든 방문자가 같은 피드를        │
 *  │  실시간(12초 폴링)으로 공유합니다.                                  │
 *  │                                                                   │
 *  │  준비 순서:                                                        │
 *  │   1) supabase.com 무료 프로젝트 생성                              │
 *  │   2) SQL Editor 에서 talk/supabase-schema.sql 실행               │
 *  │   3) Project Settings → API 의 Project URL / anon key 복사        │
 *  │   4) 아래 두 값에 붙여 넣고 커밋·배포                              │
 *  └───────────────────────────────────────────────────────────────────┘
 */
(function (global) {
  'use strict';

  var CFG = {
    supabaseUrl: '',      /* 예: https://abcdefgh.supabase.co  (끝의 / 는 없어도 됩니다) */
    supabaseAnonKey: '',  /* 예: eyJhbGciOiJIUzI1NiIsInR5cCI6... (anon public key) */
    pollMs: 12000         /* Supabase 연결 시 새 글 확인 주기(ms) */
  };

  var LOCAL_KEY = 'talkfeed.local.v1';
  var PREFS_KEY = 'talkfeed.prefs.v1';

  var TOPICS = ['일상', '고민', '동네', '취미', '부업'];
  var REGIONS = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];

  /* ─────────────────────────── 금칙어 필터 ───────────────────────────
   * 욕설·성적 유인·금전 요구·외부 연락처/링크 유도 단어를 1차 차단합니다.
   * 공백·특수문자를 지운 압축 문자열로도 비교해 우회 표기를 줄입니다. */
  var BANNED_WORDS = [
    /* 욕설·비하 */
    '시발', '씨발', 'ㅅㅂ', '병신', 'ㅂㅅ', '개새끼', '좆', '꺼져', '미친년', '미친놈', '빡대가리',
    /* 성적 유인 */
    '섹스', '야동', '음란', '조건만남', '원나잇', '성인방', '19금방', '몸매보고', '야한거',
    /* 금전·사기 유인 */
    '대출', '토토', '카지노', '배팅', '코인리딩', '리딩방', '수익보장', '고수익', '선입금', '계좌이체', '먹튀', '알바비',
    /* 외부 연락처·채널 유도 */
    '텔레그램', '텔레', '오픈채팅', '카카오톡', '카톡', '위챗', '단톡', '채널초대', '디엠주세요', 'dm주세요',
    /* 링크 */
    'http://', 'https://', 'www.', '.com', '.net', '.kr', 'bit.ly', 't.me/'
  ];

  function compact(s) {
    return String(s).toLowerCase().replace(/[\s\u200b-\u200d\ufeff.*~_\-|]+/g, '');
  }

  /* 텍스트에서 걸린 금칙어 목록을 돌려줍니다(없으면 빈 배열). */
  function checkBanned(text) {
    var raw = String(text || '').toLowerCase();
    var packed = compact(raw);
    var hits = [];
    for (var i = 0; i < BANNED_WORDS.length; i++) {
      var w = BANNED_WORDS[i];
      var hit;
      if (w === '.com' || w === '.net' || w === '.kr') hit = raw.indexOf(w) !== -1;
      else if (w.indexOf('://') !== -1 || w.indexOf('www.') === 0) hit = raw.indexOf(w) !== -1;
      else hit = packed.indexOf(compact(w)) !== -1;
      if (hit) hits.push(w);
    }
    /* 짧은 단어가 긴 단어에 포함되면 긴 단어만 남김 (텔레그램 + 텔레) */
    var out = hits.filter(function (w) {
      return !hits.some(function (o) { return o !== w && o.length > w.length && o.indexOf(w) !== -1; });
    });
    return out;
  }

  /* ─────────────────────────── 샘플 데이터 ─────────────────────────── */
  function seedData() {
    var m = 60000;
    var now = Date.now();
    var posts = [
      { id: 'seed-01', nickname: '호빵한입', region: '서울', topic: '일상', text: '퇴근길에 편의점에서 호빵 사 먹는 게 요즘 낙이에요. 겨울 되니까 확실히 좋네요.', likes: 14, createdAt: now - 4 * m },
      { id: 'seed-02', nickname: '주말카페', region: '경기', topic: '동네', text: '수원 인계동 근처에 조용히 커피 마시기 좋은 카페 아시는 분 있나요? 주말에 가 보려고요.', likes: 6, createdAt: now - 12 * m },
      { id: 'seed-03', nickname: '다시한번', region: '부산', topic: '고민', text: '이직 준비를 시작했는데 서른 중반에 도전해도 될까요? 비슷한 경험 있으신 분 조언 부탁드려요.', likes: 21, createdAt: now - 27 * m },
      { id: 'seed-04', nickname: '필름한장', region: '대구', topic: '취미', text: '요즘 필름카메라에 입문했어요. 현상소 추천이나 초보가 알면 좋은 팁 있으면 나눠 주세요!', likes: 9, createdAt: now - 45 * m },
      { id: 'seed-05', nickname: '퇴근후두시간', region: '서울', topic: '부업', text: '퇴근 후 두 시간으로 블로그 글 하나씩 쓰고 있어요. 아직 수익은 없지만 루틴 만들기가 목표입니다.', likes: 18, createdAt: now - 68 * m },
      { id: 'seed-06', nickname: '눈오는아침', region: '인천', topic: '일상', text: '오늘 아침 눈이 살짝 왔네요. 출근길 미끄러지지 않게 다들 조심하세요!', likes: 11, createdAt: now - 95 * m },
      { id: 'seed-07', nickname: '놀이터탐험', region: '서울', topic: '동네', text: '주말에 아이랑 갈 만한 실내 놀이터 추천해 주세요. 5살 남아입니다.', likes: 5, createdAt: now - 140 * m },
      { id: 'seed-08', nickname: '마들렌성공', region: '광주', topic: '취미', text: '홈베이킹 시작한 지 한 달. 오늘은 첫 마들렌에 성공했어요! 다음엔 휘낭시에에 도전해 보려고요.', likes: 25, createdAt: now - 210 * m },
      { id: 'seed-09', nickname: '용기한스푼', region: '대전', topic: '고민', text: '친구와 오래된 오해가 있어서 먼저 연락해 볼까 고민 중이에요. 용기 내는 방법 있나요?', likes: 13, createdAt: now - 300 * m },
      { id: 'seed-10', nickname: '그림초보', region: '서울', topic: '부업', text: '디자인 감각이 없어도 이모티콘 도전 가능할까요? 무료 툴로 연습 중인데 막막하네요.', likes: 7, createdAt: now - 420 * m },
      { id: 'seed-11', nickname: '제주바람', region: '제주', topic: '일상', text: '제주는 오늘도 바람이 많이 부네요. 따뜻하게 입고 다니세요.', likes: 4, createdAt: now - 600 * m },
      { id: 'seed-12', nickname: '물회먹고싶다', region: '경북', topic: '동네', text: '포항 죽도시장 근처 맛집 추천 부탁드려요. 물회가 먹고 싶습니다.', likes: 8, createdAt: now - 890 * m }
    ];
    var comments = [
      { id: 'seed-c01', postId: 'seed-01', nickname: '겨울간식', region: '경기', text: '저도 요즘 호빵이랑 우유 조합에 빠졌어요 ㅎㅎ', createdAt: now - 2 * m },
      { id: 'seed-c02', postId: 'seed-01', nickname: '퇴근길산책', region: '서울', text: '피자호빵이 진리죠.', createdAt: now - 1 * m },
      { id: 'seed-c03', postId: 'seed-02', nickname: '커피한잔', region: '경기', text: '인계동 쪽이면 광교호수공원 가는 길에 작은 로스터리 카페들이 있어요.', createdAt: now - 9 * m },
      { id: 'seed-c04', postId: 'seed-02', nickname: '수원토박이', region: '경기', text: '매탄동 쪽 조용한 곳도 좋아요. 주말 낮에는 자리도 넉넉해요.', createdAt: now - 6 * m },
      { id: 'seed-c05', postId: 'seed-03', nickname: '늦은출발', region: '서울', text: '저는 서른여섯에 준비해서 마흔 전에 옮겼어요. 준비 기간을 길게 잡지 말고 작게 시작해 보세요.', createdAt: now - 20 * m },
      { id: 'seed-c06', postId: 'seed-03', nickname: '응원단', region: '부산', text: '해 보고 싶다는 마음이 이미 답이에요. 응원합니다!', createdAt: now - 15 * m },
      { id: 'seed-c07', postId: 'seed-04', nickname: '사진취미', region: '대구', text: '필름은 노출을 조금 넉넉하게 주면 초보도 실패가 적어요.', createdAt: now - 30 * m },
      { id: 'seed-c08', postId: 'seed-05', nickname: '꾸준히', region: '인천', text: '루틴이 제일 어렵죠. 하루 한 편이면 충분히 대단한 거예요.', createdAt: now - 40 * m },
      { id: 'seed-c09', postId: 'seed-07', nickname: '두아이맘', region: '서울', text: '동네 도서관 유아 놀이방도 무료라 주말에 가기 좋아요.', createdAt: now - 100 * m },
      { id: 'seed-c10', postId: 'seed-08', nickname: '빵순이', region: '광주', text: '첫 마들렌 성공 축하해요! 휘낭시에도 잘 될 거예요.', createdAt: now - 150 * m },
      { id: 'seed-c11', postId: 'seed-09', nickname: '먼저한번', region: '대전', text: '짧게 안부만 물어보는 연락부터 해 보세요. 생각보다 가볍게 풀릴 수 있어요.', createdAt: now - 240 * m },
      { id: 'seed-c12', postId: 'seed-10', nickname: '이모티콘작가', region: '서울', text: '무료 툴로 매일 한 컷씩 그려 보는 게 제일 빠른 길이었어요.', createdAt: now - 380 * m }
    ];
    return { posts: posts, comments: comments };
  }

  /* ─────────────────────────── 로컬 저장(체험 모드) ─────────────────────────── */
  function readLocal() {
    try {
      var raw = global.localStorage.getItem(LOCAL_KEY);
      if (raw) {
        var d = JSON.parse(raw);
        if (d && Array.isArray(d.posts) && Array.isArray(d.comments)) return d;
      }
    } catch (e) { /* 손상된 저장값은 새로 시드 */ }
    var fresh = seedData();
    writeLocal(fresh);
    return fresh;
  }

  function writeLocal(data) {
    try { global.localStorage.setItem(LOCAL_KEY, JSON.stringify(data)); } catch (e) { /* 저장소 가득 참 등은 조용히 무시 */ }
  }

  function uid(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  var localBackend = {
    mode: 'local',
    init: function () {
      var d = readLocal();
      return Promise.resolve({ posts: d.posts.slice(), comments: d.comments.slice() });
    },
    refresh: function () {
      return this.init();
    },
    addPost: function (input) {
      var d = readLocal();
      var post = {
        id: uid('p'),
        nickname: input.nickname,
        region: input.region,
        topic: input.topic,
        text: input.text,
        likes: 0,
        createdAt: input.createdAt || Date.now()
      };
      d.posts.unshift(post);
      writeLocal(d);
      return Promise.resolve(post);
    },
    addComment: function (input) {
      var d = readLocal();
      var c = {
        id: uid('c'),
        postId: input.postId,
        nickname: input.nickname,
        region: input.region,
        text: input.text,
        createdAt: input.createdAt || Date.now()
      };
      d.comments.push(c);
      writeLocal(d);
      return Promise.resolve(c);
    },
    like: function (postId, delta) {
      var d = readLocal();
      var p = null;
      for (var i = 0; i < d.posts.length; i++) if (d.posts[i].id === postId) { p = d.posts[i]; break; }
      if (!p) return Promise.resolve(null);
      p.likes = Math.max(0, (p.likes || 0) + delta);
      writeLocal(d);
      return Promise.resolve(p.likes);
    }
  };

  /* ─────────────────────────── Supabase 저장(연결 모드) ───────────────────────────
   * REST(PostgREST)만 사용하므로 외부 SDK를 불러오지 않습니다.
   * 테이블: talk_posts, talk_comments / 함수: talk_like_post(p_post_id, p_delta) */
  function supaBase() {
    return String(CFG.supabaseUrl || '').replace(/\/+$/, '');
  }

  function supaFetch(path, opts) {
    opts = opts || {};
    var headers = {
      'apikey': CFG.supabaseAnonKey,
      'Authorization': 'Bearer ' + CFG.supabaseAnonKey,
      'Content-Type': 'application/json'
    };
    if (opts.prefer) headers['Prefer'] = opts.prefer;
    return fetch(supaBase() + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (t) {
          throw new Error('Supabase ' + res.status + ': ' + String(t).slice(0, 180));
        });
      }
      return res.text().then(function (t) {
        if (!t) return null;
        try { return JSON.parse(t); } catch (e) { return null; }
      });
    });
  }

  function mapPost(row) {
    return {
      id: row.id,
      nickname: row.nickname,
      region: row.region,
      topic: row.topic,
      text: row.text,
      likes: row.likes || 0,
      createdAt: new Date(row.created_at).getTime()
    };
  }

  function mapComment(row) {
    return {
      id: row.id,
      postId: row.post_id,
      nickname: row.nickname,
      region: row.region,
      text: row.text,
      createdAt: new Date(row.created_at).getTime()
    };
  }

  var supabaseBackend = {
    mode: 'supabase',
    init: function () { return this.refresh(); },
    refresh: function () {
      return Promise.all([
        supaFetch('/rest/v1/talk_posts?select=*&order=created_at.desc&limit=200'),
        supaFetch('/rest/v1/talk_comments?select=*&order=created_at.asc&limit=1000')
      ]).then(function (r) {
        return {
          posts: (r[0] || []).map(mapPost),
          comments: (r[1] || []).map(mapComment)
        };
      });
    },
    addPost: function (input) {
      return supaFetch('/rest/v1/talk_posts', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          nickname: input.nickname,
          region: input.region,
          topic: input.topic,
          text: input.text
        }
      }).then(function (rows) { return mapPost(Array.isArray(rows) ? rows[0] : rows); });
    },
    addComment: function (input) {
      return supaFetch('/rest/v1/talk_comments', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          post_id: input.postId,
          nickname: input.nickname,
          region: input.region,
          text: input.text
        }
      }).then(function (rows) { return mapComment(Array.isArray(rows) ? rows[0] : rows); });
    },
    like: function (postId, delta) {
      return supaFetch('/rest/v1/rpc/talk_like_post', {
        method: 'POST',
        body: { p_post_id: postId, p_delta: delta }
      }).then(function (val) { return typeof val === 'number' ? val : null; });
    }
  };

  /* ─────────────────────────── 내 기기 설정(prefs) ───────────────────────────
   * 프로필·공감 표시·차단·신고 내역은 백엔드와 무관하게 이 기기에만 저장됩니다. */
  function defaultPrefs() {
    return {
      profile: { nickname: '', region: '서울' },
      onboarded: false,
      liked: [],
      blocked: [],
      reports: [],
      hidden: [],
      lastPostAt: 0,
      lastCommentAt: 0,
      bannerDismissedAt: 0
    };
  }

  function loadPrefs() {
    var d = defaultPrefs();
    try {
      var raw = global.localStorage.getItem(PREFS_KEY);
      if (!raw) return d;
      var p = JSON.parse(raw) || {};
      return {
        profile: {
          nickname: typeof p.profile.nickname === 'string' ? p.profile.nickname : d.profile.nickname,
          region: REGIONS.indexOf(p.profile.region) !== -1 ? p.profile.region : d.profile.region
        },
        onboarded: !!p.onboarded,
        liked: Array.isArray(p.liked) ? p.liked : [],
        blocked: Array.isArray(p.blocked) ? p.blocked : [],
        reports: Array.isArray(p.reports) ? p.reports : [],
        hidden: Array.isArray(p.hidden) ? p.hidden : [],
        lastPostAt: p.lastPostAt || 0,
        lastCommentAt: p.lastCommentAt || 0,
        bannerDismissedAt: p.bannerDismissedAt || 0
      };
    } catch (e) {
      return d;
    }
  }

  function savePrefs(p) {
    try { global.localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch (e) {}
  }

  function clearLocal() {
    try {
      global.localStorage.removeItem(PREFS_KEY);
      global.localStorage.removeItem(LOCAL_KEY);
    } catch (e) {}
  }

  var configured = !!(CFG.supabaseUrl && CFG.supabaseAnonKey);

  global.TalkStore = {
    CFG: CFG,
    TOPICS: TOPICS,
    REGIONS: REGIONS,
    LOCAL_KEY: LOCAL_KEY,
    PREFS_KEY: PREFS_KEY,
    checkBanned: checkBanned,
    createBackend: function () { return configured ? supabaseBackend : localBackend; },
    localBackend: localBackend,
    isSupabaseConfigured: function () { return configured; },
    loadPrefs: loadPrefs,
    savePrefs: savePrefs,
    defaultPrefs: defaultPrefs,
    clearLocal: clearLocal
  };
})(window);
