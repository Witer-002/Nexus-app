/* ============================================================
   Herramienta · Editor Markdown con vista previa en vivo
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { escapeHtml } = Nexus.utils;

  const SAMPLE = `# Notas de proyecto

Bienvenido al **editor Markdown** de NEXUS. Escribe a la izquierda y observa el resultado a la derecha.

## Lista de comprobación

- [x] Diseñar la interfaz
- [ ] Conectar la vista previa
- [ ] Exportar el contenido

## Código y citas

> El buen código es el que otra persona puede entender sin esfuerzo.

\`\`\`js
const saludar = (nombre) => \`Hola, \${nombre}\`;
console.log(saludar('NEXUS'));
\`\`\`

| Herramienta | Categoría | Estado |
| --- | --- | --- |
| Editor Markdown | Desarrollo web | Listo |
| Conversor de color | Desarrollo web | Listo |

Más información en la [guía de sintaxis de Markdown](https://commonmark.org/help/).`;

  const TOOLBAR = [
    { action: 'h2', title: 'Encabezado nivel 2', label: 'H2' },
    { action: 'bold', title: 'Negrita (Ctrl+B)', label: 'B', strong: true },
    { action: 'italic', title: 'Cursiva (Ctrl+I)', label: 'I', italic: true },
    { action: 'list', title: 'Lista con viñetas', icon: 'list' },
    { action: 'task', title: 'Lista de tareas', icon: 'list-checks' },
    { action: 'quote', title: 'Cita', icon: 'quote' },
    { action: 'code', title: 'Bloque de código', icon: 'code-2' },
    { action: 'link', title: 'Enlace', icon: 'link' },
    { action: 'table', title: 'Tabla', icon: 'table-2' },
  ];

  function mount(container) {
    container.innerHTML = `
      <div class="tool-stack">
        <section class="tool-panel">
          <div class="tool-panel-head">
            <div>
              <h3 class="tool-panel-title"><i data-lucide="file-text"></i>Documento Markdown</h3>
              <p class="tool-panel-sub">La vista previa se actualiza mientras escribes. El HTML generado es seguro: se eliminan scripts y atributos peligrosos.</p>
            </div>
            <div class="tool-actions">
              <button class="btn btn-soft btn-sm" type="button" data-md-action="copy-markdown"><i data-lucide="copy"></i>Copiar Markdown</button>
              <button class="btn btn-ghost btn-sm" type="button" data-md-action="copy-html"><i data-lucide="code-2"></i>Copiar HTML</button>
              <button class="btn btn-ghost btn-sm" type="button" data-md-action="sample"><i data-lucide="sparkles"></i>Ejemplo</button>
              <button class="btn btn-ghost btn-sm" type="button" data-md-action="clear"><i data-lucide="eraser"></i>Limpiar</button>
            </div>
          </div>

          <div class="md-editor-layout">
            <div class="md-editor-pane">
              <div class="md-toolbar" role="toolbar" aria-label="Formato Markdown">
                ${TOOLBAR.map((item) => `<button class="md-toolbar-btn" type="button" data-md-format="${item.action}" title="${escapeHtml(item.title)}" aria-label="${escapeHtml(item.title)}">${item.icon ? `<i data-lucide="${item.icon}"></i>` : `<span style="${item.strong ? 'font-weight:800' : ''}${item.italic ? 'font-style:italic' : ''}">${item.label}</span>`}</button>`).join('')}
              </div>
              <label class="sr-only" for="mdInput">Contenido Markdown</label>
              <textarea class="textarea textarea-mono md-textarea" id="mdInput" spellcheck="false" autocomplete="off" placeholder="# Escribe tu Markdown aquí…" data-autofocus></textarea>
            </div>
            <div class="md-preview-pane">
              <div class="md-toolbar" aria-hidden="true"><span class="tool-eyebrow" style="padding:6px 2px">Vista previa</span></div>
              <div class="md-preview md" id="mdPreview" aria-live="off"></div>
            </div>
          </div>

          <div class="tool-badge-row" style="margin-top:12px">
            <span class="tool-badge is-muted" id="mdWords">0 palabras</span>
            <span class="tool-badge is-muted" id="mdChars">0 caracteres</span>
            <span class="tool-badge is-muted" id="mdLines">0 líneas</span>
            <span class="tool-badge" id="mdStatus">Vista previa al día</span>
          </div>
        </section>
      </div>`;

    const input = container.querySelector('#mdInput');
    const preview = container.querySelector('#mdPreview');
    const wordsEl = container.querySelector('#mdWords');
    const charsEl = container.querySelector('#mdChars');
    const linesEl = container.querySelector('#mdLines');

    function update() {
      const text = input.value;
      preview.innerHTML = text.trim() ? Nexus.markdown.render(text) : '<p class="md-preview-empty">La vista previa aparecerá aquí. Empieza a escribir o pulsa «Ejemplo».</p>';
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      const lines = text ? text.split('\n').length : 0;
      wordsEl.textContent = `${new Intl.NumberFormat('es-ES').format(words)} ${words === 1 ? 'palabra' : 'palabras'}`;
      charsEl.textContent = `${new Intl.NumberFormat('es-ES').format(text.length)} ${text.length === 1 ? 'carácter' : 'caracteres'}`;
      linesEl.textContent = `${new Intl.NumberFormat('es-ES').format(lines)} ${lines === 1 ? 'línea' : 'líneas'}`;
    }

    function replaceSelection(before, after, placeholder, { block = false } = {}) {
      const start = input.selectionStart;
      const end = input.selectionEnd;
      const value = input.value;
      const selected = value.slice(start, end);
      const text = selected || placeholder || '';
      const lead = block && start > 0 && value[start - 1] !== '\n' ? '\n' : '';
      const tail = block && end < value.length && value[end] !== '\n' ? '\n' : '';
      const insertion = lead + before + text + after + tail;
      input.value = value.slice(0, start) + insertion + value.slice(end);
      const selStart = start + lead.length + before.length;
      input.focus();
      input.setSelectionRange(selStart, selStart + text.length);
      update();
    }

    function prefixLines(prefix) {
      const value = input.value;
      const start = input.selectionStart;
      const end = input.selectionEnd;
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      let lineEnd = value.indexOf('\n', end);
      if (lineEnd === -1) lineEnd = value.length;
      const block = value.slice(lineStart, lineEnd);
      const lines = block.split('\n');
      const allPrefixed = lines.every((line) => line.startsWith(prefix));
      const updated = lines.map((line) => (allPrefixed ? line.slice(prefix.length) : prefix + line)).join('\n');
      input.value = value.slice(0, lineStart) + updated + value.slice(lineEnd);
      input.focus();
      input.setSelectionRange(lineStart + (allPrefixed ? 0 : prefix.length), lineStart + updated.length);
      update();
    }

    function applyFormat(action) {
      if (action === 'h2') prefixLines('## ');
      else if (action === 'bold') replaceSelection('**', '**', 'texto en negrita');
      else if (action === 'italic') replaceSelection('*', '*', 'texto en cursiva');
      else if (action === 'list') prefixLines('- ');
      else if (action === 'task') prefixLines('- [ ] ');
      else if (action === 'quote') prefixLines('> ');
      else if (action === 'code') replaceSelection('```\n', '\n```', '// tu código aquí', { block: true });
      else if (action === 'link') replaceSelection('[', '](https://ejemplo.com)', 'texto del enlace');
      else if (action === 'table') replaceSelection('\n| Columna 1 | Columna 2 |\n| --- | --- |\n| Valor 1 | Valor 2 |\n| Valor 3 | Valor 4 |\n', '', '', { block: true });
    }

    input.addEventListener('input', update);
    input.addEventListener('keydown', (event) => {
      const mod = event.ctrlKey || event.metaKey;
      if (mod && !event.altKey && (event.key === 'b' || event.key === 'B')) { event.preventDefault(); applyFormat('bold'); return; }
      if (mod && !event.altKey && (event.key === 'i' || event.key === 'I')) { event.preventDefault(); applyFormat('italic'); return; }
      if (event.key === 'Tab' && !event.shiftKey && !mod && !event.altKey) {
        event.preventDefault();
        const start = input.selectionStart;
        const end = input.selectionEnd;
        input.value = input.value.slice(0, start) + '  ' + input.value.slice(end);
        input.setSelectionRange(start + 2, start + 2);
        update();
      }
    });

    container.addEventListener('click', (event) => {
      const formatBtn = event.target.closest('[data-md-format]');
      if (formatBtn) { applyFormat(formatBtn.dataset.mdFormat); return; }
      const actionBtn = event.target.closest('[data-md-action]');
      if (!actionBtn) return;
      const action = actionBtn.dataset.mdAction;
      if (action === 'copy-markdown') {
        if (!input.value.trim()) { Nexus.toast('Nada que copiar', 'El documento está vacío.', 'warning', 2000); return; }
        Nexus.copy(input.value, 'Markdown');
      } else if (action === 'copy-html') {
        if (!input.value.trim()) { Nexus.toast('Nada que copiar', 'El documento está vacío.', 'warning', 2000); return; }
        Nexus.copy(Nexus.markdown.render(input.value), 'HTML generado');
      } else if (action === 'sample') {
        input.value = SAMPLE;
        update();
        input.focus();
      } else if (action === 'clear') {
        input.value = '';
        update();
        input.focus();
      }
    });

    input.value = SAMPLE;
    update();
    Nexus.icons.refresh();
  }

  Nexus.toolbox.register({ id: 'markdown', mount });
})(window.Nexus);
