(function () {
  'use strict';
  const times = ['06:00', '07:00', '08:00', '09:00', '10:00'];
  const reference = {low: 2, high: 2.8};
  const pumps = {
    n11: {
      name: 'Н‑11',
      readings: [2.3, 3.8, 3.5, 2.7, 2.4],
      observation: 'Вибрация вернулась в обычный диапазон',
      detail: 'В 07:00 виброскорость поднялась до 3,8 мм/с. К 09:00 показание вернулось в обычный диапазон и в 10:00 оставалось в нём.',
      next: 'При обходе сверьте журнал с временем краткого подъёма. Повторный замер поможет проверить, сохраняется ли обычный уровень.'
    },
    n12: {
      name: 'Н‑12',
      readings: [2.4, 3.0, 3.5, 4.0, 4.4],
      observation: 'Вибрация растёт с каждым замером',
      detail: 'В 07:00 виброскорость вышла за обычный диапазон. Каждый из трёх следующих замеров оказался выше предыдущего. К 10:00 значение достигло 4,4 мм/с.',
      next: 'Начните обход с Н‑12. Сверьте нагрузку по журналу и повторите замер на той же опоре.'
    }
  };
  const decimal = value => value.toFixed(1).replace('.', ',');
  const normal = `${decimal(reference.low)}–${decimal(reference.high)} мм/с`;
  const valuesAt = pump => pump.readings[pump.readings.length - 1];
  const keysFor = key => Object.hasOwn(pumps, key) ? [key] : Object.keys(pumps);
  const links = {
    site: '<a href="index.html">На сайт Тензора</a>',
    comparison: '<a href="#rounds">К сравнению насосов</a>',
    fullCase: '<a href="#pn01-analysis">Разобрать отдельный пример ПН‑01</a>'
  };

  function chart(key) {
    const keys = keysFor(key);
    const y = value => (4.8 - value) / (4.8 - 1.6) * 100;
    const x = index => index / (times.length - 1) * 100;
    const description = keys.map(id => `${pumps[id].name} — ${pumps[id].readings.map(decimal).join(', ')} мм/с`).join('. ');
    const traces = keys.map(id => {
      const points = pumps[id].readings.map((value, index) => `${x(index)},${y(value)}`).join(' ');
      return `<polyline class="rc-trace rc-trace--${id}" points="${points}" vector-effect="non-scaling-stroke" />`;
    }).join('');
    const ticks = [2, 3, 4];
    const endMarkers = keys.map(id => `<span class="rc-end rc-end--${id}" style="top:${y(valuesAt(pumps[id]))}%"></span>`).join('');
    const legend = keys.map(id => `<span><i class="rc-swatch rc-swatch--${id}"></i>${pumps[id].name}</span>`).join('');
    return `<figure class="rc-chart">
      <div class="rc-chart-key">${legend}<span><i class="rc-swatch rc-swatch--range"></i>Обычный диапазон</span></div>
      <div class="rc-unit">Виброскорость, мм/с</div>
      <div class="rc-graph" role="img" aria-label="Замеры с 06:00 до 10:00 с интервалом в час. ${description}. Обычный диапазон ${normal}.">
        <div class="rc-scale" aria-hidden="true">${ticks.map(value => `<span style="top:${y(value)}%">${decimal(value)}</span>`).join('')}</div>
        <div class="rc-plot" aria-hidden="true">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false" aria-hidden="true">
            <rect x="0" y="${y(reference.high)}" width="100" height="${y(reference.low) - y(reference.high)}" class="rc-range"></rect>
            ${ticks.map(value => `<line x1="0" x2="100" y1="${y(value)}" y2="${y(value)}" class="rc-rule" vector-effect="non-scaling-stroke"/>`).join('')}
            ${traces}
          </svg>${endMarkers}
        </div>
        <div class="rc-time" aria-hidden="true">${times.map(t => `<span>${t}</span>`).join('')}</div>
      </div>
    </figure>`;
  }

  function table(key, expanded = false) {
    const keys = keysFor(key);
    return `<details class="rc-table"${expanded ? ' open' : ''}>
      <summary>Показания по часам</summary>
      <table><caption>Виброскорость опоры, мм/с</caption><thead><tr><th scope="col">Время</th>${keys.map(id => `<th scope="col">${pumps[id].name}</th>`).join('')}</tr></thead>
      <tbody>${times.map((time, index) => `<tr><th scope="row">${time}</th>${keys.map(id => `<td>${decimal(pumps[id].readings[index])}</td>`).join('')}</tr>`).join('')}</tbody></table>
    </details>`;
  }

  function response(key, record) {
    if (!record) {
      const pump = pumps[key];
      return { priority: key === 'n12' ? 1 : 4, title: pump.observation, action: pump.next, owner: 'Механик смены' };
    }
    if (record.context === 'sensor') return {
      priority: 2, title: 'Качество замера под вопросом',
      action: 'Проверьте канал измерения и получите достоверный замер на той же опоре.', owner: 'Специалист КИПиА'
    };
    if (record.context === 'load') return {
      priority: 2, title: 'Изменилась нагрузка',
      action: 'Сверьте режим по сменному журналу. Повторите измерение при сопоставимой нагрузке.', owner: 'Механик смены'
    };
    if (record.reading > reference.high) return {
      priority: 0, title: 'Повторный замер выше обычного',
      action: 'Передайте диагносту оба ряда показаний, точку замера и сведения о нагрузке.', owner: 'Диагност смены'
    };
    if (record.reading < reference.low) return {
      priority: 2, title: 'Повторный замер ниже обычного',
      action: 'Сверьте точку замера и установку датчика, затем повторите измерение.', owner: 'Механик и специалист КИПиА'
    };
    return {
      priority: 4, title: 'Повторный замер в обычном диапазоне',
      action: 'Внесите замер в сменный журнал и проследите за показанием на следующем обходе.', owner: 'Механик смены'
    };
  }

  const contextNames = {
    comparable: 'Та же точка и сопоставимая нагрузка',
    load: 'Нагрузка изменилась',
    sensor: 'Качество измерения под вопросом'
  };
  const displayReading = value => value.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 3 });

  function observationText(record) {
    const value = record.reading === null ? '' : ` · ${displayReading(record.reading)} мм/с`;
    return contextNames[record.context] + value;
  }

  function recordCheck(form, key, checks, addToJournal) {
    if (!Object.hasOwn(pumps, key) || form.dataset.pump !== key) return false;
    const context = form.elements.context.value;
    if (!Object.hasOwn(contextNames, context)) return false;
    const input = form.elements.reading;
    const raw = context === 'sensor' ? '' : input.value.trim().replace(',', '.');
    if ((context === 'comparable' && raw === '') || (raw !== '' && !/^\d+(?:\.\d{1,3})?$/.test(raw))) {
      input.setCustomValidity('Введите положительное число или ноль, до трёх знаков после запятой.');
      input.reportValidity();
      return false;
    }
    const record = { context, reading: raw === '' ? null : Number(raw), note: form.elements.note.value.trim() };
    const previous = checks[key];
    if (previous && previous.context === context && previous.reading === record.reading && previous.note === record.note) return true;
    checks[key] = record;
    const decision = response(key, record);
    addToJournal(`${pumps[key].name} · ${observationText(record)}. ${decision.title}. Следующий шаг: ${decision.action} Ответственный: ${decision.owner}.${record.note ? ' Наблюдение: ' + record.note : ''}`);
    return true;
  }

  function updateCheckForm(form) {
    const field = form.elements.reading;
    const context = form.elements.context.value;
    field.setCustomValidity('');
    field.required = context === 'comparable';
    field.disabled = context === 'sensor';
    form.querySelector('[data-reading-hint]').textContent = context === 'sensor'
      ? 'Сначала нужна проверка канала измерения.'
      : context === 'load' ? 'Можно указать замер при другой нагрузке.' : 'Укажите значение с той же опоры.';
  }

  function pumpLink(key, record) {
    const pump = pumps[key];
    const state = response(key, record);
    return `<a class="rc-pump-link" href="#rounds/${key}" aria-label="Открыть карточку насоса ${pump.name}">
      <span class="rc-pump-heading"><strong>${pump.name}</strong><span class="rc-reading">${decimal(valuesAt(pump))} <small>мм/с в 10:00</small></span></span>
      <span class="rc-status">${state.title}</span><span class="rc-open">Открыть карточку <span aria-hidden="true">→</span></span>
    </a>`;
  }

  function comparison(checks, stationWarning) {
    const keys = ['n12', 'n11'].sort((a, b) => response(a, checks[a]).priority - response(b, checks[b]).priority);
    const key = keys[0];
    const pump = pumps[key];
    const record = checks[key];
    const state = response(key, record);
    const context = record
      ? 'Запись после обхода · ' + observationText(record)
      : `С ${times[0]} до ${times.at(-1)} виброскорость изменилась с ${decimal(pump.readings[0])} до ${decimal(valuesAt(pump))} мм/с.`;
    return `<div class="rc-case">
      <div class="rc-context">${links.site}<span>Учебная смена · ${times[0]}–${times.at(-1)}</span></div>
      <header class="rc-head"><h1>Сводка перед обходом</h1></header>
      <div class="rc-briefs">
        <section class="rc-brief rc-lead" data-priority="${state.priority}" aria-labelledby="shift-alert-title">
          <p class="rc-tag">${state.priority <= 1 ? 'Предупреждение смены' : state.priority === 2 ? 'Требуется проверка' : 'Плановое наблюдение'}</p>
          <h2 id="shift-alert-title">${pump.name} · ${state.title}</h2>
          <p>${context} Обычный диапазон — ${normal}.</p>
          <h3>Что сделать</h3><p class="rc-instruction">${state.action}</p>
          <p class="rc-hint">Кто проверяет · ${state.owner}</p>
          <a class="btn primary" href="#rounds/${key}">Открыть замеры ${pump.name} <span aria-hidden="true">→</span></a>
        </section>${stationWarning}
      </div>
      <div class="rc-layout">
        <section class="rc-panel"><h2>Два насоса за одну смену</h2>
          <p>${times.length} почасовых замеров на каждой опоре. Нагрузка сопоставима.</p>
          ${chart()}${table()}
        </section>
        <section class="rc-side"><h2>Очередь обхода</h2><p>Порядок учитывает тренд и записи проверки.</p>
          <div class="rc-pump-list">${keys.map(id => pumpLink(id, checks[id])).join('')}</div>
        </section>
      </div>
    </div>`;
  }

  function checkForm(key, record) {
    const context = record ? record.context : 'comparable';
    const options = Object.entries(contextNames).map(([id, name]) =>
      `<option value="${id}"${context === id ? ' selected' : ''}>${name}</option>`).join('');
    const number = record && record.reading !== null ? displayReading(record.reading).replace(/\s/g, '') : '';
    return `<form id="round-check" data-pump="${key}" class="rc-check-form">
      <label>Условия замера<select name="context">${options}</select></label>
      <label>Повторная виброскорость, мм/с<input name="reading" type="text" inputmode="decimal" maxlength="12" value="${number}" aria-describedby="reading-hint"${context === 'comparable' ? ' required' : ''}${context === 'sensor' ? ' disabled' : ''}></label>
      <span class="rc-hint" id="reading-hint" data-reading-hint>${context === 'sensor' ? 'Сначала нужна проверка канала измерения.' : context === 'load' ? 'Можно указать замер при другой нагрузке.' : 'Укажите значение с той же опоры.'}</span>
      <label>Наблюдение <small>(по желанию)</small><input type="text" name="note" maxlength="240" value="${record ? esc(record.note) : ''}"></label>
      <button class="btn primary" type="submit">${record ? 'Обновить запись' : 'Записать в журнал'}</button>
    </form>`;
  }

  function detail(key, checks) {
    const pump = pumps[key];
    const record = checks[key];
    const state = response(key, record);
    return `<div class="rc-case">
      <div class="rc-context">${links.comparison}${links.site}</div>
      <header class="rc-head"><p class="rc-kicker">Паспорт насоса · Учебная смена</p><h1>Насос ${pump.name}</h1></header>
      <div class="rc-layout">
        <section class="rc-panel"><h2>Измерения до обхода</h2>
          <p>Виброскорость опоры · ${times[0]}–${times.at(-1)} · ${pump.readings.length} из ${times.length} замеров. Обычный диапазон — ${normal}.</p>
          ${chart(key)}${table(key, true)}
        </section>
        <section class="rc-side rc-advice" aria-labelledby="reaction-title">
          <h2 id="reaction-title">Реакция на сигнал</h2>
          <p>${pump.detail}</p>
          <div class="rc-note"><h3>${record ? 'После проверки' : 'Что сделать на обходе'}</h3>
            ${record ? `<p class="rc-recorded" id="round-result" tabindex="-1">${state.title}. ${observationText(record)}.</p>` : ''}
            <p>${state.action}</p><p class="rc-owner"><strong>Кто проверяет</strong> · ${state.owner}</p>
          </div>
          <details class="rc-check"${record ? '' : ' open'}><summary>${record ? 'Уточнить запись' : 'Внести результат проверки'}</summary>
            ${checkForm(key, record)}</details>
          <p class="rc-hint">Записи демо доступны в этой вкладке до перезагрузки. <a href="#journal">Журнал решений</a></p>
        </section>
      </div>
      <div class="rc-other">${links.comparison}${links.fullCase}</div>
    </div>`;
  }

  window.RoundCase = Object.freeze({
    chart, updateCheckForm, recordCheck,
    workspace(key, checks = {}, stationWarning = '') {
      return Object.hasOwn(pumps, key) ? detail(key, checks) : comparison(checks, stationWarning);
    }
  });
})();
