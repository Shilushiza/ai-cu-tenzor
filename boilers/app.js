'use strict';
const D = window.DATA, $ = id => document.getElementById(id);
const fmt = (x, n = 0) => Number(x).toLocaleString('ru-RU', { minimumFractionDigits: n, maximumFractionDigits: n });
const signed = (x, n = 0) => (x > 0 ? '+' : x < 0 ? '−' : '') + fmt(Math.abs(x), n);
const sum = a => a.reduce((s, v) => s + v, 0);
const pad = x => String(x).padStart(2, '0');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const csvCell = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };

function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function chart(id, lines, ticks, marker, warn, zone) {
  const svg = $(id);
  const W = Math.max(320, svg.parentElement.clientWidth - 34), H = 240, L = 50, R = 14, T = 16, B = 28;
  const all = lines.flatMap(l => l.y);
  const span = Math.max(...all) - Math.min(...all);
  const step = span > 500 ? 200 : span > 200 ? 100 : span > 60 ? 50 : span > 25 ? 10 : span > 10 ? 5 : span > 4 ? 2 : 1;
  const lo = Math.floor(Math.min(...all) / step) * step, hi = Math.max(lo + step, Math.ceil(Math.max(...all) / step) * step);
  const n = lines[0].y.length, X = i => L + (W - L - R) * i / (n - 1), Y = v => T + (H - T - B) * (hi - v) / (hi - lo);
  let s = '';
  if (zone != null && zone < hi) s += `<rect x="${L}" y="${T}" width="${W - L - R}" height="${Y(zone) - T}" fill="#e2582a" opacity="0.13"/><text x="${W - R - 4}" y="${Y(zone) - 5}" text-anchor="end" fill="#9a3412">красная зона</text>`;
  for (let v = lo; v <= hi; v += step) s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e1e7ef"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
  ticks.forEach(([i, t]) => { s += `<text x="${X(i)}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}">${t}</text>`; });
  if (marker != null) s += `<line x1="${X(marker)}" x2="${X(marker)}" y1="${T}" y2="${H - B}" stroke="#c2410c" stroke-dasharray="4 4"/><text x="${X(marker) + 5}" y="${T + 8}" fill="#c2410c">останов</text>`;
  if (warn != null) s += `<line x1="${X(warn)}" x2="${X(warn)}" y1="${T}" y2="${H - B}" stroke="#8a5a00" stroke-width="2"/><text x="${X(warn) - 5}" y="${T + 8}" text-anchor="end" fill="#8a5a00">тревога</text>`;
  lines.forEach(l => { s += `<path fill="none" stroke="${l.c}" stroke-width="2.5" ${l.dash ? 'stroke-dasharray="6 5"' : ''} d="${l.y.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('')}"/>`; });
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `<g font-size="12" fill="#47566b">${s}</g>`;
}

/* ---------- котлы ---------- */
const downAt = t => new Set(D.events.filter(e => t >= e.start && t < e.end).map(e => e.unit));
let scene = null, shown = new Set();
const tiles = $('tiles');
D.units.forEach(u => {
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.unit = u; b.setAttribute('aria-pressed', 'false');
  tiles.appendChild(b);
  b.onclick = () => pick(u);
});
function pick(unit) {
  tiles.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.unit === unit)));
  if (scene) scene.select(unit);
}
function showState(down) {
  shown = down;
  tiles.querySelectorAll('button').forEach(b => {
    const off = down.has(b.dataset.unit);
    b.classList.toggle('down', off);
    b.innerHTML = `${b.dataset.unit}<small>${off ? 'стоит' : 'работает'}</small>`;
  });
  if (scene) scene.set(down);
}
try { scene = window.Boilers3D.mount($('scene3d'), D.units, pick); }
catch (e) { $('scene3d').hidden = true; console.warn('3D недоступно:', e.message); }

/* ---------- смена и журнал ---------- */
const days = D.load.days;
days.forEach(d => $('day').add(new Option(`День ${d.day}`, d.day)));
$('day').value = '28';
const KEY = 'tensor-demo-journal';
const store = {
  get() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return memory; } },
  set(v) { memory = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* файл открыт без хранилища */ } },
};
let memory = [];
const day = () => days.find(d => d.day === Number($('day').value));

