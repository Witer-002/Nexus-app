/* ============================================================
   Herramienta · Generador de UUID v4
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { escapeHtml } = Nexus.utils;

  function uuidV4() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    const bytes = new Uint8Array(16);
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') window.crypto.getRandomValues(bytes);
    else for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  function mount(container) {
    container.innerHTML = `
      <div class="tool-stack">
        <section class="tool-panel">
          <div class="tool-panel-head">
            <div>
              <h3 class="tool-panel-title"><i data-lucide="fingerprint"></i>Opciones de generación</h3>
              <p class="tool-panel-sub">Identificadores únicos versión 4 generados con el generador criptográfico del sistema.</p>
            </div>
          </div>
          <div class="form-grid" style="align-items:end">
            <div class="field">
              <label class="field-label" for="uuidCount">Cantidad <span class="optional">1 – 20</span></label>
              <input class="input input-mono" id="uuidCount" type="number" min="1" max="20" step="1" value="5" inputmode="numeric">
            </div>
            <div class="field">
              <span class="field-label">Formato</span>
              <div class="tool-check-row">
                <label class="tool-check"><input type="checkbox" id="uuidUpper"><span>Mayúsculas</span></label>
                <label class="tool-check"><input type="checkbox" id="uuidNoHyphen"><span>Sin guiones</span></label>
              </div>
            </div>
          </div>
          <div class="tool-actions" style="margin-top:14px">
            <button class="btn btn-primary" type="button" id="uuidGenerate"><i data-lucide="refresh-cw"></i>Generar UUID</button>
            <button class="btn btn-ghost" type="button" id="uuidCopyAll"><i data-lucide="copy"></i>Copiar todos</button>
            <span class="spacer"></span>
            <span class="tool-badge" id="uuidInfo">5 UUID v4</span>
          </div>
        </section>

        <section class="tool-panel">
          <div class="tool-panel-head">
            <div>
              <h3 class="tool-panel-title"><i data-lucide="list"></i>Resultados</h3>
              <p class="tool-panel-sub">Cada identificador es independiente y apto para bases de datos, URLs o claves de API.</p>
            </div>
          </div>
          <div class="uuid-list" id="uuidList" aria-live="polite"></div>
        </section>
      </div>`;

    const countInput = container.querySelector('#uuidCount');
    const upper = container.querySelector('#uuidUpper');
    const noHyphen = container.querySelector('#uuidNoHyphen');
    const listEl = container.querySelector('#uuidList');
    const infoEl = container.querySelector('#uuidInfo');
    let current = [];

    function format(raw) {
      let value = raw;
      if (noHyphen.checked) value = value.replace(/-/g, '');
      if (upper.checked) value = value.toUpperCase();
      return value;
    }

    function readCount() {
      let count = parseInt(countInput.value, 10);
      if (!Number.isFinite(count)) count = 5;
      count = Math.min(20, Math.max(1, count));
      return count;
    }

    function generate({ announce = false } = {}) {
      const count = readCount();
      countInput.value = String(count);
      current = [];
      for (let i = 0; i < count; i += 1) current.push(format(uuidV4()));
      listEl.innerHTML = current.map((value, index) => `
        <div class="uuid-item">
          <span>${escapeHtml(value)}</span>
          <button class="icon-btn icon-btn-sm" type="button" data-uuid-copy="${index}" aria-label="Copiar UUID ${index + 1}" title="Copiar"><i data-lucide="copy"></i></button>
        </div>`).join('');
      infoEl.textContent = `${count} UUID v4 · ${current[0].length} caracteres`;
      Nexus.icons.refresh(listEl);
      if (announce) Nexus.toast('UUID generados', `${count} ${count === 1 ? 'identificador listo' : 'identificadores listos'} para copiar.`, 'success', 2200);
    }

    countInput.addEventListener('change', () => generate());
    countInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); generate(); } });
    upper.addEventListener('change', () => generate());
    noHyphen.addEventListener('change', () => generate());
    container.querySelector('#uuidGenerate').addEventListener('click', () => generate({ announce: true }));
    container.querySelector('#uuidCopyAll').addEventListener('click', () => {
      if (!current.length) { Nexus.toast('Nada que copiar', 'Genera primero algún UUID.', 'warning', 2000); return; }
      Nexus.copy(current.join('\n'), `${current.length} UUID`);
    });
    listEl.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-uuid-copy]');
      if (!btn) return;
      const value = current[Number(btn.dataset.uuidCopy)];
      if (value) Nexus.copy(value, 'UUID');
    });

    generate();
    Nexus.icons.refresh();
  }

  Nexus.toolbox.register({ id: 'uuid', mount });
})(window.Nexus);
