/* 엠앤제이 교육비 문자 — 핵심 순수 함수 (DOM 없이 동작 · tests/scenario_core.js 로 검사) */
(function (root) {
  'use strict';
  var MT = {};

  /** 화면에 표시하는 앱 버전 (서버 Code.gs VERSION 과 별개 — 헤더·잠금 화면 버전 표시용) */
  MT.APPVER = 'v27';

  MT.DEFAULT_ACADEMY = '엠앤제이수학학원';

  /* ───── v6 · 즉시 로딩 캐시 (Stale-While-Revalidate) · 동기화 표시 ───── */
  /** 월별 마지막 apiLoad 응답을 localStorage 에 저장하는 키 접두사 — 키 = mjt_cache_v1_{월} */
  MT.CACHE_PREFIX = 'mjt_cache_v1_';
  MT.cacheKey = function (month) { return MT.CACHE_PREFIX + String(month == null ? '' : month); };

  /** 서버 시각 'yyyy-MM-dd HH:mm' → 'HH:MM' (없으면 '') */
  MT.hm = function (serverTime) {
    var m = String(serverTime == null ? '' : serverTime).match(/(\d{1,2}):(\d{2})\s*$/);
    if (!m) return '';
    return (m[1].length < 2 ? '0' : '') + m[1] + ':' + m[2];
  };

  /** 헤더의 작은 동기화 표시 글자: 'syncing' → '동기화 중…' · 'done' → '동기화 HH:MM' · 'error' → '동기화 실패' */
  MT.syncLabel = function (state, serverTime) {
    if (state === 'syncing') return '동기화 중…';
    if (state === 'done') { var t = MT.hm(serverTime); return t ? ('동기화 ' + t) : '동기화됨'; }
    if (state === 'error') return '동기화 실패';
    return '';
  };

  /* ───── v6 · 명단 정렬 (학년순 중·고등 구분 / 가나다순) ───── */
  MT.SORT_KEY = 'mjt_sort_v1';
  MT.SORT_TITLES = { high: '🏫 고등부', middle: '🎒 중등부', other: '📌 기타' };

  /** 저장된 정렬 설정 JSON → { sort: 'grade' | 'name', dir: 'asc' | 'desc' } (기본: 학년순 · 오름) */
  MT.parseSortPrefs = function (raw) {
    var o = null;
    try { o = (typeof raw === 'string') ? JSON.parse(raw) : raw; } catch (e) { o = null; }
    return {
      sort: (o && o.sort === 'name') ? 'name' : 'grade',
      dir: (o && o.dir === 'desc') ? 'desc' : 'asc'
    };
  };

  /** 학년 표기 정리: '고1 ' · '고1학년' → '고1' */
  MT.gradeLabel = function (g) {
    return String(g == null ? '' : g).replace(/\s+/g, '').replace(/학년$/, '');
  };

  /** 학년 → 학교급 'high'(고1~3) | 'middle'(중1~3) | ''(미분류) */
  MT.gradeSchool = function (g) {
    var s = MT.gradeLabel(g);
    var m = s.match(/(\d)/);
    var n = m ? Number(m[1]) : 0;
    if (n < 1 || n > 3) return '';
    if (s.indexOf('고') >= 0) return 'high';
    if (s.indexOf('중') >= 0) return 'middle';
    return '';
  };

  /** 학년 정렬 키 — 중1=1 · 중2=2 · 중3=3 · 고1=4 · 고2=5 · 고3=6 · 미분류=99 */
  MT.gradeSortKey = function (g) {
    var sc = MT.gradeSchool(g);
    if (!sc) return 99;
    return Number(MT.gradeLabel(g).match(/(\d)/)[1]) + (sc === 'high' ? 3 : 0);
  };

  /**
   * 학생 목록을 정렬·구분합니다 (v6).
   *   opts = { sort: 'grade' | 'name', dir: 'asc' | 'desc' }
   *   반환: [{ key: 'high' | 'middle' | 'other' | '', title: '🏫 고등부', count: N, students: [...] }]
   *   · 학년순: 언제나 고등부 → 중등부 → 기타(학년 미분류) 순서의 섹션.
   *       asc(기본) = 고1→고2→고3 · 중1→중2→중3 / desc = 고3→고2→고1 · 중3→중2→중1.
   *       같은 학년 안은 언제나 이름 가나다순(ㄱ→ㅎ).
   *   · 가나다순: 섹션 없이(key '') 한 목록 — asc = ㄱ→ㅎ / desc = ㅎ→ㄱ.
   */
  MT.groupStudents = function (students, opts) {
    opts = opts || {};
    var dir = opts.dir === 'desc' ? 'desc' : 'asc';
    function cmpName(a, b) { return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0); }
    if (opts.sort !== 'grade') {
      var arr = (students || []).slice().sort(function (a, b) {
        var c = cmpName(a, b);
        return dir === 'desc' ? -c : c;
      });
      return [{ key: '', title: '', count: arr.length, students: arr }];
    }
    var buckets = { high: [], middle: [], other: [] };
    (students || []).forEach(function (s) {
      var sc = MT.gradeSchool(s && s.grade);
      if (sc === 'high' || sc === 'middle') buckets[sc].push(s); else buckets.other.push(s);
    });
    var out = [];
    ['high', 'middle', 'other'].forEach(function (key) {
      var list = buckets[key];
      if (!list.length) return;
      list.sort(function (a, b) {
        if (key !== 'other') {
          var ka = MT.gradeSortKey(a.grade), kb = MT.gradeSortKey(b.grade);
          if (ka !== kb) return dir === 'desc' ? (kb - ka) : (ka - kb);
        }
        return cmpName(a, b);   // 같은 학년 안(그리고 기타)은 이름 가나다순
      });
      out.push({ key: key, title: MT.SORT_TITLES[key], count: list.length, students: list });
    });
    return out;
  };

  /** 금액 수정 패널의 교육비·바인더 프리셋 (원) */
  MT.FEE_PRESETS = [400000, 480000, 500000, 530000];
  MT.BINDER_PRESETS = [0, 5000];

  /* ───── v9 · 선생님(반)·학부 필터 · 명단 관리 ───── */
  /** 상단 필터 기억 키 (localStorage) */
  MT.TEACHER_KEY = 'mjt_teacher_v1';
  MT.SCHOOL_KEY = 'mjt_school_v1';
  /** 선생님 반 필터 칩 — key '' 는 전체 */
  MT.TEACHER_FILTERS = [{ key: '', label: '전체' }, { key: '정현', label: '정현 반' }, { key: '민지애', label: '민지애 반' }];
  /** 학부 필터 칩 — key '' 는 전체 */
  MT.SCHOOL_FILTERS = [{ key: '', label: '전체' }, { key: 'high', label: '🏫 고등부' }, { key: 'middle', label: '🎒 중등부' }];
  MT.SCHOOL_LABELS = { high: '🏫 고등부', middle: '🎒 중등부' };
  /** 명단 관리 모달의 ‘다시 넣기’ 기본 단가 — 추가와 같은 50만원 */
  MT.RESTORE_FEE_DEFAULT = 500000;

  /** 저장된 선생님 필터 값 정리: '' (전체) | '정현' | '민지애' */
  MT.parseTeacherPref = function (raw) {
    var s = String(raw == null ? '' : raw).trim();
    return (s === '정현' || s === '민지애') ? s : '';
  };
  /** 저장된 학부 필터 값 정리: '' (전체) | 'high' | 'middle' */
  MT.parseSchoolPref = function (raw) {
    var s = String(raw == null ? '' : raw).trim();
    return (s === 'high' || s === 'middle') ? s : '';
  };
  /** 학생의 선생님(반) 표기 정리 — ' 정현 ' → '정현' */
  MT.teacherLabel = function (t) { return String(t == null ? '' : t).trim(); };
  /** 학생이 선생님 필터·학부 필터에 맞는지 (두 필터를 함께 적용) */
  MT.matchesRoster = function (s, teacher, school) {
    s = s || {};
    var t = MT.parseTeacherPref(teacher), sc = MT.parseSchoolPref(school);
    if (t && MT.teacherLabel(s.teacher) !== t) return false;
    if (sc && MT.gradeSchool(s.grade) !== sc) return false;
    return true;
  };
  /** 선생님 필터·학부 필터를 함께 적용한 학생 목록 (순서 유지) */
  MT.filterRoster = function (students, teacher, school) {
    var t = MT.parseTeacherPref(teacher), sc = MT.parseSchoolPref(school);
    if (!t && !sc) return (students || []).slice();
    return (students || []).filter(function (s) { return MT.matchesRoster(s, t, sc); });
  };
  /** 선생님 필터 칩 건수 — 학부 필터가 걸려 있으면 그 안에서 센다 → { '': 전체, '정현': N, '민지애': N } */
  MT.teacherCounts = function (students, school) {
    var base = MT.filterRoster(students, '', school);
    var out = { '': base.length, '정현': 0, '민지애': 0 };
    base.forEach(function (s) {
      var t = MT.teacherLabel(s && s.teacher);
      if (t === '정현' || t === '민지애') out[t]++;
    });
    return out;
  };
  /** 학부 필터 칩 건수 — 선생님 필터가 걸려 있으면 그 안에서 센다 → { '': 전체, high: N, middle: N } */
  MT.schoolCounts = function (students, teacher) {
    var base = MT.filterRoster(students, teacher, '');
    var out = { '': base.length, high: 0, middle: 0 };
    base.forEach(function (s) {
      var sc = MT.gradeSchool(s && s.grade);
      if (sc === 'high' || sc === 'middle') out[sc]++;
    });
    return out;
  };
  /** 현재 필터 범위 설명: '정현 반 · 🏫 고등부' (둘 다 전체면 '') */
  MT.rosterScopeLabel = function (teacher, school) {
    var out = [];
    var t = MT.parseTeacherPref(teacher), sc = MT.parseSchoolPref(school);
    if (t) out.push(t + ' 반');
    if (sc) out.push(MT.SCHOOL_LABELS[sc]);
    return out.join(' · ');
  };
  /** 이 달 명단에서 빠진 ‘다시 넣기’ 후보: 연락처 탭에는 있지만 현재 월 명단(allStudents)에 없는 학생 */
  MT.restoreCandidates = function (contacts, allStudents) {
    var cur = {};
    (allStudents || []).forEach(function (s) { if (s && s.name) cur[s.name] = true; });
    var out = [], seen = {};
    (contacts || []).forEach(function (c) {
      if (!c || !c.name) return;
      var n = String(c.name).trim();
      if (!n || cur[n] || seen[n]) return;
      seen[n] = true;
      out.push({ name: n, phone: String(c.phone == null ? '' : c.phone).trim(), note: String(c.note == null ? '' : c.note).trim() });
    });
    return out;
  };
  /** 직접 추가 요청 items → [{ name, tuition, binder:0, phone? }] · 이름이 비면 null · 연락처 있으면 phone 포함 */
  MT.directAddItem = function (name, fee, phone) {
    var n = String(name == null ? '' : name).trim();
    if (!n) return null;
    var it = { name: n, tuition: MT.amountInt(fee), binder: 0 };
    var p = String(phone == null ? '' : phone).trim();
    if (p) it.phone = p;
    return it;
  };

  /* ───── v10 · '연락처 없음' 필터 · 📒 바인더 일괄 관리 ───── */
  /** 바인더 일괄 체크 금액 (5,000원) */
  MT.BINDER_AMOUNT = 5000;
  /** 상태 필터 칩 목록 (v10 — '연락처 없음' 추가) */
  MT.STATUS_FILTERS = ['전체', '미발송', '보냄', '미납 있음', '연락처 없음'];
  /** v11 — 상태 필터 칩에 보이는 짧은 이름 ('미납 있음' → '미납') — 저장·필터 값은 그대로 '미납 있음' */
  MT.filterChipLabel = function (name) { return name === '미납 있음' ? '미납' : String(name == null ? '' : name); };

  /* ───── v12 · 발송/미납 요약 바 · 공지 일괄 변경 ───── */
  /** 발송/미납 요약 바 집계 — 인자로 받은 학생 목록(지금 화면에 보이는 목록) 기준.
   *  → { count: N, total: 총 청구(합계 합), sent: 보냄 N, unsent: 미발송 N, unpaid: 미납 있음 N, unpaidSum: 미납액+바인더 합 } */
  MT.stats = function (students, logMap, mode, include) {
    var md = (mode == null) ? 'combined' : MT.parseBillMode(mode);   // v20 — mode 생략은 기존(합산) 그대로
    var out = { count: 0, total: 0, sent: 0, unsent: 0, unpaid: 0, unpaidSum: 0 };
    (students || []).forEach(function (s) {
      if (!s || !s.name) return;
      out.count++;
      var inc = (md === 'regular') && MT.includeHas(include, s.name);   // v21 — 정규 모드 학생별 특강 포함 반영
      var tot = MT.modeTotalFor(s, md, inc);
      if (isFinite(tot)) out.total += tot;
      if (MT.statusOf(logMap && logMap[s.name]) === '보냄') out.sent++; else out.unsent++;
      if (MT.hasUnpaid(s)) {
        out.unpaid++;
        out.unpaidSum += (Number(s.unpaid) || 0) + (Number(s.binder) || 0);
      }
    });
    return out;
  };

  /** 요약 바 범위 문구: '12월 · 전체 39명' / '12월 · 정현 반 · 🏫 고등부 · 미납 5명 · ‘이민’ 검색'
   *  v15 — remind=true(🔔 리마인드 모드)면 월·범위 뒤에 '🔔 리마인드 모드' 를 붙입니다 */
  MT.statsScope = function (month, scope, filterName, count, query, remind, mode) {
    var parts = [];
    if (month) parts.push(String(month));
    if (scope) parts.push(String(scope));
    if (remind) parts.push('🔔 리마인드 모드');
    if (mode != null) {   // v20 — 특강/합산 모드는 범위 문구에 모드 표시 (정규는 기본값이라 생략)
      var md = MT.parseBillMode(mode);
      if (md === 'special') parts.push('❄️ 특강 모드');
      else if (md === 'combined') parts.push('합산 모드');
    }
    parts.push(String(filterName || '전체') + ' ' + (Number(count) || 0) + '명');
    var q = String(query == null ? '' : query).trim();
    if (q) parts.push('‘' + q + '’ 검색');
    return parts.join(' · ');
  };

  /** 일괄 공지 적용용 선택 공지 id 를 템플릿 순서로 정리 (지금 있는 템플릿만) */
  MT.noticeSelection = function (templates, picked) {
    var set = {};
    MT.parseIds(picked).forEach(function (id) { set[id] = true; });
    var out = [];
    (templates || []).forEach(function (t) { if (t && set[String(t.id)]) out.push(String(t.id)); });
    return out;
  };

  /* ───── v13 · 형제·자매 묶어 보내기 (같은 연락처) ───── */
  /** 형제·자매 그룹: 연락처에서 숫자만 뽑은 번호가 비어 있지 않고, 넘긴 학생 목록(현재 월 활성 명단)에서
   *  같은 번호를 쓰는 학생이 2명 이상인 경우 묶습니다.
   *  → { groups: [{ phone, names }], byName: { 이름: [본인 포함 형제 전원(명단 순서)] } } */
  MT.siblingGroups = function (students, contacts) {
    var phones = MT.contactPhoneMap(contacts);
    var order = [], map = {};
    (students || []).forEach(function (s) {
      if (!s || !s.name) return;
      var name = String(s.name).trim();
      var ph = phones[name] || '';
      if (!ph) return;
      if (!map[ph]) { map[ph] = []; order.push(ph); }
      if (map[ph].indexOf(name) < 0) map[ph].push(name);
    });
    var groups = [], byName = {};
    order.forEach(function (ph) {
      var names = map[ph];
      if (names.length < 2) return;
      groups.push({ phone: ph, names: names.slice() });
      names.forEach(function (n) { byName[n] = names.slice(); });
    });
    return { groups: groups, byName: byName };
  };

  /** 이 학생과 같은 번호로 묶인 형제·자매 이름 (본인 제외 · 명단 순서). 없으면 [] */
  MT.siblingOthers = function (name, students, contacts) {
    var names = MT.siblingGroups(students, contacts).byName[name];
    if (!names || names.length < 2) return [];
    return names.filter(function (n) { return n !== name; });
  };

  /** 형제·자매 배지 글자: '형제: (다른 형제 이름)' (여러 명이면 '형제: 이름1, 이름2') — 형제 없으면 '' */
  MT.siblingBadge = function (name, students, contacts) {
    var others = MT.siblingOthers(name, students, contacts);
    return others.length ? ('형제: ' + others.join(', ')) : '';
  };
  /** v20 — 모드별 형제·자매 그룹: special 모드는 특강 > 0 인 학생만으로 묶습니다 (정규·합산은 전체) */
  MT.siblingGroupsForMode = function (students, contacts, mode) {
    return MT.siblingGroups(MT.filterBillMode(students, mode), contacts);
  };
  /** v20 — 모드별 같은 연락처 형제·자매 이름 (본인 제외) — special 모드는 특강 > 0 인 형제만 */
  MT.siblingOthersForMode = function (name, students, contacts, mode) {
    var names = MT.siblingGroupsForMode(students, contacts, mode).byName[name];
    if (!names || names.length < 2) return [];
    return names.filter(function (n) { return n !== name; });
  };

  /** 묶인 학생들의 선택 공지 합집합 (중복 제거 · 템플릿 순서) — 모두 비어 있으면 기본 공지 */
  MT.groupNoticeIds = function (names, logMap, templates) {
    var set = {}, any = false;
    (names || []).forEach(function (n) {
      MT.resolveNoticeIds(n, logMap, templates).forEach(function (id) { set[id] = true; any = true; });
    });
    if (!any) MT.defaultNoticeIds(templates).forEach(function (id) { set[id] = true; });
    var out = [];
    (templates || []).forEach(function (t) {
      var id = String(t.id);
      if (set[id] && out.indexOf(id) < 0) out.push(id);
    });
    return out;
  };

  /**
   * 여러 학생 합본 문자 문구 (v13 · v18 학생별 메모를 공지사항 최상단으로).
   *   o = { settings, month, students: [학생...], templates: [선택 공지 템플릿...], memoMap: {학생: 메모} }
   *   형식:
   *     {학생1}, {학생2} 학생의 교육비 및 공지사항입니다.
   *
   *     ▶ {학생1}
   *     교육비: 500,000원
   *     미납: 0원
   *     바인더: 0원
   *
   *     ▶ {학생2}
   *     ...
   *
   *     ---
   *     ✔ 총 합계: 980,000원
   *
   *     ===== 공지사항 =====
   *     ※ {학생1}: {메모1}      ← v18 — 학생별 메모는 공지사항 블록 맨 위(공지 본문보다 위)
   *     ※ {학생2}: {메모2}
   *
   *     (선택 공지 내용)
   *
   *     ▶ 결제 방법: ...      ← v25 — 결제 방법 안내가 있을 때만 (비면 아무 줄도 없음)
   *     납부기한: ...
   *
   *     (마무리 인사말)
   */
  MT.buildGroupMessage = function (o) {
    o = o || {};
    var mode = (o.mode == null) ? 'combined' : MT.parseBillMode(o.mode);   // v20 — regular: 특강 줄·합산 제외 · combined: 기존 합산
    if (mode === 'special') return MT.buildSpecialGroupMessage(o);
    var st = o.settings || {};
    var stus = o.students || [];
    var names = stus.map(function (s) { return String(s && s.name || ''); }).filter(Boolean);
    var lines = [];
    lines.push(names.join(', ') + ' 학생의 교육비 및 공지사항입니다.');
    lines.push('');
    var total = 0;
    stus.forEach(function (stu, i) {
      if (i > 0) lines.push('');
      var inc = (mode === 'regular') && MT.includeHas(o.includeSpecial, stu.name);   // v21 — 정규 모드에서 이 학생만 특강 포함
      var t = MT.modeTotalFor(stu, mode, inc);   // v20 — regular: 교육비+미납+바인더 · combined: 전체(특강 포함) · v21 — regular+포함: 특강 더함
      if (isFinite(t)) total += t;
      lines.push('▶ ' + String(stu.name || ''));
      lines.push('교육비: ' + MT.fmtWon(stu.fee));
      lines.push('미납: ' + MT.fmtWon(stu.unpaid));
      lines.push('바인더: ' + MT.fmtWon(stu.binder));
      var spg = (mode === 'combined' || inc) ? MT.specialGroupLine(stu.special, stu.specialKind) : '';   // v16 — 합산 모드에서 특강 > 0 일 때만 한 줄 · v21 — 정규라도 이 학생 특강 포함이면 · v22 — 청구 구분(1월/2월/통합)
      if (spg) lines.push(spg);
    });
    lines.push('');
    lines.push('---');
    lines.push('✔ 총 합계: ' + MT.fmtWon(total));
    var memoMap = o.memoMap || {};
    var memoLines = [];
    stus.forEach(function (stu) {
      var nm = String(stu && stu.name || '');
      var m = String(memoMap[nm] || '').trim();
      if (nm && m) memoLines.push('※ ' + nm + ': ' + m);
    });
    var contents = [];
    (o.templates || []).forEach(function (t) {
      var c = String(t && t.content != null ? t.content : '').trim();
      if (c) contents.push(c);
    });
    // v18 — 메모는 공지사항 블록의 가장 위(공지 본문보다 위)에. 메모·공지 둘 다 없으면 블록 자체가 없음
    if (memoLines.length || contents.length) {
      lines.push('');
      lines.push('===== 공지사항 =====');
      if (memoLines.length) lines.push(memoLines.join('\n'));
      if (memoLines.length && contents.length) lines.push('');
      if (contents.length) lines.push(contents.join('\n\n'));
    }
    var payLine = MT.payGuideLine(st);   // v25 — 💳 결제 방법 안내가 있을 때만 '▶ 결제 방법: …' (비면 아무 줄도 붙이지 않음)
    var due = String(st['납부기한문구'] || '').trim();
    if (payLine || due) {
      lines.push('');
      if (payLine) lines.push(payLine);
      if (due) lines.push('납부기한: ' + due);
    }
    var greetRaw = st['마무리인사말'];
    if (greetRaw === undefined || greetRaw === null) greetRaw = MT.DEFAULT_GREETING;
    var greeting = String(greetRaw).trim();
    if (greeting) {
      lines.push('');
      lines.push(greeting);
    }
    return lines.join('\n');
  };

  /** ctx = { settings, month, templates, logMap, students, remind? } → names 학생들의 합본 문구 (공지 합집합)
   *  v15 — ctx.remind=true(🔔 리마인드 모드)면 미납 재안내(리마인드) 합본 문구를 돌려줍니다 */
  MT.groupMessageFor = function (names, ctx) {
    ctx = ctx || {};
    var mode = (ctx.mode == null) ? 'combined' : MT.parseBillMode(ctx.mode);   // v20 — mode 생략은 기존 합산 문구 그대로
    var byName = {};
    (ctx.students || []).forEach(function (s) { if (s && s.name) byName[s.name] = s; });
    var list = [];
    var memoMap = {};   // v18 — 학생별 메모(발송기록 memo)를 합본 공지사항 최상단에 모읍니다
    (names || []).forEach(function (n) {
      if (!byName[n]) return;
      list.push(byName[n]);
      var lg = ctx.logMap ? ctx.logMap[n] : null;
      if (lg && lg.memo) memoMap[n] = lg.memo;
    });
    if (mode === 'special') {
      var idsSp = MT.groupNoticeIds(names, ctx.logMap, ctx.templates);
      var selSp = (ctx.templates || []).filter(function (t) { return idsSp.indexOf(String(t.id)) >= 0; });
      return MT.buildSpecialGroupMessage({ settings: ctx.settings, month: ctx.month, students: list, templates: selSp, memoMap: memoMap });
    }
    if (ctx.remind) return MT.buildReminderGroupMessage({ settings: ctx.settings, month: ctx.month, students: list, mode: mode, includeSpecial: ctx.includeSpecial });   // v21 — 특강 포함 맵 전달
    var ids = MT.groupNoticeIds(names, ctx.logMap, ctx.templates);
    var sel = (ctx.templates || []).filter(function (t) { return ids.indexOf(String(t.id)) >= 0; });
    return MT.buildGroupMessage({ settings: ctx.settings, month: ctx.month, students: list, templates: sel, memoMap: memoMap, mode: mode, includeSpecial: ctx.includeSpecial });
  };

  /* ───── v15 · 💰 입금완료 체크 · 🔔 미납자 리마인드 문자 모드 ───── */
  /** 학생의 입금완료 체크 여부 — 서버 apiLoad 의 paid(true/false). 값이 없으면 미입금(false) */
  MT.isPaid = function (s) {
    if (!s) return false;
    var p = s.paid;
    return p === true || p === 'Y' || p === 'y' || p === 'true' || p === 1 || p === '1';
  };
  /** 입금완료 체크가 안 된 학생만 추림 (🔔 리마인드 모드) — 순서 유지 */
  MT.filterNotPaid = function (students) {
    return (students || []).filter(function (s) { return s && s.name && !MT.isPaid(s); });
  };
  /** 입금완료 집계 → { paid: N, notPaid: N } */
  MT.paidCounts = function (students) {
    var out = { paid: 0, notPaid: 0 };
    (students || []).forEach(function (s) {
      if (!s || !s.name) return;
      if (MT.isPaid(s)) out.paid++; else out.notPaid++;
    });
    return out;
  };
  /** 표시용 학원명 — 설정의 학원명에서 옛 괄호 약어 표기를 뺍니다. 비면 엠앤제이수학학원 */
  MT.academyName = function (settings) {
    var raw = String((settings && settings['학원명'] != null) ? settings['학원명'] : '').trim();
    var cleaned = raw.replace(/\(\s*M\s*&\s*J\s*\)/ig, '').replace(/\s+/g, ' ').trim();
    return cleaned || MT.DEFAULT_ACADEMY;
  };
  /* ───── v25 · 💳 결제 방법 안내 (설정 시트 '발송설정'의 기존 '입금계좌' 칸을 저장 자리로 재사용 · 서버 v14 그대로) ───── */
  /** 결제 방법 안내를 저장하는 설정 키 — v24까지 입금계좌가 쓰던 행을 그대로 씁니다(서버 변경 없음) */
  MT.PAY_GUIDE_KEY = '입금계좌';
  /** 결제 방법 안내 최대 글자 수 (서버 apiSaveSettings 의 160자 제한과 같음) */
  MT.PAY_GUIDE_MAX = 160;
  /** ⚙️ 설정 → 💳 결제 방법 안내 원탭 빠른 칩 (순서 고정) */
  MT.PAY_GUIDE_CHIPS = ['학원 방문 카드결제', '결제선생 모바일 결제', '서울페이 / 제로페이', '계좌이체(별도 문의)'];
  /** 빠른 칩 — 결제 링크 직접 입력 (누르면 '결제 링크: ' 줄을 넣고 사용자가 URL 을 붙여넣게 포커스) */
  MT.PAY_LINK_CHIP = '결제 링크 직접 입력';
  MT.PAY_LINK_PREFIX = '결제 링크: ';
  /** 설정에서 결제 방법 안내 원문 (줄바꿈 \n 으로 통일 · 없으면 '') */
  MT.payGuideRaw = function (settings) {
    if (!settings) return '';
    var v = settings[MT.PAY_GUIDE_KEY];
    return (v == null) ? '' : String(v).replace(/\r\n?/g, '\n');
  };
  /** 결제 링크 줄인지 — '결제 링크' · '결제 링크:' · '결제 링크: https://…' */
  MT.isPayLinkLine = function (line) { return /^\s*결제\s*링크\s*:?/.test(String(line == null ? '' : line)); };
  /** 결제 방법 안내 줄 목록 — 줄마다 앞뒤 공백 제거 · 빈 줄 제거 · URL 이 비어 있는 '결제 링크:' 줄도 제외 */
  MT.payGuideLines = function (settingsOrText) {
    var raw = (settingsOrText && typeof settingsOrText === 'object') ? MT.payGuideRaw(settingsOrText) : String(settingsOrText == null ? '' : settingsOrText);
    raw = raw.replace(/\r\n?/g, '\n');
    var out = [];
    raw.split('\n').forEach(function (l) {
      var t = l.replace(/^\s+|\s+$/g, '');
      if (!t) return;
      if (/^결제\s*링크\s*:?$/.test(t)) return;   // URL 을 아직 넣지 않은 빈 링크 줄은 문자에 넣지 않음
      out.push(t);
    });
    return out;
  };
  /** 결제 방법 안내를 한 줄 문구로 — 비어 있으면 '' · 여러 줄이면 ' · ' 로 이음 */
  MT.payGuideText = function (settings) { return MT.payGuideLines(settings).join(' · '); };
  /** 문자에 들어가는 줄 — '▶ 결제 방법: …' · 비어 있으면 '' (아무 줄도 붙이지 않음) */
  MT.payGuideLine = function (settings) {
    var t = MT.payGuideText(settings);
    return t ? ('▶ 결제 방법: ' + t) : '';
  };
  /** 저장용 정리 — 빈 줄·빈 링크 줄 제거 · 줄 앞뒤 공백 제거 · 160자 제한 */
  MT.normalizePayGuide = function (text) {
    var out = MT.payGuideLines(text).join('\n');
    return out.length > MT.PAY_GUIDE_MAX ? out.substring(0, MT.PAY_GUIDE_MAX) : out;
  };
  /** 빠른 칩 추가/토글 — 같은 줄이 있으면 빼고 없으면 맨 뒤에 한 줄 추가. 결과 { text, added } */
  MT.togglePayGuideChip = function (text, chip) {
    var c = String(chip == null ? '' : chip).replace(/^\s+|\s+$/g, '');
    var lines = MT.payGuideLines(text);
    var idx = lines.indexOf(c);
    var added = false;
    if (idx >= 0) lines.splice(idx, 1);
    else if (c) { lines.push(c); added = true; }
    return { text: lines.join('\n'), added: added };
  };
  /** 결제 링크 줄이 이미 있는지 (URL 이 비어 있는 '결제 링크:' 줄도 있음으로 셈) */
  MT.payGuideHasLink = function (text) {
    var raw = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    return raw.split('\n').some(function (l) { return MT.isPayLinkLine(l) && l.replace(/^\s+|\s+$/g, '') !== ''; });
  };
  /** 결제 링크 칩 — 링크 줄이 없으면 맨 뒤에 '결제 링크: ' 줄 추가(사용자가 URL 붙여넣기) · 있으면 그대로. { text, added } */
  MT.payGuideAddLink = function (text) {
    var raw = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    var trimmed = raw.replace(/^\s+|\s+$/g, '');
    if (MT.payGuideHasLink(raw)) return { text: trimmed, added: false };
    return { text: (trimmed ? trimmed + '\n' : '') + MT.PAY_LINK_PREFIX, added: true };
  };
  /** 리마인드 문자 고정 문구 (v15 · v25 결제 방법 안내 기준) — 정중하고 단호한 합니다체 · 이모지·느낌표 없음 */
  MT.REMINDER_GUIDE = '교육비 납부 기한이 경과하여 다시 안내드립니다. 확인 후 아래 결제 방법으로 납부 부탁드립니다.';
  MT.REMINDER_GUIDE_NOGUIDE = '교육비 납부 기한이 경과하여 다시 안내드립니다. 확인 후 납부 부탁드립니다.';
  MT.REMINDER_GUIDE_NOBANK = MT.REMINDER_GUIDE_NOGUIDE;   // v25 이전 이름(호환용)
  MT.REMINDER_CLOSING = '이미 입금하신 경우 이 메시지는 양해 부탁드립니다. 감사합니다.';

  /**
   * 🔔 미납자 재안내(리마인드) 문자 문구 (v15).
   *   o = { settings:{학원명,입금계좌(결제 방법 안내)}, month:'12월', student:{name,fee,unpaid,binder,total} }
   *   [{학원명}] {이름} 학생 {N월} 교육비 납부 안내드립니다.  (학원명은 academyName — 엠앤제이수학학원)
   *
   *   ▶ 교육비: 500,000원
   *   ▶ 미납: 0원
   *   ▶ 바인더: 0원
   *   --------------------
   *   ✔ 합계: 500,000원
   *
   *   교육비 납부 기한이 경과하여 다시 안내드립니다. 확인 후 아래 결제 방법으로 납부 부탁드립니다.
   *
   *   ▶ 결제 방법: ...      ← v25 — 결제 방법 안내가 있을 때만
   *
   *   이미 입금하신 경우 이 메시지는 양해 부탁드립니다. 감사합니다.
   *   · 공지사항·학생별 메모·설정의 마무리 인사말은 넣지 않습니다.
   */
  MT.buildReminderMessage = function (o) {
    o = o || {};
    var mode = (o.mode == null) ? 'combined' : MT.parseBillMode(o.mode);   // v20 — regular: 특강 줄·합산 제외
    var st = o.settings || {};
    var stu = o.student || {};
    var month = String(o.month == null ? '' : o.month).trim();
    var payLine = MT.payGuideLine(st);   // v25 — 💳 결제 방법 안내(비면 아무 줄도 붙이지 않음)
    var lines = [];
    lines.push('[' + MT.academyName(st) + '] ' + String(stu.name || '') + ' 학생 ' + (month || '이번 달') + ' 교육비 납부 안내드립니다.');
    lines.push('');
    lines.push('▶ 교육비: ' + MT.fmtWon(stu.fee));
    lines.push('▶ 미납: ' + MT.fmtWon(stu.unpaid));
    lines.push('▶ 바인더: ' + MT.fmtWon(stu.binder));
    var inc = (mode === 'regular') && !!o.includeSpecial;   // v21 — 정규 모드 + 이 학생 특강 포함
    var spLine = (mode === 'combined' || inc) ? MT.specialLine(stu.special, stu.specialKind) : '';   // v16 — 합산 모드에서 특강 > 0 일 때만 '▶ 특강(4회): 200,000원' · v21 — 정규 포함 시 · v22 — 청구 구분
    if (spLine) lines.push(spLine);
    lines.push('--------------------');
    lines.push('✔ 합계: ' + MT.fmtWon(MT.modeTotalFor(stu, mode, inc)));
    lines.push('');
    lines.push(payLine ? MT.REMINDER_GUIDE : MT.REMINDER_GUIDE_NOGUIDE);
    if (payLine) {
      lines.push('');
      lines.push(payLine);
    }
    lines.push('');
    lines.push(MT.REMINDER_CLOSING);
    return lines.join('\n');
  };

  /** 🔔 리마인드 모드의 형제·자매 합본 문자 문구 (v15) — buildGroupMessage 와 같은 모양에 리마인드 문구 */
  MT.buildReminderGroupMessage = function (o) {
    o = o || {};
    var mode = (o.mode == null) ? 'combined' : MT.parseBillMode(o.mode);   // v20 — regular: 특강 줄·합산 제외
    var st = o.settings || {};
    var stus = o.students || [];
    var names = stus.map(function (s) { return String(s && s.name || ''); }).filter(Boolean);
    var month = String(o.month == null ? '' : o.month).trim();
    var payLine = MT.payGuideLine(st);   // v25 — 💳 결제 방법 안내(비면 아무 줄도 붙이지 않음)
    var lines = [];
    lines.push('[' + MT.academyName(st) + '] ' + names.join(', ') + ' 학생 ' + (month || '이번 달') + ' 교육비 납부 안내드립니다.');
    lines.push('');
    var total = 0;
    stus.forEach(function (stu, i) {
      if (i > 0) lines.push('');
      var inc = (mode === 'regular') && MT.includeHas(o.includeSpecial, stu.name);   // v21 — 정규 모드에서 이 학생만 특강 포함
      var t = MT.modeTotalFor(stu, mode, inc);
      if (isFinite(t)) total += t;
      lines.push('▶ ' + String(stu.name || ''));
      lines.push('교육비: ' + MT.fmtWon(stu.fee));
      lines.push('미납: ' + MT.fmtWon(stu.unpaid));
      lines.push('바인더: ' + MT.fmtWon(stu.binder));
      var spg = (mode === 'combined' || inc) ? MT.specialGroupLine(stu.special, stu.specialKind) : '';   // v16 — 합산 모드에서 특강 > 0 일 때만 · v21 — 정규라도 이 학생 특강 포함이면 · v22 — 청구 구분
      if (spg) lines.push(spg);
    });
    lines.push('');
    lines.push('---');
    lines.push('✔ 총 합계: ' + MT.fmtWon(total));
    lines.push('');
    lines.push(payLine ? MT.REMINDER_GUIDE : MT.REMINDER_GUIDE_NOGUIDE);
    if (payLine) {
      lines.push('');
      lines.push(payLine);
    }
    lines.push('');
    lines.push(MT.REMINDER_CLOSING);
    return lines.join('\n');
  };

  /* ───── v16 · ❄️ 특강 금액 (월별 탭 H열 `특강` · 1회 50,000원 × 회차) ───── */
  /** 특강 1회 금액 — 회차 × 50,000원 */
  MT.SPECIAL_UNIT = 50000;
  /** 특강 빠른 회차 칩 (0회 · 2회(10만) · 4회(20만) · 6회(30만) · 8회(40만) · 10회(50만)) */
  MT.SPECIAL_SESSIONS = [0, 2, 4, 6, 8, 10];
  /** 학생의 특강 금액(숫자, 없으면 0) — 서버 apiLoad 의 special */
  MT.specialOf = function (s) {
    if (!s) return 0;
    var n = Number(s.special);
    return (isFinite(n) && n > 0) ? Math.round(n) : 0;
  };
  /** 금액 → 회차 — 50,000원 단위로 나누어떨어지고 50,000원 이상일 때만 회차(양의 정수), 아니면 0 */
  MT.specialSessions = function (amount) {
    var n = MT.amountInt(amount);
    if (n >= MT.SPECIAL_UNIT && n % MT.SPECIAL_UNIT === 0) return n / MT.SPECIAL_UNIT;
    return 0;
  };
  /** 회차 → 금액 (회차 × 50,000원) */
  MT.specialFromSessions = function (n) {
    var k = Math.max(0, Math.round(Number(n) || 0));
    return k * MT.SPECIAL_UNIT;
  };
  /** 빠른 회차 칩 글자: 0 → '0회', 2 → '2회(10만)', 4 → '4회(20만)', 10 → '10회(50만)' */
  MT.sessionChipLabel = function (n) {
    var k = Math.max(0, Math.round(Number(n) || 0));
    if (k === 0) return '0회';
    var man = k * MT.SPECIAL_UNIT / 10000;
    return k + '회(' + man + '만)';
  };
  /** 특강 라벨 — 50,000원 단위면 '특강 (4회)', 아니면 '특강' */
  MT.specialLabel = function (amount, kind) {
    var n = MT.specialSessions(amount);
    var k = MT.parseSpecialKind(kind);
    if (k) return '특강 (' + MT.specialKindLabel(k) + (n ? ' · ' + n + '회' : '') + ')';
    return n ? ('특강 (' + n + '회)') : '특강';
  };
  /** 일반·리마인드 문자 줄: '▶ 특강(4회): 200,000원' / '▶ 특강: 123,456원' — 0원이면 빈 문자열(줄 없음) */
  MT.specialLine = function (amount, kind) {
    var v = MT.amountInt(amount);
    if (!v) return '';
    var n = MT.specialSessions(v);
    var k = MT.parseSpecialKind(kind);
    if (k) return '▶ 특강(' + MT.specialKindLabel(k) + (n ? ' · ' + n + '회' : '') + '): ' + MT.fmtWon(v);
    return '▶ 특강' + (n ? '(' + n + '회)' : '') + ': ' + MT.fmtWon(v);
  };
  /** 형제 합본 학생 블록 줄: '특강(4회): 200,000원' / '특강: 123,456원' — 0원이면 빈 문자열 */
  MT.specialGroupLine = function (amount, kind) {
    var v = MT.amountInt(amount);
    if (!v) return '';
    var n = MT.specialSessions(v);
    var k = MT.parseSpecialKind(kind);
    if (k) return '특강(' + MT.specialKindLabel(k) + (n ? ' · ' + n + '회' : '') + '): ' + MT.fmtWon(v);
    return '특강' + (n ? '(' + n + '회)' : '') + ': ' + MT.fmtWon(v);
  };
  /** 특강이 있는(특강 > 0) 학생 수 */
  MT.specialCount = function (students) {
    var n = 0;
    (students || []).forEach(function (s) { if (s && s.name && MT.specialOf(s) > 0) n++; });
    return n;
  };
  /** 학생들의 특강 금액 합 */
  MT.specialSum = function (students) {
    var sum = 0;
    (students || []).forEach(function (s) { if (s && s.name) sum += MT.specialOf(s); });
    return sum;
  };
  /** 학생 합계 — total 값이 있으면 그대로, 없으면 교육비+미납액+바인더+특강 */
  MT.studentTotal = function (s) {
    s = s || {};
    if (s.total != null && s.total !== '') return Number(s.total) || 0;
    return MT.amountTotal(s.fee, s.unpaid, s.binder, s.special);
  };
  /** ❄️ 특강 일괄 입력 초기 선택값 { 이름: 현재 특강 금액 } */
  MT.specialSelInit = function (students) {
    var sel = {};
    (students || []).forEach(function (s) { if (s && s.name) sel[s.name] = MT.specialOf(s); });
    return sel;
  };
  /** 현재 저장값과 선택값이 다른 학생만 [{ student, amount }] 로 (변경 학생만 일괄 저장) */
  MT.specialUpdates = function (students, sel) {
    var out = [];
    (students || []).forEach(function (s) {
      if (!s || !s.name) return;
      if (!sel || !Object.prototype.hasOwnProperty.call(sel, s.name)) return;
      var want = MT.amountInt(sel[s.name]);
      if (want !== MT.specialOf(s)) out.push({ student: s.name, amount: want });
    });
    return out;
  };

  /* ───── v17 · ❄️ 특강 일괄 입력 모달 — 반/학부/보기 필터 · 직접 입력 판정 ───── */
  /** 특강 모달의 반 필터 칩 — key '' 는 전체 */
  MT.SPECIAL_TEACHER_FILTERS = [{ key: '', label: '전체' }, { key: '정현', label: '정현' }, { key: '민지애', label: '민지애' }];
  /** 특강 모달의 학부 필터 칩 — key '' 는 전체 */
  MT.SPECIAL_SCHOOL_FILTERS = [{ key: '', label: '전체' }, { key: 'high', label: '고등부' }, { key: 'middle', label: '중등부' }];
  /** 특강 모달의 보기 필터 — key '' 전체 · 'special' 특강 > 0 인 학생만 */
  MT.SPECIAL_VIEW_FILTERS = [{ key: '', label: '전체' }, { key: 'special', label: '❄️ 특강 있음' }];
  /** 특강 모달 보기 필터 값 정리: '' (전체) | 'special' */
  MT.parseSpecialView = function (raw) { return String(raw == null ? '' : raw).trim() === 'special' ? 'special' : ''; };
  /** 학생의 특강 금액 — 모달 편집 중 선택값(sel)이 있으면 그 값, 없으면 저장값 specialOf */
  MT.specialAmountOf = function (s, sel) {
    if (!s || !s.name) return 0;
    if (sel && Object.prototype.hasOwnProperty.call(sel, s.name)) return MT.amountInt(sel[s.name]);
    return MT.specialOf(s);
  };
  /** 특강 모달 '❄️ 특강 있음(N)' 건수 — 반·학부 필터 범위 안에서 특강 > 0 인 학생 수 (편집 중 선택값 기준 · sel 생략 시 저장값) */
  MT.specialViewCount = function (students, teacher, school, sel) {
    var n = 0;
    MT.filterRoster(students, teacher, school).forEach(function (s) {
      if (s && s.name && MT.specialAmountOf(s, sel) > 0) n++;
    });
    return n;
  };
  /** 특강 모달 목록 필터 — 반 · 학부 · 보기(특강 있음, 편집 중 선택값 기준) · 이름/초성 검색을 함께 적용 (원래 순서 유지) */
  MT.filterSpecialList = function (students, teacher, school, view, query, sel) {
    var t = MT.parseTeacherPref(teacher), sc = MT.parseSchoolPref(school), vw = MT.parseSpecialView(view);
    return (students || []).filter(function (s) {
      if (!s || !s.name) return false;
      if (t && MT.teacherLabel(s.teacher) !== t) return false;
      if (sc && MT.gradeSchool(s.grade) !== sc) return false;
      if (vw === 'special' && MT.specialAmountOf(s, sel) <= 0) return false;
      return MT.matches(s.name, query);
    });
  };
  /** 5만 원 단위가 아닌 금액이면 행의 금액 직접 입력칸을 자동으로 펼침 (0원·50,000원 단위는 false) */
  MT.specialNeedsDirect = function (amount) {
    var v = MT.amountInt(amount);
    return v > 0 && !MT.specialSessions(v);
  };
  /** 직접 입력칸 표시 여부 — 사용자가 ✏️ 직접 을 눌렀거나 5만 원 단위가 아닌 금액이 들어 있을 때 */
  MT.specialDirectOpen = function (flag, amount) { return !!flag || MT.specialNeedsDirect(amount); };
  /** 특강 모달 행의 회차 표시 글자: 200000 → '❄️ 4회' · 123456 → '❄️ 특강' · 0 → '' */
  MT.specialRowBadge = function (amount) {
    var v = MT.amountInt(amount);
    if (!v) return '';
    var n = MT.specialSessions(v);
    return '❄️ ' + (n ? (n + '회') : '특강');
  };
  /** 특강 모달 소제목 — 명단 정렬과 같은 고등부·중등부·기타 구분 */
  MT.SPECIAL_SECTIONS = { high: '고등부', middle: '중등부', other: '기타' };
  /** 특강 모달 목록을 고등부 → 중등부 → 기타 소제목으로 묶음 (각 소제목에 인원 포함, 빈 구분은 빠짐) */
  MT.specialGroups = function (students) {
    return MT.groupStudents(students || [], { sort: 'grade', dir: 'asc' }).map(function (g) {
      var lab = MT.SPECIAL_SECTIONS[g.key] || '';
      return { key: g.key, title: lab ? (lab + ' · ' + g.count + '명') : ('전체 · ' + g.count + '명'), count: g.count, students: g.students };
    });
  };

  /* ───── v19 · ❄️ 진도앱 특강일정 횟수 불러오기 ───── */
  /** 진도앱 특강 횟수 기간 칩 3종 — 1월 · 2월 · 1·2월 전체 (2027 겨울방학 특강) */
  MT.PROGRESS_RANGE_CHIPS = [
    { key: '2027-01', label: '1월' },
    { key: '2027-02', label: '2월' },
    { key: '2027-01~2027-02', label: '1·2월 전체' }
  ];
  MT.PROGRESS_RANGE_DEFAULT_ALL = '2027-01~2027-02';
  /** 현재 보고 있는 교육비 월 → 기본 기간: 1월이면 1월, 2월이면 2월, 그 외엔 1·2월 전체 */
  MT.defaultProgressRange = function (monthName) {
    var m = String(monthName == null ? '' : monthName).trim();
    if (m === '1월') return '2027-01';
    if (m === '2월') return '2027-02';
    return MT.PROGRESS_RANGE_DEFAULT_ALL;
  };
  /** 기간 문자열 정리 — 'YYYY-MM' · 'YYYY-MM~YYYY-MM' 만 인정, 아니면 기본(1·2월 전체) */
  MT.parseProgressRange = function (raw) {
    var s = String(raw == null ? '' : raw).replace(/\s+/g, '');
    if (/^\d{4}-(0[1-9]|1[0-2])(~\d{4}-(0[1-9]|1[0-2]))?$/.test(s)) return s;
    return MT.PROGRESS_RANGE_DEFAULT_ALL;
  };
  /** 기간 라벨 — 2027-01→1월 · 2027-02→2월 · 2027-01~2027-02→1·2월 전체 */
  MT.progressRangeLabel = function (range) {
    var s = MT.parseProgressRange(range);
    for (var i = 0; i < MT.PROGRESS_RANGE_CHIPS.length; i++) {
      if (MT.PROGRESS_RANGE_CHIPS[i].key === s) return MT.PROGRESS_RANGE_CHIPS[i].label;
    }
    var p = s.split('~');
    if (p.length === 2) return (Number(p[0].slice(5, 7)) + '·' + Number(p[1].slice(5, 7)) + '월 전체');
    return Number(s.slice(5, 7)) + '월';
  };
  /** 서버 apiGetProgressSpecialCounts items → 미리보기 행 (명단 있는 학생 먼저 · 변경 있는 학생 먼저 · 이름순, 명단 없음은 뒤로)
   *  행: { student, count, amount, absentCount, makeupCount, monthCounts, inMonthSheet, currentSpecial, changed, checked, text }
   *  v22 — month(보는 월) 를 넘기면 통합 완납(bothPaid) · 청구 제외(2월의 통합 · 1월의 2월) 학생은 excluded:true · checked:false 로 안전하게 막습니다. */
  MT.progressSpecialRows = function (items, students, month) {
    var cur = {};
    (students || []).forEach(function (s) { if (s && s.name) cur[s.name] = MT.specialOf(s); });
    var rows = [];
    (items || []).forEach(function (it) {
      if (!it || !it.student) return;
      var inSheet = !!it.inMonthSheet && Object.prototype.hasOwnProperty.call(cur, it.student);
      var count = Math.max(0, Math.round(Number(it.count) || 0));
      var amount = Math.max(0, Math.round(Number(it.amount != null ? it.amount : count * MT.SPECIAL_UNIT) || 0));
      var existing = inSheet ? cur[it.student] : Math.max(0, Math.round(Number(it.currentSpecial) || 0));
      var absent = Math.max(0, Math.round(Number(it.absentCount) || 0));
      var makeup = Math.max(0, Math.round(Number(it.makeupCount) || 0));
      var bothPaid = !!it.bothPaid;   // v22 — 통합 완납
      var kind = MT.parseSpecialKind(it.kind);
      var excluded = bothPaid || MT.isSpecialExcluded(month || '', kind, false);
      rows.push({
        student: it.student, count: count, amount: amount, absentCount: absent, makeupCount: makeup,
        monthCounts: it.monthCounts || {}, inMonthSheet: inSheet, currentSpecial: existing,
        changed: inSheet && !excluded && existing !== amount, checked: inSheet && !excluded && existing !== amount,
        bothPaid: bothPaid, kind: kind, excluded: excluded,
        excludeText: bothPaid ? '✅ 통합 완납 (청구 제외)' : (excluded ? (kind === '통합' ? '❄️ 1·2월 통합 · 청구 제외' : '❄️ 2월 청구 예정') : ''),
        janCount: Math.max(0, Math.round(Number(it.janCount) || 0)), febCount: Math.max(0, Math.round(Number(it.febCount) || 0)), totalCount: Math.max(0, Math.round(Number(it.totalCount) || 0)),
        text: count + '회(결석 ' + absent + '회 제외)'
      });
    });
    rows.sort(function (a, b) {
      if (a.inMonthSheet !== b.inMonthSheet) return a.inMonthSheet ? -1 : 1;
      if (a.changed !== b.changed) return a.changed ? -1 : 1;
      return a.student < b.student ? -1 : (a.student > b.student ? 1 : 0);
    });
    return rows;
  };
  /** 미리보기 행 + 체크 상태({ student: true }) → apiBatchSpecial 에 넘길 [{ student, amount }] (명단 있는 학생 중 체크된 학생만) */
  MT.progressSpecialUpdates = function (rows, sel) {
    var out = [];
    (rows || []).forEach(function (r) {
      if (!r || !r.inMonthSheet || r.excluded) return;   // v22 — 통합 완납·청구 제외 학생은 반영하지 않음
      if (!sel || !sel[r.student]) return;
      out.push({ student: r.student, amount: r.amount });
    });
    return out;
  };
  /** 미리보기 요약 — { total, selectable, checked, sum, changed, unmatched } */
  MT.progressSpecialSummary = function (rows, sel) {
    var o = { total: 0, selectable: 0, checked: 0, sum: 0, changed: 0, unmatched: 0 };
    (rows || []).forEach(function (r) {
      if (!r) return;
      o.total++;
      if (!r.inMonthSheet) { o.unmatched++; return; }
      o.selectable++;
      if (r.changed) o.changed++;
      if (sel && sel[r.student]) { o.checked++; o.sum += r.amount; }
    });
    return o;
  };
  /** 기간별 횟수 요약 글자 — '1월 3회 · 2월 1회' (0회인 달은 빼고 · 없으면 '') */
  MT.progressMonthBreakdown = function (monthCounts) {
    var mc = monthCounts || {};
    var keys = Object.keys(mc).sort();
    var parts = [];
    keys.forEach(function (k) {
      var n = Math.round(Number(mc[k]) || 0);
      if (n > 0) parts.push(Number(k.slice(5, 7)) + '월 ' + n + '회');
    });
    return parts.join(' · ');
  };

  /* ───── v20 · 문자 발송 모드 (정규 / ❄️ 특강 / 합산) ───── */
  /** 발송 모드 — regular: 정규(교육비+미납액+바인더만) · special: ❄️ 특강(특강 금액만) · combined: 합산(교육비+미납액+바인더+특강) */
  MT.BILL_MODES = ['regular', 'special', 'combined'];
  MT.BILL_MODE_DEFAULT = 'regular';
  MT.BILL_MODE_LABELS = { regular: '정규', special: '❄️ 특강', combined: '합산' };
  MT.BILL_MODE_NOTES = {
    regular: '정규 모드 — 교육비+미납액+바인더만 발송 (특강 금액 제외)',
    special: '특강 모드 — 특강 금액만 발송 (정규 교육비·미납·바인더 제외)',
    combined: '합산 모드 — 교육비+미납액+바인더+특강을 합쳐 발송'
  };
  /** 특강 모드에서 특강 금액이 있는 학생이 없을 때 빈 목록 안내 */
  MT.SPECIAL_EMPTY_TEXT = '이번 달 특강 금액이 입력된 학생이 없습니다. ❄️ 특강 일괄 입력에서 불러와 주세요.';
  /** 저장·인자 값 정리 — 'special' | 'combined' 외에는 모두 안전 기본값 'regular' */
  MT.parseBillMode = function (raw) {
    var s = String(raw == null ? '' : raw).trim();
    return (s === 'special' || s === 'combined') ? s : MT.BILL_MODE_DEFAULT;
  };
  /** 모드 이름 — regular→'정규' · special→'❄️ 특강' · combined→'합산' */
  MT.billModeLabel = function (mode) { return MT.BILL_MODE_LABELS[MT.parseBillMode(mode)]; };
  /** 정규 합계 — 교육비 + 미납액 + 바인더 (특강 제외) */
  MT.regularTotal = function (s) {
    s = s || {};
    return MT.amountInt(s.fee) + MT.amountInt(s.unpaid) + MT.amountInt(s.binder);
  };
  /** 모드별 학생 합계 — regular: 정규 합계 · special: 특강만 · combined: 전체 합계(시트 E) */
  MT.modeTotal = function (s, mode) {
    var md = MT.parseBillMode(mode);
    if (md === 'special') return MT.specialOf(s);
    if (md === 'regular') return MT.regularTotal(s);
    return MT.studentTotal(s);
  };
  /** 모드별 명단 — special 모드는 특강 > 0 인 학생만, regular·combined 는 그대로 (원래 순서 유지) */
  MT.filterBillMode = function (students, mode) {
    if (MT.parseBillMode(mode) !== 'special') return (students || []).slice();
    return (students || []).filter(function (s) { return s && s.name && MT.specialOf(s) > 0; });
  };
  /** 특강 전용 문자의 특강 금액 줄: 5만원 단위면 '▶ 특강: 9회 × 50,000원 = 450,000원' · 아니면 '▶ 특강: 123,456원' */
  MT.specialPayLine = function (amount, kind) {
    var v = MT.amountInt(amount);
    var k = MT.parseSpecialKind(kind);
    if (k && v) return MT.specialLine(v, k);   // v22 — ▶ 특강(1·2월 통합 · 16회): 800,000원
    var n = MT.specialSessions(v);
    return n ? ('▶ 특강: ' + n + '회 × 50,000원 = ' + MT.fmtWon(v)) : ('▶ 특강: ' + MT.fmtWon(v));
  };
  /** 특강 전용 합본 문자의 학생 블록 줄: '특강: 9회 × 50,000원 = 450,000원' · 아니면 '특강: 123,456원' */
  MT.specialGroupPayLine = function (amount, kind) {
    var v = MT.amountInt(amount);
    var k = MT.parseSpecialKind(kind);
    if (k && v) return MT.specialGroupLine(v, k);
    var n = MT.specialSessions(v);
    return n ? ('특강: ' + n + '회 × 50,000원 = ' + MT.fmtWon(v)) : ('특강: ' + MT.fmtWon(v));
  };

  /** v20 — 정규 모드 문자: 교육비 + 미납액 + 바인더만 · 특강 금액 줄·합산 제외 (v18 메모 최상단 규칙 그대로) */
  MT.buildRegularMessage = function (o) {
    o = o || {};
    var st = o.settings || {};
    var stu = o.student || {};
    var inc = !!o.includeSpecial;   // v21 — 이 학생만 정규 문자에 특강비 포함
    var lines = [];
    lines.push(String(stu.name || '') + ' 학생의 교육비 및 공지사항입니다.');
    lines.push('');
    lines.push('▶ 교육비: ' + MT.fmtWon(stu.fee));
    lines.push('▶ 미납: ' + MT.fmtWon(stu.unpaid));
    lines.push('▶ 바인더: ' + MT.fmtWon(stu.binder));
    if (inc) {
      var spLine = MT.specialLine(stu.special, stu.specialKind);   // v21 — 특강 포함일 때만 '▶ 특강(9회): 450,000원' · v22 — 청구 구분
      if (spLine) lines.push(spLine);
    }
    lines.push('--------------------');
    lines.push('✔ 합계: ' + MT.fmtWon(MT.regularTotalFor(stu, inc)));
    var memo = String(o.memo || '').trim();
    var contents = [];
    (o.templates || []).forEach(function (t) {
      var c = String(t && t.content != null ? t.content : '').trim();
      if (c) contents.push(c);
    });
    if (memo || contents.length) {
      lines.push('');
      lines.push('===== 공지사항 =====');
      if (memo) lines.push('※ ' + memo);
      if (memo && contents.length) lines.push('');
      if (contents.length) lines.push(contents.join('\n\n'));
    }
    var payLine = MT.payGuideLine(st);   // v25 — 💳 결제 방법 안내가 있을 때만 '▶ 결제 방법: …' (비면 아무 줄도 붙이지 않음)
    var due = String(st['납부기한문구'] || '').trim();
    if (payLine || due) {
      lines.push('');
      if (payLine) lines.push(payLine);
      if (due) lines.push('납부기한: ' + due);
    }
    var greetRaw = st['마무리인사말'];
    if (greetRaw === undefined || greetRaw === null) greetRaw = MT.DEFAULT_GREETING;
    var greeting = String(greetRaw).trim();
    if (greeting) {
      lines.push('');
      lines.push(greeting);
    }
    return lines.join('\n');
  };

  /** v20 — ❄️ 특강 전용 문자 (정중한 합니다체 · 엠앤제이수학학원 · 메모는 공지사항 최상단) */
  MT.buildSpecialMessage = function (o) {
    o = o || {};
    var st = o.settings || {};
    var stu = o.student || {};
    var lines = [];
    lines.push(String(stu.name || '') + ' 학생의 겨울방학 특강 교육비 안내입니다.');
    lines.push('');
    lines.push(MT.specialPayLine(stu.special, stu.specialKind));
    var memo = String(o.memo || '').trim();
    var contents = [];
    (o.templates || []).forEach(function (t) {
      var c = String(t && t.content != null ? t.content : '').trim();
      if (c) contents.push(c);
    });
    if (memo || contents.length) {
      lines.push('');
      lines.push('===== 공지사항 =====');
      if (memo) lines.push('※ ' + memo);
      if (memo && contents.length) lines.push('');
      if (contents.length) lines.push(contents.join('\n\n'));
    }
    var payLine = MT.payGuideLine(st);   // v25 — 💳 결제 방법 안내가 있을 때만 '▶ 결제 방법: …' (비면 아무 줄도 붙이지 않음)
    var due = String(st['납부기한문구'] || '').trim();
    if (payLine || due) {
      lines.push('');
      if (payLine) lines.push(payLine);
      if (due) lines.push('납부기한: ' + due);
    }
    var greetRaw = st['마무리인사말'];
    if (greetRaw === undefined || greetRaw === null) greetRaw = MT.DEFAULT_GREETING;
    var greeting = String(greetRaw).trim();
    if (greeting) {
      lines.push('');
      lines.push(greeting);
    }
    return lines.join('\n');
  };

  /** v20 — ❄️ 특강 전용 형제 합본 문자 (특강 금액만 · 메모는 공지사항 최상단) */
  MT.buildSpecialGroupMessage = function (o) {
    o = o || {};
    var st = o.settings || {};
    var stus = o.students || [];
    var names = stus.map(function (s) { return String(s && s.name || ''); }).filter(Boolean);
    var lines = [];
    lines.push(names.join(', ') + ' 학생의 겨울방학 특강 교육비 안내입니다.');
    lines.push('');
    var total = 0;
    stus.forEach(function (stu, i) {
      if (i > 0) lines.push('');
      total += MT.specialOf(stu);
      lines.push('▶ ' + String(stu.name || ''));
      lines.push(MT.specialGroupPayLine(stu.special, stu.specialKind));
    });
    lines.push('');
    lines.push('---');
    lines.push('✔ 총 합계: ' + MT.fmtWon(total));
    var memoMap = o.memoMap || {};
    var memoLines = [];
    stus.forEach(function (stu) {
      var nm = String(stu && stu.name || '');
      var m = String(memoMap[nm] || '').trim();
      if (nm && m) memoLines.push('※ ' + nm + ': ' + m);
    });
    var contents = [];
    (o.templates || []).forEach(function (t) {
      var c = String(t && t.content != null ? t.content : '').trim();
      if (c) contents.push(c);
    });
    if (memoLines.length || contents.length) {
      lines.push('');
      lines.push('===== 공지사항 =====');
      if (memoLines.length) lines.push(memoLines.join('\n'));
      if (memoLines.length && contents.length) lines.push('');
      if (contents.length) lines.push(contents.join('\n\n'));
    }
    var payLine = MT.payGuideLine(st);   // v25 — 💳 결제 방법 안내가 있을 때만 '▶ 결제 방법: …' (비면 아무 줄도 붙이지 않음)
    var due = String(st['납부기한문구'] || '').trim();
    if (payLine || due) {
      lines.push('');
      if (payLine) lines.push(payLine);
      if (due) lines.push('납부기한: ' + due);
    }
    var greetRaw = st['마무리인사말'];
    if (greetRaw === undefined || greetRaw === null) greetRaw = MT.DEFAULT_GREETING;
    var greeting = String(greetRaw).trim();
    if (greeting) {
      lines.push('');
      lines.push(greeting);
    }
    return lines.join('\n');
  };

  /* ───── v21 · 학생별 ❄️ 특강 포함 토글 (정규 모드) · ✅ 발송완료 표시 ───── */
  /** 특강 포함 상태 저장 키 (localStorage) — '{월}|{이름}' → true */
  MT.INCLUDE_KEY = 'mjt_include_special_v1';
  /** 특강 포함 상태 맵 키: '{월}|{이름}' (예: 12월|학생A) */
  MT.includeKey = function (month, name) { return String(month == null ? '' : month) + '|' + String(name == null ? '' : name); };
  /** 저장된 JSON 문자열/객체 → { '{월}|{이름}': true } (망가졌으면 빈 객체) */
  MT.parseIncludeMap = function (raw) {
    var o = null;
    try { o = (typeof raw === 'string') ? JSON.parse(raw) : raw; } catch (e) { o = null; }
    var out = {};
    if (!o || typeof o !== 'object') return out;
    for (var k in o) { if (Object.prototype.hasOwnProperty.call(o, k) && o[k]) out[k] = true; }
    return out;
  };
  /** 그 달 그 학생의 특강 포함 여부 (맵 기준) */
  MT.isIncluded = function (map, month, name) { return !!(map && map[MT.includeKey(month, name)]); };
  /** include(이름→true 맵 또는 함수) 기준 이 학생 포함 여부 — messageFor/groupMessageFor 에 넘기는 includeSpecial 인자 */
  MT.includeHas = function (include, name) {
    if (!include) return false;
    if (typeof include === 'function') return !!include(name);
    return !!include[name];
  };
  /** v21 — 정규 모드 학생의 최종 합계: 특강 포함이면 regularTotal + special */
  MT.regularTotalFor = function (s, included) { return MT.regularTotal(s) + (included ? MT.specialOf(s) : 0); };
  /** v21 — 모드별 학생 합계 + 학생별 특강 포함: regular+included → regularTotal+special · 그 외는 v20 modeTotal 그대로 */
  MT.modeTotalFor = function (s, mode, included) {
    var md = MT.parseBillMode(mode);
    if (md === 'regular') return MT.regularTotalFor(s, included);
    return MT.modeTotal(s, mode);
  };
  /** v21 — 정규 모드에서 특강이 있으면서 포함된 학생 수 */
  MT.includedSpecialCount = function (students, include) {
    var n = 0;
    (students || []).forEach(function (s) { if (s && s.name && MT.specialOf(s) > 0 && MT.includeHas(include, s.name)) n++; });
    return n;
  };
  /** v21 — 카드 토글 버튼 글자: 꺼짐 '❄️ 특강 별도 450,000원 · 포함하기' · 켜짐 '✅ ❄️ 특강 포함됨 450,000원' */
  MT.specialToggleLabel = function (amount, on) {
    var v = MT.amountInt(amount);
    return on ? ('✅ ❄️ 특강 포함됨 ' + MT.fmtWon(v)) : ('❄️ 특강 별도 ' + MT.fmtWon(v) + ' · 포함하기');
  };

  /* ───── v22 · ❄️ 특강 청구 구분 (1월 / 2월 / 통합) · 통합 완납(다음 달 2월 이중 청구 방지) ───── */
  /** 카드 3버튼 세그먼트 순서 — 1월 · 2월 · 통합(1·2월) */
  MT.SPECIAL_KINDS = ['1월', '2월', '통합'];
  /** 겨울방학 특강 기간 (진도앱 특강일정 날짜 YYYY-MM) */
  MT.WINTER_JAN = '2027-01';
  MT.WINTER_FEB = '2027-02';
  /** 저장된 청구 구분 값 정리 — '1월' | '2월' | '통합' 만 인정, 나머지는 '' */
  MT.parseSpecialKind = function (raw) {
    var s = String(raw == null ? '' : raw).trim();
    return (s === '1월' || s === '2월' || s === '통합') ? s : '';
  };
  /** 문자·라벨용 구분 이름 — '통합' → '1·2월 통합' · '1월'/'2월' 그대로 · 없으면 '' */
  MT.specialKindLabel = function (kind) {
    var k = MT.parseSpecialKind(kind);
    return k === '통합' ? '1·2월 통합' : k;
  };
  /** 구분 추정 — 저장된 구분이 없을 때 금액과 횟수로 판단: 1월 횟수×5만 = 1월 · 2월 = 2월 · 1·2월 합 = 통합 */
  MT.specialKindFromAmounts = function (amount, counts) {
    var amt = MT.amountInt(amount);
    if (!amt || !counts) return '';
    var jc = Math.round(Number(counts.janCount) || 0), fc = Math.round(Number(counts.febCount) || 0), tc = Math.round(Number(counts.totalCount) || 0);
    var ja = MT.amountInt(counts.janAmount), fa = MT.amountInt(counts.febAmount), ta = MT.amountInt(counts.totalAmount);
    if (jc > 0 && amt === ja && !(fc > 0 && ja === fa)) return '1월';
    if (fc > 0 && amt === fa && !(jc > 0 && ja === fa)) return '2월';
    if (tc > 0 && amt === ta) return '통합';
    if (jc > 0 && amt > ja) return '통합';   // 1월분보다 많이 청구됨(예: 2월 횟수가 바뀌어 800,000 vs 8+7회 750,000) → 1·2월 통합 청구로 봄
    return '';
  };
  /** apiGetProgressSpecialCounts items → { 이름: { janCount, febCount, totalCount, janAmount, febAmount, totalAmount } } */
  MT.specialCountsMap = function (items) {
    var m = {};
    (items || []).forEach(function (it) {
      if (!it || !it.student) return;
      var jc = Math.max(0, Math.round(Number(it.janCount) || 0));
      var fc = Math.max(0, Math.round(Number(it.febCount) || 0));
      var tc = (it.totalCount != null) ? Math.max(0, Math.round(Number(it.totalCount) || 0)) : jc + fc;
      var u = MT.SPECIAL_UNIT;
      m[String(it.student).trim()] = {
        janCount: jc, febCount: fc, totalCount: tc,
        janAmount: (it.janAmount != null) ? Math.max(0, Math.round(Number(it.janAmount) || 0)) : jc * u,
        febAmount: (it.febAmount != null) ? Math.max(0, Math.round(Number(it.febAmount) || 0)) : fc * u,
        totalAmount: (it.totalAmount != null) ? Math.max(0, Math.round(Number(it.totalAmount) || 0)) : tc * u,
        kind: MT.parseSpecialKind(it.kind)   // v22 — 서버가 1월 탭 금액으로 추정 포함
      };
    });
    return m;
  };
  /** 보는 월 기준 이 학생의 특강 청구 구분 — 2월에는 통합이 아니면 '2월'(2월 분 청구) · 저장 구분이 없으면 금액·횟수로 추정 */
  MT.specialKindFor = function (month, kind, amount, counts) {
    var m = String(month == null ? '' : month).trim();
    var k = MT.parseSpecialKind(kind);
    var amt = MT.amountInt(amount);
    var winter = (m === '1월' || m === '2월');   // v22 — 1월·2월 보기에서만 금액·1월 탭 금액으로 구분을 추정 (다른 달은 저장된 구분만)
    if (!k && winter && amt > 0 && counts) k = MT.specialKindFromAmounts(amt, counts);
    if (!k && winter && counts && counts.kind) k = counts.kind;   // v22 — 서버가 1월 탭 H열 금액으로 추정한 구분 (기록 없는 통합 학생을 2월에 자동 제외)
    if (m === '2월') return (k === '통합') ? '통합' : '2월';
    return k;
  };
  /** 구분을 골랐을 때 그 달 탭 H열에 저장할 특강 금액 — 1월·2월만 금액을 정합니다 (다른 달은 null: 구분만 저장)
   *   · 1월: 1월 → 1월 횟수×5만 · 통합 → 1·2월 합 · 2월 → 0원(2월 청구 예정)
   *   · 2월: 통합 → 0원(이미 1월에 청구 · 제외) · 그 외 → 2월 횟수×5만 (1월만 결제한 경우에도 2월 정상 청구) */
  MT.specialAmountForKind = function (month, kind, counts) {
    if (!counts) return null;
    var m = String(month == null ? '' : month).trim();
    var k = MT.parseSpecialKind(kind);
    if (m === '2월') return (k === '통합') ? 0 : MT.amountInt(counts.febAmount);
    if (m === '1월') return (k === '2월') ? 0 : (k === '통합' ? MT.amountInt(counts.totalAmount) : MT.amountInt(counts.janAmount));
    return null;
  };
  /** 이 달 그 구분의 특강 청구가 제외되는지 — 2월의 통합(이미 1월에서 1·2월 통합 청구 · 완납 포함) · 1월의 2월(2월 청구 예정) */
  MT.isSpecialExcluded = function (month, kind, bothPaid) {
    var m = String(month == null ? '' : month).trim();
    var k = MT.parseSpecialKind(kind);
    if (m === '2월') return k === '통합' || !!bothPaid;
    if (m === '1월') return k === '2월';
    return false;
  };
  /** 제외 배지 글자 — 통합 완납 · 1·2월 통합(1월 청구) · 2월 청구 예정 */
  MT.specialExcludeLabel = function (month, kind, bothPaid) {
    var m = String(month == null ? '' : month).trim();
    var k = MT.parseSpecialKind(kind);
    if (bothPaid) return '✅ 1·2월 통합 완납';
    if (k === '통합') return (m === '2월') ? '❄️ 1·2월 통합 · 1월 청구' : '❄️ 1·2월 통합';
    if (k === '2월') return (m === '1월') ? '❄️ 2월 청구 예정' : '❄️ 2월';
    return '';
  };
  /** 그 달 입금완료를 누를 때 기록할 특강 완납 구분(결제구분) — 청구할 특강이 없으면 '' */
  MT.billKindForMonth = function (month, kind) {
    var m = String(month == null ? '' : month).trim();
    var k = MT.parseSpecialKind(kind);
    if (m === '2월') return k === '통합' ? '' : '2월';
    if (m === '1월') return k === '2월' ? '' : k;
    return k;
  };
  /* v23 — ❄️ 특강 발송완료(월별) — 특강결제 record.specialSent({ 월: 발송일시 }) */
  /** 특강발송 값 정리 — 객체(또는 JSON 문자열) { '12월': 'YYYY-MM-DD HH:MM' } → 유효한 월·시각만 */
  MT.parseSpecialSentMap = function (raw) {
    var o = raw;
    if (typeof raw === 'string') { try { o = JSON.parse(raw); } catch (e) { o = null; } }
    var out = {};
    if (!o || typeof o !== 'object') return out;
    for (var k in o) {
      if (!Object.prototype.hasOwnProperty.call(o, k)) continue;
      var m = String(k == null ? '' : k).trim();
      var v = String(o[k] == null ? '' : o[k]).trim();
      if (m && v) out[m] = v;
    }
    return out;
  };
  /** 그 달의 특강 발송완료 시각 (없으면 '') — paysMap 은 MT.specialPayMap 결과 */
  MT.specialSentAt = function (paysMap, month, name) {
    var rec = paysMap ? paysMap[name] : null;
    var m = String(month == null ? '' : month).trim();
    if (!rec || !rec.specialSent) return '';
    return String(rec.specialSent[m] || '').trim();
  };
  /** 서버 apiLoad specialPays 배열 → { 학생: record } (구분·완납구분·특강발송이 모두 빈 기록은 건너뜀) */
  MT.specialPayMap = function (records) {
    var m = {};
    (records || []).forEach(function (r) {
      if (!r || !r.student) return;
      var nm = String(r.student).trim();
      var kind = MT.parseSpecialKind(r.kind), paidKind = MT.parseSpecialKind(r.paidKind);
      var specialSent = MT.parseSpecialSentMap(r.specialSent);
      if (!nm || (!kind && !paidKind && !Object.keys(specialSent).length)) return;
      if (m[nm]) return;   // 같은 학생이 여러 번 오면 첫 행 기준 (서버도 학생별 한 행)
      var rec = {
        student: nm, kind: kind, paidKind: paidKind,
        paidMonth: String(r.paidMonth == null ? '' : r.paidMonth).trim(),
        amount: MT.amountInt(r.amount),
        paidAt: String(r.paidAt == null ? '' : r.paidAt).trim()
      };
      if (Object.keys(specialSent).length) rec.specialSent = specialSent;   // v23 — 특강 발송완료(월별) 있을 때만
      m[nm] = rec;
    });
    return m;
  };
  /** 통합 완납 여부 — 완납구분이 '통합' */
  MT.isBothPaid = function (rec) { return !!(rec && MT.parseSpecialKind(rec.paidKind) === '통합'); };
  /** 특강 완납 배지 글자 — '✅ 1·2월 통합 완납' · '✅ 1월 특강 완납' · '✅ 2월 특강 완납' · 없으면 '' */
  MT.specialPaidBadge = function (rec) {
    var pk = MT.parseSpecialKind(rec && rec.paidKind);
    if (!pk) return '';
    return pk === '통합' ? '✅ 1·2월 통합 완납' : ('✅ ' + pk + ' 특강 완납');
  };
  /** 3버튼 세그먼트 버튼 글자 — '1월 8회 400,000원' · '2월 8회 400,000원' · '통합 16회 800,000원' (횟수 모르면 구분 이름만) */
  MT.specialKindBtnText = function (kind, counts) {
    var k = MT.parseSpecialKind(kind);
    if (!k) return '';
    if (!counts) return k;
    var cnt = k === '통합' ? counts.totalCount : (k === '1월' ? counts.janCount : counts.febCount);
    var amt = k === '통합' ? counts.totalAmount : (k === '1월' ? counts.janAmount : counts.febAmount);
    cnt = Math.max(0, Math.round(Number(cnt) || 0));
    amt = Math.max(0, Math.round(Number(amt) || 0));
    return k + ' ' + cnt + '회 ' + MT.fmtWon(amt);
  };
  /** v24 — 3버튼 세그먼트 두 줄 글자: 윗줄 '1월 8회' · 아랫줄 '400,000원' (횟수를 모르면 아랫줄 없이 구분 이름만)
   *   · 3버튼 모두 항상 같은 두 줄 모양 — 1~2자리 회차·100만 원대 금액도 줄바꿈 없이 한 줄씩 */
  MT.specialKindBtnLines = function (kind, counts) {
    var k = MT.parseSpecialKind(kind);
    if (!k) return { top: '', amount: '' };
    if (!counts) return { top: k, amount: '' };
    var cnt = k === '통합' ? counts.totalCount : (k === '1월' ? counts.janCount : counts.febCount);
    var amt = k === '통합' ? counts.totalAmount : (k === '1월' ? counts.janAmount : counts.febAmount);
    cnt = Math.max(0, Math.round(Number(cnt) || 0));
    amt = Math.max(0, Math.round(Number(amt) || 0));
    return { top: k + ' ' + cnt + '회', amount: MT.fmtWon(amt) };
  };
  /** 특강 구분 배지 라벨 — '특강 (1월 · 8회)' · '특강 (1·2월 통합 · 16회)' (없으면 specialLabel 그대로) */
  MT.specialLabelWithKind = function (amount, kind) { return MT.specialLabel(amount, kind); };

  /* ───── v23 · 정규 ↔ ❄️ 특강 발송완료 분리 ───── */
  /** 발송완료 배지 이름 — regular '발송완료' · special '특강 발송완료' · combined '합산 발송완료' */
  MT.sentBadgeLabel = function (mode) {
    var md = MT.parseBillMode(mode);
    if (md === 'special') return '특강 발송완료';
    if (md === 'combined') return '합산 발송완료';
    return '발송완료';
  };
  /** 상태 배지 글자 — 보냄 '✅ 발송완료' / '✅ 특강 발송완료' / '✅ 합산 발송완료' · 미발송 '미발송' */
  MT.sentBadgeText = function (mode, sent) { return sent ? ('✅ ' + MT.sentBadgeLabel(mode)) : '미발송'; };
  /** 보냄 체크 토글 버튼 글자 — regular 는 기존 그대로 · special/combined 는 모드 이름을 붙여 혼동 방지 */
  MT.sentToggleLabels = function (mode, sent) {
    var md = MT.parseBillMode(mode);
    if (md === 'regular') return { on: '✅ 보냄 체크 해제', off: '⬜ 보냄 체크' };
    var nm = (md === 'special') ? '특강' : '합산';
    return { on: '✅ ' + nm + ' 보냄 해제', off: '⬜ ' + nm + ' 보냄 체크' };
  };
  /** v23 — 모드별 발송완료 판정 (정규 보냄 = 발송기록 log · 특강 보냄 = 특강결제 record.specialSent[월])
   *   · regular : 정규 보냄(log.status === '보냄')만
   *   · special : 그 달 특강 발송완료(paysMap[이름].specialSent[월])만 — 정규 보냄과 무관
   *   · combined: 정규 보냄 && (특강 청구가 있으면 특강 보냄까지) — 합산 문자를 보내면 둘 다 보냄으로 기록
   *  → { sent: boolean, sentAt: 'YYYY-MM-DD HH:MM' | '' } */
  MT.sentInfoForMode = function (mode, month, student, log, paysMap) {
    var md = MT.parseBillMode(mode);
    var name = student && student.name ? student.name : '';
    var regSent = MT.statusOf(log) === '보냄';
    var regAt = (regSent && log && log.sentAt) ? String(log.sentAt).trim() : '';
    var spAt = MT.specialSentAt(paysMap, month, name);
    var spSent = !!spAt;
    if (md === 'special') return { sent: spSent, sentAt: spAt };
    if (md === 'combined') {
      var hasSp = MT.specialOf(student) > 0;
      var ok = hasSp ? (regSent && spSent) : regSent;
      var at = '';
      if (ok) {
        if (regSent && spSent) at = (regAt >= spAt) ? regAt : spAt;
        else if (regSent) at = regAt;
        else at = spAt;
      }
      return { sent: ok, sentAt: at };
    }
    return { sent: regSent, sentAt: regAt };
  };
  /** v23 — 모드별 발송완료를 반영한 보기용 발송기록 맵 (기존 filterStudents · counts · stats 에 그대로 전달) */
  MT.sentViewLogMap = function (students, logMap, paysMap, month, mode) {
    var out = {};
    (students || []).forEach(function (s) {
      if (!s || !s.name) return;
      var lg = logMap ? logMap[s.name] : null;
      var info = MT.sentInfoForMode(mode, month, s, lg, paysMap);
      out[s.name] = {
        month: (lg && lg.month) || month, student: s.name,
        noticeIds: (lg && lg.noticeIds) ? lg.noticeIds : [],
        memo: (lg && lg.memo) || '',
        status: info.sent ? '보냄' : '미발송',
        sentAt: info.sentAt || ''
      };
    });
    return out;
  };

  /* ───── v14 · 자주 쓰는 메모 빠른 칩 ───── */
  /** 빠른 메모 칩 목록 localStorage 키 · 기본 프리셋 4개 · 구분자 · 최대 길이 */
  MT.MEMO_CHIPS_KEY = 'mjt_memo_chips_v1';
  MT.DEFAULT_MEMO_CHIPS = ['특강비 포함', '교재비 별도', '보강 반영', '형제 합산'];
  MT.MEMO_SEP = ' · ';
  MT.MEMO_MAX_LEN = 200;
  MT.MEMO_CHIP_MAX = 30;

  /** 저장된 칩 목록 정리 — 문자열(JSON)·배열 모두 받아 앞뒤 공백 제거 · 빈 값·중복 제거 · 24자 제한 · 최대 30개.
   *  값이 없거나(undefined/null) 망가진 JSON 이면 기본 프리셋 4개, 빈 배열([])은 ‘칩 없음’ 그대로 반환합니다. */
  MT.parseMemoChips = function (raw) {
    if (raw === undefined || raw === null) return MT.DEFAULT_MEMO_CHIPS.slice();
    var arr = raw;
    if (typeof raw === 'string') {
      try { arr = JSON.parse(raw); } catch (e) { return MT.DEFAULT_MEMO_CHIPS.slice(); }
    }
    if (Object.prototype.toString.call(arr) !== '[object Array]') return MT.DEFAULT_MEMO_CHIPS.slice();
    var out = [], seen = {};
    for (var i = 0; i < arr.length && out.length < MT.MEMO_CHIP_MAX; i++) {
      var s = String(arr[i] == null ? '' : arr[i]).replace(/\s+/g, ' ').trim().slice(0, 24);
      if (!s || seen[s]) continue;
      seen[s] = true;
      out.push(s);
    }
    return out;
  };

  /** 메모 문자열 → '·' 로 나눈 조각(앞뒤 공백 제거 · 빈 조각 제외) */
  MT.memoSegments = function (memo) {
    var out = [];
    String(memo == null ? '' : memo).split('·').forEach(function (x) {
      var s = x.replace(/\s+/g, ' ').trim();
      if (s) out.push(s);
    });
    return out;
  };

  /** 메모에 이 칩 문구가 조각으로 들어 있는지 (예: '특강비 포함' / '학부모 요청 · 특강비 포함') */
  MT.memoHasChip = function (memo, phrase) {
    var p = String(phrase == null ? '' : phrase).replace(/\s+/g, ' ').trim();
    if (!p) return false;
    return MT.memoSegments(memo).indexOf(p) >= 0;
  };

  /** 칩 클릭 — 메모에 없으면 끝에 ' · 문구' 로 이어 붙이고, 이미 같은 문구가 있으면 그 조각만 뺍니다 */
  MT.memoToggleChip = function (memo, phrase) {
    var p = String(phrase == null ? '' : phrase).replace(/\s+/g, ' ').trim();
    var segs = MT.memoSegments(memo);
    if (!p) return segs.join(MT.MEMO_SEP);
    var at = segs.indexOf(p);
    if (at >= 0) segs.splice(at, 1); else segs.push(p);
    return segs.join(MT.MEMO_SEP);
  };

  /** 칩 목록에 문구 추가 → { ok, chips, phrase?, reason?: 'empty' | 'dup' | 'full' } */
  MT.memoChipAdd = function (chips, phrase) {
    var p = String(phrase == null ? '' : phrase).replace(/\s+/g, ' ').trim().slice(0, 24);
    var list = MT.parseMemoChips(chips);
    if (!p) return { ok: false, reason: 'empty', chips: list };
    if (list.indexOf(p) >= 0) return { ok: false, reason: 'dup', chips: list };
    if (list.length >= MT.MEMO_CHIP_MAX) return { ok: false, reason: 'full', chips: list };
    list.push(p);
    return { ok: true, chips: list, phrase: p };
  };

  /** 칩 목록에서 문구 삭제 (없으면 그대로) */
  MT.memoChipRemove = function (chips, phrase) {
    var p = String(phrase == null ? '' : phrase).replace(/\s+/g, ' ').trim();
    return MT.parseMemoChips(chips).filter(function (c) { return c !== p; });
  };

  /** 연락처 탭 [{name, phone}] → { 이름: '01012345678' (숫자만) } 맵 (번호가 빈 학생은 빈 문자열) */
  MT.contactPhoneMap = function (contacts) {
    var m = {};
    (contacts || []).forEach(function (c) {
      if (!c || !c.name) return;
      m[String(c.name).trim()] = MT.digits(c.phone);
    });
    return m;
  };
  /** 이 학생에게 학부모 연락처가 있는지 (맵 기준) */
  MT.hasContact = function (name, phoneMap) {
    return !!(phoneMap && phoneMap[name]);
  };
  /** 학부모 연락처가 비어 있는 학생 수 */
  MT.noContactCount = function (students, contacts) {
    var pm = MT.contactPhoneMap(contacts), n = 0;
    (students || []).forEach(function (s) { if (s && !pm[s.name]) n++; });
    return n;
  };
  /** 📒 바인더 일괄 관리 초기 선택값 { 이름: 목표 바인더 금액 } — 5,000원이면 5000, 아니면 현재 값 그대로(변경 없음) */
  MT.binderSelInit = function (students) {
    var sel = {};
    (students || []).forEach(function (s) {
      if (!s || !s.name) return;
      var b = Number(s.binder) || 0;
      sel[s.name] = (b === MT.BINDER_AMOUNT) ? MT.BINDER_AMOUNT : b;
    });
    return sel;
  };
  /** 체크박스 토글: 5,000원 ↔ 0원 */
  MT.binderToggle = function (cur) { return (Number(cur) === MT.BINDER_AMOUNT) ? 0 : MT.BINDER_AMOUNT; };
  /** 현재 저장값과 선택값이 다른 학생만 updates [{ student, binder }] 로 (변경 학생만 일괄 저장) */
  MT.binderUpdates = function (students, sel) {
    var out = [];
    (students || []).forEach(function (s) {
      if (!s || !s.name) return;
      if (!sel || !Object.prototype.hasOwnProperty.call(sel, s.name)) return;
      var want = MT.amountInt(sel[s.name]);
      var cur = MT.amountInt(s.binder);
      if (want !== cur) out.push({ student: s.name, binder: want });
    });
    return out;
  };
  /** 선택값이 5,000원으로 체크된 학생 수 */
  MT.binderCheckedCount = function (students, sel) {
    var n = 0;
    (students || []).forEach(function (s) { if (s && sel && Number(sel[s.name]) === MT.BINDER_AMOUNT) n++; });
    return n;
  };

  /* ───── v7 · 진도관리앱 학생 불러오기 · 휴원/퇴원 자동 숨김 ───── */
  /** 진도관리앱(학생DB) 상태가 휴원·퇴원이면 교육비 앱에서 자동으로 숨김 */
  MT.isProgressHidden = function (status) {
    var s = String(status == null ? '' : status).replace(/\s+/g, '');
    return s === '휴원' || s === '퇴원';
  };

  /** 화면·건수·일괄발송 대상에 쓸 학생 목록 — 휴원·퇴원 학생을 뺌 (progressStatus 가 없는 기존 캐시는 그대로 보임) */
  MT.visibleStudents = function (students) {
    return (students || []).filter(function (s) { return !MT.isProgressHidden(s && s.progressStatus); });
  };

  /** 자동으로 숨긴 휴원·퇴원 학생 목록 */
  MT.hiddenStudents = function (students) {
    return (students || []).filter(function (s) { return MT.isProgressHidden(s && s.progressStatus); });
  };

  /** 학생 불러오기 모달의 단가 기본값 — 50만원 */
  MT.IMPORT_FEE_DEFAULT = 500000;

  /** 불러오기 목록에서 체크된 학생만 apiAddStudents items 로 변환: rows=[{name, fee, checked}] → [{name, tuition, binder:0}] */
  MT.importPayloadItems = function (rows) {
    var out = [];
    (rows || []).forEach(function (r) {
      if (!r || !r.checked) return;
      var name = String(r.name == null ? '' : r.name).trim();
      if (!name) return;
      out.push({ name: name, tuition: MT.amountInt(r.fee), binder: 0 });
    });
    return out;
  };

  /** 프리셋 칩 이름: 400000 → "40만", 5000 → "5,000원" */
  MT.feePresetLabel = function (n) {
    var v = Math.round(Number(n) || 0);
    if (v > 0 && v % 10000 === 0) return (v / 10000) + '만';
    return MT.fmtWon(v);
  };

  /** 금액 입력값 → 0 이상 정수 (빈칸·음수·숫자 아님은 0) */
  MT.amountInt = function (v) {
    var s = String(v == null ? '' : v).trim();
    if (s.charAt(0) === '-') return 0;
    var n = Math.round(Number(s.replace(/[^0-9]/g, '') || 0));
    return (isFinite(n) && n > 0) ? n : 0;
  };

  /** 금액 합계 = 교육비 + 미납액 + 바인더 + 특강(v16 · special 생략 시 0) */
  MT.amountTotal = function (fee, unpaid, binder, special) {
    return MT.amountInt(fee) + MT.amountInt(unpaid) + MT.amountInt(binder) + MT.amountInt(special);
  };

  /** 마무리 인사말 기본값 — 설정에 값이 없을 때 문자 맨 마지막에 붙습니다 (빈 문자열로 저장하면 안 붙음) */
  MT.DEFAULT_GREETING = '항상 믿고 보내주셔서 감사합니다. 다음 달에도 아이의 성장을 위해 최선을 다하겠습니다.';

  /** 숫자 → "500,000원" (음수는 -500,000원) */
  MT.fmtWon = function (n) {
    var v = Math.round(Number(n) || 0);
    var neg = v < 0;
    var s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + s + '원';
  };

  MT.digits = function (s) { return String(s == null ? '' : s).replace(/[^0-9]/g, ''); };

  /** 빈 번호는 허용, 있으면 숫자 9~15자리 */
  MT.validPhone = function (phone) {
    var p = String(phone == null ? '' : phone).trim();
    if (!p) return true;
    if (!/^[0-9+\-\s()]+$/.test(p)) return false;
    var d = MT.digits(p);
    return d.length >= 9 && d.length <= 15;
  };

  /** sms: 앱에 넘길 본문 — 반각 & 는 삼성 메시지 앱이 주소 구분자로 오해해 그 뒤를 잘라내므로 전각 ＆(U+FF06)로 바꿔 넣습니다 */
  MT.smsBody = function (text) { return String(text == null ? '' : text).replace(/&/g, '＆'); };

  /** 휴대폰 문자 앱에 넘길 주소. Android 는 sms:번호?body=, iOS 는 sms:번호&body= */
  MT.smsHref = function (phone, text, isIOS) {
    var d = MT.digits(phone);
    var body = encodeURIComponent(MT.smsBody(text));
    return isIOS ? ('sms:' + d + '&body=' + body) : ('sms:' + d + '?body=' + body);
  };

  /** EUC-KR 근사 바이트 수: 한글·한자 등 127 초과는 2바이트, 나머지 1바이트 */
  MT.byteLen = function (s) {
    s = String(s == null ? '' : s);
    var n = 0;
    for (var i = 0; i < s.length; i++) n += (s.charCodeAt(i) > 127 ? 2 : 1);
    return n;
  };
  MT.smsKind = function (text) { return MT.byteLen(text) <= 90 ? 'SMS' : 'LMS'; };

  var CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  MT.chosung = function (str) {
    var s = String(str == null ? '' : str), out = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 0xAC00 && c <= 0xD7A3) out += CHO[Math.floor((c - 0xAC00) / 588)];
      else out += s.charAt(i);
    }
    return out;
  };

  /** 이름 또는 초성으로 검색어 포함 여부 */
  MT.matches = function (name, query) {
    var q = String(query == null ? '' : query).replace(/\s+/g, '').toLowerCase();
    if (!q) return true;
    var n = String(name == null ? '' : name);
    var flat = n.replace(/\s+/g, '').toLowerCase();
    var cho = MT.chosung(n).replace(/\s+/g, '').toLowerCase();
    return flat.indexOf(q) >= 0 || cho.indexOf(q) >= 0;
  };

  MT.parseIds = function (v) {
    var arr = [];
    if (Object.prototype.toString.call(v) === '[object Array]') arr = v;
    else if (typeof v === 'string') arr = v.split(',');
    var out = [], seen = {};
    for (var i = 0; i < arr.length; i++) {
      var s = String(arr[i] == null ? '' : arr[i]).trim();
      if (!s || seen[s]) continue;
      seen[s] = true;
      out.push(s);
    }
    return out;
  };
  MT.joinIds = function (arr) { return MT.parseIds(arr).join(','); };

  /** 발송기록 배열(한 달) → {학생: log} */
  MT.logMap = function (logs) {
    var m = {};
    (logs || []).forEach(function (l) { if (l && l.student) m[l.student] = l; });
    return m;
  };

  MT.defaultNoticeIds = function (templates) {
    var out = [];
    (templates || []).forEach(function (t) { if (t && t.isDefault) out.push(String(t.id)); });
    return out;
  };

  /** 학생 카드에 선택 표시할 공지 id 목록: 저장된 기록이 있으면 그 값, 없으면 기본 공지 */
  MT.resolveNoticeIds = function (name, logMap, templates) {
    var log = logMap ? logMap[name] : null;
    if (!log) return MT.defaultNoticeIds(templates);
    var known = {};
    (templates || []).forEach(function (t) { known[String(t.id)] = true; });
    return MT.parseIds(log.noticeIds).filter(function (id) { return known[id]; });
  };

  MT.statusOf = function (log) { return (log && log.status === '보냄') ? '보냄' : '미발송'; };

  /** 미납 있음 = 미납액 또는 바인더가 0 이 아님 */
  MT.hasUnpaid = function (stu) { return Number(stu && stu.unpaid || 0) > 0 || Number(stu && stu.binder || 0) > 0; };

  MT.filterStudents = function (students, logMap, filter, query, contacts) {
    var pm = (filter === '연락처 없음') ? MT.contactPhoneMap(contacts) : null;
    return (students || []).filter(function (s) {
      if (filter === '미발송' && MT.statusOf(logMap[s.name]) === '보냄') return false;
      if (filter === '보냄' && MT.statusOf(logMap[s.name]) !== '보냄') return false;
      if (filter === '미납 있음' && !MT.hasUnpaid(s)) return false;
      if (filter === '연락처 없음' && MT.hasContact(s.name, pm)) return false;
      return MT.matches(s.name, query);
    });
  };

  MT.counts = function (students, logMap, contacts) {
    var c = { total: 0, sent: 0, unsent: 0, unpaid: 0, noContact: 0 };
    var pm = MT.contactPhoneMap(contacts);
    (students || []).forEach(function (s) {
      c.total++;
      if (MT.statusOf(logMap[s.name]) === '보냄') c.sent++; else c.unsent++;
      if (MT.hasUnpaid(s)) c.unpaid++;
      if (!MT.hasContact(s.name, pm)) c.noContact++;
    });
    return c;
  };

  /**
   * 최종 문자 문구 조립 (v4 — 마무리 인사말 추가).
   *   options = { settings:{학원명,입금계좌(결제 방법 안내),납부기한문구,마무리인사말}, month:'12월',
   *               student:{name,fee,unpaid,binder,total}, templates:[선택한 공지 {name,content}], memo:'' }
   *   순서: 인사 첫 줄 → 금액 영역(미납·바인더 0원도 3줄 모두) → 공지사항(맨 위에 학생별 메모 ※) → ▶ 결제 방법·납부기한 → 마무리 인사말(맨 마지막)
   *   v18 — 학생별 메모는 학부모가 바로 볼 수 있게 공지사항 블록의 가장 위(공지 본문보다 위)에 둡니다.
   *          메모가 비어 있으면 공지사항 상단에 빈 줄·빈 제목이 남지 않습니다.
   *   마무리인사말 키가 없으면(설정 미응답) MT.DEFAULT_GREETING, 빈 문자열이면 인사말 없음.
   */
  MT.buildMessage = function (o) {
    o = o || {};
    var st = o.settings || {};
    var stu = o.student || {};
    var lines = [];
    lines.push(String(stu.name || '') + ' 학생의 교육비 및 공지사항입니다.');
    lines.push('');
    lines.push('▶ 교육비: ' + MT.fmtWon(stu.fee));
    lines.push('▶ 미납: ' + MT.fmtWon(stu.unpaid));
    lines.push('▶ 바인더: ' + MT.fmtWon(stu.binder));
    var spLine = MT.specialLine(stu.special, stu.specialKind);   // v16 — 특강 > 0 일 때만 '▶ 특강(4회): 200,000원' · v22 — 청구 구분
    if (spLine) lines.push(spLine);
    lines.push('--------------------');
    lines.push('✔ 합계: ' + MT.fmtWon(MT.studentTotal(stu)));
    var memo = String(o.memo || '').trim();
    var contents = [];
    (o.templates || []).forEach(function (t) {
      var c = String(t && t.content != null ? t.content : '').trim();
      if (c) contents.push(c);
    });
    // v18 — 메모는 공지사항 블록의 가장 위(공지 본문보다 위)에. 메모·공지 둘 다 없으면 블록 자체가 없음
    if (memo || contents.length) {
      lines.push('');
      lines.push('===== 공지사항 =====');
      if (memo) lines.push('※ ' + memo);
      if (memo && contents.length) lines.push('');
      if (contents.length) lines.push(contents.join('\n\n'));
    }
    var payLine = MT.payGuideLine(st);   // v25 — 💳 결제 방법 안내가 있을 때만 '▶ 결제 방법: …' (비면 아무 줄도 붙이지 않음)
    var due = String(st['납부기한문구'] || '').trim();
    if (payLine || due) {
      lines.push('');
      if (payLine) lines.push(payLine);
      if (due) lines.push('납부기한: ' + due);
    }
    var greetRaw = st['마무리인사말'];
    if (greetRaw === undefined || greetRaw === null) greetRaw = MT.DEFAULT_GREETING;
    var greeting = String(greetRaw).trim();
    if (greeting) {
      lines.push('');
      lines.push(greeting);
    }
    return lines.join('\n');
  };

  /** ctx = {settings, month, templates, logMap, remind?} → 그 학생의 최종 문구
   *  v15 — ctx.remind=true(🔔 리마인드 모드)면 미납 재안내(리마인드) 문구로 자동 전환 */
  MT.messageFor = function (student, ctx) {
    ctx = ctx || {};
    var mode = (ctx.mode == null) ? 'combined' : MT.parseBillMode(ctx.mode);   // v20 — mode 생략은 기존 합산 문구 그대로
    var log = ctx.logMap ? ctx.logMap[student.name] : null;
    var ids = MT.resolveNoticeIds(student.name, ctx.logMap, ctx.templates);
    var sel = [];
    (ctx.templates || []).forEach(function (t) { if (ids.indexOf(String(t.id)) >= 0) sel.push(t); });
    if (mode === 'special') {
      return MT.buildSpecialMessage({ settings: ctx.settings, month: ctx.month, student: student, templates: sel, memo: log ? log.memo : '' });
    }
    var inc = (mode === 'regular') && MT.includeHas(ctx.includeSpecial, student.name);   // v21 — 학생별 특강 포함
    if (ctx.remind) {
      return MT.buildReminderMessage({ settings: ctx.settings, month: ctx.month, student: student, mode: mode, includeSpecial: inc });
    }
    var opts = { settings: ctx.settings, month: ctx.month, student: student, templates: sel, memo: log ? log.memo : '', includeSpecial: inc };
    if (mode === 'regular') return MT.buildRegularMessage(opts);
    return MT.buildMessage(opts);
  };

  MT.csvEscape = function (v) {
    var s = String(v == null ? '' : v);
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  };

  /** 단체문자 사이트 업로드용 CSV (학생,연락처,발송문구) — 연락처가 있는 학생만 */
  MT.buildCsv = function (students, ctx) {
    var phoneOf = {};
    (ctx.contacts || []).forEach(function (c) { if (c && c.name) phoneOf[c.name] = c.phone || ''; });
    var rows = [['학생', '연락처', '발송문구'].map(MT.csvEscape).join(',')];
    var count = 0, skipped = 0;
    (students || []).forEach(function (s) {
      var phone = String(phoneOf[s.name] || '').trim();
      if (!MT.digits(phone)) { skipped++; return; }
      count++;
      rows.push([s.name, phone, MT.messageFor(s, ctx)].map(MT.csvEscape).join(','));
    });
    return { text: '\uFEFF' + rows.join('\r\n'), count: count, skipped: skipped };
  };

  MT.csvFileName = function (month, now) {
    var d = now || new Date();
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    return '엠앤제이_교육비문자_' + month + '_' + d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + '.csv';
  };

  MT.monthNum = function (name) { return parseInt(String(name || '').replace('월', ''), 10); };
  MT.nextMonthName = function (name) {
    var n = MT.monthNum(name);
    if (!n) return '';
    return ((n % 12) + 1) + '월';
  };
  MT.monthIdx = function (name) { return (MT.monthNum(name) + 9) % 12; };
  MT.sortMonths = function (names) {
    return (names || []).slice().sort(function (a, b) { return MT.monthIdx(a) - MT.monthIdx(b); });
  };

  MT.isIOS = function (ua) { return /iPad|iPhone|iPod/.test(String(ua || '')); };

  MT.esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  /* ───── v26 · 학생 카드 접힘 시작 (처음엔 모두 접힘 · 접힌 헤더에 핵심만 · 모두 펼치기/접기) ───── */
  /** v26 — 검색어가 있고 결과가 딱 1명이면 그 학생 카드를 자동으로 펼침(대상 이름) · 아니면 '' */
  MT.searchAutoExpandName = function (query, shown) {
    var q = String(query == null ? '' : query).trim();
    if (!q || !shown || shown.length !== 1) return '';
    var s = shown[0];
    return (s && s.name) ? String(s.name) : '';
  };
  /** v26 — 카드 목록 위 펼침 안내 글자 — '36명 모두 접힘' · '36명 모두 펼침' · '펼침 1 / 36명' · 빈 목록 '' */
  MT.expandNoteText = function (total, open) {
    total = Math.max(0, Math.round(Number(total) || 0));
    open = Math.max(0, Math.min(total, Math.round(Number(open) || 0)));
    if (!total) return '';
    if (!open) return total + '명 모두 접힘';
    if (open === total) return total + '명 모두 펼침';
    return '펼침 ' + open + ' / ' + total + '명';
  };

  /* ───── v27 · 📋 발송 이력 보관 (발송이력 탭 · 문자 앱 열기 / 보냄 체크 순간 기록 · 통신사 전송 완료 확인 아님) ───── */
  /** 화면에 먼저 보여 줄 최근 기록 수 (나머지는 '전체 N건 보기') */
  MT.SEND_HIST_TOP = 3;
  /** 기록 한 줄 본문 미리보기 최대 글자 수 */
  MT.SEND_HIST_PREVIEW_LEN = 46;
  /** 30초 중복 연타 방어 창 (서버 CFG.SEND_HISTORY.DEDUPE_SEC 와 같은 값) */
  MT.SEND_HIST_DEDUPE_SEC = 30;

  /** 'YYYY-MM-DD HH:MM(:SS)' (KST) → epoch ms (형식이 다르면 NaN) */
  MT.stampMs = function (at) {
    var m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(String(at == null ? '' : at).trim());
    if (!m) return NaN;
    return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 9, +m[5], +(m[6] || 0));
  };
  /** 기록 시각 표기 — '2026-12-26 23:45:10' → '12/26 23:45' (형식이 다르면 원문 그대로) */
  MT.sendHistAtText = function (at) {
    var s = String(at == null ? '' : at).trim();
    var m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(s);
    if (!m) return s;
    return m[2] + '/' + m[3] + ' ' + m[4] + ':' + m[5];
  };
  /** 기록 구분 이름 — 정규 · 정규+특강 · 특강 · 합산 · 리마인드 · 합산 리마인드 */
  MT.sendKindLabel = function (mode, remind, includeSpecial) {
    var md = MT.parseBillMode(mode);
    if (md === 'special') return '특강';
    if (remind) return md === 'combined' ? '합산 리마인드' : '리마인드';
    if (md === 'combined') return '합산';
    return includeSpecial ? '정규+특강' : '정규';
  };
  /** 본문 미리보기 한 줄 — 줄바꿈·여러 공백을 한 칸으로 접고 maxLen 자를 넘으면 '…' */
  MT.sendHistPreview = function (message, maxLen) {
    var s = String(message == null ? '' : message).replace(/\s+/g, ' ').trim();
    var n = (maxLen == null) ? MT.SEND_HIST_PREVIEW_LEN : maxLen;
    if (n > 0 && s.length > n) s = s.slice(0, n - 1).replace(/\s+$/, '') + '…';
    return s;
  };
  /** 한 학생의 보낸 기록 — 최신순(at 내림차순 · 같으면 나중에 들어온 행 먼저) · month 가 있으면 그 달 것만 */
  MT.sendHistoryFor = function (list, name, month) {
    var hit = [];
    (list || []).forEach(function (r, i) {
      if (!r || !r.student || r.student !== name) return;
      if (month && r.month && r.month !== month) return;
      hit.push({ r: r, i: i });
    });
    hit.sort(function (a, b) {
      var ta = String(a.r.at || ''), tb = String(b.r.at || '');
      if (ta !== tb) return ta < tb ? 1 : -1;
      return b.i - a.i;
    });
    return hit.map(function (x) { return x.r; });
  };
  /** 기록 한 줄 라벨 — '12/26 23:45 · 정규 · 350,000원' */
  MT.sendHistLine = function (rec) {
    if (!rec) return '';
    var parts = [MT.sendHistAtText(rec.at)];
    if (rec.kind) parts.push(String(rec.kind));
    parts.push(MT.fmtWon(MT.amountInt(rec.amount)));
    return parts.join(' · ');
  };
  /** 보낸 기록 머리 글자 — '📋 보낸 기록 3건' · 0건이면 '보낸 기록 없음' */
  MT.sendHistTitle = function (count) {
    var n = Math.max(0, Math.round(Number(count) || 0));
    return n ? ('📋 보낸 기록 ' + n + '건') : '보낸 기록 없음';
  };
  /** 화면에 보여 줄 기록 — 기본 최근 3건 · showAll 이면 전체 */
  MT.sendHistVisible = function (records, showAll) {
    var list = records || [];
    if (showAll || list.length <= MT.SEND_HIST_TOP) return list.slice();
    return list.slice(0, MT.SEND_HIST_TOP);
  };
  /** 중복 연타 방어 키 — 같은 학생·대상월·구분·본문(공백 정리) */
  MT.sendHistDedupeKey = function (month, name, kind, message) {
    return [String(month == null ? '' : month), String(name == null ? '' : name), String(kind == null ? '' : kind),
      String(message == null ? '' : message).replace(/\r\n?/g, '\n').replace(/\s+/g, ' ').trim()].join('|');
  };
  /** nowMs 기준 sec 초 안에 같은 키(같은 학생·월·구분·본문) 기록이 이미 있으면 그 기록 — 없으면 null */
  MT.sendHistRecentDup = function (list, month, name, kind, message, nowMs, sec) {
    var win = (sec == null ? MT.SEND_HIST_DEDUPE_SEC : sec) * 1000;
    var key = MT.sendHistDedupeKey(month, name, kind, message);
    var now = (nowMs == null) ? Date.now() : nowMs;
    var hit = null;
    (list || []).forEach(function (r) {
      if (!r || hit) return;
      if (MT.sendHistDedupeKey(r.month, r.student, r.kind, r.message) !== key) return;
      var ms = MT.stampMs(r.at);
      if (isNaN(ms)) return;
      if (Math.abs(now - ms) <= win) hit = r;
    });
    return hit;
  };

  root.MT = MT;
  if (typeof module !== 'undefined' && module.exports) module.exports = MT;
})(typeof window !== 'undefined' ? window : globalThis);
