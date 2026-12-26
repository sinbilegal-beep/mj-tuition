/* 엠앤제이 교육비 문자 — 화면 동작 (원장님 전용 · GitHub Pages 정적 앱)
 * 데이터는 새 Apps Script 웹앱(API_URL)의 JSON API 와만 주고받습니다.
 * PIN·학생 데이터·연락처는 이 저장소(공개)에 들어 있지 않습니다. */
var API_URL = 'https://script.google.com/macros/s/AKfycbyHibn0Ly-eTgnax0dO1dKOZgQtMBLuLfCG-nKwPVXduVO_9P-8azmUjkkNjGzW1oh0/exec';
var TKEY = 'mjt_token_v1';   // 접속 토큰 (기기에 남음)
var MKEY = 'mjt_month_v1';   // 마지막으로 보던 월

var ST = {
  token: '', month: '', months: [], students: [], contacts: [], templates: [], settings: {}, logs: [], logMap: {},
  filter: '전체', q: '', selected: {}, bulkIds: {}, bulkBusy: false, editingTplNew: false, busy: false, seq: {}, aseq: {}, editName: '',
  sort: 'grade', dir: 'asc',     // v6 — 명단 정렬 (학년순 중·고등 구분 / 가나다순 · 오름·내림)
  loadSeq: 0, writeSeq: 0,       // v6 — 늦게 도착한 응답·동기화가 최신 화면/수정을 덮지 않게 하는 세대 번호
  allStudents: [], hiddenCount: 0,   // v7 — apiLoad 원본 학생 전체 · 진도관리앱 기준 휴원·퇴원으로 숨긴 인원
  teacher: '', school: '',           // v9 — 선생님 반 필터('' | '정현' | '민지애') · 학부 필터('' | 'high' | 'middle')
  roster: { tab: 'current', q: '' }, // v9 — 👥 명단 관리 모달 상태
  binder: { q: '', sel: {}, busy: false },   // v10 — 📒 바인더 관리 모달 상태 (검색어 · 학생별 목표 바인더 금액 · 저장 중)
  special: { q: '', sel: {}, busy: false, teacher: '', school: '', view: '', direct: {}, range: '', prog: null, progSel: {}, progLoading: false, progBusy: false, progSeq: 0 },  // v16 — ❄️ 특강 일괄 입력 모달 상태 (검색어 · 목표 특강 금액 · 저장 중 / v17 — 반·학부·보기 필터 · 직접 입력 펼침 / v19 — 진도앱 특강 횟수 불러오기 기간·결과·체크·요청 세대)
  sib: { name: '', names: [], unionIds: [] },   // v13 — 👨‍👩‍👧 형제·자매 선택 모달 상태 (누른 학생 · 묶인 이름 · 공지 합집합)
  memoChips: MT.parseMemoChips(null),  // v14 — 📝 메모 빠른 칩 목록 (localStorage mjt_memo_chips_v1 · 기본 프리셋 4개)
  remind: false, pseq: {},            // v15 — 🔔 리마인드 모드(미입금 학생만 · 재안내 문구) · 학생별 입금완료 저장 세대 번호
  billMode: 'regular',               // v20 — 문자 발송 모드('regular' 정규 | 'special' ❄️ 특강 | 'combined' 합산) · 첫 진입은 항상 정규(안전 기본값 · localStorage 저장 안 함)
  addFee: 500000, directBusy: false, restoreBusy: {},   // v9 — 직접 추가 단가(기본 50만) · 다시 넣기 요청 중인 학생
  imp: { missing: [], sel: {}, fee: {}, loading: false, busy: false },   // v7 — 진도관리앱에서 불러오기 상태
  customText: {},  // v18 — 문자 미리보기 직접 수정본 (세션 메모리 전용 · 시트·서버 저장 안 함 · key: 'single:이름' | 'group:이름1,이름2')
  includeSpecial: {},  // v21 — 정규 모드 학생별 ❄️ 특강 포함 토글 (localStorage mjt_include_special_v1 · 키 '{월}|{이름}')
  specialPays: {},     // v22 — 특강결제 기록 { 이름: { student, kind, paidKind, paidMonth, amount, paidAt } } (서버 특강결제 보조 탭)
  specialCounts: {},   // v22 — 진도앱 특강일정 1월·2월 횟수 { 이름: { janCount, febCount, totalCount, janAmount, febAmount, totalAmount } }
  countsSeq: 0,        // v22 — 횟수 불러오기 요청 세대
  spkSeq: {},          // v22 — 학생별 특강 구분 저장 세대
  sseq: {},            // v23 — 학생별 특강 발송완료 저장 세대
  expanded: {},        // v26 — 펼쳐 둔 학생 카드 이름 맵 (처음엔 비어 있음 = 모두 접힘 · 세션 메모리 전용 · 시트·서버 저장 안 함)
  autoQ: '',           // v26 — 검색어가 바뀌어 '결과 1명 자동 펼침'을 한 번만 하기 위한 마지막 검색어
  sendLogs: [],        // v27 — 발송 이력 (서버 발송이력 탭 · 보는 달 기준 · [{ at, month, student, kind, amount, message, note }])
  histAll: {},         // v27 — 카드별 '보낸 기록' 전체 펼침('전체 N건 보기') 토글 (세션 메모리)
  histBody: {}         // v27 — 보낸 기록 항목의 본문 전체 펼침 토글 (세션 메모리 · 키: 이름|at|kind)
};
var memoTimers = {};

function el(id) { return document.getElementById(id); }

/* ───────────────────────── 서버 통신 ───────────────────────── */
function tokGet() { try { return localStorage.getItem(TKEY) || ST.token || ''; } catch (e) { return ST.token || ''; } }
function savedMonth() { try { return localStorage.getItem(MKEY) || ''; } catch (e) { return ''; } }

/* ───────── v6 · 월별 마지막 응답 캐시 (Stale-While-Revalidate) ───────── */
/** localStorage 'mjt_cache_v1_{월}' 에서 마지막 apiLoad 응답을 읽습니다 (없거나 망가지면 null) */
function cacheGet(month) {
  if (!month) return null;
  try {
    var raw = localStorage.getItem(MT.cacheKey(month));
    if (!raw) return null;
    var o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || !o.month || Object.prototype.toString.call(o.students) !== '[object Array]') return null;
    return o;
  } catch (e) { return null; }
}
function cacheSet(r) {
  if (!r || !r.month) return;
  try { localStorage.setItem(MT.cacheKey(r.month), JSON.stringify(r)); } catch (e) {}
}
/** 지금 화면 상태를 apiLoad 응답과 같은 모양으로 캐시에 저장 (로컬 수정 직후에도 캐시가 최신으로 남게) */
function cacheNow() {
  if (!ST.month) return;
  var logs = [];
  for (var k in ST.logMap) {
    var l = ST.logMap[k];
    if (!l) continue;
    logs.push({ month: l.month || ST.month, student: l.student || k, noticeIds: MT.parseIds(l.noticeIds), memo: l.memo || '', status: l.status || '미발송', sentAt: l.sentAt || '' });
  }
  // v22 — 캐시에는 시트 H열 원본 특강 금액(specialRaw)과 특강결제 기록(specialPays)도 함께 저장
  var studentsOut = ((ST.allStudents && ST.allStudents.length) ? ST.allStudents : ST.students).map(function (st) {
    var o = {};
    for (var k in st) if (Object.prototype.hasOwnProperty.call(st, k)) o[k] = st[k];
    if (st.specialRaw != null) o.special = st.specialRaw;
    return o;
  });
  var pays = [];
  for (var pn in ST.specialPays) if (Object.prototype.hasOwnProperty.call(ST.specialPays, pn) && ST.specialPays[pn]) pays.push(ST.specialPays[pn]);
  cacheSet({ ok: true, version: (el('hdrVer') ? el('hdrVer').textContent : ''), month: ST.month, months: ST.months, students: studentsOut, contacts: ST.contacts, templates: ST.templates, settings: ST.settings, logs: logs, specialPays: pays, sendLogs: (ST.sendLogs || []).slice() });   // v27 — 보낸 기록도 캐시에 함께
}
/** 로컬 수정 발생 표시 — 수정 전에 보낸 apiLoad 응답이 화면을 덮어쓸지 판단하는 데 씁니다 */
function bumpWrite() { ST.writeSeq = (ST.writeSeq || 0) + 1; }

function netPost(body, cb) {
  try {
    fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: body,
      redirect: 'follow',
      keepalive: true
    }).then(function (res) { return res.text(); }).then(function (txt) { cb(null, txt); },
      function (err) { cb(err || new Error('네트워크 오류'), null); });
  } catch (e) { cb(e, null); }
}

/** call('apiLoad', [payload], 성공, 실패) — 서버는 마지막 인자로 접속 토큰을 확인합니다 */
function call(fn, args, ok, fail) {
  var a = (args || []).slice();
  a.push(tokGet());
  var body;
  try { body = JSON.stringify({ fn: fn, args: a }); } catch (e) { toast('오류: ' + e, true); return; }
  netPost(body, function (err, txt) {
    if (err) { fail ? fail({ message: '서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.' }) : toast('서버에 연결하지 못했습니다.', true); return; }
    var r;
    try { r = JSON.parse(txt); } catch (e) { fail ? fail({ message: '서버 응답을 읽지 못했습니다.' }) : toast('서버 응답을 읽지 못했습니다.', true); return; }
    if (r && r.ok === false && r.error === 'unauthorized') { lockNow('세션이 만료되었습니다. PIN을 다시 입력해 주세요.'); return; }
    if (r && r.ok === false) {
      if (fail) fail(r); else toast(r.message || '요청을 처리하지 못했습니다.', true);
      return;
    }
    ok && ok(r);
  });
}

/* ───────────────────────── 잠금 화면 ───────────────────────── */
function showLock(msg) {
  el('app').classList.add('hidden');
  el('lock').classList.remove('hidden');
  el('lockMsg').textContent = msg || '';
  el('pinInput').value = '';
  el('pinGo').disabled = false;
  setTimeout(function () { try { el('pinInput').focus(); } catch (e) {} }, 80);
}
function lockNow(msg) {
  ST.token = '';
  ST.loadSeq = (ST.loadSeq || 0) + 1;   // 진행 중이던 apiLoad 응답이 잠금 화면 뒤로 들어오지 않게
  try { localStorage.removeItem(TKEY); } catch (e) {}
  setSync('');
  showLock(msg || '');
}
function lockSubmit(ev) {
  ev.preventDefault();
  var pin = el('pinInput').value.replace(/[^0-9]/g, '');
  if (pin.length !== 4) { el('lockMsg').textContent = 'PIN 숫자 4자리를 입력해 주세요.'; return; }
  el('pinGo').disabled = true;
  el('lockMsg').textContent = '확인 중…';
  call('apiVerifyPin', [pin], function (r) {
    ST.token = r.token;
    try { localStorage.setItem(TKEY, r.token); } catch (e) {}
    el('lockMsg').textContent = '';
    el('lock').classList.add('hidden');
    el('app').classList.remove('hidden');
    loadMonth(ST.month || savedMonth());
  }, function (r) {
    el('pinGo').disabled = false;
    el('lockMsg').textContent = (r && r.message) || '비밀번호가 맞지 않습니다.';
    try { el('pinInput').select(); } catch (e) {}
  });
}

/* ───────────────────────── 데이터 불러오기 ───────────────────────── */
function showLoading(on) { el('loading').classList.toggle('hidden', !on); }

/** 헤더 부제 옆의 작은 동기화 표시: '동기화 중…' → '동기화 HH:MM' (실패 시 '동기화 실패') */
function setSync(state, serverTime) {
  var n = el('syncNote');
  if (!n) return;
  n.textContent = MT.syncLabel(state, serverTime);
  n.className = 'syncnote' + (state ? ' ' + state : '');
  n.setAttribute('data-state', state || '');
}

/** 월 전환 — 그 달 캐시가 있으면 서버 응답을 기다리지 않고 즉시 그리고 뒤에서 최신화합니다 */
function loadMonth(month) {
  var name = month || '';
  var cached = cacheGet(name);
  if (cached) {
    applyData(cached);
    fetchMonth(cached.month, true);
  } else {
    fetchMonth(name, false);
  }
}

/** apiLoad — hadCache=true 면 화면을 이미 캐시로 그린 상태이므로 전체 로딩 없이 뒤에서 조용히 동기화 */
function fetchMonth(month, hadCache) {
  var seq = (ST.loadSeq || 0) + 1;
  ST.loadSeq = seq;
  var wseq = ST.writeSeq || 0;
  ST.busy = true;
  showLoading(!hadCache);
  setSync('syncing');
  call('apiLoad', [{ month: month || '' }], function (r) {
    if (seq !== ST.loadSeq) return;
    ST.busy = false;
    showLoading(false);
    // 동기화를 시작한 뒤에 사용자가 금액·메모 등을 고쳤다면 그 수정을 늦게 온 응답으로 덮지 않습니다
    if (hadCache && (ST.writeSeq || 0) !== wseq) { setSync('done', r.serverTime); return; }
    applyData(r);
    setSync('done', r.serverTime);
  }, function (r) {
    if (seq !== ST.loadSeq) return;
    ST.busy = false;
    showLoading(false);
    if (hadCache) {
      // 저장된 화면은 그대로 두고 토큰도 유지 — 다음에 다시 동기화하면 됩니다
      setSync('error');
      toast((r && r.message) || '동기화하지 못했습니다. 저장된 화면을 그대로 보여 드리고 있어요.', true);
    } else {
      setSync('');
      toast((r && r.message) || '데이터를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.', true);
    }
  });
}

function applyData(r) {
  var prevMonth = ST.month;
  ST.months = r.months || [];
  ST.month = r.month || '';
  ST.specialPays = MT.specialPayMap(r.specialPays || []);   // v22 — 통합 완납 등 특강결제 기록
  ST.allStudents = r.students || [];
  decorateStudents();   // v22 — 학생마다 특강 청구 구분 · 통합 완납 제외 · 표시 합계를 계산
  // v7 — 진도관리앱(학생DB)에서 휴원·퇴원으로 처리한 학생은 목록·건수·일괄발송 대상에서 자동으로 숨김
  ST.students = MT.visibleStudents(ST.allStudents);
  ST.hiddenCount = ST.allStudents.length - ST.students.length;
  ST.contacts = r.contacts || [];
  ST.templates = r.templates || [];
  ST.settings = r.settings || {};
  ST.logs = r.logs || [];
  ST.logMap = MT.logMap(ST.logs);
  ST.sendLogs = r.sendLogs || [];   // v27 — 발송 이력 (발송이력 탭 · 보는 달 기준)
  if (prevMonth && prevMonth !== ST.month) { ST.customText = {}; ST.expanded = {}; ST.autoQ = ''; ST.histAll = {}; ST.histBody = {}; }   // v18/v26/v27 — 달을 바꾸면 직접 수정본·펼침 상태·보낸 기록 펼침도 새 달 기준으로 초기화(모두 접힘)
  ST.selected = {}; ST.bulkIds = {}; ST.bulkBusy = false; ST.seq = {}; ST.aseq = {}; ST.pseq = {}; ST.sseq = {}; ST.editName = '';
  ST.special.sel = {}; ST.special.busy = false; ST.special.teacher = ''; ST.special.school = ''; ST.special.view = ''; ST.special.direct = {};   // v16/v17 — 특강 일괄 입력 모달 상태 초기화
  try { localStorage.setItem(MKEY, ST.month); } catch (e) {}
  cacheSet(r);
  el('monthSel').innerHTML = ST.months.map(function (m) {
    return '<option value="' + MT.esc(m) + '">' + MT.esc(m) + (m === ST.month ? ' (보는 중)' : '') + '</option>';
  }).join('');
  el('monthSel').value = ST.month;
  el('hdrMonth').textContent = ST.month + ' · ' + ST.students.length + '명';
  updateFilters();
  syncNextMonthBtn();
  renderList();
  updateBulkBar();
  loadSpecialCounts();   // v22 — 진도앱 특강일정 1월·2월 횟수 (읽기 전용 · 조용히)
}

function studentByName(name) {
  for (var i = 0; i < ST.students.length; i++) if (ST.students[i].name === name) return ST.students[i];
  return null;
}

/* ───────────────────────── v23 · 정규 ↔ ❄️ 특강 발송완료 분리 ───────────────────────── */
/** 지금 모드·달 기준 이 학생의 발송완료 정보 { sent, sentAt } — 정규=발송기록 · 특강=특강결제 specialSent[달] · 합산=둘 다 */
function sentInfoOf(name) {
  var s = studentByName(name);
  if (!s) s = (ST.allStudents || []).filter(function (x) { return x && x.name === name; })[0] || { name: name, special: 0 };
  return MT.sentInfoForMode(ST.billMode, ST.month, s, ST.logMap[name], ST.specialPays);
}
/** 지금 모드의 발송완료를 반영한 보기용 발송기록 맵 (필터·건수·요약 바가 모드별 보냄을 세도록) */
function currentLogView() {
  return MT.sentViewLogMap(ST.students, ST.logMap, ST.specialPays, ST.month, ST.billMode);
}
function localStamp() {
  var d = new Date();
  function p(n) { return (n < 10 ? '0' : '') + n; }
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}
function emptySpecialRec(name) {
  return { student: name, kind: '', paidKind: '', paidMonth: '', amount: 0, paidAt: '', specialSent: {} };
}
/** 특강 발송완료 저장/해제 — 낙관적 UI 후 apiMarkSpecialSent · 실패 시 롤백. 정규 발송기록은 건드리지 않습니다. */
function setSpecialSent(name, sent) {
  var month = ST.month;
  var prevRec = ST.specialPays[name] ? JSON.parse(JSON.stringify(ST.specialPays[name])) : null;
  var has = !!(prevRec && prevRec.specialSent && prevRec.specialSent[month]);
  if (sent && has) return;
  if (!sent && !has) return;
  if (sent) {
    var rec = prevRec ? JSON.parse(JSON.stringify(prevRec)) : emptySpecialRec(name);
    if (!rec.specialSent) rec.specialSent = {};
    rec.specialSent[month] = localStamp();
    ST.specialPays[name] = rec;
  } else {
    var rec2 = JSON.parse(JSON.stringify(prevRec));
    if (rec2.specialSent) delete rec2.specialSent[month];
    if (rec2.kind || rec2.paidKind || (rec2.specialSent && Object.keys(rec2.specialSent).length)) ST.specialPays[name] = rec2;
    else delete ST.specialPays[name];
  }
  ST.sseq[name] = (ST.sseq[name] || 0) + 1;
  var mySeq = ST.sseq[name];
  bumpWrite();
  paintCard(name); updateFilters(); updateSummary(); cacheNow();
  call('apiMarkSpecialSent', [{ month: month, student: name, sent: !!sent }], function (r) {
    if (ST.sseq[name] !== mySeq) return;
    var mapped = r.record ? MT.specialPayMap([r.record])[name] : null;
    if (mapped) ST.specialPays[name] = mapped; else delete ST.specialPays[name];
    bumpWrite();
    paintCard(name); updateFilters(); updateSummary(); cacheNow();
    toast(name + ' 학생 — ' + (sent ? '❄️ 특강 발송완료로 표시했습니다.' : '❄️ 특강 발송완료를 해제했습니다.'));
  }, function (r) {
    if (ST.sseq[name] !== mySeq) return;
    if (prevRec) ST.specialPays[name] = prevRec; else delete ST.specialPays[name];
    bumpWrite();
    paintCard(name); updateFilters(); updateSummary(); cacheNow();
    toast((r && r.message) || '특강 보냄 표시를 저장하지 못했습니다.', true);
  });
}
/** 📱 문자 보내기·보냄 체크를 지금 모드에 맞게 기록 — regular: 정규 · special: 특강 · combined: 정규+특강 둘 다 */
function markSentCurrent(name, idsOverride) {
  if (sentInfoOf(name).sent) return;
  if (ST.billMode === 'special') { setSpecialSent(name, true); return; }
  if (ST.billMode === 'combined') {
    var s = studentByName(name);
    if (!s) return;
    var regSent = MT.statusOf(ST.logMap[name]) === '보냄';
    if (!regSent) markSent(name, idsOverride);
    if (MT.specialOf(s) > 0 && !MT.specialSentAt(ST.specialPays, ST.month, name)) setSpecialSent(name, true);
    return;
  }
  markSent(name, idsOverride);
}
/** 보냄/미발송 토글 — 지금 모드에 맞게 정규·특강 발송완료를 따로 저장 (합산은 둘 다) */
function toggleSentCurrent(name) {
  var sent = sentInfoOf(name).sent;
  if (ST.billMode === 'regular') { saveLog(name, { status: sent ? '미발송' : '보냄' }); return; }
  if (ST.billMode === 'special') { setSpecialSent(name, !sent); return; }
  if (!sent) { markSentCurrent(name); return; }
  if (MT.statusOf(ST.logMap[name]) === '보냄') saveLog(name, { status: '미발송' });
  if (MT.specialSentAt(ST.specialPays, ST.month, name)) setSpecialSent(name, false);
}
/** v9 — 상단 반·학부 필터를 적용한 학생 목록 (상태 필터·검색 전 단계) */
function rosterStudents() { return MT.filterRoster(ST.students, ST.teacher, ST.school); }
/** v15 — 지금 목록의 기준 학생 목록: 반·학부 필터(+ 🔔 리마인드 모드면 입금완료 체크가 안 된 미입금 학생만) */
function baseStudents() {
  var list = rosterStudents();
  // v20 — ❄️ 특강 모드는 특강 > 0 인 학생만 자동 필터 (리마인드 모드는 정규·합산에서만 적용)
  if (ST.billMode === 'special') return MT.filterBillMode(list, 'special');
  return ST.remind ? MT.filterNotPaid(list) : list;
}
function phoneOf(name) {
  for (var i = 0; i < ST.contacts.length; i++) if (ST.contacts[i].name === name) return ST.contacts[i].phone || '';
  return '';
}
function ctx() {
  return { settings: ST.settings, month: ST.month, templates: ST.templates, logMap: ST.logMap, contacts: ST.contacts, students: ST.students, remind: !!ST.remind, mode: ST.billMode, includeSpecial: includeForCtx };
}

/* ───────────────────────── v21 · 학생별 ❄️ 특강 포함 토글 (정규 모드) ───────────────────────── */
/** localStorage mjt_include_special_v1 에서 월·학생별 특강 포함 상태를 읽습니다 (없거나 망가지면 {}) */
function includeLoad() {
  var raw = null;
  try { raw = localStorage.getItem(MT.INCLUDE_KEY); } catch (e) {}
  ST.includeSpecial = MT.parseIncludeMap(raw);
}
function includeSave() {
  try { localStorage.setItem(MT.INCLUDE_KEY, JSON.stringify(ST.includeSpecial || {})); } catch (e) {}
}
/** 지금 보는 달에서 이 학생의 특강 포함 여부 (정규 모드 카드 토글) */
function includeOn(name) { return MT.isIncluded(ST.includeSpecial, ST.month, name); }
/** ctx().includeSpecial 로 넘기는 판정 함수 — 정규 모드에서 토글이 켜진 학생만 특강을 합계·문자에 포함 */
function includeForCtx(name) { return ST.billMode === 'regular' && includeOn(name); }
/** 학생 카드의 ❄️ 특강 포함 토글 — 정규 모드에서 special > 0 인 학생만. 즉시 그 학생의 합계·금액 줄·문자·리마인드·형제 합본에 반영 */
function toggleIncludeSpecial(name) {
  if (ST.billMode !== 'regular') return;
  var s = studentByName(name);
  if (!s || MT.specialOf(s) <= 0) return;
  var k = MT.includeKey(ST.month, name);
  var next = !ST.includeSpecial[k];
  if (next) ST.includeSpecial[k] = true; else delete ST.includeSpecial[k];
  includeSave();
  bumpWrite();
  paintCard(name); updateSummary(); cacheNow();
  toast(name + ' 학생 — ' + (next ? ('❄️ 특강 ' + MT.fmtWon(MT.specialOf(s)) + '을 정규 문자에 포함했습니다. 합계 ' + MT.fmtWon(MT.regularTotalFor(s, true))) : '특강비를 정규 문자에서 뺐습니다.'));
}

/* ───────────────────────── v22 · ❄️ 특강 청구 구분(1월·2월·통합) · 통합 완납(다음 달 2월 이중 청구 방지) ───────────────────────── */
/** 학생 한 명 — 시트 H열 원본 특강 금액(specialRaw) · 특강결제 기록 · 1·2월 횟수로 표시용 구분·제외·합계를 계산합니다.
 *  · 2월에 '통합' 이거나 통합 완납(bothPaid)이면 이 달 특강 청구에서 제외(특강 0원 · 합계에서 빠짐)
 *  · 1월에 '2월' 구분이면 1월 청구 제외(2월 청구 예정) */
function decorateStudent(s) {
  if (!s || !s.name) return;
  var rec = ST.specialPays[s.name] || null;
  var raw = (s.specialRaw != null && s.specialRaw !== '') ? MT.amountInt(s.specialRaw) : MT.amountInt(s.special);
  var counts = ST.specialCounts[s.name] || null;
  var kind = MT.specialKindFor(ST.month, rec ? rec.kind : '', raw, counts);
  var bothPaid = MT.isBothPaid(rec);
  var excl = MT.isSpecialExcluded(ST.month, kind, bothPaid);
  s.specialRaw = raw;
  s.specialKind = kind;
  s.bothPaid = bothPaid;
  s.specialExcluded = excl;
  s.special = excl ? 0 : raw;
  s.total = MT.amountTotal(s.fee, s.unpaid, s.binder, s.special);
}
function decorateStudents() {
  (ST.allStudents || []).forEach(decorateStudent);
}
/** 진도앱 특강일정 1월·2월 횟수 불러오기 — apiGetProgressSpecialCounts({ month, range: '2027-01~2027-02' }) 읽기 전용 호출.
 *  실패해도 조용히 넘어갑니다(횟수 없이도 구분 버튼·통합 완납은 동작). */