function drawShift() {
  const d = day(), week = D.benches.days[d.day].week_mean;
  const rec = store.get().find(r => r.day === d.day);
  const open = Boolean(rec);
  $('dayName').textContent = `в день ${d.day}`;
  $('sumModel').textContent = fmt(sum(d.pred)) + ' т';
  $('sumWeek').textContent = fmt(sum(week)) + ' т';
  const issueHour = (d.day - 2) * 24;
  showState(downAt(open ? (d.day - 1) * 24 + 12 : issueHour - 1));
  $('sceneWhen').textContent = open ? `Факт: день ${d.day}, полдень` : `Что знала смена в 00:00 дня ${d.day - 1}`;
  $('result').hidden = !open;
  $('factKey').hidden = !open;
  $('save').disabled = open;
  $('save').textContent = open ? 'Решение записано' : 'Записать и открыть факт';
  $('plan').value = rec ? rec.plan : '';
  $('why').value = rec ? rec.why : '';
  document.querySelectorAll('input[name=act]').forEach(i => { i.checked = Boolean(rec) && i.value === rec.act; i.disabled = open; });
  $('plan').disabled = $('why').disabled = open;
  $('formMsg').textContent = '';
  if (open) {
    $('sumFact').textContent = fmt(sum(d.actual)) + ' т';
    $('miss').textContent = signed(sum(d.pred) - sum(d.actual)) + ' т';
    $('missWeek').textContent = signed(sum(week) - sum(d.actual)) + ' т';
  }
  chartShift();
  gap();
  drawJournal();
  explain();
}
function alarm() {
  const d = day(), rec = store.get().some(r => r.day === d.day);
  const issue = (d.day - 2) * 24;
  const active = D.events.filter(e => D.demo[e.unit] && issue >= e.start - D.demo[e.unit].lead && issue < e.start);
  $('alarm').hidden = !active.length;
  $('alarm').innerHTML = active.map(e => {
    const s = D.demo[e.unit];
    return `<b>Предупреждение: ${e.unit}.</b> ${s.name} выше порога. Вероятно, ${s.diagnosis}. Останов возможен в ближайшие ${s.lead} ч. <b>Что сделать:</b> ${s.check}.${rec ? ` <i>Как было: ${e.unit} остановился через ${e.start - issue} ч.</i>` : ''}`;
  }).join('<br>');
}
function explain() {
  alarm();
  const d = day(), week = sum(D.benches.days[d.day].week_mean), model = sum(d.pred);
  const rec = store.get().find(r => r.day === d.day);
  const down = [...downAt((d.day - 2) * 24 - 1)];
  const diff = model - week, pct = Math.abs(diff) / week * 100;
  const level = pct < 2 ? 'примерно столько же, сколько обычно' : `на ${fmt(pct)}% ${diff > 0 ? 'больше' : 'меньше'} обычного`;
  const lines = [`<b>Что это значит.</b> Завтра котлы дадут около ${fmt(model)} т пара: ${level}.`,
    down.length ? `Сейчас не работают: ${down.join(', ')}.` : 'Сейчас работают все десять котлов.'];
  const plan = $('plan').valueAsNumber;
  if (Number.isFinite(plan) && plan > 0) {
    lines.push(model >= plan ? 'Задание прогнозом покрывается.' : `До задания не хватает около ${fmt(plan - model)} т: стоит подумать о замещении.`);
  }
  if (rec) {
    const fact = sum(d.actual), miss = (fact - model) / model * 100;
    lines.push(`<b>Что вышло.</b> Пара оказалось на ${fmt(Math.abs(miss), 1)}% ${miss > 0 ? 'больше' : 'меньше'} прогноза. ${Math.abs(miss) < 3 ? 'На такой прогноз можно было опереться.' : 'Промах заметный: одного прогноза для решения мало.'}`);
  }
  $('explain').innerHTML = lines.join(' ');
}
function chartShift() {
  const d = day(), lines = [{ y: D.benches.days[d.day].week_mean, c: '#8494ab', dash: true }, { y: d.pred, c: '#1f4fb8' }];
  if (store.get().some(r => r.day === d.day)) lines.push({ y: d.actual, c: '#e2582a' });
  chart('loadChart', lines, [[0, '00:00'], [6, '06:00'], [12, '12:00'], [18, '18:00'], [23, '23:00']]);
}
function gap() {
  const v = $('plan').valueAsNumber;
  $('gap').textContent = Number.isFinite(v) && v >= 0 ? `Прогноз минус задание: ${signed(sum(day().pred) - v)} т` : '';
}
function drawJournal() {
  const rows = store.get();
  $('journal').innerHTML = rows.length ? rows.map(r => `<tr><td>День ${r.day}</td><td>${esc(r.act)}</td><td>${esc(r.why)}</td><td>${r.plan ? fmt(r.plan) : ''}</td><td>${fmt(r.model)}</td><td>${fmt(r.fact)}</td></tr>`).join('') : '<tr><td colspan="6" class="muted">Пока пусто. Запишите первое решение.</td></tr>';
}
$('day').onchange = drawShift;
$('plan').oninput = () => { gap(); explain(); };
$('decide').onsubmit = e => {
  e.preventDefault();
  const act = document.querySelector('input[name=act]:checked');
  if (!act) { $('formMsg').textContent = 'Выберите одно из четырёх действий.'; return; }
  const d = day();
  const rows = store.get().filter(r => r.day !== d.day);
  rows.push({ day: d.day, act: act.value, why: $('why').value.trim(), plan: $('plan').value, model: Math.round(sum(d.pred)), week: Math.round(sum(D.benches.days[d.day].week_mean)), fact: Math.round(sum(d.actual)), at: new Date().toISOString() });
  store.set(rows);
  drawShift();
};
$('export').onclick = () => {
  const head = ['сутки', 'решение', 'почему', 'задание_т', 'прогноз_по_составу_т', 'среднее_за_неделю_т', 'факт_т', 'записано'];
  download('tensor-journal.csv', [head, ...store.get().map(r => ['день ' + r.day, r.act, r.why, r.plan, r.model, r.week, r.fact, r.at])].map(r => r.map(csvCell).join(';')).join('\r\n'));
};
$('wipe').onclick = () => { if (confirm('Удалить все записи журнала в этом браузере?')) { store.set([]); drawShift(); } };

