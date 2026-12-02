// 결 인테리어 샘플 — 최소 JS: 카카오 버튼 자리 안내, 문의 폼 데모 처리
(function () {
  'use strict';

  // 1) 카카오톡 채널 버튼 자리 (납품 시 실제 채널 주소로 바꾸면 이 코드는 동작하지 않음)
  var note = document.getElementById('kakao-note');
  document.querySelectorAll('[data-placeholder="kakao"]').forEach(function (el) {
    el.addEventListener('click', function () {
      if (note) note.textContent = '샘플 사이트: 이 자리에 업체 카카오톡 채널 주소가 연결됩니다.';
    });
  });

  // 2) 문의 폼 — 확인만 하고 실제 전송은 하지 않음(데모)
  var form = document.getElementById('quote-form');
  if (!form) return;
  var errorBox = document.getElementById('form-error');
  var doneBox = document.getElementById('form-done');

  function setInvalid(el, bad) {
    if (bad) el.setAttribute('aria-invalid', 'true');
    else el.removeAttribute('aria-invalid');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = form.elements.name;
    var tel = form.elements.tel;
    var agree = form.elements.agree;
    var messages = [];
    var firstBad = null;

    var nameBad = !name.value.trim();
    setInvalid(name, nameBad);
    if (nameBad) { messages.push('이름을 적어 주세요.'); firstBad = firstBad || name; }

    var digits = tel.value.replace(/\D/g, '');
    var telBad = digits.length < 9 || digits.length > 11;
    setInvalid(tel, telBad);
    if (telBad) { messages.push('연락처를 숫자로 정확히 적어 주세요.'); firstBad = firstBad || tel; }

    setInvalid(agree, !agree.checked);
    if (!agree.checked) { messages.push('개인정보 수집·이용에 동의해야 신청할 수 있습니다.'); firstBad = firstBad || agree; }

    if (messages.length) {
      errorBox.textContent = messages.join(' ');
      doneBox.textContent = '';
      firstBad.focus();
      return;
    }

    errorBox.textContent = '';
    form.reset();
    doneBox.textContent = '신청이 접수된 것처럼 보이는 데모 화면입니다. 샘플 사이트라 실제로 전송되지 않았습니다.';
    doneBox.focus();
  });
})();
