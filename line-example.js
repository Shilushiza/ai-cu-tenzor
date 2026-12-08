(function () {
  'use strict';
  const form = document.querySelector('#line-example[data-line-example]');
  if (!form) return;

  const fieldset = form.querySelector('input[name="line-rate"]')?.closest('fieldset');
  if (!fieldset) return;

  const rateOutput = form.querySelector('[data-line-rate]');
  const totalOutput = form.querySelector('[data-line-result]');
  const limitOutput = form.querySelector('[data-line-limit]');
  const commentOutput = form.querySelector('[data-line-comment]');
  if (!rateOutput || !totalOutput || !limitOutput || !commentOutput) return;

  const feedRate = 105;
  const controlRate = 95;
  const shiftHours = 8;
  const comments = {
    70: 'Переход с 70 на 90 шт/ч даст ещё 160 изделий за смену.',
    90: 'У участка контроля остаётся запас 5 шт/ч. Это ещё 40 изделий за смену, если ускорить станок.',
    110: 'За час успевают проверить 95 изделий. Ускорение станка с 90 до 110 шт/ч добавило только 40 изделий за смену.'
  };

  function update() {
    const rate = Number(fieldset.querySelector('input[name="line-rate"]:checked')?.value);
    if (!Object.hasOwn(comments, rate)) return;
    const lineRate = Math.min(feedRate, rate, controlRate);
    rateOutput.textContent = String(rate);
    totalOutput.textContent = String(lineRate * shiftHours);
    limitOutput.textContent = lineRate === rate ? 'обработка' : 'контроль';
    commentOutput.textContent = comments[rate];
  }

  fieldset.addEventListener('change', update);
  window.addEventListener('pageshow', update);
  update();
  fieldset.disabled = false;
})();
