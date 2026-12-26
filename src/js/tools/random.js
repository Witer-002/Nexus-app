/* ============================================================
   Herramienta · Generador de números aleatorios seguros
   Enteros o decimales, con opción de valores únicos y orden.
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { secureRandomInt, escapeHtml } = Nexus.utils;

  const MAX_RANGE = 1000000000; // amplitud máxima del intervalo entero
  const LIMIT = 1000000000;     // valor absoluto máximo de los extremos

  function parseNumber(raw) {
    const clean = String(raw ?? '').trim().replace(/\s+/g, '').replace(',', '.');
    if (!clean) return null;
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(clean)) return NaN;
    return Number(clean);
  }
  function decimalsOf(value) {
    const text = String(value);
    if (text.includes('e') || text.includes('E')) return 0;
    const dot = text.indexOf('.');
    return dot === -1 ? 0 : text.length - dot - 1;
  }
  // Flotante uniforme en [0, 1) con 32 bits de aleatoriedad criptográfica
  function secureUnit() {
    return secureRandomInt(0x100000000) / 0x100000000;
  }
  function plainFixed(value, decimals) {
    return value.toFixed(decimals).replace('.', ',');
  }
  function displayFixed(value, decimals) {
    return new Intl.NumberFormat('es-ES', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(Number(value.toFixed(decimals)));
  }

  function mount(container) {
    container.innerHTML = `
      <div class="tool-layout cols-wide-left">
        <section class="tool-panel">
          <div class="tool-panel-head">
            <div>
              <h3 class="tool-panel-title"><i data-lucide="sliders-horizontal"></i>Parámetros</h3>
              <p class="tool-panel-sub">Define el intervalo, cuántos números quieres y su formato.</p>
            </div>
            <button class="btn btn-ghost btn-sm" type="button" id="rngClear"><i data-lucide="eraser"></i>Limpiar</button>
          </div>

          <div class="form-grid">
            <div class="field">
              <label class="field-label" for="rngMin">Mínimo</label>
              <input class="input input-mono" id="rngMin" type="text" inputmode="decimal" autocomplete="off" value="1" aria-label="Valor mínimo" data-autofocus>
            </div>
            <div class="field">
              <label class="field-label" for="rngMax">Máximo</label>
              <input class="input input-mono" id="rngMax" type="text" inputmode="decimal" autocomplete="off" value="100" aria-label="Valor máximo">
            </div>
          </div>

          <div class="field" style="margin-top:13px">
            <div class="pw-row-label"><label for="rngCount">Cantidad de números</label><span class="mono" id="rngCountValue">5</span></div>
            <div class="tool-slider-row" style="margin-top:8px">
              <input class="range" id="rngCount" type="range" min="1" max="50" step="1" value="5" aria-label="Cantidad de números">
            </div>
            <p class="field-hint">De 1 a 50 números por generación.</p>
          </div>

          <hr class="tool-divider">

          <div class="form-grid">
            <div class="field">
              <label class="field-label" for="rngDecimals">Decimales</label>
              <select class="select" id="rngDecimals">
                <option value="0" selected>0 · Enteros</option>
                <option value="1">1 decimal</option>
                <option value="2">2 decimales</option>
                <option value="3">3 decimales</option>
                <option value="4">4 decimales</option>
                <option value="5">5 decimales</option>
                <option value="6">6 decimales</option>
              </select>
            </div>
            <div class="field">
              <span class="field-label">Opciones</span>
              <div class="tool-check-row">
                <label class="tool-check" id="rngUniqueWrap" title="Sin repetir valores. Solo disponible para números enteros."><input type="checkbox" id="rngUnique"><span>Únicos</span></label>
                <label class="tool-check" title="Muestra los resultados ordenados de menor a mayor"><input type="checkbox" id="rngSort"><span>Ordenar</span></label>
              </div>
            </div>
          </div>

          <div class="tool-actions" style="margin-top:16px">
            <button class="btn btn-primary" type="button" id="rngGenerate"><i data-lucide="dices"></i>Generar números</button>
            <button class="btn btn-soft" type="button" id="rngCopy" disabled><i data-lucide="copy"></i>Copiar todos</button>
          </div>
          <div class="tool-note" style="margin-top:13px"><i data-lucide="shield-check"></i><span>Se usa <code>crypto.getRandomValues</code> con rechazo de muestras para evitar sesgos. Límites: extremos entre −1 000 000 000 y 1 000 000 000, y una amplitud máxima de 1 000 000 000 de valores enteros.</span></div>
        </section>

        <div class="tool-stack">
          <section class="tool-panel">
            <div class="tool-panel-head">
              <div>
                <h3 class="tool-panel-title"><i data-lucide="list-ordered"></i>Resultados</h3>
                <p class="tool-panel-sub" id="rngSub">Pulsa «Generar números» para obtener una nueva combinación.</p>
              </div>
            </div>
            <div class="rng-results is-empty" id="rngResults" aria-live="polite">Aún no hay números generados.</div>
            <div class="tool-stat-grid" style="margin-top:12px">
              <div class="tool-stat"><span class="tool-stat-label">Media</span><span class="tool-stat-value" id="rngMean">—</span></div>
              <div class="tool-stat"><span class="tool-stat-label">Menor obtenido</span><span class="tool-stat-value" id="rngLowest">—</span></div>
              <div class="tool-stat"><span class="tool-stat-label">Mayor obtenido</span><span class="tool-stat-value" id="rngHighest">—</span></div>
            </div>
          </section>

          <div class="json-status" id="rngStatus" role="status" aria-live="polite"></div>
        </div>
      </div>`;

    const minInput = container.querySelector('#rngMin');
    const maxInput = container.querySelector('#rngMax');
    const countRange = container.querySelector('#rngCount');
    const countValue = container.querySelector('#rngCountValue');
    const decimalsSelect = container.querySelector('#rngDecimals');
    const uniqueInput = container.querySelector('#rngUnique');
    const uniqueWrap = container.querySelector('#rngUniqueWrap');
    const sortInput = container.querySelector('#rngSort');
    const resultsEl = container.querySelector('#rngResults');
    const subEl = container.querySelector('#rngSub');
    const statusEl = container.querySelector('#rngStatus');
    const copyBtn = container.querySelector('#rngCopy');
    const generateBtn = container.querySelector('#rngGenerate');
    const clearBtn = container.querySelector('#rngClear');
    const meanEl = container.querySelector('#rngMean');
    const lowestEl = container.querySelector('#rngLowest');
    const highestEl = container.querySelector('#rngHighest');
    let lastResults = [];
    let lastDecimals = 0;

    function setStatus(kind, text) {
      statusEl.classList.remove('is-valid', 'is-invalid');
      if (kind === 'valid') statusEl.classList.add('is-valid');
      if (kind === 'invalid') statusEl.classList.add('is-invalid');
      if (!text) { statusEl.innerHTML = ''; return; }
      const icon = kind === 'invalid' ? 'circle-x' : 'circle-check';
      statusEl.innerHTML = `<i data-lucide="${icon}"></i><span>${escapeHtml(text)}</span>`;
      Nexus.icons.refresh(statusEl);
    }

    function setEmpty() {
      lastResults = [];
      resultsEl.classList.add('is-empty');
      resultsEl.textContent = 'Aún no hay números generados.';
      copyBtn.disabled = true;
      subEl.textContent = 'Pulsa «Generar números» para obtener una nueva combinación.';
      meanEl.textContent = '—';
      lowestEl.textContent = '—';
      highestEl.textContent = '—';
    }

    function validate() {
      const min = parseNumber(minInput.value);
      const max = parseNumber(maxInput.value);
      if (min === null || max === null) return { error: 'Introduce un valor mínimo y un valor máximo.' };
      if (Number.isNaN(min) || Number.isNaN(max)) return { error: 'El mínimo y el máximo deben ser números válidos (usa coma o punto decimal).' };
      if (Math.abs(min) > LIMIT || Math.abs(max) > LIMIT) return { error: 'Los extremos deben estar entre −1 000 000 000 y 1 000 000 000.' };
      if (min > max) return { error: 'El valor mínimo no puede ser mayor que el máximo.' };
      const count = Number(countRange.value);
      const decimals = Number(decimalsSelect.value);
      const unique = uniqueInput.checked;
      if (decimals === 0) {
        const span = max - min + 1;
        if (!Number.isInteger(min) || !Number.isInteger(max)) return { error: 'Con 0 decimales, el mínimo y el máximo deben ser números enteros.' };
        if (span > MAX_RANGE) return { error: `La amplitud del intervalo no puede superar ${MAX_RANGE.toLocaleString('es-ES')} valores enteros.` };
        if (unique && span < count) return { error: `No hay suficientes números únicos en el intervalo: solo hay ${span.toLocaleString('es-ES')} y necesitas ${count}.` };
        return { ok: true, min, max, count, decimals, unique };
      }
      if (unique) return { error: 'Los valores únicos solo están disponibles con 0 decimales.' };
      return { ok: true, min, max, count, decimals, unique };
    }

    function generate() {
      const check = validate();
      if (check.error) {
        setEmpty();
        setStatus('invalid', check.error);
        Nexus.toast('No se pudo generar', check.error, 'error', 3200);
        return;
      }
      const { min, max, count, decimals, unique } = check;
      const results = [];
      if (decimals === 0) {
        const span = max - min + 1;
        if (unique) {
          const used = new Set();
          let guard = 0;
          while (results.length < count && guard < count * 20 + 100) {
            const value = min + secureRandomInt(span);
            if (!used.has(value)) { used.add(value); results.push(value); }
            guard += 1;
          }
          if (results.length < count) {
            // Reserva determinista: recorre el intervalo desde un punto aleatorio
            const start = secureRandomInt(span);
            const taken = new Set(results);
            for (let i = 0; i < span && results.length < count; i += 1) {
              const value = min + ((start + i) % span);
              if (!taken.has(value)) { taken.add(value); results.push(value); }
            }
          }
        } else {
          for (let i = 0; i < count; i += 1) results.push(min + secureRandomInt(span));
        }
      } else {
        const factor = Math.pow(10, decimals);
        for (let i = 0; i < count; i += 1) {
          const raw = min + secureUnit() * (max - min);
          const rounded = Math.round(raw * factor) / factor;
          results.push(Math.min(max, Math.max(min, rounded)));
        }
      }
      if (sortInput.checked) results.sort((a, b) => a - b);
      lastResults = results;
      lastDecimals = decimals;

      resultsEl.classList.remove('is-empty');
      resultsEl.innerHTML = results.map((value) => `<span class="rng-number">${escapeHtml(displayFixed(value, decimals))}</span>`).join('');
      subEl.textContent = `${count} ${count === 1 ? 'número generado' : 'números generados'} entre ${displayFixed(min, Math.min(decimals, 6))} y ${displayFixed(max, Math.min(decimals, 6))}${unique ? ' · sin repeticiones' : ''}.`;
      copyBtn.disabled = false;

      const sum = results.reduce((total, value) => total + value, 0);
      meanEl.textContent = displayFixed(sum / results.length, Math.min(decimals, 4));
      lowestEl.textContent = displayFixed(Math.min.apply(null, results), decimals);
      highestEl.textContent = displayFixed(Math.max.apply(null, results), decimals);
      setStatus('valid', unique ? 'Números únicos generados correctamente.' : 'Números generados correctamente.');
    }

    function syncDecimalsState() {
      const integerMode = decimalsSelect.value === '0';
      uniqueInput.disabled = !integerMode;
      uniqueWrap.classList.toggle('is-disabled', !integerMode);
      if (!integerMode) uniqueInput.checked = false;
    }

    countRange.addEventListener('input', () => { countValue.textContent = countRange.value; });
    decimalsSelect.addEventListener('change', syncDecimalsState);
    [minInput, maxInput].forEach((input) => input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); generate(); }
    }));
    generateBtn.addEventListener('click', generate);
    copyBtn.addEventListener('click', () => {
      if (!lastResults.length) { Nexus.toast('Nada que copiar', 'Genera primero algún número.', 'warning', 2000); return; }
      Nexus.copy(lastResults.map((value) => plainFixed(value, lastDecimals)).join('\n'), `${lastResults.length} ${lastResults.length === 1 ? 'número' : 'números'}`);
    });
    clearBtn.addEventListener('click', () => {
      setEmpty();
      setStatus('idle', '');
      minInput.focus();
    });

    syncDecimalsState();
    setEmpty();
    Nexus.icons.refresh();
  }

  Nexus.toolbox.register({ id: 'random', mount });
})(window.Nexus);
