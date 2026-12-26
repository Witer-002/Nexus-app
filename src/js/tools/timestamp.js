/* ============================================================
   Herramienta · Conversor de timestamp Unix
   Segundos / milisegundos  ⇄  fecha local, UTC e ISO 8601.
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { escapeHtml, formatWeekday } = Nexus.utils;
  const pad2 = (n) => String(n).padStart(2, '0');

  const MAX_TIME_MS = 8.64e15;

  function isoWeek(date) {
    const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNumber = target.getUTCDay() || 7;
    target.setUTCDate(target.getUTCDate() + 4 - dayNumber);
    const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
    return { week: Math.ceil((((target - yearStart) / 86400000) + 1) / 7), year: target.getUTCFullYear() };
  }

  function relativeText(date) {
    const diff = date.getTime() - Date.now();
    const future = diff >= 0;
    const abs = Math.abs(diff);
    const units = [
      [31536000000, 'año', 'años'], [2592000000, 'mes', 'meses'], [86400000, 'día', 'días'],
      [3600000, 'hora', 'horas'], [60000, 'minuto', 'minutos'], [1000, 'segundo', 'segundos'],
    ];
    if (abs < 1000) return 'ahora mismo';
    for (const [ms, one, many] of units) {
      if (abs >= ms) {
        const count = Math.floor(abs / ms);
        const label = `${count} ${count === 1 ? one : many}`;
        return future ? `dentro de ${label}` : `hace ${label}`;
      }
    }
    return 'ahora mismo';
  }

  function localInputValue(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
  }
  function parseTimestamp(raw) {
    const clean = String(raw ?? '').trim().replace(/\s+/g, '');
    if (!clean) return { empty: true };
    if (!/^[+-]?\d+$/.test(clean)) return { error: 'Escribe solo dígitos (puede llevar un signo - para fechas anteriores a 1970).' };
    if (clean.replace(/^[+-]/, '').length > 16) return { error: 'El número es demasiado largo para ser un timestamp.' };
    const value = Number(clean);
    if (!Number.isSafeInteger(value)) return { error: 'El número está fuera del rango seguro.' };
    return { value };
  }

  function mount(container) {
    const now = new Date();
    const nowSeconds = Math.floor(now.getTime() / 1000);

    container.innerHTML = `
      <div class="tool-layout cols-2">
        <section class="tool-panel">
          <div class="tool-panel-head">
            <div>
              <h3 class="tool-panel-title"><i data-lucide="history"></i>Timestamp → fecha</h3>
              <p class="tool-panel-sub">Convierte una marca de tiempo Unix en una fecha legible.</p>
            </div>
            <button class="btn btn-soft btn-sm" type="button" data-ts="now-input"><i data-lucide="clock"></i>Ahora</button>
          </div>

          <div class="tool-actions" style="margin-bottom:10px">
            <div class="tool-tabs" role="tablist" aria-label="Unidad del timestamp">
              <button class="tool-tab is-active" type="button" role="tab" aria-selected="true" data-ts-unit="s">Segundos (s)</button>
              <button class="tool-tab" type="button" role="tab" aria-selected="false" data-ts-unit="ms">Milisegundos (ms)</button>
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="tsInput">Timestamp Unix</label>
            <div class="unit-input-row">
              <input class="input input-mono" id="tsInput" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" value="${nowSeconds}" placeholder="1700000000" aria-describedby="tsStatus" data-autofocus>
              <button class="btn btn-ghost" type="button" data-ts="clear-input" aria-label="Limpiar timestamp" title="Limpiar"><i data-lucide="eraser"></i></button>
            </div>
          </div>

          <div class="tool-chip-row" style="margin-top:10px">
            <span class="field-hint" style="margin:0">Ejemplos:</span>
            <button class="chip" type="button" data-ts-preset="0">0 · epoch</button>
            <button class="chip" type="button" data-ts-preset="1000000000">1 000 000 000</button>
            <button class="chip" type="button" data-ts-preset="1700000000">1 700 000 000</button>
            <button class="chip" type="button" data-ts-preset="2000000000">2 000 000 000</button>
          </div>

          <div class="json-status" id="tsStatus" role="status" aria-live="polite" style="margin-top:6px"></div>
          <hr class="tool-divider">
          <span class="tool-eyebrow">Resultado</span>
          <div class="ts-big" id="tsBigDate" style="margin-top:6px">—</div>
          <div class="field-hint" id="tsBigSub" style="margin-top:3px">—</div>
          <div style="margin-top:14px" id="tsResultRows"></div>
        </section>

        <section class="tool-panel">
          <div class="tool-panel-head">
            <div>
              <h3 class="tool-panel-title"><i data-lucide="calendar-clock"></i>Fecha → timestamp</h3>
              <p class="tool-panel-sub">Elige una fecha y hora local para obtener su marca de tiempo.</p>
            </div>
            <button class="btn btn-soft btn-sm" type="button" data-ts="now-date"><i data-lucide="clock"></i>Ahora</button>
          </div>

          <div class="field">
            <label class="field-label" for="tsDateInput">Fecha y hora local</label>
            <input class="input input-mono" id="tsDateInput" type="datetime-local" step="1" aria-describedby="tsDateStatus">
            <p class="field-hint">Se interpreta en tu zona horaria: <strong id="tsZoneName">—</strong>.</p>
          </div>

          <div class="json-status" id="tsDateStatus" role="status" aria-live="polite" style="margin-top:2px"></div>

          <div class="tool-stat-grid" style="grid-template-columns:1fr 1fr;margin-top:12px">
            <div class="tool-stat">
              <span class="tool-stat-label">Segundos</span>
              <span class="tool-stat-value" id="tsOutSeconds" style="font-size:1.05rem">—</span>
              <button class="btn btn-ghost btn-sm" type="button" data-ts-copy-output="seconds" style="margin-top:6px;width:100%;justify-content:center"><i data-lucide="copy"></i>Copiar s</button>
            </div>
            <div class="tool-stat">
              <span class="tool-stat-label">Milisegundos</span>
              <span class="tool-stat-value" id="tsOutMs" style="font-size:1.05rem">—</span>
              <button class="btn btn-ghost btn-sm" type="button" data-ts-copy-output="ms" style="margin-top:6px;width:100%;justify-content:center"><i data-lucide="copy"></i>Copiar ms</button>
            </div>
          </div>

          <div style="margin-top:14px" id="tsDateRows"></div>

          <div class="tool-note" style="margin-top:14px"><i data-lucide="info"></i><span>Un timestamp Unix cuenta los segundos transcurridos desde el <strong>1 de enero de 1970 a las 00:00:00 UTC</strong>, sin contar los segundos intercalares. Un mismo instante es igual en todo el mundo; solo cambia su representación local.</span></div>
        </section>
      </div>`;

    const tsInput = container.querySelector('#tsInput');
    const statusEl = container.querySelector('#tsStatus');
    const bigDate = container.querySelector('#tsBigDate');
    const bigSub = container.querySelector('#tsBigSub');
    const rowsEl = container.querySelector('#tsResultRows');
    const unitBar = container.querySelector('[data-ts-unit="s"]').parentElement;
    const dateInput = container.querySelector('#tsDateInput');
    const dateStatus = container.querySelector('#tsDateStatus');
    const outSeconds = container.querySelector('#tsOutSeconds');
    const outMs = container.querySelector('#tsOutMs');
    const dateRows = container.querySelector('#tsDateRows');
    const zoneName = container.querySelector('#tsZoneName');

    let unit = 's';
    let rowsValues = {};
    let outputValues = { seconds: '', ms: '' };

    try {
      const resolved = Intl.DateTimeFormat().resolvedOptions();
      const offsetMin = -new Date().getTimezoneOffset();
      const sign = offsetMin >= 0 ? '+' : '-';
      const offH = pad2(Math.floor(Math.abs(offsetMin) / 60));
      const offM = pad2(Math.abs(offsetMin) % 60);
      zoneName.textContent = `${resolved.timeZone || 'zona local'} (UTC${sign}${offH}:${offM})`;
    } catch (error) { zoneName.textContent = 'zona horaria del sistema'; }

    function setStatus(el, kind, text) {
      el.classList.remove('is-valid', 'is-invalid');
      if (kind === 'valid') el.classList.add('is-valid');
      if (kind === 'invalid') el.classList.add('is-invalid');
      if (!text) { el.innerHTML = ''; return; }
      const icon = kind === 'invalid' ? 'circle-x' : kind === 'valid' ? 'circle-check' : 'info';
      el.innerHTML = `<i data-lucide="${icon}"></i><span>${escapeHtml(text)}</span>`;
      Nexus.icons.refresh(el);
    }

    function renderRows(target, entries, copyPrefix) {
      target.innerHTML = entries.map(([key, label, value, copy]) => `
        <div class="tool-kv">
          <span class="tool-kv-label">${escapeHtml(label)}</span>
          <span style="display:inline-flex;align-items:center;gap:6px;min-width:0">
            <span class="tool-kv-value">${escapeHtml(value)}</span>
            ${copy ? `<button class="icon-btn icon-btn-sm" type="button" data-${copyPrefix}="${key}" aria-label="Copiar ${escapeHtml(label)}" title="Copiar"><i data-lucide="copy"></i></button>` : ''}
          </span>
        </div>`).join('');
      Nexus.icons.refresh(target);
    }

    function showTimestampError(message) {
      rowsValues = {};
      bigDate.textContent = '—';
      bigSub.textContent = '—';
      rowsEl.innerHTML = '';
      if (message) setStatus(statusEl, 'invalid', message); else setStatus(statusEl, 'idle', 'Escribe un timestamp para convertirlo.');
    }

    function convertInput({ silent = true } = {}) {
      const parsed = parseTimestamp(tsInput.value);
      if (parsed.empty) { showTimestampError(''); return false; }
      if (parsed.error) {
        showTimestampError(parsed.error);
        if (!silent) Nexus.toast('Timestamp no válido', parsed.error, 'error', 3000);
        return false;
      }
      const ms = unit === 's' ? parsed.value * 1000 : parsed.value;
      if (!Number.isFinite(ms) || Math.abs(ms) > MAX_TIME_MS) {
        const message = unit === 's' ? 'Timestamp fuera de rango: el máximo es ±8 640 000 000 000 segundos.' : 'Timestamp fuera de rango: el máximo es ±8 640 000 000 000 000 milisegundos.';
        showTimestampError(message);
        if (!silent) Nexus.toast('Timestamp fuera de rango', 'La fecha resultante queda fuera del rango representable.', 'error', 3200);
        return false;
      }
      const date = new Date(ms);
      if (Number.isNaN(date.getTime())) { showTimestampError('No se pudo interpretar el timestamp.'); return false; }
      const iso = date.toISOString();
      const week = isoWeek(date);
      const localText = `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
      const utcText = `${pad2(date.getUTCDate())}/${pad2(date.getUTCMonth() + 1)}/${date.getUTCFullYear()} ${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}:${pad2(date.getUTCSeconds())} UTC`;
      bigDate.textContent = `${formatWeekday(date)}, ${date.getDate()} ${new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(date)} ${date.getFullYear()}`;
      bigSub.textContent = `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())} · ${localText}`;

      rowsValues = {
        local: localText, utc: utcText, iso, seconds: String(Math.floor(ms / 1000)), ms: String(ms), relative: relativeText(date), week: `${week.week} de ${week.year}`,
      };
      renderRows(rowsEl, [
        ['local', 'Hora local', localText, true],
        ['utc', 'UTC', utcText, true],
        ['iso', 'ISO 8601', iso, true],
        ['seconds', 'Timestamp (s)', rowsValues.seconds, true],
        ['ms', 'Timestamp (ms)', rowsValues.ms, true],
        ['week', 'Semana ISO', rowsValues.week, false],
        ['relative', 'Relativo a ahora', rowsValues.relative, false],
      ], 'ts-copy');
      setStatus(statusEl, 'valid', `Fecha válida · ${iso}`);
      return true;
    }

    function setUnit(next) {
      if (unit === next) return;
      unit = next;
      unitBar.querySelectorAll('[data-ts-unit]').forEach((tab) => {
        const active = tab.dataset.tsUnit === next;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
      });
      const parsed = parseTimestamp(tsInput.value);
      if (parsed.value !== undefined && unit === 'ms' && Math.abs(parsed.value) < 100000000000) {
        // Si el valor parece estar en segundos, se convierte para mantener el mismo instante
        if (/^\d{9,10}$/.test(String(parsed.value))) tsInput.value = String(parsed.value * 1000);
      } else if (parsed.value !== undefined && unit === 's' && /^\d{12,13}$/.test(String(parsed.value))) {
        tsInput.value = String(Math.trunc(parsed.value / 1000));
      }
      convertInput();
    }

    function convertDate() {
      outputValues = { seconds: '', ms: '' };
      const raw = dateInput.value;
      if (!raw) {
        outSeconds.textContent = '—';
        outMs.textContent = '—';
        dateRows.innerHTML = '';
        setStatus(dateStatus, 'idle', 'Elige una fecha y hora.');
        return;
      }
      const date = new Date(raw);
      if (Number.isNaN(date.getTime())) {
        outSeconds.textContent = '—';
        outMs.textContent = '—';
        dateRows.innerHTML = '';
        setStatus(dateStatus, 'invalid', 'La fecha introducida no es válida.');
        return;
      }
      const ms = date.getTime();
      const seconds = Math.floor(ms / 1000);
      outputValues = { seconds: String(seconds), ms: String(ms) };
      outSeconds.textContent = String(seconds);
      outMs.textContent = String(ms);
      const week = isoWeek(date);
      const utcText = `${pad2(date.getUTCDate())}/${pad2(date.getUTCMonth() + 1)}/${date.getUTCFullYear()} ${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}:${pad2(date.getUTCSeconds())} UTC`;
      renderRows(dateRows, [
        ['iso', 'ISO 8601 (UTC)', date.toISOString(), true],
        ['utc', 'En UTC', utcText, true],
        ['week', 'Semana ISO', `${week.week} de ${week.year}`, false],
        ['relative', 'Relativo a ahora', relativeText(date), false],
      ], 'ts-date-copy');
      dateRows.dataset.iso = date.toISOString();
      dateRows.dataset.utc = utcText;
      dateRows.dataset.week = `${week.week} de ${week.year}`;
      dateRows.dataset.relative = relativeText(date);
      setStatus(dateStatus, 'valid', 'Fecha convertida a timestamp.');
    }

    function setNowInput() {
      const now = new Date();
      unit = 's';
      unitBar.querySelectorAll('[data-ts-unit]').forEach((tab) => {
        const active = tab.dataset.tsUnit === 's';
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
      });
      tsInput.value = String(Math.floor(now.getTime() / 1000));
      convertInput();
    }
    function setNowDate() {
      dateInput.value = localInputValue(new Date());
      convertDate();
    }

    unitBar.addEventListener('click', (event) => {
      const tab = event.target.closest('[data-ts-unit]');
      if (tab) setUnit(tab.dataset.tsUnit);
    });
    tsInput.addEventListener('input', () => convertInput());
    tsInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); convertInput({ silent: false }); }
    });
    dateInput.addEventListener('input', convertDate);
    dateInput.addEventListener('change', convertDate);

    container.addEventListener('click', (event) => {
      const preset = event.target.closest('[data-ts-preset]');
      if (preset) {
        tsInput.value = preset.dataset.tsPreset;
        convertInput();
        tsInput.focus();
        return;
      }
      const action = event.target.closest('[data-ts]');
      if (action) {
        const name = action.dataset.ts;
        if (name === 'now-input') { setNowInput(); tsInput.focus(); }
        else if (name === 'clear-input') { tsInput.value = ''; convertInput(); tsInput.focus(); }
        else if (name === 'now-date') { setNowDate(); dateInput.focus(); }
        return;
      }
      const copyTs = event.target.closest('[data-ts-copy]');
      if (copyTs) {
        const value = rowsValues[copyTs.dataset.tsCopy];
        if (value) Nexus.copy(value, 'Valor');
        return;
      }
      const copyOut = event.target.closest('[data-ts-copy-output]');
      if (copyOut) {
        const value = outputValues[copyOut.dataset.tsCopyOutput];
        if (!value) { Nexus.toast('Nada que copiar', 'Elige una fecha válida primero.', 'warning', 2000); return; }
        Nexus.copy(value, copyOut.dataset.tsCopyOutput === 'seconds' ? 'Timestamp en segundos' : 'Timestamp en milisegundos');
        return;
      }
      const copyDate = event.target.closest('[data-ts-date-copy]');
      if (copyDate) {
        const key = copyDate.dataset.tsDateCopy;
        const map = { iso: dateRows.dataset.iso, utc: dateRows.dataset.utc, week: dateRows.dataset.week, relative: dateRows.dataset.relative };
        if (map[key]) Nexus.copy(map[key], 'Valor');
      }
    });

    tsInput.value = String(nowSeconds);
    dateInput.value = localInputValue(now);
    convertInput();
    convertDate();
    Nexus.icons.refresh();
  }

  Nexus.toolbox.register({ id: 'timestamp', mount });
})(window.Nexus);
