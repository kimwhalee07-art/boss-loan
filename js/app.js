/**
 * 소상공인 대출 이자 계산기 — UI 컨트롤러
 */
(function () {
  'use strict';

  var calc = window.LoanCalc;
  if (!calc) return;

  var STORAGE_KEY = 'boss_loan_state_v1';
  var $ = function (id) { return document.getElementById(id); };

  var els = {
    principal: $('principal'),
    rate: $('rate'),
    months: $('months'),
    grace: $('grace'),
    profit: $('profit'),
    prepayMonth: $('prepay-month'),
    prepayRate: $('prepay-rate'),
    rGrace: $('r-grace'),
    rFirst: $('r-first'),
    rFirstLabel: $('r-first-label'),
    rInterest: $('r-interest'),
    rTotal: $('r-total'),
    safetyRatio: $('safety-ratio'),
    safetyFill: $('safety-fill'),
    safetyDesc: $('safety-desc'),
    prepayCard: $('prepay-card'),
    prepayMonthLabel: $('prepay-month-label'),
    prepayLine1: $('prepay-line-1'),
    prepayLine2: $('prepay-line-2'),
    scheduleBody: $('schedule-body'),
    scheduleWrap: $('schedule-wrap'),
    toggleTable: $('toggle-table'),
    csvBtn: $('csv-btn')
  };

  var lastResult = null;

  function won(value) {
    return calc.formatNumber(value) + '<small>원</small>';
  }

  function readState() {
    var methodEl = document.querySelector('input[name="method"]:checked');
    return {
      principal: calc.manwonToWon(els.principal.value),
      annualRate: Number(els.rate.value) || 0,
      months: Number(els.months.value) || 0,
      graceMonths: Number(els.grace.value) || 0,
      method: methodEl ? methodEl.value : 'equal',
      monthlyProfit: calc.manwonToWon(els.profit.value),
      prepayMonth: Number(els.prepayMonth.value) || 0,
      prepayFeeRate: Number(els.prepayRate.value) || 0
    };
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        principal: els.principal.value,
        rate: els.rate.value,
        months: els.months.value,
        grace: els.grace.value,
        method: state.method,
        profit: els.profit.value,
        prepayMonth: els.prepayMonth.value,
        prepayRate: els.prepayRate.value
      }));
    } catch (e) { /* 저장소를 쓸 수 없는 환경은 무시 */ }
  }

  function loadState() {
    var raw;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { return; }
    if (!raw) return;
    var s;
    try { s = JSON.parse(raw); } catch (e) { return; }
    if (s.principal != null) els.principal.value = s.principal;
    if (s.rate != null) els.rate.value = s.rate;
    if (s.months != null) els.months.value = s.months;
    if (s.grace != null) els.grace.value = s.grace;
    if (s.profit != null) els.profit.value = s.profit;
    if (s.prepayMonth != null) els.prepayMonth.value = s.prepayMonth;
    if (s.prepayRate != null) els.prepayRate.value = s.prepayRate;
    if (s.method) {
      var radio = document.querySelector('input[name="method"][value="' + s.method + '"]');
      if (radio) radio.checked = true;
    }
  }

  function applyProfitParam() {
    var params = new URLSearchParams(window.location.search);
    var profit = params.get('profit');
    if (profit) {
      var won = Number(profit);
      if (isFinite(won) && won > 0) els.profit.value = Math.round(won / 10000);
    }
  }

  function renderSchedule(res, prepayMonth) {
    var rows = [];
    res.schedule.forEach(function (row) {
      var cls = '';
      if (row.month <= res.graceMonths) cls = 'grace';
      if (prepayMonth && row.month === prepayMonth) cls = 'prepay-row';
      rows.push(
        '<tr class="' + cls + '"><td>' + row.month + '회</td><td>' + calc.formatNumber(row.payment) +
        '</td><td>' + calc.formatNumber(row.interest) + '</td><td>' + calc.formatNumber(row.principal) +
        '</td><td>' + calc.formatNumber(row.balance) + '</td></tr>'
      );
    });
    els.scheduleBody.innerHTML = rows.join('');
  }

  function renderSafety(res) {
    if (!res.safety) {
      els.safetyRatio.textContent = '—';
      els.safetyFill.style.width = '0%';
      els.safetyFill.style.background = 'var(--emerald)';
      els.safetyDesc.textContent = '월 순수익을 입력하면 상환 부담 비율을 계산합니다.';
      return;
    }
    var ratio = res.safety.ratio;
    var pct = Math.min(100, Math.max(0, ratio));
    els.safetyRatio.textContent = ratio.toFixed(0) + '%';
    els.safetyRatio.style.color =
      res.safety.status === 'safe' ? 'var(--emerald)' :
      res.safety.status === 'caution' ? 'var(--amber)' : 'var(--red)';
    els.safetyFill.style.width = pct + '%';
    els.safetyFill.style.background =
      res.safety.status === 'safe' ? 'var(--emerald)' :
      res.safety.status === 'caution' ? 'var(--amber)' : 'var(--red)';

    var msg = {
      safe: '안전 구간입니다. 순수익의 30% 이내에서 상환하고 있습니다.',
      caution: '주의 구간입니다. 매출이 10~20%만 줄어도 상환이 빠듯해질 수 있습니다.',
      danger: '위험 구간입니다. 원금을 줄이거나 기간을 늘려 월 납입액을 낮추는 것을 검토하세요.'
    };
    els.safetyDesc.textContent = msg[res.safety.status];
  }

  function renderPrepay(res) {
    if (!res.prepay) {
      els.prepayCard.hidden = true;
      return;
    }
    els.prepayCard.hidden = false;
    els.prepayMonthLabel.textContent = res.prepay.month + '개월 차';
    els.prepayLine1.innerHTML =
      '남은 원금 <strong>' + calc.formatKRW(res.prepay.balance) + '</strong>, 수수료 <strong>' +
      calc.formatKRW(res.prepay.fee) + '</strong>를 함께 갚게 됩니다.';
    els.prepayLine2.innerHTML = res.prepay.netBenefit >= 0
      ? '남은 기간에 아끼는 이자 ' + calc.formatKRW(res.prepay.savedInterest) + '에서 수수료를 빼면 <strong>' +
        calc.formatKRW(res.prepay.netBenefit) + '</strong>만큼 이득입니다.'
      : '아끼는 이자 ' + calc.formatKRW(res.prepay.savedInterest) + '보다 수수료가 커서, 지금 갚으면 <strong>' +
        calc.formatKRW(-res.prepay.netBenefit) + '</strong> 손해입니다.';
  }

  function update() {
    var state = readState();

    if (!state.principal || !state.months || !state.annualRate) {
      return;
    }

    var res = calc.calculate(state);
    lastResult = res;

    els.rGrace.innerHTML = res.graceMonths > 0 ? won(res.gracePayment) : '—';
    els.rFirst.innerHTML = won(res.firstPayment);
    els.rFirstLabel.textContent = res.graceMonths > 0 ? '상환 시작 후 월 납입액' : '월 납입액';
    els.rInterest.innerHTML = won(res.totalInterest);
    els.rTotal.innerHTML = won(res.totalPayment);

    renderSafety(res);
    renderPrepay(res);
    renderSchedule(res, res.prepay ? res.prepay.month : 0);
    saveState(state);
  }

  function bindChips() {
    document.querySelectorAll('.chip[data-principal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        els.principal.value = btn.getAttribute('data-principal');
        update();
      });
    });
    document.querySelectorAll('.chip[data-months]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        els.months.value = btn.getAttribute('data-months');
        update();
      });
    });
  }

  function bindEvents() {
    [els.principal, els.rate, els.months, els.grace, els.profit, els.prepayMonth, els.prepayRate].forEach(function (el) {
      el.addEventListener('input', update);
      el.addEventListener('change', update);
    });
    document.querySelectorAll('input[name="method"]').forEach(function (el) {
      el.addEventListener('change', update);
    });

    els.toggleTable.addEventListener('click', function () {
      var expanded = els.toggleTable.getAttribute('aria-expanded') === 'true';
      els.toggleTable.setAttribute('aria-expanded', String(!expanded));
      els.toggleTable.textContent = expanded ? '펼치기' : '접기';
      els.scheduleWrap.style.display = expanded ? 'none' : 'block';
    });

    els.csvBtn.addEventListener('click', function () {
      if (!lastResult) return;
      var blob = new Blob(['\ufeff' + calc.toCSV(lastResult)], { type: 'text/csv;charset=utf-8;' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = '대출상환스케줄_' + lastResult.principal + '원_' + lastResult.months + '개월.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }

  loadState();
  applyProfitParam();
  bindChips();
  bindEvents();
  update();
})();

;(function () {
  function initFreeDiagMailto() {
    var btn = document.getElementById('free-diag-cta-btn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var text = function (id, fb) {
        var el = document.getElementById(id);
        return el && el.textContent ? el.textContent.trim() : (fb || '-');
      };
      var val = function (id, fb) {
        var el = document.getElementById(id);
        return el && el.value ? el.value : (fb || '-');
      };
      var repayEl = document.querySelector('input[name="repayType"]:checked, .seg-btn.is-active, .repay-btn.active');
      var repay = repayEl ? repayEl.textContent.trim() || repayEl.value : '상환방식';
      var first = text('r-first');
      var interest = text('r-interest');
      var total = text('r-total');
      var safety = text('safety-ratio');
      var principal = val('principal', '');
      var rate = val('rate', '');
      var addr = ['monolith.ops.kr', 'gmail.com'].join('@');
      var subject = '[무료 진단 요청] 사업자 대출 · 월 납입액 ' + first + ' (총이자 ' + interest + ')';
      var body = [
        '안녕하세요, 소상공인 대출 이자 계산기(loan.bossmargin.kr)에서 내 업종 맞춤 무료 진단을 신청합니다.',
        '',
        '■ 방금 계산한 대출 수치',
        '- 대출원금/금리: ' + (principal ? principal + '만 원' : '-') + (rate ? ' / 연 ' + rate + '%' : ''),
        '- 상환 방식: ' + repay,
        '- 월 납입액: ' + first,
        '- 총 이자: ' + interest,
        '- 총 상환액: ' + total,
        '- 상환 안전도: ' + safety,
        '',
        '■ 추가로 점검받고 싶은 고민(자유 작성):',
        ''
      ].join('\n');
      window.location.href = 'mailto:' + addr + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFreeDiagMailto);
  } else {
    initFreeDiagMailto();
  }
})();

;(function () {
  function buildNextCalcCards() {
    var box = document.getElementById('next-calc-cards');
    if (!box) return;
    var text = function (id) {
      var el = document.getElementById(id);
      return el && el.textContent ? el.textContent.trim() : '';
    };
    var safetyNum = parseFloat(text('safety-ratio').replace(/[^0-9.]/g, ''));
    var highBurden = !isNaN(safetyNum) && safetyNum >= 10;

    var cards = [
      {
        title: '상가 임대료·권리금 계산기',
        desc: highBurden
          ? '대출 상환 부담이 높습니다 — 월세 비율부터 점검해보세요'
          : '대출 원리금과 월세·관리비 고정비 합계 함께 점검하기',
        url: 'https://rent.bossmargin.kr/'
      },
      {
        title: '사장님 부가가치세 계산기',
        desc: '원리금 외에 반기·연간 부가세 납부액까지 빼야 진짜 현금흐름',
        url: 'https://vat.bossmargin.kr/'
      }
    ];
    box.innerHTML = '';
    cards.forEach(function (c) {
      var a = document.createElement('a');
      a.href = c.url;
      a.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 14px;border:1px solid #E2E8F0;border-radius:12px;background:#F8FAFC;text-decoration:none;color:#0F172A;min-height:46px;';
      var left = document.createElement('div');
      var t = document.createElement('div');
      t.textContent = c.title;
      t.style.cssText = 'font-size:14px;font-weight:700;color:#1B64DA;';
      var d = document.createElement('div');
      d.textContent = c.desc;
      d.style.cssText = 'font-size:12px;color:#475569;margin-top:2px;line-height:1.4;word-break:keep-all;';
      var arr = document.createElement('span');
      arr.textContent = '→';
      arr.style.cssText = 'font-size:15px;font-weight:700;color:#1B64DA;flex-shrink:0;';
      left.appendChild(t);
      left.appendChild(d);
      a.appendChild(left);
      a.appendChild(arr);
      box.appendChild(a);
    });
  }
  function initNextCalc() {
    buildNextCalcCards();
    document.addEventListener('input', function () { setTimeout(buildNextCalcCards, 40); });
    document.addEventListener('change', function () { setTimeout(buildNextCalcCards, 40); });
    document.addEventListener('click', function () { setTimeout(buildNextCalcCards, 40); });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initNextCalc);
  } else {
    initNextCalc();
  }
})();
;(function () {
  function fallbackCopy(text, onDone, onFail) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) onDone();
      else onFail();
    } catch (e) {
      onFail();
    }
  }
  function copyText(text, onDone, onFail) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(onDone, function () {
        fallbackCopy(text, onDone, onFail);
      });
    } else {
      fallbackCopy(text, onDone, onFail);
    }
  }
  function bindCopyButton(siteName, buildSummary) {
    var btn = document.getElementById('share-copy-btn');
    if (!btn || btn.dataset.shareBound === '1') return;
    btn.dataset.shareBound = '1';
    var origText = btn.textContent;
    var origBg = btn.style.background;
    var origBorder = btn.style.borderColor;
    var origColor = btn.style.color;
    var resetTimer = null;
    btn.addEventListener('click', function () {
      var summary = buildSummary();
      copyText(summary, function () {
        if (resetTimer) clearTimeout(resetTimer);
        btn.textContent = '복사됨 ✓';
        btn.style.background = '#ecfdf5';
        btn.style.borderColor = '#10b981';
        btn.style.color = '#065f46';
        if (typeof window.gtag === 'function') {
          window.gtag('event', 'share_copy_click', { site: siteName });
        }
        resetTimer = setTimeout(function () {
          btn.textContent = origText;
          btn.style.background = origBg;
          btn.style.borderColor = origBorder;
          btn.style.color = origColor;
        }, 2000);
      }, function () {
        if (resetTimer) clearTimeout(resetTimer);
        btn.textContent = '복사 실패 — 길게 눌러 복사';
        resetTimer = setTimeout(function () {
          btn.textContent = origText;
        }, 2500);
      });
    });
  }

  function txt(id, fb) {
    var el = document.getElementById(id);
    return el && el.textContent ? el.textContent.replace(/\s+/g, ' ').trim() : (fb || '-');
  }
  function val(id, fb) {
    var el = document.getElementById(id);
    return el && el.value ? String(el.value).trim() : (fb || '0');
  }
  function initShareCopy() {
    bindCopyButton('boss-loan', function () {
      var pNum = parseFloat(val('principal', '0').replace(/,/g, '')) || 0;
      var pStr = pNum.toLocaleString('ko-KR') + '만 원';
      var rate = val('rate', '0');
      var months = val('months', '0');
      var first = txt('r-first');
      var interest = txt('r-interest');
      var safety = txt('safety-ratio', '미입력');
      if (safety === '—' || safety === '-') safety = '미입력';
      return '[소상공인 대출 이자 계산] 대출 ' + pStr + '(' + rate + '%·' + months + '개월) → 월 납입액 ' + first + ' · 총 이자 ' + interest + ' · 상환 안전비율 ' + safety + '\n직접 계산해보기 👉 https://loan.bossmargin.kr/?utm_source=share&utm_medium=copy';
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initShareCopy);
  else initShareCopy();
})();
