/* ============================================================
   Herramienta · Conversor de tamaños digitales
   Sistemas binario (1024) y decimal (1000): B, KB, MB, GB, TB, PB.
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { escapeHtml } = Nexus.utils;

  const UNITS = [
    { id: 'B', exp: 0, decimal: 'B', binary: 'B', name: 'Byte' },
    { id: 'KB', exp: 1, decimal: 'KB', binary: 'KiB', name: 'Kilobyte' },
    { id: 'MB', exp: 2, decimal: 'MB', binary: 'MiB', name: 'Megabyte' },
    { id: 'GB', exp: 3, decimal: 'GB', binary: 'GiB', name: 'Gigabyte' },
    { id: 'TB', exp: 4, decimal: 'TB', binary: 'TiB', name: 'Terabyte' },
    { id: 'PB', exp: 5, decimal: 'PB', binary: 'PiB', name: 'Petabyte' },
  ];

  function baseOf(system) { return system === 'binary' ? 1024 : 1000; }
  function symbolOf(unit, system) { return system === 'binary' ? unit.binary : unit.decimal; }
  function unitOf(id) { return UNITS.find((unit) => unit.id === id) || UNITS[0]; }
  function bytesFrom(value, unitId, system) { return value * Math.pow(baseOf(system), unitOf(unitId).exp); }
  function valueFromBytes(bytes, unitId, system) { return bytes / Math.pow(baseOf(system), unitOf(unitId).exp); }

  function parseNumber(raw) {
    const clean = String(raw ?? '').trim().replace(/\s+/g, '').replace(',', '.');
    if (!clean || clean === '-' || clean === '+' || clean === '.' || clean === '-.') return null;
    if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(clean)) return NaN;
    return Number(clean);
  }
  function formatValue(value) {
    if (!Number.isFinite(value)) return '—';
    const abs = Math.abs(value);
    if (abs !== 0 && (abs >= 1e15 || abs < 1e-9)) return value.toExponential(6).replace('.', ',');
    const rounded = Number(value.toPrecision(12));
    return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 8 }).format(rounded);
  }
  function plainValue(value) {
    if (!Number.isFinite(value)) return '';
    const abs = Math.abs(value);
    if (abs !== 0 && (abs >= 1e15 || abs < 1e-9)) return value.toExponential(8).replace('.', ',');
    return String(Number(value.toFixed(10))).replace('.', ',');
  }

  function mount(container) {
    container.innerHTML = `
      <div class="tool-stack">
        <section class="tool-panel">
          <div class="tool-panel-head">
            <div>
              <h3 class="tool-panel-title"><i data-lucide="hard-drive"></i>Valor y sistema de medida</h3>
              <p class="tool-panel-sub">Elige si quieres trabajar con potencias de 1024 (binario, KiB/MiB…) o de 1000 (decimal, KB/MB…).</p>
            </div>
            <div class="tool-tabs" role="tablist" aria-label="Sistema de unidades">
              <button class="tool-tab is-active" type="button" role="tab" aria-selected="true" data-ds-system="binary"><i data-lucide="binary"></i> Binario · 1024</button>
              <button class="tool-tab" type="button" role="tab" aria-selected="false" data-ds-system="decimal"><i data-lucide="hash"></i> Decimal · 1000</button>
            </div>
          </div>

          <div class="unit-box">
            <div class="unit-field">
              <label class="field-label" for="dsValue">Cantidad</label>
              <div class="unit-input-row">
                <input class="input input-mono" id="dsValue" type="text" inputmode="decimal" autocomplete="off" value="1" aria-label="Cantidad" data-autofocus>
                <select class="select" id="dsFrom" aria-label="Unidad de origen"></select>
              </div>
            </div>
            <button class="unit-swap" type="button" id="dsSwap" aria-label="Intercambiar unidades" title="Intercambiar unidades"><i data-lucide="arrow-left-right"></i></button>
            <div class="unit-field">
              <label class="field-label" for="dsTo">Equivale a</label>
              <div class="unit-input-row">
                <input class="input input-mono" id="dsResultInput" type="text" readonly tabindex="-1" aria-label="Resultado" placeholder="—">
                <select class="select" id="dsTo" aria-label="Unidad de destino"></select>
              </div>
            </div>
          </div>

          <div class="unit-result-row">
            <span class="ds-big" id="dsBig">—</span>
            <div class="tool-actions">
              <button class="btn btn-ghost btn-sm" type="button" id="dsClear"><i data-lucide="eraser"></i>Limpiar</button>
              <button class="btn btn-soft btn-sm" type="button" id="dsCopy" disabled><i data-lucide="copy"></i>Copiar</button>
            </div>
          </div>
          <div class="json-status" id="dsStatus" role="status" aria-live="polite" style="margin-top:8px"></div>
        </section>

        <div class="tool-layout cols-wide-left">
          <section class="tool-panel">
            <div class="tool-panel-head">
              <div>
                <h3 class="tool-panel-title"><i data-lucide="list"></i>Equivalencias en el sistema activo</h3>
                <p class="tool-panel-sub" id="dsEqSub">La misma cantidad expresada en todas las unidades.</p>
              </div>
            </div>
            <div id="dsEquivalences"></div>
          </section>

          <section class="tool-panel">
            <div class="tool-panel-head">
              <div>
                <h3 class="tool-panel-title"><i data-lucide="sigma"></i>Datos exactos</h3>
                <p class="tool-panel-sub">Valores intermedios usados en el cálculo.</p>
              </div>
            </div>
            <div class="tool-stat-grid" style="grid-template-columns:1fr 1fr">
              <div class="tool-stat"><span class="tool-stat-label">Bytes totales</span><span class="tool-stat-value" id="dsBytes">1</span></div>
              <div class="tool-stat"><span class="tool-stat-label">Bits totales</span><span class="tool-stat-value" id="dsBits">8</span></div>
            </div>
            <div style="margin-top:13px">
              <div class="tool-kv"><span class="tool-kv-label">Factor binario</span><span class="tool-kv-value">1 KiB = 1 024 B</span></div>
              <div class="tool-kv"><span class="tool-kv-label">Factor decimal</span><span class="tool-kv-value">1 KB = 1 000 B</span></div>
              <div class="tool-kv"><span class="tool-kv-label">Diferencia relativa</span><span class="tool-kv-value" id="dsDiff">+2,4 % (decimal frente a binario)</span></div>
            </div>
            <div class="tool-note" style="margin-top:13px"><i data-lucide="info"></i><span>Los fabricantes de discos suelen usar el sistema <strong>decimal</strong> (1 GB = 1 000³ B) y los sistemas operativos el <strong>binario</strong> (1 GiB = 1 024³ B). Por eso un disco «de 1 TB» aparece como unos 931 GiB.</span></div>
          </section>
        </div>

        <div class="tool-note"><i data-lucide="shield-check"></i><span>Conversión aritmética local. Los valores muy grandes o muy pequeños se muestran en notación científica y pueden perder precisión decimal por los límites del formato de coma flotante.</span></div>
      </div>`;

    const valueInput = container.querySelector('#dsValue');
    const fromSelect = container.querySelector('#dsFrom');
    const toSelect = container.querySelector('#dsTo');
    const resultInput = container.querySelector('#dsResultInput');
    const bigEl = container.querySelector('#dsBig');
    const bytesEl = container.querySelector('#dsBytes');
    const bitsEl = container.querySelector('#dsBits');
    const diffEl = container.querySelector('#dsDiff');
    const eqEl = container.querySelector('#dsEquivalences');
    const eqSubEl = container.querySelector('#dsEqSub');
    const statusEl = container.querySelector('#dsStatus');
    const copyBtn = container.querySelector('#dsCopy');
    const swapBtn = container.querySelector('#dsSwap');
    const clearBtn = container.querySelector('#dsClear');
    const systemBar = container.querySelector('[data-ds-system="binary"]').parentElement;

    let system = 'binary';
    let result = null;

    function setStatus(kind, text) {
      statusEl.classList.remove('is-valid', 'is-invalid');
      if (kind === 'valid') statusEl.classList.add('is-valid');
      if (kind === 'invalid') statusEl.classList.add('is-invalid');
      if (!text) { statusEl.innerHTML = ''; return; }
      const icon = kind === 'invalid' ? 'circle-x' : 'circle-check';
      statusEl.innerHTML = `<i data-lucide="${icon}"></i><span>${escapeHtml(text)}</span>`;
      Nexus.icons.refresh(statusEl);
    }

    function fillSelects(keepValues = false) {
      const prevFrom = keepValues ? fromSelect.value : 'GB';
      const prevTo = keepValues ? toSelect.value : 'MB';
      const options = UNITS.map((unit) => `<option value="${unit.id}">${escapeHtml(unit.name)} (${escapeHtml(symbolOf(unit, system))})</option>`).join('');
      fromSelect.innerHTML = options;
      toSelect.innerHTML = options;
      fromSelect.value = UNITS.some((unit) => unit.id === prevFrom) ? prevFrom : 'GB';
      toSelect.value = UNITS.some((unit) => unit.id === prevTo) ? prevTo : 'MB';
    }

    function setSystem(next) {
      if (system === next) return;
      system = next;
      systemBar.querySelectorAll('[data-ds-system]').forEach((tab) => {
        const active = tab.dataset.dsSystem === next;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
      });
      fillSelects(true);
      recompute();
    }

    function renderEmpty() {
      result = null;
      resultInput.value = '';
      bigEl.textContent = '—';
      bytesEl.textContent = '—';
      bitsEl.textContent = '—';
      diffEl.textContent = '—';
      copyBtn.disabled = true;
      eqEl.innerHTML = '';
    }

    function recompute() {
      const raw = valueInput.value;
      const fromUnit = unitOf(fromSelect.value);
      const toUnit = unitOf(toSelect.value);
      eqSubEl.textContent = `La cantidad introducida en ${fromUnit.name.toLowerCase()} (${symbolOf(fromUnit, system)}), expresada en todas las unidades del sistema ${system === 'binary' ? 'binario' : 'decimal'}.`;

      if (!raw.trim()) {
        renderEmpty();
        setStatus('idle', '');
        return;
      }
      const parsed = parseNumber(raw);
      if (parsed === null) { renderEmpty(); setStatus('idle', ''); return; }
      if (Number.isNaN(parsed)) { renderEmpty(); setStatus('invalid', 'Introduce una cantidad numérica válida (por ejemplo 2,5).'); return; }
      if (parsed < 0) { renderEmpty(); setStatus('invalid', 'El tamaño no puede ser negativo.'); return; }
      const bytes = bytesFrom(parsed, fromUnit.id, system);
      if (!Number.isFinite(bytes)) { renderEmpty(); setStatus('invalid', 'La cantidad es demasiado grande para representarla.'); return; }

      const converted = valueFromBytes(bytes, toUnit.id, system);
      const fromSymbol = symbolOf(fromUnit, system);
      const toSymbol = symbolOf(toUnit, system);
      result = { text: plainValue(converted), symbol: toSymbol };
      resultInput.value = formatValue(converted);
      bigEl.textContent = `${formatValue(converted)} ${toSymbol}`;
      copyBtn.disabled = false;
      bytesEl.textContent = formatValue(bytes);
      bitsEl.textContent = formatValue(bytes * 8);
      diffEl.textContent = `1 ${unitOf('KB').decimal} (decimal) = ${formatValue(1000 / 1024)} ${unitOf('KB').binary} (binario)`;

      eqEl.innerHTML = UNITS.map((unit) => {
        const value = valueFromBytes(bytes, unit.id, system);
        const symbol = symbolOf(unit, system);
        return `<div class="tool-kv">
          <span class="tool-kv-label">${escapeHtml(unit.name)} <span class="mono" style="color:var(--dim)">(${escapeHtml(symbol)})</span></span>
          <span style="display:inline-flex;align-items:center;gap:6px;min-width:0">
            <span class="tool-kv-value" data-ds-eq="${unit.id}">${escapeHtml(formatValue(value))} ${escapeHtml(symbol)}</span>
            <button class="icon-btn icon-btn-sm" type="button" data-ds-copy="${unit.id}" aria-label="Copiar en ${escapeHtml(unit.name)}" title="Copiar"><i data-lucide="copy"></i></button>
          </span>
        </div>`;
      }).join('');
      Nexus.icons.refresh(eqEl);
      setStatus('valid', `${formatValue(parsed)} ${fromSymbol} = ${formatValue(converted)} ${toSymbol}`);
    }

    systemBar.addEventListener('click', (event) => {
      const tab = event.target.closest('[data-ds-system]');
      if (tab) setSystem(tab.dataset.dsSystem);
    });
    valueInput.addEventListener('input', recompute);
    fromSelect.addEventListener('change', recompute);
    toSelect.addEventListener('change', recompute);
    swapBtn.addEventListener('click', () => {
      const prevFrom = fromSelect.value;
      fromSelect.value = toSelect.value;
      toSelect.value = prevFrom;
      if (result) valueInput.value = result.text;
      recompute();
      valueInput.focus();
      valueInput.select();
    });
    clearBtn.addEventListener('click', () => {
      valueInput.value = '';
      renderEmpty();
      setStatus('idle', '');
      valueInput.focus();
    });
    copyBtn.addEventListener('click', () => {
      if (!result) { Nexus.toast('Nada que copiar', 'Introduce una cantidad válida primero.', 'warning', 2000); return; }
      Nexus.copy(`${result.text} ${result.symbol}`, 'Tamaño');
    });
    eqEl.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-ds-copy]');
      if (!btn) return;
      const text = eqEl.querySelector(`[data-ds-eq="${btn.dataset.dsCopy}"]`);
      if (text) Nexus.copy(text.textContent.trim(), 'Equivalencia');
    });
    valueInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); recompute(); }
    });

    fillSelects(false);
    recompute();
    Nexus.icons.refresh();
  }

  Nexus.toolbox.register({ id: 'datasize', mount });
})(window.Nexus);
