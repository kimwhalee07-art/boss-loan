/**
 * 소상공인 대출 상환 계산 엔진 (DOM 비의존)
 * 원리금균등 / 원금균등 / 만기일시 + 거치기간 + 중도상환수수료
 */
(function (global) {
  'use strict';

  var METHODS = {
    equal: '원리금균등',
    principal: '원금균등',
    bullet: '만기일시'
  };

  function round(n) {
    return Math.round(n);
  }

  /**
   * @param {Object} input
   * @param {number} input.principal   원금(원)
   * @param {number} input.annualRate  연 이자율(%)
   * @param {number} input.months      총 기간(개월)
   * @param {number} input.graceMonths 거치 기간(개월)
   * @param {string} input.method      equal | principal | bullet
   * @param {number} [input.monthlyProfit] 월 순수익(원) – 상환 안전도 계산용
   * @param {number} [input.prepayMonth]   중도상환 시점(개월차, 1부터)
   * @param {number} [input.prepayFeeRate] 중도상환수수료율(%)
   */
  function calculate(input) {
    var P = Math.max(0, Number(input.principal) || 0);
    var annual = Math.max(0, Number(input.annualRate) || 0);
    var months = Math.max(1, Math.floor(Number(input.months) || 1));
    var grace = Math.min(months, Math.max(0, Math.floor(Number(input.graceMonths) || 0)));
    var method = METHODS[input.method] ? input.method : 'equal';
    var profit = Math.max(0, Number(input.monthlyProfit) || 0);

    var r = annual / 100 / 12;
    var n = months - grace; // 실제 원금 상환 개월 수

    var schedule = [];
    var balance = P;
    var totalInterest = 0;
    var totalPrincipal = 0;

    // 원리금균등 월 납입액 (거치 후)
    var annuity = 0;
    if (method === 'equal' && n > 0) {
      annuity = r === 0 ? P / n : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    }
    var equalPrincipal = n > 0 ? P / n : 0;

    for (var m = 1; m <= months; m++) {
      var interest = round(balance * r);
      var principalPart = 0;
      var payment = 0;

      if (m <= grace) {
        // 거치 기간: 이자만
        payment = interest;
      } else if (method === 'bullet') {
        principalPart = m === months ? balance : 0;
        payment = interest + principalPart;
      } else if (method === 'principal') {
        principalPart = m === months ? balance : round(equalPrincipal);
        if (principalPart > balance) principalPart = balance;
        payment = interest + principalPart;
      } else {
        // 원리금균등
        if (m === months) {
          principalPart = balance;
        } else {
          principalPart = round(annuity - interest);
        }
        if (principalPart > balance) principalPart = balance;
        if (principalPart < 0) principalPart = 0;
        payment = interest + principalPart;
      }

      balance = Math.max(0, balance - principalPart);
      totalInterest += interest;
      totalPrincipal += principalPart;

      schedule.push({
        month: m,
        payment: payment,
        interest: interest,
        principal: principalPart,
        balance: balance
      });
    }

    var firstPayment = schedule[Math.min(grace, months - 1)].payment;
    var peakPayment = schedule.reduce(function (max, row) {
      return row.payment > max ? row.payment : max;
    }, 0);
    var gracePayment = grace > 0 ? schedule[0].payment : 0;

    // 중도상환수수료 (상환금액 × 수수료율 × 잔여기간/전체기간, 월 단위 근사)
    var prepay = null;
    var prepayMonth = Math.floor(Number(input.prepayMonth) || 0);
    var prepayRate = Math.max(0, Number(input.prepayFeeRate) || 0);
    if (prepayMonth > 0 && prepayMonth <= months && prepayRate > 0) {
      var remainBefore = prepayMonth === 1 ? P : schedule[prepayMonth - 2].balance;
      var remainMonths = months - (prepayMonth - 1);
      var fee = round(remainBefore * (prepayRate / 100) * (remainMonths / months));
      var savedInterest = 0;
      for (var i = prepayMonth - 1; i < schedule.length; i++) {
        savedInterest += schedule[i].interest;
      }
      prepay = {
        month: prepayMonth,
        balance: remainBefore,
        fee: fee,
        savedInterest: savedInterest,
        netBenefit: savedInterest - fee
      };
    }

    var totalPayment = totalPrincipal + totalInterest;
    var safety = null;
    if (profit > 0) {
      var ratio = (firstPayment / profit) * 100;
      safety = {
        ratio: ratio,
        status: ratio <= 30 ? 'safe' : ratio <= 50 ? 'caution' : 'danger'
      };
    }

    return {
      principal: P,
      annualRate: annual,
      months: months,
      graceMonths: grace,
      method: method,
      methodLabel: METHODS[method],
      monthlyRate: r,
      gracePayment: gracePayment,
      firstPayment: firstPayment,
      peakPayment: peakPayment,
      totalInterest: totalInterest,
      totalPayment: totalPayment,
      schedule: schedule,
      prepay: prepay,
      safety: safety,
      effectiveMonthlyRate: P > 0 && months > 0 ? (totalInterest / P / months) * 100 : 0
    };
  }

  function formatNumber(n) {
    return Math.round(Number(n) || 0).toLocaleString('ko-KR');
  }

  function formatKRW(n) {
    return formatNumber(n) + '원';
  }

  /** 만원 단위 금액을 원 단위로 */
  function manwonToWon(v) {
    return Math.round((Number(v) || 0) * 10000);
  }

  function toCSV(res) {
    var lines = ['회차,월 납입액(원),이자(원),원금(원),잔액(원)'];
    res.schedule.forEach(function (row) {
      lines.push([row.month, row.payment, row.interest, row.principal, row.balance].join(','));
    });
    lines.push(['합계', res.totalPayment, res.totalInterest, res.principal, 0].join(','));
    return lines.join('\n');
  }

  var api = {
    calculate: calculate,
    formatKRW: formatKRW,
    formatNumber: formatNumber,
    manwonToWon: manwonToWon,
    toCSV: toCSV,
    METHODS: METHODS
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.LoanCalc = api;
  }
})(this);
