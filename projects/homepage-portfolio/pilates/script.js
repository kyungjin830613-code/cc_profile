/* 숨 필라테스 — 최소 동작 스크립트 (메뉴, 가로 카드, 시간표 탭, 예약 폼 데모) */
(function () {
  'use strict';

  /* 1. 모바일 메뉴 */
  var menuBtn = document.querySelector('.menu-btn');
  var nav = document.getElementById('site-nav');
  function closeMenu() {
    nav.classList.remove('is-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.querySelector('.sr-only').textContent = '메뉴 열기';
  }
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', function () {
      var open = menuBtn.getAttribute('aria-expanded') === 'true';
      if (open) { closeMenu(); return; }
      nav.classList.add('is-open');
      menuBtn.setAttribute('aria-expanded', 'true');
      menuBtn.querySelector('.sr-only').textContent = '메뉴 닫기';
    });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) closeMenu(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { closeMenu(); menuBtn.focus(); }
    });
  }

  /* 2. 수업 가로 카드 화살표 */
  document.querySelectorAll('.rail-btn').forEach(function (btn) {
    var rail = document.getElementById(btn.dataset.rail);
    if (!rail) return;
    btn.addEventListener('click', function () {
      var card = rail.querySelector('.class-card');
      var step = card ? card.getBoundingClientRect().width + 20 : rail.clientWidth * 0.8;
      rail.scrollBy({ left: step * Number(btn.dataset.dir), behavior: 'smooth' });
    });
  });
  function updateRail(rail) {
    var max = rail.scrollWidth - rail.clientWidth - 2;
    document.querySelectorAll('.rail-btn[data-rail="' + rail.id + '"]').forEach(function (b) {
      b.disabled = Number(b.dataset.dir) < 0 ? rail.scrollLeft <= 2 : rail.scrollLeft >= max;
    });
  }
  document.querySelectorAll('.rail').forEach(function (rail) {
    rail.addEventListener('scroll', function () { updateRail(rail); }, { passive: true });
    window.addEventListener('resize', function () { updateRail(rail); });
    updateRail(rail);
  });

  /* 3. 시간표: 모바일 요일 탭 (표에서 자동 생성) */
  var table = document.getElementById('schedule-table');
  var tabsBox = document.getElementById('schedule-tabs');
  if (table && tabsBox) {
    var days = Array.prototype.map.call(table.tHead.rows[0].cells, function (c) { return c.textContent.trim(); }).slice(1);
    var rows = Array.prototype.slice.call(table.tBodies[0].rows);
    var tabList = document.createElement('div');
    tabList.className = 'day-tabs';
    tabList.setAttribute('role', 'tablist');
    tabList.setAttribute('aria-label', '요일 선택');
    var panel = document.createElement('div');
    panel.className = 'day-panel';
    panel.id = 'day-panel';
    panel.setAttribute('role', 'tabpanel');
    panel.tabIndex = 0;

    function render(i) {
      tabList.querySelectorAll('.day-tab').forEach(function (t, j) {
        var on = i === j;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
      });
      panel.setAttribute('aria-labelledby', 'day-tab-' + i);
      var ul = document.createElement('ul');
      rows.forEach(function (r) {
        var tag = r.cells[i + 1].querySelector('.tag');
        if (!tag) return;
        var li = document.createElement('li');
        var time = document.createElement('span');
        time.className = 'day-time';
        time.textContent = r.cells[0].textContent.trim();
        li.appendChild(time);
        li.appendChild(tag.cloneNode(true));
        ul.appendChild(li);
      });
      panel.innerHTML = '';
      if (ul.children.length) panel.appendChild(ul);
      else { var p = document.createElement('p'); p.className = 'day-empty'; p.textContent = '이날은 그룹 수업이 없습니다.'; panel.appendChild(p); }
    }

    days.forEach(function (d, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'day-tab';
      b.id = 'day-tab-' + i;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', 'day-panel');
      b.textContent = d;
      b.addEventListener('click', function () { render(i); });
      b.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowRight') n = (i + 1) % days.length;
        if (e.key === 'ArrowLeft') n = (i - 1 + days.length) % days.length;
        if (e.key === 'Home') n = 0;
        if (e.key === 'End') n = days.length - 1;
        if (n === null) return;
        e.preventDefault();
        render(n);
        tabList.children[n].focus();
      });
      tabList.appendChild(b);
    });
    tabsBox.appendChild(tabList);
    tabsBox.appendChild(panel);
    tabsBox.hidden = false;
    document.documentElement.classList.add('has-tabs');
    var today = new Date().getDay(); // 0=일
    render(today >= 1 && today <= 6 ? today - 1 : 0);
  }

  /* 4. 가격 카드 → 예약 폼 수업 미리 고르기 */
  var classSelect = document.getElementById('f-class');
  document.querySelectorAll('[data-plan]').forEach(function (a) {
    a.addEventListener('click', function () { if (classSelect) classSelect.value = a.dataset.plan; });
  });

  /* 5. 예약 폼 (데모: 실제 전송 안 함) */
  var form = document.getElementById('booking-form');
  if (form) {
    var result = document.getElementById('form-result');
    var checks = [
      { el: form.elements.name, err: 'e-name', ok: function (v) { return v.trim().length > 0; } },
      { el: form.elements.phone, err: 'e-phone', ok: function (v) { return /^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(v.trim()); } },
      { el: form.elements.time, err: 'e-time', ok: function (v) { return v !== ''; } },
      { el: form.elements.agree, err: 'e-agree', ok: function () { return form.elements.agree.checked; } }
    ];
    checks.forEach(function (c) { c.el.setAttribute('aria-describedby', ((c.el.getAttribute('aria-describedby') || '') + ' ' + c.err).trim()); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var firstBad = null;
      checks.forEach(function (c) {
        var good = c.ok(c.el.value);
        document.getElementById(c.err).hidden = good;
        c.el.setAttribute('aria-invalid', good ? 'false' : 'true');
        if (!good && !firstBad) firstBad = c.el;
      });
      if (firstBad) { result.textContent = ''; firstBad.focus(); return; }
      result.textContent = form.elements.name.value.trim() + '님, 예약 신청 내용을 확인했습니다. 실제 사이트라면 이 내용이 스튜디오로 전송됩니다. (샘플이라 전송되지 않음)';
      form.reset();
      checks.forEach(function (c) { c.el.removeAttribute('aria-invalid'); });
    });
  }
})();
