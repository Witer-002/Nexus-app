/* ============================================================
   Herramienta · Conversor de color HEX / RGB / HSL + contraste
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { escapeHtml } = Nexus.utils;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map((value) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  function hexToRgb(hexValue) {
    let hex = String(hexValue || '').trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(hex)) hex = hex.split('').map((char) => char + char).join('');
    if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
    return { r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16), b: parseInt(hex.slice(4, 6), 16) };
  }
  function rgbToHsl(r, g, b) {
    const rn = r / 255; const gn = g / 255; const bn = b / 255;
    const max = Math.max(rn, gn, bn); const min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    let h = 0; let s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h /= 6;
    }
    return { h: Math.round(h * 360) % 360, s: Math.round(s * 100), l: Math.round(l * 100) };
  }
  function hslToRgb(h, s, l) {
    const hh = (((h % 360) + 360) % 360) / 360;
    const ss = clamp(s, 0, 100) / 100;
    const ll = clamp(l, 0, 100) / 100;
    if (ss === 0) { const v = Math.round(ll * 255); return { r: v, g: v, b: v }; }
    const hue2rgb = (p, q, t) => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 1 / 2) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss;
    const p = 2 * ll - q;
    return { r: Math.round(hue2rgb(p, q, hh + 1 / 3) * 255), g: Math.round(hue2rgb(p, q, hh) * 255), b: Math.round(hue2rgb(p, q, hh - 1 / 3) * 255) };
  }
  function luminance({ r, g, b }) {
    const channel = (value) => {
      const c = value / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  }
  function contrastRatio(a, b) {
    const la = luminance(a); const lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }

  function mount(container) {
    container.innerHTML = `
      <div class="tool-layout cols-wide-left">
        <section class="tool-panel">
          <div class="tool-panel-head">
            <div>
              <h3 class="tool-panel-title"><i data-lucide="palette"></i>Color</h3>
              <p class="tool-panel-sub">Elige un color o edita cualquiera de sus valores. El resto se actualiza al instante.</p>
            </div>
            <button class="btn btn-ghost btn-sm" type="button" data-color="random"><i data-lucide="shuffle"></i>Aleatorio</button>
          </div>

          <div class="color-preview" id="colorPreview">
            <span class="color-preview-hex" id="previewHex">#42BFFF</span>
            <span class="color-preview-rgb" id="previewRgb">rgb(66, 191, 255)</span>
          </div>

          <div class="field" style="margin-top:14px">
            <label class="field-label" for="colorPicker">Selector visual y HEX</label>
            <div class="color-picker-wrap">
              <input class="color-picker" id="colorPicker" type="color" value="#42bfff" aria-label="Selector de color">
              <input class="input input-mono" id="hexInput" type="text" maxlength="7" spellcheck="false" autocomplete="off" value="#42BFFF" placeholder="#42BFFF" aria-label="Valor HEX" style="text-transform:uppercase;letter-spacing:0.04em">
              <button class="btn btn-soft btn-sm" type="button" data-color="copy" data-format="hex" title="Copiar HEX"><i data-lucide="copy"></i>Copiar</button>
            </div>
            <p class="field-hint">Acepta formato <code>#RGB</code>, <code>#RRGGBB</code> o sin almohadilla.</p>
          </div>

          <hr class="tool-divider">

          <div class="field">
            <span class="field-label">RGB <span class="optional">Rojo · Verde · Azul (0–255)</span></span>
            <div class="form-row-3">
              <div class="field"><label class="sr-only" for="rgbR">Rojo</label><input class="input input-mono" id="rgbR" type="number" min="0" max="255" step="1" value="66" inputmode="numeric" aria-label="Rojo"></div>
              <div class="field"><label class="sr-only" for="rgbG">Verde</label><input class="input input-mono" id="rgbG" type="number" min="0" max="255" step="1" value="191" inputmode="numeric" aria-label="Verde"></div>
              <div class="field"><label class="sr-only" for="rgbB">Azul</label><input class="input input-mono" id="rgbB" type="number" min="0" max="255" step="1" value="255" inputmode="numeric" aria-label="Azul"></div>
            </div>
          </div>

          <div class="field" style="margin-top:13px">
            <span class="field-label">HSL <span class="optional">Tono (°) · Saturación (%) · Luminosidad (%)</span></span>
            <div class="form-row-3">
              <div class="field"><label class="sr-only" for="hslH">Tono</label><input class="input input-mono" id="hslH" type="number" min="0" max="360" step="1" value="200" inputmode="numeric" aria-label="Tono"></div>
              <div class="field"><label class="sr-only" for="hslS">Saturación</label><input class="input input-mono" id="hslS" type="number" min="0" max="100" step="1" value="100" inputmode="numeric" aria-label="Saturación"></div>
              <div class="field"><label class="sr-only" for="hslL">Luminosidad</label><input class="input input-mono" id="hslL" type="number" min="0" max="100" step="1" value="63" inputmode="numeric" aria-label="Luminosidad"></div>
            </div>
          </div>
        </section>

        <div class="tool-stack">
          <section class="tool-panel">
            <div class="tool-panel-head">
              <div>
                <h3 class="tool-panel-title"><i data-lucide="clipboard-copy"></i>Valores equivalentes</h3>
                <p class="tool-panel-sub">Copia cualquier formato con un clic.</p>
              </div>
            </div>
            <div class="tool-stack" style="gap:7px">
              <div class="color-value-card"><div><span class="label">HEX</span><span class="value" id="valHex">#42BFFF</span></div><button class="icon-btn icon-btn-sm" type="button" data-color="copy" data-format="hex" aria-label="Copiar HEX" title="Copiar HEX"><i data-lucide="copy"></i></button></div>
              <div class="color-value-card"><div><span class="label">RGB</span><span class="value" id="valRgb">rgb(66, 191, 255)</span></div><button class="icon-btn icon-btn-sm" type="button" data-color="copy" data-format="rgb" aria-label="Copiar RGB" title="Copiar RGB"><i data-lucide="copy"></i></button></div>
              <div class="color-value-card"><div><span class="label">HSL</span><span class="value" id="valHsl">hsl(200, 100%, 63%)</span></div><button class="icon-btn icon-btn-sm" type="button" data-color="copy" data-format="hsl" aria-label="Copiar HSL" title="Copiar HSL"><i data-lucide="copy"></i></button></div>
            </div>
          </section>

          <section class="tool-panel">
            <div class="tool-panel-head">
              <div>
                <h3 class="tool-panel-title"><i data-lucide="contrast"></i>Comprobador de contraste</h3>
                <p class="tool-panel-sub">Relación de contraste WCAG del color seleccionado como fondo frente a texto blanco y texto oscuro.</p>
              </div>
            </div>
            <div class="contrast-pair">
              <div class="contrast-sample" id="contrastLight" style="background:#42BFFF;color:#FFFFFF">Aa <small id="contrastLightInfo">—</small></div>
              <div class="contrast-sample" id="contrastDark" style="background:#42BFFF;color:#0B1220">Aa <small id="contrastDarkInfo">—</small></div>
            </div>
            <div class="tool-note" style="margin-top:11px"><i data-lucide="info"></i><span>WCAG: <strong>AA</strong> exige 4,5:1 para texto normal y <strong>AAA</strong> 7:1. La muestra izquierda usa texto blanco (#FFFFFF) y la derecha texto oscuro (#0B1220).</span></div>
          </section>
        </div>
      </div>`;

    const picker = container.querySelector('#colorPicker');
    const hexInput = container.querySelector('#hexInput');
    const rgbInputs = { r: container.querySelector('#rgbR'), g: container.querySelector('#rgbG'), b: container.querySelector('#rgbB') };
    const hslInputs = { h: container.querySelector('#hslH'), s: container.querySelector('#hslS'), l: container.querySelector('#hslL') };
    const els = {
      preview: container.querySelector('#colorPreview'), previewHex: container.querySelector('#previewHex'), previewRgb: container.querySelector('#previewRgb'),
      valHex: container.querySelector('#valHex'), valRgb: container.querySelector('#valRgb'), valHsl: container.querySelector('#valHsl'),
      contrastLight: container.querySelector('#contrastLight'), contrastDark: container.querySelector('#contrastDark'),
      contrastLightInfo: container.querySelector('#contrastLightInfo'), contrastDarkInfo: container.querySelector('#contrastDarkInfo'),
    };
    let color = { r: 66, g: 191, b: 255 };

    function currentStrings() {
      const rgb = `rgb(${color.r}, ${color.g}, ${color.b})`;
      const hslObj = rgbToHsl(color.r, color.g, color.b);
      const hex = rgbToHex(color.r, color.g, color.b);
      const hsl = `hsl(${hslObj.h}, ${hslObj.s}%, ${hslObj.l}%)`;
      return { hex, rgb, hsl, hslObj };
    }

    function contrastInfo(ratio) {
      const aa = ratio >= 4.5; const aaa = ratio >= 7;
      return `${ratio.toFixed(2).replace('.', ',')}:1 · AA ${aa ? '✓' : '✗'} · AAA ${aaa ? '✓' : '✗'}`;
    }

    function applyColor(rgb, skip = '') {
      color = { r: clamp(Math.round(rgb.r), 0, 255), g: clamp(Math.round(rgb.g), 0, 255), b: clamp(Math.round(rgb.b), 0, 255) };
      const s = currentStrings();
      els.preview.style.background = s.hex;
      els.previewHex.textContent = s.hex;
      els.previewRgb.textContent = s.rgb;
      els.valHex.textContent = s.hex;
      els.valRgb.textContent = s.rgb;
      els.valHsl.textContent = s.hsl;

      if (skip !== 'picker') picker.value = s.hex.toLowerCase();
      if (skip !== 'hex') { hexInput.value = s.hex; hexInput.removeAttribute('aria-invalid'); }
      if (skip !== 'rgb') {
        rgbInputs.r.value = String(color.r); rgbInputs.g.value = String(color.g); rgbInputs.b.value = String(color.b);
        Object.values(rgbInputs).forEach((input) => input.removeAttribute('aria-invalid'));
      }
      if (skip !== 'hsl') {
        hslInputs.h.value = String(s.hslObj.h); hslInputs.s.value = String(s.hslObj.s); hslInputs.l.value = String(s.hslObj.l);
        Object.values(hslInputs).forEach((input) => input.removeAttribute('aria-invalid'));
      }

      els.contrastLight.style.background = s.hex;
      els.contrastDark.style.background = s.hex;
      els.contrastLightInfo.textContent = contrastInfo(contrastRatio(color, { r: 255, g: 255, b: 255 }));
      els.contrastDarkInfo.textContent = contrastInfo(contrastRatio(color, { r: 11, g: 18, b: 32 }));
    }

    function readRgbGroup() {
      const values = ['r', 'g', 'b'].map((key) => rgbInputs[key].value.trim());
      if (values.some((value) => value === '' || Number.isNaN(Number(value)))) {
        Object.values(rgbInputs).forEach((input) => input.setAttribute('aria-invalid', 'true'));
        return null;
      }
      return { r: clamp(Number(values[0]), 0, 255), g: clamp(Number(values[1]), 0, 255), b: clamp(Number(values[2]), 0, 255) };
    }
    function readHslGroup() {
      const values = ['h', 's', 'l'].map((key) => hslInputs[key].value.trim());
      if (values.some((value) => value === '' || Number.isNaN(Number(value)))) {
        Object.values(hslInputs).forEach((input) => input.setAttribute('aria-invalid', 'true'));
        return null;
      }
      const h = ((Number(values[0]) % 360) + 360) % 360;
      return { h, s: clamp(Number(values[1]), 0, 100), l: clamp(Number(values[2]), 0, 100) };
    }

    container.addEventListener('input', (event) => {
      const target = event.target;
      if (target === picker) {
        const rgb = hexToRgb(target.value);
        if (rgb) applyColor(rgb);
      } else if (target === hexInput) {
        const rgb = hexToRgb(target.value);
        if (rgb) { hexInput.removeAttribute('aria-invalid'); applyColor(rgb, 'hex'); }
        else hexInput.setAttribute('aria-invalid', 'true');
      } else if (target === rgbInputs.r || target === rgbInputs.g || target === rgbInputs.b) {
        const rgb = readRgbGroup();
        if (rgb) applyColor(rgb, 'rgb');
      } else if (target === hslInputs.h || target === hslInputs.s || target === hslInputs.l) {
        const hsl = readHslGroup();
        if (hsl) applyColor(hslToRgb(hsl.h, hsl.s, hsl.l), 'hsl');
      }
    });

    container.addEventListener('change', (event) => {
      const target = event.target;
      if (target === hexInput) {
        const rgb = hexToRgb(target.value);
        if (rgb) applyColor(rgb); else applyColor(color);
      } else if (target === rgbInputs.r || target === rgbInputs.g || target === rgbInputs.b) {
        applyColor(readRgbGroup() || color);
      } else if (target === hslInputs.h || target === hslInputs.s || target === hslInputs.l) {
        const hsl = readHslGroup();
        if (hsl) applyColor(hslToRgb(hsl.h, hsl.s, hsl.l)); else applyColor(color);
      }
    });

    container.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-color]');
      if (!btn) return;
      const action = btn.dataset.color;
      if (action === 'random') {
        const random = () => Nexus.utils.secureRandomInt(256);
        applyColor({ r: random(), g: random(), b: random() });
      } else if (action === 'copy') {
        const s = currentStrings();
        const format = btn.dataset.format;
        const value = format === 'hex' ? s.hex : format === 'rgb' ? s.rgb : s.hsl;
        Nexus.copy(value, `Color ${format.toUpperCase()}`);
      }
    });

    applyColor(color);
    Nexus.icons.refresh();
  }

  Nexus.toolbox.register({ id: 'color', mount });
})(window.Nexus);