/* ---------- остановы ---------- */
const stops = D.events.filter(e => e.balance);
let current = stops.find(e => e.unit === 'К-4') || stops[0];
$('gantt').innerHTML = D.units.map(u => {
  const bars = D.events.filter(e => e.unit === u).map(e => {
    const left = e.start / 744 * 100, w = (e.end - e.start) / 744 * 100;
    return `<button type="button" data-ev="${e.unit}" ${e.balance ? '' : 'disabled title="Стоял с начала архива"'} style="left:${left}%;width:${w}%">${e.right || e.left ? '≥ ' : ''}${e.duration} ч</button>`;
  }).join('');
  return `<div class="g-row"><b>${u}</b><div class="g-track">${bars}</div></div>`;
}).join('') + '<div class="g-axis"><span>день 1</span><span>8</span><span>16</span><span>24</span><span>день 31</span></div>';
$('evPick').innerHTML = stops.map(e => `<button type="button" data-ev="${e.unit}">${e.unit}</button>`).join('');
const num = v => v.toLocaleString('ru-RU');
const MEANING = {
  'Температура уходящих газов': ['Тепло уходит в трубу вместо воды: поверхности нагрева, вероятно, загрязнены или повреждены.', 'Теплообмен идёт как обычно.'],
  'Разница расходов воды и пара': ['Воды уходит больше, чем получается пара: часть теряется по дороге, вероятна течь.', 'Вода превращается в пар без заметных потерь.'],
  'Вибрация дымососа': ['Вентилятор, вытягивающий дым, трясётся сильнее обычного: вероятен износ подшипника.', 'Дымосос работает ровно.'],
  'Давление в барабане': ['Давление выше обычного: нужно проверить регулирование и предохранительные устройства.', 'Давление в обычных пределах.'],
};
function drawStop() {
  const e = current, b = e.balance;
  $('evTitle').textContent = `${e.unit}: нулевой расход ${e.right ? 'не менее ' : ''}${e.duration} ч`;
  $('own').textContent = signed(b.own) + ' т';
  $('other').textContent = signed(b.other) + ' т';
  $('all').textContent = signed(b.all) + ' т';
  $('cover').textContent = fmt(b.cover * 100) + '%';
  $('evPick').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.ev === e.unit)));
  const story = D.demo[e.unit], warn = 48 - story.lead;
  $('stopStory').innerHTML = `<b>Что заметили.</b> ${story.name} выросла выше порога ${num(story.limit)} ${story.measure}. <b>Предупредили</b> за ${story.lead} ч до останова. <b>Вероятная неисправность:</b> ${story.diagnosis}. <b>Что сделать:</b> ${story.check}.`;
  const cross = 48 - story.lead;
  const red = story.features.filter(f => f.bad);
  $('redZone').innerHTML = `<b>В красной зоне: ${red.map(f => f.name.toLowerCase()).join(', ')}.</b> Остальные признаки в норме.`;
  $('featMenu').innerHTML = story.features.map((f, i) => `<button type="button" data-i="${i}" class="${f.bad ? 'warn' : ''}"><span>${f.name}</span><b>${num(f.series[cross])} ${f.measure}</b><small>${f.bad ? 'красная зона' : 'норма'}</small></button>`).join('');
  const show = i => {
    const f = story.features[i];
    $('featMenu').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(Number(x.dataset.i) === i)));
    $('featTitle').textContent = `${f.name}, ${f.measure}`;
    chart('featChart', [{ y: f.series, c: f.bad ? '#c2410c' : '#1f4fb8' }, { y: f.series.map(() => f.limit), c: '#8494ab', dash: true }], [[0, '−48 ч'], [24, '−24 ч'], [48, '0'], [72, '+24 ч'], [95, '+47 ч']], 48, f.bad ? warn : null, f.limit);
    $('featMeaning').innerHTML = f.bad
      ? `<b>Что это значит.</b> ${MEANING[f.name][0]} Обычно ${num(f.normal)} ${f.measure}, порог ${num(f.limit)}, в момент тревоги ${num(f.series[cross])}. <b>Что сделать:</b> ${story.check}.`
      : `<b>Что это значит.</b> ${MEANING[f.name][1]} Значение ниже порога ${num(f.limit)} ${f.measure}, тревогу вызвал не этот признак.`;
  };
  $('featMenu').querySelectorAll('button').forEach(x => { x.onclick = () => show(Number(x.dataset.i)); });
  show(story.features.findIndex(f => f.bad));
  $('feats').innerHTML = story.features.map(f => `<tr${f.bad ? ' class="bad"' : ''}><td>${f.name}, ${f.measure}</td><td>${num(f.normal)}</td><td>${num(f.series[cross])}</td><td>${f.bad ? 'красная зона' : 'норма'}</td></tr>`).join('');
  chart('stopChart', [{ y: e.curve.group, c: '#1f4fb8' }], [[0, '−48 ч'], [24, '−24 ч'], [48, '0'], [72, '+24 ч'], [e.curve.group.length - 1, '+47 ч']], e.start - e.curve.first);
}
document.querySelectorAll('#gantt button[data-ev], #evPick button').forEach(b => {
  b.onclick = () => { current = stops.find(e => e.unit === b.dataset.ev) || current; drawStop(); };
});

