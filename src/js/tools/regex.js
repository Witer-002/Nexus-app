/* ============================================================
   Herramienta · Probador de expresiones regulares
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { escapeHtml } = Nexus.utils;

  const FLAGS = [
    { id: 'g', label: 'g', title: 'Global: busca todas las coincidencias, no solo la primera.' },
    { id: 'i', label: 'i', title: 'Ignorar mayúsculas y minúsculas.' },
    { id: 'm', label: 'm', title: 'Multilínea: ^ y $ coinciden al inicio y final de cada línea.' },
    { id: 's', label: 's', title: 'Punto coincide también con saltos de línea.' },
    { id: 'u', label: 'u', title: 'Modo Unicode: trata la entrada como secuencia de puntos de código.' },
  ];
  const MAX_MATCHES = 500;
  const MAX_HIGHLIGHT = 20000;

  function mount(container) {
    container.innerHTML = `
      <div class="tool-stack">
        <section class="tool-panel">
          <div class="tool-panel-head">
            <div>
              <h3 class="tool-panel-title"><i data-lucide="regex"></i>Patrón y opciones</h3>
              <p class="tool-panel-sub">Escribe la expresión regular sin las barras <code>/…/</code>. Las banderas se activan a la derecha.</p>
            </div>
            <div class="tool-actions">
              <button class="btn btn-ghost btn-sm" type="button" data-rx="sample"><i data-lucide="sparkles"></i>Ejemplo</button>
              <button class="btn btn-ghost btn-sm" type="button" data-rx="clear"><i data-lucide="eraser"></i>Limpiar</button>
            </div>
          </div>
          <div class="regex-pattern-row">
            <div class="input-icon" style="flex:1">
              <span class="mono" style="position:absolute;left:12px;color:var(--dim);pointer-events:none">/</span>
              <input class="input input-mono" id="rxPattern" type="text" spellcheck="false" autocomplete="off" placeholder="[a-z]+@[a-z]+\\.[a-z]{2,}" aria-label="Patrón de expresión regular" style="padding-left:26px" data-autofocus>
            </div>
            <div class="regex-flags" role="group" aria-label="Banderas de la expresión regular">
              ${FLAGS.map((flag) => `<label class="regex-flag" title="${escapeHtml(flag.title)}"><input type="checkbox" data-flag="${flag.id}"${flag.id === 'g' ? ' checked' : ''}><span>${flag.label}</span></label>`).join('')}
            </div>
          </div>
          <div class="json-status" id="rxStatus" role="status" aria-live="polite" style="margin-top:10px"><i data-lucide="circle-dashed"></i><span>Escribe un patrón para empezar.</span></div>

          <div class="field" style="margin-top:14px">
            <label class="field-label" for="rxText">Texto de prueba</label>
            <textarea class="textarea input-mono" id="rxText" style="min-height:150px" spellcheck="false" autocomplete="off" placeholder="Pega aquí el texto sobre el que quieres probar la expresión…"></textarea>
          </div>
        </section>

        <div class="tool-layout cols-2">
          <section class="tool-panel">
            <div class="tool-panel-head">
              <div>
                <h3 class="tool-panel-title"><i data-lucide="list-checks"></i>Coincidencias <span class="tool-group-count" id="rxCount">0</span></h3>
                <p class="tool-panel-sub">Vista resaltada y detalle de cada coincidencia y sus grupos de captura.</p>
              </div>
              <button class="btn btn-soft btn-sm" type="button" data-rx="copy-matches" id="rxCopyMatches" disabled><i data-lucide="copy"></i>Copiar lista</button>
            </div>
            <div class="regex-highlight is-empty" id="rxHighlight" aria-label="Texto con coincidencias resaltadas">Las coincidencias se resaltarán aquí.</div>
            <div class="regex-matches" id="rxMatches" style="margin-top:10px"></div>
          </section>

          <section class="tool-panel">
            <div class="tool-panel-head">
              <div>
                <h3 class="tool-panel-title"><i data-lucide="replace"></i>Reemplazar</h3>
                <p class="tool-panel-sub">Usa <code>$1</code>, <code>$2</code>… para grupos y <code>$&amp;</code> para la coincidencia completa.</p>
              </div>
            </div>
            <div class="field">
              <label class="field-label" for="rxReplace">Texto de reemplazo</label>
              <input class="input input-mono" id="rxReplace" type="text" spellcheck="false" autocomplete="off" placeholder="$1 — reemplazo" aria-label="Texto de reemplazo">
            </div>
            <div class="tool-output-label" style="margin-top:12px"><span><i data-lucide="file-text" style="vertical-align:-2px"></i> Resultado</span></div>
            <pre class="tool-output is-empty" id="rxReplaceOut" style="min-height:120px;max-height:240px" tabindex="0" aria-label="Resultado del reemplazo">El texto reemplazado aparecerá aquí.</pre>
            <div class="tool-actions" style="margin-top:11px">
              <button class="btn btn-soft btn-sm" type="button" data-rx="copy-replaced" id="rxCopyReplaced" disabled><i data-lucide="copy"></i>Copiar resultado</button>
              <button class="btn btn-ghost btn-sm" type="button" data-rx="use-replaced" id="rxUseReplaced" disabled title="Reemplaza el texto de prueba por el resultado"><i data-lucide="corner-down-left"></i>Usar como texto</button>
            </div>
          </section>
        </div>
      </div>`;

    const patternInput = container.querySelector('#rxPattern');
    const textInput = container.querySelector('#rxText');
    const replaceInput = container.querySelector('#rxReplace');
    const statusEl = container.querySelector('#rxStatus');
    const highlightEl = container.querySelector('#rxHighlight');
    const matchesEl = container.querySelector('#rxMatches');
    const countEl = container.querySelector('#rxCount');
    const replaceOut = container.querySelector('#rxReplaceOut');
    const copyMatchesBtn = container.querySelector('#rxCopyMatches');
    const copyReplacedBtn = container.querySelector('#rxCopyReplaced');
    const useReplacedBtn = container.querySelector('#rxUseReplaced');
    let currentMatches = [];
    let currentReplaced = '';
    let currentHasReplaced = false;
    let timer = null;

    function getFlags() {
      return Array.from(container.querySelectorAll('[data-flag]:checked')).map((input) => input.dataset.flag).join('');
    }
    function setStatus(kind, text) {
      statusEl.classList.remove('is-valid', 'is-invalid');
      if (kind === 'valid') statusEl.classList.add('is-valid');
      if (kind === 'invalid') statusEl.classList.add('is-invalid');
      const icon = kind === 'invalid' ? 'circle-x' : kind === 'valid' ? 'circle-check' : 'circle-dashed';
      statusEl.innerHTML = `<i data-lucide="${icon}"></i><span>${escapeHtml(text)}</span>`;
      Nexus.icons.refresh(statusEl);
    }
    function setEmptyState(message) {
      currentMatches = [];
      currentHasReplaced = false;
      currentReplaced = '';
      countEl.textContent = '0';
      highlightEl.classList.add('is-empty');
      highlightEl.textContent = message || 'Las coincidencias se resaltarán aquí.';
      matchesEl.innerHTML = '';
      copyMatchesBtn.disabled = true;
      copyReplacedBtn.disabled = true;
      useReplacedBtn.disabled = true;
      replaceOut.textContent = 'El texto reemplazado aparecerá aquí.';
      replaceOut.classList.add('is-empty');
    }

    function renderHighlight(text, matches) {
      const limited = text.length > MAX_HIGHLIGHT;
      const source = limited ? text.slice(0, MAX_HIGHLIGHT) : text;
      const parts = [];
      let cursor = 0;
      matches.forEach((match) => {
        if (match.match.length === 0) return;
        if (match.index >= source.length) return;
        const start = Math.max(cursor, match.index);
        const end = Math.min(source.length, match.index + match.match.length);
        if (end <= start) return;
        if (start > cursor) parts.push(escapeHtml(source.slice(cursor, start)));
        parts.push(`<mark>${escapeHtml(source.slice(start, end))}</mark>`);
        cursor = end;
      });
      if (cursor < source.length) parts.push(escapeHtml(source.slice(cursor)));
      highlightEl.classList.remove('is-empty');
      highlightEl.innerHTML = parts.join('') + (limited ? '<span class="rx-empty"> … (vista recortada a 20 000 caracteres)</span>' : '');
    }

    function renderMatches(matches) {
      if (!matches.length) {
        matchesEl.innerHTML = '<p class="rx-empty">Ninguna coincidencia con el patrón y las banderas actuales.</p>';
        return;
      }
      matchesEl.innerHTML = matches.map((match, index) => {
        const body = match.match.length ? escapeHtml(match.match) : '<span class="rx-empty">(coincidencia vacía)</span>';
        const groups = match.groups.map((group, gi) => `<span>Grupo ${gi + 1}: <strong>${group === undefined ? 'sin captura' : escapeHtml(group === '' ? '(vacío)' : group)}</strong></span>`).join('');
        return `
          <div class="regex-match">
            <span class="regex-match-index">${index + 1}</span>
            <div class="regex-match-body">
              <div>${body}</div>
              <div class="regex-match-groups"><span>Posición ${match.index}</span>${groups}</div>
            </div>
          </div>`;
      }).join('');
    }

    function evaluate() {
      const pattern = patternInput.value;
      const text = textInput.value;
      const flags = getFlags();
      if (!pattern) {
        setStatus('idle', 'Escribe un patrón para empezar.');
        setEmptyState();
        return;
      }
      let flagsForScan = flags.includes('g') ? flags : flags + 'g';
      let scanner;
      let replacer;
      try {
        scanner = new RegExp(pattern, flagsForScan);
        replacer = new RegExp(pattern, flags);
      } catch (error) {
        setStatus('invalid', `Expresión regular no válida: ${error.message}`);
        setEmptyState('Corrige el patrón para ver las coincidencias.');
        return;
      }
      if (!text) {
        setStatus('idle', 'Escribe o pega un texto de prueba para ver las coincidencias.');
        setEmptyState();
        return;
      }

      const all = [];
      let truncated = false;
      let match;
      let guard = 0;
      while ((match = scanner.exec(text)) !== null) {
        all.push({ match: match[0], index: match.index, groups: match.slice(1) });
        if (all.length >= MAX_MATCHES) { truncated = true; break; }
        if (match[0] === '') {
          scanner.lastIndex += 1;
          if (scanner.lastIndex > text.length) break;
        }
        guard += 1;
        if (guard > MAX_MATCHES * 4) { truncated = true; break; }
      }
      const matches = flags.includes('g') ? all : all.slice(0, 1);
      currentMatches = matches;
      countEl.textContent = String(matches.length) + (truncated ? '+' : '');
      if (matches.length) {
        renderHighlight(text, matches);
        renderMatches(matches);
        copyMatchesBtn.disabled = false;
        const noun = matches.length === 1 ? 'coincidencia encontrada' : 'coincidencias encontradas';
        setStatus('valid', `${matches.length}${truncated ? '+' : ''} ${noun}${truncated ? ' (se muestran las primeras 500)' : ''}.`);
      } else {
        highlightEl.classList.remove('is-empty');
        highlightEl.textContent = text.length > MAX_HIGHLIGHT ? text.slice(0, MAX_HIGHLIGHT) : text;
        renderMatches(matches);
        copyMatchesBtn.disabled = true;
        setStatus('idle', 'Sin coincidencias.');
      }

      try {
        const replaced = text.replace(replacer, replaceInput.value);
        currentReplaced = replaced;
        currentHasReplaced = true;
        replaceOut.textContent = replaced;
        replaceOut.classList.toggle('is-empty', replaced.length === 0);
        copyReplacedBtn.disabled = replaced.length === 0;
        useReplacedBtn.disabled = false;
      } catch (error) {
        currentReplaced = '';
        currentHasReplaced = false;
        replaceOut.textContent = `No se pudo aplicar el reemplazo: ${error.message}`;
        replaceOut.classList.add('is-empty');
        copyReplacedBtn.disabled = true;
        useReplacedBtn.disabled = true;
      }
    }

    function schedule() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { timer = null; evaluate(); }, 80);
    }

    container.addEventListener('input', (event) => {
      if (event.target.matches('#rxPattern, #rxText, #rxReplace, [data-flag]')) schedule();
    });
    container.addEventListener('change', (event) => {
      if (event.target.matches('[data-flag]')) schedule();
    });

    container.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-rx]');
      if (!btn) return;
      const action = btn.dataset.rx;
      if (action === 'sample') {
        patternInput.value = '([\\w.+-]+)@([\\w-]+\\.[\\w.]+)';
        textInput.value = 'Contacto: ana.garcia@ejemplo.com y soporte@nexus.local\nFacturación: billing@empresa.es\nSin correo: usuario sin dominio';
        replaceInput.value = '$1 [en] $2';
        const flagBoxes = container.querySelectorAll('[data-flag]');
        flagBoxes.forEach((input) => { input.checked = input.dataset.flag === 'g'; });
        evaluate();
        patternInput.focus();
      } else if (action === 'clear') {
        patternInput.value = '';
        textInput.value = '';
        replaceInput.value = '';
        evaluate();
        patternInput.focus();
      } else if (action === 'copy-matches') {
        if (!currentMatches.length) { Nexus.toast('Nada que copiar', 'No hay coincidencias para copiar.', 'warning', 2000); return; }
        Nexus.copy(currentMatches.map((m) => m.match).join('\n'), 'Coincidencias');
      } else if (action === 'copy-replaced') {
        if (!currentHasReplaced) return;
        Nexus.copy(currentReplaced, 'Texto reemplazado');
      } else if (action === 'use-replaced') {
        if (!currentHasReplaced) return;
        textInput.value = currentReplaced;
        evaluate();
        Nexus.toast('Texto actualizado', 'El resultado del reemplazo se usó como texto de prueba.', 'info', 2200);
        textInput.focus();
      }
    });

    evaluate();
    Nexus.icons.refresh();

    return () => { if (timer) clearTimeout(timer); };
  }

  Nexus.toolbox.register({ id: 'regex', mount });
})(window.Nexus);