function loadSpecialCounts() {
  var seq = (ST.countsSeq || 0) + 1;
  ST.countsSeq = seq;
  var month = ST.month;
  call('apiGetProgressSpecialCounts', [{ month: month, range: '2027-01~2027-02' }], function (r) {
    if (seq !== ST.countsSeq || month !== ST.month) return;
    ST.specialCounts = MT.specialCountsMap(r.items || []);
    decorateStudents();
    var ae = document.activeElement;
    var typing = !!(ae && ae.closest && ae.closest('#list') && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA'));
    if (!typing) { updateFilters(); renderList(); updateBulkBar(); } else updateSummary();
  }, function () {});
}
/** 1·2월 횟수 (없으면 null) */
function kindCountsOf(name) { return ST.specialCounts[name] || null; }
/** 카드에 3버튼 세그먼트를 보여 줄 학생인지 — 특강 > 0(시트 원본 포함) 또는 진도앱 특강일정에 있는 학생 */
function hasSpecialKindCtl(s) {
  if (!s || !s.name) return false;
  if (MT.specialOf(s) > 0 || MT.amountInt(s.specialRaw) > 0) return true;
  return !!kindCountsOf(s.name);
}
/** v22/v24 — 3버튼 세그먼트: 1월 · 2월 · 통합 — 항상 두 줄 고정(윗줄 '1월 8회' · 아랫줄 '400,000원' · 횟수 없으면 구분 이름만 가운데) */
function specialKindHtml(s) {
  if (!hasSpecialKindCtl(s)) return '';
  var name = s.name, counts = kindCountsOf(name);
  var cur = MT.parseSpecialKind(s.specialKind);
  var btns = MT.SPECIAL_KINDS.map(function (k) {
    var on = cur === k;
    var ln = MT.specialKindBtnLines(k, counts);
    var inner = '<span class="spk-l1">' + MT.esc(ln.top) + '</span>' + (ln.amount ? '<span class="spk-l2">' + MT.esc(ln.amount) + '</span>' : '');
    return '<button type="button" class="spkbtn' + (on ? ' on' : '') + '" data-act="spkind" data-name="' + MT.esc(name) + '" data-kind="' + MT.esc(k) + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + MT.esc(name + ' 학생 특강을 ' + MT.specialKindLabel(k) + '로 청구합니다') + '">' + inner + '</button>';
  }).join('');
  return '<div class="spkind" data-spkind="' + MT.esc(name) + '" role="group" aria-label="' + MT.esc(name) + ' 특강 청구 구분">' + btns + '</div>';
}
/** v22 — 특강 완납 · 청구 제외 배지 (✅ 1·2월 통합 완납 / ✅ 1월 특강 완납 / ❄️ 1·2월 통합 · 1월 청구 / ❄️ 2월 청구 예정) */
function specialPayBadgesHtml(s) {
  var rec = ST.specialPays[s.name] || null;
  var out = '';
  var paid = MT.specialPaidBadge(rec);
  if (paid) out += '<span class="badge kindpaid' + (MT.isBothPaid(rec) ? ' bothpaid' : '') + '" data-badge="' + (MT.isBothPaid(rec) ? 'bothpaid' : 'kindpaid') + '">' + MT.esc(paid) + '</span>';
  if (s.specialExcluded && !MT.isBothPaid(rec)) out += '<span class="badge bothdue" data-badge="bothdue">' + MT.esc(MT.specialExcludeLabel(ST.month, s.specialKind, false)) + '</span>';
  return out;
}
/** v22 — 통합 완납 취소 버튼 (완납구분이 통합인 학생 카드에만) */
function bothCancelBtnHtml(name) {
  return '<button class="btn ghost bothcancel" type="button" data-act="bothcancel" data-name="' + MT.esc(name) + '" title="누르면 1·2월 통합 완납 표시를 취소합니다 (다시 미완납 · 2월 특강 청구 가능)">통합 완납 취소</button>';
}
/** v22 — 특강 구분·완납이 바뀐 뒤 화면 갱신: ❄️ 특강 모드는 목록 구성(특강 > 0)이 바뀌므로 목록 전체를, 그 외 모드는 카드 한 장만 */
function refreshAfterSpecialChange(name) {
  if (ST.billMode === 'special') { updateFilters(); renderList(); updateSummary(); updateBulkBar(); }
  else { paintCard(name); updateFilters(); updateSummary(); updateBulkBar(); }
}
/** v22 — 카드 3버튼 세그먼트 클릭: 청구 구분 저장 · 1월/2월이면 그 구분의 특강 금액을 이 달 H열에 반영 (낙관적 UI · 실패 시 롤백) */
function toggleSpecialKind(name, kind) {
  var s = studentByName(name);
  if (!s) return;
  var k = MT.parseSpecialKind(kind);
  if (!k) return;
  var counts = kindCountsOf(name);
  var amt = MT.specialAmountForKind(ST.month, k, counts);   // 1월·2월만 금액 · 그 외 달은 null(구분만 저장)
  var prevRec = ST.specialPays[name] ? JSON.parse(JSON.stringify(ST.specialPays[name])) : null;
  var prevRaw = s.specialRaw;
  var rec = prevRec ? JSON.parse(JSON.stringify(prevRec)) : { student: name, kind: '', paidKind: '', paidMonth: '', amount: 0, paidAt: '' };
  rec.kind = k;
  if (rec.paidKind === '통합' && k !== '통합') { rec.paidKind = ''; rec.paidMonth = ''; rec.amount = 0; rec.paidAt = ''; }
  ST.specialPays[name] = rec;
  if (amt !== null) s.specialRaw = amt;
  decorateStudent(s);
  ST.spkSeq[name] = (ST.spkSeq[name] || 0) + 1;
  var mySeq = ST.spkSeq[name];
  bumpWrite();
  refreshAfterSpecialChange(name); cacheNow();
  var payload = { student: name, kind: k };
  if (amt !== null) { payload.month = ST.month; payload.amount = amt; }
  call('apiSetSpecialKind', [payload], function (r) {
    if (ST.spkSeq[name] !== mySeq) return;
    ST.specialPays[name] = MT.specialPayMap([r.record])[name] || rec;
    if (r.special != null) s.specialRaw = MT.amountInt(r.special);
    decorateStudent(s);
    bumpWrite();
    refreshAfterSpecialChange(name); cacheNow();
    var excl = MT.isSpecialExcluded(ST.month, s.specialKind, MT.isBothPaid(ST.specialPays[name]));
    toast(name + ' 학생 특강 구분 — ' + MT.specialKindLabel(k) + (amt !== null ? (' · ' + MT.fmtWon(amt)) : '') + (excl && s.specialKind !== '통합' ? ' (이 달 특강 청구 제외)' : '') + (s.specialKind === '통합' && ST.month === '2월' ? ' (1월 통합 청구 · 2월 제외)' : ''));
  }, function (r) {
    if (ST.spkSeq[name] !== mySeq) return;
    if (prevRec) ST.specialPays[name] = prevRec; else delete ST.specialPays[name];
    s.specialRaw = prevRaw;
    decorateStudent(s);
    bumpWrite();
    refreshAfterSpecialChange(name); cacheNow();
    toast((r && r.message) || '특강 구분을 저장하지 못했습니다.', true);
  });
}
/** v22 — 통합 완납 취소: 특강결제의 완납 기록(완납구분 · 결제월 · 금액 · 시각)을 비웁니다 (청구 구분은 유지 · 낙관적 UI/롤백) */
function cancelBothPaid(name) {
  var rec = ST.specialPays[name];
  if (!MT.isBothPaid(rec)) return;
  var s = studentByName(name);
  var prevRec = JSON.parse(JSON.stringify(rec));
  var off = JSON.parse(JSON.stringify(rec));
  off.paidKind = ''; off.paidMonth = ''; off.amount = 0; off.paidAt = '';
  ST.specialPays[name] = off;
  if (s) decorateStudent(s);
  ST.spkSeq[name] = (ST.spkSeq[name] || 0) + 1;
  var mySeq = ST.spkSeq[name];
  bumpWrite();
  refreshAfterSpecialChange(name); cacheNow();
  call('apiMarkSpecialPaid', [{ month: ST.month, student: name, paid: false }], function (r) {
    if (ST.spkSeq[name] !== mySeq) return;
    ST.specialPays[name] = (r.record ? MT.specialPayMap([r.record])[name] : null) || off;
    if (s) decorateStudent(s);
    bumpWrite();
    refreshAfterSpecialChange(name); cacheNow();
    toast(name + ' 학생의 1·2월 통합 완납을 취소했습니다 — 다시 미완납 상태입니다.');
  }, function (r) {
    if (ST.spkSeq[name] !== mySeq) return;
    ST.specialPays[name] = prevRec;
    if (s) decorateStudent(s);
    bumpWrite();
    refreshAfterSpecialChange(name); cacheNow();
    toast((r && r.message) || '통합 완납을 취소하지 못했습니다.', true);
  });
}
/** v22 — 💰 입금완료를 누를 때 특강 완납도 기록/취소: 통합(1·2월)이면 완납구분 '통합' · 결제월 · 금액 · 시각을 서버(특강결제)에 남겨 다음 달 2월 이중 청구를 막습니다. */
function syncSpecialPaidOnToggle(name, paid) {
  var s = studentByName(name);
  if (!s) return;
  var rec = ST.specialPays[name] || null;
  if (paid) {
    var billKind = MT.billKindForMonth(ST.month, s.specialKind);
    var sp = MT.specialOf(s);   // 이 달 청구된 특강 금액 (제외면 0)
    if (!billKind || sp <= 0) return;
    call('apiMarkSpecialPaid', [{ month: ST.month, student: name, kind: billKind, amount: sp, paid: true }], function (r) {
      if (r.record) ST.specialPays[name] = MT.specialPayMap([r.record])[name] || ST.specialPays[name];
      decorateStudent(s);
      bumpWrite();
      paintCard(name); updateFilters(); updateSummary(); cacheNow();
      if (billKind === '통합') toast(name + ' 학생 1·2월 통합 완납을 기록했습니다 — 다음 달 2월 특강은 자동으로 청구 제외됩니다.');
    }, function (r) {
      toast((r && r.message) || '특강 완납 기록을 저장하지 못했습니다.', true);
    });
    return;
  }
  if (rec && rec.paidKind && rec.paidMonth === ST.month) {
    call('apiMarkSpecialPaid', [{ month: ST.month, student: name, paid: false }], function (r) {
      if (r.record) ST.specialPays[name] = MT.specialPayMap([r.record])[name] || null; else delete ST.specialPays[name];
      decorateStudent(s);
      bumpWrite();
      paintCard(name); updateFilters(); updateSummary(); cacheNow();
    }, function (r) {
      toast((r && r.message) || '특강 완납 기록을 되돌리지 못했습니다.', true);
    });
  }
}

/* ───────────────────────── v18/v20 · 문자 미리보기 직접 수정 (세션 메모리 전용) ───────────────────────── */
/** v21 — 직접 수정본 키의 모드 토큰: 정규 모드에서 특강 포함이 켜진 학생이 있으면 '+sp(이름…)' 를 붙여 포함/미포함 수정본이 섞이지 않음 */
function customModeToken(names) {
  var tok = ST.billMode;
  if (ST.billMode === 'regular') {
    var inc = (names || []).filter(function (n) { return includeOn(n); });
    if (inc.length) tok += '+sp(' + inc.join(',') + ')';
  }
  return tok;
}
/** 직접 수정본 키 — 발송 모드별로 따로 보관: '{mode}|single:이름' · '{mode}|group:이름1,이름2' (정규·특강·합산 수정본이 섞이지 않음 · v21 — 정규 특강 포함 여부도 키에 포함) */
function customSingleKey(name) { return customModeToken([name]) + '|single:' + name; }
function customGroupKey(names) { return customModeToken(names || []) + '|group:' + (names || []).join(','); }
/** 직접 수정본이 있으면 그 텍스트(문자열), 없으면 null (빈 문자열로 고친 경우도 수정본으로 인정) */
function customGet(key) {
  return Object.prototype.hasOwnProperty.call(ST.customText, key) ? ST.customText[key] : null;
}
/** 직접 수정본 저장 — 자동 문구와 같아지면 수정본을 지워 '원래대로' 처리 */
function customSet(key, value, autoText) {
  if (value === autoText) delete ST.customText[key];
  else ST.customText[key] = value;
}
/** 학생의 자동 생성 문자(메모·공지·금액 반영) — 직접 수정본이 없을 때의 기준 문구 */
function cardAutoMsg(name) {
  var s = studentByName(name);
  return s ? MT.messageFor(s, ctx()) : '';
}
/** 학생 카드에 보여 줄 최종 문자 — 직접 수정본이 있으면 그것, 없으면 자동 생성 문구 */
function cardMsgFor(name) {
  var c = customGet(customSingleKey(name));
  return c !== null ? c : cardAutoMsg(name);
}
/** 미리보기 textarea 높이 — 접힘은 CSS 고정, 펼침(.preview.open)은 내용에 맞춰 자동 높이 */
function fitPvInput(ta) {
  if (!ta || ta.tagName !== 'TEXTAREA') return;
  var pv = ta.closest ? ta.closest('.preview') : null;
  if (!pv || !pv.classList.contains('open')) { ta.style.height = ''; return; }
  ta.style.height = 'auto';
  ta.style.height = Math.max(60, ta.scrollHeight + 2) + 'px';
}
/** 학생 카드의 글자수·sms 링크·'✏️ 직접 수정됨' 표시를 최신 문구로 맞춤 (textarea 값·커서는 건드리지 않음) */
function syncCardPreview(name) {
  var card = cardEl(name);
  if (!card) return;
  var msg = cardMsgFor(name);
  var edited = customGet(customSingleKey(name)) !== null;
  var pvl = card.querySelector('[data-pvlen]');
  if (pvl) pvl.textContent = MT.byteLen(msg) + '자 · ' + MT.smsKind(msg);
  var ed = card.querySelector('[data-pvedited]');
  if (ed) ed.classList.toggle('hidden', !edited);
  var rs = card.querySelector('[data-act="pvreset"]');
  if (rs) rs.classList.toggle('hidden', !edited);
  var pvBox = card.querySelector('.preview');
  if (pvBox) pvBox.classList.toggle('edited', edited);
  var smsOld = card.querySelector('[data-act="sms"]');
  if (smsOld) {
    var wrap = document.createElement('span');
    wrap.innerHTML = smsControlHtml(name, phoneOf(name), msg, sentInfoOf(name).sent);
    smsOld.parentNode.replaceChild(wrap.firstChild, smsOld);
  }
  fitPvInput(card.querySelector('[data-pvtext]'));
}
/** 형제 모달 단독 문자 — 직접 수정본이 있으면 그것, 없으면 자동 문구 */
function sibSingleAutoMsg(name) {
  var stu = studentByName(name);
  return stu ? MT.messageFor(stu, ctx()) : '';
}
function sibSingleMsgOf(name) {
  var c = customGet(customSingleKey(name));
  return c !== null ? c : sibSingleAutoMsg(name);
}
/** 형제 모달 합본 문자 — 직접 수정본이 있으면 그것, 없으면 자동 문구 */
function sibGroupAutoMsg(names) {
  return MT.groupMessageFor(names || [], ctx());
}
function sibGroupMsgOf(names) {
  var c = customGet(customGroupKey(names));
  return c !== null ? c : sibGroupAutoMsg(names);
}
/** 형제 모달의 '✏️ 직접 수정됨' 표시 갱신 */
function syncSibEditedUi() {
  var sEd = customGet(customSingleKey(ST.sib.name || '')) !== null;
  var gEd = customGet(customGroupKey(ST.sib.names || [])) !== null;
  var sn = el('sibSingleNote'); if (sn) sn.classList.toggle('hidden', !sEd);
  var gn = el('sibGroupNote'); if (gn) gn.classList.toggle('hidden', !gEd);
  var spv = el('sibSinglePv'); if (spv) spv.classList.toggle('edited', sEd);
  var gpv = el('sibGroupPv'); if (gpv) gpv.classList.toggle('edited', gEd);
}
/** 형제 모달의 미리보기 글자수·sms 링크·수정 표시를 최신 문구로 맞춤 (kind: 'single' | 'group') */
function refreshSibPreview(kind) {
  var name = ST.sib.name || '';
  var names = (ST.sib.names || []).slice();
  if (!name || !names.length) return;
  var phone = phoneOf(name);
  var ios = MT.isIOS(navigator.userAgent);
  if (kind === 'single') {
    var sm = sibSingleMsgOf(name);
    el('sibSingleGo').setAttribute('href', MT.smsHref(phone, sm, ios));
    el('sibSingleLen').textContent = MT.byteLen(sm) + '자 · ' + MT.smsKind(sm);
    paintCard(name);   // 카드 미리보기·sms 링크도 같은 수정본으로
  } else {
    var gm = sibGroupMsgOf(names);
    el('sibGroupGo').setAttribute('href', MT.smsHref(phone, gm, ios));
    el('sibGroupLen').textContent = MT.byteLen(gm) + '자 · ' + MT.smsKind(gm);
  }
  syncSibEditedUi();
}
function shortTime(s) { return String(s || '').length >= 16 ? String(s).slice(5) : String(s || ''); }

/* ───────────────────────── v27 · 📋 발송 이력 보관 (발송이력 탭 · 문자 앱 열기 / 보냄 체크 순간 기록 · 통신사 전송 완료 확인 아님) ───────────────────────── */
/** 지금 시각을 'YYYY-MM-DD HH:MM:SS' 로 (임시 기록용 — 서버가 저장한 시각으로 곧 바뀝니다) */
function localStampSec() {
  var d = new Date();
  function p(n) { return (n < 10 ? '0' : '') + n; }
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}
/** 이 학생의 보낸 기록 — 보는 달 기준 · 최신순 */
function sendHistOf(name) {
  return MT.sendHistoryFor(ST.sendLogs || [], name, ST.month);
}
/** 보낸 기록 항목의 본문 펼침 상태 키 */
function sendHistKey(rec, name) {
  return (name || (rec && rec.student) || '') + '|' + String((rec && rec.at) || '') + '|' + String((rec && rec.kind) || '');
}
/** 지금 화면·모드 기준 이 학생 기록의 구분 이름 — 정규 / 정규+특강 / 특강 / 합산 / 리마인드 / 합산 리마인드 */
function sendKindFor(name) {
  var s = studentByName(name);
  var inc = !!(s && ST.billMode === 'regular' && includeOn(name) && MT.specialOf(s) > 0);
  return MT.sendKindLabel(ST.billMode, ST.remind, inc);
}
/** 지금 화면·모드 기준 이 학생의 청구 금액 (문자에 들어가는 합계 — 정규는 특강 포함 토글 반영) */
function sendAmountFor(name) {
  var s = studentByName(name);
  if (!s) return 0;
  return MT.modeTotalFor(s, ST.billMode, includeForCtx(name));
}
/** v27 — 보낸 기록 1행 저장 — 📱 문자 보내기(sms: 문자 앱 열기) · 보냄 체크 순간에 부릅니다.
 *  · 같은 학생·대상월·구분·본문 이 30초 안에 이미 있으면 건너뜁니다(클라이언트 가드 · 서버도 한 번 더 거름).
 *  · opts: { kind?, amount?, message?, note? } — 없으면 지금 화면·모드 기준(문자 미리보기·모드별 합계·구분 이름)으로 채웁니다.
 *  · 낙관적으로 목록에 먼저 넣고 apiAddSendLog 로 저장 — 실패하면 빼고 토스트로 알립니다. */
function recordSendHistory(name, opts) {
  opts = opts || {};
  var s = studentByName(name);
  if (!s || !ST.month) return;
  var kind = opts.kind || sendKindFor(name);
  var amount = (opts.amount != null) ? MT.amountInt(opts.amount) : sendAmountFor(name);
  var message = (opts.message != null) ? String(opts.message) : cardMsgFor(name);
  var note = String(opts.note || '');
  if (MT.sendHistRecentDup(ST.sendLogs, ST.month, name, kind, message, Date.now(), MT.SEND_HIST_DEDUPE_SEC)) return;   // 30초 안 같은 문자 — 중복 연타 방어
  var rec = { at: localStampSec(), month: ST.month, student: name, kind: kind, amount: amount, message: message, note: note };
  ST.sendLogs.push(rec);
  bumpWrite();
  paintSendHist(name);
  cacheNow();
  call('apiAddSendLog', [{ month: rec.month, student: name, kind: kind, amount: amount, message: message, note: note }], function (r) {
    var idx = ST.sendLogs.indexOf(rec);
    if (idx >= 0 && r && r.record) ST.sendLogs[idx] = r.record;   // 서버 기록(시각·정리된 값)으로 교체 · duplicate 면 기존 기록
    else if (idx >= 0 && !(r && r.record)) ST.sendLogs.splice(idx, 1);
    bumpWrite();
    paintSendHist(name);
    cacheNow();
  }, function (r) {
    var idx2 = ST.sendLogs.indexOf(rec);
    if (idx2 >= 0) ST.sendLogs.splice(idx2, 1);
    bumpWrite();
    paintSendHist(name);
    cacheNow();
    toast((r && r.message) || '보낸 기록을 저장하지 못했습니다.', true);
  });
}
/** v27 — 카드 맨 아래 '📋 보낸 기록' 영역 — 최근 3건 먼저 · [전체 N건 보기]로 전체 · 항목을 누르면 본문 전체 펼침 · 0건이면 한 줄 */
function sendHistHtml(name) {
  var recs = sendHistOf(name);
  if (!recs.length) return '<div class="shist empty" data-shist="' + MT.esc(name) + '"><div class="shzero">📋 보낸 기록 없음</div></div>';
  var showAll = !!ST.histAll[name];
  var vis = MT.sendHistVisible(recs, showAll);
  var h = '<div class="shist" data-shist="' + MT.esc(name) + '">' +
    '<div class="shhead"><span class="shtitle">' + MT.esc(MT.sendHistTitle(recs.length)) + '</span>' +
    (recs.length > MT.SEND_HIST_TOP
      ? '<button class="shtoggle" type="button" data-act="histall" data-name="' + MT.esc(name) + '" aria-expanded="' + (showAll ? 'true' : 'false') + '" title="' + (showAll ? '최근 3건만 보기' : '보낸 기록 전체 보기') + '">' + (showAll ? '접기 ▴' : ('전체 ' + recs.length + '건 보기 ▾')) + '</button>'
      : '') +
    '</div>' +
    '<div class="shnote">문자 앱 열기 · 보냄 체크 때 남는 기록입니다 · 통신사 전송 완료 확인 아님</div>' +
    '<div class="shlist">';
  vis.forEach(function (r) {
    var key = sendHistKey(r, name);
    var open = !!ST.histBody[key];
    h += '<div class="shentry' + (open ? ' open' : '') + '">' +
      '<button type="button" class="shrow" data-act="histbody" data-name="' + MT.esc(name) + '" data-key="' + MT.esc(key) + '" aria-expanded="' + (open ? 'true' : 'false') + '" title="' + (open ? '본문 접기' : '문자 전체 본문 보기') + '">' +
        '<span class="shline">' + MT.esc(MT.sendHistLine(r)) + (r.note ? ' <i class="shnotei">· ' + MT.esc(r.note) + '</i>' : '') + '</span>' +
        '<span class="shprev">' + MT.esc(MT.sendHistPreview(r.message)) + '</span>' +
      '</button>' +
      '<pre class="shbody' + (open ? '' : ' hidden') + '">' + MT.esc(r.message) + '</pre>' +
      '</div>';
  });
  h += '</div></div>';
  return h;
}
/** 카드 한 장의 '📋 보낸 기록' 영역만 다시 그림 (전체 목록 다시 그리기 없이) */
function paintSendHist(name) {
  var card = cardEl(name);
  if (!card) return;
  var box = card.querySelector('.shist');
  if (box) box.outerHTML = sendHistHtml(name);
}

/* ───────────────────────── 목록 그리기 ───────────────────────── */
function tplChipsHtml(name, ids) {
  if (!ST.templates.length) return '<span class="nohint">공지사항이 없습니다. ‘📢 공지사항 관리’에서 추가하세요.</span>';
  return ST.templates.map(function (t) {
    var on = ids.indexOf(String(t.id)) >= 0;
    return '<button type="button" class="chip tplchip' + (on ? ' on' : '') + '" data-act="tpl" data-name="' + MT.esc(name) + '" data-id="' + MT.esc(t.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + MT.esc(t.name) + (t.isDefault ? ' <i>기본</i>' : '') + '</button>';
  }).join('');
}

function smsControlHtml(name, phone, msg, sent) {
  if (MT.digits(phone)) {
    // v21 — 보낸 학생은 차분한 회색 톤의 '📱 다시 보내기' (클릭은 가능 · 실수로 두 번 누르는 일 방지)
    return '<a class="btn send' + (sent ? ' resend' : '') + '" data-act="sms" data-name="' + MT.esc(name) + '" href="' + MT.esc(MT.smsHref(phone, msg, MT.isIOS(navigator.userAgent))) + '">' + (sent ? '📱 다시 보내기' : '📱 문자 보내기') + '</a>';
  }
  return '<button class="btn send off" type="button" data-act="sms" data-name="' + MT.esc(name) + '" title="연락처를 먼저 입력해 주세요">📱 문자 보내기</button>';
}
/** v21 — 보냄/미발송 토글 버튼: 보낸 학생은 선명한 '✅ 보냄 체크 해제' (딤 처리에서 빠짐 · 실수 해제 쉬움)
 *  v23 — 모드별 이름: 정규는 기존 그대로 · 특강 '⬜ 특강 보냄 체크' · 합산 '⬜ 합산 보냄 체크' */
function sentToggleBtnHtml(name, sent) {
  var lb = MT.sentToggleLabels(ST.billMode, sent);
  var title = sent ? '눌러서 미발송으로 되돌리기' : '눌러서 보냄으로 표시';
  if (ST.billMode === 'special') title = sent ? '눌러서 특강 미발송으로 되돌리기' : '눌러서 특강 보냄으로 표시';
  else if (ST.billMode === 'combined') title = sent ? '눌러서 정규·특강 모두 미발송으로 되돌리기' : '눌러서 정규·특강 모두 보냄으로 표시';
  return '<button class="btn ghost' + (sent ? ' sentundo' : '') + '" type="button" data-act="toggle" data-name="' + MT.esc(name) + '" title="' + title + '">' + lb[sent ? 'on' : 'off'] + '</button>';
}
/** v21 — 정규 모드 카드 금액 박스 안의 ❄️ 특강 포함 토글 버튼 (특강 별도/포함됨) */
function specialToggleHtml(s, sp, inc) {
  var name = s.name;
  return '<div class="fee spside" data-feewrap="spside"><button type="button" class="sptoggle' + (inc ? ' on' : '') + '" data-act="inctoggle" data-name="' + MT.esc(name) + '" aria-pressed="' + (inc ? 'true' : 'false') + '" title="' + (inc ? '누르면 이 학생의 특강비를 정규 문자에서 뺍니다' : '누르면 이 학생만 정규 문자에 특강비를 포함합니다') + '">' + MT.esc(MT.specialToggleLabel(sp, inc)) + '</button></div>';
}

function feeCell(label, val, cls, key) {
  return '<div class="fee' + (cls ? ' ' + cls : '') + '" data-feewrap="' + key + '"><span>' + label + '</span><b data-fee="' + key + '">' + MT.fmtWon(val) + '</b></div>';
}

/** v16/v20 — 카드 금액 그리드. 모드별:
 *   regular  : 교육비·미납액·바인더 + 합계(특강 제외) · 특강 > 0 이면 작은 안내 칩 '❄️ 특강 별도 450,000원'
 *   special  : ❄️ 특강(회차) + 합계(특강 금액만) · 0보다 크면 작은 안내 칩 '📄 정규 별도 ...'
 *   combined : 기존과 동일 (교육비·미납액·바인더·합계 + 특강 > 0 이면 특강 줄)
 */
function feesHtml(s) {
  var mode = ST.billMode;
  var sp = MT.specialOf(s);
  var kd = s.specialKind;   // v22 — 청구 구분 (1월 · 2월 · 통합)
  if (mode === 'special') {
    var hSp = feeCell('❄️ ' + MT.specialLabel(sp, kd), sp, 'mainsp', 'special') + feeCell('합계', sp, 'sum', 'total');
    var regS = MT.regularTotal(s);
    if (regS > 0) hSp += '<div class="fee regside" data-feewrap="regside"><span class="spsidechip">📄 정규 별도 ' + MT.fmtWon(regS) + '</span></div>';
    hSp += specialKindHtml(s);   // v22 — 특강 모드에도 1월 · 2월 · 통합 3버튼
    return hSp;
  }
  if (mode === 'regular') {
    var inc = includeOn(s.name);   // v21 — 학생별 특강 포함 토글 (그 학생만 특강비가 합계·문자에 포함)
    var reg = MT.regularTotalFor(s, inc && sp > 0);
    var h = feeCell('교육비', s.fee, '', 'fee') + feeCell('미납액', s.unpaid, s.unpaid > 0 ? 'warn' : '', 'unpaid') + feeCell('바인더', s.binder, s.binder > 0 ? 'warn' : '', 'binder') + feeCell('합계', reg, 'sum', 'total');
    if (sp > 0) {
      if (inc) h += '<div class="fee special" data-feewrap="special"><span>❄️ ' + MT.esc(MT.specialLabel(sp, kd)) + '</span><b data-fee="special">' + MT.fmtWon(sp) + '</b></div>';
      h += specialToggleHtml(s, sp, inc);
    }
    h += specialKindHtml(s);   // v22 — 정규 모드 특강 영역 3버튼 세그먼트
    return h;
  }
  var hC = feeCell('교육비', s.fee, '', 'fee') + feeCell('미납액', s.unpaid, s.unpaid > 0 ? 'warn' : '', 'unpaid') + feeCell('바인더', s.binder, s.binder > 0 ? 'warn' : '', 'binder') + feeCell('합계', s.total, 'sum', 'total');
  if (sp > 0) hC += '<div class="fee special" data-feewrap="special"><span>❄️ ' + MT.esc(MT.specialLabel(sp, kd)) + '</span><b data-fee="special">' + MT.fmtWon(sp) + '</b></div>';
  hC += specialKindHtml(s);   // v22 — 합산 모드에도 3버튼 세그먼트
  return hC;
}

function badgesHtml(s, name) {
  var si = sentInfoOf(name);   // v23 — 모드별 발송완료 (정규=발송기록 · 특강=특강발송 · 합산=둘 다)
  var sent = si.sent;
  var paid = MT.isPaid(s);
  var mode = ST.billMode;
  var stBadge = sent
    ? '<span class="badge st sent" data-badge="st" data-sentmode="' + MT.esc(mode) + '">' + MT.esc(MT.sentBadgeText(mode, true)) + (si.sentAt ? ' <i>' + MT.esc(shortTime(si.sentAt)) + '</i>' : '') + '</span>'
    : '<span class="badge st unsent" data-badge="st">미발송</span>';   // v21 — 보낸 학생은 눈에 띄는 ✅ 발송완료 배지 · v23 — 모드 이름을 붙여 분명하게
  if (mode === 'special') {
    var sp = MT.specialOf(s);
    var hs = '<span class="badge pay" data-badge="pay">합계 ' + MT.fmtWon(sp) + '</span>';
    if (sp > 0) hs += '<span class="badge special" data-badge="special">❄️ ' + MT.esc(MT.specialLabel(sp, s.specialKind)) + '</span>';
    hs += specialPayBadgesHtml(s);   // v22 — ✅ 1·2월 통합 완납 · 청구 제외 배지
    return hs + stBadge;
  }
  if (mode === 'regular') {
    var incR = includeOn(name) && MT.specialOf(s) > 0;   // v21 — 이 학생만 특강 포함
    var hr = '<span class="badge pay" data-badge="pay">합계 ' + MT.fmtWon(MT.regularTotalFor(s, incR)) + '</span>';
    if (s.unpaid > 0) hr += '<span class="badge unpaid" data-badge="unpaid">미납 ' + MT.fmtWon(s.unpaid) + '</span>';
    if (s.binder > 0) hr += '<span class="badge binder" data-badge="binder">바인더 ' + MT.fmtWon(s.binder) + '</span>';
    if (incR) hr += '<span class="badge special" data-badge="special">❄️ ' + MT.esc(MT.specialLabel(MT.specialOf(s), s.specialKind)) + '</span>';
    hr += specialPayBadgesHtml(s);   // v22 — ✅ 1·2월 통합 완납 · 청구 제외 배지
    if (paid) hr += '<span class="badge paid" data-badge="paid">💰 입금완료</span>';
    return hr + stBadge;
  }
  var h = '<span class="badge pay" data-badge="pay">합계 ' + MT.fmtWon(s.total) + '</span>';
  if (s.unpaid > 0) h += '<span class="badge unpaid" data-badge="unpaid">미납 ' + MT.fmtWon(s.unpaid) + '</span>';
  if (s.binder > 0) h += '<span class="badge binder" data-badge="binder">바인더 ' + MT.fmtWon(s.binder) + '</span>';
  if (MT.specialOf(s) > 0) h += '<span class="badge special" data-badge="special">❄️ ' + MT.esc(MT.specialLabel(MT.specialOf(s), s.specialKind)) + '</span>';
  h += specialPayBadgesHtml(s);   // v22 — ✅ 1·2월 통합 완납 · 청구 제외 배지
  if (paid) h += '<span class="badge paid" data-badge="paid">💰 입금완료</span>';
  return h + stBadge;
}

/** v26 — 접힌 카드 헤더 요약: 최종 청구 금액 + 핵심 상태 배지(미납 · 특강 완납/청구 제외 · 입금완료 · 발송 상태) — 기존 배지 글자·색 그대로
 *   · 금액 = 그 모드의 최종 청구 금액(MT.modeTotalFor) — 정규 regularTotalFor(특강 포함 토글 반영) · 특강 specialOf · 합산 s.total
 *   · 보낸 학생 딤 처리(v21)와 같은 결: 이름·금액은 흐리게, ✅ 발송완료 배지는 선명하게(CSS) */
function csumHtml(s, name) {
  var mode = ST.billMode;
  var si = sentInfoOf(name);
  var inc = (mode === 'regular') && includeOn(name) && MT.specialOf(s) > 0;
  var amt = MT.modeTotalFor(s, mode, inc);
  var h = '<div class="csum">' +
    '<span class="csamt" data-csum-amt><i>합계</i> <b>' + MT.fmtWon(amt) + '</b></span>' +
    '<span class="csbadges">';
  if (mode !== 'special' && s.unpaid > 0) h += '<span class="badge unpaid" data-badge="unpaid">미납 ' + MT.fmtWon(s.unpaid) + '</span>';
  h += specialPayBadgesHtml(s);
  if (mode !== 'special' && MT.isPaid(s)) h += '<span class="badge paid" data-badge="paid">💰 입금완료</span>';
  if (si.sent) h += '<span class="badge st sent" data-badge="st" data-sentmode="' + MT.esc(mode) + '">' + MT.esc(MT.sentBadgeText(mode, true)) + (si.sentAt ? ' <i>' + MT.esc(shortTime(si.sentAt)) + '</i>' : '') + '</span>';
  else h += '<span class="badge st unsent" data-badge="st">미발송</span>';
  return h + '</span></div>';
}

/** v15 — 💰 입금완료 토글 버튼 글자·모양 */
function paidBtnHtml(name, paid) {
  return '<button class="btn paybtn' + (paid ? ' on' : ' ghost') + '" type="button" data-act="paid" data-name="' + MT.esc(name) + '" aria-pressed="' + (paid ? 'true' : 'false') + '" title="' + (paid ? '눌러서 입금완료 해제 (미입금으로 되돌리기)' : '눌러서 입금완료로 표시 (다음 달 미납 이월에서 제외됩니다)') + '">' + (paid ? '💰 입금완료 ✅' : '💰 입금완료') + '</button>';
}

/** 금액 수정 패널 (평소엔 hidden — ‘✏️ 금액 수정’을 누른 카드만 열림) */
function amountEditHtml(s) {
  var name = s.name;
  var open = ST.editName === name;
  var feeChips = MT.FEE_PRESETS.map(function (v) {
    var on = Number(s.fee) === v;
    return '<button type="button" class="chip achip' + (on ? ' on' : '') + '" data-act="aedit-set" data-name="' + MT.esc(name) + '" data-field="fee" data-v="' + v + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + MT.esc(MT.feePresetLabel(v)) + '</button>';
  }).join('');
  var binderChips = MT.BINDER_PRESETS.map(function (v) {
    var on = Number(s.binder) === v;
    return '<button type="button" class="chip achip' + (on ? ' on' : '') + '" data-act="aedit-set" data-name="' + MT.esc(name) + '" data-field="binder" data-v="' + v + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + MT.esc(MT.fmtWon(v)) + '</button>';
  }).join('');
  // v16 — ❄️ 특강: 회차 칩(0회 · 4회(20만) …) + 회차 입력(±) → 회차 × 50,000원 자동 계산 + 금액 직접 입력
  var sp = MT.specialOf(s);
  var spSess = sp > 0 ? (MT.specialSessions(sp) ? String(MT.specialSessions(sp)) : '') : '0';
  var spChips = MT.SPECIAL_SESSIONS.map(function (n) {
    var v = n * MT.SPECIAL_UNIT;
    var on = sp === v;
    return '<button type="button" class="chip achip spchip' + (on ? ' on' : '') + '" data-act="aedit-set" data-name="' + MT.esc(name) + '" data-field="special" data-v="' + v + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + MT.esc(MT.sessionChipLabel(n)) + '</button>';
  }).join('');
  function num(field, label, val) {
    return '<input class="anum" type="text" inputmode="numeric" autocomplete="off" data-ak="' + field + '" data-name="' + MT.esc(name) + '" value="' + MT.digits(val) + '" placeholder="0" aria-label="' + MT.esc(name) + ' ' + label + ' 직접 입력">';
  }
  return '<div class="aedit' + (open ? '' : ' hidden') + '" data-aedit="' + MT.esc(name) + '">' +
    '<div class="aerow"><span class="lab">교육비</span><div class="chips">' + feeChips + '</div>' + num('fee', '교육비', s.fee) + '</div>' +
    '<div class="aerow"><span class="lab">바인더</span><div class="chips">' + binderChips + '</div>' + num('binder', '바인더', s.binder) + '</div>' +
    '<div class="aerow"><span class="lab">미납액</span><div class="chips"></div>' + num('unpaid', '미납액', s.unpaid) + '</div>' +
    '<div class="aespecial" data-aesp="' + MT.esc(name) + '">' +
      '<div class="aerow"><span class="lab">특강</span><div class="chips spchips">' + spChips + '</div></div>' +
      '<div class="aerow spctl">' +
        '<span class="lab">회차</span>' +
        '<span class="sessbox">' +
          '<button type="button" class="sstep" data-act="aedit-sess-step" data-name="' + MT.esc(name) + '" data-d="-1" aria-label="' + MT.esc(name) + ' 특강 회차 줄이기">−</button>' +
          '<input class="anum sessnum" type="text" inputmode="numeric" autocomplete="off" data-ak="sessions" data-name="' + MT.esc(name) + '" value="' + MT.esc(spSess) + '" placeholder="0" aria-label="' + MT.esc(name) + ' 특강 회차">' +
          '<span class="unit">회</span>' +
          '<button type="button" class="sstep" data-act="aedit-sess-step" data-name="' + MT.esc(name) + '" data-d="1" aria-label="' + MT.esc(name) + ' 특강 회차 늘리기">+</button>' +
        '</span>' +
        '<span class="spcalc">× 50,000원 = <b data-spamt>' + MT.fmtWon(sp) + '</b></span>' +
        '<input class="anum spamt" type="text" inputmode="numeric" autocomplete="off" data-ak="special" data-name="' + MT.esc(name) + '" value="' + MT.digits(sp) + '" placeholder="0" aria-label="' + MT.esc(name) + ' 특강 금액 직접 입력">' +
      '</div>' +
    '</div>' +
    '<div class="aefoot"><span class="aesum">합계 <b data-aesum>' + MT.fmtWon(s.total) + '</b></span>' +
      '<button class="btn sm primary" type="button" data-act="aedit-save" data-name="' + MT.esc(name) + '">저장</button>' +
      '<button class="btn sm" type="button" data-act="aedit-cancel" data-name="' + MT.esc(name) + '">취소</button></div>' +
  '</div>';
}

function cardHtml(s) {
  var name = s.name;
  var log = ST.logMap[name];
  var sent = sentInfoOf(name).sent;
  var phone = phoneOf(name);
  var ids = MT.resolveNoticeIds(name, ST.logMap, ST.templates);
  var memo = log ? (log.memo || '') : '';
  var msg = cardMsgFor(name);
  var edited = customGet(customSingleKey(name)) !== null;
  var open = !!ST.expanded[name];   // v26 — 기본은 접힘(모두 접힌 채로 시작) · 누른 학생만 펼침

  return '<article class="card ' + (open ? 'expanded' : 'collapsed') + (sent ? ' sent' : '') + (MT.isPaid(s) ? ' paid' : '') + '" data-name="' + MT.esc(name) + '" data-grade="' + MT.esc(MT.gradeLabel(s.grade)) + '">' +
    '<div class="chead">' +
      '<label class="cbx" title="여러 명 선택(일괄 공지)"><input type="checkbox" data-act="sel" data-name="' + MT.esc(name) + '"' + (ST.selected[name] ? ' checked' : '') + ' aria-label="' + MT.esc(name) + ' 선택"></label>' +
      '<div class="who"><span class="nm">' + MT.esc(name) + '</span>' + gradeBadgeHtml(s) + teacherBadgeHtml(s) + sibBadgeHtml(s) + '</div>' +
      '<div class="badges">' + badgesHtml(s, name) + '</div>' +
      csumHtml(s, name) +
      '<button class="cardexp" type="button" data-act="cardtoggle" data-name="' + MT.esc(name) + '" aria-expanded="' + (open ? 'true' : 'false') + '" aria-label="' + MT.esc(name) + ' 카드 ' + (open ? '접기' : '펼치기') + '" title="' + (open ? '눌러서 카드 접기' : '눌러서 카드 펼치기') + '">' + (open ? '▾' : '▸') + '</button>' +
    '</div>' +
    '<div class="feeswrap">' +
      '<div class="fees' + (MT.specialOf(s) > 0 ? ' hasspecial' : '') + (ST.billMode === 'special' ? ' fees-special' : '') + '">' + feesHtml(s) + '</div>' +
      '<button class="btn sm aeditbtn" type="button" data-act="aedit-open" data-name="' + MT.esc(name) + '" aria-expanded="' + (ST.editName === name ? 'true' : 'false') + '" title="이 학생의 교육비·미납액·바인더·특강 금액을 고칩니다">✏️ 금액 수정</button>' +
    '</div>' +
    amountEditHtml(s) +
    '<div class="crow"><span class="lab">📱 연락처</span>' +
      '<input class="phone" type="tel" inputmode="tel" data-k="phone" data-name="' + MT.esc(name) + '" value="' + MT.esc(phone) + '" placeholder="학부모 연락처를 입력하세요" autocomplete="off" aria-label="' + MT.esc(name) + ' 학부모 연락처">' +
      '<button class="btn sm" type="button" data-act="savephone" data-name="' + MT.esc(name) + '">저장</button>' +
    '</div>' +
    '<div class="crow col"><span class="lab">📢 공지 선택</span><div class="chips tchips">' + tplChipsHtml(name, ids) + '</div></div>' +
    '<div class="crow"><span class="lab">📝 메모</span>' +
      '<input class="memo" type="text" data-k="memo" data-name="' + MT.esc(name) + '" value="' + MT.esc(memo) + '" placeholder="학생별 한 줄 메모 (선택)" maxlength="200" autocomplete="off" aria-label="' + MT.esc(name) + ' 개인 메모">' +
    '</div>' +
    memoChipsHtml(name, memo) +   // v14 — 메모 입력칸 바로 아래 빠른 칩 한 줄
    '<div class="preview' + (edited ? ' edited' : '') + '">' +
      '<div class="pvhead"><span>문자 미리보기</span><span class="pvtools">' +
        '<span class="pvedited' + (edited ? '' : ' hidden') + '" data-pvedited>✏️ 직접 수정됨</span>' +
        '<button class="pvreset' + (edited ? '' : ' hidden') + '" type="button" data-act="pvreset" data-name="' + MT.esc(name) + '" title="내가 고치기 전 자동으로 만든 원래 문구로 되돌립니다">↺ 원래 문구로</button>' +
        '<span class="pvlen" data-pvlen>' + MT.byteLen(msg) + '자 · ' + MT.smsKind(msg) + '</span>' +
      '</span></div>' +
      '<textarea class="pvtext pvinput" data-pvtext data-name="' + MT.esc(name) + '" rows="5" spellcheck="false" autocomplete="off" aria-label="' + MT.esc(name) + ' 문자 미리보기 — 눌러서 직접 수정할 수 있습니다">' + MT.esc(msg) + '</textarea>' +
      '<button class="pvmore" type="button" data-act="pv">펼치기 ▾</button>' +
    '</div>' +
    '<div class="cacts">' +
      smsControlHtml(name, phone, msg, sent) +
      '<button class="btn" type="button" data-act="copy" data-name="' + MT.esc(name) + '">📋 문구 복사</button>' +
      sentToggleBtnHtml(name, sent) +
      paidBtnHtml(name, MT.isPaid(s)) +   // v15 — 💰 입금완료 토글
      (MT.isBothPaid(ST.specialPays[name]) ? bothCancelBtnHtml(name) : '') +   // v22 — 통합 완납 취소
    '</div>' +
    sendHistHtml(name) +   // v27 — 카드 맨 아래 📋 보낸 기록 (최근 3건 · 누르면 본문 전체 · 0건이면 한 줄)
  '</article>';
}

function renderList() {
  var vlm = currentLogView();   // v23 — 모드별 발송완료 기준
  var shown = MT.filterStudents(baseStudents(), vlm, ST.filter, ST.q, ST.contacts);
  // v26 — 검색어가 새로 바뀌어 결과가 딱 1명이면 그 카드만 자동으로 펼쳐 바로 작업할 수 있게 (새 검색어마다 한 번)
  var qTrim = String(ST.q == null ? '' : ST.q).trim();
  if (!qTrim) ST.autoQ = '';
  else if (qTrim !== ST.autoQ) {
    ST.autoQ = qTrim;
    var autoName = MT.searchAutoExpandName(qTrim, shown);
    if (autoName) ST.expanded[autoName] = true;
  }
  var groups = MT.groupStudents(shown, { sort: ST.sort, dir: ST.dir });
  var html = '', total = 0;
  groups.forEach(function (g) {
    if (g.key) html += '<div class="sec" data-sec="' + g.key + '"><span class="sectitle">' + MT.esc(g.title) + ' · ' + g.count + '명</span></div>';
    html += g.students.map(cardHtml).join('');
    total += g.count;
  });
  el('list').innerHTML = html;
  var emptyMsg = '조건에 맞는 학생이 없습니다.';
  if (ST.billMode === 'special') {
    // v20 — 특강 모드: 특강 금액이 입력된 학생이 아예 없으면 전용 빈 안내
    if (!MT.filterBillMode(rosterStudents(), 'special').length) emptyMsg = MT.SPECIAL_EMPTY_TEXT;
  } else if (ST.remind) {
    emptyMsg = '입금완료 체크가 안 된 미입금 학생이 없습니다.';
  }
  el('empty').textContent = emptyMsg;
  el('empty').classList.toggle('hidden', total > 0);
  updateExpandControls();   // v26 — 펼침 안내 · 모두 펼치기/모두 접기 버튼 상태
  updateSummary();
}

/* ───────────────────────── v26 · 카드 접힘 시작 (기본 모두 접힘 · 누른 카드만 펼침) ───────────────────────── */
/** 지금 목록에 보이는 학생 카드 이름 (필터·검색·모드 반영 순서) */
function visibleCardNames() {
  var cs = el('list').querySelectorAll('.card');
  var out = [];
  for (var i = 0; i < cs.length; i++) out.push(cs[i].getAttribute('data-name'));
  return out;
}
/** 카드 한 장의 접힘/펼침 모양(클래스 · 화살표 ▸/▾ · 펼칠 때 미리보기 높이)을 ST.expanded 에 맞춤 */
function applyCardExpandState(card) {
  if (!card) return;
  var name = card.getAttribute('data-name');
  var open = !!ST.expanded[name];
  card.classList.toggle('expanded', open);
  card.classList.toggle('collapsed', !open);
  var b = card.querySelector('.cardexp');
  if (b) {
    b.textContent = open ? '▾' : '▸';
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
    b.setAttribute('aria-label', name + ' 카드 ' + (open ? '접기' : '펼치기'));
    b.title = open ? '눌러서 카드 접기' : '눌러서 카드 펼치기';
  }
  if (open) {
    var pv = card.querySelector('[data-pvtext]');
    if (pv) fitPvInput(pv);
  }
}
/** 카드 목록 위 펼침 안내 글자(#listBarNote) · 모두 펼치기/모두 접기 버튼 상태 */
function updateExpandControls() {
  var bar = el('listBar');
  if (!bar) return;
  var names = visibleCardNames();
  var total = names.length, open = 0;
  for (var i = 0; i < names.length; i++) if (ST.expanded[names[i]]) open++;
  bar.classList.toggle('hidden', total === 0);
  var note = el('listBarNote');
  if (note) note.textContent = MT.expandNoteText(total, open);
  var ea = el('btnExpandAll'), ca = el('btnCollapseAll');
  if (ea) { ea.disabled = (total === 0) || (open === total); ea.setAttribute('aria-pressed', (total > 0 && open === total) ? 'true' : 'false'); }
  if (ca) { ca.disabled = (total === 0) || (open === 0); ca.setAttribute('aria-pressed', (total > 0 && open === 0) ? 'true' : 'false'); }
}
/** 학생 카드 한 장만 펼치기 ↔ 접기 (헤더·화살표 클릭) */
function toggleCardExpand(name) {
  if (!name) return;
  if (ST.expanded[name]) delete ST.expanded[name]; else ST.expanded[name] = true;
  applyCardExpandState(cardEl(name));
  updateExpandControls();
}
/** 지금 보이는 학생 카드 모두 펼치기(true) / 모두 접기(false) — 필터·검색으로 보이는 학생만 */
function setAllCardsExpanded(open) {
  var names = visibleCardNames();
  for (var i = 0; i < names.length; i++) {
    if (open) ST.expanded[names[i]] = true; else delete ST.expanded[names[i]];
  }
  var cards = el('list').querySelectorAll('.card');
  for (var j = 0; j < cards.length; j++) applyCardExpandState(cards[j]);
  updateExpandControls();
}

/* ───────────────────────── v6 · 명단 정렬 (학년순 중·고등 구분 / 가나다순) ───────────────────────── */
function sortPrefsLoad() {
  var raw = null;
  try { raw = localStorage.getItem(MT.SORT_KEY); } catch (e) {}
  var p = MT.parseSortPrefs(raw);
  ST.sort = p.sort; ST.dir = p.dir;
}
function sortPrefsSave() {
  try { localStorage.setItem(MT.SORT_KEY, JSON.stringify({ sort: ST.sort, dir: ST.dir })); } catch (e) {}
}
function updateSortBar() {
  var sel = el('sortSel'), d = el('sortDir');
  var grade = ST.sort !== 'name';
  if (sel) sel.value = grade ? 'grade' : 'name';
  if (!d) return;
  var des = ST.dir === 'desc';
  d.textContent = des ? '↓' : '↑';
  d.setAttribute('data-dir', des ? 'desc' : 'asc');
  d.setAttribute('aria-pressed', des ? 'true' : 'false');
  d.setAttribute('aria-label', des ? '내림차순 — 누르면 오름차순' : '오름차순 — 누르면 내림차순');
  d.title = grade
    ? (des ? '학년 내림차순 (고3→고1 · 중3→중1) — 누르면 오름차순' : '학년 오름차순 (고1→고3 · 중1→중3) — 누르면 내림차순')
    : (des ? '이름 ㅎ→ㄱ — 누르면 ㄱ→ㅎ' : '이름 ㄱ→ㅎ — 누르면 ㅎ→ㄱ');
}
function gradeBadgeHtml(s) {
  var g = MT.gradeLabel(s && s.grade);
  if (!g) return '';
  var sc = MT.gradeSchool(g);
  return '<span class="gradebadge' + (sc === 'high' ? ' high' : (sc === 'middle' ? ' mid' : '')) + '" data-grade="' + MT.esc(g) + '">' + MT.esc(g) + '</span>';
}
/** v9 — 이름 옆 작은 선생님(반) 배지: 정현(파랑) · 민지애(분홍) · 비면 없음 */
function teacherBadgeHtml(s) {
  var t = MT.teacherLabel(s && s.teacher);
  if (!t) return '';
  var cls = t === '정현' ? ' jung' : (t === '민지애' ? ' min' : '');
  return '<span class="teacherbadge' + cls + '" data-teacher="' + MT.esc(t) + '">' + MT.esc(t) + '</span>';
}
/** v20 — 카드 이름 옆 작은 형제·자매 배지 (모드별: 특강 모드는 특강 > 0 인 형제만) */
function sibBadgeHtml(s) {
  if (!s || !s.name) return '';
  var others = MT.siblingOthersForMode(s.name, ST.students, ST.contacts, ST.billMode);
  if (!others.length) return '';
  var text = '형제: ' + others.join(', ');
  return '<span class="sibbadge" data-sib="' + MT.esc(others.join(',')) + '" title="같은 연락처로 묶인 형제·자매: ' + MT.esc([s.name].concat(others).join(', ')) + '">👨‍👩‍👧 ' + MT.esc(text) + '</span>';
}
/** 연락처 저장으로 형제·자매 관계가 바뀌었을 수 있을 때 — 모든 카드의 배지만 다시 맞춤 */
function refreshSibBadges() {
  var cards = el('list').querySelectorAll('.card');
  for (var i = 0; i < cards.length; i++) {
    var card = cards[i];
    var who = card.querySelector('.who');
    if (!who) continue;
    var old = who.querySelector('.sibbadge');
    if (old) old.remove();
    var s = studentByName(card.getAttribute('data-name'));
    var html = s ? sibBadgeHtml(s) : '';
    if (html) who.insertAdjacentHTML('beforeend', html);
  }
}

function cardEl(name) {
  var cards = el('list').querySelectorAll('.card');
  for (var i = 0; i < cards.length; i++) if (cards[i].getAttribute('data-name') === name) return cards[i];
  return null;
}

/** 카드 하나만 다시 칠합니다 (입력 중인 칸의 커서를 뺏지 않도록 전체 다시 그리기를 피함) */
function paintCard(name) {
  var card = cardEl(name);
  var s = studentByName(name);
  if (!card || !s) return;
  var log = ST.logMap[name];
  var sent = sentInfoOf(name).sent;
  var ids = MT.resolveNoticeIds(name, ST.logMap, ST.templates);
  var memo = log ? (log.memo || '') : '';
  var phone = phoneOf(name);
  var msg = cardMsgFor(name);
  var edited = customGet(customSingleKey(name)) !== null;
  card.classList.toggle('sent', sent);
  var bds = card.querySelector('.badges');
  if (bds) bds.innerHTML = badgesHtml(s, name);
  var csumEl = card.querySelector('.csum');   // v26 — 접힌 헤더 요약(금액·상태 배지)도 같은 값으로 다시 맞춤
  if (csumEl) csumEl.outerHTML = csumHtml(s, name);
  // v16 — 금액 그리드(특강이 생기거나 0원으로 빠질 때 특강 줄도 함께 나타나고 사라짐)
  var feesEl = card.querySelector('.fees');
  if (feesEl) {
    feesEl.innerHTML = feesHtml(s);
    feesEl.classList.toggle('hasspecial', MT.specialOf(s) > 0);
    feesEl.classList.toggle('fees-special', ST.billMode === 'special');
  }
  var panel = card.querySelector('[data-aedit]');
  if (panel) panel.classList.toggle('hidden', ST.editName !== name);
  var aeb = card.querySelector('[data-act="aedit-open"]');
  if (aeb) aeb.setAttribute('aria-expanded', ST.editName === name ? 'true' : 'false');
  card.classList.toggle('paid', MT.isPaid(s));   // v15 — 입금완료 카드 표시
  var chips = card.querySelectorAll('.tplchip');
  for (var i = 0; i < chips.length; i++) {
    var on = ids.indexOf(chips[i].getAttribute('data-id')) >= 0;
    chips[i].classList.toggle('on', on);
    chips[i].setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  var payOld = card.querySelector('[data-act="paid"]');
  if (payOld) {
    var payWrap = document.createElement('span');
    payWrap.innerHTML = paidBtnHtml(name, MT.isPaid(s));
    payOld.parentNode.replaceChild(payWrap.firstChild, payOld);
  }
  // v22 — 통합 완납 취소 버튼 (완납구분이 통합일 때만 표시)
  var bcOld = card.querySelector('[data-act="bothcancel"]');
  var bcWant = MT.isBothPaid(ST.specialPays[name]);
  if (bcOld && !bcWant) bcOld.remove();
  else if (!bcOld && bcWant) {
    var acts = card.querySelector('.cacts');
    if (acts) acts.insertAdjacentHTML('beforeend', bothCancelBtnHtml(name));
  }
  var pv = card.querySelector('[data-pvtext]');
  if (pv) {
    if (pv.tagName === 'TEXTAREA') { if (document.activeElement !== pv && pv.value !== msg) pv.value = msg; }
    else pv.textContent = msg;
    fitPvInput(pv);
  }
  var pvl = card.querySelector('[data-pvlen]');
  if (pvl) pvl.textContent = MT.byteLen(msg) + '자 · ' + MT.smsKind(msg);
  var pvEd = card.querySelector('[data-pvedited]');
  if (pvEd) pvEd.classList.toggle('hidden', !edited);
  var pvRs = card.querySelector('[data-act="pvreset"]');
  if (pvRs) pvRs.classList.toggle('hidden', !edited);
  var pvBox = card.querySelector('.preview');
  if (pvBox) pvBox.classList.toggle('edited', edited);
  var smsOld = card.querySelector('[data-act="sms"]');
  if (smsOld) {
    var wrap = document.createElement('span');
    wrap.innerHTML = smsControlHtml(name, phone, msg, sent);
    var fresh = wrap.firstChild;
    smsOld.parentNode.replaceChild(fresh, smsOld);
  }
  var tg = card.querySelector('[data-act="toggle"]');
  if (tg) {
    var tw = document.createElement('span');
    tw.innerHTML = sentToggleBtnHtml(name, sent);
    tg.parentNode.replaceChild(tw.firstChild, tg);
  }
  var mi = card.querySelector('.memo');
  if (mi && document.activeElement !== mi && mi.value !== memo) mi.value = memo;
  // v14 — 메모 내용에 따라 빠른 칩 on/off 도 즉시 맞춤 (타이핑·칩 클릭·서버 저장 모두)
  var mchs = card.querySelectorAll('.memochip[data-act="memochip"]');
  for (var mi2 = 0; mi2 < mchs.length; mi2++) {
    var mOn = MT.memoHasChip(memo, mchs[mi2].getAttribute('data-chip'));
    mchs[mi2].classList.toggle('on', mOn);
    mchs[mi2].setAttribute('aria-pressed', mOn ? 'true' : 'false');
  }
  var pi = card.querySelector('.phone');
  if (pi && document.activeElement !== pi && pi.value !== phone) pi.value = phone;
  paintSendHist(name);   // v27 — 📋 보낸 기록 영역도 최신으로
}

/* ───────────────────────── 금액 수정 (낙관적 UI) ───────────────────────── */
function readAmountPanel(card) {
  var f = card.querySelector('[data-ak="fee"]');
  var u = card.querySelector('[data-ak="unpaid"]');
  var b = card.querySelector('[data-ak="binder"]');
  var sp = card.querySelector('[data-ak="special"]');
  var fee = MT.amountInt(f ? f.value : 0);
  var unpaid = MT.amountInt(u ? u.value : 0);
  var binder = MT.amountInt(b ? b.value : 0);
  var special = MT.amountInt(sp ? sp.value : 0);
  var nm = card.getAttribute ? card.getAttribute('data-name') : '';
  var st = nm ? studentByName(nm) : null;
  var shownSp = (st && st.specialExcluded) ? 0 : special;   // v22 — 이 달 청구 제외(통합 완납 등)면 합계에서 특강 빠짐
  return { fee: fee, unpaid: unpaid, binder: binder, special: special, total: MT.amountTotal(fee, unpaid, binder, shownSp) };
}

/** v16 — 금액 수정 패널: 회차 입력/증감 → 특강 금액 = 회차 × 50,000원 자동 계산 */
function applyCardSessions(name, n) {
  var card = cardEl(name);
  if (!card) return;
  var panel = card.querySelector('[data-aedit]');
  if (!panel) return;
  var k = Math.max(0, Math.min(99, Math.round(Number(n) || 0)));
  var sessEl = panel.querySelector('[data-ak="sessions"]');
  var spEl = panel.querySelector('[data-ak="special"]');
  if (sessEl) sessEl.value = String(k);
  if (spEl) spEl.value = MT.digits(k * MT.SPECIAL_UNIT);
}
/** v16 — 금액 수정 패널: 특강 금액을 직접 고치면 회차 칸을 역산 표시(50,000원 단위 아니면 빈칸) */
function syncCardSessionsFromAmount(name) {
  var card = cardEl(name);
  if (!card) return;
  var panel = card.querySelector('[data-aedit]');
  if (!panel) return;
  var sessEl = panel.querySelector('[data-ak="sessions"]');
  var spEl = panel.querySelector('[data-ak="special"]');
  if (!sessEl || !spEl) return;
  var amt = MT.amountInt(spEl.value);
  var n = MT.specialSessions(amt);
  sessEl.value = amt === 0 ? '0' : (n ? String(n) : '');
}

/** 패널 칸을 현재 저장된 학생 금액으로 채움 (패널 열 때) */
function syncAmountPanel(name) {
  var card = cardEl(name), s = studentByName(name);
  if (!card || !s) return;
  var panel = card.querySelector('[data-aedit]');
  if (!panel) return;
  panel.querySelector('[data-ak="fee"]').value = MT.digits(s.fee);
  panel.querySelector('[data-ak="unpaid"]').value = MT.digits(s.unpaid);
  panel.querySelector('[data-ak="binder"]').value = MT.digits(s.binder);
  var spAmt = MT.amountInt((s.specialRaw != null && s.specialRaw !== '') ? s.specialRaw : s.special);   // v22 — 시트 H열 원본 금액
  panel.querySelector('[data-ak="special"]').value = MT.digits(spAmt);
  var spSessEl = panel.querySelector('[data-ak="sessions"]');
  if (spSessEl) spSessEl.value = spAmt === 0 ? '0' : (MT.specialSessions(spAmt) ? String(MT.specialSessions(spAmt)) : '');
  updateAmountPanel(name);
}

/** 패널의 칩 선택 상태·실시간 합계 표시 갱신 */
function updateAmountPanel(name) {
  var card = cardEl(name);
  if (!card) return null;
  var panel = card.querySelector('[data-aedit]');
  if (!panel) return null;
  var cur = readAmountPanel(card);
  var sumEl = panel.querySelector('[data-aesum]');
  if (sumEl) sumEl.textContent = MT.fmtWon(cur.total);
  var spAmtEl = panel.querySelector('[data-spamt]');
  if (spAmtEl) spAmtEl.textContent = MT.fmtWon(cur.special);
  var chips = panel.querySelectorAll('.achip');
  for (var i = 0; i < chips.length; i++) {
    var field = chips[i].getAttribute('data-field');
    var v = Number(chips[i].getAttribute('data-v'));
    var on = Number(cur[field]) === v;
    chips[i].classList.toggle('on', on);
    chips[i].setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  return cur;
}

function saveAmounts(name, next) {
  var s = studentByName(name);
  if (!s) return;
  var prev = { fee: Number(s.fee) || 0, unpaid: Number(s.unpaid) || 0, binder: Number(s.binder) || 0, raw: MT.amountInt((s.specialRaw != null && s.specialRaw !== '') ? s.specialRaw : s.special) };
  var fee = MT.amountInt(next.fee), unpaid = MT.amountInt(next.unpaid), binder = MT.amountInt(next.binder);
  var special = MT.amountInt(next.special);   // v16 — 특강 금액(H열 원본)
  // 낙관적 UI: 화면 금액·합계·배지·상단 요약·미리보기·sms 링크를 먼저 즉시 바꿈 (v22 — 특강 청구 제외면 표시 특강 0원)
  s.fee = fee; s.unpaid = unpaid; s.binder = binder; s.specialRaw = special;
  decorateStudent(s);
  ST.editName = '';
  ST.aseq[name] = (ST.aseq[name] || 0) + 1;
  var mySeq = ST.aseq[name];
  bumpWrite();
  paintCard(name); updateFilters(); updateSummary(); cacheNow();
  call('apiSaveAmounts', [{ month: ST.month, student: name, tuition: fee, unpaid: unpaid, binder: binder, special: special }], function (r) {
    if (ST.aseq[name] !== mySeq) return;
    var sv = r.student;
    s.fee = sv.fee; s.unpaid = sv.unpaid; s.binder = sv.binder;
    s.specialRaw = (sv.special != null) ? MT.amountInt(sv.special) : special;
    decorateStudent(s);
    bumpWrite();
    paintCard(name); updateFilters(); updateSummary(); cacheNow();
    toast(name + ' 학생 금액을 저장했습니다.');
  }, function (r) {
    if (ST.aseq[name] !== mySeq) return;
    s.fee = prev.fee; s.unpaid = prev.unpaid; s.binder = prev.binder; s.specialRaw = prev.raw;
    decorateStudent(s);
    bumpWrite();
    paintCard(name); updateFilters(); updateSummary(); cacheNow();
    toast((r && r.message) || '금액을 저장하지 못했습니다.', true);
  });
}

/** v11 — 맨 아래 중복 요약 문구(‘12월 · 전체 39명…’)는 헤더·필터 칩으로 옮기고,
 *  여기서는 휴원·퇴원 숨김 안내만 있을 때 작게 보여 줍니다.
 *  v25 — 입금계좌 없음 경고 배너를 완전히 뺐습니다(💳 결제 방법 안내는 비워 둬도 경고 없음). */
function updateSummary() {
  renderModeBar();   // v20 — 모드 세그먼트·특강 인원 표시
  updateStatsBar();
  var hid = ST.hiddenCount > 0 ? '<span class="hiddenhint" id="hiddenHint">⏸️ 휴원·퇴원 ' + ST.hiddenCount + '명 숨김</span>' : '';
  el('summary').innerHTML = hid;
  el('summary').classList.toggle('hidden', !hid);
}

/* ───────────────────────── v20 · 문자 발송 모드 세그먼트 (정규 / ❄️ 특강 / 합산) ───────────────────────── */
/** 상단 모드 세그먼트와 현재 모드 안내줄 갱신 — ❄️ 특강 (N명) 의 N = 현재 월 특강 > 0 인 학생 수 */
function renderModeBar() {
  var bar = el('modeBar');
  if (!bar) return;
  var mode = ST.billMode;
  var n = MT.specialCount(ST.students);
  bar.setAttribute('data-mode', mode);
  var btns = bar.querySelectorAll('.modebtn');
  for (var i = 0; i < btns.length; i++) {
    var m = btns[i].getAttribute('data-modebtn');
    var on = (m === mode);
    btns[i].classList.toggle('on', on);
    btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    if (m === 'special') btns[i].textContent = '❄️ 특강 (' + n + '명)';
    else if (m === 'regular') btns[i].textContent = '정규';
    else btns[i].textContent = '합산';
  }
  var note = el('modeNote');
  if (note) {
    var txt = MT.BILL_MODE_NOTES[mode] || '';
    if (mode === 'regular') {
      var incN = MT.includedSpecialCount(ST.students, includeForCtx);   // v21 — 특강 포함 토글이 켜진 학생 수
      var sepN = n - incN;
      txt = '🟢 ' + txt + (sepN > 0 ? ' · 특강 ' + sepN + '명 별도' : '') + (incN > 0 ? ' · 특강 포함 ' + incN + '명' : '');
    }
    else if (mode === 'special') txt = '❄️ ' + txt + (n > 0 ? '' : ' · 특강 금액 없음');
    else txt = '➕ ' + txt;
    note.textContent = txt;
    note.setAttribute('data-mode', mode);
  }
}
/** 발송 모드 전환 — 정규(기본) / ❄️ 특강 / 합산. 모드마다 카드 금액·문자·직접 수정본(customText 키)이 따로 보관됩니다 */
function setBillMode(raw) {
  var next = MT.parseBillMode(raw);
  if (ST.billMode === next) return;
  ST.billMode = next;
  ST.editName = '';
  ST.selected = {}; ST.bulkIds = {};
  if (next === 'special' && ST.remind) ST.remind = false;   // 특강 모드에서는 리마인드 모드(미입금 정규 재안내) 해제
  bumpWrite();
  updateFilters(); renderList(); updateBulkBar(); updateSummary(); cacheNow();
  if (next === 'special') toast('❄️ 특강 모드 — 특강 금액이 있는 학생만 보이고, 특강 전용 문자로 발송합니다.');
  else if (next === 'combined') toast('합산 모드 — 교육비·미납액·바인더·특강을 합쳐 발송합니다.');
  else toast('정규 모드 — 특강 금액을 빼고 교육비·미납액·바인더만 발송합니다.');
}

/* ───────────────────────── v12 · 발송/미납 요약 바 (#statsBar) ───────────────────────── */
/** 필터 박스 바로 아래의 얇은 요약 바 — 지금 화면에 보이는 학생들 기준으로
 *  월·범위·인원, 총 금액, 보냄/미발송 인원, 미납 인원(미납액+바인더 합)을 보여 줍니다.
 *  v20 — 발송 모드별: 정규는 '정규 합계'(교육비+미납+바인더) · 특강은 '특강 합계'만 · 합산은 전체 총 청구.
 *  금액 변경·바인더 저장·보냄 체크·필터/검색/월 전환·모드 전환 때마다 updateSummary() 에서 즉시 다시 계산합니다. */
function updateStatsBar() {
  var box = el('statsBar');
  if (!box) return;
  if (!ST.month) { box.innerHTML = ''; box.classList.add('hidden'); return; }
  var mode = ST.billMode;
  var vlm = currentLogView();   // v23 — 모드별 발송완료 기준
  var shown = MT.filterStudents(baseStudents(), vlm, ST.filter, ST.q, ST.contacts);
  var s = MT.stats(shown, vlm, mode, includeForCtx);
  var sep = '<span class="sbsep"> · </span>';
  var scope = MT.rosterScopeLabel(ST.teacher, ST.school);
  var filterName = (ST.filter === '전체') ? '전체' : MT.filterChipLabel(ST.filter);
  var scopeText = MT.statsScope(ST.month, scope, filterName, s.count, ST.q, !!ST.remind && mode !== 'special', mode);
  var sentHtml = '<span class="sb-item sb-sent" data-sb="sent">보냄 <b>' + s.sent + '명</b></span>';
  var unsentHtml = '<span class="sb-item sb-unsent" data-sb="unsent">미발송 <b>' + s.unsent + '명</b></span>';
  var spBtn = '<button type="button" class="sb-remind sb-spbtn" data-sbact="special" title="여러 학생의 특강 회차·금액을 한 화면에서 입력해 한 번에 저장">❄️ 특강 입력</button>';
  if (mode === 'special') {
    box.innerHTML =
      '<span class="sb-scope" data-sb="scope">' + MT.esc(scopeText) + '</span>' + sep +
      '<span class="sb-item sb-special on" data-sb="total">특강 합계 <b>' + MT.fmtWon(s.total) + '</b></span>' + sep +
      sentHtml + sep + unsentHtml + sep + spBtn;
    box.title = '❄️ 특강 모드 = 특강 금액이 있는 학생만 보이고, 특강 금액(회차 × 50,000원)만 담은 특강 전용 문자로 발송합니다. 정규 교육비·미납·바인더는 빠집니다 (시트 H열 특강 데이터는 그대로 보관).';
    box.classList.remove('remindon');
    box.classList.add('sb-mode-special');
    box.classList.remove('hidden');
    return;
  }
  box.classList.remove('sb-mode-special');
  var pc = MT.paidCounts(shown);
  var spCount = MT.specialCount(shown);   // v16 — 특강 > 0 인 학생 수 (1명 이상일 때만 표시)
  // v21 — 정규 모드: 특강 포함 토글이 켜진 학생(incShown)과 아직 별도인 학생(sepShown)을 나눠 표시
  var incShown = (mode === 'regular') ? MT.includedSpecialCount(shown, includeForCtx) : 0;
  var sepShown = spCount - incShown;
  var spItemText = '';
  if (spCount > 0) {
    if (mode === 'regular') {
      if (sepShown > 0 && incShown > 0) spItemText = '특강 별도 ' + sepShown + '명 · 포함 ' + incShown + '명';
      else if (sepShown > 0) spItemText = '특강 별도 ' + sepShown + '명';
      else if (incShown > 0) spItemText = '특강 포함 ' + incShown + '명';
    } else {
      spItemText = '특강 ' + spCount + '명';
    }
  }
  var remind = !!ST.remind;
  var totalLabel = (mode === 'regular') ? '정규 합계' : '총 청구';
  box.innerHTML =
    '<span class="sb-scope" data-sb="scope">' + MT.esc(scopeText) + '</span>' + sep +
    '<span class="sb-item" data-sb="total">' + totalLabel + ' <b>' + MT.fmtWon(s.total) + '</b></span>' + sep +
    sentHtml + sep + unsentHtml + sep +
    '<span class="sb-item sb-unpaid' + (s.unpaid > 0 ? ' on' : '') + '" data-sb="unpaid">미납 <b>' + s.unpaid + '명</b>(' + MT.fmtWon(s.unpaidSum) + ')</span>' + sep +
    (spItemText ? '<span class="sb-item sb-special on" data-sb="special">' + MT.esc(spItemText) + '</span>' + sep : '') +
    '<span class="sb-item sb-notpaid' + (pc.notPaid > 0 ? ' on' : '') + '" data-sb="notpaid">미입금 <b>' + pc.notPaid + '명</b></span>' + sep +
    spBtn + sep +
    '<button type="button" class="sb-remind' + (remind ? ' on' : '') + '" data-sbact="remind" aria-pressed="' + (remind ? 'true' : 'false') + '" title="입금완료 체크가 안 된 미입금 학생만 추려서 미납 재안내(리마인드) 문구로 보냅니다">🔔 리마인드 모드</button>';
  box.title = (mode === 'regular'
    ? '정규 합계 = 보이는 학생들의 합계(교육비+미납액+바인더) 합 — 특강 금액은 빼고 계산합니다. 특강 별도 = 특강 금액이 있는 학생 수. '
    : '총 청구 = 보이는 학생들의 합계(교육비+미납액+바인더+특강) 합. ') +
    '미납 = 미납액 또는 바인더가 있는 학생(미납액+바인더 합) · 미입금 = 입금완료 체크가 안 된 학생 (❄️ 특강 입력으로 특강 일괄 입력 · 🔔 리마인드 모드로 미입금 학생만 보기)';
  box.classList.toggle('remindon', remind);
  box.classList.remove('hidden');
}

/* ───────────────────────── v15 · 🔔 리마인드 모드 · 💰 입금완료 ───────────────────────── */
/** 🔔 리마인드 모드 켜기/끄기 — 켜면 입금완료 체크가 안 된 미입금 학생만 보이고 문자 문구가 미납 재안내 문구로 바뀝니다 */
function setRemind(on) {
  var next = !!on;
  if (ST.remind === next) return;
  ST.remind = next;
  ST.selected = {}; ST.bulkIds = {};
  bumpWrite();
  updateFilters(); renderList(); updateBulkBar(); cacheNow();
  toast(next ? '🔔 리마인드 모드 — 미입금 학생만 보이고 문자 문구가 미납 재안내 문구로 바뀝니다.' : '🔔 리마인드 모드를 껐습니다. 일반 문구로 돌아왔습니다.');
}
/** 💰 입금완료 토글 — 낙관적 UI 후 apiMarkPaid 로 월별 탭 G열(입금완료)에 Y/공백 저장 · 실패 시 롤백 */
function togglePaid(name) {
  var s = studentByName(name);
  if (!s) return;
  var prev = MT.isPaid(s);
  var next = !prev;
  s.paid = next;
  ST.pseq[name] = (ST.pseq[name] || 0) + 1;
  var mySeq = ST.pseq[name];
  bumpWrite();
  paintCard(name); updateFilters(); updateSummary(); updateBulkBar();
  if (ST.remind && next) renderList();   // 리마인드 모드에서는 입금완료 학생이 목록에서 빠짐
  cacheNow();
  call('apiMarkPaid', [{ month: ST.month, student: name, paid: next }], function (r) {
    if (ST.pseq[name] !== mySeq) return;
    s.paid = !!r.paid;
    bumpWrite();
    paintCard(name); updateFilters(); updateSummary(); cacheNow();
    toast(name + ' 학생을 ' + (s.paid ? '💰 입금완료' : '미입금') + '로 표시했습니다.');
    syncSpecialPaidOnToggle(name, !!r.paid);   // v22 — 통합이면 1·2월 통합 완납 기록 · 해제 시 취소
  }, function (r) {
    if (ST.pseq[name] !== mySeq) return;
    s.paid = prev;
    bumpWrite();
    paintCard(name); updateFilters(); updateSummary(); updateBulkBar(); cacheNow();
    if (ST.remind && next) renderList();   // 실패로 되돌리면 목록에 다시 나타남
    toast((r && r.message) || '입금완료 표시를 저장하지 못했습니다.', true);
  });
}

function updateFilters() {
  updateRosterFilters();
  var c = MT.counts(baseStudents(), currentLogView(), ST.contacts);   // v23 — 모드별 발송완료 기준
  var countOf = { '전체': c.total, '미발송': c.unsent, '보냄': c.sent, '미납 있음': c.unpaid, '연락처 없음': c.noContact };
  el('filters').innerHTML = MT.STATUS_FILTERS.map(function (f) {
    var on = ST.filter === f;
    return '<button type="button" class="chip fchip' + (on ? ' on' : '') + '" data-f="' + MT.esc(f) + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + MT.esc(f) + '">' + MT.esc(MT.filterChipLabel(f)) + ' <b>' + countOf[f] + '</b></button>';
  }).join('');
}

/** v11 — 상단 반(선생님)·학부 필터를 드롭다운으로 (건수는 반대쪽 필터 안에서 셈) */
function updateRosterFilters() {
  var tCounts = MT.teacherCounts(ST.students, ST.school);
  var sCounts = MT.schoolCounts(ST.students, ST.teacher);
  var tSel = el('teacherSel'), sSel = el('schoolSel');
  if (tSel) {
    tSel.innerHTML = MT.TEACHER_FILTERS.map(function (f) {
      return '<option value="' + MT.esc(f.key) + '">' + MT.esc(f.label) + ' (' + (tCounts[f.key] || 0) + ')</option>';
    }).join('');
    tSel.value = MT.parseTeacherPref(ST.teacher);
  }
  if (sSel) {
    sSel.innerHTML = MT.SCHOOL_FILTERS.map(function (f) {
      return '<option value="' + MT.esc(f.key) + '">' + MT.esc(f.label) + ' (' + (sCounts[f.key] || 0) + ')</option>';
    }).join('');
    sSel.value = MT.parseSchoolPref(ST.school);
  }
}
function rosterPrefsLoad() {
  try {
    ST.teacher = MT.parseTeacherPref(localStorage.getItem(MT.TEACHER_KEY));
    ST.school = MT.parseSchoolPref(localStorage.getItem(MT.SCHOOL_KEY));
  } catch (e) { ST.teacher = ''; ST.school = ''; }
}
function rosterPrefsSave() {
  try {
    localStorage.setItem(MT.TEACHER_KEY, ST.teacher || '');
    localStorage.setItem(MT.SCHOOL_KEY, ST.school || '');
  } catch (e) {}
}

/* ───────────────────────── 선택 · 일괄 공지 (v12 · 플로팅 #bulkBar) ───────────────────────── */
function selNames() {
  return Object.keys(ST.selected).filter(function (k) { return ST.selected[k]; });
}
/** ‘전체 선택’ 범위 — 지금 목록에 보이는(반·학부·상태·검색 적용) 학생 이름 */
function bulkListNames() {
  return MT.filterStudents(baseStudents(), currentLogView(), ST.filter, ST.q, ST.contacts).map(function (s) { return s.name; });
}
/** 1명 이상 체크되면 화면 하단 플로팅 바(#bulkBar)를 띄우고, 선택 인원·전체 선택·공지 칩 상태를 맞춥니다 */
function updateBulkBar() {
  var bar = el('bulkBar');
  if (!bar) return;
  var names = selNames();
  var open = names.length > 0;
  bar.classList.toggle('hidden', !open);
  document.body.classList.toggle('bulkopen', open);
  el('bulkCount').textContent = names.length + '명 선택됨';
  var shown = bulkListNames();
  var allOn = shown.length > 0 && shown.every(function (n) { return !!ST.selected[n]; });
  el('bulkAll').disabled = ST.bulkBusy || !shown.length || allOn;
  el('bulkAll').title = '지금 목록에 보이는 ' + shown.length + '명을 모두 선택';
  el('bulkClear').disabled = ST.bulkBusy;
  el('bulkApply').disabled = ST.bulkBusy;
  el('bulkApply').textContent = ST.bulkBusy ? '적용하는 중…' : '공지 일괄 적용';
  el('bulkTpl').innerHTML = ST.templates.length ? ST.templates.map(function (t) {
    var on = !!ST.bulkIds[String(t.id)];
    return '<button type="button" class="chip tplchip' + (on ? ' on' : '') + '" data-bulk="' + MT.esc(t.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + MT.esc(t.name) + (t.isDefault ? ' <i>기본</i>' : '') + '</button>';
  }).join('') : '<span class="nohint">공지사항이 없습니다. ‘⚙️ 관리 → 📢 공지사항 관리’에서 추가하세요.</span>';
}
/** 공지 일괄 적용 — 선택한 학생들의 noticeIds·문자 미리보기·캐시를 낙관적으로 먼저 바꾸고
 *  서버 apiBatchNotice({ month, updates:[{student, noticeIds}] }) 를 호출합니다. 실패 시 롤백 + 에러 토스트. */
function bulkNoticeApply() {
  if (ST.bulkBusy) return;
  var names = selNames();
  if (!names.length) return;
  var ids = MT.noticeSelection(ST.templates, Object.keys(ST.bulkIds));
  if (!ids.length) { toast('적용할 공지를 먼저 고르세요.', true); return; }
  var prevLogs = {};
  names.forEach(function (n) {
    prevLogs[n] = ST.logMap[n] ? JSON.parse(JSON.stringify(ST.logMap[n])) : null;
    var cur = ST.logMap[n];
    if (cur) {
      ST.logMap[n] = { month: cur.month || ST.month, student: n, noticeIds: ids.slice(), memo: cur.memo || '', status: cur.status || '미발송', sentAt: cur.sentAt || '' };
    } else {
      ST.logMap[n] = { month: ST.month, student: n, noticeIds: ids.slice(), memo: '', status: '미발송', sentAt: '' };
    }
    ST.seq[n] = (ST.seq[n] || 0) + 1;
  });
  ST.bulkBusy = true;
  bumpWrite();
  renderList(); updateFilters(); updateBulkBar(); cacheNow();
  var updates = names.map(function (n) { return { student: n, noticeIds: ids }; });
  call('apiBatchNotice', [{ month: ST.month, updates: updates }], function (r) {
    ST.bulkBusy = false;
    (r.logs || []).forEach(function (l) { if (l && l.student) ST.logMap[l.student] = l; });
    ST.selected = {}; ST.bulkIds = {};
    bumpWrite();
    renderList(); updateFilters(); updateBulkBar(); cacheNow();
    toast((r.count || names.length) + '명의 공지를 일괄 변경했습니다.');
  }, function (r) {
    ST.bulkBusy = false;
    names.forEach(function (n) { if (prevLogs[n]) ST.logMap[n] = prevLogs[n]; else delete ST.logMap[n]; });
    bumpWrite();
    renderList(); updateFilters(); updateBulkBar(); cacheNow();
    toast((r && r.message) || '공지 일괄 변경에 실패했습니다.', true);
  });
}

/* ───────────────────────── 발송기록 저장 ───────────────────────── */
function ensureProvisionalLog(name) {
  if (ST.logMap[name]) return ST.logMap[name];
  ST.logMap[name] = {
    month: ST.month, student: name,
    noticeIds: MT.resolveNoticeIds(name, ST.logMap, ST.templates),
    memo: '', status: '미발송', sentAt: ''
  };
  return ST.logMap[name];
}

function saveLog(name, patch, done) {
  var cur = ST.logMap[name];
  var log = cur
    ? { month: ST.month, student: name, noticeIds: MT.parseIds(cur.noticeIds), memo: cur.memo || '', status: cur.status || '미발송', sentAt: cur.sentAt || '' }
    : { month: ST.month, student: name, noticeIds: MT.resolveNoticeIds(name, ST.logMap, ST.templates), memo: '', status: '미발송', sentAt: '' };
  for (var k in patch) log[k] = patch[k];
  var prev = cur ? JSON.parse(JSON.stringify(cur)) : null;
  ST.logMap[name] = log;
  ST.seq[name] = (ST.seq[name] || 0) + 1;
  var mySeq = ST.seq[name];
  bumpWrite();
  paintCard(name); updateFilters(); updateSummary(); cacheNow();
  call('apiSetSendLog', [{ month: ST.month, student: name, noticeIds: log.noticeIds, memo: log.memo, status: log.status }], function (r) {
    if (ST.seq[name] !== mySeq) return;
    var sv = r.log;
    ST.logMap[name] = { month: sv.month, student: sv.student, noticeIds: sv.noticeIds, memo: sv.memo, status: sv.status, sentAt: sv.sentAt };
    bumpWrite();
    paintCard(name); updateFilters(); cacheNow();
    if (done) done(r);
  }, function (r) {
    if (ST.seq[name] !== mySeq) return;
    if (prev) ST.logMap[name] = prev; else delete ST.logMap[name];
    bumpWrite();
    paintCard(name); updateFilters(); cacheNow();
    toast((r && r.message) || '저장하지 못했습니다.', true);
  });
}

/* ───────────────────────── v10 · 📱 문자 보내기 자동 '보냄' ───────────────────────── */
/** 📱 문자 보내기 클릭 순간 — 아직 미발송이면 낙관적으로 '보냄' 체크를 켜고 apiMarkSent 로 저장합니다.
 *  실수로 눌렀을 때는 기존 보냄/미발송 토글 버튼(act=toggle)으로 되돌릴 수 있습니다.
 *  v13 — idsOverride: 형제·자매 합본을 보낸 경우 공지 합집합 id 로 저장합니다. */
function markSent(name, idsOverride) {
  var cur = ST.logMap[name];
  var override = (idsOverride != null) ? MT.parseIds(idsOverride) : null;
  var log = cur
    ? { month: ST.month, student: name, noticeIds: (override || MT.parseIds(cur.noticeIds)), memo: cur.memo || '', status: '보냄', sentAt: cur.sentAt || '' }
    : { month: ST.month, student: name, noticeIds: (override || MT.resolveNoticeIds(name, ST.logMap, ST.templates)), memo: '', status: '보냄', sentAt: '' };
  var prev = cur ? JSON.parse(JSON.stringify(cur)) : null;
  ST.logMap[name] = log;
  ST.seq[name] = (ST.seq[name] || 0) + 1;
  var mySeq = ST.seq[name];
  bumpWrite();
  paintCard(name); updateFilters(); updateSummary(); cacheNow();
  call('apiMarkSent', [{ month: ST.month, student: name, noticeIds: log.noticeIds, memo: log.memo }], function (r) {
    if (ST.seq[name] !== mySeq) return;
    var sv = r.log;
    ST.logMap[name] = { month: sv.month, student: sv.student, noticeIds: sv.noticeIds, memo: sv.memo, status: sv.status, sentAt: sv.sentAt };
    bumpWrite();
    paintCard(name); updateFilters(); updateSummary(); cacheNow();
  }, function (r) {
    if (ST.seq[name] !== mySeq) return;
    if (prev) ST.logMap[name] = prev; else delete ST.logMap[name];
    bumpWrite();
    paintCard(name); updateFilters(); updateSummary(); cacheNow();
    toast((r && r.message) || '보냄 표시를 저장하지 못했습니다.', true);
  });
}

function toggleTemplate(name, id) {
  var cur = MT.resolveNoticeIds(name, ST.logMap, ST.templates);
  var set = {}; cur.forEach(function (x) { set[x] = true; });
  if (set[id]) delete set[id]; else set[id] = true;
  var next = ST.templates.map(function (t) { return String(t.id); }).filter(function (x) { return set[x]; });
  ensureProvisionalLog(name);
  saveLog(name, { noticeIds: next });
}

function savePhone(name) {
  var card = cardEl(name);
  if (!card) return;
  var inp = card.querySelector('.phone');
  var phone = String(inp.value || '').trim();
  if (!MT.validPhone(phone)) {
    toast('연락처 형식을 확인해 주세요. (예: 010-1234-5678)', true);
    try { inp.focus(); } catch (e) {}
    return;
  }
  call('apiSaveContact', [{ name: name, phone: phone }], function (r) {
    var found = false;
    for (var i = 0; i < ST.contacts.length; i++) if (ST.contacts[i].name === name) { ST.contacts[i].phone = r.contact.phone; found = true; break; }
    if (!found) ST.contacts.push({ name: name, phone: r.contact.phone, note: '' });
    bumpWrite();
    // v10 — 연락처를 저장하면 '연락처 없음' 칩 건수도 바로 갱신, 그 필터 중이면 번호가 생긴 카드를 목록에서 즉시 뺍니다
    updateFilters();
    if (ST.filter === '연락처 없음') renderList(); else { paintCard(name); refreshSibBadges(); }   // v13 — 번호 저장으로 형제·자매가 생기거나 없어질 수 있어 배지도 다시 맞춤
    updateSummary(); cacheNow();
    toast(r.contact.phone ? '연락처를 저장했습니다.' : '연락처를 비웠습니다.');
  }, function (r) { toast((r && r.message) || '연락처를 저장하지 못했습니다.', true); });
}

/* ───────────────────────── v14 · 📝 자주 쓰는 메모 빠른 칩 ───────────────────────── */
/** localStorage mjt_memo_chips_v1 에서 빠른 칩 목록을 읽습니다 (없거나 망가졌으면 기본 프리셋 4개) */
function memoChipsLoad() {
  var raw = null;
  try { raw = localStorage.getItem(MT.MEMO_CHIPS_KEY); } catch (e) {}
  ST.memoChips = MT.parseMemoChips(raw);
}
function memoChipsSave() {
  try { localStorage.setItem(MT.MEMO_CHIPS_KEY, JSON.stringify(ST.memoChips || [])); } catch (e) {}
}
/** 카드 하나의 빠른 칩 줄 내부 HTML — 지금 칩 목록(ST.memoChips) + ‘+ 칩 관리’ 버튼 */
function memoChipsInnerHtml(name, memo) {
  var chips = ST.memoChips || [];
  var html = chips.map(function (c) {
    var on = MT.memoHasChip(memo, c);
    return '<button type="button" class="chip memochip' + (on ? ' on' : '') + '" data-act="memochip" data-name="' + MT.esc(name) + '" data-chip="' + MT.esc(c) + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + (on ? '메모에서 빼기: ' : '메모에 넣기: ') + MT.esc(c) + '">' + MT.esc(c) + '</button>';
  }).join('');
  html += '<button type="button" class="chip memochip mng" data-act="memochip-manage" data-name="' + MT.esc(name) + '" title="자주 쓰는 메모 문구 추가·삭제">+ 칩 관리</button>';
  return html;
}
function memoChipsHtml(name, memo) {
  return '<div class="memochips" data-memochips="' + MT.esc(name) + '" role="group" aria-label="' + MT.esc(name) + ' 자주 쓰는 메모">' + memoChipsInnerHtml(name, memo) + '</div>';
}
/** 칩 목록이 바뀌었을 때 모든 카드의 칩 줄만 다시 그림 (입력 중인 다른 칸은 건드리지 않음) */
function refreshMemoChips() {
  var cards = el('list').querySelectorAll('.card');
  for (var i = 0; i < cards.length; i++) {
    var box = cards[i].querySelector('.memochips');
    if (!box) continue;
    var nm = cards[i].getAttribute('data-name');
    var lg = ST.logMap[nm];
    box.innerHTML = memoChipsInnerHtml(nm, lg ? (lg.memo || '') : '');
  }
}
/** 칩 클릭 — 메모에 문구를 넣거나(이미 있으면 빼거나) 바로 낙관적 UI + apiSetSendLog 저장 (저장 버튼 불필요) */
function toggleMemoChip(name, phrase) {
  var card = cardEl(name);
  if (!card) return;
  var inp = card.querySelector('.memo');
  var cur = ST.logMap[name] ? (ST.logMap[name].memo || '') : (inp ? inp.value : '');
  var next = MT.memoToggleChip(cur, phrase);
  if (next.length > MT.MEMO_MAX_LEN) { toast('메모는 200자까지 입력할 수 있습니다.', true); return; }
  clearTimeout(memoTimers[name]);
  memoTimers[name] = null;
  ensureProvisionalLog(name);
  if (inp) inp.value = next;
  saveLog(name, { memo: next });   // saveLog 가 낙관적 UI·캐시를 먼저 바꾸고 apiSetSendLog 로 저장 (실패하면 이전 메모로 롤백)
}
/** 📝 메모 칩 관리 모달 — 칩 목록 렌더 */
function renderChipList() {
  var chips = ST.memoChips || [];
  el('chipInfo').textContent = '칩 ' + chips.length + '개';
  if (!chips.length) {
    el('chipList').innerHTML = '<p class="chipempty">저장된 칩이 없습니다. 아래 칸에서 새 문구를 추가해 보세요.</p>';
    return;
  }
  el('chipList').innerHTML = chips.map(function (c) {
    return '<div class="chiprow" data-chip="' + MT.esc(c) + '">' +
      '<span class="chiptext">' + MT.esc(c) + '</span>' +
      '<button type="button" class="btn sm danger chipdel" data-chipact="del" data-chip="' + MT.esc(c) + '" title="이 칩 삭제" aria-label="' + MT.esc(c) + ' 칩 삭제">삭제</button>' +
    '</div>';
  }).join('');
}
function openChipModal() {
  renderChipList();
  showModal('chipModal');
  try { el('chipNew').focus(); } catch (e) {}
}
function addMemoChip() {
  var inp = el('chipNew');
  var raw = String(inp.value || '').replace(/\s+/g, ' ').trim();
  if (!raw) { toast('추가할 메모 문구를 입력해 주세요.', true); try { inp.focus(); } catch (e) {} return; }
  var res = MT.memoChipAdd(ST.memoChips, raw);
  if (!res.ok) {
    toast(res.reason === 'dup' ? '이미 있는 칩입니다.' : (res.reason === 'full' ? '칩은 30개까지 만들 수 있습니다.' : '추가할 메모 문구를 입력해 주세요.'), true);
    try { inp.focus(); inp.select(); } catch (e) {}
    return;
  }
  ST.memoChips = res.chips;
  memoChipsSave();
  inp.value = '';
  renderChipList();
  refreshMemoChips();
  toast('‘' + res.phrase + '’ 칩을 추가했습니다.');
  try { inp.focus(); } catch (e) {}
}
function removeMemoChip(phrase) {
  var before = (ST.memoChips || []).length;
  ST.memoChips = MT.memoChipRemove(ST.memoChips, phrase);
  if (ST.memoChips.length === before) return;
  memoChipsSave();
  renderChipList();
  refreshMemoChips();
  toast('‘' + phrase + '’ 칩을 삭제했습니다.');
}
function resetMemoChips() {
  ST.memoChips = MT.DEFAULT_MEMO_CHIPS.slice();
  memoChipsSave();
  renderChipList();
  refreshMemoChips();
  toast('기본 칩 4개로 되돌렸습니다.');
}

/* ───────────────────────── v13 · 👨‍👩‍👧 형제·자매 묶어 보내기 ───────────────────────── */
/** 문자 앱이 본문을 일부 잘라 열어도 전체 문구를 붙여넣을 수 있게 클립보드에 조용히 백업 (실패는 무시 · sms: 이동을 막지 않음) */
function smsClipboardBackup(text) {
  try {
    if (text && navigator.clipboard && navigator.clipboard.writeText) {
      var p = navigator.clipboard.writeText(text);
      if (p && p.catch) p.catch(function () {});
    }
  } catch (e) {}
}
function sibStatusHtml(names) {
  return names.map(function (n) {
    var sent = sentInfoOf(n).sent;
    return '<span class="sibstatitem' + (sent ? ' sent' : '') + '">' + MT.esc(n) + ' <b>' + (sent ? '보냄 ✅' : '미발송') + '</b></span>';
  }).join('');
}
/** 같은 연락처로 묶인 형제·자매 학생의 📱 문자 보내기 — 바로 보내지 않고 선택 모달(#sibModal)을 띄웁니다.
 *  · 📄 {학생}만 따로 보내기: 단독 문구로 sms: 열기 + 그 학생만 보냄 표시
 *  · 👨‍👩‍👧 함께 묶어 보내기 ({형제 전원}): 합본 문구 미리보기 · sms: 열기 + 미발송 형제만 보냄 표시 */
function openSibModal(name) {
  var names = (MT.siblingGroupsForMode(ST.students, ST.contacts, ST.billMode).byName[name] || []).slice();
  if (names.length < 2) return;
  var stu = studentByName(name);
  if (!stu) return;
  var phone = phoneOf(name);
  if (!MT.digits(phone)) { toast('연락처를 먼저 입력해 주세요.', true); return; }
  var singleMsg = sibSingleMsgOf(name);
  var groupMsg = sibGroupMsgOf(names);
  var unionIds = MT.groupNoticeIds(names, ST.logMap, ST.templates);
  ST.sib = { name: name, names: names, unionIds: unionIds };
  var modeHint = '';
  if (ST.billMode === 'special') modeHint = ' ❄️ <b>특강 모드</b> — 특강 금액만 담은 특강 전용 문자로 보냅니다.';
  else if (ST.billMode === 'combined') modeHint = ' ➕ <b>합산 모드</b> — 교육비·미납액·바인더·특강을 합친 문자로 보냅니다.';
  else modeHint = ' 🟢 <b>정규 모드</b> — 특강 금액을 뺀 정규 교육비 문자로 보냅니다.';
  el('sibDesc').innerHTML = '같은 연락처(<b>' + MT.esc(phone) + '</b>)로 묶인 형제·자매입니다. 따로 보낼지, 한 통으로 함께 보낼지 골라 주세요.' + modeHint + (ST.remind ? ' 🔔 <b>리마인드 모드</b> — 미납 재안내 문구로 보냅니다.' : '');
  el('sibStat').innerHTML = sibStatusHtml(names);
  el('sibSingleLabel').textContent = name;
  el('sibSingleGo').setAttribute('href', MT.smsHref(phone, singleMsg, MT.isIOS(navigator.userAgent)));
  el('sibSinglePv').value = singleMsg;   // v18 — 직접 수정 가능한 textarea
  el('sibSingleLen').textContent = MT.byteLen(singleMsg) + '자 · ' + MT.smsKind(singleMsg);
  el('sibSingleHint').textContent = '이 학생 한 명에게만 보냅니다. 보내면 ' + name + ' 학생만 보냄으로 표시됩니다.';
  el('sibGroupNames').textContent = names.join(', ');
  el('sibGroupPv').value = groupMsg;
  el('sibGroupLen').textContent = MT.byteLen(groupMsg) + '자 · ' + MT.smsKind(groupMsg);
  el('sibGroupGo').setAttribute('href', MT.smsHref(phone, groupMsg, MT.isIOS(navigator.userAgent)));
  syncSibEditedUi();
  var unsent = names.filter(function (n) { return !sentInfoOf(n).sent; });
  var sentNames = names.filter(function (n) { return sentInfoOf(n).sent; });
  if (unsent.length === names.length) {
    el('sibGroupHint').textContent = '형제·자매 ' + names.length + '명에게 한 통으로 보냅니다. 보내면 ' + names.length + '명 모두 보냄으로 표시됩니다.';
  } else if (!unsent.length) {
    el('sibGroupHint').textContent = '이미 모두 보냄으로 표시되어 있습니다. 문자는 다시 보낼 수 있고 보냄 표시는 그대로 둡니다.';
  } else {
    el('sibGroupHint').textContent = '이미 보냄: ' + sentNames.join(', ') + ' — 그대로 두고, 미발송 ' + unsent.length + '명(' + unsent.join(', ') + ')만 보냄으로 표시합니다.';
  }
  showModal('sibModal');
}
/** 선택 모달 — 📄 {학생}만 따로 보내기: 단독 문구로 이동하고 그 학생만 보냄 */
function sibSendSingle() {
  var name = ST.sib.name;
  var stu = name ? studentByName(name) : null;
  if (!stu) return;
  var smOne = sibSingleMsgOf(name);
  smsClipboardBackup(smOne);
  if (!sentInfoOf(name).sent) markSentCurrent(name);
  recordSendHistory(name, { message: smOne, note: '형제 따로' });   // v27 — 보낸 기록 1행
  hideModal('sibModal');
}
/** 선택 모달 — 👨‍👩‍👧 함께 묶어 보내기: 합본 문구로 이동하고 미발송 형제만 공지 합집합 id 로 보냄 표시 */
function sibSendGroup() {
  var names = (ST.sib.names || []).slice();
  if (!names.length) return;
  var msg = sibGroupMsgOf(names);
  var ids = MT.groupNoticeIds(names, ST.logMap, ST.templates);
  smsClipboardBackup(msg);
  names.forEach(function (n) {
    if (!sentInfoOf(n).sent) markSentCurrent(n, ids);
    recordSendHistory(n, { message: msg, note: '형제 합본' });   // v27 — 학생마다 자기 청구금액으로 보낸 기록 1행 (본문은 합본 그대로)
  });
  hideModal('sibModal');
}

/* ───────────────────────── 문자 보내기 · 복사 · CSV ───────────────────────── */
function copyText(text, okMsg) {
  function fallback() {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
    toast(okMsg || '복사했습니다.');
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function () { toast(okMsg || '복사했습니다.'); }, fallback);
  } else fallback();
}

function downloadCsv() {
  // v15 — 🔔 리마인드 모드에서는 미입금 학생만 · 재안내 문구로 CSV 를 만듭니다
  // v20 — 발송 모드별: 특강 모드는 특강 > 0 인 학생만 · 문구도 현재 모드(customText 제외 자동 문구)
  var list = (ST.remind && ST.billMode !== 'special') ? MT.filterNotPaid(ST.students) : ST.students;
  list = MT.filterBillMode(list, ST.billMode);
  var csv = MT.buildCsv(list, ctx());
  if (!csv.count) { toast(ST.billMode === 'special' ? '특강 금액이 있는 연락처 학생이 없습니다.' : (ST.remind ? '연락처가 있는 미입금 학생이 없습니다.' : '연락처가 있는 학생이 없습니다. 학생 카드에서 연락처를 먼저 입력해 주세요.'), true); return; }
  var blob = new Blob([csv.text], { type: 'text/csv;charset=utf-8' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = MT.csvFileName(ST.month, new Date());
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  toast('연락처가 있는 ' + csv.count + '명을 CSV로 내보냈습니다' + (csv.skipped ? ' (연락처 없는 ' + csv.skipped + '명 제외)' : ''));
}

/* ───────────────────────── 다음 달 탭 ───────────────────────── */
function nextMonthInfo() {
  if (!ST.month) return null;
  var to = MT.nextMonthName(ST.month);
  return { to: to, exists: ST.months.indexOf(to) >= 0 };
}
/** v11 — 다음 달 탭이 이미 있으면 버튼을 아예 숨기고, 없을 때만 ‘+ 다음 달’ 버튼을 보여 줍니다 */
function syncNextMonthBtn() {
  var b = el('btnNextMonth');
  var info = nextMonthInfo();
  b.textContent = '+ 다음 달';
  if (!info) { b.disabled = true; b.classList.add('hidden'); return; }
  if (info.exists) { b.disabled = true; b.title = ''; b.classList.add('hidden'); }
  else { b.disabled = false; b.title = '‘' + ST.month + '’ 탭을 복사해 ‘' + info.to + '’ 탭을 만듭니다'; b.classList.remove('hidden'); }
}
function createNextMonth() {
  var info = nextMonthInfo();
  if (!info || info.exists) return;
  if (!confirm('‘' + ST.month + '’ 탭을 복사해 ‘' + info.to + '’ 탭을 새로 만들까요?\n(입금완료 ✅ 학생은 새 달 미납액 0원, 입금완료가 아닌 학생은 ‘' + ST.month + '’ 합계가 새 달 미납액으로 자동 이월됩니다. 바인더는 0원으로 초기화되고 교육비는 그대로 유지됩니다. 금액은 카드의 ‘✏️ 금액 수정’에서 언제든 고칠 수 있습니다)')) return;
  call('apiCreateNextMonth', [{ from: ST.month, to: info.to }], function (r) {
    ST.months = r.months || ST.months;
    toast('‘' + r.month + '’ 탭을 만들었습니다.');
    loadMonth(r.month);
  }, function (r) { toast((r && r.message) || '다음 달 탭을 만들지 못했습니다.', true); });
}

/* ───────────────────────── v7 · ➕ 진도관리앱 학생 불러오기 ───────────────────────── */
function impFeeOf(name) { return Number(ST.imp.fee[name]) || MT.IMPORT_FEE_DEFAULT; }
function impSelectedNames() {
  return ST.imp.missing.filter(function (s) { return !!ST.imp.sel[s.name]; }).map(function (s) { return s.name; });
}
/** 모달 아래 선택 인원·단가 합계·버튼 상태 갱신 */
function updateImpFoot() {
  var names = impSelectedNames();
  var sum = 0;
  names.forEach(function (n) { sum += MT.amountInt(impFeeOf(n)); });
  el('impInfo').textContent = names.length ? ('선택 ' + names.length + '명 · ' + MT.fmtWon(sum)) : '선택 0명';
  var total = ST.imp.missing.length;
  var btn = el('impAdd');
  btn.disabled = ST.imp.loading || ST.imp.busy || names.length === 0;
  btn.textContent = ST.imp.busy ? '추가하는 중…' : '선택 학생 추가';
  var all = el('impAll');
  all.disabled = ST.imp.loading || ST.imp.busy || total === 0;
  all.textContent = (total > 0 && names.length === total) ? '전체 해제' : '전체 선택';
}
function impRowHtml(s) {
  var name = s.name;
  var on = !!ST.imp.sel[name];
  var fee = impFeeOf(name);
  var chips = MT.FEE_PRESETS.map(function (v) {
    var sel = Number(fee) === v;
    return '<button type="button" class="chip impchip' + (sel ? ' on' : '') + '" data-imp="fee" data-name="' + MT.esc(name) + '" data-v="' + v + '" aria-pressed="' + (sel ? 'true' : 'false') + '">' + MT.esc(MT.feePresetLabel(v)) + '</button>';
  }).join('');
  var g = MT.gradeLabel(s.grade);
  var sc = MT.gradeSchool(g);
  var badge = g ? '<span class="gradebadge' + (sc === 'high' ? ' high' : (sc === 'middle' ? ' mid' : '')) + '">' + MT.esc(g) + '</span>' : '';
  return '<div class="improw' + (on ? ' on' : '') + '" data-name="' + MT.esc(name) + '">' +
    '<label class="cbx" title="추가할 학생 선택"><input type="checkbox" data-imp="chk" data-name="' + MT.esc(name) + '"' + (on ? ' checked' : '') + ' aria-label="' + MT.esc(name) + ' 선택"></label>' +
    '<div class="impwho"><span class="nm">' + MT.esc(name) + '</span>' + badge +
      (s.school ? '<span class="impschool">' + MT.esc(s.school) + '</span>' : '') +
      (s.teacher ? '<span class="impteacher">' + MT.esc(s.teacher) + '</span>' : '') +
    '</div>' +
    '<div class="chips impchips">' + chips + '</div>' +
  '</div>';
}
function renderImpList() {
  var box = el('impList');
  if (ST.imp.loading) { box.innerHTML = '<p class="imploading">진도관리앱 학생DB를 불러오는 중…</p>'; updateImpFoot(); return; }
  if (!ST.imp.missing.length) {
    box.innerHTML = '<p class="noimp" id="impEmpty">현재 진도관리앱의 모든 재원생이 이미 등록되어 있습니다.</p>';
    updateImpFoot(); return;
  }
  box.innerHTML = ST.imp.missing.map(impRowHtml).join('');
  updateImpFoot();
}
function loadImpMissing() {
  ST.imp = { missing: [], sel: {}, fee: {}, loading: true, busy: false };
  el('impMonth').textContent = ST.month;
  el('impList').innerHTML = '<p class="imploading">진도관리앱 학생DB를 불러오는 중…</p>';
  el('impInfo').textContent = '선택 0명'; el('impAll').disabled = true; el('impAdd').disabled = true;
  call('apiGetProgressMissing', [{ month: ST.month }], function (r) {
    ST.imp.loading = false;
    ST.imp.missing = r.missing || [];
    ST.imp.missing.forEach(function (s) { ST.imp.fee[s.name] = MT.IMPORT_FEE_DEFAULT; ST.imp.sel[s.name] = false; });
    renderImpList();
  }, function (r) {
    ST.imp.loading = false;
    el('impList').innerHTML = '<p class="noimp">' + MT.esc((r && r.message) || '진도관리앱 학생을 불러오지 못했습니다.') + '</p>';
    updateImpFoot();
    toast((r && r.message) || '진도관리앱 학생을 불러오지 못했습니다.', true);
  });
}
function impToggleAll() {
  var total = ST.imp.missing.length;
  if (!total) return;
  var allOn = impSelectedNames().length === total;
  ST.imp.missing.forEach(function (s) { ST.imp.sel[s.name] = !allOn; });
  renderImpList();
}
function addImportedStudents() {
  if (ST.imp.busy) return;
  var rows = ST.imp.missing.map(function (s) { return { name: s.name, fee: impFeeOf(s.name), checked: !!ST.imp.sel[s.name] }; });
  var items = MT.importPayloadItems(rows);
  if (!items.length) { toast('추가할 학생을 먼저 체크해 주세요.', true); return; }
  ST.imp.busy = true; updateImpFoot();
  call('apiAddStudents', [{ month: ST.month, items: items }], function (r) {
    ST.imp.busy = false;
    ST.allStudents = r.students || ST.allStudents;
    ST.contacts = r.contacts || ST.contacts;
    refreshRosterUi();
    var added = r.added || [];
    ST.imp.missing = ST.imp.missing.filter(function (x) { return added.indexOf(x.name) < 0; });
    added.forEach(function (n) { delete ST.imp.sel[n]; delete ST.imp.fee[n]; });
    renderImpList(); renderRosterList(); renderRestoreList();
    var n = r.count || items.length;
    toast(n + '명을 ' + ST.month + ' 목록에 추가했습니다.' + (r.skipped && r.skipped.length ? ' (이미 있던 ' + r.skipped.length + '명 제외)' : ''));
  }, function (r) {
    ST.imp.busy = false; updateImpFoot();
    toast((r && r.message) || '학생을 추가하지 못했습니다.', true);
  });
}

/* ───────────────────────── v9 · 👥 명단 관리 모달 (현재 명단 · 추가 · 복구) ───────────────────────── */
/** 명단이 바뀐 뒤(제외·추가·복구) 헤더·필터·목록·요약·캐시를 한 번에 맞춥니다 */
function refreshRosterUi() {
  ST.students = MT.visibleStudents(ST.allStudents);
  ST.hiddenCount = ST.allStudents.length - ST.students.length;
  bumpWrite();
  el('hdrMonth').textContent = ST.month + ' · ' + ST.students.length + '명';
  updateFilters(); renderList(); updateBulkBar(); cacheNow();
}
function openRosterModal() {
  closeAdminMenu();
  ST.roster.q = '';
  el('rosterQ').value = '';
  showModal('rosterModal');
  setRosterTab('current');
}
function setRosterTab(tab) {
  ST.roster.tab = (tab === 'add') ? 'add' : 'current';
  el('rosterMonth').textContent = ST.month;
  var tabs = el('rosterModal').querySelectorAll('[data-rtab]');
  for (var i = 0; i < tabs.length; i++) {
    var on = tabs[i].getAttribute('data-rtab') === ST.roster.tab;
    tabs[i].classList.toggle('on', on);
    tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
  }
  var panels = el('rosterModal').querySelectorAll('[data-rpanel]');
  for (var j = 0; j < panels.length; j++) panels[j].classList.toggle('hidden', panels[j].getAttribute('data-rpanel') !== ST.roster.tab);
  if (ST.roster.tab === 'current') { renderRosterList(); }
  else { renderAddFeeChips(); renderRestoreList(); loadImpMissing(); }
}
function rosterRowHtml(s) {
  var name = s.name;
  var g = MT.gradeLabel(s.grade);
  var sc = MT.gradeSchool(g);
  var t = MT.teacherLabel(s.teacher);
  var gb = g ? '<span class="gradebadge' + (sc === 'high' ? ' high' : (sc === 'middle' ? ' mid' : '')) + '">' + MT.esc(g) + '</span>' : '';
  var tb = t ? '<span class="teacherbadge' + (t === '정현' ? ' jung' : (t === '민지애' ? ' min' : '')) + '">' + MT.esc(t) + '</span>' : '<span class="teacherbadge none">반 미지정</span>';
  var ph = MT.digits(phoneOf(name)) ? '<span class="rphone yes">📱 연락처 있음</span>' : '<span class="rphone no">연락처 없음</span>';
  return '<div class="rrow" data-name="' + MT.esc(name) + '">' +
    '<div class="rmain"><span class="rnm">' + MT.esc(name) + '</span>' + gb + tb + '</div>' +
    '<span class="rfee">' + MT.fmtWon(s.fee) + '</span>' + ph +
    '<button class="btn sm danger" type="button" data-ract="remove" data-name="' + MT.esc(name) + '" title="' + MT.esc(ST.month) + ' 명단에서 제외 (연락처 번호는 유지)">제외</button>' +
  '</div>';
}
function renderRosterList() {
  el('rosterCount').textContent = String(ST.students.length);
  el('rosterMonth').textContent = ST.month;
  var q = ST.roster.q || '';
  var list = ST.students.filter(function (s) { return MT.matches(s.name, q); });
  if (!list.length) {
    el('rosterList').innerHTML = '<p class="noimp">' + (ST.students.length ? '검색 결과가 없습니다.' : '이 달 명단이 비어 있습니다. ‘➕ 추가 · 복구’에서 학생을 추가해 보세요.') + '</p>';
    return;
  }
  el('rosterList').innerHTML = list.map(rosterRowHtml).join('');
}
function renderAddFeeChips() {
  el('addFeeChips').innerHTML = MT.FEE_PRESETS.map(function (v) {
    var on = Number(ST.addFee) === v;
    return '<button type="button" class="chip addchip' + (on ? ' on' : '') + '" data-addfee="' + v + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + MT.esc(MT.feePresetLabel(v)) + '</button>';
  }).join('');
}
function renderRestoreList() {
  var list = MT.restoreCandidates(ST.contacts, ST.allStudents);
  if (!list.length) {
    el('restoreList').innerHTML = '<p class="noimp">다시 넣을 학생이 없습니다.</p>';
    return;
  }
  el('restoreList').innerHTML = list.map(function (c) {
    var phone = MT.digits(c.phone) ? '<span class="rphone yes">📱 ' + MT.esc(c.phone) + '</span>' : '<span class="rphone no">연락처 없음</span>';
    return '<div class="rrow" data-name="' + MT.esc(c.name) + '">' +
      '<div class="rmain"><span class="rnm">' + MT.esc(c.name) + '</span>' + phone + '</div>' +
      '<button class="btn sm primary" type="button" data-ract="restore" data-name="' + MT.esc(c.name) + '">↩️ 다시 넣기</button>' +
    '</div>';
  }).join('');
}
/** 제외 — confirm 후 낙관적으로 즉시 목록에서 빼고 apiRemoveStudent 호출 (실패 시 되돌림) */
function removeStudent(name) {
  if (!name) return;
  if (!confirm(name + ' 학생을 ' + ST.month + ' 명단에서 제외할까요?\n(연락처 탭의 번호는 남아 있어 ‘➕ 추가 · 복구’에서 다시 넣을 수 있습니다.)')) return;
  var oldAll = ST.allStudents.slice();
  ST.allStudents = ST.allStudents.filter(function (s) { return s.name !== name; });
  delete ST.selected[name];
  refreshRosterUi();
  renderRosterList(); renderRestoreList();
  call('apiRemoveStudent', [{ month: ST.month, student: name }], function (r) {
    toast(name + ' 학생을 ' + ST.month + ' 명단에서 제외했습니다. (‘추가 · 복구’에서 다시 넣을 수 있어요)');
  }, function (r) {
    ST.allStudents = oldAll;
    refreshRosterUi();
    renderRosterList(); renderRestoreList();
    toast((r && r.message) || '학생을 제외하지 못했습니다.', true);
  });
}
/** 다시 넣기 — 연락처 탭에 남아 있는 학생을 기본 단가 50만원으로 원클릭 추가 (apiAddStudents) */
function restoreStudent(name) {
  if (!name || ST.restoreBusy[name]) return;
  ST.restoreBusy[name] = true;
  call('apiAddStudents', [{ month: ST.month, items: [{ name: name, tuition: MT.RESTORE_FEE_DEFAULT, binder: 0 }] }], function (r) {
    delete ST.restoreBusy[name];
    if (r.students) ST.allStudents = r.students;
    if (r.contacts) ST.contacts = r.contacts;
    refreshRosterUi();
    ST.imp.missing = (ST.imp.missing || []).filter(function (x) { return x.name !== name; });
    renderRosterList(); renderRestoreList(); renderImpList();
    if (r.skipped && r.skipped.length) toast(name + ' 학생은 이미 ' + ST.month + ' 명단에 있습니다.', true);
    else toast(name + ' 학생을 ' + ST.month + ' 명단에 다시 넣었습니다. (단가 ' + MT.fmtWon(MT.RESTORE_FEE_DEFAULT) + ' · 카드에서 수정 가능)');
  }, function (r) {
    delete ST.restoreBusy[name];
    toast((r && r.message) || '학생을 다시 넣지 못했습니다.', true);
  });
}
/** 직접 학생 추가 — 이름 + 단가 칩 + 연락처(선택) → apiAddStudents */
function addDirectStudent() {
  if (ST.directBusy) return;
  var name = String(el('addName').value || '').trim();
  var phone = String(el('addPhone').value || '').trim();
  if (!name) { toast('학생 이름을 입력해 주세요.', true); try { el('addName').focus(); } catch (e) {} return; }
  if (!MT.validPhone(phone)) { toast('연락처 형식을 확인해 주세요. (예: 010-1234-5678)', true); try { el('addPhone').focus(); } catch (e) {} return; }
  var it = MT.directAddItem(name, ST.addFee, phone);
  if (!it) { toast('학생 이름을 입력해 주세요.', true); return; }
  ST.directBusy = true;
  el('addDirect').disabled = true; el('addDirect').textContent = '추가하는 중…';
  call('apiAddStudents', [{ month: ST.month, items: [it] }], function (r) {
    ST.directBusy = false;
    el('addDirect').disabled = false; el('addDirect').textContent = '추가';
    if (r.students) ST.allStudents = r.students;
    if (r.contacts) ST.contacts = r.contacts;
    refreshRosterUi();
    var added = r.added || [];
    ST.imp.missing = (ST.imp.missing || []).filter(function (x) { return added.indexOf(x.name) < 0; });
    renderImpList(); renderRosterList(); renderRestoreList();
    if (r.skipped && r.skipped.length) {
      toast('이미 ' + ST.month + ' 명단에 있는 학생입니다: ' + r.skipped.join(', '), true);
      return;
    }
    el('addName').value = ''; el('addPhone').value = '';
    toast(name + ' 학생을 ' + ST.month + ' 명단에 추가했습니다.' + (phone ? ' (연락처 저장)' : ''));
  }, function (r) {
    ST.directBusy = false;
    el('addDirect').disabled = false; el('addDirect').textContent = '추가';
    toast((r && r.message) || '학생을 추가하지 못했습니다.', true);
  });
}

/* ───────────────────────── v10 · 📒 바인더 일괄 관리 모달 ───────────────────────── */
/** 모달을 열 때 — 현재 월 학생 전체의 바인더 상태(5,000원 체크)로 선택값을 초기화 */
function openBinderModal() {
  closeAdminMenu();
  ST.binder.q = '';
  ST.binder.busy = false;
  ST.binder.sel = MT.binderSelInit(ST.students);
  el('binderQ').value = '';
  el('binderMonth').textContent = ST.month;
  el('binderCount').textContent = String(ST.students.length);
  showModal('binderModal');
  renderBinderList();
}
function binderRowHtml(s) {
  var name = s.name;
  var cur = Number(s.binder) || 0;
  var want = Number(ST.binder.sel[name]);
  var on = want === MT.BINDER_AMOUNT;
  var chg = want !== cur;
  var g = MT.gradeLabel(s.grade);
  var sc = MT.gradeSchool(g);
  var gb = g ? '<span class="gradebadge' + (sc === 'high' ? ' high' : (sc === 'middle' ? ' mid' : '')) + '">' + MT.esc(g) + '</span>' : '';
  var tb = teacherBadgeHtml(s) || '<span class="teacherbadge none">반 미지정</span>';
  var custom = (cur > 0 && cur !== MT.BINDER_AMOUNT) ? '<span class="bcur">현재 ' + MT.fmtWon(cur) + '</span>' : '';
  return '<div class="brow' + (on ? ' on' : '') + (chg ? ' chg' : '') + '" data-name="' + MT.esc(name) + '">' +
    '<div class="bmain"><span class="bnm">' + MT.esc(name) + '</span>' + gb + tb + custom + '</div>' +
    '<label class="bchk"><input type="checkbox" data-bchk="' + MT.esc(name) + '"' + (on ? ' checked' : '') + ' aria-label="' + MT.esc(name) + ' 바인더 5,000원"><span>바인더 ' + MT.fmtWon(MT.BINDER_AMOUNT) + '</span></label>' +
  '</div>';
}
function renderBinderList() {
  var q = ST.binder.q || '';
  var list = ST.students.filter(function (s) { return MT.matches(s.name, q); });
  el('binderCount').textContent = String(ST.students.length);
  if (!list.length) {
    el('binderList').innerHTML = '<p class="noimp">' + (ST.students.length ? '검색 결과가 없습니다.' : '이 달 명단이 비어 있습니다.') + '</p>';
  } else {
    el('binderList').innerHTML = list.map(binderRowHtml).join('');
  }
  updateBinderFoot();
}
/** 현재 바꿀 학생 목록 — 저장된 바인더와 체크 상태가 다른 학생만 */
function binderUpdatesNow() { return MT.binderUpdates(ST.students, ST.binder.sel); }
function updateBinderFoot() {
  var ups = binderUpdatesNow();
  var checked = MT.binderCheckedCount(ST.students, ST.binder.sel);
  el('binderInfo').textContent = '5,000원 체크 ' + checked + '명 · 변경 ' + ups.length + '명';
  var b = el('binderSave');
  b.disabled = ST.binder.busy || ups.length === 0;
  b.textContent = ST.binder.busy ? '저장하는 중…' : '적용 및 저장';
}
function paintBinderRow(name) {
  var row = el('binderList').querySelector('.brow[data-name="' + (window.CSS && CSS.escape ? CSS.escape(name) : name) + '"]');
  if (!row) return;
  var s = studentByName(name);
  if (!s) return;
  var want = Number(ST.binder.sel[name]);
  row.classList.toggle('on', want === MT.BINDER_AMOUNT);
  row.classList.toggle('chg', want !== (Number(s.binder) || 0));
}
/** 적용 및 저장 — 바뀐 학생만 낙관적으로 먼저 반영하고 apiBatchBinders 로 한 번에 저장 (실패 시 롤백 + 모달 복원) */
function saveBinders() {
  if (ST.binder.busy) return;
  var updates = binderUpdatesNow();
  if (!updates.length) { toast('바뀐 학생이 없습니다. 체크한 학생만 저장됩니다.', true); return; }
  var prev = {};
  updates.forEach(function (u) {
    var s = studentByName(u.student);
    if (s) prev[u.student] = { binder: Number(s.binder) || 0, total: Number(s.total) || 0 };
  });
  ST.binder.busy = true;
  updateBinderFoot();
  // 낙관적 UI — 카드·합계·요약을 즉시 바꾸고 모달은 닫습니다
  updates.forEach(function (u) {
    var s = studentByName(u.student);
    if (!s) return;
    s.binder = MT.amountInt(u.binder);
    decorateStudent(s);   // v22 — 특강 포함 합계 · 통합 완납 제외 유지
  });
  bumpWrite();
  hideModal('binderModal');
  updateFilters(); renderList(); updateBulkBar(); updateSummary(); cacheNow();
  call('apiBatchBinders', [{ month: ST.month, updates: updates }], function (r) {
    ST.binder.busy = false;
    (r.updated || []).forEach(function (u) {
      var s = studentByName(u.student);
      if (!s) return;
      s.binder = MT.amountInt(u.binder);
      decorateStudent(s);   // v22 — 서버 합계(u.total)는 시트 H열 원본 포함이므로 제외 규칙을 다시 적용
    });
    bumpWrite();
    updateFilters(); renderList(); updateBulkBar(); updateSummary(); cacheNow();
    toast((r.count || updates.length) + '명의 바인더를 저장했습니다.');
  }, function (r) {
    ST.binder.busy = false;
    updates.forEach(function (u) {
      var s = studentByName(u.student);
      if (s && prev[u.student]) { s.binder = prev[u.student].binder; decorateStudent(s); }
    });
    bumpWrite();
    updateFilters(); renderList(); updateBulkBar(); updateSummary(); cacheNow();
    showModal('binderModal');
    renderBinderList();
    toast((r && r.message) || '바인더를 저장하지 못했습니다.', true);
  });
}

/* ───────────────────────── v16 · ❄️ 특강 일괄 입력 모달 (v17 개편) ───────────────────────── */
/** 모달을 열 때 — 현재 월 학생 전체의 특강 금액으로 선택값을 초기화 (반·학부·보기 필터·검색·직접입력 초기화) */
function openSpecialModal() {
  closeAdminMenu();
  ST.special.q = '';
  ST.special.busy = false;
  ST.special.teacher = '';
  ST.special.school = '';
  ST.special.view = '';
  ST.special.direct = {};
  ST.special.sel = MT.specialSelInit(ST.students);
  // v19 — 진도앱 특강 횟수 불러오기 상태 초기화 (기본 기간: 보는 월이 1월→1월 · 2월→2월 · 그 외 1·2월 전체)
  ST.special.range = MT.defaultProgressRange(ST.month);
  ST.special.prog = null;
  ST.special.progSel = {};
  ST.special.progLoading = false;
  ST.special.progBusy = false;
  ST.special.progSeq = (ST.special.progSeq || 0) + 1;
  el('specialQ').value = '';
  el('specialMonth').textContent = ST.month;
  el('specialCount').textContent = String(ST.students.length);
  el('progMonth').textContent = ST.month;
  renderSpecialBulk();
  renderProgRange();
  renderProgResult();
  showModal('specialModal');
  renderSpecialList();
}
/** 상단 전체 일괄 회차 칩 (0회 · 2회(10만) · 4회(20만) · 6회(30만) · 8회(40만) · 10회(50만)) — 지금 보이는 학생에게만 적용 */
function renderSpecialBulk() {
  el('specialBulk').innerHTML = MT.SPECIAL_SESSIONS.map(function (n) {
    return '<button type="button" class="chip spbulkchip" data-spbulk="' + n + '" title="지금 보이는 학생 전체에게 ' + n + '회(' + MT.fmtWon(n * MT.SPECIAL_UNIT) + ') 적용">' + MT.esc(MT.sessionChipLabel(n)) + '</button>';
  }).join('');
}
/** v17 — 모달 안 필터 칩(반 · 학부 · 보기). '❄️ 특강 있음(N)' 의 N 은 현재 반·학부 필터 범위 안의 특강 학생 수 */
function renderSpecialFilters() {
  var t = ST.special.teacher || '', sc = ST.special.school || '', vw = ST.special.view || '';
  el('specialTeacher').innerHTML = MT.SPECIAL_TEACHER_FILTERS.map(function (f) {
    var on = t === f.key;
    return '<button type="button" class="chip spfchip' + (on ? ' on' : '') + '" data-spf="teacher" data-spfval="' + MT.esc(f.key) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + MT.esc(f.label) + '</button>';
  }).join('');
  el('specialSchool').innerHTML = MT.SPECIAL_SCHOOL_FILTERS.map(function (f) {
    var on = sc === f.key;
    return '<button type="button" class="chip spfchip' + (on ? ' on' : '') + '" data-spf="school" data-spfval="' + MT.esc(f.key) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + MT.esc(f.label) + '</button>';
  }).join('');
  var spN = MT.specialViewCount(ST.students, t, sc, ST.special.sel);
  el('specialView').innerHTML = MT.SPECIAL_VIEW_FILTERS.map(function (f) {
    var on = vw === f.key;
    var label = (f.key === 'special') ? (f.label + '(' + spN + ')') : f.label;
    return '<button type="button" class="chip spfchip spfview' + (on ? ' on' : '') + '" data-spf="view" data-spfval="' + MT.esc(f.key) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + MT.esc(label) + '</button>';
  }).join('');
}
/** v17 — 지금 필터·검색으로 보이는 학생 목록 (반 → 학부 → 보기(특강 있음) → 이름·초성 검색) */
function specialListStudents() {
  return MT.filterSpecialList(ST.students, ST.special.teacher, ST.special.school, ST.special.view, ST.special.q, ST.special.sel);
}
/** 학생별 선택값(목표 특강 금액) — 없으면 현재 저장값 */
function specialWantOf(name) {
  if (Object.prototype.hasOwnProperty.call(ST.special.sel, name)) return MT.amountInt(ST.special.sel[name]);
  var s = studentByName(name);
  return s ? MT.specialOf(s) : 0;
}
function specialRowEl(name) {
  return el('specialList').querySelector('.srow[data-name="' + (window.CSS && CSS.escape ? CSS.escape(name) : name) + '"]');
}
/** v17 — 행 기본 모양: [−] [4]회 [+] 200,000원 · ✏️ 직접 (직접 입력칸은 접혀 있고 누르거나 5만원 단위가 아니면 펼침) */
function specialRowHtml(s) {
  var name = s.name;
  var cur = MT.specialOf(s);
  var excl = !!s.specialExcluded;   // v22 — 통합 완납 · 청구 제외 (2월의 통합 · 1월의 2월) → 편집 잠금
  var want = excl ? 0 : specialWantOf(name);
  var chg = !excl && want !== cur;
  var unit = want > 0 ? MT.specialSessions(want) : 0;
  var sess = want === 0 ? '0' : (unit ? String(unit) : '');
  var directOpen = !excl && MT.specialDirectOpen(ST.special.direct[name], want);
  var needsDirect = !excl && MT.specialNeedsDirect(want);
  var dis = excl ? ' disabled' : '';
  var g = MT.gradeLabel(s.grade);
  var sc = MT.gradeSchool(g);
  var gb = g ? '<span class="gradebadge' + (sc === 'high' ? ' high' : (sc === 'middle' ? ' mid' : '')) + '">' + MT.esc(g) + '</span>' : '';
  var tb = teacherBadgeHtml(s) || '<span class="teacherbadge none">반 미지정</span>';
  var badgeTxt = excl ? specialExclBadgeText(s) : (want > 0 ? MT.specialRowBadge(want) : '');
  return '<div class="srow' + (excl ? ' excl' : (want > 0 ? ' on' : '')) + (chg ? ' chg' : '') + '" data-name="' + MT.esc(name) + '">' +
    '<div class="smain"><span class="snm">' + MT.esc(name) + '</span>' + gb + tb +
      '<span class="spcount' + (excl ? ' excl' : (want > 0 ? ' on' : '')) + '" data-spcount>' + MT.esc(badgeTxt) + '</span>' +
      '<span class="spchg' + (chg ? '' : ' hidden') + '" data-spchg>' + (chg ? '<i></i>변경됨' : '') + '</span>' +
    '</div>' +
    '<div class="sctl">' +
      '<span class="sessctl">' +
        '<button type="button" class="sstep" data-spact="step" data-name="' + MT.esc(name) + '" data-d="-1"' + dis + ' aria-label="' + MT.esc(name) + ' 특강 회차 줄이기">−</button>' +
        '<label class="spfield sess"><input type="text" inputmode="numeric" autocomplete="off" data-spsess="' + MT.esc(name) + '" value="' + MT.esc(sess) + '" placeholder="0"' + dis + ' aria-label="' + MT.esc(name) + ' 특강 회차"><span>회</span></label>' +
        '<button type="button" class="sstep" data-spact="step" data-name="' + MT.esc(name) + '" data-d="1"' + dis + ' aria-label="' + MT.esc(name) + ' 특강 회차 늘리기">+</button>' +
      '</span>' +
      '<span class="spwon' + (want > 0 ? ' on' : ' zero') + '" data-spwon="' + MT.esc(name) + '">' + MT.fmtWon(want) + '</span>' +
      '<button type="button" class="spdirectbtn' + (directOpen ? ' on' : '') + '" data-spact="direct" data-name="' + MT.esc(name) + '"' + dis + ' aria-expanded="' + (directOpen ? 'true' : 'false') + '" title="5만 원 단위가 아닌 금액을 직접 입력">✏️ 직접</button>' +
    '</div>' +
    '<div class="spdirectrow' + (directOpen ? '' : ' hidden') + '" data-spdirectrow="' + MT.esc(name) + '">' +
      '<span class="lab">금액 직접 입력</span>' +
      '<label class="spfield amt"><input type="text" inputmode="numeric" autocomplete="off" data-spamtin="' + MT.esc(name) + '" value="' + MT.digits(want) + '" placeholder="0"' + dis + ' aria-label="' + MT.esc(name) + ' 특강 금액"><span>원</span></label>' +
      '<span class="spdnote' + (needsDirect ? '' : ' hidden') + '">5만 원 단위가 아닌 금액</span>' +
      '<button type="button" class="btn sm spdirectok' + (needsDirect ? ' hidden' : '') + '" data-spact="direct-close" data-name="' + MT.esc(name) + '">완료</button>' +
    '</div>' +
  '</div>';
}
/** v22 — 특강 일괄 입력 행의 청구 제외 배지 글자 */
function specialExclBadgeText(s) {
  if (MT.isBothPaid(ST.specialPays[s.name])) return '✅ 1·2월 통합 완납 · 청구 제외';
  return MT.specialExcludeLabel(ST.month, s.specialKind, false) + ' · 청구 제외';
}
/** v22 — 이 학생이 이 달 특강 청구 제외인지 (통합 완납 · 2월의 통합 · 1월의 2월) */
function specialExcludedOf(name) {
  var s = studentByName(name);
  return !!(s && s.specialExcluded);
}
function renderSpecialList() {
  var list = specialListStudents();
  el('specialCount').textContent = String(ST.students.length);
  el('specialScope').textContent = '보이는 ' + list.length + '명';
  if (!list.length) {
    el('specialList').innerHTML = '<p class="noimp">' + (ST.students.length ? '조건에 맞는 학생이 없습니다.' : '이 달 명단이 비어 있습니다.') + '</p>';
  } else {
    el('specialList').innerHTML = MT.specialGroups(list).map(function (g) {
      var head = g.key ? '<div class="spsec" data-spsec="' + g.key + '"><span>' + MT.esc(g.title) + '</span></div>' : '';
      return head + g.students.map(specialRowHtml).join('');
    }).join('');
  }
  updateSpecialFoot();
}
/** 행 하나만 다시 맞춤 (입력 중인 칸의 커서를 뺏지 않도록 입력칸 값은 건드리지 않음) */
function paintSpecialRow(name, skip) {
  var row = specialRowEl(name), s = studentByName(name);
  if (!row || !s) return;
  var excl = !!s.specialExcluded;   // v22
  var want = excl ? 0 : specialWantOf(name), cur = MT.specialOf(s);
  var chg = !excl && want !== cur;
  var unit = want > 0 ? MT.specialSessions(want) : 0;
  var directOpen = !excl && MT.specialDirectOpen(ST.special.direct[name], want);
  var needsDirect = !excl && MT.specialNeedsDirect(want);
  row.classList.toggle('excl', excl);
  row.classList.toggle('on', !excl && want > 0);
  row.classList.toggle('chg', chg);
  var sessEl = row.querySelector('[data-spsess]');
  var amtEl = row.querySelector('[data-spamtin]');
  var wonEl = row.querySelector('[data-spwon]');
  var cntEl = row.querySelector('[data-spcount]');
  var chgEl = row.querySelector('[data-spchg]');
  var drow = row.querySelector('[data-spdirectrow]');
  var dbtn = row.querySelector('[data-spact="direct"]');
  var dok = row.querySelector('[data-spact="direct-close"]');
  var dnote = row.querySelector('.spdnote');
  var sess = want === 0 ? '0' : (unit ? String(unit) : '');
  if (sessEl && skip !== 'sess' && document.activeElement !== sessEl) sessEl.value = sess;
  if (amtEl && skip !== 'amt' && document.activeElement !== amtEl) amtEl.value = MT.digits(want);
  if (wonEl) {
    wonEl.textContent = MT.fmtWon(want);
    wonEl.classList.toggle('on', want > 0);
    wonEl.classList.toggle('zero', want === 0);
  }
  if (cntEl) { cntEl.textContent = excl ? specialExclBadgeText(s) : (want > 0 ? MT.specialRowBadge(want) : ''); cntEl.classList.toggle('on', !excl && want > 0); cntEl.classList.toggle('excl', excl); }
  if (chgEl) { chgEl.classList.toggle('hidden', !chg); chgEl.innerHTML = chg ? '<i></i>변경됨' : ''; }
  if (drow) drow.classList.toggle('hidden', !directOpen);
  if (dbtn) { dbtn.classList.toggle('on', directOpen); dbtn.setAttribute('aria-expanded', directOpen ? 'true' : 'false'); }
  if (dok) dok.classList.toggle('hidden', needsDirect);
  if (dnote) dnote.classList.toggle('hidden', !needsDirect);
}
function specialUpdatesNow() { return MT.specialUpdates(ST.students, ST.special.sel); }
function updateSpecialFoot() {
  renderSpecialFilters();   // v17 — '❄️ 특강 있음(N)' 건수를 편집 중 선택값에 맞춰 즉시 갱신
  var ups = specialUpdatesNow();
  var withSp = 0, sum = 0;
  ST.students.forEach(function (s) { var w = specialWantOf(s.name); if (w > 0) { withSp++; sum += w; } });
  el('specialInfo').textContent = '특강 ' + withSp + '명(' + MT.fmtWon(sum) + ') · 변경 ' + ups.length + '명';
  var b = el('specialSave');
  b.disabled = ST.special.busy || ups.length === 0;
  b.textContent = ST.special.busy ? '저장하는 중…' : '저장하기';
}
/** 상단 전체 일괄 회차 — 지금 필터·검색으로 보이는 학생 전원에게 회차 × 50,000원 적용 */
function applySpecialBulk(n) {
  if (ST.special.busy) return;
  var list = specialListStudents();
  if (!list.length) { toast('지금 보이는 학생이 없습니다. 필터나 검색을 확인해 주세요.', true); return; }
  var k = Math.max(0, Math.round(Number(n) || 0));
  var amt = k * MT.SPECIAL_UNIT;
  var targets = list.filter(function (s) { return !s.specialExcluded; });   // v22 — 통합 완납·청구 제외 학생은 건너뜀
  if (!targets.length) { toast('청구 제외(통합 완납 등) 학생뿐이라 적용할 학생이 없습니다.', true); return; }
  targets.forEach(function (s) { ST.special.sel[s.name] = amt; });
  renderSpecialList();
  toast('보이는 학생 ' + targets.length + '명에게 ' + MT.sessionChipLabel(k) + ' · ' + MT.fmtWon(amt) + ' 적용 — 저장하기를 누르면 저장됩니다.' + (targets.length < list.length ? ' (청구 제외 ' + (list.length - targets.length) + '명 건너뜀)' : ''));
}
/** v17 — 행의 ✏️ 직접 버튼: 금액 직접 입력칸 펼치기/접기 (5만원 단위 아니면 자동으로 펼쳐진 상태 유지) */
function specialToggleDirect(name) {
  if (specialExcludedOf(name)) return;   // v22 — 청구 제외 학생은 편집 잠금
  var open = MT.specialDirectOpen(ST.special.direct[name], specialWantOf(name));
  ST.special.direct[name] = !open;
  paintSpecialRow(name);
  if (!open) {
    var row = specialRowEl(name);
    var inp = row ? row.querySelector('[data-spamtin]') : null;
    if (inp) { try { inp.focus(); inp.select(); } catch (e) {} }
  }
}
/** 학생별 회차 칸 입력 → 금액 = 회차 × 50,000원 자동 계산 */
function specialSetSessions(name, raw) {
  if (specialExcludedOf(name)) return;
  var d = MT.digits(raw);
  var k = d === '' ? 0 : Math.min(99, Number(d) || 0);
  ST.special.sel[name] = k * MT.SPECIAL_UNIT;
  paintSpecialRow(name, 'sess');
  updateSpecialFoot();
}
/** 학생별 금액 칸 직접 입력 → 회차 칸 역산(50,000원 단위 아니면 빈칸) */
function specialSetAmount(name, raw) {
  if (specialExcludedOf(name)) return;
  var d = MT.digits(raw);
  var amt = MT.amountInt(d);
  ST.special.sel[name] = amt;
  ST.special.direct[name] = true;   // 직접 입력 중에는 5만원 단위가 되어도 완료를 누를 때까지 입력칸 유지
  paintSpecialRow(name, 'amt');
  updateSpecialFoot();
}
function specialStep(name, delta) {
  if (ST.special.busy || specialExcludedOf(name)) return;
  var cur = MT.specialSessions(specialWantOf(name)) || 0;
  var next = Math.max(0, Math.min(99, cur + Number(delta || 0)));
  ST.special.sel[name] = next * MT.SPECIAL_UNIT;
  paintSpecialRow(name);
  updateSpecialFoot();
}
/** 저장하기 — 바뀐 학생만 낙관적으로 먼저 반영하고 apiBatchSpecial 로 한 번에 저장 (실패 시 롤백 + 모달 복원) */
function saveSpecials() {
  if (ST.special.busy) return;
  var updates = specialUpdatesNow();
  if (!updates.length) { toast('바뀐 학생이 없습니다. 회차나 금액을 바꾼 학생만 저장됩니다.', true); return; }
  var prev = {};
  updates.forEach(function (u) {
    var s = studentByName(u.student);
    if (s) prev[u.student] = { raw: MT.amountInt((s.specialRaw != null && s.specialRaw !== '') ? s.specialRaw : s.special) };
  });
  ST.special.busy = true;
  updateSpecialFoot();
  // 낙관적 UI — 카드·합계·요약을 즉시 바꾸고 모달은 닫습니다
  updates.forEach(function (u) {
    var s = studentByName(u.student);
    if (!s) return;
    s.specialRaw = MT.amountInt(u.amount);   // v22 — H열 원본 특강 금액
    decorateStudent(s);
  });
  bumpWrite();
  hideModal('specialModal');
  updateFilters(); renderList(); updateBulkBar(); updateSummary(); cacheNow();
  call('apiBatchSpecial', [{ month: ST.month, items: updates }], function (r) {
    ST.special.busy = false;
    (r.updated || []).forEach(function (u) {
      var s = studentByName(u.student);
      if (!s) return;
      s.specialRaw = MT.amountInt(u.special);
      decorateStudent(s);
    });
    bumpWrite();
    updateFilters(); renderList(); updateBulkBar(); updateSummary(); cacheNow();
    toast((r.count || updates.length) + '명의 특강 금액을 저장했습니다.');
  }, function (r) {
    ST.special.busy = false;
    updates.forEach(function (u) {
      var s = studentByName(u.student);
      if (s && prev[u.student]) { s.specialRaw = prev[u.student].raw; decorateStudent(s); }
    });
    bumpWrite();
    updateFilters(); renderList(); updateBulkBar(); updateSummary(); cacheNow();
    showModal('specialModal');
    renderSpecialList();
    toast((r && r.message) || '특강 금액을 저장하지 못했습니다.', true);
  });
}

/* ───────────────────────── v19 · ❄️ 진도앱 특강 횟수 불러오기 ───────────────────────── */
/** 서버 apiGetProgressSpecialCounts 결과 items → 미리보기 행 (현재 ST.students 의 특강 금액을 기존값으로 사용) */
function specialProgRows() {
  if (!ST.special.prog) return [];
  return MT.progressSpecialRows(ST.special.prog.items, ST.students, ST.month);   // v22 — 통합 완납·청구 제외 판정
}
/** 기간 칩 3종(1월 · 2월 · 1·2월 전체)과 불러오기 버튼 상태 */
function renderProgRange() {
  var cur = MT.parseProgressRange(ST.special.range);
  el('progRange').innerHTML = MT.PROGRESS_RANGE_CHIPS.map(function (c) {
    var on = cur === c.key;
    return '<button type="button" class="chip progrchip' + (on ? ' on' : '') + '" data-progrange="' + MT.esc(c.key) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + MT.esc(c.label) + '</button>';
  }).join('');
  var b = el('progLoad');
  b.disabled = ST.special.progLoading || ST.special.progBusy;
  b.textContent = ST.special.progLoading ? '불러오는 중…' : '❄️ 진도앱 특강 횟수 불러오기';
}
/** 미리보기 행 하나: [✓] 학생명 · N회(결석 M회 제외) · 기존 0원 → 새 250,000원 (명단 없음은 배지 + 비활성) */
function progRowHtml(r) {
  var excl = !!r.excluded && r.inMonthSheet;   // v22 — 통합 완납 · 청구 제외 → 기본 체크 해제 + 잠금
  var on = !!ST.special.progSel[r.student] && r.inMonthSheet && !excl;
  var cls = 'prow' + (on ? ' on' : '') + (r.inMonthSheet ? '' : ' nomatch') + (r.inMonthSheet && !r.changed && !excl ? ' same' : '') + (excl ? ' excl' : '');
  var badge = r.inMonthSheet ? '' : '<span class="pbadge nomatch" data-pnomatch>명단 없음</span>';
  var exBadge = excl ? '<span class="pbadge pexcl" data-pexcl>' + MT.esc(r.excludeText) + '</span>' : '';
  var mk = r.makeupCount > 0 ? '<span class="pbadge makeup">보강 ' + r.makeupCount + '회 포함</span>' : '';
  var multi = MT.parseProgressRange(ST.special.range).indexOf('~') >= 0;
  var br = multi ? MT.progressMonthBreakdown(r.monthCounts) : '';
  var sub = br ? '<span class="pbreak">' + MT.esc(br) + '</span>' : '';
  var arrow = excl
    ? '<span class="parrow pexcl" data-parrow>' + (r.bothPaid ? '1·2월 통합 완납 — 2월 특강 청구에서 제외됩니다.' : '이 달 특강 청구에서 제외됩니다.') + '</span>'
    : (r.inMonthSheet
      ? '<span class="parrow" data-parrow><span class="pold">기존 ' + MT.fmtWon(r.currentSpecial) + '</span> → <span class="pnew' + (r.changed ? ' on' : '') + '">새 ' + MT.fmtWon(r.amount) + '</span></span>'
      : '<span class="parrow pnomatch" data-parrow>현재 ' + MT.esc(ST.month) + ' 명단에 없어 반영할 수 없습니다.</span>');
  return '<label class="' + cls + '" data-prow="' + MT.esc(r.student) + '">' +
    '<input type="checkbox" class="pchk" data-progchk="' + MT.esc(r.student) + '"' + (on ? ' checked' : '') + ((!r.inMonthSheet || ST.special.progBusy || excl) ? ' disabled' : '') + ' aria-label="' + MT.esc(r.student) + ' 특강 금액 반영">' +
    '<span class="pmain"><span class="pname">' + MT.esc(r.student) + '</span>' + badge + exBadge + mk +
      '<span class="pcount">' + MT.esc(r.text) + '</span>' + sub + arrow + '</span>' +
    '</label>';
}
/** v22 — 이번 미리보기에서 청구 제외(통합 완납 등)된 명단 학생 수 */
function progExcludedCount(rows) {
  var n = 0;
  (rows || []).forEach(function (r) { if (r && r.inMonthSheet && r.excluded) n++; });
  return n;
}
/** 결과 영역 — 초기 안내 / 불러오는 중 / 빈 안내 / 미리보기 목록 + 선택 요약 + 특강 금액 반영 버튼 */
function renderProgResult() {
  var box = el('progResult');
  if (ST.special.progLoading) { box.innerHTML = '<p class="progempty">진도관리앱 특강일정을 불러오는 중…</p>'; return; }
  if (!ST.special.prog) {
    box.innerHTML = '<p class="progempty">기간을 고르고 <b>❄️ 진도앱 특강 횟수 불러오기</b>를 누르면 <b>' + MT.esc(ST.month) + '</b> 탭 H열(특강)에 반영할 횟수를 미리보기로 보여 줍니다.</p>';
    return;
  }
  var rows = specialProgRows();
  if (!rows.length) {
    box.innerHTML = '<p class="progempty" data-progempty>진도관리앱 특강일정 시트에 해당 기간 수업이 아직 없습니다.</p>';
    return;
  }
  var sm = MT.progressSpecialSummary(rows, ST.special.progSel);
  box.innerHTML = '<div class="proglist">' + rows.map(progRowHtml).join('') + '</div>' +
    '<div class="progfoot">' +
      '<span class="proginfo" data-proginfo>선택 ' + sm.checked + '명 · ' + MT.fmtWon(sm.sum) + (sm.unmatched ? ' · 명단 없음 ' + sm.unmatched + '명' : '') + (progExcludedCount(rows) ? ' · 청구 제외 ' + progExcludedCount(rows) + '명' : '') + '</span>' +
      '<button type="button" class="btn primary sm" id="progApply" data-progact="apply"' + ((!sm.checked || ST.special.progBusy) ? ' disabled' : '') + '>' + (ST.special.progBusy ? '반영하는 중…' : '특강 금액 반영') + '</button>' +
    '</div>';
}
/** ❄️ 진도앱 특강 횟수 불러오기 — apiGetProgressSpecialCounts({month, range}) 읽기 전용 호출 */
function loadProgressSpecials() {
  if (ST.special.progLoading || ST.special.progBusy) return;
  var range = MT.parseProgressRange(ST.special.range);
  ST.special.range = range;
  var seq = (ST.special.progSeq || 0) + 1;
  ST.special.progSeq = seq;
  ST.special.progLoading = true;
  ST.special.prog = null;
  ST.special.progSel = {};
  renderProgRange(); renderProgResult();
  call('apiGetProgressSpecialCounts', [{ month: ST.month, range: range }], function (r) {
    if (seq !== ST.special.progSeq) return;
    ST.special.progLoading = false;
    var items = r.items || [];
    ST.special.prog = {
      ok: true, month: r.month || ST.month, range: r.range || range,
      unitPrice: r.unitPrice || MT.SPECIAL_UNIT, items: items,
      unmatched: r.unmatched || [], totalRows: r.totalRows || 0, count: (r.count != null ? r.count : items.length)
    };
    var rows = MT.progressSpecialRows(items, ST.students, ST.month);   // v22 — 통합 완납은 기본 체크 해제
    ST.special.progSel = {};
    rows.forEach(function (row) { if (row.checked) ST.special.progSel[row.student] = true; });
    renderProgRange(); renderProgResult();
  }, function (r2) {
    if (seq !== ST.special.progSeq) return;
    ST.special.progLoading = false;
    renderProgRange(); renderProgResult();
    toast((r2 && r2.message) || '진도앱 특강 횟수를 불러오지 못했습니다.', true);
  });
}
/** 특강 금액 반영 — 체크한 학생만 기존 apiBatchSpecial 로 H열 일괄 저장하고 화면·합계 즉시 갱신 (실패 시 롤백) */
function applyProgressSpecials() {
  if (ST.special.progBusy || ST.special.progLoading) return;
  var rows = specialProgRows();
  var updates = MT.progressSpecialUpdates(rows, ST.special.progSel);
  if (!updates.length) { toast('반영할 학생을 체크해 주세요.', true); return; }
  var prev = {};
  updates.forEach(function (u) {
    var s = studentByName(u.student);
    if (s) prev[u.student] = { raw: MT.amountInt((s.specialRaw != null && s.specialRaw !== '') ? s.specialRaw : s.special) };
  });
  ST.special.progBusy = true;
  renderProgRange(); renderProgResult();
  // 낙관적 UI — 카드·합계·모달 목록에 먼저 반영
  updates.forEach(function (u) {
    var s = studentByName(u.student);
    if (!s) return;
    s.specialRaw = MT.amountInt(u.amount);
    decorateStudent(s);
    ST.special.sel[u.student] = MT.specialOf(s);
  });
  bumpWrite();
  updateFilters(); renderList(); updateBulkBar(); updateSummary(); renderSpecialList(); cacheNow();
  call('apiBatchSpecial', [{ month: ST.month, items: updates }], function (r) {
    (r.updated || []).forEach(function (u) {
      var s = studentByName(u.student);
      if (!s) return;
      s.specialRaw = MT.amountInt(u.special);
      decorateStudent(s);
      ST.special.sel[u.student] = MT.specialOf(s);
    });
    ST.special.progBusy = false;
    ST.special.progSel = {};
    bumpWrite();
    updateFilters(); renderList(); updateBulkBar(); updateSummary(); renderSpecialList(); cacheNow();
    renderProgRange(); renderProgResult();
    var doneN = r.count || updates.length;
    if (ST.billMode === 'regular') {
      // v20 — 정규 모드에서는 정규 문자가 바뀌지 않았음을 분명히 안내
      toast('특강 금액 ' + doneN + '명 반영 완료! 특강 문자는 상단 [❄️ 특강] 탭에서 따로 보내실 수 있어요.');
    } else {
      toast(doneN + '명의 특강 금액을 반영했습니다.');
    }
  }, function (r2) {
    ST.special.progBusy = false;
    updates.forEach(function (u) {
      var s = studentByName(u.student);
      if (s && prev[u.student]) { s.specialRaw = prev[u.student].raw; decorateStudent(s); ST.special.sel[u.student] = MT.specialOf(s); }
    });
    bumpWrite();
    updateFilters(); renderList(); updateBulkBar(); updateSummary(); renderSpecialList(); cacheNow();
    renderProgRange(); renderProgResult();
    toast((r2 && r2.message) || '특강 금액을 반영하지 못했습니다.', true);
  });
}

/* ───────────────────────── v11 · ⚙️ 관리 팝오버 메뉴 ───────────────────────── */
/** 헤더의 ⚙️ 관리 버튼 하나로 명단·바인더·공지사항·설정·CSV·잠금을 여는 드롭다운 메뉴 */
function setAdminMenu(open) {
  var menu = el('adminMenu'), btn = el('btnMenu');
  if (!menu || !btn) return;
  menu.classList.toggle('hidden', !open);
  btn.setAttribute('aria-expanded', open ? 'true' : 'false');
}
function closeAdminMenu() { setAdminMenu(false); }

/* ───────────────────────── 공지사항 관리 모달 ───────────────────────── */
function showModal(id) { el(id).classList.remove('hidden'); document.body.classList.add('modalopen'); }
function hideModal(id) { el(id).classList.add('hidden'); document.body.classList.remove('modalopen'); }

function tplCardHtml(t) {
  var isNew = !!t._new;
  return '<div class="tplcard" data-id="' + MT.esc(t.id) + '">' +
    '<div class="tplrow">' +
      '<input class="tplname" data-k="tplname" value="' + MT.esc(t.name) + '" placeholder="공지 이름 (예: 중등용)" maxlength="40" aria-label="공지 이름">' +
      '<label class="defchk"><input type="checkbox" data-k="tpldef"' + (t.isDefault ? ' checked' : '') + '> 기본</label>' +
    '</div>' +
    '<textarea class="tplcontent" data-k="tplcontent" rows="9" placeholder="공지 내용을 입력하세요">' + MT.esc(t.content) + '</textarea>' +
    '<div class="tplacts">' +
      '<span class="tplmeta">' + (isNew ? '새 공지' : '수정일시 ' + MT.esc(t.updatedAt || '-')) + '</span>' +
      '<button class="btn sm primary" type="button" data-tplact="save" data-id="' + MT.esc(t.id) + '">저장</button>' +
      '<button class="btn sm ' + (isNew ? '' : 'danger') + '" type="button" data-tplact="del" data-id="' + MT.esc(t.id) + '">' + (isNew ? '취소' : '삭제') + '</button>' +
    '</div>' +
  '</div>';
}
function renderTplList() {
  var list = ST.templates.slice();
  if (ST.editingTplNew) list.push({ id: '', name: '', content: '', isDefault: false, updatedAt: '', _new: true });
  el('tplList').innerHTML = list.map(tplCardHtml).join('') || '<p class="nohint">등록된 공지사항이 없습니다. ‘+ 새 공지 추가’로 만드세요.</p>';
}
function openTplModal() {
  closeAdminMenu();
  ST.editingTplNew = false;
  renderTplList();
  showModal('tplModal');
}
function tplAction(act, id, card) {
  if (act === 'del') {
    if (!id) { ST.editingTplNew = false; renderTplList(); return; }
    var name = card ? card.querySelector('.tplname').value : '';
    if (!confirm('‘' + (name || '이') + '’ 공지를 삭제할까요?\n이미 보낸 발송기록은 그대로 남습니다.')) return;
    call('apiDeleteTemplate', [id], function (r) {
      ST.templates = r.templates || [];
      bumpWrite();
      renderTplList(); renderList(); updateBulkBar(); cacheNow();
      toast('공지를 삭제했습니다.');
    }, function (r) { toast((r && r.message) || '공지를 삭제하지 못했습니다.', true); });
    return;
  }
  if (act === 'save') {
    var nm = card.querySelector('.tplname').value.trim();
    var ct = card.querySelector('.tplcontent').value.trim();
    var df = card.querySelector('[data-k="tpldef"]').checked;
    if (!nm) { toast('공지 이름을 입력해 주세요.', true); return; }
    if (!ct) { toast('공지 내용을 입력해 주세요.', true); return; }
    call('apiSaveTemplate', [{ id: id || '', name: nm, content: ct, isDefault: df }], function (r) {
      ST.templates = r.templates || [];
      ST.editingTplNew = false;
      bumpWrite();
      renderTplList(); renderList(); updateBulkBar(); cacheNow();
      toast('공지를 저장했습니다.');
    }, function (r) { toast((r && r.message) || '공지를 저장하지 못했습니다.', true); });
  }
}

/* ───────────────────────── 설정 모달 ───────────────────────── */
/* v25 · 💳 결제 방법 안내 — 설정 모달 칸 · 원탭 빠른 칩 */
/** 설정 모달의 💳 결제 방법 안내 칸과 빠른 칩(눌림) · 글자 수 표시를 맞춥니다. */
function syncPayChips() {
  var ta = el('stPayGuide');
  if (!ta) return;
  var text = ta.value;
  var lines = MT.payGuideLines(text);
  var hasLink = MT.payGuideHasLink(text);
  var btns = document.querySelectorAll('#payChips .paychip');
  for (var i = 0; i < btns.length; i++) {
    var label = btns[i].getAttribute('data-paychip');
    var on = (label === MT.PAY_LINK_CHIP) ? hasLink : (lines.indexOf(label) >= 0);
    btns[i].classList.toggle('on', on);
    btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  var cnt = el('stPayCount');
  if (cnt) {
    cnt.textContent = text.length + ' / ' + MT.PAY_GUIDE_MAX + '자';
    cnt.classList.toggle('near', text.length >= MT.PAY_GUIDE_MAX - 20);
  }
}
/** 결제 링크 줄('결제 링크: …')의 URL 부분 시작·끝 위치 — 그 부분을 선택해 바로 붙여넣게 */
function payLinkSelection(value) {
  var lines = String(value || '').split('\n');
  var pos = 0;
  for (var i = 0; i < lines.length; i++) {
    if (MT.isPayLinkLine(lines[i])) {
      var m = lines[i].match(/^(\s*결제\s*링크\s*:?\s*)/);
      var start = pos + (m ? m[1].length : 0);
      return { start: start, end: pos + lines[i].length };
    }
    pos += lines[i].length + 1;
  }
  return null;
}
/** 💳 빠른 칩 클릭 — 고정 칩은 줄 추가/토글 · 결제 링크 칩은 '결제 링크: ' 줄 추가 후 URL 붙여넣기 자리로 포커스 */
function clickPayChip(label) {
  var ta = el('stPayGuide');
  var cur = ta.value;
  if (label === MT.PAY_LINK_CHIP) {
    var added = MT.payGuideAddLink(cur);
    if (added.text.length > MT.PAY_GUIDE_MAX) {
      toast('결제 방법 안내는 ' + MT.PAY_GUIDE_MAX + '자까지 저장할 수 있습니다.', true);
      return;
    }
    if (added.added) ta.value = added.text;
    syncPayChips();
    try {
      ta.focus();
      var sel = payLinkSelection(ta.value);
      if (sel) ta.setSelectionRange(sel.start, sel.end);
    } catch (e) {}
    return;
  }
  var res = MT.togglePayGuideChip(cur, label);
  if (res.text.length > MT.PAY_GUIDE_MAX) {
    toast('결제 방법 안내는 ' + MT.PAY_GUIDE_MAX + '자까지 저장할 수 있습니다.', true);
    return;
  }
  ta.value = res.text;
  syncPayChips();
}
function openSetModal() {
  closeAdminMenu();
  el('stAcademy').value = ST.settings['학원명'] || MT.DEFAULT_ACADEMY;
  el('stDue').value = ST.settings['납부기한문구'] || '';
  el('stGreeting').value = (ST.settings['마무리인사말'] != null) ? ST.settings['마무리인사말'] : MT.DEFAULT_GREETING;
  el('stPayGuide').value = MT.payGuideRaw(ST.settings);   // v25 — 저장된 결제 방법 안내 (기존 '입금계좌' 값)
  el('pinNew').value = ''; el('pinNew2').value = '';
  syncPayChips();
  showModal('setModal');
}
function saveSettings() {
  var guide = MT.normalizePayGuide(el('stPayGuide').value);
  var payload = {
    '학원명': el('stAcademy').value.trim() || MT.DEFAULT_ACADEMY,
    '입금계좌': guide,   // v25 — 💳 결제 방법 안내는 설정 시트의 기존 '입금계좌' 행에 저장 (서버 v14 그대로 · 160자 제한)
    '예금주': '',        // v25 — 예금주 칸 제거
    '납부기한문구': el('stDue').value.trim(),
    '마무리인사말': el('stGreeting').value.trim()
  };
  call('apiSaveSettings', [payload], function (r) {
    ST.settings = r.settings || payload;
    bumpWrite();
    renderList(); cacheNow();
    hideModal('setModal');
    toast('설정을 저장했습니다. 모든 학생 문구에 바로 반영됩니다.');
  }, function (r) { toast((r && r.message) || '설정을 저장하지 못했습니다.', true); });
}
function savePin() {
  var p1 = el('pinNew').value.replace(/[^0-9]/g, '');
  var p2 = el('pinNew2').value.replace(/[^0-9]/g, '');
  if (!/^\d{4}$/.test(p1)) { toast('새 PIN은 숫자 4자리로 정해 주세요.', true); return; }
  if (p1 !== p2) { toast('새 PIN 두 칸이 서로 다릅니다.', true); return; }
  call('apiSetPin', [p1], function () {
    el('pinNew').value = ''; el('pinNew2').value = '';
    toast('PIN을 변경했습니다. 다음부터 새 PIN으로 들어가세요.');
  }, function (r) { toast((r && r.message) || 'PIN을 변경하지 못했습니다.', true); });
}

/* ───────────────────────── 토스트 ───────────────────────── */
var toastTimer = null;
function toast(msg, isErr) {
  var t = el('toast');
  t.textContent = msg;
  t.className = 'toast' + (isErr ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.add('hidden'); }, isErr ? 3600 : 2600);
}

/* ───────────────────────── 이벤트 연결 ───────────────────────── */
function bindEvents() {
  el('lockForm').addEventListener('submit', lockSubmit);
  el('btnLock').addEventListener('click', function () { lockNow(''); });

  // v11 — ⚙️ 관리 팝오버 메뉴: 버튼으로 열고 바깥 클릭·Esc·항목 선택 시 닫힘
  el('btnMenu').addEventListener('click', function (ev) {
    ev.stopPropagation();
    setAdminMenu(el('adminMenu').classList.contains('hidden'));
  });
  el('adminMenu').addEventListener('click', function (ev) {
    if (ev.target.closest ? ev.target.closest('.mi') : null) closeAdminMenu();
  });
  document.addEventListener('click', function (ev) {
    if (el('adminMenu').classList.contains('hidden')) return;
    if (ev.target.closest && (ev.target.closest('#adminMenu') || ev.target.closest('#btnMenu'))) return;
    closeAdminMenu();
  });

  // v20 — 상단 문자 발송 모드 세그먼트: 정규 / ❄️ 특강 / 합산
  el('modeBar').addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-modebtn]') : null;
    if (!b) return;
    setBillMode(b.getAttribute('data-modebtn'));
  });

  el('monthSel').addEventListener('change', function () {
    var m = el('monthSel').value;
    if (m && m !== ST.month) loadMonth(m);
  });
  el('btnNextMonth').addEventListener('click', createNextMonth);
  // v26 — 카드 목록 위 모두 펼치기 / 모두 접기 (지금 보이는 학생 카드만)
  el('btnExpandAll').addEventListener('click', function () { setAllCardsExpanded(true); });
  el('btnCollapseAll').addEventListener('click', function () { setAllCardsExpanded(false); });
  el('btnRoster').addEventListener('click', openRosterModal);
  el('btnBinder').addEventListener('click', openBinderModal);
  el('btnSpecial').addEventListener('click', openSpecialModal);   // v16 — ❄️ 특강 일괄 입력
  el('btnCsv').addEventListener('click', downloadCsv);
  el('btnTpl').addEventListener('click', openTplModal);
  el('btnSet').addEventListener('click', openSetModal);

  el('filters').addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target.closest('[data-f]') : null;
    if (!t) return;
    ST.filter = t.getAttribute('data-f');
    updateFilters(); renderList();
  });

  // v15 — 요약 바의 🔔 리마인드 모드 토글 · v16 — ❄️ 특강 입력 버튼
  el('statsBar').addEventListener('click', function (ev) {
    var sp = ev.target.closest ? ev.target.closest('[data-sbact="special"]') : null;
    if (sp) { openSpecialModal(); return; }
    var b = ev.target.closest ? ev.target.closest('[data-sbact="remind"]') : null;
    if (!b) return;
    setRemind(!ST.remind);
  });

  // v11 — 반(선생님)·학부 필터는 드롭다운 하나로 (기기에 기억)
  el('teacherSel').addEventListener('change', function () {
    ST.teacher = MT.parseTeacherPref(el('teacherSel').value);
    rosterPrefsSave();
    ST.selected = {}; ST.bulkIds = {};
    updateFilters(); renderList(); updateBulkBar();
  });
  el('schoolSel').addEventListener('change', function () {
    ST.school = MT.parseSchoolPref(el('schoolSel').value);
    rosterPrefsSave();
    ST.selected = {}; ST.bulkIds = {};
    updateFilters(); renderList(); updateBulkBar();
  });

  // v6/v11 — 정렬 기준 드롭다운(🎓 학년순 / 가나다순) · ↑/↓ 전환 (기기에 기억)
  el('sortSel').addEventListener('change', function () {
    var s = el('sortSel').value;
    if ((s === 'grade' || s === 'name') && ST.sort !== s) { ST.sort = s; sortPrefsSave(); updateSortBar(); renderList(); }
  });
  el('sortDir').addEventListener('click', function () {
    ST.dir = (ST.dir === 'desc') ? 'asc' : 'desc';
    sortPrefsSave(); updateSortBar(); renderList();
  });

  // v9 — 👥 명단 관리 모달: 탭 · 검색 · 제외 · 다시 넣기 · 직접 추가
  el('rosterQ').addEventListener('input', function () { ST.roster.q = el('rosterQ').value; renderRosterList(); });
  el('rosterModal').addEventListener('click', function (ev) {
    if (ev.target === el('rosterModal')) { hideModal('rosterModal'); return; }
    var cl = ev.target.closest ? ev.target.closest('[data-close]') : null;
    if (cl) { hideModal('rosterModal'); return; }
    var tab = ev.target.closest ? ev.target.closest('[data-rtab]') : null;
    if (tab) { setRosterTab(tab.getAttribute('data-rtab')); return; }
    var fee = ev.target.closest ? ev.target.closest('[data-addfee]') : null;
    if (fee) { ST.addFee = Number(fee.getAttribute('data-addfee')) || MT.IMPORT_FEE_DEFAULT; renderAddFeeChips(); return; }
    if (ev.target.closest && ev.target.closest('#addDirect')) { addDirectStudent(); return; }
    var act = ev.target.closest ? ev.target.closest('[data-ract]') : null;
    if (act) {
      var a = act.getAttribute('data-ract'), nm = act.getAttribute('data-name');
      if (a === 'remove') removeStudent(nm);
      else if (a === 'restore') restoreStudent(nm);
    }
  });
  el('rosterModal').addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && (ev.target === el('addName') || ev.target === el('addPhone'))) { ev.preventDefault(); addDirectStudent(); }
  });

  // v10 — 📒 바인더 관리 모달: 검색 · 체크박스 토글 · 적용 및 저장
  el('binderQ').addEventListener('input', function () { ST.binder.q = el('binderQ').value; renderBinderList(); });
  el('binderList').addEventListener('change', function (ev) {
    var t = ev.target;
    if (!t || !t.getAttribute || !t.getAttribute('data-bchk')) return;
    var name = t.getAttribute('data-bchk');
    ST.binder.sel[name] = t.checked ? MT.BINDER_AMOUNT : 0;
    paintBinderRow(name);
    updateBinderFoot();
  });
  el('binderSave').addEventListener('click', saveBinders);
  el('binderModal').addEventListener('click', function (ev) {
    if (ev.target === el('binderModal')) { if (!ST.binder.busy) hideModal('binderModal'); return; }
    var cl = ev.target.closest ? ev.target.closest('[data-close]') : null;
    if (cl && !ST.binder.busy) hideModal('binderModal');
  });

  // v16 — ❄️ 특강 일괄 입력 모달: 검색 · 전체 일괄 회차 · 학생별 회차/금액/± · 저장하기 / v17 — 필터 칩 · 직접 입력 펼침
  el('specialQ').addEventListener('input', function () { ST.special.q = el('specialQ').value; renderSpecialList(); });
  el('specialBulk').addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-spbulk]') : null;
    if (!b) return;
    applySpecialBulk(Number(b.getAttribute('data-spbulk')));
  });
  el('specialFilters').addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-spf]') : null;
    if (!b) return;
    var grp = b.getAttribute('data-spf'), val = b.getAttribute('data-spfval') || '';
    if (grp === 'teacher') ST.special.teacher = MT.parseTeacherPref(val);
    else if (grp === 'school') ST.special.school = MT.parseSchoolPref(val);
    else if (grp === 'view') ST.special.view = MT.parseSpecialView(val);
    else return;
    renderSpecialList();
  });
  el('specialList').addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-spact]') : null;
    if (!b) return;
    var act = b.getAttribute('data-spact'), sname = b.getAttribute('data-name');
    if (act === 'step') { specialStep(sname, Number(b.getAttribute('data-d'))); return; }
    if (act === 'direct') { specialToggleDirect(sname); return; }
    if (act === 'direct-close') { ST.special.direct[sname] = false; paintSpecialRow(sname); return; }
  });
  el('specialList').addEventListener('input', function (ev) {
    var t = ev.target;
    if (!t || !t.getAttribute) return;
    if (t.hasAttribute('data-spsess')) {
      var d = MT.digits(t.value);
      if (t.value !== d) t.value = d;
      specialSetSessions(t.getAttribute('data-spsess'), d);
      return;
    }
    if (t.hasAttribute('data-spamtin')) {
      var d2 = MT.digits(t.value);
      if (t.value !== d2) t.value = d2;
      specialSetAmount(t.getAttribute('data-spamtin'), d2);
    }
  });
  el('specialSave').addEventListener('click', saveSpecials);
  // v19 — ❄️ 진도앱 특강 횟수 불러오기: 기간 칩 · 불러오기 · 체크 · 특강 금액 반영
  el('progRange').addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-progrange]') : null;
    if (!b || ST.special.progLoading || ST.special.progBusy) return;
    var rg = MT.parseProgressRange(b.getAttribute('data-progrange'));
    if (rg === ST.special.range && ST.special.prog) return;
    ST.special.range = rg;
    ST.special.prog = null;
    ST.special.progSel = {};
    ST.special.progSeq = (ST.special.progSeq || 0) + 1;   // 진행 중인 이전 기간 응답 무시
    renderProgRange(); renderProgResult();
  });
  el('progLoad').addEventListener('click', loadProgressSpecials);
  el('progResult').addEventListener('change', function (ev) {
    var t = ev.target;
    if (!t || !t.getAttribute || !t.hasAttribute('data-progchk')) return;
    var pnm = t.getAttribute('data-progchk');
    var prow = specialProgRows().filter(function (r) { return r.student === pnm; })[0];
    if (!prow || !prow.inMonthSheet || prow.excluded) { renderProgResult(); return; }   // v22 — 청구 제외는 체크 불가
    if (t.checked) ST.special.progSel[pnm] = true; else delete ST.special.progSel[pnm];
    renderProgResult();
  });
  el('progResult').addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-progact="apply"]') : null;
    if (!b) return;
    applyProgressSpecials();
  });
  el('specialModal').addEventListener('click', function (ev) {
    if (ev.target === el('specialModal')) { if (!ST.special.busy && !ST.special.progBusy) hideModal('specialModal'); return; }
    var cl = ev.target.closest ? ev.target.closest('[data-close]') : null;
    if (cl && !ST.special.busy && !ST.special.progBusy) hideModal('specialModal');
  });

  // v7 — 진도관리앱에서 불러오기: 체크·단가 칩·전체 선택·추가
  el('impAll').addEventListener('click', impToggleAll);
  el('impAdd').addEventListener('click', addImportedStudents);
  el('impList').addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target.closest('[data-imp="fee"]') : null;
    if (!t) return;
    var name = t.getAttribute('data-name');
    ST.imp.fee[name] = Number(t.getAttribute('data-v')) || MT.IMPORT_FEE_DEFAULT;
    var row = t.closest('.improw');
    if (row) {
      var chips = row.querySelectorAll('.impchip');
      for (var i = 0; i < chips.length; i++) {
        var on = chips[i] === t;
        chips[i].classList.toggle('on', on);
        chips[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }
    updateImpFoot();
  });
  el('impList').addEventListener('change', function (ev) {
    var t = ev.target;
    if (!t || !t.getAttribute || t.getAttribute('data-imp') !== 'chk') return;
    var name = t.getAttribute('data-name');
    ST.imp.sel[name] = !!t.checked;
    var row = t.closest('.improw');
    if (row) row.classList.toggle('on', !!t.checked);
    updateImpFoot();
  });

  var qTimer = null;
  el('q').addEventListener('input', function () {
    var v = el('q').value;
    clearTimeout(qTimer);
    qTimer = setTimeout(function () { ST.q = v; renderList(); }, 120);
  });

  el('bulkTpl').addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target.closest('[data-bulk]') : null;
    if (!t || ST.bulkBusy) return;
    var id = t.getAttribute('data-bulk');
    if (ST.bulkIds[id]) delete ST.bulkIds[id]; else ST.bulkIds[id] = true;
    updateBulkBar();
  });
  el('bulkApply').addEventListener('click', bulkNoticeApply);
  // v12 — ‘전체 선택’ 은 지금 목록에 보이는 학생 모두를 체크, ‘선택 해제’ 는 선택·공지 고르기를 모두 비움
  el('bulkAll').addEventListener('click', function () {
    if (ST.bulkBusy) return;
    bulkListNames().forEach(function (n) { ST.selected[n] = true; });
    renderList(); updateBulkBar();
  });
  el('bulkClear').addEventListener('click', function () {
    if (ST.bulkBusy) return;
    ST.selected = {}; ST.bulkIds = {}; renderList(); updateBulkBar();
  });

  el('list').addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!t) {
      // v26 — 접힌 카드 헤더(이름·금액·상태 배지·화살표)를 누르면 그 카드만 펼치기 ↔ 접기 (체크박스 칸은 제외)
      var hd = ev.target.closest ? ev.target.closest('.card .chead') : null;
      if (hd && !(ev.target.closest && ev.target.closest('.cbx'))) {
        var hc = hd.closest('.card');
        if (hc) toggleCardExpand(hc.getAttribute('data-name'));
      }
      return;
    }
    var act = t.getAttribute('data-act');
    var name = t.getAttribute('data-name');
    if (act === 'cardtoggle') { toggleCardExpand(name); return; }   // v26 — 펼침 화살표(▸ / ▾)
    if (act === 'histall') {   // v27 — 보낸 기록 최근 3건 ↔ 전체 보기
      if (ST.histAll[name]) delete ST.histAll[name]; else ST.histAll[name] = true;
      paintSendHist(name);
      return;
    }
    if (act === 'histbody') {   // v27 — 보낸 기록 항목의 문자 전체 본문 펼치기 ↔ 접기
      var hkey = t.getAttribute('data-key');
      if (ST.histBody[hkey]) delete ST.histBody[hkey]; else ST.histBody[hkey] = true;
      paintSendHist(name);
      return;
    }
    if (act === 'aedit-open') {
      ST.editName = (ST.editName === name) ? '' : name;
      if (ST.editName) syncAmountPanel(name);
      paintCard(name);
      if (ST.editName) {
        try { var afi = cardEl(name).querySelector('[data-ak="fee"]'); afi.focus(); afi.select(); } catch (e) {}
      }
      return;
    }
    if (act === 'aedit-cancel') { ST.editName = ''; paintCard(name); return; }
    if (act === 'aedit-set') {
      var acard = cardEl(name);
      if (!acard) return;
      var afield = t.getAttribute('data-field');
      var ainp = acard.querySelector('[data-ak="' + afield + '"]');
      if (ainp) ainp.value = t.getAttribute('data-v');
      if (afield === 'special') syncCardSessionsFromAmount(name);   // v16 — 특강 회차 칩 → 회차 칸 맞춤
      updateAmountPanel(name);
      return;
    }
    if (act === 'aedit-sess-step') {   // v16 — 특강 회차 ± → 금액 = 회차 × 50,000원
      var scard2 = cardEl(name);
      if (!scard2) return;
      var spInp = scard2.querySelector('[data-ak="special"]');
      var curSess = MT.specialSessions(MT.amountInt(spInp ? spInp.value : 0)) || 0;
      applyCardSessions(name, curSess + Number(t.getAttribute('data-d') || 0));
      updateAmountPanel(name);
      return;
    }
    if (act === 'aedit-save') {
      var scard = cardEl(name);
      if (!scard) return;
      saveAmounts(name, readAmountPanel(scard));
      return;
    }
    if (act === 'pv') {
      var pv = t.closest('.preview');
      var open = pv.classList.toggle('open');
      t.textContent = open ? '접기 ▴' : '펼치기 ▾';
      fitPvInput(pv.querySelector('[data-pvtext]'));
      return;
    }
    if (act === 'pvreset') {   // v18 — 직접 수정본을 지우고 최신 자동 문구로 복원
      delete ST.customText[customSingleKey(name)];
      paintCard(name);
      toast(name + ' 학생 문자를 원래 자동 문구로 되돌렸습니다.');
      return;
    }
    if (act === 'tpl') { toggleTemplate(name, t.getAttribute('data-id')); return; }
    if (act === 'copy') {
      var s = studentByName(name);
      if (s) copyText(cardMsgFor(name), '문자 문구를 복사했습니다. 문자·카톡에 붙여넣어 보내세요.');
      return;
    }
    if (act === 'toggle') {   // v23 — 모드별 발송완료 토글 · v27 — 미발송→보냄으로 켤 때 보낸 기록 1행 저장
      var wasSent = sentInfoOf(name).sent;
      toggleSentCurrent(name);
      if (!wasSent) recordSendHistory(name, { note: '보냄 체크' });
      return;
    }
    if (act === 'paid') { togglePaid(name); return; }   // v15 — 💰 입금완료 토글
    if (act === 'inctoggle') { toggleIncludeSpecial(name); return; }   // v21 — 학생별 ❄️ 특강 포함 토글 (정규 모드)
    if (act === 'spkind') { toggleSpecialKind(name, t.getAttribute('data-kind')); return; }   // v22 — 3버튼 세그먼트 (1월 · 2월 · 통합)
    if (act === 'bothcancel') { cancelBothPaid(name); return; }   // v22 — 통합 완납 취소
    if (act === 'sms') {
      var phone = phoneOf(name);
      if (!MT.digits(phone)) { ev.preventDefault(); toast('연락처를 먼저 입력해 주세요.', true); return; }
      // v13/v20 — 같은 번호로 묶인 형제·자매가 있으면 바로 보내지 않고 선택 모달(따로/함께)을 띄웁니다 (특강 모드는 특강 > 0 인 형제만)
      if (MT.siblingOthersForMode(name, ST.students, ST.contacts, ST.billMode).length) {
        ev.preventDefault();
        openSibModal(name);
        return;
      }
      // 문자 앱이 본문을 일부 잘라 열어도 전체 문구를 붙여넣을 수 있게 클립보드에 조용히 백업 (실패는 무시 · sms: 이동을 막지 않음)
      // v18 — 직접 수정본이 있으면 수정본 그대로 (링크 href 도 수정본으로 갱신돼 있음)
      var sSms = studentByName(name);
      if (sSms) smsClipboardBackup(cardMsgFor(name));
      // v10 — 문자 보내기를 누르면 자동으로 '보냄' 체크 (아직 미발송인 경우만 · 이미 보냈으면 다시 저장하지 않음)
      // v23 — 지금 모드에 맞게 기록 (정규=발송기록 · 특강=특강발송 · 합산=둘 다)
      if (!sentInfoOf(name).sent) markSentCurrent(name);
      recordSendHistory(name, { note: 'sms 열기' });   // v27 — 보낸 기록 1행 (다시 보내기도 기록 · 30초 중복 방어)
      return;                             // 링크 기본 동작으로 문자 앱(번호+문구 채움)이 열립니다
    }
    if (act === 'savephone') { savePhone(name); return; }
    // v14 — 메모 빠른 칩: 누르면 메모에 넣기/빼기 + apiSetSendLog 즉시 저장 · ‘+ 칩 관리’ 는 관리 모달
    if (act === 'memochip') { toggleMemoChip(name, t.getAttribute('data-chip')); return; }
    if (act === 'memochip-manage') { openChipModal(); return; }
  });

  el('list').addEventListener('change', function (ev) {
    var t = ev.target;
    if (t && t.getAttribute && t.getAttribute('data-act') === 'sel') {
      var name = t.getAttribute('data-name');
      if (t.checked) ST.selected[name] = true; else delete ST.selected[name];
      updateBulkBar();
    }
  });

  el('list').addEventListener('input', function (ev) {
    var t = ev.target;
    if (!t || !t.classList) return;
    if (t.classList.contains('anum')) {
      var d = MT.digits(t.value);
      if (t.value !== d) t.value = d;
      var anm = t.getAttribute('data-name');
      var ak = t.getAttribute('data-ak');
      if (ak === 'sessions') applyCardSessions(anm, d === '' ? 0 : Number(d));       // v16 — 회차 입력 → 금액 자동
      else if (ak === 'special') syncCardSessionsFromAmount(anm);                    // v16 — 금액 직접 입력 → 회차 역산
      updateAmountPanel(anm);
      return;
    }
    if (t.hasAttribute && t.hasAttribute('data-pvtext')) {   // v18 — 미리보기 직접 수정 (세션 메모리 · 서버 저장 안 함)
      var pvm = t.getAttribute('data-name');
      if (!studentByName(pvm)) return;
      customSet(customSingleKey(pvm), t.value, cardAutoMsg(pvm));
      syncCardPreview(pvm);
      return;
    }
    if (!t.classList.contains('memo')) return;
    var name = t.getAttribute('data-name');
    var val = t.value;
    ensureProvisionalLog(name);
    ST.logMap[name].memo = val;
    paintCard(name);
    clearTimeout(memoTimers[name]);
    memoTimers[name] = setTimeout(function () {
      saveLog(name, { memo: ST.logMap[name] ? ST.logMap[name].memo : val });
    }, 600);
  });

  el('list').addEventListener('focusin', function (ev) {   // v18 — 미리보기를 누르면 펼쳐서 전문을 편하게 수정
    var t = ev.target;
    if (!t || !t.hasAttribute || !t.hasAttribute('data-pvtext')) return;
    var pv = t.closest('.preview');
    if (!pv || pv.classList.contains('open')) return;
    pv.classList.add('open');
    var more = pv.querySelector('.pvmore');
    if (more) more.textContent = '접기 ▴';
    fitPvInput(t);
  });

  el('list').addEventListener('keydown', function (ev) {
    var t = ev.target;
    if (ev.key === 'Enter' && t && t.classList && t.classList.contains('phone')) {
      ev.preventDefault();
      savePhone(t.getAttribute('data-name'));
      return;
    }
    if (t && t.classList && t.classList.contains('anum')) {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        var an = t.getAttribute('data-name');
        var ac = cardEl(an);
        if (ac) saveAmounts(an, readAmountPanel(ac));
      } else if (ev.key === 'Escape') {
        var an2 = t.getAttribute('data-name');
        ST.editName = '';
        paintCard(an2);
      }
    }
  });

  // v14 — 📝 메모 빠른 칩 관리 모달: 추가(Enter 포함) · 삭제 · 기본값 복원
  el('chipAdd').addEventListener('click', addMemoChip);
  el('chipReset').addEventListener('click', resetMemoChips);
  el('chipNew').addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') { ev.preventDefault(); addMemoChip(); }
  });
  el('chipList').addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-chipact="del"]') : null;
    if (b) removeMemoChip(b.getAttribute('data-chip'));
  });

  // 모달 공통: 닫기 버튼 · 바깥 클릭 · Esc
  ['tplModal', 'setModal', 'sibModal', 'chipModal'].forEach(function (id) {
    el(id).addEventListener('click', function (ev) {
      if (ev.target === el(id)) { hideModal(id); return; }
      var c = ev.target.closest ? ev.target.closest('[data-close]') : null;
      if (c) hideModal(id);
    });
  });
  // v13 — 형제·자매 선택 모달의 두 선택지 (링크 기본 동작으로 sms: 앱이 열림)
  el('sibSingleGo').addEventListener('click', sibSendSingle);
  el('sibGroupGo').addEventListener('click', sibSendGroup);
  // v18 — 형제 모달 미리보기 textarea 직접 수정 (단독 · 합본) · ↺ 원래 문구로
  el('sibModal').addEventListener('input', function (ev) {
    var t = ev.target;
    if (!t || !t.id) return;
    if (t.id === 'sibSinglePv') {
      var nm = ST.sib.name || '';
      if (!nm) return;
      customSet(customSingleKey(nm), t.value, sibSingleAutoMsg(nm));
      refreshSibPreview('single');
    } else if (t.id === 'sibGroupPv') {
      var names = ST.sib.names || [];
      if (!names.length) return;
      customSet(customGroupKey(names), t.value, sibGroupAutoMsg(names));
      refreshSibPreview('group');
    }
  });
  el('sibModal').addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-sibreset]') : null;
    if (!b) return;
    var kind = b.getAttribute('data-sibreset');
    if (kind === 'single') {
      var nm2 = ST.sib.name || '';
      if (!nm2) return;
      delete ST.customText[customSingleKey(nm2)];
      el('sibSinglePv').value = sibSingleAutoMsg(nm2);
      refreshSibPreview('single');
    } else if (kind === 'group') {
      var names2 = ST.sib.names || [];
      if (!names2.length) return;
      delete ST.customText[customGroupKey(names2)];
      el('sibGroupPv').value = sibGroupAutoMsg(names2);
      refreshSibPreview('group');
    }
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      if (el('adminMenu') && !el('adminMenu').classList.contains('hidden')) closeAdminMenu();
      if (!el('tplModal').classList.contains('hidden')) hideModal('tplModal');
      if (!el('setModal').classList.contains('hidden')) hideModal('setModal');
      if (!el('sibModal').classList.contains('hidden')) hideModal('sibModal');
      if (!el('rosterModal').classList.contains('hidden')) hideModal('rosterModal');
      if (!el('binderModal').classList.contains('hidden') && !ST.binder.busy) hideModal('binderModal');
      if (!el('specialModal').classList.contains('hidden') && !ST.special.busy && !ST.special.progBusy) hideModal('specialModal');
      if (!el('chipModal').classList.contains('hidden')) hideModal('chipModal');
    }
  });

  el('tplNew').addEventListener('click', function () {
    ST.editingTplNew = true;
    renderTplList();
    var card = el('tplList').querySelector('.tplcard[data-id=""]');
    if (card) { try { card.querySelector('.tplname').focus(); } catch (e) {} }
  });
  el('tplList').addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-tplact]') : null;
    if (!b) return;
    tplAction(b.getAttribute('data-tplact'), b.getAttribute('data-id'), b.closest('.tplcard'));
  });
  el('setSave').addEventListener('click', saveSettings);
  // v25 · 💳 결제 방법 안내 — 글자 수·칩 상태 갱신 · 원탭 빠른 칩
  el('stPayGuide').addEventListener('input', syncPayChips);
  el('payChips').addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-paychip]') : null;
    if (!b) return;
    clickPayChip(b.getAttribute('data-paychip'));
  });
  el('pinSave').addEventListener('click', savePin);

  // v8 — PWA 자동 업데이트: 등록 직후·앱을 다시 열 때(visibilitychange)마다 새 버전 확인 → 새 SW 가 제어하면 1회 새로고침
  var startSW = function () { setupServiceWorkerUpdate(); };
  if (document.readyState === 'complete') startSW(); else window.addEventListener('load', startSW);
}

