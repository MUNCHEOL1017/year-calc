/* app.js — 연말정산 막차 계산기 (독립 실행 웹 버전)
 * 계산식·문구·기본값은 Pickle 프로토타입(mini-apps/yearend-limit-calc/index.html) 및
 * 앱인토스 빌드(build/apps-in-toss-yearend-calc)와 동일합니다. (2026년 귀속 세법 기준)
 * 의존성 없음 · 외부 요청 없음 · 입력값은 이 브라우저 localStorage(yt2_*)에만 저장.
 * 제휴 슬롯은 config/affiliates.js 의 window.AFFILIATE_SLOTS 로 렌더합니다.
 */
(function () {
  "use strict";

  // ── 계산 로직 (프로토타입 그대로) ─────────────────────────────────────────
  var DEFAULTS = {
    income: "low",
    house: "none",
    kids: "0",
    marriage: "no",
    birth: "0",
    pension: 0,
    irp: 0,
    isa: 0,
    hometown: 0,
    housing: 0,
  };

  // 2026년 귀속 납입은 12/31까지. 지난 뒤에는 입금 안내를 마감 안내로 바꾼다.
  var CLOSED = Date.now() >= Date.parse("2027-01-01T00:00:00+09:00");
  // 권장 시한(12/30 오전)이 지나면 '12/30까지' 대신 '12/31 마감'만 안내한다.
  var LATE = Date.now() >= Date.parse("2026-12-30T12:00:00+09:00");
  var LAST_DAY = Date.parse("2026-12-31T00:00:00+09:00");
  // 화면을 켜 둔 채 시각이 지나면, 돌아올 때 새로 불러온다(입력값은 저장돼 있음)
  function phase() {
    var t = Date.now();
    return [Date.parse("2026-12-30T12:00:00+09:00"), LAST_DAY, Date.parse("2027-01-01T00:00:00+09:00")]
      .filter(function (x) { return t >= x; }).length;
  }
  var PHASE = phase();
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && phase() !== PHASE) location.reload();
  });
  var PAY = LATE
    ? "12/31이 법정 마감이에요. 금융사 마감 시각을 먼저 확인하고 입금하세요."
    : "12/30(수) 오전까지 입금을 권장해요(법정 마감 12/31, 금융사별 마감 시각 확인).";
  var ISA_WARN = (CLOSED ? "확인" : "추가 입금 전 확인") +
    ": ISA 전환금도 연금계좌 납입액에 포함돼(소득세법 제59조의3 ③) 한도를 이미 채웠을 수 있어요. '남은 금액'에는 전환금이 빠져 있으니 홈택스 연말정산 " +
    (CLOSED ? "자료나 국세청 126에서 확인하세요." : "미리보기나 국세청 126에서 먼저 확인하세요.");

  function won(n) {
    return Math.round(n).toLocaleString("ko-KR");
  }

  // 지방소득세까지 포함한 절감액 (연금계좌 16.5%·13.2%와 같은 기준)
  function hometownCredit(amount) {
    if (amount <= 0) return 0;
    var a = Math.min(amount, 20000000); // 연간 기부 한도 2,000만 원
    if (a <= 100000) return a;
    if (a <= 200000) return 100000 + (a - 100000) * 0.44;
    return 144000 + (a - 200000) * 0.165;
  }

  function kidsCredit(k) {
    if (k === "1") return 250000;
    if (k === "2") return 550000;
    if (k === "3") return 950000;
    if (k === "4") return 1350000;
    return 0;
  }

  function birthCredit(b) {
    if (b === "1") return 300000;
    if (b === "2") return 500000;
    if (b === "3") return 700000;
    return 0;
  }

  function compute(state) {
    var rate = state.income === "low" ? 0.165 : 0.132;
    var penElig = Math.min(state.pension, 6000000);
    var totalElig = Math.min(penElig + state.irp, 9000000);
    var remain = Math.max(0, 9000000 - totalElig);
    var isaAdd = Math.min(state.isa * 0.1, 3000000);
    var htCredit = hometownCredit(state.hometown);
    var kids = kidsCredit(state.kids);
    var marriage = state.marriage === "yes" ? 500000 : 0;
    var birth = birthCredit(state.birth);
    var familyCredit = kids + marriage + birth;
    var penSave = (totalElig + isaAdd) * rate;
    var totalAnnual = state.pension + state.irp;
    var fillable = Math.min(remain, Math.max(0, 18000000 - totalAnnual)); // 연간 납입 한도 1,800만
    var extraSave = fillable * rate;
    var isNone = state.house === "none";
    var hElig = Math.min(state.housing, 3000000);
    var housingOk = isNone && state.income !== "high"; // 총급여 7,000만 원 초과는 대상 아님
    var housingOffReason = !isNone ? "주택 보유" : "총급여 7,000만 원 초과";
    var housingDeduct = housingOk ? hElig * 0.4 : 0;
    var expectedSave = penSave + htCredit + familyCredit;

    var recs = [];
    if (remain > 0 && fillable === 0) {
      recs.push({ t: "2026년 납입 한도 1,800만 원 도달", s: "연금저축·IRP에 더 넣을 수 없어요", v: "추가 없음", good: false });
    } else if (remain > 0) {
      var fillPension = Math.min(fillable, Math.max(0, 6000000 - state.pension));
      var fillIrp = Math.max(0, fillable - fillPension);
      if (fillPension > 0) {
        recs.push({ t: "연금저축 우선 입금", s: "600만 한도 안 · 중간에 빼면 세금 있음", v: "+" + won(fillPension) + "원", good: true });
      }
      if (fillIrp > 0) {
        recs.push({ t: "개인형 IRP 추가 입금", s: "나머지 900만 한도 채우기", v: "+" + won(fillIrp) + "원", good: true });
      }
    } else {
      recs.push({ t: "연금저축 · IRP 세액공제 한도 완료", s: "2026년분은 더 넣을 필요 없어요", v: "900만 달성", good: true });
    }
    if (state.hometown < 100000) {
      recs.push({ t: "고향사랑기부제 10만 채우기", s: "전액 공제 + 3만 원 상당 답례품", v: "+" + won(100000 - state.hometown) + "원", good: false });
    }
    if (housingOk && state.housing < 3000000) {
      recs.push({ t: "주택청약저축 추가 입금", s: "무주택 세대주(배우자)만 · 소득공제 40%", v: "+" + won(3000000 - state.housing) + "원", good: false });
    }
    if (familyCredit > 0) {
      recs.push({ t: "가족·혼인·출산 정액 세액공제 반영", s: "자녀(9세+·2017년생 제외)·혼인·출산", v: "+" + won(familyCredit) + "원", good: true });
    }

    return {
      rate: rate,
      penElig: penElig,
      totalElig: totalElig,
      remain: remain,
      fillable: fillable,
      isaAdd: isaAdd,
      htCredit: htCredit,
      kids: kids,
      marriage: marriage,
      birth: birth,
      familyCredit: familyCredit,
      penSave: penSave,
      extraSave: extraSave,
      totalAnnual: totalAnnual,
      isNone: isNone,
      housingOk: housingOk,
      housingOffReason: housingOffReason,
      hElig: hElig,
      housingDeduct: housingDeduct,
      expectedSave: expectedSave,
      recs: recs,
    };
  }

  function buildSteps(state, c) {
    var steps = [];

    // ① 연금저축 600만까지
    var roomPension = Math.max(0, 6000000 - state.pension);
    var fillPension = c.fillable > 0 ? Math.min(c.fillable, roomPension) : 0;
    if (state.pension >= 6000000) {
      steps.push({ n: 1, t: "연금저축 600만 원까지", d: "단독 한도 완료", v: "완료", done: true });
    } else if (fillPension > 0) {
      steps.push({ n: 1, t: "연금저축 600만 원까지", d: "IRP보다 중도 인출이 쉬운 편 (빼면 세금 있음)", v: "+" + won(fillPension) + "원", done: false });
    } else {
      steps.push({ n: 1, t: "연금저축 600만 원까지", d: c.remain > 0 ? "연간 납입 한도 1,800만 원에 도달했어요" : "합산 900만 원 한도가 먼저 찼어요", v: "추가 없음", done: true });
    }

    // ② IRP로 합산 900만까지
    var fillIrp = Math.max(0, c.fillable - fillPension);
    if (c.remain === 0) {
      steps.push({ n: 2, t: "IRP로 합산 900만 원까지", d: "연금계좌 세액공제 한도 완료", v: "완료", done: true });
    } else if (fillIrp > 0) {
      steps.push({ n: 2, t: "IRP로 합산 900만 원까지", d: "연금저축을 채운 뒤 남은 한도", v: "+" + won(fillIrp) + "원", done: false });
    } else if (c.fillable < c.remain && fillPension === 0) {
      steps.push({ n: 2, t: "IRP로 합산 900만 원까지", d: "연간 납입 한도 1,800만 원에 도달했어요", v: "추가 없음", done: true });
    } else {
      steps.push({ n: 2, t: "IRP로 합산 900만 원까지", d: "연금저축만으로 900만 원 한도를 채울 수 있어요", v: "IRP 추가 없음", done: true });
    }

    // ③ ISA 만기 60일 내 전환 (10%, 최대 300만)
    if (c.isaAdd >= 3000000) {
      steps.push({ n: 3, t: "ISA 만기 60일 내 전환", d: "추가 인정 한도 300만 원 완료", v: "완료", done: true });
    } else {
      steps.push({
        n: 3,
        t: "ISA 만기 60일 내 전환",
        d: "전환액의 10% 추가 인정 (최대 300만) · 지금 인정 " + won(c.isaAdd) + "원 · 남은 추가 한도 " + won(3000000 - c.isaAdd) + "원",
        v: "최대 +" + won(3000000 - c.isaAdd) + "원",
        done: false,
      });
    }

    // ④ 고향사랑기부금
    if (state.hometown >= 200000) {
      steps.push({ n: 4, t: "고향사랑기부금", d: "20만 원 초과분은 16.5% 공제", v: "세액공제 " + won(c.htCredit) + "원", done: true });
    } else if (state.hometown >= 100000) {
      steps.push({ n: 4, t: "고향사랑기부금", d: "10만 원까지 전액 공제 완료 · 20만 원까지는 초과분 44% 공제", v: "+" + won(200000 - state.hometown) + "원", done: false });
    } else {
      steps.push({ n: 4, t: "고향사랑기부금", d: "10만 원까지 전액 공제(지방소득세 포함) · 지금 세액공제 " + won(c.htCredit) + "원", v: "+" + won(100000 - state.hometown) + "원", done: false });
    }

    // ⑤ 주택청약 300만 (40% 소득공제, 무주택)
    if (!c.housingOk) {
      steps.push({ n: 5, t: "주택청약 300만 원 (40% 소득공제)", d: c.housingOffReason + " → 소득공제 제외", v: "해당 없음", done: true });
    } else if (state.housing >= 3000000) {
      steps.push({ n: 5, t: "주택청약 300만 원 (40% 소득공제)", d: "소득공제 " + won(c.hElig * 0.4) + "원 · 무주택확인서 제출", v: "완료", done: true });
    } else {
      steps.push({
        n: 5,
        t: "주택청약 300만 원 (40% 소득공제)",
        d: "무주택 세대주(배우자)·총급여 7,000만 이하·무주택확인서 제출 시 40% 소득공제 (지금 " + won(c.hElig * 0.4) + "원)",
        v: "+" + won(3000000 - state.housing) + "원",
        done: false,
      });
    }

    if (CLOSED) steps.forEach(function (s) { if (!s.done) { s.v = "납입 마감"; s.done = true; } });
    return steps;
  }

  // ── 절세 리포트 ──────────────────────────────────────────────────────────
  var CHECKLIST = [
    CLOSED ? "12/31까지 입금한 금액이 맞는지 확인 (2026년 납입 마감)" : (LATE ? "12/31 법정 마감 전에 입금 (금융사 마감 시각 먼저 확인)" : "12/30(수) 오전까지 입금 권장 · 법정 마감 12/31 (상품을 사지 않고 입금만 해도 인정, 금융사별 마감 확인)"),
    CLOSED ? "12/31까지 ISA에서 전환한 금액과 증빙 확인" : "ISA 만기 60일 이내 연금계좌로 전환",
    "홈택스 연말정산 미리보기에서 결정세액 확인",
    "회사 제출 서류 준비",
    "당분간 쓸 돈은 넣지 않기 — 연금저축·IRP는 중도 인출·해지 시 16.5% 과세",
  ];
  var CHECKLIST_TITLE = CLOSED ? "연말정산 서류 체크리스트" : (LATE ? "마감 체크리스트 (12/31까지)" : "마감 체크리스트 (권장 12/30 오전 · 마감 12/31)");
  var DISCLAIMER = "본 계산 결과는 참고용 추정치이며 법률·세무·회계 자문이 아닙니다. 실제 연말정산 환급·공제액은 국세청 홈택스 자료와 세무사·공인회계사 등 전문 상담사를 통해 최종 확인하시길 권장하며, 본 서비스 이용 및 계산 결과를 근거로 한 결정과 손해에 대해 운영자는 법적·세무적·회계적 책임을 지지 않습니다.";
  var CHK_PREFIX = "yt2_chk_";

  function storageGet(key) {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  }
  function storageSet(key, val) {
    try { localStorage.setItem(key, val); } catch (_) { /* 저장 못 해도 동작 */ }
  }
  function storageRemove(key) {
    try { localStorage.removeItem(key); } catch (_) { /* noop */ }
  }
  function isChecked(i) { return storageGet(CHK_PREFIX + i) === "1"; }
  function setChecked(i, on) {
    if (on) storageSet(CHK_PREFIX + i, "1");
    else storageRemove(CHK_PREFIX + i);
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[ch];
    });
  }

  function familyDetail(state, c) {
    var parts = [];
    if (c.kids > 0) parts.push("자녀 " + state.kids + "명" + " " + won(c.kids) + "원");
    if (c.marriage > 0) parts.push("혼인 " + won(c.marriage) + "원");
    if (c.birth > 0) parts.push("출산·입양 " + won(c.birth) + "원");
    return parts.length ? parts.join(" + ") : "해당 없음";
  }

  function extraText(state, c) {
    if (CLOSED) return "납입 마감";
    return state.isa > 0 && c.extraSave > 0 ? "확인 필요" : won(c.extraSave) + "원";
  }

  function buildReportHtml(state, c) {
    var steps = buildSteps(state, c);
    var ratePct = (c.rate * 100).toFixed(1) + "%";

    var stepsHtml = steps.map(function (s) {
      return '<div class="rp-step' + (s.done ? " done" : "") + '">' +
        '<span class="num">' + s.n + "</span>" +
        '<div class="body"><span class="t">' + esc(s.t) + '</span><span class="d">' + esc(s.d) + "</span></div>" +
        '<span class="v">' + esc(s.v) + "</span>" +
        "</div>";
    }).join("");

    var checksHtml = CHECKLIST.map(function (t, i) {
      var on = isChecked(i);
      return '<label class="rp-check' + (on ? " checked" : "") + '">' +
        '<input type="checkbox" data-chk="' + i + '"' + (on ? " checked" : "") + ">" +
        "<span>" + esc(t) + "</span></label>";
    }).join("");

    return '' +
      '<section class="rp-summary" aria-label="예상 절세 요약">' +
        "<div><p class=\"k\">예상 총 세액공제 (가족 포함)</p>" +
        '<p class="big">' + won(c.expectedSave) + '<span class="unit">원</span></p></div>' +
        '<div class="rp-stats">' +
          '<div class="rp-stat"><div class="k">900만 한도까지 남은 금액</div><div class="v">' + won(c.remain) + "원</div></div>" +
          '<div class="rp-stat"><div class="k">추가 납입 시 예상 절세액</div><div class="v">' + extraText(state, c) + "</div></div>" +
          '<div class="rp-stat wide"><div class="k">주택청약 소득공제</div><div class="v">' +
            (c.housingOk ? won(c.housingDeduct) + "원" : "해당 없음 (" + c.housingOffReason + ")") +
          '</div><div class="s">과세표준에서 차감되는 소득공제라 절감세액은 급여·세율에 따라 달라져요</div></div>' +
        "</div>" +
      "</section>" +
      (state.isa > 0 ? '<p class="notice danger">' + esc(ISA_WARN) + "</p>" : "") +
      '<section class="rp-card">' +
        '<h2 class="card-title">세액공제 내역</h2>' +
        '<div class="rp-breakdown">' +
          '<div class="rp-line"><span class="l"><b>연금계좌</b> · 연금저축·IRP ' + won(c.totalElig) + "원 + ISA 전환 " + won(c.isaAdd) + "원 × " + ratePct + '</span><span class="r">' + won(c.penSave) + "원</span></div>" +
          '<div class="rp-line"><span class="l"><b>고향사랑기부금</b> · ' + won(state.hometown) + '원</span><span class="r">' + won(c.htCredit) + "원</span></div>" +
          '<div class="rp-line"><span class="l"><b>가족(지방소득세 제외)</b> · ' + esc(familyDetail(state, c)) + '</span><span class="r">' + won(c.familyCredit) + "원</span></div>" +
        "</div>" +
      "</section>" +
      '<section class="rp-card">' +
        '<h2 class="card-title">배분 우선순위</h2>' +
        '<div class="rec-list">' + stepsHtml + "</div>" +
      "</section>" +
      '<section class="rp-card">' +
        '<h2 class="card-title">' + esc(CHECKLIST_TITLE) + "</h2>" +
        '<div class="rp-check-list">' + checksHtml + "</div>" +
      "</section>" +
      '<p class="rp-disclaimer">' + esc(DISCLAIMER) + "</p>";
  }

  function buildSummaryText(state, c) {
    var steps = buildSteps(state, c);
    var lines = [];
    lines.push("연말정산 막차 계산기 · 절세 리포트 (2026년 귀속)");
    lines.push("예상 총 세액공제: " + won(c.expectedSave) + "원");
    lines.push("900만 원 한도까지 남은 금액: " + won(c.remain) + "원");
    lines.push("추가 납입 시 예상 절세액: " + extraText(state, c));
    if (state.isa > 0) lines.push(ISA_WARN);
    lines.push("주택청약 소득공제: " + (c.housingOk ? won(c.housingDeduct) + "원" : "해당 없음 (" + c.housingOffReason + ")"));
    lines.push("");
    lines.push("배분 우선순위");
    steps.forEach(function (s) { lines.push(s.n + ". " + s.t + " — " + s.v + " (" + s.d + ")"); });
    lines.push("");
    lines.push(CHECKLIST_TITLE);
    CHECKLIST.forEach(function (t) { lines.push("- " + t); });
    lines.push("");
    lines.push(DISCLAIMER);
    return lines.join("\n");
  }

  // ── 계산기 화면 ──────────────────────────────────────────────────────────
  function $(id) { return document.getElementById(id); }

  function getVal(k) {
    var v = storageGet("yt2_" + k);
    return v !== null ? v : String(DEFAULTS[k]);
  }
  function saveVal(k, v) { storageSet("yt2_" + k, String(v)); }

  var state = {
    income: getVal("income"),
    house: getVal("house"),
    kids: getVal("kids"),
    marriage: getVal("marriage"),
    birth: getVal("birth"),
    pension: Math.max(0, Number(getVal("pension")) || 0),
    irp: Math.max(0, Number(getVal("irp")) || 0),
    isa: Math.max(0, Number(getVal("isa")) || 0),
    hometown: Math.max(0, Number(getVal("hometown")) || 0),
    housing: Math.max(0, Number(getVal("housing")) || 0),
  };

  function setGauge(barId, txtId, val, cap, prefix, isHero, overMode) {
    var rawPct = cap > 0 ? Math.round((val / cap) * 100) : 0;
    var widthPct = Math.min(100, Math.max(0, rawPct));
    var bar = $(barId);
    var txt = $(txtId);
    bar.style.width = widthPct + "%";
    bar.classList.remove("done", "warn", "over");
    if (overMode && val > overMode) {
      bar.classList.add("over");
    } else if (rawPct >= 100) {
      bar.classList.add("done");
    } else if (rawPct >= 75) {
      bar.classList.add("warn");
    }
    var labelLeft = (prefix ? prefix + " " : "") + won(val) + "원 / " + won(cap) + "원";
    var labelRight = rawPct >= 100 ? "완료" : rawPct + "%";
    txt.innerHTML = "<span>" + labelLeft + "</span><span>" + labelRight + "</span>";
    if (!isHero) {
      txt.classList.toggle("on-color", widthPct >= 52);
    }
  }

  function syncInputs() {
    ["pension", "irp", "isa", "hometown", "housing"].forEach(function (k) {
      // 0을 미리 채우면 커서가 0 앞에 놓여 3000000이 30000000이 된다
      if (document.activeElement !== $(k)) $(k).value = state[k] || "";
    });
    document.querySelectorAll(".seg button").forEach(function (btn) {
      var on = state[btn.dataset.key] === btn.dataset.val;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  // 더 넣을 금액이 없거나, 마감 뒤이거나, ISA 전환금 경고가 떠 있으면 입금 안내를 숨긴다
  function renderDeadlineBox(c) {
    var box = $("deadline-box");
    box.hidden = CLOSED || c.fillable <= 0 || state.isa > 0;
    var msg = Date.now() >= LAST_DAY ? "오늘이 법정 마감이에요 · 금융사 마감 시각을 먼저 확인하세요"
      : (LATE ? "12/31이 법정 마감이에요 · 금융사 마감 시각을 먼저 확인하고 입금하세요"
        : "연금저축·IRP는 12/30(수) 오전까지 입금 권장 · 법정 마감 12/31 (금융사 마감 시각 확인)");
    box.innerHTML = "<strong>⏰ " + msg + "</strong><br>당분간 쓸 돈은 넣지 마세요 (중간에 빼면 세금이 있어요).";
  }

  function render() {
    var c = compute(state);

    // 청약·고향사랑만 적어도 연금계좌는 아직 "입력 전"이다
    var empty = !(state.pension || state.irp || state.isa);
    $("hero-label").textContent = empty
      ? "2026년 연금저축·IRP 세액공제 되는 납입 한도 (환급액이 아니에요)"
      : (CLOSED ? "900만 한도에 못 채운 금액 (납입 마감)" : "연금계좌 세액공제(900만 한도)까지 남은 금액") + (state.isa > 0 ? " · ISA 전환금 제외" : "");
    $("hero-extra-label").textContent = CLOSED ? "추가 납입 절세액" : (empty ? "900만 원을 다 채우면 줄어드는 세금 (최대 · " + (c.rate * 100).toFixed(1) + "% 기준)" : "추가 납입 시 예상 절세액");
    $("hero-guide").hidden = !empty;
    $("isa-warn").hidden = !(state.isa > 0);
    $("hero-remain").textContent = empty ? "최대 900만 " : won(c.remain);
    renderDeadlineBox(c);
    setGauge("hero-bar", "hero-bar-text", c.totalElig, 9000000, "한도 중", true, 0);
    $("hero-total-save").textContent = won(c.penSave + c.htCredit + c.familyCredit) + "원";
    $("hero-extra-save").textContent = extraText(state, c);

    setGauge("bar-pension", "bartxt-pension", state.pension, 6000000, "", false, 0);
    $("badge-pension").classList.toggle("done", state.pension >= 6000000);
    $("hint-pension").textContent = state.pension >= 6000000 ? "단독 한도 완료" : "남음 " + won(6000000 - state.pension) + "원";

    setGauge("bar-irp", "bartxt-irp", c.penElig + state.irp, 9000000, "합산", false, 18000000);
    $("badge-irp").classList.toggle("done", c.totalElig >= 9000000);
    $("hint-irp").textContent = c.remain === 0 ? "합산 한도 완료" : "남음 " + won(c.remain) + "원";

    setGauge("bar-isa", "bartxt-isa", c.isaAdd, 3000000, "추가", false, 0);
    $("badge-isa").classList.toggle("done", c.isaAdd >= 3000000);
    $("hint-isa").textContent = "추가 인정 " + won(c.isaAdd) + "원";

    setGauge("bar-hometown", "bartxt-hometown", state.hometown, 100000, "", false, 0);
    $("badge-hometown").classList.toggle("done", state.hometown >= 100000);
    $("hint-hometown").textContent = "세액공제 " + won(c.htCredit) + "원";

    var housingOk = c.housingOk;
    $("wrap-housing").classList.toggle("disabled", !housingOk);
    $("housing").disabled = !housingOk;
    if (housingOk) {
      setGauge("bar-housing", "bartxt-housing", state.housing, 3000000, "", false, 0);
      $("badge-housing").classList.toggle("done", state.housing >= 3000000);
      $("hint-housing-left").textContent = "무주택 세대주(배우자)·총급여 7,000만 이하·확인서 제출 시 40% 공제";
      $("hint-housing").textContent = "소득공제 " + won(c.hElig * 0.4) + "원";
    } else {
      setGauge("bar-housing", "bartxt-housing", 0, 3000000, "제외", false, 0);
      $("badge-housing").classList.remove("done");
      $("hint-housing-left").textContent = c.housingOffReason + " → 소득공제 제외";
      $("hint-housing").textContent = "소득공제 0원";
    }

    var recs = CLOSED ? [{ t: "2026년 납입 마감", s: "12/31까지 넣은 금액만 반영돼요 · 서류를 준비하세요", v: "마감", good: true }] : c.recs;
    $("rec-list").innerHTML = recs.map(function (r) {
      return '<div class="rec-row ' + (r.good ? "good" : "") + '">' +
        '<div class="l"><span class="t">' + r.t + '</span><span class="s">' + r.s + "</span></div>" +
        '<div class="r">' + r.v + "</div></div>";
    }).join("");

    var notice = $("cap-notice");
    if (c.totalAnnual > 18000000) {
      notice.className = "notice danger";
      notice.innerHTML = "주의: 연금저축+IRP 2026년 총 납입액이 <strong>" + won(c.totalAnnual) + "원</strong>으로 연간 한도 <strong>1,800만 원</strong>을 초과했어요. 예상 <strong>결정세액</strong>이 작으면 공제를 다 못 받을 수 있어요.";
    } else if (c.totalAnnual > 9000000) {
      notice.className = "notice";
      notice.innerHTML = "연간 총 납입액 <strong>" + won(c.totalAnnual) + "원</strong> (한도 1,800만 이내). 900만 초과분은 세액공제 대상이 아니며, 인출 시 비과세 처리 확인이 필요합니다. 예상 <strong>결정세액</strong>이 작으면 공제를 다 못 받을 수 있어요.";
    } else if (c.remain === 0) {
      notice.className = "notice ok";
      notice.innerHTML = "연금계좌 세액공제 한도 900만 원을 딱 채우셨어요! <strong>12/31</strong> 안에 입금 처리됐는지 확인하세요. 예상 <strong>결정세액</strong>이 작으면 공제를 다 못 받을 수 있어요.";
    } else {
      notice.className = "notice";
      notice.innerHTML = "예상 <strong>결정세액</strong>이 작으면 공제를 끝까지 못 받을 수 있어요. " + (CLOSED ? "" : "큰 금액 입금 전 ") + "국세청 홈택스 <strong>연말정산 미리보기</strong>에서 확인하세요.";
    }
  }

  ["pension", "irp", "isa", "hometown", "housing"].forEach(function (k) {
    $(k).addEventListener("input", function () {
      state[k] = Math.max(0, Number($(k).value) || 0);
      // 음수는 계산에서 0으로 보정되고 입력칸 표시도 0으로 즉시 맞춘다
      if (Number($(k).value) < 0) $(k).value = "";
      saveVal(k, state[k]);
      render();
    });
  });
  ["pension", "irp", "isa", "hometown", "housing"].forEach(function (k) {
    $(k).addEventListener("focus", function () { this.select(); });
  });
  document.querySelectorAll(".seg button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var k = btn.dataset.key;
      state[k] = btn.dataset.val;
      saveVal(k, state[k]);
      syncInputs();
      render();
    });
  });
  $("reset-btn").addEventListener("click", function () {
    if (document.activeElement) document.activeElement.blur(); // 커서가 남은 칸도 비워지게
    Object.keys(DEFAULTS).forEach(function (k) {
      state[k] = DEFAULTS[k];
      storageRemove("yt2_" + k);
    });
    CHECKLIST.forEach(function (_, i) { setChecked(i, false); });
    diag = dxEmpty();
    storageRemove(DX_KEY);
    syncDiagChips();
    renderDiag();
    syncInputs();
    render();
  });

  // ── 토스트 ────────────────────────────────────────────────────────────────
  var toastTimer = null;
  function toast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2600);
  }

  // ── 절세 리포트 화면 (웹 버전은 무료) ──────────────────────────────────────
  var reportScreen = $("report-screen");
  var reportBody = $("report-body");

  function openReport() {
    reportBody.innerHTML = buildReportHtml(state, compute(state));
    reportScreen.hidden = false;
    document.body.classList.add("no-scroll");
    $("report-scroll").scrollTop = 0;
    history.pushState({ report: 1 }, "");
    $("report-back").focus();
  }
  function hideReport() {
    if (reportScreen.hidden) return;
    reportScreen.hidden = true;
    document.body.classList.remove("no-scroll");
    $("report-btn").focus({ preventScroll: true });
  }
  function closeReport() {
    if (history.state && history.state.report) history.back();
    else hideReport();
  }
  window.addEventListener("popstate", hideReport);

  $("report-btn").addEventListener("click", openReport);
  $("report-back").addEventListener("click", closeReport);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !reportScreen.hidden) closeReport();
  });
  reportBody.addEventListener("change", function (e) {
    var t = e.target;
    if (t && t.matches && t.matches("input[data-chk]")) {
      var i = Number(t.dataset.chk);
      setChecked(i, t.checked);
      var row = t.closest(".rp-check");
      if (row) row.classList.toggle("checked", t.checked);
    }
  });

  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return !!ok;
    } catch (_) {
      return false;
    }
  }

  $("report-copy").addEventListener("click", function () {
    copyText(buildSummaryText(state, compute(state))).then(function (ok) {
      toast(ok ? "요약을 복사했어요" : "복사하지 못했어요");
    });
  });

  $("report-share").addEventListener("click", function () {
    var text = buildSummaryText(state, compute(state));
    var shareUrl = window.location.href;
    if (typeof navigator.share === "function") {
      navigator.share({ title: "연말정산 막차 계산기 · 절세 리포트", text: text, url: shareUrl }).catch(function (e) {
        if (e && e.name === "AbortError") return;
        copyText(text).then(function (ok) { toast(ok ? "요약을 복사했어요" : "공유를 열지 못했어요"); });
      });
    } else {
      copyText(text).then(function (ok) {
        toast(ok ? "요약을 복사했어요. 붙여넣어 공유해 보세요" : "공유를 열지 못했어요");
      });
    }
  });

  // ── 🧭 내 상황 30초 체크 (100% 브라우저 로컬 · 외부 전송 0) ──────────────
  // 선택 상태는 localStorage(yt2_diag_v1)에만 저장한다. 서버·로그인·주민등록번호 없음.
  var DX_KEY = "yt2_diag_v1";
  var DX_COLLAPSE_KEY = "yt2_diag_collapsed";
  var DX_FIELDS = ["age", "income", "housing", "family", "pension"];
  var DX_TOGGLES = ["card", "sme", "donate"];
  var DX_OPTIONS = {
    age: { young: "20~34세", mid: "35~49세", senior: "50세 이상" },
    income: { le55: "5,500만 이하", le120: "5,500만 초과 ~ 1.2억", gt120: "1.2억 초과" },
    housing: { rent: "무주택·월세", jeonse: "무주택·전세", own: "1주택 이상" },
    family: { single: "1인 가구", dual: "맞벌이·기혼", dependents: "자녀·부양가족 있음" },
    pension: { none: "연금저축·IRP 없음", partial: "일부 납입", full: "한도(900만) 채움" },
  };
  var DX_TOGGLE_LABELS = { card: "신용카드 위주 소비", sme: "중소기업 재직(청년 등)", donate: "2026년 기부금 있음" };

  function dxEmpty() {
    return { age: "", income: "", housing: "", family: "", pension: "", toggles: { card: false, sme: false, donate: false } };
  }
  function dxLoad() {
    var d = dxEmpty();
    try {
      var raw = storageGet(DX_KEY);
      if (!raw) return d;
      var p = JSON.parse(raw);
      if (!p || typeof p !== "object") return d;
      DX_FIELDS.forEach(function (k) {
        if (typeof p[k] === "string" && DX_OPTIONS[k][p[k]]) d[k] = p[k];
      });
      if (p.toggles && typeof p.toggles === "object") {
        DX_TOGGLES.forEach(function (k) { d.toggles[k] = p.toggles[k] === true; });
      }
    } catch (_) { /* 저장된 값이 깨졌으면 빈 상태로 */ }
    return d;
  }
  function dxSave() { storageSet(DX_KEY, JSON.stringify(diag)); }

  function dxCount(d) {
    var n = 0;
    DX_FIELDS.forEach(function (k) { if (d[k]) n++; });
    DX_TOGGLES.forEach(function (k) { if (d.toggles[k]) n++; });
    return n;
  }
  function dxSelectedLabels(d) {
    var parts = [];
    DX_FIELDS.forEach(function (k) { if (d[k]) parts.push(DX_OPTIONS[k][d[k]]); });
    DX_TOGGLES.forEach(function (k) { if (d.toggles[k]) parts.push(DX_TOGGLE_LABELS[k]); });
    return parts;
  }

  // 선택 조합 → 맞춤 전략 후보(점수순 TOP 5). 모든 문구는 국세청·공식 기준 확인값(2026년 귀속).
  var HEAD_NOTE = " 세대주가 주택 관련 공제를 받지 않으면 세대원도 될 수 있어요.";

  function dxCandidates(d) {
    var list = [];
    var seq = 0;
    function add(score, title, reason, basis, effect) {
      list.push({ order: seq++, score: score, title: title, reason: reason, basis: basis, effect: effect || "" });
    }
    var low = d.income === "le55";
    var over55 = d.income === "le120" || d.income === "gt120";
    var gt120 = d.income === "gt120";
    function addSubscription() {
      if (!low && d.income !== "le120") return;
      add(76, "주택청약종합저축 300만 원 × 40% 소득공제",
        (low ? "무주택 세대주·배우자·총급여 7,000만 원 이하" : "총급여 7,000만 원 이하라면 무주택 세대주·배우자 기준") +
          " — 300만 원 납입 시 120만 원 소득공제, 무주택확인서 제출이 필요해요.",
        "국세청 · 조세특례제한법 제87조(주택청약종합저축 소득공제)", "최대 120만 원");
    }

    // ① 연금·절세 계좌 (12/30 오전 마감 최우선)
    if (CLOSED) {
      add(100, "2026년 납입 마감 — 넣은 금액과 증빙 확인",
        "12/31까지 연금저축·IRP에 넣은 금액과 ISA 전환액이 연말정산 자료에 맞게 나오는지 확인하세요.",
        "국세청 연말정산 안내 · 소득세법 제59조의3(연금계좌 세액공제)", "납입 마감");
    } else if (d.pension === "none") {
      if (low) {
        add(100, "연금저축·IRP 900만 원 한도 채우기",
          "총급여 5,500만 원 이하 세액공제율 16.5% — 연금저축 600만 원부터 채우고 나머지는 IRP로 900만 원까지, 최대 148만 5천 원. " + PAY,
          "국세청 연말정산 안내 · 소득세법 제59조의3(연금계좌 세액공제)", "최대 148.5만 원");
      } else if (over55) {
        add(100, "연금저축·IRP 900만 원 한도 채우기",
          "총급여 5,500만 원 초과 세액공제율 13.2% — 연금저축 600만 원부터 채우고 나머지는 IRP로 900만 원까지, 최대 118만 8천 원. " + PAY,
          "국세청 연말정산 안내 · 소득세법 제59조의3(연금계좌 세액공제)", "최대 118.8만 원");
      } else {
        add(100, "연금저축·IRP 900만 원 한도 채우기",
          "연금계좌 세액공제율은 총급여 5,500만 원 이하 16.5%·초과 13.2% — 연금저축 600만 원부터 채우고 IRP 합산 900만 원까지. " + PAY,
          "국세청 연말정산 안내 · 소득세법 제59조의3(연금계좌 세액공제)", "최대 148.5만 원");
      }
    } else if (d.pension === "partial") {
      add(100, "연금저축·IRP 남은 한도 확인 후 추가 입금",
        (low ? "총급여 5,500만 원 이하 16.5%" : (over55 ? "총급여 5,500만 원 초과 13.2%" : "총급여 5,500만 원 이하 16.5%·초과 13.2%")) +
          " — 연금저축 600만·IRP 합산 900만 원 한도에서 남은 금액을 확인하세요(상품을 사지 않고 입금만 해도 인정). " + PAY,
        "국세청 연말정산 안내 · 소득세법 제59조의3(연금계좌 세액공제)", LATE ? "12/31 마감" : "권장 12/30 오전");
    } else if (d.pension === "full") {
      add(82, "ISA 만기 → 연금계좌 전환으로 추가 세액공제",
        "900만 원 한도는 채웠어요 — ISA 만기 60일 내 연금계좌 전환액의 10%(최대 300만 원)는 별도 추가 인정" +
          (over55 ? " (13.2% 적용 시 최대 39만 6천 원)." : " (16.5% 적용 시 최대 49만 5천 원)."),
        "국세청 연말정산 안내 · 조세특례제한법(ISA 만기 전환)", "최대 +300만 원");
    } else {
      add(62, "연금계좌 세액공제 900만 한도 — 남은 금액 확인",
        "연금저축 600만 + IRP 합산 900만 원까지 세액공제(총급여 5,500만 원 이하 16.5%·초과 13.2%) — 상품을 사지 않고 입금만 해도 인정. " + PAY,
        "국세청 연말정산 안내 · 소득세법 제59조의3(연금계좌 세액공제)", "한도 900만 원");
    }
    if (!CLOSED && (d.pension === "none" || d.pension === "partial")) {
      add(57, "ISA 만기 60일 내 연금계좌 전환 확인",
        "ISA가 만기됐다면 60일 안에 연금계좌로 옮기면 전환액의 10%(최대 300만 원)가 세액공제 한도에 추가로 인정돼요.",
        "국세청 연말정산 안내 · 조세특례제한법(ISA 만기 전환)", "최대 +300만 원 추가 인정");
    }

    // ② 주거
    if (d.housing === "rent") {
      if (gt120) {
        add(56, "월세 세액공제 — 총급여 1.2억 초과는 대상 아님",
          "월세 세액공제는 총급여 8,000만 원 이하 무주택 세대주가 대상 — 월세를 체크카드·현금영수증으로 결제해 신용카드 등 소득공제로 돌리는 방법을 확인하세요.",
          "국세청 · 조세특례제한법 제95조의2(월세액 세액공제)", "대상 여부 확인");
      } else if (low) {
        add(91, "월세 세액공제 — 연 1,000만 원 한도",
          "무주택 세대주·총급여 5,500만 원 이하 17% — 월세 1,000만 원이면 최대 170만 원, 전입신고·계약서 주소 일치와 지급 증빙이 필요해요." + HEAD_NOTE,
          "국세청 · 조세특례제한법 제95조의2(월세액 세액공제)", "최대 170만 원");
      } else if (d.income === "le120") {
        add(89, "월세 세액공제 — 연 1,000만 원 한도(총급여 8,000만 이하)",
          "무주택 세대주·총급여 8,000만 원 이하라면 15% — 월세 1,000만 원이면 최대 150만 원, 8,000만 원을 넘으면 대상에서 빠져요." + HEAD_NOTE,
          "국세청 · 조세특례제한법 제95조의2(월세액 세액공제)", "최대 150만 원");
      } else {
        add(89, "월세 세액공제 — 연 1,000만 원 한도",
          "무주택 세대주·총급여 8,000만 원 이하라면 15~17% — 월세 1,000만 원이면 최대 170만 원(5,500만 원 이하 17%·초과 15%)." + HEAD_NOTE,
          "국세청 · 조세특례제한법 제95조의2(월세액 세액공제)", "최대 170만 원");
      }
      if (d.family === "dual" && !gt120) {
        add(66, "맞벌이 주말부부 월세 — 2026년부터 각각 공제 가능",
          "주소지를 달리하는 무주택 맞벌이 부부는 2026년 귀속부터 각자 월세 세액공제를 받을 수 있어요(부부 합산 연 1,000만 원 한도).",
          "국세청 2026년 귀속 달라지는 세금혜택 · 조세특례제한법 제95조의2", "부부 합산 1,000만 원 한도");
      }
      addSubscription();
    } else if (d.housing === "jeonse") {
      add(87, "전세자금대출 원리금 상환액 소득공제",
        "무주택 세대주·국민주택규모 주택이고 대출기관에서 임대인 계좌로 직접 입금됐다면 원리금 상환액의 40%, 연 400만 원 한도(청약저축 공제와 합산)." + HEAD_NOTE,
        "국세청 · 소득세법 제52조(주택임차차입금 원리금 상환액 소득공제)", "연 400만 원 한도");
      if (low) {
        add(76, "주택청약종합저축 300만 원 × 40% 소득공제",
          "무주택 세대주·배우자·총급여 7,000만 원 이하 — 300만 원 납입 시 120만 원 소득공제, 무주택확인서 제출이 필요해요.",
          "국세청 · 조세특례제한법 제87조(주택청약종합저축 소득공제)", "최대 120만 원");
      } else if (d.income === "le120") {
        add(76, "주택청약종합저축 300만 원 × 40% 소득공제",
          "총급여 7,000만 원 이하라면 무주택 세대주·배우자 기준 300만 원 납입 시 120만 원 소득공제 — 무주택확인서 제출이 필요해요.",
          "국세청 · 조세특례제한법 제87조(주택청약종합저축 소득공제)", "최대 120만 원");
      }
    } else if (d.housing === "own") {
      add(74, "장기주택저당차입금 이자상환액 소득공제",
        "세대 기준 1주택 이하이면서 취득 당시 기준시가 6억 원 이하 주택의 주택담보대출 이자 공제 가능 — 2주택 이상은 제외, 조건별 연 600만~2,000만 원 한도.",
        "국세청 · 소득세법 제52조(장기주택저당차입금 이자상환액)", "연 600만~2,000만 원 한도");
      add(55, "월세 세액공제·주택청약 소득공제는 대상 아님",
        "1주택 이상 보유 세대는 무주택 요건이 필요한 월세 세액공제·주택청약 소득공제를 받을 수 없어요 — 보유 주택 관련 이자공제로 확인하세요.",
        "국세청 · 조세특례제한법 제95조의2·제87조", "공제 제외");
    }

    // ③ 가족
    if (d.family === "dual" || d.family === "dependents") {
      add(78, "혼인·출산·입양 세액공제 해당 여부 확인",
        "2026년 혼인신고(생애 1회) 1인당 50만 원과 출산·입양 첫째 30만·둘째 50만·셋째 이상 70만 원은 2026년 분이 마지막이에요 — 해당되면 서류를 제출하세요.",
        "국세청 · 소득세법 제59조의2 · 조세특례제한법 제92조(혼인세액공제)", "50만·30만~");
    }
    if (d.family === "single") {
      add(63, "인적공제 — 부양가족 없으면 본인 1명(150만 원)만",
        "1인 가구는 기본공제 본인 150만 원뿐 — 부모님(60세 이상) 등 실제로 부양하는 가족이 있으면 연 소득 100만 원 이하 요건을 확인해 추가하세요.",
        "국세청 · 소득세법 제50조(기본공제)", "1명당 150만 원");
      if (!CLOSED && !d.toggles.card) {
        add(58, "1인 가구 — 카드 사용액이 총급여 25%를 넘는지 확인",
          "총급여 25%를 넘는 사용액부터 15~40% 소득공제 — 연말 남은 지출은 체크카드·현금영수증(30%)으로 쓰고 사용 내역을 조회해 보세요.",
          "국세청 · 조세특례제한법 제126조의2(신용카드 등 사용금액 소득공제)", "기본 한도 300만/250만 원");
      }
    } else if (d.family === "dual") {
      add(85, "부부 인적공제는 한 사람만 · 신용카드는 문턱 낮은 쪽으로 몰아주기",
        "부양가족 기본공제(1명당 150만 원)는 소득 높은 배우자에게 몰아주는 게 유리하고, 신용카드 소득공제는 명의자별로 따로 계산돼 총급여 25% 문턱을 넘기 쉬운 쪽(보통 소득이 낮은 배우자)에게 몰아주면 유리할 수 있어요.",
        "국세청 · 소득세법 제50조 · 조세특례제한법 제126조의2(신용카드 등 사용금액 소득공제)", "부양가족 중복 불가");
    } else if (d.family === "dependents") {
      add(88, "인적공제 1인당 150만 원 + 자녀세액공제",
        "부양가족은 1명당 150만 원(소득 100만 원 이하·나이 요건), 2006~2016년생 자녀는 1명 25만·2명 55만·3명 95만 원, 4명부터 1명당 40만 원 추가(2017년생 제외).",
        "국세청 · 소득세법 제50조·제59조의2(자녀세액공제)", "자녀 1명 25만~");
    }

    // ④ 연령 · 중소기업
    if (d.toggles.sme) {
      if (d.age === "young") {
        add(98, "중소기업 취업자 소득세 감면 — 청년 90%",
          "15~34세 청년이 2026년까지 중소기업에 취업하면 5년간 소득세 90% 감면(연 200만 원 한도) — 회사에 감면신청서를 제출하세요.",
          "국세청 · 조세특례제한법 제30조(중소기업 취업자 소득세 감면)", "연 최대 200만 원");
      } else if (d.age === "senior") {
        add(96, "중소기업 취업자 소득세 감면 — 60세 이상이면 70%",
          "근로계약일에 60세 이상이고 2026년까지 중소기업에 취업했다면 3년간 소득세 70% 감면(연 200만 원 한도)이에요. 50대라면 나이로는 해당하지 않고, 장애인·경력단절이면 70% 대상일 수 있어요.",
          "국세청 · 조세특례제한법 제30조(중소기업 취업자 소득세 감면)", "연 최대 200만 원");
      } else if (d.age === "mid") {
        add(84, "중소기업 취업자 소득세 감면 — 입사할 때 나이로 확인",
          "청년 여부는 지금 나이가 아니라 근로계약을 맺은 날의 나이(병역기간 최대 6년 제외)로 봐요. 그때 34세 이하였고 5년이 안 지났다면 90% 대상일 수 있어요. 60세 이상·장애인·경력단절은 70%·3년(연 200만 원 한도).",
          "국세청 · 조세특례제한법 제30조(중소기업 취업자 소득세 감면)", "연 최대 200만 원");
      } else {
        add(94, "중소기업 취업자 소득세 감면 — 청년 90%·60세 이상 70%",
          "청년(15~34세)은 5년간 90%, 60세 이상·장애인·경력단절은 3년간 70% 감면(연 200만 원 한도) — 회사에 감면신청서를 제출하세요.",
          "국세청 · 조세특례제한법 제30조(중소기업 취업자 소득세 감면)", "연 최대 200만 원");
      }
    }

    // ⑤ 옵션 토글
    if (!CLOSED && d.toggles.card) {
      add(81, "신용카드 위주 소비 — 체크카드·현금영수증으로 바꾸면 공제율 2배",
        "총급여 25% 초과분 기준 신용카드 15%, 체크카드·현금영수증 30%, 전통시장·대중교통 40% — 기본 한도는 " +
          (gt120 ? "총급여 7,000만 원 초과 250만 원(자녀 1명당 +25만·최대 +50만)." : (low ? "총급여 7,000만 원 이하 300만 원(자녀 1명당 +50만·최대 +100만)." : "총급여 7,000만 원 이하 300만 원·초과 250만 원.")),
        "국세청 · 조세특례제한법 제126조의2(신용카드 등 사용금액 소득공제)", "공제율 15% → 30%");
    }
    if (d.toggles.donate) {
      add(83, "기부금 세액공제 — 영수증 제출하고 15% 돌려받기",
        "2026년 기부금은 일반·특례기부금 1,000만 원 이하 15%·초과분 30%(일반기부금은 종합소득금액의 30%, 종교단체는 10%가 기본 한도), 공제 못 받은 금액은 10년까지 이월 — 기부금 영수증을 회사에 제출하세요.",
        "국세청 · 소득세법 제59조의4(기부금 세액공제)", "15% / 초과분 30%");
    }

    // ⑥ 공통
    if (!CLOSED) add(d.pension === "full" ? 70 : 64, "고향사랑기부금 10만 원 — 전액 세액공제 + 답례품",
      "주민등록 주소지 외 지자체에 10만 원을 기부하면 지방소득세를 포함해 전액 세액공제와 3만 원 상당 답례품 — 10~20만 원 구간은 44%, 20만 원 초과분은 16.5% 공제.",
      "행정안전부 고향사랑e음 · 조세특례제한법 제58조", "10만 원 → 10만 원 공제");
    add(35, "홈택스 연말정산 미리보기로 결정세액 확인",
      "공제를 끝까지 받으려면 결정세액이 있어야 해요 — 큰 금액을 넣기 전에 국세청 홈택스 '연말정산 미리보기'에서 예상 환급액을 확인하세요.",
      "국세청 홈택스(연말정산 미리보기)", "무료 확인");

    return list;
  }

  function renderDiag() {
    var box = $("dx-result");
    if (!box) return;
    if (dxCount(diag) === 0) {
      box.innerHTML = '<div class="dx-empty"><strong>아직 선택한 항목이 없어요.</strong>' +
        '<span>위 버튼을 하나씩 누르면 내 상황에 맞는 연말정산 우선순위 TOP 3~5개가 바로 정리돼요. (30초면 충분해요)</span></div>';
      return;
    }
    var recs = dxCandidates(diag).sort(function (a, b) { return b.score - a.score || a.order - b.order; }).slice(0, 5);
    var labels = dxSelectedLabels(diag);
    var html = '<div class="dx-result-head">' +
      '<h3 class="dx-result-title">내 상황 맞춤 전략 <span class="dx-count">TOP ' + recs.length + '</span></h3>' +
      '<span class="dx-summary">' + esc(labels.join(" · ")) + '</span>' +
      '</div><ol class="dx-rec-list">';
    recs.forEach(function (r, idx) {
      html += '<li class="dx-rec">' +
        '<div class="dx-rec-top"><span class="dx-rank">' + (idx + 1) + '순위</span>' +
        (r.effect ? '<span class="dx-effect">' + esc(r.effect) + '</span>' : '') + '</div>' +
        '<div class="dx-rec-title">' + esc(r.title) + '</div>' +
        '<p class="dx-rec-reason">' + esc(r.reason) + '</p>' +
        '<p class="dx-rec-basis">근거 · ' + esc(r.basis) + '</p>' +
        '</li>';
    });
    html += '</ol>';
    box.innerHTML = html;
  }

  function syncDiagChips() {
    document.querySelectorAll(".dx-chip[data-dx-key]").forEach(function (btn) {
      var on = diag[btn.dataset.dxKey] === btn.dataset.dxVal;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    document.querySelectorAll(".dx-chip[data-dx-toggle]").forEach(function (btn) {
      var on = diag.toggles[btn.dataset.dxToggle] === true;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  document.querySelectorAll(".dx-chip[data-dx-key]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var k = btn.dataset.dxKey, v = btn.dataset.dxVal;
      if (!DX_OPTIONS[k] || !DX_OPTIONS[k][v]) return;
      diag[k] = v;
      dxSave();
      syncDiagChips();
      renderDiag();
    });
  });
  document.querySelectorAll(".dx-chip[data-dx-toggle]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var k = btn.dataset.dxToggle;
      if (DX_TOGGLES.indexOf(k) === -1) return;
      diag.toggles[k] = !diag.toggles[k];
      dxSave();
      syncDiagChips();
      renderDiag();
    });
  });

  $("dx-apply").addEventListener("click", function () {
    var applied = [];
    if (diag.income) {
      // "5,500만~1.2억" 은 7,000만 이하인지 알 수 없어, 이미 고른 값이 없으면 제외 쪽으로 둔다
      var inc = diag.income === "le55" ? "low" : (diag.income === "le120" && state.income === "mid" ? "mid" : "high");
      state.income = inc; saveVal("income", inc); applied.push("총급여 구간");
    }
    if (diag.housing) {
      var hs = diag.housing === "own" ? "own" : "none";
      state.house = hs; saveVal("house", hs); applied.push("주택 보유 여부");
    }
    if (!applied.length) {
      toast("총급여 구간·주거를 먼저 선택해 주세요");
      return;
    }
    syncInputs();
    render();
    toast(diag.income === "le120" && state.income === "high"
      ? "적용했어요. 총급여 7,000만 이하라면 '5,500~7,000만'을 눌러 주세요"
      : applied.join("·") + "를 계산기에 적용했어요");
    var calcCard = $("calc-card");
    if (calcCard && typeof calcCard.scrollIntoView === "function") {
      calcCard.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  $("dx-reset").addEventListener("click", function () {
    diag = dxEmpty();
    storageRemove(DX_KEY);
    syncDiagChips();
    renderDiag();
    toast("체크 선택을 초기화했어요");
  });

  var dxCollapsed = storageGet(DX_COLLAPSE_KEY) !== "0";
  function renderDxCollapse() {
    var body = $("dx-body"), btn = $("dx-toggle");
    if (!body || !btn) return;
    body.hidden = dxCollapsed;
    btn.textContent = dxCollapsed ? "펼치기" : "접기";
    btn.setAttribute("aria-expanded", dxCollapsed ? "false" : "true");
  }
  $("dx-toggle").addEventListener("click", function () {
    dxCollapsed = !dxCollapsed;
    storageSet(DX_COLLAPSE_KEY, dxCollapsed ? "1" : "0");
    renderDxCollapse();
  });

  var diag = dxLoad();
  syncDiagChips();
  renderDiag();
  renderDxCollapse();

  // ── 제휴(CPA·CPS) 슬롯 렌더 — config/affiliates.js 의 window.AFFILIATE_SLOTS ──
  function isLiveSlot(s) {
    if (!s || s.enabled !== true) return false;
    if (typeof s.url !== "string") return false;
    if (!/^https:\/\//i.test(s.url)) return false;                // https 링크만
    if (/\.invalid(\/|$|\?)/i.test(s.url)) return false;          // .invalid 자리표시 주소는 절대 링크로 쓰지 않는다
    return true;
  }

  function buildAffiliateCard(s, live) {
    var card = document.createElement(live ? "a" : "div");
    card.className = "affiliate-card" + (live ? "" : " is-placeholder");
    card.dataset.slot = String(s.id || "");
    if (live) {
      card.href = s.url;
      card.target = "_blank";
      card.rel = "nofollow sponsored noopener";
    } else {
      card.setAttribute("aria-disabled", "true");
    }

    var top = document.createElement("div");
    top.className = "top";
    var cat = document.createElement("span");
    cat.className = "cat";
    cat.textContent = s.category || "";
    var badge = document.createElement("span");
    badge.className = "affiliate-badge";
    badge.textContent = live ? "제휴" : "준비 중";
    top.appendChild(cat);
    top.appendChild(badge);

    var title = document.createElement("div");
    title.className = "title";
    title.textContent = s.title || "";

    var desc = document.createElement("p");
    desc.className = "desc";
    desc.textContent = s.description || "";

    var cta = document.createElement("span");
    cta.className = "cta";
    cta.textContent = live ? (s.cta || "자세히 보기") + " →" : "제휴 링크 준비 중";

    card.appendChild(top);
    card.appendChild(title);
    card.appendChild(desc);
    card.appendChild(cta);
    return card;
  }

  function renderAffiliateSlots() {
    var section = $("affiliate-section");
    var wrap = $("affiliate-slots");
    var discText = $("affiliate-disclosure-text");
    if (!section || !wrap) return;

    var cfg = (window.AFFILIATE_SLOTS && typeof window.AFFILIATE_SLOTS === "object") ? window.AFFILIATE_SLOTS : {};

    // 필수 고지 문구 — config 값이 비어 있지 않을 때만 반영 (HTML 기본 문구 유지)
    if (discText && typeof cfg.DISCLOSURE === "string" && cfg.DISCLOSURE.trim()) {
      discText.textContent = cfg.DISCLOSURE.trim();
    }

    var slots = Array.isArray(cfg.SLOTS) ? cfg.SLOTS : [];
    var live = slots.filter(isLiveSlot);

    // 켜진 제휴 링크가 없고 자리표시도 원하지 않으면 영역·고지 배너를 통째로 숨김
    if (live.length === 0 && cfg.SHOW_PLACEHOLDERS_WHEN_DISABLED !== true) {
      section.hidden = true;
      // 켜진 제휴 링크가 없을 때는 푸터의 제휴 관련 안내 문구도 함께 숨긴다
      document.querySelectorAll("[data-affiliate-only]").forEach(function (el) { el.hidden = true; });
      return;
    }
    document.querySelectorAll("[data-affiliate-only]").forEach(function (el) { el.hidden = false; });

    wrap.textContent = "";
    if (live.length === 0) {
      // 미리보기용 자리표시 카드 (클릭 불가 · href 없음 · .invalid 주소는 링크로 쓰지 않음)
      slots.forEach(function (s) { wrap.appendChild(buildAffiliateCard(s, false)); });
    } else {
      live.forEach(function (s) { wrap.appendChild(buildAffiliateCard(s, true)); });
    }
  }

  // ── 초기화 ────────────────────────────────────────────────────────────────
  var DAY = 86400000, KST = 32400000;
  var left = Math.floor((Date.parse("2026-12-31T00:00:00+09:00") + KST) / DAY) - Math.floor((Date.now() + KST) / DAY);
  $("deadline-tag").textContent = CLOSED ? "2026 귀속 · 납입 마감"
    : (left <= 0 ? "오늘 12/31 마감 · 금융사 시각 확인" : (LATE ? "마감 12/31 · 금융사 시각 확인" : "권장 12/30 오전 · 마감 12/31 (D-" + left + ")"));
  $("isa-warn").textContent = ISA_WARN; // 한 번만 써서 화면낭독기가 되풀이해 읽지 않게
  if (CLOSED) {
    $("rec-title").textContent = "마감 뒤 확인할 것";
    $("paid-title").textContent = "2026년에 넣은 금액 (잔액 말고 입금한 원금)";
    document.querySelector(".report-pill").textContent = "무료 · 공제 내역 · 서류 체크리스트";
    $("report-desc").textContent = "내 조건 기준으로 공제 내역을 정리하고, 연말정산 서류를 확인해 드려요.";
    $("foot-deadline").textContent = "2026년 귀속 세법 기준 참고용 계산기입니다. 2026년 납입은 12/31에 마감됐어요. 실제 환급액은 산출세액·다른 공제 내역에 따라 달라집니다.";
    $("withdraw-notice").hidden = true;
  } else {
    // 기본 문구(HTML)는 마감 뒤에도 맞는 말로 두고, 마감 전 안내는 여기서만 채운다.
    $("rec-title").textContent = "연말 전 추천 행동";
    document.querySelector(".report-pill").textContent = "무료 · 배분 순서 · 마감 체크리스트";
    $("report-desc").textContent = "내 조건 기준으로 남은 한도를 어디에 먼저 넣을지, 마감 전에 무엇을 확인할지 정리해 드려요.";
    $("foot-deadline").textContent = "2026년 귀속 세법 기준 참고용 계산기입니다. 실제 환급액은 산출세액·다른 공제 내역에 따라 달라집니다. 연금계좌는 상품을 사지 않고 입금만 해도 인정돼요. " + PAY;
  }
  syncInputs();
  render();
  renderAffiliateSlots();

  // ── PWA: service worker 등록 (미지원·실패 환경에서도 계산 기능은 그대로 동작) ──
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () { /* 등록 실패는 무시 */ });
    });
  }
})();
