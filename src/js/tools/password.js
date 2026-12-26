/* ============================================================
   Herramienta · Generador de contraseñas seguras
   Usa crypto.getRandomValues y garantiza al menos un carácter
   de cada conjunto seleccionado.
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { secureRandomInt, secureShuffle, escapeHtml } = Nexus.utils;

  const SETS = {
    lower: { label: 'Minúsculas', hint: 'a–z', chars: 'abcdefghijklmnopqrstuvwxyz' },
    upper: { label: 'Mayúsculas', hint: 'A–Z', chars: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' },
    numbers: { label: 'Números', hint: '0–9', chars: '0123456789' },
    symbols: { label: 'Símbolos', hint: '!@#$%…', chars: '!@#$%^&*()-_=+[]{};:,.?/' },
  };
  const AMBIGUOUS = new Set('0Oo1lI|`\'"');
  const MIN_LENGTH = 6;
  const MAX_LENGTH = 64;

  function strengthInfo(entropy) {
    if (entropy < 40) return { label: 'Muy débil', color: 'var(--danger)', pct: Math.max(12, entropy) };
    if (entropy < 60) return { label: 'Débil', color: 'var(--warning)', pct: 38 };
    if (entropy < 80) return { label: 'Buena', color: 'var(--accent)', pct: 62 };
    if (entropy < 100) return { label: 'Fuerte', color: 'var(--success)', pct: 82 };
    return { label: 'Muy fuerte', color: 'var(--success)', pct: 100 };
  }

  function mount(container) {
    container.innerHTML = `
      <div class="tool-layout cols-wide-left">
        <div class="tool-stack">
          <section class="tool-panel">
            <div class="tool-panel-head">
              <div>
                <h3 class="tool-panel-title"><i data-lucide="key-round"></i>Contraseña generada</h3>
                <p class="tool-panel-sub">Creada en este dispositivo con el generador criptográfico del navegador. No se guarda ni se envía a ningún sitio.</p>
              </div>
            </div>

            <div class="pw-display">
              <span class="pw-value" id="pwValue" aria-live="polite" title="Contraseña generada">—</span>
              <div class="pw-actions">
                <button class="icon-btn" type="button" id="pwCopy" aria-label="Copiar contraseña" title="Copiar contraseña"><i data-lucide="copy"></i></button>
                <button class="icon-btn" type="button" id="pwRegenerate" aria-label="Generar otra contraseña" title="Generar otra (Alt+R)"><i data-lucide="refresh-cw"></i></button>
              </div>
            </div>

            <div class="pw-meter" aria-live="polite">
              <div class="pw-meter-bar" role="progressbar" aria-label="Fortaleza de la contraseña" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="pwMeterBar"><div class="pw-meter-fill" id="pwMeterFill"></div></div>
              <div class="pw-meter-meta">
                <span>Fortaleza: <strong id="pwStrength">—</strong></span>
                <span id="pwEntropy">— bits de entropía</span>
              </div>
            </div>

            <div class="pw-output-meta">
              <span class="tool-badge is-muted" id="pwLenBadge">Longitud: 20</span>
              <span class="tool-badge is-muted" id="pwPoolBadge">Alfabeto: 0 caracteres</span>
              <span class="tool-badge" id="pwSetBadge">4 conjuntos activos</span>
            </div>

            <div class="tool-actions" style="margin-top:14px">
              <button class="btn btn-primary" type="button" id="pwGenerate"><i data-lucide="refresh-cw"></i>Generar nueva</button>
              <button class="btn btn-soft" type="button" id="pwCopyWide"><i data-lucide="copy"></i>Copiar contraseña</button>
            </div>
          </section>

          <section class="tool-panel">
            <div class="tool-panel-head">
              <div>
                <h3 class="tool-panel-title"><i data-lucide="shield-check"></i>Buenas prácticas</h3>
                <p class="tool-panel-sub">Recomendaciones rápidas para usar la contraseña de forma segura.</p>
              </div>
            </div>
            <div class="pw-options">
              <div class="tool-check-row">
                <span class="tool-badge is-success"><i data-lucide="check"></i>16+ caracteres para cuentas importantes</span>
                <span class="tool-badge is-muted">Una contraseña distinta por servicio</span>
                <span class="tool-badge is-muted">Guárdala en un gestor de contraseñas</span>
              </div>
              <div class="tool-note" style="margin-top:2px"><i data-lucide="info"></i><span>La entropía mide cuántas combinaciones posibles tiene la contraseña. Con 16 caracteres y los cuatro conjuntos se superan ampliamente los 80 bits, considerado un nivel fuerte para uso personal.</span></div>
            </div>
          </section>
        </div>

        <section class="tool-panel">
          <div class="tool-panel-head">
            <div>
              <h3 class="tool-panel-title"><i data-lucide="sliders-horizontal"></i>Opciones</h3>
              <p class="tool-panel-sub">Cada cambio vuelve a generar la contraseña automáticamente.</p>
            </div>
          </div>

          <div class="pw-options">
            <div>
              <div class="pw-row-label"><span id="pwLengthLabel">Longitud</span><span class="mono" id="pwLengthValue">20</span></div>
              <div class="tool-slider-row" style="margin-top:8px">
                <input class="range" id="pwLength" type="range" min="${MIN_LENGTH}" max="${MAX_LENGTH}" step="1" value="20" aria-labelledby="pwLengthLabel" aria-valuemin="${MIN_LENGTH}" aria-valuemax="${MAX_LENGTH}" aria-valuenow="20">
              </div>
              <div class="field-hint" style="margin-top:5px">Entre ${MIN_LENGTH} y ${MAX_LENGTH} caracteres. Pulsa <kbd class="key">Alt</kbd> + <kbd class="key">R</kbd> para generar otra.</div>
            </div>

            <hr class="tool-divider" style="margin:2px 0">

            <div>
              <div class="pw-row-label"><span>Conjuntos de caracteres</span></div>
              <div class="tool-check-row" style="margin-top:8px" id="pwSets">
                ${Object.entries(SETS).map(([id, set]) => `<label class="tool-check"><input type="checkbox" data-pw-set="${id}" checked><span>${escapeHtml(set.label)} <span class="mono" style="color:var(--dim)">${escapeHtml(set.hint)}</span></span></label>`).join('')}
              </div>
            </div>

            <div>
              <label class="tool-check" title="Elimina 0, O, o, 1, l, I, | y caracteres similares para facilitar la lectura"><input type="checkbox" id="pwNoAmbiguous"><span>Excluir caracteres ambiguos (0, O, o, 1, l, I, |…)</span></label>
            </div>

            <div class="tool-note"><i data-lucide="shield-check"></i><span>Se elige al menos un carácter de cada conjunto activo y el resto se completa con el alfabeto combinado; después se mezcla todo con <code>Fisher–Yates</code> y aleatoriedad criptográfica.</span></div>
          </div>
        </section>
      </div>`;

    const valueEl = container.querySelector('#pwValue');
    const meterFill = container.querySelector('#pwMeterFill');
    const meterBar = container.querySelector('#pwMeterBar');
    const strengthEl = container.querySelector('#pwStrength');
    const entropyEl = container.querySelector('#pwEntropy');
    const lenBadge = container.querySelector('#pwLenBadge');
    const poolBadge = container.querySelector('#pwPoolBadge');
    const setBadge = container.querySelector('#pwSetBadge');
    const lengthRange = container.querySelector('#pwLength');
    const lengthValue = container.querySelector('#pwLengthValue');
    const noAmbiguous = container.querySelector('#pwNoAmbiguous');
    const setsWrap = container.querySelector('#pwSets');
    const copyBtn = container.querySelector('#pwCopy');
    const copyWideBtn = container.querySelector('#pwCopyWide');
    const generateBtn = container.querySelector('#pwGenerate');
    const regenBtn = container.querySelector('#pwRegenerate');
    let current = '';

    function selectedSets() {
      return Array.from(setsWrap.querySelectorAll('[data-pw-set]:checked')).map((input) => input.dataset.pwSet);
    }
    function allowedChars(setId) {
      const chars = SETS[setId].chars.split('');
      return noAmbiguous.checked ? chars.filter((char) => !AMBIGUOUS.has(char)) : chars;
    }
    function syncSetState() {
      const chosen = selectedSets();
      setsWrap.querySelectorAll('[data-pw-set]').forEach((input) => {
        input.closest('.tool-check').classList.toggle('is-disabled', chosen.length === 1 && input.checked);
      });
    }

    function generate() {
      const length = Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, Number(lengthRange.value) || 20));
      const chosen = selectedSets();
      const pools = chosen.map((id) => ({ id, chars: allowedChars(id) }));
      const all = pools.flatMap((pool) => pool.chars);
      if (pools.length === 0 || all.length === 0) return;

      const chars = [];
      // Un carácter garantizado por cada conjunto activo
      pools.forEach((pool) => {
        chars.push(pool.chars[secureRandomInt(pool.chars.length)]);
      });
      // Resto del alfabeto combinado
      while (chars.length < length) {
        chars.push(all[secureRandomInt(all.length)]);
      }
      const password = secureShuffle(chars).join('');
      current = password;
      valueEl.textContent = password;

      const entropy = length * Math.log2(all.length);
      const info = strengthInfo(entropy);
      meterFill.style.width = `${Math.min(100, info.pct)}%`;
      meterFill.style.background = info.color;
      meterBar.setAttribute('aria-valuenow', String(Math.round(Math.min(100, info.pct))));
      strengthEl.textContent = info.label;
      strengthEl.style.color = info.color === 'var(--danger)' ? '#FDA4AF' : info.color === 'var(--warning)' ? '#FDE68A' : info.color === 'var(--success)' ? '#6EE7B7' : 'var(--accent)';
      entropyEl.textContent = `${entropy.toLocaleString('es-ES', { maximumFractionDigits: 1 })} bits de entropía`;

      lengthValue.textContent = String(length);
      lengthRange.setAttribute('aria-valuenow', String(length));
      lenBadge.textContent = `Longitud: ${length}`;
      poolBadge.textContent = `Alfabeto: ${all.length} caracteres`;
      setBadge.textContent = `${pools.length} ${pools.length === 1 ? 'conjunto activo' : 'conjuntos activos'}`;
      copyBtn.disabled = false;
      copyWideBtn.disabled = false;
    }

    function copyPassword() {
      if (!current) { Nexus.toast('Nada que copiar', 'Genera primero una contraseña.', 'warning', 2000); return; }
      Nexus.copy(current, 'Contraseña');
    }

    lengthRange.addEventListener('input', () => {
      lengthValue.textContent = lengthRange.value;
      generate();
    });
    setsWrap.addEventListener('change', (event) => {
      const input = event.target.closest('[data-pw-set]');
      if (!input) return;
      if (!input.checked && selectedSets().length === 0) {
        input.checked = true;
        Nexus.toast('Al menos un conjunto', 'La contraseña necesita algún tipo de carácter activo.', 'warning', 2400);
        return;
      }
      syncSetState();
      generate();
    });
    noAmbiguous.addEventListener('change', generate);
    generateBtn.addEventListener('click', () => {
      generate();
      const btn = generateBtn;
      btn.classList.add('is-pressed');
      setTimeout(() => btn.classList.remove('is-pressed'), 140);
    });
    regenBtn.addEventListener('click', generate);
    copyBtn.addEventListener('click', copyPassword);
    copyWideBtn.addEventListener('click', copyPassword);

    function onKeydown(event) {
      if (event.altKey && !event.ctrlKey && !event.metaKey && (event.key === 'r' || event.key === 'R')) {
        if (!container.isConnected) return;
        if (Nexus.modal && Nexus.modal.isOpen && Nexus.modal.isOpen()) return;
        event.preventDefault();
        generate();
      }
    }
    document.addEventListener('keydown', onKeydown);

    lengthRange.value = '20';
    generate();
    syncSetState();
    Nexus.icons.refresh();

    return () => { document.removeEventListener('keydown', onKeydown); };
  }

  Nexus.toolbox.register({ id: 'password', mount });
})(window.Nexus);
