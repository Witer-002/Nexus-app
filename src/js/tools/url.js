/* ============================================================
   Herramienta · Codificador / decodificador de URL
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { escapeHtml, debounce } = Nexus.utils;

  function mount(container) {
    container.innerHTML = `
      <div class="tool-stack">
        <div class="tool-panel" style="padding:14px 16px">
          <div class="tool-actions tool-actions-between">
            <div class="tool-tabs" role="tablist" aria-label="Modo de conversión">
              <button class="tool-tab is-active" type="button" role="tab" aria-selected="true" data-url-mode="encode"><i data-lucide="lock"></i> Codificar</button>
              <button class="tool-tab" type="button" role="tab" aria-selected="false" data-url-mode="decode"><i data-lucide="unlock"></i> Decodificar</button>
            </div>
            <div class="tool-actions">
              <label class="tool-check" title="Trata la entrada como una URL completa y conserva caracteres estructurales como : / ? & = #"><input type="checkbox" id="urlFull"><span>URI completa</span></label>
            </div>
          </div>
        </div>

        <div class="tool-layout cols-2">
          <section class="tool-panel">
            <div class="tool-panel-head">
              <div>
                <h3 class="tool-panel-title"><i data-lucide="file-text"></i><span id="urlInputTitle">Texto original</span></h3>
                <p class="tool-panel-sub" id="urlInputSub">Se codifican todos los caracteres especiales, incluidos espacios, acentos y símbolos.</p>
              </div>
            </div>
            <label class="sr-only" for="urlInput">Texto de entrada</label>
            <textarea class="textarea textarea-mono" id="urlInput" style="min-height:230px" spellcheck="false" autocomplete="off" placeholder="Escribe aquí el texto o la URL…" data-autofocus></textarea>
            <div class="tool-actions" style="margin-top:11px">
              <button class="btn btn-ghost btn-sm" type="button" data-url="sample"><i data-lucide="sparkles"></i>Ejemplo</button>
              <button class="btn btn-ghost btn-sm" type="button" data-url="clear"><i data-lucide="eraser"></i>Limpiar</button>
              <span class="spacer"></span>
              <button class="btn btn-ghost btn-sm" type="button" data-url="swap" title="Usar el resultado como entrada e invertir la operación"><i data-lucide="arrow-left-right"></i>Invertir</button>
            </div>
          </section>

          <section class="tool-panel">
            <div class="tool-panel-head">
              <div>
                <h3 class="tool-panel-title"><i data-lucide="link"></i><span id="urlOutputTitle">Resultado codificado</span></h3>
                <p class="tool-panel-sub" id="urlOutputSub">El resultado se actualiza automáticamente.</p>
              </div>
              <button class="btn btn-soft btn-sm" type="button" data-url="copy" id="urlCopyBtn" disabled><i data-lucide="copy"></i>Copiar</button>
            </div>
            <pre class="tool-output" id="urlOutput" style="min-height:230px" tabindex="0" aria-label="Resultado">El resultado aparecerá aquí.</pre>
            <div class="tool-badge-row" style="margin-top:11px">
              <span class="tool-badge is-muted" id="urlInLen">Entrada: 0 caracteres</span>
              <span class="tool-badge" id="urlOutLen">Salida: 0 caracteres</span>
              <span class="tool-badge is-muted" id="urlModeBadge">encodeURIComponent</span>
            </div>
            <div class="json-status" id="urlStatus" role="status" aria-live="polite" style="margin-top:6px"></div>
          </section>
        </div>

        <div class="tool-note"><i data-lucide="info"></i><span><strong>Componente</strong> (por defecto) codifica también <code>/ ? : & = #</code>, ideal para valores de parámetros. <strong>URI completa</strong> conserva esos caracteres estructurales. Al decodificar no se sustituye <code>+</code> por espacio.</span></div>
      </div>`;

    const input = container.querySelector('#urlInput');
    const output = container.querySelector('#urlOutput');
    const full = container.querySelector('#urlFull');
    const copyBtn = container.querySelector('#urlCopyBtn');
    const statusEl = container.querySelector('#urlStatus');
    const inputTitle = container.querySelector('#urlInputTitle');
    const outputTitle = container.querySelector('#urlOutputTitle');
    const inputSub = container.querySelector('#urlInputSub');
    const outputSub = container.querySelector('#urlOutputSub');
    const inLen = container.querySelector('#urlInLen');
    const outLen = container.querySelector('#urlOutLen');
    const modeBadge = container.querySelector('#urlModeBadge');
    let mode = 'encode';
    let result = '';
    let hasError = false;

    function setStatus(kind, text) {
      statusEl.classList.remove('is-valid', 'is-invalid');
      if (kind === 'valid') statusEl.classList.add('is-valid');
      if (kind === 'invalid') statusEl.classList.add('is-invalid');
      statusEl.innerHTML = text ? `<i data-lucide="${kind === 'invalid' ? 'circle-x' : 'circle-check'}"></i><span>${escapeHtml(text)}</span>` : '';
      Nexus.icons.refresh(statusEl);
    }

    function paintMode() {
      container.querySelectorAll('[data-url-mode]').forEach((tab) => {
        const active = tab.dataset.urlMode === mode;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
      });
      inputTitle.textContent = mode === 'encode' ? 'Texto original' : 'Texto codificado';
      outputTitle.textContent = mode === 'encode' ? 'Resultado codificado' : 'Texto decodificado';
      inputSub.textContent = mode === 'encode'
        ? 'Escribe el texto que quieres incluir en una URL.'
        : 'Pega el texto con escapes porcentuales (%20, %C3%A9…) para recuperar el original.';
      outputSub.textContent = mode === 'encode' ? 'Listo para usar en una URL o parámetro.' : 'Texto original legible.';
      input.placeholder = mode === 'encode' ? 'p. ej. buscar herramientas locales' : 'p. ej. buscar%20herramientas%20locales';
      modeBadge.textContent = (mode === 'encode' ? 'encode' : 'decode') + (full.checked ? 'URI' : 'URIComponent');
    }

    function paintEmpty() {
      result = '';
      hasError = false;
      output.textContent = 'El resultado aparecerá aquí.';
      output.classList.add('is-empty');
      copyBtn.disabled = true;
      outLen.textContent = 'Salida: 0 caracteres';
      setStatus('idle', '');
    }

    function run({ silent = true } = {}) {
      const raw = input.value;
      inLen.textContent = `Entrada: ${new Intl.NumberFormat('es-ES').format(raw.length)} caracteres`;
      if (!raw.trim()) {
        paintEmpty();
        return false;
      }
      try {
        let value;
        if (mode === 'encode') {
          value = full.checked ? encodeURI(raw) : encodeURIComponent(raw);
        } else {
          value = full.checked ? decodeURI(raw) : decodeURIComponent(raw);
        }
        if (!value) throw new Error('No se pudo obtener ningún resultado con esa entrada.');
        result = value;
        hasError = false;
        output.textContent = value;
        output.classList.remove('is-empty');
        copyBtn.disabled = false;
        outLen.textContent = `Salida: ${new Intl.NumberFormat('es-ES').format(value.length)} caracteres`;
        setStatus('valid', mode === 'encode' ? 'Texto codificado correctamente.' : 'Texto decodificado correctamente.');
        return true;
      } catch (error) {
        result = '';
        hasError = true;
        output.textContent = 'No se pudo completar la conversión.';
        output.classList.add('is-empty');
        copyBtn.disabled = true;
        outLen.textContent = 'Salida: —';
        const message = mode === 'decode'
          ? 'La secuencia de escape no es válida: hay un «%» incompleto o incorrecto (por ejemplo, %ZZ o %2).'
          : 'El texto contiene caracteres que no se pueden codificar (por ejemplo, un sustituto Unicode aislado).';
        setStatus('invalid', message);
        if (!silent) Nexus.toast('Conversión no válida', message, 'error', 3600);
        return false;
      }
    }

    const debouncedRun = debounce(() => run(), 110);
    input.addEventListener('input', debouncedRun);

    container.addEventListener('click', (event) => {
      const modeBtn = event.target.closest('[data-url-mode]');
      if (modeBtn) {
        if (mode === modeBtn.dataset.urlMode) return;
        mode = modeBtn.dataset.urlMode;
        paintMode();
        run();
        return;
      }
      const btn = event.target.closest('[data-url]');
      if (!btn) return;
      const action = btn.dataset.url;
      if (action === 'copy') {
        if (!result || hasError) { Nexus.toast('Nada que copiar', 'Primero genera un resultado válido.', 'warning', 2000); return; }
        Nexus.copy(result, mode === 'encode' ? 'Texto codificado' : 'Texto decodificado');
      } else if (action === 'clear') {
        input.value = '';
        input.focus();
        run();
      } else if (action === 'sample') {
        if (mode === 'encode') input.value = full.checked ? 'https://ejemplo.com/buscar?q=herramientas locales&ciudad=Málaga#inicio' : 'herramientas locales & símbolos #1';
        else input.value = full.checked ? 'https://ejemplo.com/buscar?q=herramientas%20locales&ciudad=M%C3%A1laga#inicio' : 'herramientas%20locales%20%26%20s%C3%ADmbolos%20%231';
        run();
        input.focus();
      } else if (action === 'swap') {
        if (result && !hasError) {
          mode = mode === 'encode' ? 'decode' : 'encode';
          paintMode();
          input.value = result;
        }
        run();
        input.focus();
      }
    });

    full.addEventListener('change', () => { paintMode(); run(); });
    paintMode();
    paintEmpty();
    Nexus.icons.refresh();
  }

  Nexus.toolbox.register({ id: 'url', mount });
})(window.Nexus);
