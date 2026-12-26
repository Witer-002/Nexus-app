/* ============================================================
   Herramienta · Formateador y validador de JSON
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { escapeHtml, debounce } = Nexus.utils;

  const SAMPLE = '{"proyecto":"NEXUS","version":"2.0.0","modulos":["dashboard","toolbox","biblioteca","proyectos"],"local":true,"metricas":{"herramientas":14,"temas":["azul","violeta"]},"notas":null}';

  function jsonSize(text) {
    try { return new Blob([text]).size; } catch (error) { return text.length; }
  }
  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1).replace('.', ',') + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2).replace('.', ',') + ' MB';
  }
  function describeType(value) {
    if (value === null) return 'null';
    if (Array.isArray(value)) return 'array';
    if (typeof value === 'object') return 'objeto';
    if (typeof value === 'string') return 'texto';
    if (typeof value === 'number') return 'número';
    if (typeof value === 'boolean') return 'booleano';
    return typeof value;
  }
  function errorLocation(input, error) {
    const message = String(error && error.message ? error.message : '');
    let position = null;
    let line = null;
    let column = null;
    const posMatch = message.match(/position\s+(\d+)/i);
    const lineMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);
    if (posMatch) position = Number(posMatch[1]);
    if (lineMatch) { line = Number(lineMatch[1]); column = Number(lineMatch[2]); }
    if (line === null && position !== null) {
      const before = input.slice(0, position);
      const rows = before.split('\n');
      line = rows.length;
      column = rows[rows.length - 1].length + 1;
    }
    return { line, column, clean: message.replace(/\s*in JSON at position.*$/i, '').replace(/\s*\(line \d+ column \d+\)\s*$/i, '').trim() };
  }

  function mount(container) {
    container.innerHTML = `
      <div class="tool-layout cols-2">
        <section class="tool-panel">
          <div class="tool-panel-head">
            <div>
              <h3 class="tool-panel-title"><i data-lucide="braces"></i>Entrada JSON</h3>
              <p class="tool-panel-sub">Pega tu JSON o escríbelo directamente. Se valida mientras escribes.</p>
            </div>
          </div>
          <label class="sr-only" for="jsonInput">Contenido JSON</label>
          <textarea class="textarea textarea-mono json-input" id="jsonInput" spellcheck="false" autocomplete="off" placeholder='{"clave": "valor", "lista": [1, 2, 3]}' aria-describedby="jsonStatus" data-autofocus></textarea>
          <div class="tool-actions" style="margin-top:12px">
            <button class="btn btn-primary btn-sm" type="button" data-json="format"><i data-lucide="sparkles"></i>Formatear</button>
            <button class="btn btn-ghost btn-sm" type="button" data-json="minify"><i data-lucide="minimize-2"></i>Minificar</button>
            <button class="btn btn-ghost btn-sm" type="button" data-json="validate"><i data-lucide="shield-check"></i>Validar</button>
            <span class="spacer"></span>
            <button class="btn btn-ghost btn-sm" type="button" data-json="sample"><i data-lucide="file-json"></i>Ejemplo</button>
            <button class="btn btn-ghost btn-sm" type="button" data-json="clear" title="Limpiar entrada y resultado"><i data-lucide="eraser"></i>Limpiar</button>
          </div>
          <div class="json-status" id="jsonStatus" role="status" aria-live="polite"><i data-lucide="circle-dashed"></i><span>Esperando JSON…</span></div>
          <p class="field-hint" style="margin-top:8px">Atajo: <kbd class="key">Ctrl</kbd> + <kbd class="key">Enter</kbd> para formatear.</p>
        </section>

        <section class="tool-panel">
          <div class="tool-panel-head">
            <div>
              <h3 class="tool-panel-title"><i data-lucide="file-text"></i>Resultado</h3>
              <p class="tool-panel-sub">Salida formateada o minificada lista para copiar.</p>
            </div>
            <button class="btn btn-soft btn-sm" type="button" data-json="copy" id="jsonCopyBtn" disabled><i data-lucide="copy"></i>Copiar salida</button>
          </div>
          <pre class="tool-output is-empty" id="jsonOutput" tabindex="0" aria-label="Resultado JSON">El resultado aparecerá aquí.</pre>
          <div class="tool-stat-grid" style="margin-top:12px">
            <div class="tool-stat"><span class="tool-stat-label">Tipo</span><span class="tool-stat-value" id="jsonStatType">—</span></div>
            <div class="tool-stat"><span class="tool-stat-label">Caracteres</span><span class="tool-stat-value" id="jsonStatChars">—</span></div>
            <div class="tool-stat"><span class="tool-stat-label">Tamaño</span><span class="tool-stat-value" id="jsonStatSize">—</span></div>
          </div>
          <div class="tool-note" style="margin-top:12px"><i data-lucide="info"></i><span>«Formatear» usa 2 espacios de sangría. «Minificar» elimina todos los espacios innecesarios sin alterar los datos.</span></div>
        </section>
      </div>`;

    const input = container.querySelector('#jsonInput');
    const output = container.querySelector('#jsonOutput');
    const statusEl = container.querySelector('#jsonStatus');
    const copyBtn = container.querySelector('#jsonCopyBtn');
    const statType = container.querySelector('#jsonStatType');
    const statChars = container.querySelector('#jsonStatChars');
    const statSize = container.querySelector('#jsonStatSize');
    let lastResult = '';
    let lastMode = '';
    let timer = null;

    function setStatus(kind, text) {
      statusEl.classList.remove('is-valid', 'is-invalid');
      if (kind === 'valid') statusEl.classList.add('is-valid');
      if (kind === 'invalid') statusEl.classList.add('is-invalid');
      const icon = kind === 'valid' ? 'circle-check' : kind === 'invalid' ? 'circle-x' : 'circle-dashed';
      statusEl.innerHTML = `<i data-lucide="${icon}"></i><span>${escapeHtml(text)}</span>`;
      Nexus.icons.refresh(statusEl);
    }

    function resetOutput(placeholder) {
      lastResult = '';
      lastMode = '';
      output.textContent = placeholder || 'El resultado aparecerá aquí.';
      output.classList.add('is-empty');
      copyBtn.disabled = true;
      statType.textContent = '—';
      statChars.textContent = '—';
      statSize.textContent = '—';
    }

    function showOutput(text, value, mode) {
      lastResult = text;
      lastMode = mode;
      output.textContent = text;
      output.classList.remove('is-empty');
      copyBtn.disabled = false;
      statType.textContent = describeType(value);
      statChars.textContent = new Intl.NumberFormat('es-ES').format(text.length);
      statSize.textContent = formatBytes(jsonSize(text));
    }

    function parseInput() {
      const raw = input.value.trim();
      if (!raw) return { empty: true };
      try {
        return { ok: true, value: JSON.parse(raw) };
      } catch (error) {
        return { ok: false, error, loc: errorLocation(raw, error) };
      }
    }

    function describeError(parsed) {
      const loc = parsed.loc || {};
      const where = loc.line ? ` (línea ${loc.line}, columna ${loc.column})` : '';
      const detail = loc.clean || 'Revisa comillas, comas y llaves.';
      return `JSON no válido${where}: ${detail}`;
    }

    function transform(mode, { silent = false } = {}) {
      const parsed = parseInput();
      if (parsed.empty) {
        setStatus('idle', 'Escribe o pega un JSON para empezar.');
        resetOutput();
        if (!silent) Nexus.toast('Nada que procesar', 'La entrada está vacía.', 'warning', 2000);
        return false;
      }
      if (!parsed.ok) {
        setStatus('invalid', describeError(parsed));
        resetOutput('Corrige el error y vuelve a intentarlo.');
        if (!silent) Nexus.toast('JSON no válido', 'Se encontró un error de sintaxis. Revisa la línea indicada.', 'error', 3400);
        return false;
      }
      if (mode === 'validate') {
        const count = parsed.value && typeof parsed.value === 'object' ? (Array.isArray(parsed.value) ? `${parsed.value.length} elementos` : `${Object.keys(parsed.value).length} claves`) : '';
        setStatus('valid', `JSON válido${parsed.value && typeof parsed.value === 'object' ? ` · ${describeType(parsed.value)} con ${count}` : ` · ${describeType(parsed.value)}`}.`);
        showOutput(JSON.stringify(parsed.value, null, 2), parsed.value, 'format');
        if (!silent) Nexus.toast('JSON válido', 'La sintaxis es correcta.', 'success', 2000);
        return true;
      }
      const text = mode === 'minify' ? JSON.stringify(parsed.value) : JSON.stringify(parsed.value, null, 2);
      setStatus('valid', mode === 'minify' ? `JSON válido · minificado (${text.length.toLocaleString('es-ES')} caracteres).` : `JSON válido · formateado con 2 espacios.`);
      showOutput(text, parsed.value, mode);
      return true;
    }

    function liveValidate() {
      const parsed = parseInput();
      if (parsed.empty) {
        setStatus('idle', 'Escribe o pega un JSON para empezar.');
        resetOutput();
        return;
      }
      if (!parsed.ok) {
        setStatus('invalid', describeError(parsed));
        return;
      }
      const value = parsed.value;
      const detail = value && typeof value === 'object'
        ? `${describeType(value)} con ${Array.isArray(value) ? value.length + ' elementos' : Object.keys(value).length + ' claves'}`
        : describeType(value);
      setStatus('valid', `JSON válido · ${detail}.`);
    }

    const debouncedLive = debounce(liveValidate, 160);

    input.addEventListener('input', debouncedLive);

    container.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-json]');
      if (!btn) return;
      const action = btn.dataset.json;
      if (action === 'format') transform('format');
      else if (action === 'minify') transform('minify');
      else if (action === 'validate') transform('validate');
      else if (action === 'sample') {
        input.value = SAMPLE;
        transform('format', { silent: true });
        input.focus();
      } else if (action === 'clear') {
        input.value = '';
        setStatus('idle', 'Escribe o pega un JSON para empezar.');
        resetOutput();
        input.focus();
      } else if (action === 'copy') {
        if (!lastResult) { Nexus.toast('Nada que copiar', 'Genera primero un resultado.', 'warning', 2000); return; }
        Nexus.copy(lastResult, lastMode === 'minify' ? 'JSON minificado' : 'JSON formateado');
      }
    });

    input.addEventListener('keydown', (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        transform('format');
      }
    });

    setStatus('idle', 'Escribe o pega un JSON para empezar.');
    resetOutput();
    Nexus.icons.refresh();

    return () => { if (timer) clearTimeout(timer); };
  }

  Nexus.toolbox.register({ id: 'json', mount });
})(window.Nexus);
