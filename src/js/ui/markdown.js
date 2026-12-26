/* ============================================================
   Markdown seguro y ligero para apuntes y prompts
   Soporta: encabezados, párrafos, listas y tareas, citas, tablas,
   código en bloque/en línea, enlaces http(s)/mailto, negrita,
   cursiva y tachado. Todo el HTML de entrada se escapa.
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { escapeHtml } = Nexus.utils;

  function applyEmphasis(escaped) {
    return escaped
      .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_\n]+)__/g, '<strong>$1</strong>')
      .replace(/~~([^~\n]+)~~/g, '<del>$1</del>')
      .replace(/(^|[^*\w])\*([^*\n]+)\*(?![*\w])/g, '$1<em>$2</em>')
      .replace(/(^|[^_\w])_([^_\n]+)_(?![_\w])/g, '$1<em>$2</em>');
  }

  function renderInline(raw) {
    let text = String(raw ?? '');
    const inlineCodes = [];
    text = text.replace(/`([^`\n]+)`/g, (match, code) => {
      inlineCodes.push(code);
      return `\u0000IC${inlineCodes.length - 1}\u0000`;
    });
    text = escapeHtml(text);

    const links = [];
    text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label, url) => {
      if (!/^(https?:\/\/|mailto:)/i.test(url)) return label;
      const idx = links.length;
      links.push(`<a href="${escapeHtml(url)}" data-external target="_blank" rel="noopener noreferrer">${applyEmphasis(label)}</a>`);
      return `\u0000LK${idx}\u0000`;
    });

    text = applyEmphasis(text);
    text = text.replace(/\u0000LK(\d+)\u0000/g, (match, i) => links[Number(i)] || '');
    text = text.replace(/\u0000IC(\d+)\u0000/g, (match, i) => `<code>${escapeHtml(inlineCodes[Number(i)] || '')}</code>`);
    return text;
  }

  const isFence = (line) => /^\s{0,3}```/.test(line);
  const isHeading = (line) => /^\s{0,3}#{1,6}\s+/.test(line);
  const isHr = (line) => /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line);
  const isQuote = (line) => /^\s{0,3}>\s?/.test(line);
  const isList = (line) => /^\s{0,3}([-*+]|\d+[.)])\s+/.test(line);
  const splitRow = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
  const isTableSeparator = (line) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
  const isTableStart = (lines, i) => i + 1 < lines.length && lines[i].includes('|') && isTableSeparator(lines[i + 1]);
  const isBlockStart = (lines, i) => {
    const line = lines[i];
    return !line.trim() || isFence(line) || isHeading(line) || isHr(line) || isQuote(line) || isList(line) || isTableStart(lines, i) || /^\u0000CB\d+\u0000$/.test(line.trim());
  };

  function renderBlocks(lines) {
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];

      if (!line.trim()) { i += 1; continue; }

      // Bloque de código previamente extraído
      const cb = /^\u0000CB(\d+)\u0000$/.exec(line.trim());
      if (cb) {
        const block = renderBlocks.codeBlocks[Number(cb[1])];
        if (block) out.push(`<pre class="md-code"><span class="md-code-lang">${escapeHtml(block.lang)}</span><code>${Nexus.highlight.code(block.code, block.lang === 'texto' ? '' : block.lang)}</code></pre>`);
        i += 1;
        continue;
      }

      if (isFence(line)) {
        // Bloque sin cerrar: se muestra como código literal
        const lang = line.replace(/^\s{0,3}```/, '').trim() || 'texto';
        const body = [];
        i += 1;
        while (i < lines.length && !isFence(lines[i])) { body.push(lines[i]); i += 1; }
        i += 1;
        out.push(`<pre class="md-code"><span class="md-code-lang">${escapeHtml(lang)}</span><code>${Nexus.highlight.code(body.join('\n'), lang === 'texto' ? '' : lang)}</code></pre>`);
        continue;
      }

      if (isHeading(line)) {
        const match = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
        const level = match[1].length;
        out.push(`<h${level}>${renderInline(match[2])}</h${level}>`);
        i += 1;
        continue;
      }

      if (isHr(line)) { out.push('<hr>'); i += 1; continue; }

      if (isQuote(line)) {
        const quote = [];
        while (i < lines.length && isQuote(lines[i])) { quote.push(lines[i].replace(/^\s{0,3}>\s?/, '')); i += 1; }
        out.push(`<blockquote>${renderBlocks(quote)}</blockquote>`);
        continue;
      }

      if (isTableStart(lines, i)) {
        const headers = splitRow(line);
        const aligns = splitRow(lines[i + 1]).map((cell) => {
          if (/^:.*:$/.test(cell)) return 'center';
          if (/:$/.test(cell)) return 'right';
          return 'left';
        });
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].includes('|') && lines[i].trim() && !isFence(lines[i]) && !isHeading(lines[i])) {
          rows.push(splitRow(lines[i]));
          i += 1;
        }
        const headHtml = headers.map((cell, idx) => `<th style="text-align:${aligns[idx] || 'left'}">${renderInline(cell)}</th>`).join('');
        const bodyHtml = rows.map((cells) => `<tr>${headers.map((_, idx) => `<td style="text-align:${aligns[idx] || 'left'}">${renderInline(cells[idx] || '')}</td>`).join('')}</tr>`).join('');
        out.push(`<div class="md-table-wrap"><table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>`);
        continue;
      }

      if (isList(line)) {
        const first = /^\s{0,3}([-*+]|\d+[.)])\s+/.exec(line);
        const ordered = /\d/.test(first[1]);
        const items = [];
        while (i < lines.length && isList(lines[i])) {
          const match = /^\s{0,3}([-*+]|\d+[.)])\s+(.*)$/.exec(lines[i]);
          const itemOrdered = /\d/.test(match[1]);
          if (itemOrdered !== ordered) break;
          items.push(match[2]);
          i += 1;
        }
        const isChecklist = !ordered && items.some((item) => /^\[[ xX]\]\s+/.test(item));
        const rendered = items.map((item) => {
          const task = /^\[([ xX])\]\s+(.*)$/.exec(item);
          if (task) {
            const checked = task[1].toLowerCase() === 'x';
            return `<li class="md-task${checked ? ' is-checked' : ''}"><span class="md-check${checked ? ' is-checked' : ''}" aria-hidden="true">${checked ? '✓' : ''}</span><span>${renderInline(task[2])}</span></li>`;
          }
          return `<li>${renderInline(item)}</li>`;
        }).join('');
        out.push(ordered ? `<ol>${rendered}</ol>` : `<ul${isChecklist ? ' class="md-checklist"' : ''}>${rendered}</ul>`);
        continue;
      }

      // Párrafo: líneas consecutivas hasta un bloque nuevo
      const paragraph = [line];
      i += 1;
      while (i < lines.length && lines[i].trim() && !isBlockStart(lines, i) && !isTableStart(lines, i)) {
        paragraph.push(lines[i]);
        i += 1;
      }
      out.push(`<p>${paragraph.map((entry) => renderInline(entry)).join('<br>')}</p>`);
    }
    return out.join('\n');
  }

  function render(markdown) {
    let src = String(markdown ?? '').replace(/\r\n?/g, '\n').replace(/\u0000/g, '');
    const codeBlocks = [];
    src = src.replace(/^\s{0,3}```([\w+#.-]*)[ \t]*\n?([\s\S]*?)^\s{0,3}```\s*$/gm, (match, lang, code) => {
      const idx = codeBlocks.length;
      codeBlocks.push({ lang: (lang || 'texto').toLowerCase(), code: code.replace(/\n$/, '') });
      return `\n\n\u0000CB${idx}\u0000\n\n`;
    });
    renderBlocks.codeBlocks = codeBlocks;
    const html = renderBlocks(src.split('\n'));
    renderBlocks.codeBlocks = [];
    return html;
  }

  function toPlain(markdown) {
    return String(markdown ?? '')
      .replace(/\r\n?/g, '\n')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/^\s{0,3}#{1,6}\s+/gm, '')
      .replace(/^\s{0,3}>\s?/gm, '')
      .replace(/^\s{0,3}([-*+]|\d+[.)])\s+(\[[ xX]\]\s+)?/gm, '• ')
      .replace(/[*_~]{1,3}/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  Nexus.markdown = { render, toPlain };
})(window.Nexus);
