/* ============================================================
   Herramienta · Conversor de unidades
   Longitud, masa, temperatura, área, volumen, velocidad y tiempo.
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { escapeHtml } = Nexus.utils;

  const CATEGORIES = [
    {
      id: 'length', label: 'Longitud', icon: 'ruler', base: 'm',
      units: [
        { id: 'mm', label: 'Milímetro', symbol: 'mm', factor: 0.001 },
        { id: 'cm', label: 'Centímetro', symbol: 'cm', factor: 0.01 },
        { id: 'm', label: 'Metro', symbol: 'm', factor: 1 },
        { id: 'km', label: 'Kilómetro', symbol: 'km', factor: 1000 },
        { id: 'in', label: 'Pulgada', symbol: 'in', factor: 0.0254 },
        { id: 'ft', label: 'Pie', symbol: 'ft', factor: 0.3048 },
        { id: 'yd', label: 'Yarda', symbol: 'yd', factor: 0.9144 },
        { id: 'mi', label: 'Milla', symbol: 'mi', factor: 1609.344 },
        { id: 'nmi', label: 'Milla náutica', symbol: 'nmi', factor: 1852 },
      ],
    },
    {
      id: 'mass', label: 'Masa', icon: 'weight', base: 'g',
      units: [
        { id: 'mg', label: 'Miligramo', symbol: 'mg', factor: 0.001 },
        { id: 'g', label: 'Gramo', symbol: 'g', factor: 1 },
        { id: 'kg', label: 'Kilogramo', symbol: 'kg', factor: 1000 },
        { id: 't', label: 'Tonelada métrica', symbol: 't', factor: 1000000 },
        { id: 'oz', label: 'Onza', symbol: 'oz', factor: 28.349523125 },
        { id: 'lb', label: 'Libra', symbol: 'lb', factor: 453.59237 },
        { id: 'st', label: 'Stone', symbol: 'st', factor: 6350.29318 },
      ],
    },
    {
      id: 'temperature', label: 'Temperatura', icon: 'thermometer', base: '°C',
      temperature: true,
      units: [
        { id: 'c', label: 'Celsius', symbol: '°C' },
        { id: 'f', label: 'Fahrenheit', symbol: '°F' },
        { id: 'k', label: 'Kelvin', symbol: 'K' },
        { id: 'r', label: 'Rankine', symbol: '°R' },
      ],
    },
    {
      id: 'area', label: 'Área', icon: 'square', base: 'm²',
      units: [
        { id: 'mm2', label: 'Milímetro cuadrado', symbol: 'mm²', factor: 0.000001 },
        { id: 'cm2', label: 'Centímetro cuadrado', symbol: 'cm²', factor: 0.0001 },
        { id: 'm2', label: 'Metro cuadrado', symbol: 'm²', factor: 1 },
        { id: 'ha', label: 'Hectárea', symbol: 'ha', factor: 10000 },
        { id: 'km2', label: 'Kilómetro cuadrado', symbol: 'km²', factor: 1000000 },
        { id: 'in2', label: 'Pulgada cuadrada', symbol: 'in²', factor: 0.00064516 },
        { id: 'ft2', label: 'Pie cuadrado', symbol: 'ft²', factor: 0.09290304 },
        { id: 'yd2', label: 'Yarda cuadrada', symbol: 'yd²', factor: 0.83612736 },
        { id: 'acre', label: 'Acre', symbol: 'acre', factor: 4046.8564224 },
      ],
    },
    {
      id: 'volume', label: 'Volumen', icon: 'beaker', base: 'L',
      units: [
        { id: 'ml', label: 'Mililitro', symbol: 'mL', factor: 0.001 },
        { id: 'cl', label: 'Centilitro', symbol: 'cL', factor: 0.01 },
        { id: 'l', label: 'Litro', symbol: 'L', factor: 1 },
        { id: 'm3', label: 'Metro cúbico', symbol: 'm³', factor: 1000 },
        { id: 'tsp', label: 'Cucharadita (EE. UU.)', symbol: 'tsp', factor: 0.00492892159375 },
        { id: 'tbsp', label: 'Cucharada (EE. UU.)', symbol: 'tbsp', factor: 0.01478676478125 },
        { id: 'floz', label: 'Onza líquida (EE. UU.)', symbol: 'fl oz', factor: 0.0295735295625 },
        { id: 'cup', label: 'Taza (EE. UU.)', symbol: 'cup', factor: 0.2365882365 },
        { id: 'pt', label: 'Pinta (EE. UU.)', symbol: 'pt', factor: 0.473176473 },
        { id: 'qt', label: 'Cuarto (EE. UU.)', symbol: 'qt', factor: 0.946352946 },
        { id: 'gal', label: 'Galón (EE. UU.)', symbol: 'gal', factor: 3.785411784 },
      ],
    },
    {
      id: 'speed', label: 'Velocidad', icon: 'gauge', base: 'm/s',
      units: [
        { id: 'mps', label: 'Metro por segundo', symbol: 'm/s', factor: 1 },
        { id: 'kmh', label: 'Kilómetro por hora', symbol: 'km/h', factor: 1 / 3.6 },
        { id: 'mph', label: 'Milla por hora', symbol: 'mph', factor: 0.44704 },
        { id: 'kn', label: 'Nudo', symbol: 'kn', factor: 0.5144444444444445 },
        { id: 'fps', label: 'Pie por segundo', symbol: 'ft/s', factor: 0.3048 },
      ],
    },
    {
      id: 'time', label: 'Tiempo', icon: 'clock', base: 's',
      units: [
        { id: 'ms', label: 'Milisegundo', symbol: 'ms', factor: 0.001 },
        { id: 's', label: 'Segundo', symbol: 's', factor: 1 },
        { id: 'min', label: 'Minuto', symbol: 'min', factor: 60 },
        { id: 'h', label: 'Hora', symbol: 'h', factor: 3600 },
        { id: 'd', label: 'Día', symbol: 'd', factor: 86400 },
        { id: 'wk', label: 'Semana', symbol: 'sem', factor: 604800 },
        { id: 'mo', label: 'Mes medio (30 días)', symbol: 'mes', factor: 2592000 },
        { id: 'yr', label: 'Año común (365 días)', symbol: 'año', factor: 31536000 },
      ],
    },
  ];

  const DEFAULTS = {
    length: ['m', 'ft'], mass: ['kg', 'lb'], temperature: ['c', 'f'], area: ['m2', 'ft2'],
    volume: ['l', 'gal'], speed: ['kmh', 'mph'], time: ['h', 'min'],
  };

  function toCelsius(value, unit) {
    if (unit === 'c') return value;
    if (unit === 'f') return (value - 32) * 5 / 9;
    if (unit === 'k') return value - 273.15;
    if (unit === 'r') return (value - 491.67) * 5 / 9;
    return NaN;
  }
  function fromCelsius(celsius, unit) {
    if (unit === 'c') return celsius;
    if (unit === 'f') return celsius * 9 / 5 + 32;
    if (unit === 'k') return celsius + 273.15;
    if (unit === 'r') return (celsius + 273.15) * 9 / 5;
    return NaN;
  }
  function convert(category, value, fromId, toId) {
    if (category.temperature) {
      const celsius = toCelsius(value, fromId);
      return fromCelsius(celsius, toId);
    }
    const from = category.units.find((unit) => unit.id === fromId);
    const to = category.units.find((unit) => unit.id === toId);
    if (!from || !to) return NaN;
    return (value * from.factor) / to.factor;
  }

  function parseNumber(raw) {
    const clean = String(raw ?? '').trim().replace(/\s+/g, '').replace(',', '.');
    if (!clean || clean === '-' || clean === '+' || clean === '.' || clean === '-.') return null;
    if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(clean)) return NaN;
    return Number(clean);
  }

  // Número legible para mostrar (coma decimal, miles solo si es cómodo)
  function formatValue(value) {
    if (!Number.isFinite(value)) return '—';
    const abs = Math.abs(value);
    if (abs !== 0 && (abs >= 1e13 || abs < 1e-7)) {
      return value.toExponential(6).replace('.', ',');
    }
    const rounded = Number(value.toPrecision(11));
    return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 8 }).format(rounded);
  }
  // Número plano para copiar (sin separador de miles, hasta 10 decimales)
  function plainValue(value) {
    if (!Number.isFinite(value)) return '';
    const abs = Math.abs(value);
    if (abs !== 0 && (abs >= 1e13 || abs < 1e-7)) return value.toExponential(8).replace('.', ',');
    return String(Number(value.toFixed(10))).replace('.', ',');
  }
  function unitLabel(category, id) {
    const unit = category.units.find((entry) => entry.id === id);
    return unit ? unit.symbol : '';
  }

  function mount(container) {
    container.innerHTML = `
      <div class="tool-stack">
        <section class="tool-panel">
          <div class="tool-panel-head">
            <div>
              <h3 class="tool-panel-title"><i data-lucide="ruler"></i>Elige la magnitud</h3>
              <p class="tool-panel-sub">Siete familias de unidades con factores exactos. Escribe un valor y elige las unidades de origen y destino.</p>
            </div>
          </div>
          <div class="pill-group" id="unitCategories" role="tablist" aria-label="Categorías de unidades">
            ${CATEGORIES.map((category, index) => `<button class="pill ${index === 0 ? 'is-active' : ''}" type="button" role="tab" aria-selected="${index === 0}" data-unit-cat="${category.id}"><i data-lucide="${category.icon}"></i>${escapeHtml(category.label)}</button>`).join('')}
          </div>
        </section>

        <div class="tool-layout cols-wide-left">
          <section class="tool-panel">
            <div class="tool-panel-head">
              <div>
                <h3 class="tool-panel-title"><i data-lucide="arrow-left-right"></i>Conversión</h3>
                <p class="tool-panel-sub" id="unitSub">Introduce el valor en la unidad de origen.</p>
              </div>
              <button class="btn btn-ghost btn-sm" type="button" id="unitClear"><i data-lucide="eraser"></i>Limpiar</button>
            </div>

            <div class="unit-box">
              <div class="unit-field">
                <label class="field-label" for="unitFromValue">De</label>
                <div class="unit-input-row">
                  <input class="input input-mono" id="unitFromValue" type="text" inputmode="decimal" autocomplete="off" value="1" aria-label="Valor de origen" data-autofocus>
                  <select class="select" id="unitFromSelect" aria-label="Unidad de origen"></select>
                </div>
              </div>
              <button class="unit-swap" type="button" id="unitSwap" aria-label="Intercambiar unidades" title="Intercambiar unidades"><i data-lucide="arrow-left-right"></i></button>
              <div class="unit-field">
                <label class="field-label" for="unitToValue">A</label>
                <div class="unit-input-row">
                  <input class="input input-mono" id="unitToValue" type="text" readonly tabindex="-1" aria-label="Resultado" placeholder="—">
                  <select class="select" id="unitToSelect" aria-label="Unidad de destino"></select>
                </div>
              </div>
            </div>

            <div class="unit-result-row">
              <span class="unit-result-value" id="unitResultValue">—</span>
              <button class="btn btn-soft btn-sm" type="button" id="unitCopy" disabled><i data-lucide="copy"></i>Copiar resultado</button>
            </div>
            <div class="unit-formula" id="unitFormula">1 m = 3,2808399 ft</div>
            <div class="json-status" id="unitStatus" role="status" aria-live="polite" style="margin-top:6px"></div>
          </section>

          <section class="tool-panel">
            <div class="tool-panel-head">
              <div>
                <h3 class="tool-panel-title"><i data-lucide="list"></i>Todas las equivalencias</h3>
                <p class="tool-panel-sub" id="unitEqSub">El mismo valor expresado en cada unidad de la categoría.</p>
              </div>
            </div>
            <div id="unitEquivalences"></div>
          </section>
        </div>

        <div class="tool-note"><i data-lucide="info"></i><span>Los factores de longitud, masa, área, volumen y velocidad son exactos según sus definiciones internacionales. En volumen, las medidas con «(EE. UU.)» usan el sistema estadounidense. El mes equivale a 30 días y el año a 365 días.</span></div>
      </div>`;

    const categoryBar = container.querySelector('#unitCategories');
    const fromValue = container.querySelector('#unitFromValue');
    const toValue = container.querySelector('#unitToValue');
    const fromSelect = container.querySelector('#unitFromSelect');
    const toSelect = container.querySelector('#unitToSelect');
    const swapBtn = container.querySelector('#unitSwap');
    const clearBtn = container.querySelector('#unitClear');
    const copyBtn = container.querySelector('#unitCopy');
    const resultValue = container.querySelector('#unitResultValue');
    const formulaEl = container.querySelector('#unitFormula');
    const eqEl = container.querySelector('#unitEquivalences');
    const statusEl = container.querySelector('#unitStatus');
    const subEl = container.querySelector('#unitSub');
    const eqSubEl = container.querySelector('#unitEqSub');

    let categoryId = 'length';
    const selections = {};
    let result = null;

    function category() { return CATEGORIES.find((cat) => cat.id === categoryId); }

    function setStatus(kind, text) {
      statusEl.classList.remove('is-valid', 'is-invalid');
      if (kind === 'valid') statusEl.classList.add('is-valid');
      if (kind === 'invalid') statusEl.classList.add('is-invalid');
      if (!text) { statusEl.innerHTML = ''; return; }
      const icon = kind === 'invalid' ? 'circle-x' : 'circle-check';
      statusEl.innerHTML = `<i data-lucide="${icon}"></i><span>${escapeHtml(text)}</span>`;
      Nexus.icons.refresh(statusEl);
    }

    function fillSelects() {
      const cat = category();
      const pair = selections[categoryId] || DEFAULTS[categoryId] || [cat.units[0].id, cat.units[1].id];
      const options = cat.units.map((unit) => `<option value="${unit.id}">${escapeHtml(unit.label)} (${escapeHtml(unit.symbol)})</option>`).join('');
      fromSelect.innerHTML = options;
      toSelect.innerHTML = options;
      fromSelect.value = pair[0];
      toSelect.value = pair[1];
      subEl.textContent = `Introduce el valor en ${cat.label.toLowerCase()} y elige las unidades.`;
      eqSubEl.textContent = `El valor introducido expresado en cada unidad de ${cat.label.toLowerCase()}.`;
    }

    function saveSelection() {
      selections[categoryId] = [fromSelect.value, toSelect.value];
    }

    function renderEmpty() {
      result = null;
      toValue.value = '';
      resultValue.textContent = '—';
      copyBtn.disabled = true;
      formulaEl.textContent = '—';
      eqEl.innerHTML = '';
    }

    function renderEquivalences(cat, value, fromId) {
      const fromSymbol = unitLabel(cat, fromId);
      eqEl.innerHTML = cat.units.map((unit) => {
        const converted = convert(cat, value, fromId, unit.id);
        return `<div class="tool-kv">
          <span class="tool-kv-label">${escapeHtml(unit.label)} <span class="mono" style="color:var(--dim)">(${escapeHtml(unit.symbol)})</span></span>
          <span style="display:inline-flex;align-items:center;gap:6px;min-width:0">
            <span class="tool-kv-value" data-eq-value="${unit.id}">${escapeHtml(formatValue(converted))} ${escapeHtml(unit.symbol)}</span>
            <button class="icon-btn icon-btn-sm" type="button" data-copy-eq="${unit.id}" aria-label="Copiar equivalencia en ${escapeHtml(unit.label)}" title="Copiar"><i data-lucide="copy"></i></button>
          </span>
        </div>`;
      }).join('');
      Nexus.icons.refresh(eqEl);
      return fromSymbol;
    }

    function recompute() {
      const cat = category();
      const raw = fromValue.value;
      const fromId = fromSelect.value;
      const toId = toSelect.value;
      if (!raw.trim()) {
        renderEmpty();
        setStatus('idle', '');
        return;
      }
      const parsed = parseNumber(raw);
      if (parsed === null) { renderEmpty(); setStatus('idle', ''); return; }
      if (Number.isNaN(parsed)) {
        renderEmpty();
        setStatus('invalid', 'Introduce un número válido (por ejemplo 12,5 o -3).');
        return;
      }
      const converted = convert(cat, parsed, fromId, toId);
      if (!Number.isFinite(converted)) {
        renderEmpty();
        setStatus('invalid', 'El valor está fuera del rango representable.');
        return;
      }
      result = { value: converted, toId, text: plainValue(converted), symbol: unitLabel(cat, toId) };
      toValue.value = formatValue(converted);
      resultValue.textContent = `${formatValue(converted)} ${result.symbol}`;
      copyBtn.disabled = false;
      const fromSymbol = unitLabel(cat, fromId);
      formulaEl.textContent = `${formatValue(parsed)} ${fromSymbol} = ${formatValue(converted)} ${result.symbol}`;
      renderEquivalences(cat, parsed, fromId);
      setStatus('valid', 'Conversión actualizada.');
    }

    function selectCategory(id) {
      categoryId = id;
      categoryBar.querySelectorAll('[data-unit-cat]').forEach((btn) => {
        const active = btn.dataset.unitCat === id;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      fillSelects();
      recompute();
    }

    categoryBar.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-unit-cat]');
      if (!btn || btn.dataset.unitCat === categoryId) return;
      selectCategory(btn.dataset.unitCat);
    });
    fromValue.addEventListener('input', recompute);
    fromSelect.addEventListener('change', () => { saveSelection(); recompute(); });
    toSelect.addEventListener('change', () => { saveSelection(); recompute(); });
    swapBtn.addEventListener('click', () => {
      const prevFrom = fromSelect.value;
      fromSelect.value = toSelect.value;
      toSelect.value = prevFrom;
      if (result) {
        fromValue.value = result.text;
      }
      saveSelection();
      recompute();
      fromValue.focus();
      fromValue.select();
    });
    clearBtn.addEventListener('click', () => {
      fromValue.value = '';
      renderEmpty();
      setStatus('idle', '');
      fromValue.focus();
    });
    copyBtn.addEventListener('click', () => {
      if (!result) { Nexus.toast('Nada que copiar', 'Introduce un valor válido primero.', 'warning', 2000); return; }
      Nexus.copy(`${result.text} ${result.symbol}`, 'Resultado');
    });
    eqEl.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-copy-eq]');
      if (!btn) return;
      const text = eqEl.querySelector(`[data-eq-value="${btn.dataset.copyEq}"]`);
      if (text) Nexus.copy(text.textContent.trim(), 'Equivalencia');
    });
    fromValue.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); recompute(); }
    });

    fillSelects();
    recompute();
    Nexus.icons.refresh();
  }

  Nexus.toolbox.register({ id: 'units', mount });
})(window.Nexus);
