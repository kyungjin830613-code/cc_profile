// 마정곳간 시안 — 최소 스크립트 (데모 문의 폼, 받으실 날짜 최소값)
(function () {
  'use strict';

  var form = document.getElementById('order-form');
  if (!form) return;
  var errorBox = document.getElementById('form-error');
  var doneBox = document.getElementById('form-done');

  // 받으실 날짜: 오늘 이전은 고를 수 없게 (한국 시간 기준)
  var dateInput = form.elements.date;
  if (dateInput) {
    var now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' }));
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    dateInput.min = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var problems = [];
    var name = form.elements.name;
    var phone = form.elements.phone;
    var agree = form.elements.agree;
    [name, phone, agree].forEach(function (f) { f.removeAttribute('aria-invalid'); });

    if (!name.value.trim()) { problems.push('이름'); name.setAttribute('aria-invalid', 'true'); }
    if (!/^[0-9\-\s]{9,14}$/.test(phone.value.trim())) { problems.push('연락처(숫자)'); phone.setAttribute('aria-invalid', 'true'); }
    if (!agree.checked) { problems.push('개인정보 수집·이용 동의'); agree.setAttribute('aria-invalid', 'true'); }

    if (problems.length) {
      errorBox.textContent = problems.join(', ') + ' 항목을 확인해 주세요.';
      errorBox.hidden = false;
      doneBox.hidden = true;
      var first = form.querySelector('[aria-invalid="true"]');
      if (first) first.focus();
      return;
    }
    errorBox.hidden = true;
    doneBox.textContent = '시안 화면이라 전송되지 않았습니다. 실제 사이트에서는 이 단계에서 문의가 사장님께 전달됩니다.';
    doneBox.hidden = false;
    doneBox.focus();
    form.reset();
  });
})();
