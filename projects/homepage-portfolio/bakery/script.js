// 오븐앤그레인 샘플 — 최소 스크립트 (시간표 표시, 데모 폼)
(function () {
  'use strict';

  // 1) 오늘 나오는 빵: 지금 시각 기준으로 "방금 나왔어요 / 다음 판" 표시 (한국 시간)
  var bakes = Array.prototype.slice.call(document.querySelectorAll('.bake'));
  if (bakes.length) {
    var now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' }));
    var day = now.getDay(); // 1 = 월요일(휴무)
    var mins = now.getHours() * 60 + now.getMinutes();
    if (day !== 1) {
      var lastIdx = -1;
      bakes.forEach(function (el, i) {
        if (mins >= Number(el.dataset.hour) * 60) lastIdx = i;
      });
      var nextIdx = lastIdx + 1 < bakes.length ? lastIdx + 1 : -1;
      if (lastIdx >= 0 && mins - Number(bakes[lastIdx].dataset.hour) * 60 <= 90) {
        bakes[lastIdx].classList.add('is-now');
        bakes[lastIdx].querySelector('.bake-label').textContent = '방금 나왔어요';
      }
      if (nextIdx >= 0) {
        bakes[nextIdx].querySelector('.bake-label').textContent = '다음에 나오는 빵';
      }
    } else {
      bakes[0].querySelector('.bake-label').textContent = '오늘은 쉬어요 · 내일 8시에 나옵니다';
    }
  }

  // 2) 주문 문의 폼 (데모: 실제 전송 없음)
  var form = document.getElementById('order-form');
  if (!form) return;
  var errorBox = document.getElementById('form-error');
  var doneBox = document.getElementById('form-done');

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
    doneBox.textContent = '샘플 화면입니다. 실제 사이트에서는 이 단계에서 문의가 사장님께 전달됩니다.';
    doneBox.hidden = false;
    doneBox.focus();
    form.reset();
  });
})();
