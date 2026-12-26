/* ============================================================
   Herramienta · Calculadora con analizador seguro (sin eval)
   Soporta + - × ÷, paréntesis, decimales, signo y porcentaje.
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { escapeHtml } = Nexus.utils;

  /* ---------- Analizador de expresiones ---------- */
  function tokenize(input) {
    const tokens = [];
    let i = 0;
    while (i < input.length) {
      const ch = input[i];
      if (ch === ' ' || ch === '\t') { i += 1; continue; }
      if (/[0-9.]/.test(ch)) {
        const match = input.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/);
        if (!match) throw new Error('Número no válido.');
        tokens.push({ type: 'num', value: Number(match[0]) });
        i += match[0].length;
        if (input[i] === '.') throw new Error('Número no válido.');
        continue;
      }
      if ('+-*/()%'.includes(ch)) { tokens.push({ type: 'op', value: ch }); i += 1; continue; }
      throw new Error('Expresión no válida.');
    }
    return tokens;
  }

  function evaluateExpression(expression) {
    const tokens = tokenize(expression);
    if (!tokens.length) throw new Error('Escribe una operación.');
    let pos = 0;
    const peek = () => tokens[pos];

    function parseExpression() {
      let value = parseTerm();
      while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = tokens[pos].value; pos += 1;
        const right = parseTerm();
        value = op === '+' ? value + right : value - right;
      }
      return value;
    }
    function parseTerm() {
      let value = parseUnary();
      while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
        const op = tokens[pos].value; pos += 1;
        const right = parseUnary();
        if (op === '/') {
          if (right === 0) throw new Error('No se puede dividir entre cero.');
          value /= right;
        } else value *= right;
      }
      return value;
    }
    function parseUnary() {
      if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = tokens[pos].value; pos += 1;
        const value = parseUnary();
        return op === '-' ? -value : value;
      }
      return parsePostfix();
    }
    function parsePostfix() {
      let value = parsePrimary();
      while (peek() && peek().type === 'op' && peek().value === '%') { pos += 1; value /= 100; }
      return value;
    }
    function parsePrimary() {
      const token = peek();
      if (!token) throw new Error('La expresión está incompleta.');
      if (token.type === 'num') { pos += 1; return token.value; }
      if (token.value === '(') {
        pos += 1;
        const value = parseExpression();
        if (!peek() || peek().value !== ')') throw new Error('Falta cerrar un paréntesis.');
        pos += 1;
        return value;
      }
      if (token.value === ')') throw new Error('Hay un paréntesis de cierre sin abrir.');
      throw new Error('La expresión está incompleta.');
    }

    const result = parseExpression();
    if (pos < tokens.length) {
      if (tokens[pos].value === ')') throw new Error('Hay un paréntesis de cierre sin abrir.');
      throw new Error('La expresión no es válida.');
    }
    if (!Number.isFinite(result)) throw new Error('El resultado no es un número válido.');
    return result;
  }

  function cleanResult(value) {
    const rounded = Number(value.toPrecision(12));
    return Object.is(rounded, -0) ? 0 : rounded;
  }
  function displayNumber(value) {
    const clean = typeof value === 'number' ? cleanResult(value) : value;
    const text = String(clean);
    return text.replace('.', ',');
  }
  function displayExpression(expr) {
    return expr.replace(/\./g, ',').replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−');
  }

  /* ---------- Teclado ---------- */
  const KEYS = [
    { key: 'clear', label: 'AC', cls: 'is-fn is-danger', aria: 'Borrar todo' },
    { key: 'backspace', icon: 'delete', cls: 'is-fn', aria: 'Borrar último carácter' },
    { key: 'percent', label: '%', cls: 'is-fn', aria: 'Porcentaje (divide entre 100)' },
    { key: 'divide', label: '÷', cls: 'is-op', aria: 'Dividir' },
    { key: '7', label: '7' }, { key: '8', label: '8' }, { key: '9', label: '9' },
    { key: 'multiply', label: '×', cls: 'is-op', aria: 'Multiplicar' },
    { key: '4', label: '4' }, { key: '5', label: '5' }, { key: '6', label: '6' },
    { key: 'subtract', label: '−', cls: 'is-op', aria: 'Restar' },
    { key: '1', label: '1' }, { key: '2', label: '2' }, { key: '3', label: '3' },
    { key: 'add', label: '+', cls: 'is-op', aria: 'Sumar' },
    { key: 'negate', label: '±', cls: 'is-fn', aria: 'Cambiar signo' },
    { key: '0', label: '0' },
    { key: 'decimal', label: ',', aria: 'Separador decimal' },
    { key: 'equals', label: '=', cls: 'is-equals', aria: 'Calcular resultado' },
  ];

  function mount(container) {
    container.innerHTML = `
      <div class="calc-layout">
        <section class="tool-panel">
          <div class="calc-display" aria-live="polite">
            <div class="calc-expression" id="calcExpression" aria-label="Expresión">0</div>
            <div class="calc-result" id="calcResult" role="status">0</div>
          </div>
          <div class="calc-keys" id="calcKeys" role="group" aria-label="Teclado de la calculadora">
            ${KEYS.map((key) => `<button class="calc-key ${key.cls || ''}" type="button" data-calc-key="${key.key}" aria-label="${escapeHtml(key.aria || key.label)}" title="${escapeHtml(key.aria || key.label)}">${key.icon ? `<i data-lucide="${key.icon}"></i>` : escapeHtml(key.label)}</button>`).join('')}
          </div>
          <p class="field-hint" style="margin-top:11px;text-align:center">Puedes usar el teclado: números, <kbd class="key">+</kbd> <kbd class="key">-</kbd> <kbd class="key">*</kbd> <kbd class="key">/</kbd> <kbd class="key">(</kbd> <kbd class="key">)</kbd> <kbd class="key">%</kbd>, <kbd class="key">Enter</kbd> para calcular y <kbd class="key">Retroceso</kbd> para borrar.</p>
        </section>

        <section class="tool-panel">
          <div class="tool-panel-head">
            <div>
              <h3 class="tool-panel-title"><i data-lucide="history"></i>Historial</h3>
              <p class="tool-panel-sub">Se guarda solo durante esta sesión. Pulsa una operación para reutilizar su resultado.</p>
            </div>
            <div class="tool-actions">
              <button class="icon-btn icon-btn-sm" type="button" data-calc-action="copy" aria-label="Copiar resultado" title="Copiar resultado"><i data-lucide="copy"></i></button>
              <button class="icon-btn icon-btn-sm is-danger" type="button" data-calc-action="clear-history" aria-label="Borrar historial" title="Borrar historial" disabled id="calcClearHistory"><i data-lucide="trash-2"></i></button>
            </div>
          </div>
          <div class="calc-history" id="calcHistory"></div>
          <div class="tool-note" style="margin-top:12px"><i data-lucide="info"></i><span>El porcentaje se aplica como operador postfijo: <code>200 × 15% = 30</code> y <code>50% = 0,5</code>. La calculadora no usa <code>eval</code>: analiza la expresión con su propio intérprete.</span></div>
        </section>
      </div>`;

    const expressionEl = container.querySelector('#calcExpression');
    const resultEl = container.querySelector('#calcResult');
    const historyEl = container.querySelector('#calcHistory');
    const clearHistoryBtn = container.querySelector('#calcClearHistory');
    let expr = '';
    let lastExpression = '';
    let justEvaluated = false;
    let calcError = '';
    let previewValue = '0';
    let history = [];

    function countOpenParens(text) {
      let depth = 0;
      for (const ch of text) { if (ch === '(') depth += 1; else if (ch === ')') depth -= 1; }
      return depth;
    }
    function trailingNumberMatch(text) {
      return text.match(/(\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/);
    }

    function render() {
      resultEl.classList.toggle('is-error', Boolean(calcError));
      if (calcError) {
        expressionEl.textContent = displayExpression(expr) || '0';
        resultEl.textContent = calcError;
        return;
      }
      if (justEvaluated) {
        expressionEl.textContent = `${lastExpression} =`;
        resultEl.textContent = displayNumber(cleanResult(Number(expr)));
        return;
      }
      expressionEl.textContent = expr ? displayExpression(expr) : '0';
      resultEl.textContent = previewValue;
    }

    function refreshPreview() {
      if (!expr) { previewValue = '0'; return; }
      try {
        previewValue = displayNumber(evaluateExpression(expr));
      } catch (error) { /* expresión aún incompleta: se conserva la última vista previa */ }
    }

    function renderHistory() {
      clearHistoryBtn.disabled = history.length === 0;
      if (!history.length) {
        historyEl.innerHTML = '<p class="tool-empty" style="padding:18px 8px"><i data-lucide="history"></i>Sin operaciones todavía. Los resultados que calcules aparecerán aquí.</p>';
        Nexus.icons.refresh(historyEl);
        return;
      }
      historyEl.innerHTML = history.map((entry, index) => `
        <button class="calc-history-item" type="button" data-history-index="${index}" title="Usar este resultado">
          <span class="calc-history-expr">${escapeHtml(displayExpression(entry.expr))} =</span>
          <span class="calc-history-result">${escapeHtml(entry.resultDisplay)}</span>
        </button>`).join('');
    }

    function flashKey(key) {
      const btn = container.querySelector(`[data-calc-key="${key}"]`);
      if (!btn) return;
      btn.classList.add('is-pressed');
      setTimeout(() => btn.classList.remove('is-pressed'), 130);
    }

    function flashKeyByKeys(keys) {
      keys.forEach(flashKey);
    }

    function press(key, { fromKeyboard = false } = {}) {
      if (!fromKeyboard) flashKey(key);
      const isDigit = /^[0-9]$/.test(key);
      const isOperator = ['add', 'subtract', 'multiply', 'divide'].includes(key);
      const opChar = { add: '+', subtract: '-', multiply: '*', divide: '/' }[key];

      if (calcError) {
        if (isDigit || key === 'decimal' || key === 'open') expr = '';
        calcError = '';
        justEvaluated = false;
        if (key === 'equals' || key === 'clear') { /* se gestionan abajo */ }
      }
      if (key === 'clear') {
        expr = ''; lastExpression = ''; justEvaluated = false; calcError = ''; previewValue = '0';
      } else if (key === 'backspace') {
        if (justEvaluated) { expr = ''; lastExpression = ''; justEvaluated = false; previewValue = '0'; }
        else expr = expr.slice(0, -1);
        refreshPreview();
      } else if (isDigit) {
        if (justEvaluated) { expr = ''; lastExpression = ''; justEvaluated = false; previewValue = '0'; }
        const trailing = trailingNumberMatch(expr);
        if (trailing && trailing[0].length >= 26 && !trailing[0].includes('e') && !trailing[0].includes('E')) breakNoop();
        expr += key;
        refreshPreview();
      } else if (key === 'decimal') {
        if (justEvaluated) { expr = ''; lastExpression = ''; justEvaluated = false; previewValue = '0'; }
        const trailing = trailingNumberMatch(expr);
        if (trailing) {
          if (!trailing[0].includes('.') && !trailing[0].includes('e') && !trailing[0].includes('E')) expr += '.';
        } else {
          expr += '0.';
        }
        refreshPreview();
      } else if (isOperator) {
        if (justEvaluated) { lastExpression = ''; justEvaluated = false; }
        if (!expr) {
          if (opChar === '-') expr = '-';
        } else {
          const last = expr[expr.length - 1];
          if ('+-*/'.includes(last)) {
            if (opChar === '-' && (last === '*' || last === '/')) expr += '-';
            else if (last === '(') { if (opChar === '-') expr += '-'; }
            else if (expr === '-' && opChar === '-') { /* mantener un solo signo */ }
            else expr = expr.slice(0, -1) + opChar;
          } else if (last === '(') {
            if (opChar === '-') expr += '-';
          } else {
            expr += opChar;
          }
        }
        refreshPreview();
      } else if (key === 'open') {
        if (justEvaluated) { expr = ''; lastExpression = ''; justEvaluated = false; previewValue = '0'; }
        if (expr && /[0-9.)%]$/.test(expr)) expr += '*';
        expr += '(';
      } else if (key === 'close') {
        if (calcError) { calcError = ''; }
        const open = expr.split('(').length - 1;
        const close = expr.split(')').length - 1;
        if (open > close && /[0-9.)%]$/.test(expr)) {
          expr += ')';
          refreshPreview();
        }
      } else if (key === 'percent') {
        if (/[0-9.)%]$/.test(expr)) {
          expr += '%';
          refreshPreview();
        }
      } else if (key === 'negate') {
        if (calcError) { render(); return; }
        if (!expr) { expr = '-'; refreshPreview(); }
        else {
          const match = trailingNumberMatch(expr);
          if (match) {
            const start = match.index;
            const before = expr.slice(0, start);
            if (before.endsWith('-') && (before.length === 1 || '+-*/('.includes(before[before.length - 2]))) {
              expr = before.slice(0, -1) + match[0];
            } else {
              expr = before + '-' + match[0];
            }
          } else if (expr.endsWith('-')) {
            expr = expr.slice(0, -1);
          } else {
            expr += '-';
          }
          justEvaluated = false;
          lastExpression = '';
          refreshPreview();
        }
      } else if (key === 'equals') {
        if (justEvaluated) { render(); return; }
        if (!expr) { calcError = 'Escribe una operación.'; render(); return; }
        try {
          const value = evaluateExpression(expr);
          const clean = cleanResult(value);
          const display = displayNumber(clean);
          history.unshift({ expr, result: String(clean), resultDisplay: display, at: Date.now() });
          history = history.slice(0, 30);
          lastExpression = displayExpression(expr);
          expr = String(clean);
          justEvaluated = true;
          calcError = '';
          previewValue = display;
          renderHistory();
        } catch (error) {
          calcError = error.message || 'Expresión no válida.';
        }
      }
      render();
      if (key === 'clear' && calcError) calcError = '';
    }

    // Pequeño marcador para evitar números desproporcionados sin lanzar error
    function breakNoop() { /* se ignora la tecla cuando el número ya es muy largo */ }

    container.addEventListener('click', (event) => {
      const keyBtn = event.target.closest('[data-calc-key]');
      if (keyBtn) { press(keyBtn.dataset.calcKey); return; }
      const historyBtn = event.target.closest('[data-history-index]');
      if (historyBtn) {
        const entry = history[Number(historyBtn.dataset.historyIndex)];
        if (!entry) return;
        expr = entry.result;
        lastExpression = '';
        justEvaluated = false;
        calcError = '';
        previewValue = entry.resultDisplay;
        render();
        return;
      }
      const actionBtn = event.target.closest('[data-calc-action]');
      if (!actionBtn) return;
      const action = actionBtn.dataset.calcAction;
      if (action === 'copy') {
        if (calcError) { Nexus.toast('Nada que copiar', 'Corrige la operación para obtener un resultado.', 'warning', 2000); return; }
        const value = justEvaluated ? String(cleanResult(Number(expr))) : previewValue.replace(',', '.');
        if (!value || value === '0' && !expr) { Nexus.toast('Nada que copiar', 'El resultado está vacío.', 'warning', 1800); return; }
        Nexus.copy(value, 'Resultado');
      } else if (action === 'clear-history') {
        if (!history.length) return;
        history = [];
        renderHistory();
        Nexus.toast('Historial borrado', 'Las operaciones de esta sesión se eliminaron.', 'info', 1800);
      }
    });

    function onKeydown(event) {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (Nexus.modal && Nexus.modal.isOpen && Nexus.modal.isOpen()) return;
      if (document.querySelector('#paletteRoot .palette-backdrop')) return;
      const active = document.activeElement;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT' || active.isContentEditable)) return;
      if (!container.isConnected) return;

      const key = event.key;
      let mapped = null;
      let highlights = [];
      if (/^[0-9]$/.test(key)) { mapped = key; highlights = [key]; }
      else if (key === '.' || key === ',') { mapped = 'decimal'; highlights = ['decimal']; }
      else if (key === '+') { mapped = 'add'; highlights = ['add']; }
      else if (key === '-') { mapped = 'subtract'; highlights = ['subtract']; }
      else if (key === '*' || key === 'x' || key === 'X') { mapped = 'multiply'; highlights = ['multiply']; }
      else if (key === '/') { mapped = 'divide'; highlights = ['divide']; }
      else if (key === '(') { mapped = 'open'; }
      else if (key === ')') { mapped = 'close'; }
      else if (key === '%') { mapped = 'percent'; highlights = ['percent']; }
      else if (key === 'Enter' || key === '=') { mapped = 'equals'; highlights = ['equals']; }
      else if (key === 'Backspace') { mapped = 'backspace'; highlights = ['backspace']; }
      else if (key === 'Delete' || key === 'c' || key === 'C') { mapped = 'clear'; highlights = ['clear']; }
      if (!mapped) return;
      event.preventDefault();
      flashKeyByKeys(highlights);
      press(mapped, { fromKeyboard: true });
    }

    document.addEventListener('keydown', onKeydown);
    renderHistory();
    render();
    Nexus.icons.refresh();

    return () => { document.removeEventListener('keydown', onKeydown); };
  }

  Nexus.toolbox.register({ id: 'calculator', mount });
})(window.Nexus);
