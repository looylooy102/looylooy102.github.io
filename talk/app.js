/* 톡피드 — 화면 동작 (app.js)
 * 데이터는 항상 TalkStore 백엔드 어댑터(store.js)를 통해서만 읽고 씁니다. */
(function () {
  'use strict';

  var TS = window.TalkStore;
  if (!TS) { console.error('[톡피드] store.js 를 불러오지 못했습니다.'); return; }

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ─────────────────────────── 상태 ─────────────────────────── */
  var state = {
    backend: null,
    backendMode: 'local',
    posts: [],
    comments: [],
    prefs: TS.loadPrefs(),
    view: 'feed',
    filter: { topic: '전체', region: '전체', sort: 'new' },
    writeTopic: '일상',
    openPostId: null,
    modal: null,
    reportTarget: null,
    blockTarget: null,
    highlightId: null,
    ready: false
  };
  var pollTimer = null;
  var deferredPrompt = null;

  /* ─────────────────────────── 공통 유틸 ─────────────────────────── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function timeAgo(ts) {
    var diff = Date.now() - ts;
    if (diff < 45000) return '방금 전';
    var min = Math.floor(diff / 60000);
    if (min < 60) return min + '분 전';
    var hr = Math.floor(min / 60);
    if (hr < 24) return hr + '시간 전';
    var day = Math.floor(hr / 24);
    if (day < 7) return day + '일 전';
    var d = new Date(ts);
    return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + '.';
  }

  function hashStr(s) {
    var h = 0;
    for (var i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return Math.abs(h);
  }
  function avatarBg(nick) {
    var h = hashStr(String(nick || '?')) % 360;
    return 'linear-gradient(145deg,hsl(' + h + ',72%,60%),hsl(' + ((h + 32) % 360) + ',66%,46%))';
  }
  function initialOf(nick) {
    var t = String(nick || '?').trim();
    return t ? t.charAt(0) : '?';
  }

  var TOPIC_META = {
    '일상': { c: '#3B82F6', bg: 'rgba(59,130,246,.13)' },
    '고민': { c: '#8B5CF6', bg: 'rgba(139,92,246,.13)' },
    '동네': { c: '#10B981', bg: 'rgba(16,185,129,.13)' },
    '취미': { c: '#F59E0B', bg: 'rgba(245,158,11,.16)' },
    '부업': { c: '#EC4899', bg: 'rgba(236,72,153,.13)' }
  };

  var ICON = {
    heart: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.2s-7.3-4.5-7.3-9.9A4.2 4.2 0 0 1 12 7.5a4.2 4.2 0 0 1 7.3 2.8c0 5.4-7.3 9.9-7.3 9.9z"/></svg>',
    chat: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H9l-4.5 3v-4.6A7.5 7.5 0 0 1 12.5 4 7.5 7.5 0 0 1 20 11.5z"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    bubbleBig: '<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true"><defs><linearGradient id="tfg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8B5CF6"/><stop offset="1" stop-color="#2563EB"/></linearGradient></defs><rect x="2" y="2" width="60" height="60" rx="18" fill="url(#tfg)"/><path d="M18 18h28a8 8 0 0 1 8 8v10a8 8 0 0 1-8 8H30l-10 8v-8.2A8 8 0 0 1 12 36V26a8 8 0 0 1 6-8z" fill="#fff"/><circle cx="24" cy="31" r="3.2" fill="#4F46E5"/><circle cx="32" cy="31" r="3.2" fill="#4F46E5"/><circle cx="40" cy="31" r="3.2" fill="#4F46E5"/></svg>'
  };

  /* ─────────────────────────── 토스트 ─────────────────────────── */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3000);
  }

  /* ─────────────────────────── 검증 ─────────────────────────── */
  function validateNickname(nick) {
    if (!nick || nick.length < 2) return '닉네임은 2자 이상 입력해 주세요.';
    if (nick.length > 12) return '닉네임은 12자 이하로 입력해 주세요.';
    if (/[<>"'`\\]/.test(nick)) return '닉네임에 사용할 수 없는 문자가 있어요.';
    if (nick === '운영자' || nick === '관리자') return '사용할 수 없는 닉네임이에요.';
    if (TS.checkBanned(nick).length) return '닉네임에 사용할 수 없는 표현이 있어요.';
    return '';
  }
  function validateText(text, label, max) {
    max = max || 500;
    if (!text || text.length < 2) return label + '은 2자 이상 입력해 주세요.';
    if (text.length > max) return label + '은 ' + max + '자 이하로 입력해 주세요.';
    return '';
  }
  function bannedError(text) {
    var hits = TS.checkBanned(text);
    return hits.length ? ('금칙어가 포함되어 등록할 수 없어요: ' + hits.join(', ')) : '';
  }

  /* ─────────────────────────── 조회 헬퍼 ─────────────────────────── */
  function findPost(id) {
    for (var i = 0; i < state.posts.length; i++) if (state.posts[i].id === id) return state.posts[i];
    return null;
  }
  function findComment(id) {
    for (var i = 0; i < state.comments.length; i++) if (state.comments[i].id === id) return state.comments[i];
    return null;
  }
  function isHiddenComment(c) {
    return state.prefs.blocked.indexOf(c.nickname) !== -1 || state.prefs.hidden.indexOf(c.id) !== -1;
  }
  function visibleComments(postId) {
    return state.comments.filter(function (c) {
      return c.postId === postId && !isHiddenComment(c);
    }).sort(function (a, b) { return a.createdAt - b.createdAt; });
  }
  function commentCount(postId) {
    var n = 0;
    for (var i = 0; i < state.comments.length; i++) {
      var c = state.comments[i];
      if (c.postId === postId && !isHiddenComment(c)) n++;
    }
    return n;
  }
  function visiblePosts() {
    var f = state.filter;
    var blocked = state.prefs.blocked;
    var hidden = state.prefs.hidden;
    var list = state.posts.filter(function (p) {
      if (blocked.indexOf(p.nickname) !== -1) return false;
      if (hidden.indexOf(p.id) !== -1) return false;
      if (f.topic !== '전체' && p.topic !== f.topic) return false;
      if (f.region !== '전체' && p.region !== f.region) return false;
      return true;
    });
    if (f.sort === 'hot') {
      list.sort(function (a, b) {
        var sa = (a.likes || 0) + commentCount(a.id) * 2;
        var sb = (b.likes || 0) + commentCount(b.id) * 2;
        return sb - sa || b.createdAt - a.createdAt;
      });
    } else {
      list.sort(function (a, b) { return b.createdAt - a.createdAt; });
    }
    return list;
  }

  /* ─────────────────────────── 렌더: 필터 ─────────────────────────── */
  function renderTopics() {
    var el = $('#topicChips');
    if (!el) return;
    var topics = ['전체'].concat(TS.TOPICS);
    el.innerHTML = topics.map(function (t) {
      var on = state.filter.topic === t;
      return '<button type="button" class="chip' + (on ? ' on' : '') + '" role="tab" aria-selected="' + on + '" data-action="chip-topic" data-topic="' + esc(t) + '">' + esc(t) + '</button>';
    }).join('');
  }

  function regionOptions(selected, includeAll) {
    var html = includeAll ? '<option value="전체"' + (selected === '전체' ? ' selected' : '') + '>전체 지역</option>' : '';
    return html + TS.REGIONS.map(function (r) {
      return '<option value="' + esc(r) + '"' + (selected === r ? ' selected' : '') + '>' + esc(r) + '</option>';
    }).join('');
  }

  function renderRegionSelects() {
    var rf = $('#regionFilter');
    if (rf) {
      var cur = state.filter.region;
      rf.innerHTML = regionOptions(cur, true);
      rf.value = cur;
    }
    var wr = $('#wRegion');
    if (wr) {
      var curW = wr.value || state.prefs.profile.region;
      wr.innerHTML = regionOptions(curW, false);
      wr.value = curW;
    }
  }

  function updateSortSeg() {
    $$('#sortSeg button').forEach(function (b) {
      var on = b.getAttribute('data-sort') === state.filter.sort;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function updateModeChip() {
    var el = $('#modeChip');
    if (!el) return;
    if (state.backendMode === 'supabase') {
      el.innerHTML = '<span class="dot on"></span><b>실시간 공유 중</b><span>모든 방문자가 같은 피드를 봐요</span>';
    } else {
      el.innerHTML = '<span class="dot"></span><b>체험 모드</b><span>내 기기 저장 · 백엔드 연동 준비 완료</span>';
    }
  }

  /* ─────────────────────────── 렌더: 피드 ─────────────────────────── */
  function postCardHtml(p, opts) {
    opts = opts || {};
    var liked = state.prefs.liked.indexOf(p.id) !== -1;
    var cc = commentCount(p.id);
    var isMine = !!state.prefs.profile.nickname && p.nickname === state.prefs.profile.nickname;
    var tm = TOPIC_META[p.topic] || TOPIC_META['일상'];
    var idAttr = esc(p.id);
    return '' +
      '<article class="post' + (opts.inDetail ? ' in-detail' : '') + '" data-id="' + idAttr + '">' +
        '<div class="p-head">' +
          '<span class="ava" style="background:' + avatarBg(p.nickname) + '" aria-hidden="true">' + esc(initialOf(p.nickname)) + '</span>' +
          '<div class="p-who">' +
            '<div class="p-nick">' + esc(p.nickname) + (isMine ? '<span class="me-badge">내 글</span>' : '') + '</div>' +
            '<div class="p-meta">' +
              '<span class="topic" style="--tc:' + tm.c + ';--tbg:' + tm.bg + '">' + esc(p.topic) + '</span>' +
              '<span>' + esc(p.region) + '</span>' +
              '<span>' + timeAgo(p.createdAt) + '</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<p class="p-text">' + esc(p.text) + '</p>' +
        '<div class="p-acts">' +
          '<button type="button" class="act like' + (liked ? ' on' : '') + '" data-action="like" data-id="' + idAttr + '" aria-pressed="' + (liked ? 'true' : 'false') + '" aria-label="공감">' +
            ICON.heart + '<span>공감</span><b>' + (p.likes || 0) + '</b>' +
          '</button>' +
          (opts.inDetail
            ? '<span class="act static">' + ICON.chat + '<span>댓글</span><b>' + cc + '</b></span>'
            : '<button type="button" class="act" data-action="open-post" data-id="' + idAttr + '">' + ICON.chat + '<span>댓글</span><b>' + cc + '</b></button>') +
          '<span class="spacer"></span>' +
          '<button type="button" class="act more" data-action="report" data-type="post" data-id="' + idAttr + '">신고</button>' +
          (isMine ? '' : '<button type="button" class="act more" data-action="block" data-nick="' + esc(p.nickname) + '">차단</button>') +
        '</div>' +
      '</article>';
  }

  function renderFeed() {
    if (!state.ready) return;
    var listEl = $('#feedList');
    if (!listEl) return;
    var list = visiblePosts();
    var meta = $('#feedMeta');
    if (meta) meta.textContent = '글 ' + list.length + '개';
    if (!list.length) {
      listEl.innerHTML = '' +
        '<div class="empty">' +
          '<div class="empty-ic" aria-hidden="true">' + ICON.bubbleBig + '</div>' +
          '<b>이 조건의 글이 아직 없어요</b>' +
          '<p>필터를 바꾸거나 첫 글을 남겨 보세요.</p>' +
          '<button type="button" class="btn primary" data-action="tab" data-tab="write">글 쓰러 가기</button>' +
        '</div>';
      return;
    }
    listEl.innerHTML = list.map(function (p) { return postCardHtml(p); }).join('');
    if (state.highlightId) {
      var node = listEl.querySelector('article[data-id="' + state.highlightId + '"]');
      if (node) {
        node.classList.add('hl');
        setTimeout(function () { if (node && node.parentNode) node.classList.remove('hl'); }, 3000);
      }
      state.highlightId = null;
    }
  }

  /* ─────────────────────────── 상세(댓글) 시트 ─────────────────────────── */
  function commentHtml(c) {
    var isMine = !!state.prefs.profile.nickname && c.nickname === state.prefs.profile.nickname;
    return '' +
      '<div class="cm" data-cid="' + esc(c.id) + '">' +
        '<div class="cm-top">' +
          '<span class="ava sm" style="background:' + avatarBg(c.nickname) + '" aria-hidden="true">' + esc(initialOf(c.nickname)) + '</span>' +
          '<b>' + esc(c.nickname) + '</b>' +
          '<span class="cm-meta">' + esc(c.region) + ' · ' + timeAgo(c.createdAt) + '</span>' +
          '<span class="cm-tools">' +
            '<button type="button" class="linkbtn" data-action="report" data-type="comment" data-id="' + esc(c.id) + '">신고</button>' +
            (isMine ? '' : '<button type="button" class="linkbtn" data-action="block" data-nick="' + esc(c.nickname) + '">차단</button>') +
          '</span>' +
        '</div>' +
        '<p class="cm-text">' + esc(c.text) + '</p>' +
      '</div>';
  }

  function detailHtml() {
    var p = findPost(state.openPostId);
    if (!p) return '';
    var list = visibleComments(p.id);
    var cmHtml = list.length
      ? list.map(commentHtml).join('')
      : '<p class="empty-s">아직 댓글이 없어요. 첫 댓글을 남겨 보세요.</p>';
    var nick = state.prefs.profile.nickname;
    return '' +
      '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="detailTitle">' +
        '<div class="sheet-grab" aria-hidden="true"></div>' +
        '<div class="sheet-head">' +
          '<b id="detailTitle">글 상세</b>' +
          '<button type="button" class="x" data-action="close-modal" aria-label="닫기">' + ICON.close + '</button>' +
        '</div>' +
        '<div class="sheet-body">' +
          postCardHtml(p, { inDetail: true }) +
          '<h4 class="cm-title">댓글 <span>' + list.length + '</span></h4>' +
          '<div class="comments" id="commentList">' + cmHtml + '</div>' +
          '<p class="cm-guide">댓글도 누구나 볼 수 있어요. 부적절한 댓글은 신고하거나 작성자를 차단할 수 있어요.</p>' +
        '</div>' +
        '<form class="c-form" id="commentForm" autocomplete="off">' +
          '<input id="commentInput" maxlength="200" placeholder="' + (nick ? esc(nick) + '님, 댓글을 남겨 보세요' : '댓글을 남겨 보세요 (닉네임 설정 필요)') + '" aria-label="댓글 입력">' +
          '<button type="submit" class="c-send">등록</button>' +
        '</form>' +
      '</div>';
  }

  function refreshDetail(clearInput) {
    if (state.modal !== 'detail' || !state.openPostId) return;
    var inp = $('#commentInput');
    var val = clearInput ? '' : (inp ? inp.value : '');
    var hadFocus = inp && document.activeElement === inp;
    var scrollEl = $('#modalRoot .sheet-body');
    var scrollTop = scrollEl ? scrollEl.scrollTop : 0;
    var root = $('#modalRoot');
    var opened = root.classList.contains('show');
    root.innerHTML = '<div class="backdrop" data-action="close-modal"></div>' + detailHtml();
    if (opened) root.classList.add('show');
    var inp2 = $('#commentInput');
    if (inp2) {
      inp2.value = val;
      if (hadFocus || clearInput) { try { inp2.focus(); } catch (e) {} }
    }
    var sb = $('#modalRoot .sheet-body');
    if (sb) sb.scrollTop = clearInput ? sb.scrollHeight : scrollTop;
  }

  function openPost(id) {
    var p = findPost(id);
    if (!p) return;
    state.openPostId = id;
    state.modal = 'detail';
    var root = $('#modalRoot');
    root.innerHTML = '<div class="backdrop" data-action="close-modal"></div>' + detailHtml();
    root.hidden = false;
    document.body.classList.add('no-scroll');
    requestAnimationFrame(function () { root.classList.add('show'); });
  }

  /* ─────────────────────────── 모달 공통 ─────────────────────────── */
  function openModal(type, inner) {
    state.modal = type;
    var root = $('#modalRoot');
    root.innerHTML = '<div class="backdrop" data-action="close-modal"></div>' + inner;
    root.hidden = false;
    document.body.classList.add('no-scroll');
    requestAnimationFrame(function () { root.classList.add('show'); });
    if (type !== 'welcome' && type !== 'block') {
      var focusEl = root.querySelector('input:not([type=radio]), textarea, button.primary');
      if (focusEl) { try { focusEl.focus(); } catch (e) {} }
    }
  }

  function closeModal() {
    var root = $('#modalRoot');
    root.classList.remove('show');
    root.hidden = true;
    root.innerHTML = '';
    state.modal = null;
    state.openPostId = null;
    state.reportTarget = null;
    state.blockTarget = null;
    document.body.classList.remove('no-scroll');
    if (state.ready) {
      renderFeed();
      if (state.view === 'me') renderMe();
    }
  }

  /* ─────────────────────────── 공감 ─────────────────────────── */
  function toggleLike(id) {
    var p = findPost(id);
    if (!p) return;
    var idx = state.prefs.liked.indexOf(id);
    var like = idx === -1;
    var prevLikes = p.likes || 0;
    if (like) state.prefs.liked.push(id);
    else state.prefs.liked.splice(idx, 1);
    p.likes = Math.max(0, prevLikes + (like ? 1 : -1));
    TS.savePrefs(state.prefs);
    renderFeed();
    refreshDetail(false);
    state.backend.like(id, like ? 1 : -1).then(function (serverLikes) {
      if (typeof serverLikes === 'number' && serverLikes !== p.likes) {
        p.likes = serverLikes;
        renderFeed();
        refreshDetail(false);
      }
    }).catch(function (e) {
      console.warn('[톡피드] 공감 저장 실패', e);
      p.likes = prevLikes;
      if (like) state.prefs.liked = state.prefs.liked.filter(function (x) { return x !== id; });
      else state.prefs.liked.push(id);
      TS.savePrefs(state.prefs);
      toast('공감 처리에 실패했어요. 잠시 후 다시 시도해 주세요.');
      renderFeed();
      refreshDetail(false);
    });
  }

  /* ─────────────────────────── 신고 ─────────────────────────── */
  var REPORT_REASONS = ['음란·성적 요구', '불법촬영물·성착취 의심', '사기·광고', '욕설·괴롭힘', '미성년자 의심', '기타'];

  function openReport(type, id) {
    var target = type === 'post' ? findPost(id) : findComment(id);
    if (!target) return;
    state.reportTarget = {
      type: type,
      id: id,
      summary: target.nickname + ' · ' + String(target.text).slice(0, 60)
    };
    openModal('report', '' +
      '<form class="dialog" id="reportForm" role="dialog" aria-modal="true" aria-labelledby="reportTitle" autocomplete="off">' +
        '<h3 id="reportTitle">신고하기</h3>' +
        '<p class="dlg-sub">' + esc(state.reportTarget.summary) + '</p>' +
        '<div class="radio-list" role="radiogroup" aria-label="신고 사유">' +
          REPORT_REASONS.map(function (r, i) {
            return '<label><input type="radio" name="reason" value="' + esc(r) + '"' + (i === 0 ? ' checked' : '') + '><span>' + esc(r) + '</span></label>';
          }).join('') +
        '</div>' +
        '<label class="field-label" for="reportDetail">추가 설명 <span>선택 · 200자</span></label>' +
        '<textarea id="reportDetail" maxlength="200" rows="2" placeholder="상황을 적어 주시면 처리에 도움이 됩니다."></textarea>' +
        '<p class="dlg-note" id="reportUrgent" hidden>불법촬영물·성착취물·미성년자 관련 신고는 접수 즉시 내 화면에서 가려지고 운영자가 우선 확인합니다. 긴급한 위험이 있다면 112 또는 117(청소년 상담)로 연락해 주세요.</p>' +
        '<div class="dlg-actions">' +
          '<button type="button" class="btn ghost" data-action="close-modal">취소</button>' +
          '<button type="submit" class="btn primary">신고 접수</button>' +
        '</div>' +
      '</form>');
  }

  function dateStamp(d) {
    return '' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate());
  }

  function submitReport() {
    var t = state.reportTarget;
    if (!t) { closeModal(); return; }
    var checked = $('input[name="reason"]:checked');
    var reason = checked ? checked.value : '기타';
    var detailEl = $('#reportDetail');
    var detail = detailEl ? detailEl.value.trim().slice(0, 200) : '';
    var now = Date.now();
    var receipt = 'TF-' + dateStamp(new Date(now)) + '-' + String(Math.floor(1000 + Math.random() * 9000));
    state.prefs.reports.unshift({
      receipt: receipt,
      targetType: t.type,
      targetId: t.id,
      summary: t.summary,
      reason: reason,
      detail: detail,
      at: now,
      status: '접수됨'
    });
    if (state.prefs.hidden.indexOf(t.id) === -1) state.prefs.hidden.push(t.id);
    TS.savePrefs(state.prefs);
    closeModal();
    toast('신고가 접수되었어요 (' + receipt + '). 해당 내용은 내 화면에서 즉시 가려집니다.');
  }

  /* ─────────────────────────── 차단 ─────────────────────────── */
  function openBlock(nick) {
    state.blockTarget = nick;
    openModal('block', '' +
      '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="blockTitle">' +
        '<h3 id="blockTitle">‘' + esc(nick) + '’님을 차단할까요?</h3>' +
        '<p class="dlg-sub">이 기기에서 이분의 글과 댓글이 모두 보이지 않게 됩니다. 내 프로필의 차단 목록에서 언제든 해제할 수 있어요.</p>' +
        '<div class="dlg-actions">' +
          '<button type="button" class="btn ghost" data-action="close-modal">취소</button>' +
          '<button type="button" class="btn danger" data-action="confirm-block">차단하기</button>' +
        '</div>' +
      '</div>');
  }

  function confirmBlock() {
    var nick = state.blockTarget;
    if (!nick) return;
    if (state.prefs.blocked.indexOf(nick) === -1) state.prefs.blocked.push(nick);
    TS.savePrefs(state.prefs);
    closeModal();
    toast('‘' + nick + '’님을 차단했어요. 프로필의 차단 목록에서 해제할 수 있어요.');
  }

  function unblock(nick) {
    state.prefs.blocked = state.prefs.blocked.filter(function (n) { return n !== nick; });
    TS.savePrefs(state.prefs);
    renderMe();
    renderFeed();
    toast('‘' + nick + '’님 차단을 해제했어요.');
  }

  /* ─────────────────────────── 첫 방문 환영 ─────────────────────────── */
  function openWelcome() {
    var p = state.prefs.profile;
    openModal('welcome', '' +
      '<form class="dialog welcome" id="welcomeForm" role="dialog" aria-modal="true" aria-labelledby="welcomeTitle" autocomplete="off">' +
        '<div class="welcome-mark" aria-hidden="true">' + ICON.bubbleBig + '</div>' +
        '<h3 id="welcomeTitle">톡피드에 오신 걸 환영해요</h3>' +
        '<p class="dlg-sub">동네와 주제로 짧은 이야기를 나누는 <b>공개 토크 피드</b>예요. 회원가입·본인인증·1:1 쪽지는 없고, 누구나 글을 읽을 수 있어요.</p>' +
        '<label class="field-label" for="welcomeNick">닉네임 <span>2~12자</span></label>' +
        '<input id="welcomeNick" maxlength="12" value="' + esc(p.nickname) + '" placeholder="예: 동네산책러">' +
        '<label class="field-label" for="welcomeRegion">지역 <span>직접 선택 · GPS 사용 안 함</span></label>' +
        '<select id="welcomeRegion">' + regionOptions(p.region) + '</select>' +
        '<p class="form-err" id="welcomeErr" role="alert" hidden></p>' +
        '<div class="dlg-actions stack">' +
          '<button type="submit" class="btn primary full">시작하기</button>' +
          '<button type="button" class="btn ghost full" data-action="welcome-skip">구경만 할게요</button>' +
        '</div>' +
      '</form>');
  }

  function submitWelcome() {
    var nickEl = $('#welcomeNick');
    var regionEl = $('#welcomeRegion');
    var errEl = $('#welcomeErr');
    var nick = nickEl.value.trim().replace(/\s+/g, ' ');
    var err = validateNickname(nick);
    if (err) { errEl.textContent = err; errEl.hidden = false; nickEl.focus(); return; }
    state.prefs.profile = { nickname: nick, region: regionEl.value };
    state.prefs.onboarded = true;
    TS.savePrefs(state.prefs);
    closeModal();
    renderFeed();
    toast('환영해요, ' + nick + '님!');
  }

  /* ─────────────────────────── 글쓰기 ─────────────────────────── */
  function renderWriteTopics() {
    var el = $('#wTopicChips');
    if (!el) return;
    el.innerHTML = TS.TOPICS.map(function (t) {
      var on = state.writeTopic === t;
      return '<button type="button" class="chip' + (on ? ' on' : '') + '" role="radio" aria-checked="' + on + '" data-action="wtopic" data-wtopic="' + esc(t) + '">' + esc(t) + '</button>';
    }).join('');
  }

  function updateCharCount() {
    var ta = $('#wText');
    var c = $('#wCount');
    if (ta && c) c.textContent = ta.value.length + ' / 500';
  }

  function prepareWrite() {
    var nickEl = $('#wNick');
    if (nickEl && !nickEl.value) nickEl.value = state.prefs.profile.nickname || '';
    var regionEl = $('#wRegion');
    if (regionEl) regionEl.value = state.prefs.profile.region || '서울';
    renderWriteTopics();
    updateCharCount();
    var err = $('#wErr');
    if (err) err.hidden = true;
  }

  function showWriteErr(msg) {
    var box = $('#wErr');
    if (!box) return;
    box.textContent = msg;
    box.hidden = false;
  }

  function onWriteSubmit() {
    var errBox = $('#wErr');
    if (errBox) errBox.hidden = true;
    var nickEl = $('#wNick');
    var regionEl = $('#wRegion');
    var textEl = $('#wText');
    var nick = nickEl.value.trim().replace(/\s+/g, ' ');
    var region = regionEl.value;
    var topic = state.writeTopic || '일상';
    var text = textEl.value.trim();

    var err = validateNickname(nick) || validateText(text, '글', 500) || bannedError(nick + ' ' + text);
    var now = Date.now();
    if (!err && now - (state.prefs.lastPostAt || 0) < 8000) {
      var wait = Math.ceil((8000 - (now - state.prefs.lastPostAt)) / 1000);
      err = '도배 방지: ' + wait + '초 뒤에 다시 올려 주세요.';
    }
    if (err) { showWriteErr(err); return; }

    var btn = $('#wSubmit');
    btn.disabled = true;
    btn.textContent = '등록 중…';
    state.backend.addPost({ nickname: nick, region: region, topic: topic, text: text, createdAt: now }).then(function (post) {
      state.posts.unshift(post);
      state.prefs.profile = { nickname: nick, region: region };
      state.prefs.onboarded = true;
      state.prefs.lastPostAt = Date.now();
      TS.savePrefs(state.prefs);
      state.highlightId = post.id;
      state.filter = { topic: '전체', region: '전체', sort: 'new' };
      renderTopics();
      updateSortSeg();
      var rf = $('#regionFilter');
      if (rf) rf.value = '전체';
      textEl.value = '';
      updateCharCount();
      switchView('feed');
      toast('글을 올렸어요. 피드 맨 위에서 확인해 보세요.');
    }).catch(function (e) {
      console.warn('[톡피드] 글 등록 실패', e);
      showWriteErr('등록에 실패했어요. 잠시 후 다시 시도해 주세요.');
    }).then(function () {
      btn.disabled = false;
      btn.textContent = '글 올리기';
    });
  }

  /* ─────────────────────────── 댓글 ─────────────────────────── */
  function onCommentSubmit() {
    var inp = $('#commentInput');
    if (!inp) return;
    var text = inp.value.trim();
    var nick = state.prefs.profile.nickname;
    if (!nick) {
      toast('닉네임을 먼저 정해 주세요. 내 프로필 탭에서 설정할 수 있어요.');
      return;
    }
    var err = validateText(text, '댓글', 200) || bannedError(nick + ' ' + text);
    if (err) { toast(err); inp.focus(); return; }
    var now = Date.now();
    if (now - (state.prefs.lastCommentAt || 0) < 2500) {
      toast('댓글은 잠시 후 다시 남겨 주세요.');
      return;
    }
    var postId = state.openPostId;
    state.backend.addComment({
      postId: postId,
      nickname: nick,
      region: state.prefs.profile.region,
      text: text,
      createdAt: now
    }).then(function (c) {
      state.comments.push(c);
      state.prefs.lastCommentAt = Date.now();
      TS.savePrefs(state.prefs);
      renderFeed();
      refreshDetail(true);
      toast('댓글을 남겼어요.');
    }).catch(function (e) {
      console.warn('[톡피드] 댓글 등록 실패', e);
      toast('댓글 등록에 실패했어요. 잠시 후 다시 시도해 주세요.');
    });
  }

  /* ─────────────────────────── 내 프로필 ─────────────────────────── */
  function miniPostHtml(p) {
    var tm = TOPIC_META[p.topic] || TOPIC_META['일상'];
    return '' +
      '<button type="button" class="mini" data-action="open-post" data-id="' + esc(p.id) + '">' +
        '<span class="topic" style="--tc:' + tm.c + ';--tbg:' + tm.bg + '">' + esc(p.topic) + '</span>' +
        '<span class="mini-tx">' + esc(p.text) + '</span>' +
        '<span class="mini-t">' + timeAgo(p.createdAt) + '</span>' +
      '</button>';
  }

  function renderMe() {
    var el = $('#view-me');
    if (!el) return;
    var p = state.prefs;
    var nick = p.profile.nickname;
    var myPosts = nick ? state.posts.filter(function (x) { return x.nickname === nick; }).sort(function (a, b) { return b.createdAt - a.createdAt; }) : [];
    var myComments = nick ? state.comments.filter(function (c) { return c.nickname === nick; }).sort(function (a, b) { return b.createdAt - a.createdAt; }) : [];
    var isSupa = state.backendMode === 'supabase';
    var standalone = isStandalone();

    var blocksHtml = p.blocked.length
      ? '<div class="block-list">' + p.blocked.map(function (n) {
          return '<div class="block-row"><span class="ava sm" style="background:' + avatarBg(n) + '" aria-hidden="true">' + esc(initialOf(n)) + '</span><b>' + esc(n) + '</b><button type="button" class="linkbtn" data-action="unblock" data-nick="' + esc(n) + '">해제</button></div>';
        }).join('') + '</div>'
      : '<p class="empty-s">차단한 사용자가 없어요.</p>';

    var reportsHtml = p.reports.length
      ? '<div class="report-list">' + p.reports.slice(0, 10).map(function (r) {
          var d = new Date(r.at);
          return '<div class="report-row">' +
            '<div class="rr-top"><b>' + esc(r.reason) + '</b><span class="rr-status">' + esc(r.status || '접수됨') + '</span></div>' +
            '<div class="rr-sub">' + esc(r.receipt) + ' · ' + d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + '</div>' +
            '<div class="rr-sum">' + esc(r.summary || '') + '</div>' +
          '</div>';
        }).join('') + '</div>'
      : '<p class="empty-s">신고한 내역이 없어요.</p>';

    var commentsHtml = myComments.length
      ? '<div class="mini-list">' + myComments.slice(0, 10).map(function (c) {
          return '<button type="button" class="mini" data-action="open-post" data-id="' + esc(c.postId) + '">' +
            '<span class="topic" style="--tc:#64748B;--tbg:rgba(100,116,139,.14)">댓글</span>' +
            '<span class="mini-tx">' + esc(c.text) + '</span>' +
            '<span class="mini-t">' + timeAgo(c.createdAt) + '</span>' +
          '</button>';
        }).join('') + '</div>'
      : '<p class="empty-s">아직 남긴 댓글이 없어요.</p>';

    el.innerHTML = '' +
      '<section class="card me-card">' +
        '<div class="me-top">' +
          '<span class="ava lg" style="background:' + avatarBg(nick || '?') + '" aria-hidden="true">' + esc(initialOf(nick || '?')) + '</span>' +
          '<div class="me-tx"><h2>내 프로필</h2><p>' + (nick ? esc(nick) + ' · ' + esc(p.profile.region) : '닉네임을 정하고 글을 남겨 보세요') + '</p></div>' +
        '</div>' +
        '<form id="profileForm" class="me-form" autocomplete="off" novalidate>' +
          '<label class="field-label" for="meNick">닉네임 <span>2~12자</span></label>' +
          '<input id="meNick" maxlength="12" value="' + esc(nick) + '" placeholder="예: 동네산책러">' +
          '<label class="field-label" for="meRegion">지역 <span>직접 선택 · GPS 사용 안 함</span></label>' +
          '<select id="meRegion">' + regionOptions(p.profile.region) + '</select>' +
          '<p class="form-hint">닉네임을 바꾸면 새로 쓰는 글부터 새 닉네임으로 표시돼요.</p>' +
          '<p class="form-err" id="meErr" role="alert" hidden></p>' +
          '<button type="submit" class="btn primary full">저장</button>' +
        '</form>' +
      '</section>' +

      '<div class="stats" aria-label="내 활동 요약">' +
        '<div><b>' + myPosts.length + '</b><span>내 글</span></div>' +
        '<div><b>' + myComments.length + '</b><span>내 댓글</span></div>' +
        '<div><b>' + p.blocked.length + '</b><span>차단</span></div>' +
        '<div><b>' + p.reports.length + '</b><span>신고</span></div>' +
      '</div>' +

      '<section class="card">' +
        '<h3 class="card-h">내가 쓴 글 <span>' + myPosts.length + '</span></h3>' +
        (myPosts.length
          ? '<div class="mini-list">' + myPosts.slice(0, 20).map(miniPostHtml).join('') + '</div>'
          : '<p class="empty-s">아직 올린 글이 없어요. 글쓰기 탭에서 첫 글을 남겨 보세요.</p>') +
      '</section>' +

      '<section class="card">' +
        '<h3 class="card-h">내가 쓴 댓글 <span>' + myComments.length + '</span></h3>' +
        commentsHtml +
      '</section>' +

      '<section class="card">' +
        '<h3 class="card-h">차단 목록 <span>' + p.blocked.length + '</span></h3>' +
        blocksHtml +
      '</section>' +

      '<section class="card">' +
        '<h3 class="card-h">신고 내역 <span>' + p.reports.length + '</span></h3>' +
        reportsHtml +
      '</section>' +

      '<section class="card backend">' +
        '<h3 class="card-h">백엔드 연결 상태</h3>' +
        '<p class="backend-state' + (isSupa ? ' on' : '') + '"><i></i>' + (isSupa ? '실시간 공유 중 — 모든 방문자가 같은 피드를 봐요' : '로컬 체험 모드 — 이 기기(localStorage)에만 저장') + '</p>' +
        '<p class="card-p">' + (isSupa
          ? '글·댓글·공감이 Supabase 무료 티어에 저장되고, 12초마다 새 글을 자동으로 불러와요.'
          : '백엔드 연동 준비 완료. Supabase 무료 티어를 연결하면 모든 방문자와 실시간으로 글을 공유할 수 있어요.') + '</p>' +
        '<button type="button" class="btn soft full" data-action="backend-info">연결 방법 보기</button>' +
      '</section>' +

      '<section class="card">' +
        '<h3 class="card-h">앱처럼 설치하기 (PWA)</h3>' +
        '<p class="card-p">홈 화면에 추가하면 주소창 없이 앱처럼 열리고, 인터넷이 느릴 때도 최근 화면을 보여줘요.</p>' +
        '<button type="button" class="btn soft full" data-action="install-app"' + (standalone ? ' disabled' : '') + '>' + (standalone ? '이미 앱처럼 실행 중이에요' : '홈 화면에 추가') + '</button>' +
      '</section>' +

      '<section class="card links-card">' +
        '<a href="./guide.html">이용 안내 · 커뮤니티 규칙</a>' +
        '<a href="./privacy.html">개인정보 처리방침</a>' +
      '</section>' +

      '<section class="card danger-zone">' +
        '<button type="button" class="linkbtn danger" data-action="reset-data">이 기기의 톡피드 데이터 초기화</button>' +
      '</section>' +
      '<p class="me-foot">톡피드 v1.0 · 공개 게시판 · 1:1 쪽지 없음 · 위치(GPS) 사용 안 함</p>';
  }

  function onProfileSubmit() {
    var nickEl = $('#meNick');
    var regionEl = $('#meRegion');
    var errEl = $('#meErr');
    if (!nickEl || !regionEl) return;
    var nick = nickEl.value.trim().replace(/\s+/g, ' ');
    var err = validateNickname(nick);
    if (err) { errEl.textContent = err; errEl.hidden = false; nickEl.focus(); return; }
    state.prefs.profile = { nickname: nick, region: regionEl.value };
    state.prefs.onboarded = true;
    TS.savePrefs(state.prefs);
    renderMe();
    renderFeed();
    toast('프로필을 저장했어요.');
  }

  /* ─────────────────────────── 백엔드 안내 모달 ─────────────────────────── */
  function openBackendInfo() {
    var isSupa = state.backendMode === 'supabase';
    openModal('backend', '' +
      '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="bkTitle">' +
        '<h3 id="bkTitle">' + (isSupa ? 'Supabase 연결됨' : '백엔드 연동 준비 완료') + '</h3>' +
        '<p class="dlg-sub">' + (isSupa
          ? '지금은 <b>Supabase 무료 티어</b>에 연결되어 있어 모든 방문자가 같은 글·댓글·공감을 실시간(12초 간격)으로 공유해요.'
          : '지금은 <b>로컬 체험 모드</b>예요. 글·댓글·공감이 이 기기(localStorage)에만 저장되어 다른 방문자에게는 보이지 않아요.') + '</p>' +
        '<ol class="steps">' +
          '<li>supabase.com 에서 무료 프로젝트를 만들고, SQL Editor 에서 <code>talk/supabase-schema.sql</code> 을 실행해요.</li>' +
          '<li>Project Settings → API 의 <b>Project URL</b> 과 <b>anon public key</b> 를 복사해요.</li>' +
          '<li><code>talk/store.js</code> 맨 위 <code>CFG.supabaseUrl</code>, <code>CFG.supabaseAnonKey</code> 에 붙여 넣고 배포하면 끝이에요.</li>' +
        '</ol>' +
        '<p class="dlg-note">무료 티어 한도(Postgres 500MB, MAU 5만, Realtime 동시 연결 200 등) 안에서 0원으로 운영할 수 있어요. 7일 동안 요청이 없으면 프로젝트가 잠시 멈추니 가끔 열어 주세요.</p>' +
        '<div class="dlg-actions"><button type="button" class="btn primary" data-action="close-modal">확인</button></div>' +
      '</div>');
  }

  /* ─────────────────────────── 초기화 ─────────────────────────── */
  function openReset() {
    var isSupa = state.backendMode === 'supabase';
    openModal('reset', '' +
      '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="resetTitle">' +
        '<h3 id="resetTitle">이 기기의 데이터를 초기화할까요?</h3>' +
        '<p class="dlg-sub">' + (isSupa
          ? '이 기기에 저장된 내 프로필·공감 표시·차단·신고 내역이 지워집니다. 서버에 올라간 글과 댓글은 그대로 남아요.'
          : '내 닉네임, 글·댓글·공감, 차단·신고 내역이 모두 지워지고 샘플 데이터로 되돌아갑니다.') + '</p>' +
        '<div class="dlg-actions">' +
          '<button type="button" class="btn ghost" data-action="close-modal">취소</button>' +
          '<button type="button" class="btn danger" data-action="confirm-reset">초기화</button>' +
        '</div>' +
      '</div>');
  }

  function confirmReset() {
    TS.clearLocal();
    location.reload();
  }

  /* ─────────────────────────── PWA 설치 ─────────────────────────── */
  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }
  function isIOS() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function updateInstallUI() {
    var standalone = isStandalone();
    var topBtn = $('#installTop');
    if (topBtn) topBtn.hidden = standalone || (!deferredPrompt && !isIOS());
    var banner = $('#installBanner');
    if (!banner) return;
    var dismissed = state.prefs.bannerDismissedAt && (Date.now() - state.prefs.bannerDismissedAt < 14 * 864e5);
    var eligible = !standalone && !dismissed && (!!deferredPrompt || isIOS());
    banner.hidden = !eligible;
  }

  function setupInstall() {
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredPrompt = e;
      updateInstallUI();
    });
    window.addEventListener('appinstalled', function () {
      deferredPrompt = null;
      toast('홈 화면에 추가되었어요! 이제 앱처럼 열려요.');
      updateInstallUI();
    });
    updateInstallUI();
  }

  function openInstallHelp() {
    openModal('install', '' +
      '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="insTitle">' +
        '<h3 id="insTitle">홈 화면에 추가하기</h3>' +
        '<p class="dlg-sub">휴대폰 브라우저에서 앱처럼 설치하는 방법이에요.</p>' +
        '<div class="help-list">' +
          '<div><b>Android · Chrome</b><span>오른쪽 위 ⋮ 메뉴 → ‘홈 화면에 추가’ 또는 ‘앱 설치’를 누르세요.</span></div>' +
          '<div><b>iPhone · iPad · Safari</b><span>하단 공유 버튼(□↑) → ‘홈 화면에 추가’를 누르세요.</span></div>' +
          '<div><b>PC · Chrome / Edge</b><span>주소창 오른쪽의 설치 아이콘(⊕ 모양)을 누르세요.</span></div>' +
        '</div>' +
        '<div class="dlg-actions"><button type="button" class="btn primary" data-action="close-modal">확인</button></div>' +
      '</div>');
  }

  function installApp() {
    if (deferredPrompt) {
      var promptEvent = deferredPrompt;
      deferredPrompt = null;
      promptEvent.prompt();
      promptEvent.userChoice.then(function (choice) {
        if (choice && choice.outcome === 'accepted') toast('설치를 시작했어요.');
        else updateInstallUI();
      }).catch(function () { updateInstallUI(); });
    } else if (isStandalone()) {
      toast('이미 앱처럼 실행 중이에요.');
    } else {
      openInstallHelp();
    }
  }

  function dismissBanner() {
    state.prefs.bannerDismissedAt = Date.now();
    TS.savePrefs(state.prefs);
    updateInstallUI();
  }

  /* ─────────────────────────── 화면 전환 ─────────────────────────── */
  function switchView(view) {
    state.view = view;
    ['feed', 'write', 'me'].forEach(function (v) {
      var el = $('#view-' + v);
      if (el) el.hidden = (v !== view);
    });
    $$('.tab').forEach(function (b) {
      var on = b.getAttribute('data-tab') === view;
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    if (view === 'me') renderMe();
    if (view === 'write') prepareWrite();
    if (view === 'feed') renderFeed();
    window.scrollTo(0, 0);
  }

  /* ─────────────────────────── 이벤트 ─────────────────────────── */
  function onClick(e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.getAttribute('data-action');
    switch (action) {
      case 'close-modal': closeModal(); break;
      case 'tab': switchView(el.getAttribute('data-tab')); break;
      case 'chip-topic':
        state.filter.topic = el.getAttribute('data-topic') || '전체';
        renderTopics();
        renderFeed();
        break;
      case 'sort':
        state.filter.sort = el.getAttribute('data-sort') || 'new';
        updateSortSeg();
        renderFeed();
        break;
      case 'wtopic':
        state.writeTopic = el.getAttribute('data-wtopic') || '일상';
        renderWriteTopics();
        break;
      case 'like': toggleLike(el.getAttribute('data-id')); break;
      case 'open-post': openPost(el.getAttribute('data-id')); break;
      case 'report': openReport(el.getAttribute('data-type'), el.getAttribute('data-id')); break;
      case 'block': openBlock(el.getAttribute('data-nick')); break;
      case 'confirm-block': confirmBlock(); break;
      case 'unblock': unblock(el.getAttribute('data-nick')); break;
      case 'welcome-skip':
        state.prefs.onboarded = true;
        TS.savePrefs(state.prefs);
        closeModal();
        toast('언제든 내 프로필에서 닉네임과 지역을 정할 수 있어요.');
        break;
      case 'backend-info': openBackendInfo(); break;
      case 'install-app': installApp(); break;
      case 'dismiss-banner': dismissBanner(); break;
      case 'reset-data': openReset(); break;
      case 'confirm-reset': confirmReset(); break;
    }
  }

  function onChange(e) {
    var t = e.target;
    if (!t) return;
    if (t.id === 'regionFilter') {
      state.filter.region = t.value;
      renderFeed();
    } else if (t.name === 'reason') {
      var urgent = $('#reportUrgent');
      if (urgent) urgent.hidden = !/불법촬영물|미성년자/.test(t.value);
    }
  }

  function onInput(e) {
    if (e.target && e.target.id === 'wText') updateCharCount();
  }

  function onSubmit(e) {
    var f = e.target;
    if (!f || !f.id) return;
    if (f.id === 'writeForm') { e.preventDefault(); onWriteSubmit(); }
    else if (f.id === 'commentForm') { e.preventDefault(); onCommentSubmit(); }
    else if (f.id === 'reportForm') { e.preventDefault(); submitReport(); }
    else if (f.id === 'welcomeForm') { e.preventDefault(); submitWelcome(); }
    else if (f.id === 'profileForm') { e.preventDefault(); onProfileSubmit(); }
  }

  function onKeyDown(e) {
    if (e.key === 'Escape' && state.modal) closeModal();
  }

  /* ─────────────────────────── 기동 ─────────────────────────── */
  function applyData(data) {
    state.posts = (data && data.posts) || [];
    state.comments = (data && data.comments) || [];
  }

  function maybeStartPolling() {
    if (state.backendMode !== 'supabase' || pollTimer) return;
    pollTimer = setInterval(function () {
      if (document.visibilityState === 'hidden') return;
      state.backend.refresh().then(function (data) {
        var known = {};
        state.posts.forEach(function (p) { known[p.id] = true; });
        var hadPosts = state.posts.length > 0;
        applyData(data);
        renderFeed();
        if (state.modal === 'detail' && state.openPostId) refreshDetail(false);
        if (state.view === 'me') {
          var me = $('#view-me');
          if (me && !me.contains(document.activeElement)) renderMe();
        }
        var fresh = state.posts.filter(function (p) { return !known[p.id]; }).length;
        if (hadPosts && fresh > 0) toast('새 글이 ' + fresh + '개 올라왔어요.');
      }).catch(function (e) { console.warn('[톡피드] 새 글 확인 실패', e); });
    }, TS.CFG.pollMs);
  }

  function boot() {
    state.backend = TS.createBackend();
    state.backendMode = state.backend.mode;

    renderTopics();
    renderRegionSelects();
    updateSortSeg();
    updateModeChip();
    renderWriteTopics();
    updateCharCount();
    bindEvents();
    setupInstall();
    registerSW();

    state.backend.init().then(function (data) {
      applyData(data);
      state.ready = true;
      renderFeed();
      updateInstallUI();
      var tab = requestedTab();
      if (!state.prefs.onboarded) openWelcome();
      else if (tab) switchView(tab);
      maybeStartPolling();
    }).catch(function (err) {
      console.warn('[톡피드] 백엔드 초기화 실패 — 로컬 모드로 전환:', err);
      state.backend = TS.localBackend;
      state.backendMode = 'local';
      updateModeChip();
      return TS.localBackend.init().then(function (data) {
        applyData(data);
        state.ready = true;
        renderFeed();
        updateInstallUI();
        if (!state.prefs.onboarded) openWelcome();
        toast('서버에 연결하지 못해 이 기기에 저장된 글로 시작할게요.');
      });
    });
  }

  function bindEvents() {
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('input', onInput);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('keydown', onKeyDown);

    /* 다른 탭에서 바뀐 로컬 데이터 반영 */
    window.addEventListener('storage', function (e) {
      if (e.key === TS.LOCAL_KEY && state.backendMode === 'local' && state.ready) {
        TS.localBackend.init().then(function (data) {
          applyData(data);
          renderFeed();
          if (state.modal === 'detail' && state.openPostId) refreshDetail(false);
        });
      }
    });

    /* 상대 시간 주기 갱신 (입력 중인 화면은 건드리지 않음) */
    setInterval(function () {
      if (!state.ready) return;
      if (state.view === 'feed' && state.modal !== 'detail') renderFeed();
    }, 60000);
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    var doReg = function () {
      navigator.serviceWorker.register('./sw.js').catch(function (e) {
        console.warn('[톡피드] 서비스워커 등록 실패:', e);
      });
    };
    if (document.readyState === 'complete') doReg();
    else window.addEventListener('load', doReg);
  }

  /* PWA 바로가기(?tab=write / ?tab=me) 지원 */
  function requestedTab() {
    try {
      var t = new URLSearchParams(window.location.search).get('tab');
      return (t === 'write' || t === 'me' || t === 'feed') ? t : null;
    } catch (e) { return null; }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