/* ───────────────────────── v8 · PWA 자동 업데이트 ───────────────────────── */
/** 서비스 워커를 updateViaCache:'none' 으로 등록하고, 등록 직후와 앱을 다시 열 때마다 reg.update() 로 새 버전을 확인합니다.
 *  새 서비스 워커가 제어권을 잡으면(controllerchange) — 최초 설치가 아닌 '업데이트'일 때만 — 화면을 한 번 새로고침해 최신 버전을 바로 띄웁니다. */
function setupServiceWorkerUpdate() {
  if (!('serviceWorker' in navigator)) return;
  var sw = navigator.serviceWorker;
  var hadController = !!sw.controller;   // 이미 이전 서비스 워커가 제어 중이었는지 (최초 설치와 업데이트 구분)
  var reloading = false;                 // 무한 새로고침 방지
  sw.addEventListener('controllerchange', function () {
    if (!hadController) { hadController = true; return; }   // 최초 설치: 새로고침 없이, 이제부터 업데이트 대상
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });
  var reg = null;
  var checkUpdate = function () {
    if (!reg) return;
    try { var p = reg.update(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  };
  try {
    sw.register('sw.js', { updateViaCache: 'none' }).then(function (r) {
      reg = r;
      checkUpdate();   // 등록 직후 새 버전 확인
    }).catch(function () {});
  } catch (e) {}
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') checkUpdate();   // 앱을 다시 열 때마다 새 버전 확인
  });
  window.addEventListener('online', checkUpdate);
}

