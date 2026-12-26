/* ============================================================
   Herramienta · Codificador / decodificador Base64 (UTF-8)
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { escapeHtml, debounce } = Nexus.utils;

  function encodeBase64(text, urlSafe) {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    let out = btoa(binary);
    if (urlSafe) out = out.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    return out;
  }

  function decodeBase64(text) {
    const clean = String(text).replace(/\s+/g, '');
    if (!clean) return '';
    if (!/^[A-Za-z0-9+/_-]*={0,2}$/.test(clean)) throw new Error('El texto contiene caracteres que no pertenecen a Base64.');
    if (clean.replace(/=+$/, '').length % 4 === 1) throw new Error('La longitud del texto Base64 no es válida.');
    let normalized = clean.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
    while (normalized.length % 4 !== 0) normalized += '=';
    let binary;
    try { binary = atob(normalized); } catch (error) { throw new Error('El texto no es una cadena Base64 válida.'); }
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (error) {
      throw new Error('El contenido decodificado no es texto UTF-8 válido.');
    }
  }

  function byteLength(text, high) {
    try { return new Blob([text]).size; } catch (error) { return text.length * (high ? 2 : 1); }
  }

  function mount(container) {
    container.innerHTML = `
      <div class="tool-stack">
        <div class="tool-panel" style="padding:14px 16px">
          <div class="tool-actions tool-actions-between">
            <div class="tool-tabs" role="tablist" aria-label="Modo de conversión">
              <button class="tool-tab is-active" type="button" role="tab" aria-selected="true" data-b64-mode="encode"><i data-lucide="lock"></i> Codificar a Base64</button>
              <button class="tool-tab" type="button" role="tab" aria-selected="false" data-b64-mode="decode"><i data-lucide="unlock"></i> Decodificar</button>
            </div>
            <div class="tool-actions">
              <label class="tool-check" title="Usa el alfabeto seguro para URL (- y _) y omite el relleno ="><input type="checkbox" id="b64UrlSafe"><span>URL-safe (sin =)</span></label>
            </div>
          </div>
        </div>

        <div class="tool-layout cols-2">
          <section class="tool-panel">
            <div class="tool-panel-head">
              <div>
                <h3 class="tool-panel-title"><i data-lucide="file-text"></i><span id="b64InputTitle">Texto original</span></h3>
                <p class="tool-panel-sub" id="b64InputSub">Escribe o pega el texto que quieres codificar. Se admiten acentos, emojis y cualquier carácter UTF-8.</p>
              </div>
            </div>
            <label class="sr-only" for="b64Input">Texto de entrada</label>
            <textarea class="textarea textarea-mono" id="b64Input" style="min-height:230px" spellcheck="false" autocomplete="off" placeholder="Escribe aquí el texto…" data-autofocus></textarea>
            <div class="tool-actions" style="margin-top:11px">
              <button class="btn btn-ghost btn-sm" type="button" data-b64="sample"><i data-lucide="sparkles"></i>Ejemplo</button>
              <button class="btn btn-ghost btn-sm" type="button" data-b64="clear"><i data-lucide="eraser"></i>Limpiar</button>
              <span class="spacer"></span>
              <button class="btn btn-ghost btn-sm" type="button" data-b64="swap" id="b64SwapBtn" title="Usar el resultado como entrada e invertir la operación"><i data-lucide="arrow-left-right"></i>Invertir</button>
            </div>
          </section>

          <section class="tool-panel">
            <div class="tool-panel-head">
              <div>
                <h3 class="tool-panel-title"><i data-lucide="binary"></i><span id="b64OutputTitle">Resultado en Base64</span></h3>
                <p class="tool-panel-sub" id="b64OutputSub">El resultado se actualiza automáticamente.</p>
              </div>
              <button class="btn btn-soft btn-sm" type="button" data-b64="copy" id="b64CopyBtn" disabled><i data-lucide="copy"></i>Copiar</button>
            </div>
            <pre class="tool-output" id="b64Output" style="min-height:230px" tabindex="0" aria-label="Resultado">El resultado aparecerá aquí.</pre>
            <div class="tool-badge-row" style="margin-top:11px">
              <span class="tool-badge is-muted" id="b64InStat">Entrada: 0 B</span>
              <span class="tool-badge is-muted" id="b64OutStat">Salida: 0 B</span>
              <span class="tool-badge" id="b64CountStat">0 caracteres</span>
            </div>
            <div class="json-status" id="b64Status" role="status" aria-live="polite" style="margin-top:6px"></div>
          </section>
        </div>
      </div>`;

    const input = container.querySelector('#b64Input');
    const output = container.querySelector('#b64Output');
    const urlSafe = container.querySelector('#b64UrlSafe');
    const copyBtn = container.querySelector('#b64CopyBtn');
    const swapBtn = container.querySelector('#b64SwapBtn');
    const statusEl = container.querySelector('#b64Status');
    const inputTitle = container.querySelector('#b64InputTitle');
    const outputTitle = container.querySelector('#b64OutputTitle');
    const inputSub = container.querySelector('#b64InputSub');
    const outSub = container.querySelector('#b64OutputSub');
    const inStat = container.querySelector('#b64InStat');
    const outStat = container.querySelector('#b64OutStat');
    const countStat = container.querySelector('#b64CountStat');
    let mode = 'encode';
    let result = '';
    let hasError = false;

    function setStatus(kind, text) {
      statusEl.classList.remove('is-valid', 'is-invalid');
      if (kind === 'valid') statusEl.classList.add('is-valid');
      if (kind === 'invalid') statusEl.classList.add('is-invalid');
      statusEl.innerHTML = text ? `<i data-lucide="${kind === 'invalid' ? 'circle-x' : kind === 'valid' ? 'circle-check' : 'info'}"></i><span>${escapeHtml(text)}</span>` : '';
      Nexus.icons.refresh(statusEl);
    }

    function paintMode() {
      container.querySelectorAll('[data-b64-mode]').forEach((tab) => {
        const active = tab.dataset.b64Mode === mode;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
      });
      inputTitle.textContent = mode === 'encode' ? 'Texto original' : 'Texto en Base64';
      outputTitle.textContent = mode === 'encode' ? 'Resultado en Base64' : 'Texto decodificado';
      inputSub.textContent = mode === 'encode'
        ? 'Escribe o pega el texto que quieres codificar. Se admiten acentos, emojis y cualquier carácter UTF-8.'
        : 'Pega una cadena Base64 estándar o URL-safe. Se ignoran espacios y saltos de línea.';
      input.placeholder = mode === 'encode' ? 'Escribe aquí el texto…' : 'Pega aquí el texto en Base64…';
      urlSafe.closest('.tool-check').style.display = mode === 'encode' ? '' : 'none';
      swapBtn.title = mode === 'encode' ? 'Usar el resultado como Base64 de entrada para decodificarlo' : 'Usar el resultado como texto de entrada para codificarlo';
    }

    function paintEmpty(message) {
      result = '';
      hasError = false;
      output.textContent = message || 'El resultado aparecerá aquí.';
      output.classList.add('is-empty');
      copyBtn.disabled = true;
      countStat.textContent = '0 caracteres';
      setStatus('idle', '');
    }

    function run({ silent = true } = {}) {
      const raw = input.value;
      inStat.textContent = `Entrada: ${formatBytesShort(byteLength(raw, /[^\x00-\x7F]/.test(raw)))}`;
      if (!raw.trim()) {
        paintEmpty();
        outStat.textContent = 'Salida: 0 B';
        return false;
      }
      try {
        const value = mode === 'encode' ? encodeBase64(raw, urlSafe.checked) : decodeBase64(raw);
        if (!value) throw new Error(mode === 'decode' ? 'La cadena Base64 está vacía.' : 'No hay texto que codificar.');
        result = value;
        hasError = false;
        output.textContent = value;
        output.classList.remove('is-empty');
        copyBtn.disabled = false;
        outStat.textContent = `Salida: ${formatBytesShort(byteLength(value, /[^\x00-\x7F]/.test(value)))}`;
        countStat.textContent = `${new Intl.NumberFormat('es-ES').format(value.length)} ${value.length === 1 ? 'carácter' : 'caracteres'}`;
        setStatus('valid', mode === 'encode' ? 'Texto convertido a Base64.' : 'Base64 decodificado a texto UTF-8.');
        return true;
      } catch (error) {
        result = '';
        hasError = true;
        output.textContent = 'No se pudo completar la conversión.';
        output.classList.add('is-empty');
        copyBtn.disabled = true;
        outStat.textContent = 'Salida: —';
        countStat.textContent = '0 caracteres';
        setStatus('invalid', error.message || 'Entrada no válida.');
        if (!silent) Nexus.toast('Conversión no válida', error.message || 'Revisa el texto de entrada.', 'error', 3200);
        return false;
      }
    }

    function formatBytesShort(bytes) {
      if (bytes < 1024) return `${bytes} B`;
      return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
    }

    const debouncedRun = debounce(() => run(), 110);
    input.addEventListener('input', debouncedRun);

    container.addEventListener('click', (event) => {
      const modeBtn = event.target.closest('[data-b64-mode]');
      if (modeBtn) {
        if (mode === modeBtn.dataset.b64Mode) return;
        mode = modeBtn.dataset.b64Mode;
        paintMode();
        run();
        return;
      }
      const btn = event.target.closest('[data-b64]');
      if (!btn) return;
      const action = btn.dataset.b64;
      if (action === 'copy') {
        if (!result || hasError) { Nexus.toast('Nada que copiar', 'Primero genera un resultado válido.', 'warning', 2000); return; }
        Nexus.copy(result, mode === 'encode' ? 'Base64' : 'Texto decodificado');
      } else if (action === 'clear') {
        input.value = '';
        input.focus();
        run();
      } else if (action === 'sample') {
        if (mode === 'encode') input.value = 'NEXUS 2.0 · Sistema operativo personal ✨\nTodo se procesa en tu dispositivo, sin conexión.';
        else input.value = 'TmV4dXMgMi4wIOKAlCBTaXN0ZW1hIG9wZXJhdGl2byBwZXJzb25hbA==';
        run();
        input.focus();
      } else if (action === 'swap') {
        const hadValue = Boolean(result) && !hasError;
        if (hadValue) {
          mode = mode === 'encode' ? 'decode' : 'encode';
          paintMode();
          input.value = result;
        }
        run();
        input.focus();
      }
    });

    urlSafe.addEventListener('change', () => run());
    paintMode();
    paintEmpty();
    outStat.textContent = 'Salida: 0 B';
    Nexus.icons.refresh();
  }

  Nexus.toolbox.register({ id: 'base64', mount });
})(window.Nexus);