/* ---------- свои данные: та же модель, что в проверке ---------- */
const HEAD = 'time;steam_t_h;active', HR = 3600000;
const stamp = ms => new Date(ms).toISOString().slice(0, 16);
const median = a => { const s = [...a].sort((x, y) => x - y), k = Math.floor(s.length / 2); return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
let fresh = null;
function parseWeek(text) {
  const rows = text.replace(/^﻿/, '').trim().split(/\r?\n/);
  if (rows.shift().trim() !== HEAD) throw Error('Первая строка должна быть ' + HEAD);
  if (rows.length !== 168) throw Error(`Нужно 168 часов, в файле ${rows.length}.`);
  const v = rows.map((line, i) => {
    const a = line.trim().split(';').map(x => x.trim());
    const t = Date.parse(a[0] + ':00Z'), q = Number((a[1] || '').replace(',', '.')), k = Number(a[2]);
    if (a.length !== 3 || !a[1] || !a[2] || !Number.isFinite(t) || stamp(t) !== a[0] || !Number.isFinite(q) || q < 0 || !Number.isInteger(k) || k < 0 || k > 10 || ((k === 0) !== (q === 0))) throw Error(`Проверьте строку ${i + 2}.`);
    return { t, q, k };
  });
  if (v[0].t % (24 * HR) !== 0 || v.some((r, i) => i && r.t !== v[i - 1].t + HR)) throw Error('Нужны семь полных суток по порядку, без пропусков.');
  return v;
}
function run(text) {
  try {
    const v = parseWeek(text), issue = v[167].t + HR, target = issue + 24 * HR;
    const count = median(v.slice(-6).map(r => r.k));
    const y = Array.from({ length: 24 }, (_, h) => count * median(v.filter((_, i) => i % 24 === h).map(r => r.q / Math.max(r.k, 1))));
    const mean = sum(v.map(r => r.q)) / v.length;
    fresh = { issue, target, y, mean };
    $('ownMsg').textContent = 'Принято 168 часов.';
    $('ownOut').hidden = false;
    $('ownTitle').textContent = `Прогноз на ${stamp(target).slice(0, 10)}`;
    $('ownSum').textContent = fmt(sum(y)) + ' т';
    $('ownWeek').textContent = fmt(mean * 24) + ' т';
    $('ownCount').textContent = fmt(count, count % 1 ? 1 : 0);
    drawOwn();
  } catch (e) { fresh = null; $('ownOut').hidden = true; $('ownMsg').textContent = e.message; }
}
function drawOwn() {
  chart('ownChart', [{ y: Array(24).fill(fresh.mean), c: '#8494ab', dash: true }, { y: fresh.y, c: '#1f4fb8' }], [[0, '00:00'], [6, '06:00'], [12, '12:00'], [18, '18:00'], [23, '23:00']]);
}
const sampleCsv = () => HEAD + '\r\n' + D.sample.map(r => r.join(';')).join('\r\n');
$('sample').onclick = () => run(sampleCsv());
$('template').onclick = () => download('sample-168h.csv', sampleCsv());
$('file').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  if (f.size > 300000) { $('ownMsg').textContent = 'Файл больше 300 КБ, нужны только семь суток.'; return; }
  run(await f.text());
  e.target.value = '';
};
$('ownCsv').onclick = () => download('forecast-24h.csv', ['hour_start_msk;steam_forecast_t_h;week_mean_t_h', ...fresh.y.map((v, i) => [stamp(fresh.target + i * HR), v.toFixed(2), fresh.mean.toFixed(2)].join(';'))].join('\r\n'));