/* ───────────────────────── 시작 ───────────────────────── */
function applyVersion() {
  var v = (typeof MT !== 'undefined' && MT.APPVER) ? MT.APPVER : '';
  if (el('hdrVer')) el('hdrVer').textContent = v;
  if (el('lockVer')) el('lockVer').textContent = v;
}
function boot() {
  applyVersion();
  sortPrefsLoad();
  rosterPrefsLoad();
  memoChipsLoad();   // v14 — 빠른 메모 칩 목록 (localStorage mjt_memo_chips_v1)
  includeLoad();     // v21 — 학생별 ❄️ 특강 포함 토글 상태 (localStorage mjt_include_special_v1)
  bindEvents();
  updateSortBar();
  ST.token = tokGet();
  ST.month = savedMonth();
  if (ST.token) {
    // 저장된 토큰이 있으면 서버 응답을 기다리지 않고 잠금 화면을 바로 숨깁니다 (앱을 열 때마다 PIN 화면이 먼저 뜨지 않게)
    el('lock').classList.add('hidden');
    el('app').classList.remove('hidden');
    var cached = cacheGet(ST.month);
    if (cached) {
      // Stale-While-Revalidate — 마지막 캐시로 즉시 목록을 그린 뒤(오버레이 없음), 뒤에서 조용히 최신 데이터로 바꿉니다
      applyData(cached);
      showLoading(false);
      setSync('syncing');
      fetchMonth(cached.month, true);
    } else {
      showLoading(true);
      fetchMonth(ST.month, false);
    }
  } else {
    showLock('');
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
