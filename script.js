'use strict';

/* ===== Mobile nav ===== */
(function () {
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.querySelector('.mobile-nav');
  if (!toggle || !nav) return;
  toggle.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  nav.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', function () {
      nav.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    });
  });
})();

/* ===== Item tabs ===== */
(function () {
  var tabs = document.querySelectorAll('.tab[data-tab]');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (t) {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', String(t === tab));
        var panel = document.getElementById('panel-' + t.dataset.tab);
        if (panel) panel.hidden = t !== tab;
      });
    });
  });
})();

/* ===== FAQ accordion (first item starts open in markup) ===== */
(function () {
  var items = document.querySelectorAll('.faq-item');
  function setHeight(item) {
    var body = item.querySelector('.faq-a');
    body.style.maxHeight = item.classList.contains('open') ? body.scrollHeight + 'px' : '0px';
  }
  items.forEach(function (item) {
    setHeight(item);
    var btn = item.querySelector('.faq-q');
    btn.addEventListener('click', function () {
      var willOpen = !item.classList.contains('open');
      items.forEach(function (other) {
        other.classList.remove('open');
        other.querySelector('.faq-q').setAttribute('aria-expanded', 'false');
        setHeight(other);
      });
      if (willOpen) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
        setHeight(item);
      }
    });
  });
  window.addEventListener('resize', function () {
    items.forEach(setHeight);
  });
})();

/* ===== Cost calculator ===== */
(function () {
  var form = document.getElementById('calc-form');
  if (!form) return;

  var PRICES = {
    distancePerKm: 2000,   // 관외 거리 km당
    limousineEach: 400000, // 리무진 추가 1대
    maleSuitEach: 40000,   // 남자 상복 1벌
    femaleSuitEach: 20000, // 여자 상복 1벌
    noLimousineDeduction: 400000 // 기본 리무진 미사용 공제
  };

  var range = document.getElementById('distance-range');
  var distanceOutput = document.getElementById('distance-output');
  var noLimousine = document.getElementById('no-limousine');
  var linesEl = document.getElementById('calc-lines');
  var totalEl = document.getElementById('calc-total');

  function clampCount(input) {
    var value = parseInt(input.value, 10);
    if (isNaN(value) || value < 0) value = 0;
    var max = parseInt(input.max, 10);
    if (!isNaN(max) && value > max) value = max;
    input.value = value;
    return value;
  }

  function won(amount) {
    return amount.toLocaleString('ko-KR') + '원';
  }

  function paintRange() {
    var pct = (Number(range.value) / Number(range.max)) * 100;
    range.style.setProperty('--fill', pct + '%');
    distanceOutput.textContent = range.value;
  }

  function calculate() {
    var product = form.querySelector('input[name="product"]:checked');
    var base = Number(product.value);
    var distance = Number(range.value) || 0;
    var limousines = clampCount(document.getElementById('limousine'));
    var maleSuits = clampCount(document.getElementById('male-suit'));
    var femaleSuits = clampCount(document.getElementById('female-suit'));
    var deduction = noLimousine.checked ? PRICES.noLimousineDeduction : 0;

    var lines = [
      { label: product.dataset.name + ' 기본', amount: base }
    ];
    if (distance > 0) {
      lines.push({
        label: '관외 운구 <small>' + distance + 'km × 2,000원</small>',
        amount: distance * PRICES.distancePerKm
      });
    }
    if (limousines > 0) {
      lines.push({
        label: '리무진 추가 <small>' + limousines + '대 × 40만 원</small>',
        amount: limousines * PRICES.limousineEach
      });
    }
    if (maleSuits > 0) {
      lines.push({
        label: '남자 상복 <small>' + maleSuits + '벌 × 4만 원</small>',
        amount: maleSuits * PRICES.maleSuitEach
      });
    }
    if (femaleSuits > 0) {
      lines.push({
        label: '여자 상복 <small>' + femaleSuits + '벌 × 2만 원</small>',
        amount: femaleSuits * PRICES.femaleSuitEach
      });
    }
    if (deduction > 0) {
      lines.push({ label: '리무진 미사용 공제', amount: -deduction, deduction: true });
    }

    var total = lines.reduce(function (sum, line) { return sum + line.amount; }, 0);
    if (total < 0) total = 0;

    linesEl.innerHTML = lines.map(function (line) {
      return '<li' + (line.deduction ? ' class="deduction"' : '') + '><span>' + line.label +
        '</span><strong>' + (line.amount < 0 ? '−' : '') + won(Math.abs(line.amount)) + '</strong></li>';
    }).join('');
    totalEl.textContent = won(total);
  }

  form.addEventListener('input', function () {
    paintRange();
    calculate();
  });
  form.addEventListener('change', calculate);
  form.addEventListener('submit', function (event) { event.preventDefault(); });

  /* Steppers */
  form.querySelectorAll('.stepper button[data-target]').forEach(function (button) {
    button.addEventListener('click', function () {
      var input = document.getElementById(button.dataset.target);
      input.value = (parseInt(input.value, 10) || 0) + Number(button.dataset.step);
      clampCount(input);
      calculate();
    });
  });

  /* Product cards preselect the calculator product */
  document.querySelectorAll('[data-product-link]').forEach(function (link) {
    link.addEventListener('click', function () {
      var radio = form.querySelector('input[name="product"][data-key="' + link.dataset.productLink + '"]');
      if (radio) {
        radio.checked = true;
        calculate();
      }
    });
  });

  paintRange();
  calculate();
})();

/* ===== Contact form (front-end only, sends nothing) ===== */
(function () {
  var form = document.getElementById('contact-form');
  var notice = document.getElementById('form-notice');
  if (!form || !notice) return;
  form.addEventListener('submit', function (event) {
    var name = form.elements.name.value.trim();
    var phone = form.elements.phone.value.trim();
    notice.hidden = false;
    if (!name || !phone) {
      event.preventDefault();
      notice.textContent = '이름과 연락처를 입력해 주세요.';
      return;
    }
    if (location.hostname.indexOf('githack') !== -1) {
      event.preventDefault();
      notice.textContent = '미리보기 주소에서는 신청이 전송되지 않습니다. 배포된 서비스 주소에서 신청해 주세요.';
      return;
    }
    notice.textContent = '신청을 보내고 있습니다…';
  });
})();