/* ---------- деньги ---------- */
function money() {
  const [v, r, c, p] = ['vol', 'rate', 'extra', 'fee'].map(id => $(id).valueAsNumber);
  if (![v, r, c, p].every(Number.isFinite) || v < 0 || c < 0 || p < 0) {
    $('net').textContent = 'нет расчёта';
    $('netText').textContent = 'Заполните четыре поля своими ставками. Расчёт идёт только по вашим цифрам.';
    return;
  }
  $('net').textContent = signed(v * r - c - p) + ' ₽';
  $('netText').textContent = `Объём × разница ставок − расходы − пилот. ${v * r - c > 0 ? 'Пилот окупается при цене до ' + fmt(v * r - c) + ' ₽.' : 'При таких вводных пилот не окупается.'}`;
}
$('calc').oninput = money;
$('calc').onsubmit = e => e.preventDefault();
$('calc').onreset = () => setTimeout(money);
$('example').onclick = () => { [['vol', 1000], ['rate', 100], ['extra', 30000], ['fee', 0]].forEach(([i, v]) => { $(i).value = v; }); money(); $('netText').textContent += ' Это условный пример.'; };

/* ---------- вкладки ---------- */
const sections = ['shift', 'stops', 'mine', 'money'];
function go(tab) {
  if (!sections.includes(tab)) tab = 'shift';
  sections.forEach(s => { $(s).hidden = s !== tab; });
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-current', String(b.dataset.tab === tab)));
  history.replaceState(null, '', '#' + tab);
  window.scrollTo(0, 0);
  if (tab === 'shift') drawShift();
  if (tab === 'stops') drawStop();
  if (tab === 'mine' && fresh) drawOwn();
}
document.querySelectorAll('[data-tab], [data-go]').forEach(b => { b.onclick = () => go(b.dataset.tab || b.dataset.go); });
go(location.hash.slice(1));

let width = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === width) return;
  width = innerWidth;
  const open = sections.find(s => !$(s).hidden);
  if (open === 'shift') chartShift();
  if (open === 'stops') drawStop();
  if (open === 'mine' && fresh) drawOwn();
});
