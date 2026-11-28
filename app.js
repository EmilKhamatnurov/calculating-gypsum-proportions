import { recipe, massFromMixingWater, massFromMoldVolume, splitRecipe, rebalanceShares } from './calc.js';

const $ = (selector) => document.querySelector(selector);
const format = (value, digits = 1) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: digits }).format(value);
const parse = (value) => {
  const trimmed = String(value).trim().replace(',', '.').replace(/\s/g, '');
  if (trimmed === '') return NaN;
  return Number(trimmed);
};
const state = { mode: 'batch', gypsum: 'strong', percent: 3, waterGypsum: 'strong', waterPercent: 3, waterMode: 'mold', colors: [{ id: 1, share: '50' }, { id: 2, share: '50' }], nextColorId: 3 };
const gypsumName = (type) => type === 'strong' ? 'Г-16 / ГВВС-16' : 'Г-3…Г-10 / алебастр';

function selectWithin(container, selector, selected) {
  document.querySelectorAll(`${container} ${selector}`).forEach(button => {
    const active = button.dataset.gypsum === selected || Number(button.dataset.percent) === selected || button.dataset.waterMode === selected;
    button.classList.toggle('selected', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function metric(label, value, unit, className = '') {
  return `<div class="metric ${className}"><span>${label}</span><div><strong>${format(value)}</strong><b>${unit}</b></div></div>`;
}
function resultHeader(title, detail) { return `<div class="result-context"><span>${title}</span><small>${detail}</small></div>`; }
function errorResult(message) { $('#result-content').innerHTML = `<div class="result-error" role="status">${message}</div>`; }

function renderColors() {
  $('#color-rows').innerHTML = state.colors.map((color, index) => `<div class="color-row" data-id="${color.id}"><div class="color-row-title"><span class="color-dot dot-${index % 5}"></span><strong>Цвет ${index + 1}</strong><button type="button" class="remove-color" aria-label="Удалить цвет ${index + 1}" ${state.colors.length <= 2 ? 'disabled' : ''}>×</button></div><label class="share-input-label">Доля <span class="compact-input"><input class="color-share" type="text" inputmode="decimal" value="${color.share}" aria-label="Доля цвета ${index + 1} в процентах"><b>%</b></span></label></div>`).join('');
  $('#add-color').disabled = state.colors.length >= 6;
  render();
}

function render() {
  if (state.mode === 'batch') renderBatch(); else renderWater();
}
function renderBatch() {
  const mass = parse($('#gypsum-mass').value);
  if (!Number.isFinite(mass) || mass <= 0) return errorResult('Введите массу сухого гипса больше 0 г.');
  if (mass > 1000000) return errorResult('Введите массу не больше 1 000 000 г.');
  const multi = $('#multi-color').checked;
  if (!multi) {
    const result = recipe(mass, state.gypsum, state.percent);
    $('#result-content').innerHTML = resultHeader('Один замес', `${gypsumName(state.gypsum)} · СВВ ${state.percent}%`) + `<div class="result-metrics">${metric('Сухой гипс', result.gypsum, 'г', 'primary')}${metric('Вода для замеса', result.water, 'мл')}${metric('СВВ-500', result.additive, 'г')}${metric('Краситель · 5%', result.pigment, 'г')}</div><p class="result-footnote">Норма воды: ${result.waterPerKg} мл на 1 кг гипса.</p>`;
    return;
  }
  const colors = state.colors.map(c => ({share: parse(c.share)}));
  const total = colors.reduce((sum, c) => sum + c.share, 0);
  $('#share-total').textContent = Number.isFinite(total) ? `${format(total)}%` : '—';
  const sharesValid = colors.every(c => Number.isFinite(c.share) && c.share >= 0 && c.share <= 100) && Math.abs(total - 100) < 0.000001;
  $('#share-error').hidden = sharesValid;
  $('#share-error').textContent = sharesValid ? '' : 'Укажите долю от 0 до 100%. Сумма должна быть 100%.';
  if (!sharesValid) return errorResult('Проверьте доли цветов: вместе они должны давать 100%.');
  const parts = splitRecipe(mass, state.gypsum, state.percent, colors);
  const whole = recipe(mass, state.gypsum, state.percent);
  $('#result-content').innerHTML = resultHeader(`${state.colors.length} цвета`, `${gypsumName(state.gypsum)} · СВВ ${state.percent}%`) + `<div class="result-metrics compact">${metric('Всего гипса', whole.gypsum, 'г', 'primary')}${metric('Всего воды', whole.water, 'мл')}${metric('Всего СВВ-500', whole.additive, 'г')}${metric('Всего красителя · 5%', whole.pigment, 'г')}</div><div class="split-heading">По ёмкостям</div>${parts.map((part, index) => `<div class="part-result"><div class="part-title"><span class="color-dot dot-${index % 5}"></span><strong>Цвет ${index + 1}</strong><span>${format(colors[index].share, 4)}%</span></div><div class="part-values"><span><b>${format(part.gypsum)}</b> г гипса</span><span><b>${format(part.water)}</b> мл воды</span><span><b>${format(part.additive)}</b> г СВВ</span><span><b>${format(part.pigment)}</b> г красителя</span></div></div>`).join('')}<p class="result-footnote">Каждый цвет замешивайте в отдельной ёмкости.</p>`;
}
function renderWater() {
  const amount = parse($('#water-amount').value);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) return errorResult('Укажите объём воды больше 0 и не больше 1 000 000 мл.');
  let mass, note, title;
  if (state.waterMode === 'mold') {
    const factor = parse($('#mold-factor').value);
    const reserve = Number($('#reserve').value);
    if (!Number.isFinite(factor) || factor <= 0 || factor > 5) return errorResult('Укажите коэффициент расхода от 0 до 5 г/мл.');
    mass = massFromMoldVolume(amount, factor, reserve);
    title = 'Оценка для изделия';
    note = `Объём молда ${format(amount)} мл × ${format(factor, 2)} г/мл × запас ${100 + reserve}%. Коэффициент — ориентир, уточняйте его по своей форме и рецептуре.`;
  } else {
    mass = massFromMixingWater(amount, state.waterGypsum, state.waterPercent);
    title = 'По воде для замеса';
    note = `Расчёт по табличной норме: ${format(amount)} мл ÷ ${recipe(1, state.waterGypsum, state.waterPercent).waterPerKg} мл/кг.`;
  }
  const result = recipe(mass, state.waterGypsum, state.waterPercent);
  $('#result-content').innerHTML = resultHeader(title, `${gypsumName(state.waterGypsum)} · СВВ ${state.waterPercent}%`) + `<div class="result-metrics">${metric('Сухой гипс', result.gypsum, 'г', 'primary')}${metric('Вода для замеса', result.water, 'мл')}${metric('СВВ-500', result.additive, 'г')}${metric('Краситель · 5%', result.pigment, 'г')}</div><p class="result-footnote">${note}</p>`;
}

document.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => {
  state.mode = button.dataset.mode;
  document.querySelectorAll('[data-mode]').forEach(tab => { const selected = tab === button; tab.setAttribute('aria-selected', String(selected)); tab.tabIndex = selected ? 0 : -1; });
  $('#panel-batch').hidden = state.mode !== 'batch'; $('#panel-water').hidden = state.mode !== 'water'; render();
}));
for (const [container, field] of [['#gypsum-type','gypsum'],['#water-gypsum-type','waterGypsum']]) document.querySelectorAll(`${container} button`).forEach(button => button.addEventListener('click', () => { state[field] = button.dataset.gypsum; selectWithin(container, 'button', state[field]); render(); }));
for (const [container, field] of [['#additive-percent','percent'],['#water-additive-percent','waterPercent']]) document.querySelectorAll(`${container} button`).forEach(button => button.addEventListener('click', () => { state[field] = Number(button.dataset.percent); selectWithin(container, 'button', state[field]); render(); }));
document.querySelectorAll('[data-water-mode]').forEach(button => button.addEventListener('click', () => { state.waterMode = button.dataset.waterMode; selectWithin('.submode-switch', 'button', state.waterMode); $('#mold-options').hidden = state.waterMode !== 'mold'; $('#water-amount-label').textContent = state.waterMode === 'mold' ? 'Сколько воды поместилось в молд' : 'Вода для замеса'; $('#water-amount-hint').textContent = state.waterMode === 'mold' ? 'Налейте воду в молд до нужного уровня, затем измерьте её объём.' : 'Укажите количество воды, которое хотите взять для смеси.'; render(); }));
document.querySelectorAll('.step').forEach(button => button.addEventListener('click', () => { const input = document.getElementById(button.dataset.stepTarget); const current = parse(input.value); input.value = format(Math.max(0, (Number.isFinite(current) ? current : 0) + Number(button.dataset.step)), 2); render(); }));
document.querySelectorAll('input').forEach(input => input.addEventListener('input', () => { if (input.id === 'reserve') $('#reserve-value').textContent = `${input.value}%`; if (input.id === 'multi-color') $('#multi-color-area').hidden = !input.checked; render(); }));
$('#reset-factor').addEventListener('click', () => { $('#mold-factor').value = '1,5'; render(); });
$('#add-color').addEventListener('click', () => {
  if (state.colors.length >= 6) return;
  const largest = state.colors.reduce((best, color) => parse(color.share) > parse(best.share) ? color : best);
  const gift = Math.min(10, Math.max(0, parse(largest.share) - 1));
  if (gift > 0) largest.share = String(parse(largest.share) - gift);
  state.colors.push({ id: state.nextColorId++, share: String(gift) });
  renderColors();
});
$('#color-rows').addEventListener('input', event => {
  if (!event.target.classList.contains('color-share')) return;
  const row = event.target.closest('.color-row');
  const changedIndex = state.colors.findIndex(c => c.id === Number(row.dataset.id));
  const nextShare = parse(event.target.value);
  state.colors[changedIndex].share = event.target.value;
  if (Number.isFinite(nextShare) && nextShare >= 0 && nextShare <= 100) {
    const balanced = rebalanceShares(state.colors.map(c => parse(c.share)), changedIndex, nextShare);
    state.colors.forEach((color, index) => {
      if (index === changedIndex) return;
      color.share = String(balanced[index]);
      $(`#color-rows .color-row[data-id="${color.id}"] .color-share`).value = color.share;
    });
  }
  render();
});
$('#color-rows').addEventListener('click', event => {
  if (!event.target.classList.contains('remove-color') || state.colors.length <= 2) return;
  const id = Number(event.target.closest('.color-row').dataset.id);
  const removed = state.colors.find(c => c.id === id);
  state.colors = state.colors.filter(c => c.id !== id);
  if (Number.isFinite(parse(removed.share))) state.colors[0].share = String(parse(state.colors[0].share) + parse(removed.share));
  renderColors();
});
renderColors();
