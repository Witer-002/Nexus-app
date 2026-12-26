/* ============================================================
   Biblioteca · conocimiento personal (5 tipos de elemento)
   Fragmentos de código, comandos, apuntes, prompts y recursos.
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { $, $$, escapeHtml, uid, nowIso, formatShortDate, formatDateTime, formatLongDate, normalizeText, getHostname, normalizeUrl, parseTags, serializeTags, truncate } = Nexus.utils;
  const { LIBRARY_TYPES, LIBRARY_TYPE_ORDER } = Nexus.schema;

  const LANGUAGES = ['javascript', 'typescript', 'html', 'css', 'python', 'bash', 'sql', 'json', 'rust', 'go', 'java', 'c#', 'php', 'markdown', 'texto'];
  const TOOLS = ['ChatGPT', 'Claude', 'Gemini', 'Copilot', 'Cursor', 'Midjourney', 'Otra'];
  const TYPE_DESCRIPTIONS = {
    snippet: 'Código reutilizable con lenguaje, descripción y etiquetas.',
    command: 'Comandos de terminal o consola que no quieres volver a buscar.',
    note: 'Apuntes con Markdown y vista previa integrada.',
    prompt: 'Instrucciones reutilizables para tus herramientas de IA.',
    resource: 'Enlaces útiles con el contexto de por qué merecen la pena.',
  };
  const SORT_OPTIONS = [
    { id: 'recent', label: 'Más recientes' },
    { id: 'oldest', label: 'Más antiguos' },
    { id: 'title', label: 'Título (A–Z)' },
  ];

  const DEFAULT_FILTERS = { search: '', type: 'all', sort: 'recent', favoritesOnly: false, category: 'all', tag: '' };
  let filters = { ...DEFAULT_FILTERS };

  function root() { return $('#view-biblioteca'); }

  function getItem(id) { return Nexus.store.getState().library.find((item) => item.id === id) || null; }

  function categoriesFromLibrary() {
    const state = Nexus.store.getState();
    return Array.from(new Set(state.library.map((item) => item.category).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'es'));
  }

  function tagsFromLibrary() {
    const state = Nexus.store.getState();
    const seen = new Map();
    state.library.forEach((item) => (item.tags || []).forEach((tag) => {
      const key = normalizeText(tag);
      if (!seen.has(key)) seen.set(key, tag);
    }));
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'es'));
  }

  function resetFilters() { filters = { ...DEFAULT_FILTERS }; }

  /* ---------- Filtrado y orden ---------- */
  function visibleItems() {
    const state = Nexus.store.getState();
    const query = normalizeText(filters.search.trim());
    const words = query.split(/\s+/).filter(Boolean);
    const list = state.library.filter((item) => {
      if (filters.type !== 'all' && item.type !== filters.type) return false;
      if (filters.favoritesOnly && !item.favorite) return false;
      if (filters.category !== 'all' && item.category !== filters.category) return false;
      if (filters.tag && !(item.tags || []).some((tag) => normalizeText(tag) === normalizeText(filters.tag))) return false;
      if (!words.length) return true;
      const haystack = normalizeText([item.title, item.description, item.category, (item.tags || []).join(' '), item.code, item.command, item.content, item.tool, item.url, item.language].join(' '));
      return words.every((word) => haystack.includes(word));
    });
    const sorted = list.slice();
    if (filters.sort === 'oldest') sorted.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    else if (filters.sort === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title, 'es', { sensitivity: 'base' }));
    else sorted.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    return sorted;
  }

  function hasActiveFilters() {
    return Boolean(filters.search.trim() || filters.type !== 'all' || filters.favoritesOnly || filters.category !== 'all' || filters.tag || filters.sort !== 'recent');
  }

  /* ---------- Plantillas ---------- */
  function previewFor(item) {
    if (item.type === 'snippet') {
      const lines = String(item.code || '').split('\n');
      const shown = lines.slice(0, 7).join('\n') + (lines.length > 7 ? '\n…' : '');
      return `<pre class="code-preview" aria-label="Vista previa del código"><code>${Nexus.highlight.code(shown, item.language)}</code></pre>`;
    }
    if (item.type === 'command') {
      return `<div class="cmd-preview"><span class="cmd-prefix" aria-hidden="true">$</span><code>${escapeHtml(truncate(item.command, 140))}</code></div>`;
    }
    if (item.type === 'note') {
      return `<p class="lib-excerpt">${escapeHtml(truncate(Nexus.markdown.toPlain(item.content || item.description || ''), 170) || 'Sin contenido')}</p>`;
    }
    if (item.type === 'prompt') {
      const tool = item.tool ? `<span class="chip lib-tool-chip"><i data-lucide="sparkles"></i>${escapeHtml(item.tool)}</span>` : '';
      return `<p class="lib-excerpt is-prompt">${escapeHtml(truncate(Nexus.markdown.toPlain(item.content || ''), 150) || 'Sin contenido')}</p>${tool ? `<div class="lib-preview-foot">${tool}</div>` : ''}`;
    }
    return `<div class="resource-preview"><i data-lucide="globe"></i><span class="resource-host">${escapeHtml(getHostname(item.url))}</span><span class="resource-url">${escapeHtml(item.url)}</span></div>`;
  }

  function cardHtml(item) {
    const meta = LIBRARY_TYPES[item.type];
    const title = escapeHtml(item.title);
    const description = item.description && item.type !== 'note' && item.type !== 'prompt' ? `<p class="lib-card-desc">${escapeHtml(truncate(item.description, 130))}</p>` : '';
    const tags = (item.tags || []).slice(0, 5).map((tag) => `<button class="tag is-clickable" type="button" data-action="filter-tag" data-tag="${escapeHtml(tag)}" title="Filtrar por etiqueta">#${escapeHtml(tag)}</button>`).join('');
    const extraTag = (item.tags || []).length > 5 ? `<span class="tag">+${item.tags.length - 5}</span>` : '';
    return `
      <article class="lib-card" data-record-id="${escapeHtml(item.id)}" data-type="${item.type}" style="--type-rgb:${meta.rgb}">
        <div class="lib-card-top">
          <span class="badge badge-type" style="--type-rgb:${meta.rgb}"><i data-lucide="${meta.icon}"></i>${escapeHtml(meta.label)}</span>
          <div class="lib-card-top-right">
            ${item.isSample ? '<span class="sample-badge" title="Dato de ejemplo incluido en NEXUS">Ejemplo</span>' : ''}
            <button class="icon-btn icon-btn-sm lib-fav-btn${item.favorite ? ' is-active' : ''}" type="button" data-action="toggle-favorite" data-id="${escapeHtml(item.id)}" aria-pressed="${item.favorite}" aria-label="${item.favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}: ${title}" title="${item.favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}"><i data-lucide="star"></i></button>
          </div>
        </div>
        <button class="lib-card-title" type="button" data-action="open-detail" data-id="${escapeHtml(item.id)}">${title}</button>
        ${description}
        ${previewFor(item)}
        ${tags || extraTag ? `<div class="lib-card-tags">${tags}${extraTag}</div>` : ''}
        <div class="lib-card-foot">
          <div class="lib-card-meta">
            ${item.category ? `<span class="lib-cat" title="Categoría"><i data-lucide="folder"></i>${escapeHtml(item.category)}</span>` : ''}
            <span class="lib-date" title="Actualizado: ${escapeHtml(formatDateTime(item.updatedAt))}"><i data-lucide="calendar"></i>${escapeHtml(formatShortDate(item.updatedAt))}</span>
          </div>
          <div class="lib-card-actions">
            ${item.type === 'resource'
              ? `<button class="icon-btn icon-btn-sm lib-action-open" type="button" data-action="open-resource" data-id="${escapeHtml(item.id)}" aria-label="Abrir enlace: ${title}" title="Abrir en el navegador"><i data-lucide="external-link"></i></button>`
              : ''}
            <button class="icon-btn icon-btn-sm" type="button" data-action="copy-item" data-id="${escapeHtml(item.id)}" aria-label="Copiar ${item.type === 'resource' ? 'URL' : 'contenido'}: ${title}" title="${item.type === 'resource' ? 'Copiar URL' : 'Copiar contenido'}"><i data-lucide="${item.type === 'resource' ? 'link' : 'copy'}"></i></button>
            <button class="icon-btn icon-btn-sm" type="button" data-action="duplicate-item" data-id="${escapeHtml(item.id)}" aria-label="Duplicar: ${title}" title="Duplicar"><i data-lucide="copy-plus"></i></button>
            <button class="icon-btn icon-btn-sm" type="button" data-action="edit-item" data-id="${escapeHtml(item.id)}" aria-label="Editar: ${title}" title="Editar"><i data-lucide="pencil"></i></button>
            <button class="icon-btn icon-btn-sm is-danger" type="button" data-action="delete-item" data-id="${escapeHtml(item.id)}" aria-label="Eliminar: ${title}" title="Eliminar"><i data-lucide="trash-2"></i></button>
          </div>
        </div>
      </article>`;
  }

  function listHtml() {
    const state = Nexus.store.getState();
    const total = state.library.length;
    const items = visibleItems();
    const countText = total === 0 ? '' : `<p class="lib-result-count" id="libraryResultCount" aria-live="polite">${items.length === total ? `${total} ${total === 1 ? 'elemento' : 'elementos'}` : `${items.length} de ${total} elementos`}</p>`;
    if (total === 0) {
      return `${Nexus.ui.emptyState({
        icon: 'library', title: 'Tu Biblioteca está vacía',
        text: 'Guarda fragmentos de código, comandos, apuntes, prompts y recursos para tenerlos siempre a mano.',
        action: { label: 'Crear primer elemento', icon: 'plus', action: 'new-item' },
        actions: [{ label: 'Restaurar ejemplos', icon: 'sparkles', action: 'go-settings', variant: 'ghost' }],
      })}`;
    }
    if (!items.length) {
      return Nexus.ui.emptyState({
        icon: 'search-x', title: 'Sin resultados',
        text: 'Ningún elemento coincide con los filtros actuales. Prueba a cambiar la búsqueda o a limpiar los filtros.',
        action: { label: 'Limpiar filtros', icon: 'rotate-ccw', action: 'clear-filters', variant: 'ghost' },
      }) + countText;
    }
    return `<div class="lib-grid">${items.map(cardHtml).join('')}</div>${countText}`;
  }

  function toolbarHtml() {
    const state = Nexus.store.getState();
    const library = state.library;
    const counts = { all: library.length };
    LIBRARY_TYPE_ORDER.forEach((type) => { counts[type] = library.filter((item) => item.type === type).length; });
    const categories = categoriesFromLibrary();
    const tags = tagsFromLibrary();
    if (filters.category !== 'all' && !categories.includes(filters.category)) filters.category = 'all';
    if (filters.tag && !tags.some((tag) => normalizeText(tag) === normalizeText(filters.tag))) filters.tag = '';

    const typePills = [{ id: 'all', label: 'Todos', icon: 'layout-grid', count: counts.all }]
      .concat(LIBRARY_TYPE_ORDER.map((type) => ({ id: type, label: LIBRARY_TYPES[type].plural, icon: LIBRARY_TYPES[type].icon, count: counts[type] })))
      .map((entry) => `<button class="pill${filters.type === entry.id ? ' is-active' : ''}" type="button" data-action="filter-type" data-type="${entry.id}" aria-pressed="${filters.type === entry.id}"><i data-lucide="${entry.icon}"></i>${escapeHtml(entry.label)}<span class="pill-count">${entry.count}</span></button>`)
      .join('');

    return `
      <div class="lib-toolbar panel">
        <div class="lib-filters-row">
          <div class="input-icon lib-search">
            <i data-lucide="search"></i>
            <input class="input" id="libSearch" type="search" placeholder="Buscar por título, contenido, etiqueta…" aria-label="Buscar en la Biblioteca" value="${escapeHtml(filters.search)}" autocomplete="off">
          </div>
          <div class="lib-filter-selects">
            <select class="select input-sm" id="libSort" aria-label="Ordenar elementos">
              ${SORT_OPTIONS.map((option) => `<option value="${option.id}"${filters.sort === option.id ? ' selected' : ''}>${escapeHtml(option.label)}</option>`).join('')}
            </select>
            <select class="select input-sm" id="libCategory" aria-label="Filtrar por categoría">
              <option value="all">Todas las categorías</option>
              ${categories.map((category) => `<option value="${escapeHtml(category)}"${filters.category === category ? ' selected' : ''}>${escapeHtml(category)}</option>`).join('')}
            </select>
            <select class="select input-sm" id="libTag" aria-label="Filtrar por etiqueta">
              <option value="">Todas las etiquetas</option>
              ${tags.map((tag) => `<option value="${escapeHtml(tag)}"${normalizeText(filters.tag) === normalizeText(tag) ? ' selected' : ''}>#${escapeHtml(tag)}</option>`).join('')}
            </select>
            <button class="btn btn-sm ${filters.favoritesOnly ? 'btn-soft' : 'btn-ghost'} lib-fav-toggle" type="button" data-action="toggle-favorites-only" aria-pressed="${filters.favoritesOnly}"><i data-lucide="star"></i>Solo favoritos</button>
            <button class="btn btn-ghost btn-sm lib-clear" type="button" data-action="clear-filters" ${hasActiveFilters() ? '' : 'hidden'}><i data-lucide="rotate-ccw"></i>Limpiar</button>
          </div>
        </div>
        <div class="lib-type-row">
          <div class="pill-group lib-type-pills" role="group" aria-label="Filtrar por tipo">${typePills}</div>
        </div>
      </div>`;
  }

  function renderView(view) {
    if (!view) return;
    if (filters.type !== 'all' && !LIBRARY_TYPES[filters.type]) filters.type = 'all';
    if (!SORT_OPTIONS.some((option) => option.id === filters.sort)) filters.sort = 'recent';
    const state = Nexus.store.getState();
    const favoritesCount = state.library.filter((item) => item.favorite).length;
    view.innerHTML = `
      <div class="lib-view">
        <div class="view-head">
          <div>
            <p class="view-kicker">Módulo 03 · Conocimiento personal</p>
            <h2 class="view-title">Biblioteca</h2>
            <p class="view-desc">Fragmentos de código, comandos, apuntes, prompts y recursos en un único lugar. ${state.library.length} ${state.library.length === 1 ? 'elemento guardado' : 'elementos guardados'} · ${favoritesCount} ${favoritesCount === 1 ? 'favorito' : 'favoritos'}.</p>
          </div>
          <div class="view-actions">
            <button class="btn btn-primary" type="button" data-action="new-item"><i data-lucide="plus"></i>Nuevo elemento</button>
          </div>
        </div>
        ${toolbarHtml()}
        <div class="lib-list" id="libraryList">${listHtml()}</div>
      </div>`;
    Nexus.icons.refresh();
  }

  function updateList() {
    const view = root();
    if (!view) return;
    const list = $('#libraryList', view);
    if (!list) { renderView(view); return; }
    list.innerHTML = listHtml();
    const clearBtn = $('.lib-clear', view);
    if (clearBtn) clearBtn.hidden = !hasActiveFilters();
    Nexus.icons.refresh();
  }

  /* ---------- Selector de tipo ---------- */
  function openTypePicker() {
    const cards = LIBRARY_TYPE_ORDER.map((type) => {
      const meta = LIBRARY_TYPES[type];
      return `
        <button class="type-pick-card" type="button" data-pick-type="${type}" style="--type-rgb:${meta.rgb}">
          <span class="type-pick-icon"><i data-lucide="${meta.icon}"></i></span>
          <span class="type-pick-text">
            <span class="type-pick-name">${escapeHtml(meta.label)}</span>
            <span class="type-pick-desc">${escapeHtml(TYPE_DESCRIPTIONS[type])}</span>
          </span>
          <i data-lucide="arrow-right" class="type-pick-arrow"></i>
        </button>`;
    }).join('');
    const modal = Nexus.modal.open(`
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal modal-lg" role="dialog" aria-modal="true" aria-labelledby="typePickTitle">
          <div class="modal-head">
            <span class="modal-head-icon"><i data-lucide="plus"></i></span>
            <div class="modal-head-text">
              <p class="modal-eyebrow">Biblioteca</p>
              <h2 class="modal-title" id="typePickTitle">¿Qué quieres guardar?</h2>
              <p class="modal-sub">Elige un tipo de elemento. Podrás cambiar cualquier campo más tarde.</p>
            </div>
            <button class="icon-btn modal-close" type="button" data-modal-close aria-label="Cerrar"><i data-lucide="x"></i></button>
          </div>
          <div class="modal-body">
            <div class="type-pick-grid">${cards}</div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-ghost" type="button" data-modal-close>Cancelar</button>
          </div>
        </div>
      </div>`);
    if (!modal) return;
    modal.querySelectorAll('[data-modal-close]').forEach((btn) => btn.addEventListener('click', () => Nexus.modal.close()));
    modal.querySelectorAll('[data-pick-type]').forEach((btn) => btn.addEventListener('click', () => openEditor(btn.dataset.pickType, null)));
  }

  /* ---------- Editor (crear / editar) ---------- */
  function fieldErrorHtml(name) {
    return `<p class="field-error" data-error-for="${name}"><i data-lucide="circle-alert"></i><span></span></p>`;
  }

  function datalistHtml(id, options) {
    return `<datalist id="${id}">${options.map((value) => `<option value="${escapeHtml(value)}"></option>`).join('')}</datalist>`;
  }

  function editorFieldsHtml(type, item) {
    const isNew = !item;
    const value = {
      title: item ? item.title : '',
      description: item && item.description ? item.description : '',
      category: item ? item.category || '' : '',
      tags: item ? serializeTags(item.tags || []) : '',
      language: item && item.language ? item.language : '',
      code: item && item.code ? item.code : '',
      command: item && item.command ? item.command : '',
      content: item && item.content ? item.content : '',
      tool: item && item.tool ? item.tool : '',
      url: item && item.url ? item.url : '',
    };
    const titleLabel = type === 'command' ? 'Nombre del comando' : 'Título';
    const existingCategories = categoriesFromLibrary();
    const existingTools = Array.from(new Set(TOOLS.concat(Nexus.store.getState().library.filter((i) => i.type === 'prompt' && i.tool).map((i) => i.tool))));

    const titleField = `
      <div class="field span-2">
        <label class="field-label" for="fTitle">${titleLabel} <span class="required-mark" aria-hidden="true">*</span></label>
        <input class="input" id="fTitle" name="title" type="text" maxlength="140" required autocomplete="off" data-autofocus value="${escapeHtml(value.title)}" placeholder="${type === 'command' ? 'p. ej. Buscar archivos grandes' : type === 'prompt' ? 'p. ej. Revisión de código senior' : type === 'resource' ? 'p. ej. Documentación de MDN' : 'Escribe un título claro'}">
        ${fieldErrorHtml('title')}
      </div>`;

    const categoryField = `
      <div class="field">
        <label class="field-label" for="fCategory">Categoría <span class="optional">Opcional</span></label>
        <input class="input" id="fCategory" name="category" type="text" maxlength="48" list="libCategoryList" value="${escapeHtml(value.category)}" placeholder="p. ej. JavaScript, Redes, Diseño…" autocomplete="off">
        ${datalistHtml('libCategoryList', existingCategories)}
      </div>`;

    const tagsField = `
      <div class="field span-2">
        <label class="field-label" for="fTags">Etiquetas <span class="optional">Opcional · separadas por comas</span></label>
        <input class="input" id="fTags" name="tags" type="text" maxlength="220" value="${escapeHtml(value.tags)}" placeholder="utilidades, dom, rendimiento" autocomplete="off">
        <p class="field-hint">Hasta 10 etiquetas. Se usarán para filtrar y buscar.</p>
      </div>`;

    const descriptionField = `
      <div class="field span-2">
        <label class="field-label" for="fDescription">Descripción <span class="optional">Opcional</span></label>
        <textarea class="textarea" id="fDescription" name="description" rows="2" maxlength="1600" placeholder="${escapeHtml(LIBRARY_TYPES[type].descPlaceholder)}">${escapeHtml(value.description)}</textarea>
      </div>`;

    let specific = '';
    let commonMid = '';

    if (type === 'snippet') {
      commonMid = `
        <div class="field">
          <label class="field-label" for="fLanguage">Lenguaje</label>
          <input class="input" id="fLanguage" name="language" type="text" maxlength="28" list="libLanguageList" value="${escapeHtml(value.language)}" placeholder="javascript, python, bash…" autocomplete="off">
          ${datalistHtml('libLanguageList', LANGUAGES)}
        </div>
        ${categoryField}`;
      specific = `
        <div class="field span-2">
          <label class="field-label" for="fCode">Código <span class="required-mark" aria-hidden="true">*</span></label>
          <textarea class="textarea textarea-code" id="fCode" name="code" rows="10" spellcheck="false" required placeholder="// Pega aquí tu código…">${escapeHtml(value.code)}</textarea>
          ${fieldErrorHtml('code')}
        </div>
        ${descriptionField}`;
    } else if (type === 'command') {
      commonMid = categoryField;
      specific = `
        <div class="field span-2">
          <label class="field-label" for="fCommand">Comando <span class="required-mark" aria-hidden="true">*</span></label>
          <textarea class="textarea textarea-mono" id="fCommand" name="command" rows="2" spellcheck="false" required placeholder="p. ej. git status --short">${escapeHtml(value.command)}</textarea>
          ${fieldErrorHtml('command')}
        </div>
        ${descriptionField}`;
    } else if (type === 'note' || type === 'prompt') {
      if (type === 'prompt') {
        commonMid = `
          ${categoryField}
          <div class="field">
            <label class="field-label" for="fTool">Herramienta asociada <span class="optional">Opcional</span></label>
            <input class="input" id="fTool" name="tool" type="text" maxlength="48" list="libToolList" value="${escapeHtml(value.tool)}" placeholder="ChatGPT, Claude, Gemini…" autocomplete="off">
            ${datalistHtml('libToolList', existingTools)}
          </div>`;
      } else {
        commonMid = categoryField;
      }
      specific = `
        <div class="field span-2">
          <div class="md-field-head">
            <label class="field-label" for="fContent">Contenido <span class="required-mark" aria-hidden="true">*</span></label>
            <div class="md-tabs" role="tablist" aria-label="Modo de edición">
              <button class="tool-tab is-active" type="button" data-md-tab="edit" role="tab" aria-selected="true">Editar</button>
              <button class="tool-tab" type="button" data-md-tab="preview" role="tab" aria-selected="false">Vista previa</button>
            </div>
          </div>
          <textarea class="textarea textarea-mono md-editor-textarea" id="fContent" name="content" rows="12" spellcheck="false" required placeholder="${type === 'note' ? '## Título de la nota\n\n- Idea principal\n- Siguiente paso\n\n> Un recordatorio importante.' : 'Actúa como…\n\nContexto: {{describe el problema}}\nFormato de salida:\n- Punto 1\n- Punto 2'}">${escapeHtml(value.content)}</textarea>
          <div class="md-preview md editor-preview" id="editorPreviewPane" hidden></div>
          ${fieldErrorHtml('content')}
          <p class="field-hint">Markdown: encabezados, listas, tareas, negrita, cursiva, citas, tablas, código y enlaces http(s).</p>
        </div>`;
    } else if (type === 'resource') {
      specific = `
        <div class="field span-2">
          <label class="field-label" for="fUrl">URL <span class="required-mark" aria-hidden="true">*</span></label>
          <div class="input-icon">
            <i data-lucide="link"></i>
            <input class="input" id="fUrl" name="url" type="url" maxlength="600" required placeholder="https://ejemplo.com" value="${escapeHtml(value.url)}" autocomplete="off" spellcheck="false">
          </div>
          ${fieldErrorHtml('url')}
          <p class="field-hint">Solo se permiten direcciones http y https. Si omites el protocolo se añadirá https://.</p>
        </div>
        ${descriptionField}
        ${categoryField}`;
    }

    const order = type === 'snippet'
      ? `${titleField}${commonMid}${specific}${tagsField}`
      : type === 'command' || type === 'note' || type === 'prompt'
        ? `${titleField}${commonMid}${specific}${tagsField}`
        : `${titleField}${specific}${tagsField}`;
    return `<div class="form-grid lib-editor-grid">${order}</div>`;
  }

  function openEditor(type, item) {
    const meta = LIBRARY_TYPES[type];
    if (!meta) return;
    const isNew = !item;
    const modal = Nexus.modal.open(`
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal modal-lg" role="dialog" aria-modal="true" aria-labelledby="editorTitle">
          <div class="modal-head">
            <span class="modal-head-icon" style="background:rgba(${meta.rgb},.14);border-color:rgba(${meta.rgb},.32);color:${meta.color}"><i data-lucide="${meta.icon}"></i></span>
            <div class="modal-head-text">
              <p class="modal-eyebrow">Biblioteca · ${escapeHtml(meta.label)}</p>
              <h2 class="modal-title" id="editorTitle">${isNew ? 'Nuevo' : 'Editar'} ${escapeHtml(meta.one)}</h2>
              <p class="modal-sub">${isNew ? 'Rellena solo lo esencial; el resto puedes completarlo cuando quieras.' : 'Los cambios se guardan en este dispositivo.'}</p>
            </div>
            <button class="icon-btn modal-close" type="button" data-modal-close aria-label="Cerrar"><i data-lucide="x"></i></button>
          </div>
          <form id="libraryEditorForm" novalidate>
            <div class="modal-body">${editorFieldsHtml(type, item)}</div>
            <div class="modal-foot">
              <span class="modal-foot-note">Los campos con <span class="required-mark">*</span> son obligatorios</span>
              <button class="btn btn-ghost" type="button" data-modal-close>Cancelar</button>
              <button class="btn btn-primary" type="submit"><i data-lucide="${isNew ? 'plus' : 'save'}"></i>${isNew ? 'Guardar elemento' : 'Guardar cambios'}</button>
            </div>
          </form>
        </div>
      </div>`);
    if (!modal) return;
    const form = $('#libraryEditorForm', modal);
    const contentArea = form.elements.content;
    const previewPane = $('#editorPreviewPane', modal);

    modal.querySelectorAll('[data-modal-close]').forEach((btn) => btn.addEventListener('click', () => Nexus.modal.close()));

    // Pestañas Editar / Vista previa para apuntes y prompts
    if (contentArea && previewPane) {
      const renderPreview = () => {
        const text = contentArea.value.trim();
        previewPane.innerHTML = text ? Nexus.markdown.render(text) : '<p class="md-preview-empty">Nada que previsualizar todavía. Escribe algo en la pestaña «Editar».</p>';
      };
      modal.querySelectorAll('[data-md-tab]').forEach((tab) => {
        tab.addEventListener('click', () => {
          const mode = tab.dataset.mdTab;
          modal.querySelectorAll('[data-md-tab]').forEach((btn) => {
            const active = btn === tab;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-selected', String(active));
          });
          if (mode === 'preview') {
            renderPreview();
            contentArea.hidden = true;
            previewPane.hidden = false;
          } else {
            previewPane.hidden = true;
            contentArea.hidden = false;
            contentArea.focus();
          }
        });
      });
      contentArea.addEventListener('input', () => {
        if (!previewPane.hidden) renderPreview();
        setError('content', '');
      });
    }

    function setError(name, message) {
      const err = form.querySelector(`[data-error-for="${name}"]`);
      const input = form.querySelector(`[name="${name}"]`);
      if (err) {
        err.classList.toggle('is-visible', Boolean(message));
        const span = err.querySelector('span');
        if (span) span.textContent = message || '';
      }
      if (input) {
        if (message) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
      }
    }

    ['title', 'code', 'command', 'content', 'url'].forEach((name) => {
      const input = form.querySelector(`[name="${name}"]`);
      if (input) input.addEventListener('input', () => setError(name, ''));
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      ['title', 'code', 'command', 'content', 'url'].forEach((name) => setError(name, ''));
      const data = {
        title: form.elements.title.value.trim(),
        description: form.elements.description ? form.elements.description.value.trim() : (item ? item.description || '' : ''),
        category: form.elements.category ? form.elements.category.value.trim() : '',
        tags: parseTags(form.elements.tags.value),
        language: form.elements.language ? form.elements.language.value.trim().toLowerCase() : '',
        code: form.elements.code ? form.elements.code.value.replace(/\r\n/g, '\n') : '',
        command: form.elements.command ? form.elements.command.value.trim() : '',
        content: form.elements.content ? form.elements.content.value.replace(/\r\n/g, '\n').trim() : '',
        tool: form.elements.tool ? form.elements.tool.value.trim() : '',
        url: form.elements.url ? form.elements.url.value.trim() : '',
      };

      let firstInvalid = null;
      const fail = (name, message) => { setError(name, message); if (!firstInvalid) firstInvalid = form.querySelector(`[name="${name}"]`); };
      if (!data.title) fail('title', 'El título es obligatorio.');
      else if (data.title.length > 140) fail('title', 'El título no puede superar los 140 caracteres.');
      if (type === 'snippet' && !data.code.trim()) fail('code', 'Escribe o pega el código del fragmento.');
      if (type === 'command' && !data.command) fail('command', 'El comando es obligatorio.');
      if ((type === 'note' || type === 'prompt') && !data.content) fail('content', 'El contenido es obligatorio.');
      if (type === 'resource') {
        if (!data.url) fail('url', 'La URL es obligatoria.');
        else {
          const normalized = normalizeUrl(data.url);
          if (!normalized) fail('url', 'Introduce una URL válida, por ejemplo https://ejemplo.com.');
          else data.url = normalized;
        }
      }
      if (firstInvalid) {
        const pane = firstInvalid.closest('[hidden]');
        if (pane) {
          const editTab = modal.querySelector('[data-md-tab="edit"]');
          if (editTab) editTab.click();
        }
        firstInvalid.focus();
        return;
      }
      saveFromEditor(type, item || null, data);
    });
  }

  function saveFromEditor(type, original, data) {
    const meta = LIBRARY_TYPES[type];
    const isNew = !original;
    const now = nowIso();
    const savedId = isNew ? uid() : original.id;

    const ok = Nexus.store.commit((draft) => {
      let record = null;
      if (isNew) {
        record = { id: savedId, type, title: data.title, description: data.description, category: data.category, tags: data.tags, favorite: false, isSample: false, createdAt: now, updatedAt: now };
        draft.library.unshift(record);
        Nexus.store.pushActivity(draft, 'library', `Guardaste el ${meta.one} «${data.title}»`, 'biblioteca');
      } else {
        record = draft.library.find((entry) => entry.id === original.id);
        if (!record) throw new Error('El elemento ya no existe. Puede que se haya eliminado.');
        Nexus.store.pushActivity(draft, 'library', `Editaste el ${meta.one} «${data.title}»`, 'biblioteca');
      }
      record.title = data.title;
      record.description = data.description;
      record.category = data.category;
      record.tags = data.tags;
      record.updatedAt = now;
      if (type === 'snippet') {
        record.code = data.code.replace(/\s+$/, '');
        record.language = data.language || 'texto';
      } else if (type === 'command') {
        record.command = data.command.replace(/\s*\n+\s*/g, ' ');
      } else if (type === 'note') {
        record.content = data.content;
      } else if (type === 'prompt') {
        record.content = data.content;
        record.tool = data.tool;
      } else if (type === 'resource') {
        record.url = data.url;
      }
      return true;
    }, { source: 'library', errorMessage: isNew ? 'No se pudo guardar el elemento.' : 'No se pudieron guardar los cambios.' });

    if (!ok) return;
    Nexus.modal.close();
    if (isNew) {
      resetFilters();
      renderView(root());
    }
    Nexus.app.highlightRecord('biblioteca', savedId);
    Nexus.toast(isNew ? 'Elemento guardado' : 'Cambios guardados', isNew ? `${meta.label} «${data.title}» añadido a tu Biblioteca.` : `Se actualizó «${data.title}».`, 'success');
  }

  /* ---------- Detalle ---------- */
  function detailBodyHtml(item) {
    const meta = LIBRARY_TYPES[item.type];
    const tags = (item.tags || []).map((tag) => `<button class="tag is-clickable" type="button" data-detail-tag="${escapeHtml(tag)}" title="Filtrar por etiqueta">#${escapeHtml(tag)}</button>`).join('');
    let body = '';
    if (item.type === 'snippet') {
      body = `
        <div class="code-block-wrap">
          <div class="code-block-bar">
            <span class="mono code-lang-label">${escapeHtml(item.language || 'texto')}</span>
            <button class="copy-inline" type="button" data-detail-copy><i data-lucide="copy"></i>Copiar código</button>
          </div>
          <pre class="tool-code detail-code"><code>${Nexus.highlight.code(item.code, item.language)}</code></pre>
        </div>`;
    } else if (item.type === 'command') {
      body = `
        <div class="cmd-detail">
          <div class="cmd-detail-head">
            <span class="mono">$ comando</span>
            <button class="copy-inline" type="button" data-detail-copy><i data-lucide="copy"></i>Copiar comando</button>
          </div>
          <code>${escapeHtml(item.command)}</code>
        </div>`;
    } else if (item.type === 'note' || item.type === 'prompt') {
      body = `<div class="md detail-md">${Nexus.markdown.render(item.content || '')}</div>`;
    } else if (item.type === 'resource') {
      body = `
        <div class="resource-detail">
          <span class="resource-detail-icon"><i data-lucide="globe"></i></span>
          <div class="resource-detail-text">
            <span class="resource-detail-host">${escapeHtml(getHostname(item.url))}</span>
            <span class="resource-detail-url">${escapeHtml(item.url)}</span>
          </div>
          <button class="btn btn-primary btn-sm" type="button" data-detail-open><i data-lucide="external-link"></i>Abrir enlace</button>
        </div>`;
    }
    const description = item.description ? `<p class="detail-desc">${escapeHtml(item.description)}</p>` : '';
    return `
      <div class="meta-row detail-chips">
        <span class="badge badge-type" style="--type-rgb:${meta.rgb}"><i data-lucide="${meta.icon}"></i>${escapeHtml(meta.label)}</span>
        ${item.category ? `<span class="chip"><i data-lucide="folder"></i>${escapeHtml(item.category)}</span>` : ''}
        ${item.type === 'prompt' && item.tool ? `<span class="chip"><i data-lucide="sparkles"></i>${escapeHtml(item.tool)}</span>` : ''}
        ${item.type === 'snippet' && item.language ? `<span class="chip"><i data-lucide="code-2"></i>${escapeHtml(item.language)}</span>` : ''}
        ${item.isSample ? '<span class="sample-badge">Ejemplo</span>' : ''}
      </div>
      ${description}
      ${body}
      ${item.type === 'note' || item.type === 'prompt' ? `<div class="detail-copy-row"><button class="copy-inline" type="button" data-detail-copy><i data-lucide="copy"></i>${item.type === 'prompt' ? 'Copiar prompt completo' : 'Copiar contenido'}</button></div>` : ''}
      ${tags ? `<div class="lib-card-tags detail-tags">${tags}</div>` : ''}
      <div class="detail-dates">
        <span><i data-lucide="calendar-plus"></i>Creado el ${escapeHtml(formatLongDate(new Date(item.createdAt)))}</span>
        <span><i data-lucide="refresh-cw"></i>Actualizado el ${escapeHtml(formatDateTime(item.updatedAt))}</span>
      </div>`;
  }

  function openDetail(id) {
    const item = getItem(id);
    if (!item) { Nexus.toast('Elemento no encontrado', 'Puede que se haya eliminado.', 'warning'); return; }
    const meta = LIBRARY_TYPES[item.type];
    const modal = Nexus.modal.open(`
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal modal-lg" role="dialog" aria-modal="true" aria-labelledby="detailTitle">
          <div class="modal-head">
            <span class="modal-head-icon" style="background:rgba(${meta.rgb},.14);border-color:rgba(${meta.rgb},.32);color:${meta.color}"><i data-lucide="${meta.icon}"></i></span>
            <div class="modal-head-text">
              <p class="modal-eyebrow">Biblioteca · ${escapeHtml(meta.label)}</p>
              <h2 class="modal-title" id="detailTitle">${escapeHtml(item.title)}</h2>
            </div>
            <button class="icon-btn lib-detail-fav${item.favorite ? ' is-active' : ''}" type="button" data-detail-fav aria-pressed="${item.favorite}" aria-label="${item.favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}" title="${item.favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}"><i data-lucide="star"></i></button>
            <button class="icon-btn modal-close" type="button" data-modal-close aria-label="Cerrar"><i data-lucide="x"></i></button>
          </div>
          <div class="modal-body detail-body" id="detailBody">${detailBodyHtml(item)}</div>
          <div class="modal-foot detail-foot">
            <button class="btn btn-ghost btn-sm lib-detail-delete" type="button" data-detail-delete><i data-lucide="trash-2"></i>Eliminar</button>
            <span class="detail-foot-spacer"></span>
            <button class="btn btn-ghost btn-sm" type="button" data-detail-duplicate><i data-lucide="copy-plus"></i>Duplicar</button>
            <button class="btn btn-primary btn-sm" type="button" data-detail-edit><i data-lucide="pencil"></i>Editar</button>
          </div>
        </div>
      </div>`);
    if (!modal) return;

    const bindDetailTagButtons = (scope) => {
      scope.querySelectorAll('[data-detail-tag]').forEach((tagBtn) => {
        tagBtn.addEventListener('click', () => {
          const tag = tagBtn.dataset.detailTag;
          Nexus.modal.close();
          filters = { ...DEFAULT_FILTERS, tag };
          renderView(root());
          Nexus.toast('Filtro aplicado', `Mostrando elementos con la etiqueta #${tag}.`, 'info', 2400);
        });
      });
    };
    bindDetailTagButtons(modal);
    modal.querySelectorAll('[data-modal-close]').forEach((btn) => btn.addEventListener('click', () => Nexus.modal.close()));

    const copyBtn = modal.querySelector('[data-detail-copy]');
    if (copyBtn) copyBtn.addEventListener('click', () => copyItem(item.id));

    const openBtn = modal.querySelector('[data-detail-open]');
    if (openBtn) openBtn.addEventListener('click', () => Nexus.app.openExternal(item.url));

    const favBtn = modal.querySelector('[data-detail-fav]');
    if (favBtn) {
      favBtn.addEventListener('click', () => {
        const next = toggleFavorite(item.id);
        if (next === null) return;
        favBtn.classList.toggle('is-active', next);
        favBtn.setAttribute('aria-pressed', String(next));
        favBtn.setAttribute('aria-label', next ? 'Quitar de favoritos' : 'Añadir a favoritos');
        favBtn.title = next ? 'Quitar de favoritos' : 'Añadir a favoritos';
      });
    }
    const deleteBtn = modal.querySelector('[data-detail-delete]');
    if (deleteBtn) deleteBtn.addEventListener('click', () => deleteItem(item.id));
    const dupBtn = modal.querySelector('[data-detail-duplicate]');
    if (dupBtn) dupBtn.addEventListener('click', () => { Nexus.modal.close(); duplicateItem(item.id); });
    const editBtn = modal.querySelector('[data-detail-edit]');
    if (editBtn) editBtn.addEventListener('click', () => { Nexus.modal.close(); openEditor(item.type, getItem(item.id) || item); });
  }

  /* ---------- Acciones sobre elementos ---------- */
  function copyValueFor(item) {
    if (item.type === 'snippet') return { value: item.code, label: 'Código' };
    if (item.type === 'command') return { value: item.command, label: 'Comando' };
    if (item.type === 'note') return { value: item.content, label: 'Apunte (Markdown)' };
    if (item.type === 'prompt') return { value: item.content, label: 'Prompt completo' };
    return { value: item.url, label: 'URL' };
  }

  function copyItem(id) {
    const item = getItem(id);
    if (!item) return;
    const { value, label } = copyValueFor(item);
    Nexus.copy(value, label);
  }

  function toggleFavorite(id) {
    let next = false;
    const ok = Nexus.store.commit((draft) => {
      const record = draft.library.find((entry) => entry.id === id);
      if (!record) return false;
      record.favorite = !record.favorite;
      next = record.favorite;
      return true;
    }, { source: 'library', errorMessage: 'No se pudo actualizar el favorito.' });
    if (!ok) return null;
    Nexus.toast(next ? 'Añadido a favoritos' : 'Quitado de favoritos', next ? 'Lo encontrarás al activar «Solo favoritos».' : 'El elemento sigue guardado en tu Biblioteca.', 'info', 2200);
    return next;
  }

  function duplicateItem(id) {
    const source = getItem(id);
    if (!source) return;
    const meta = LIBRARY_TYPES[source.type];
    const copy = JSON.parse(JSON.stringify(source));
    copy.id = uid();
    copy.title = truncate(`${source.title} (copia)`, 140);
    copy.favorite = false;
    copy.isSample = false;
    copy.createdAt = nowIso();
    copy.updatedAt = copy.createdAt;
    const ok = Nexus.store.commit((draft) => {
      draft.library.unshift(copy);
      Nexus.store.pushActivity(draft, 'library', `Duplicaste el ${meta.one} «${source.title}»`, 'biblioteca');
      return true;
    }, { source: 'library', errorMessage: 'No se pudo duplicar el elemento.' });
    if (!ok) return;
    resetFilters();
    renderView(root());
    Nexus.app.highlightRecord('biblioteca', copy.id);
    Nexus.toast('Elemento duplicado', `Se creó «${copy.title}».`, 'success');
  }

  async function deleteItem(id) {
    const item = getItem(id);
    if (!item) return;
    const meta = LIBRARY_TYPES[item.type];
    const confirmed = await Nexus.modal.confirm({
      title: `¿Eliminar «${truncate(item.title, 60)}»?`,
      message: `Se eliminará este ${meta.one} de tu Biblioteca de forma permanente.`,
      note: 'Esta acción no se puede deshacer. Si solo quieres ocultarlo de las búsquedas, considera quitar la etiqueta o cambiar su categoría.',
      confirmLabel: 'Eliminar',
      icon: 'trash-2',
      danger: true,
    });
    if (!confirmed) return;
    const ok = Nexus.store.commit((draft) => {
      const index = draft.library.findIndex((entry) => entry.id === id);
      if (index < 0) throw new Error('El elemento ya no existe.');
      draft.library.splice(index, 1);
      Nexus.store.pushActivity(draft, 'library', `Eliminaste el ${meta.one} «${item.title}»`, 'biblioteca');
      return true;
    }, { source: 'library', errorMessage: 'No se pudo eliminar el elemento.' });
    if (ok) Nexus.toast('Elemento eliminado', `«${item.title}» se eliminó de la Biblioteca.`, 'success');
  }

  /* ---------- Eventos del módulo ---------- */
  function handleClick(event) {
    const view = root();
    if (!view || !view.contains(event.target)) return;
    const actionEl = event.target.closest('[data-action]');
    if (!actionEl) {
      const card = event.target.closest('.lib-card');
      if (card && !event.target.closest('button, a, input, select, textarea')) openDetail(card.dataset.recordId);
      return;
    }
    const action = actionEl.dataset.action;
    const id = actionEl.dataset.id;
    if (action === 'new-item') { event.preventDefault(); openTypePicker(); }
    else if (action === 'go-settings') { event.preventDefault(); Nexus.app.navigate('configuracion'); }
    else if (action === 'filter-type') {
      filters.type = actionEl.dataset.type;
      $$('[data-action="filter-type"]', view).forEach((btn) => {
        const active = btn.dataset.type === filters.type;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      updateList();
    } else if (action === 'toggle-favorites-only') {
      filters.favoritesOnly = !filters.favoritesOnly;
      actionEl.classList.toggle('btn-soft', filters.favoritesOnly);
      actionEl.classList.toggle('btn-ghost', !filters.favoritesOnly);
      actionEl.setAttribute('aria-pressed', String(filters.favoritesOnly));
      updateList();
    } else if (action === 'clear-filters') {
      resetFilters();
      renderView(view);
    } else if (action === 'filter-tag') {
      filters.tag = actionEl.dataset.tag || '';
      renderView(view);
    } else if (action === 'toggle-favorite') { toggleFavorite(id); }
    else if (action === 'open-detail') { openDetail(id); }
    else if (action === 'copy-item') { copyItem(id); }
    else if (action === 'duplicate-item') { duplicateItem(id); }
    else if (action === 'edit-item') { const item = getItem(id); if (item) openEditor(item.type, item); }
    else if (action === 'delete-item') { deleteItem(id); }
    else if (action === 'open-resource') { const item = getItem(id); if (item) Nexus.app.openExternal(item.url); }
  }

  function handleInput(event) {
    const view = root();
    if (!view || !view.contains(event.target)) return;
    const target = event.target;
    if (target.id === 'libSearch') {
      filters.search = target.value;
      updateList();
    } else if (target.id === 'libSort') {
      filters.sort = target.value;
      updateList();
    } else if (target.id === 'libCategory') {
      filters.category = target.value;
      updateList();
    } else if (target.id === 'libTag') {
      filters.tag = target.value;
      updateList();
    }
  }

  function refresh() {
    const view = root();
    if (!view) return;
    // Mantiene el foco en el buscador si el usuario está escribiendo
    renderView(view);
    if (filters.search) {
      const input = $('#libSearch', view);
      if (input && document.activeElement === document.body) { /* sin foco que restaurar */ }
    }
  }

  function focus(id) {
    const item = getItem(id);
    if (!item) { Nexus.toast('Elemento no encontrado', 'Puede que se haya eliminado.', 'warning'); return; }
    const visible = visibleItems().some((entry) => entry.id === id);
    if (!visible) {
      resetFilters();
      const view = root();
      if (view) renderView(view);
    }
    requestAnimationFrame(() => Nexus.app.highlightRecord('biblioteca', id));
  }

  function setFilters(partial = {}) {
    filters = { ...DEFAULT_FILTERS, ...partial };
    const view = root();
    if (view) renderView(view);
  }

  Nexus.routes.biblioteca = { title: 'Biblioteca', eyebrow: 'MÓDULO 03 · CONOCIMIENTO PERSONAL' };
  Nexus.modules.biblioteca = {
    render: renderView,
    refresh,
    focus,
    setFilters,
    openCreate: (type) => (type ? openEditor(type, null) : openTypePicker()),
    openEdit: (id) => { const item = getItem(id); if (item) openEditor(item.type, item); },
    openDetail,
    getFilters: () => ({ ...filters }),
  };

  document.addEventListener('click', handleClick);
  document.addEventListener('input', handleInput);
  document.addEventListener('change', handleInput);
  Nexus.bus.on('data:replaced', () => {
    resetFilters();
    if (Nexus.app.getActiveRoute && Nexus.app.getActiveRoute() === 'biblioteca') renderView(root());
  });
})(window.Nexus);
