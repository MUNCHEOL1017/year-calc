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

  function won(n) {
    return Math.round(n).toLocaleString("ko-KR");
  }

  function hometownCredit(amount) {
    if (amount <= 0) return 0;
    if (amount <= 100000) return amount * (100 / 110);
    if (amount <= 200000) return 100000 * (100 / 110) + (amount - 100000) * 0.44;
    return 100000 * (100 / 110) + 100000 * 0.44 + (amount - 200000) * 0.165;
  }

  function kidsCredit(k) {
    if (k === "1") return 250000;
    if (k === "2") return 550000;
    if (k === "3") return 950000;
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
    var extraSave = remain * rate;
    var totalAnnual = state.pension + state.irp;
    var isNone = state.house === "none";
    var hElig = Math.min(state.housing, 3000000);
    var housingDeduct = isNone ? hElig * 0.4 : 0;
    var expectedSave = penSave + htCredit + familyCredit;

    var recs = [];
    if (remain > 0) {
      var fillPension = Math.min(remain, Math.max(0, 6000000 - state.pension));
      var fillIrp = Math.max(0, remain - fillPension);
      if (fillPension > 0) {
        recs.push({ t: "연금저축 우선 입금", s: "600만 한도 안 · 운용·인출 자유", v: "+" + won(fillPension) + "원", good: true });
      }
      if (fillIrp > 0) {
        recs.push({ t: "개인형 IRP 추가 입금", s: "나머지 900만 한도 채우기", v: "+" + won(fillIrp) + "원", good: true });
      }
    } else {
      recs.push({ t: "연금저축 · IRP 세액공제 한도 완료", s: "올해 더 넣을 필요 없어요", v: "900만 달성", good: true });
    }
    if (state.hometown < 100000) {
      recs.push({ t: "고향사랑기부제 10만 채우기", s: "전액 공제 + 3만 원 상당 답례품", v: "+" + won(100000 - state.hometown) + "원", good: false });
    }
    if (isNone && state.housing < 3000000) {
      recs.push({ t: "주택청약저축 추가 입금", s: "소득공제 40% 한도 300만", v: "+" + won(3000000 - state.housing) + "원", good: false });
    }
    if (familyCredit > 0) {
      recs.push({ t: "가족·혼인·출산 정액 세액공제 반영", s: "자녀(9세+·2017년생 제외)·혼인·출산", v: "+" + won(familyCredit) + "원", good: true });
    }

    return {
      rate: rate,
      penElig: penElig,
      totalElig: totalElig,
      remain: remain,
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
    var fillPension = c.remain > 0 ? Math.min(c.remain, roomPension) : 0;
    if (state.pension >= 6000000) {
      steps.push({ n: 1, t: "연금저축 600만 원까지", d: "단독 한도 완료", v: "완료", done: true });
    } else if (fillPension > 0) {
      steps.push({ n: 1, t: "연금저축 600만 원까지", d: "운용·인출이 비교적 유연해 먼저 채우기 유리", v: "+" + won(fillPension) + "원", done: false });
    } else {
      steps.push({ n: 1, t: "연금저축 600만 원까지", d: "합산 900만 원 한도가 먼저 찼어요", v: "추가 없음", done: true });
    }

    // ② IRP로 합산 900만까지
    var fillIrp = Math.max(0, c.remain - fillPension);
    if (c.remain === 0) {
      steps.push({ n: 2, t: "IRP로 합산 900만 원까지", d: "연금계좌 세액공제 한도 완료", v: "완료", done: true });
    } else if (fillIrp > 0) {
      steps.push({ n: 2, t: "IRP로 합산 900만 원까지", d: "연금저축을 채운 뒤 남은 한도", v: "+" + won(fillIrp) + "원", done: false });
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
      steps.push({ n: 4, t: "고향사랑기부금", d: "10만 원까지 전액 공제(100/110) · 지금 세액공제 " + won(c.htCredit) + "원", v: "+" + won(100000 - state.hometown) + "원", done: false });
    }

    // ⑤ 주택청약 300만 (40% 소득공제, 무주택)
    if (!c.isNone) {
      steps.push({ n: 5, t: "주택청약 300만 원 (40% 소득공제)", d: "주택 보유 → 소득공제 제외", v: "해당 없음", done: true });
    } else if (state.housing >= 3000000) {
      steps.push({ n: 5, t: "주택청약 300만 원 (40% 소득공제)", d: "소득공제 " + won(c.hElig * 0.4) + "원 · 무주택확인서 제출", v: "완료", done: true });
    } else {
      steps.push({
        n: 5,
        t: "주택청약 300만 원 (40% 소득공제)",
        d: "무주택·총급여 7,000만 이하·무주택확인서 제출 시 40% 소득공제 (지금 " + won(c.hElig * 0.4) + "원)",
        v: "+" + won(3000000 - state.housing) + "원",
        done: false,
      });
    }

    return steps;
  }

  // ── 절세 리포트 ──────────────────────────────────────────────────────────
  var CHECKLIST = [
    "12/30(수) 오전까지 입금 (예수금 입금만 해도 인정)",
    "ISA 만기 60일 이내 연금계좌로 전환",
    "홈택스 연말정산 미리보기에서 결정세액 확인",
    "회사 제출 서류 준비",
  ];
  var CHECKLIST_TITLE = "마감 체크리스트 (12/30 오전까지)";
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
    if (c.kids > 0) parts.push("자녀 " + (state.kids === "3" ? "3명+" : state.kids + "명") + " " + won(c.kids) + "원");
    if (c.marriage > 0) parts.push("혼인 " + won(c.marriage) + "원");
    if (c.birth > 0) parts.push("출산·입양 " + won(c.birth) + "원");
    return parts.length ? parts.join(" + ") : "해당 없음";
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
          '<div class="rp-stat"><div class="k">추가 납입 시 더 아끼는 세금</div><div class="v">' + won(c.extraSave) + "원</div></div>" +
          '<div class="rp-stat wide"><div class="k">주택청약 소득공제</div><div class="v">' +
            (c.isNone ? won(c.housingDeduct) + "원" : "해당 없음 (주택 보유)") +
          '</div><div class="s">과세표준에서 차감되는 소득공제라 절감세액은 급여·세율에 따라 달라져요</div></div>' +
        "</div>" +
      "</section>" +
      '<section class="rp-card">' +
        '<h2 class="card-title">세액공제 내역</h2>' +
        '<div class="rp-breakdown">' +
          '<div class="rp-line"><span class="l"><b>연금계좌</b> · 연금저축·IRP ' + won(c.totalElig) + "원 + ISA 전환 " + won(c.isaAdd) + "원 × " + ratePct + '</span><span class="r">' + won(c.penSave) + "원</span></div>" +
          '<div class="rp-line"><span class="l"><b>고향사랑기부금</b> · ' + won(state.hometown) + '원</span><span class="r">' + won(c.htCredit) + "원</span></div>" +
          '<div class="rp-line"><span class="l"><b>가족</b> · ' + esc(familyDetail(state, c)) + '</span><span class="r">' + won(c.familyCredit) + "원</span></div>" +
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
    lines.push("추가 납입 시 더 아끼는 세금: " + won(c.extraSave) + "원");
    lines.push("주택청약 소득공제: " + (c.isNone ? won(c.housingDeduct) + "원" : "해당 없음 (주택 보유)"));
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
      if (document.activeElement !== $(k)) $(k).value = state[k];
    });
    document.querySelectorAll(".seg button").forEach(function (btn) {
      btn.classList.toggle("active", state[btn.dataset.key] === btn.dataset.val);
    });
  }

  function render() {
    var c = compute(state);

    $("hero-remain").textContent = won(c.remain);
    setGauge("hero-bar", "hero-bar-text", c.totalElig, 9000000, "한도 중", true, 0);
    $("hero-total-save").textContent = won(c.penSave + c.htCredit + c.familyCredit) + "원";
    $("hero-extra-save").textContent = won(c.extraSave) + "원";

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

    var isNone = c.isNone;
    $("wrap-housing").classList.toggle("disabled", !isNone);
    $("housing").disabled = !isNone;
    if (isNone) {
      setGauge("bar-housing", "bartxt-housing", state.housing, 3000000, "", false, 0);
      $("badge-housing").classList.toggle("done", state.housing >= 3000000);
      $("hint-housing-left").textContent = "총급여 7,000만 이하·무주택확인서 제출 시 40% 소득공제";
      $("hint-housing").textContent = "소득공제 " + won(c.hElig * 0.4) + "원";
    } else {
      setGauge("bar-housing", "bartxt-housing", 0, 3000000, "제외", false, 0);
      $("badge-housing").classList.remove("done");
      $("hint-housing-left").textContent = "주택 보유 중 → 소득공제 제외";
      $("hint-housing").textContent = "소득공제 0원";
    }

    $("rec-list").innerHTML = c.recs.map(function (r) {
      return '<div class="rec-row ' + (r.good ? "good" : "") + '">' +
        '<div class="l"><span class="t">' + r.t + '</span><span class="s">' + r.s + "</span></div>" +
        '<div class="r">' + r.v + "</div></div>";
    }).join("");

    var notice = $("cap-notice");
    if (c.totalAnnual > 18000000) {
      notice.className = "notice danger";
      notice.innerHTML = "주의: 연금저축+IRP 올해 총 납입액이 <strong>" + won(c.totalAnnual) + "원</strong>으로 연간 한도 <strong>1,800만 원</strong>을 초과했어요.";
    } else if (c.totalAnnual > 9000000) {
      notice.className = "notice";
      notice.innerHTML = "연간 총 납입액 <strong>" + won(c.totalAnnual) + "원</strong> (한도 1,800만 이내). 900만 초과분은 세액공제 대상이 아니며, 인출 시 비과세 처리 확인이 필요합니다.";
    } else if (c.remain === 0) {
      notice.className = "notice ok";
      notice.innerHTML = "연금계좌 세액공제 한도 900만 원을 딱 채우셨어요! <strong>12/30(수) 오전</strong>까지 입금 처리됐는지만 확인하세요.";
    } else {
      notice.className = "notice";
      notice.innerHTML = "예상 <strong>결정세액</strong>이 작으면 공제를 끝까지 못 받을 수 있어요. 큰 금액 입금 전 국세청 홈택스 <strong>연말정산 미리보기</strong>에서 확인하세요.";
    }
  }

  ["pension", "irp", "isa", "hometown", "housing"].forEach(function (k) {
    $(k).addEventListener("input", function () {
      state[k] = Math.max(0, Number($(k).value) || 0);
      saveVal(k, state[k]);
      render();
    });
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
    Object.keys(DEFAULTS).forEach(function (k) {
      state[k] = DEFAULTS[k];
      storageRemove("yt2_" + k);
    });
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
  }
  function closeReport() {
    if (reportScreen.hidden) return;
    reportScreen.hidden = true;
    document.body.classList.remove("no-scroll");
  }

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
      navigator.share({ title: "연말정산 막차 계산기 · 절세 리포트", text: text, url: shareUrl }).catch(function () {
        copyText(text).then(function (ok) { toast(ok ? "요약을 복사했어요" : "공유를 열지 못했어요"); });
      });
    } else {
      copyText(text).then(function (ok) {
        toast(ok ? "요약을 복사했어요. 붙여넣어 공유해 보세요" : "공유를 열지 못했어요");
      });
    }
  });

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
      return;
    }

    wrap.textContent = "";
    if (live.length === 0) {
      // 미리보기용 자리표시 카드 (클릭 불가 · href 없음 · .invalid 주소는 링크로 쓰지 않음)
      slots.forEach(function (s) { wrap.appendChild(buildAffiliateCard(s, false)); });
    } else {
      live.forEach(function (s) { wrap.appendChild(buildAffiliateCard(s, true)); });
    }
  }

  // ── 초기화 ────────────────────────────────────────────────────────────────
  syncInputs();
  render();
  renderAffiliateSlots();
})();
