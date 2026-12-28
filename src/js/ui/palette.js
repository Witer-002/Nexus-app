/* ============================================================
   Búsqueda global (Ctrl/Cmd + K)
   Busca secciones, herramientas, Biblioteca y Proyectos.
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { $, escapeHtml, normalizeText, formatWeekday, truncate } = Nexus.utils;
  const { LIBRARY_TYPES, PROJECT_STATUS, PRIORITIES } = Nexus.schema;

  let isOpen = false;
  let lastFocused = null;
  let items = [];
  let selectedIndex = 0;
  let keyHandler = null;
  let previousActiveModule = null;

  const ROUTE_ICONS = { dashboard: 'layout-dashboard', toolbox: 'blocks', biblioteca: 'library', proyectos: 'folder-kanban', configuracion: 'settings-2' };
  const ROUTE_ORDER = ['dashboard', 'toolbox', 'biblioteca', 'proyectos', 'configuracion'];
  const GROUP_LABELS = { action: 'Acciones', section: 'Secciones', tool: 'Herramientas', library: 'Biblioteca', project: 'Proyectos' };

  function buildActions() {
    return [
      { group: 'action', title: 'Nueva nota', sub: 'Crear un apunte en la Biblioteca', icon: 'notebook-pen', rgb: '251,191,36', run: () => Nexus.app.navigate('biblioteca', { after: () => Nexus.modules.biblioteca.openCreate('note') }), keywords: 'crear nueva nota apunte' },
      { group: 'action', title: 'Nuevo fragmento de código', sub: 'Guardar código reutilizable', icon: 'code-2', rgb: '96,165,250', run: () => Nexus.app.navigate('biblioteca', { after: () => Nexus.modules.biblioteca.openCreate('snippet') }), keywords: 'crear nuevo snippet codigo' },
      { group: 'action', title: 'Nuevo proyecto', sub: 'Registrar un proyecto personal', icon: 'folder-plus', rgb: '244,114,182', run: () => Nexus.app.navigate('proyectos', { after: () => Nexus.modules.proyectos.openCreate() }), keywords: 'crear nuevo proyecto' },
      { group: 'action', title: 'Exportar copia de seguridad', sub: 'Configuración · Datos', icon: 'download', rgb: '52,211,153', run: () => Nexus.app.navigate('configuracion'), keywords: 'exportar backup copia seguridad' },
    ];
  }

  function buildSections() {
    return ROUTE_ORDER.map((route) => {
      const meta = Nexus.routes[route] || { title: route, eyebrow: '' };
      return { group: 'section', title: meta.title, sub: meta.eyebrow || 'Sección de NEXUS', icon: ROUTE_ICONS[route], rgb: '66,191,255', tag: 'Ir', run: () => Nexus.app.navigate(route), keywords: 'seccion ir navegar ' + route };
    });
  }

  function buildTools() {
    return (Nexus.toolCatalog || []).map((tool) => ({
      group: 'tool', title: tool.name, sub: `${tool.categoryLabel} · ${tool.short}`, icon: tool.icon, rgb: tool.rgb, tag: 'Abrir',
      run: () => Nexus.app.navigate('toolbox', { tool: tool.id }), keywords: tool.keywords || '',
    }));
  }

  function buildLibrary(state) {
    return state.library.map((item) => {
      const meta = LIBRARY_TYPES[item.type];
      let sub = `${meta.label}`;
      if (item.category) sub += ` · ${item.category}`;
      if (item.type === 'resource') sub += ` · ${Nexus.utils.getHostname(item.url)}`;
      else if (item.type === 'command') sub += ` · ${truncate(item.command, 60)}`;
      return {
        group: 'library', title: item.title, sub, icon: meta.icon, rgb: meta.rgb, tag: meta.label,
        run: () => Nexus.app.focusRecord('biblioteca', item.id),
        keywords: [item.description, item.category, item.language, item.tool, item.command, item.content, (item.tags || []).join(' ')].join(' '),
      };
    });
  }

  function buildProjects(state) {
    return state.projects.map((project) => {
      const status = PROJECT_STATUS[project.status];
      return {
        group: 'project', title: project.name, sub: `${status.label} · Prioridad ${PRIORITIES[project.priority].label.toLowerCase()} · ${project.progress}%`,
        icon: 'folder-kanban', rgb: status.rgb, tag: 'Proyecto',
        run: () => Nexus.app.focusRecord('proyectos', project.id),
        keywords: [project.description, status.label, PRIORITIES[project.priority].label, (project.checklist || []).map((item) => item.text).join(' '), 'proyecto'].join(' '),
      };
    });
  }

  function scoreEntry(entry, query, words) {
    const title = normalizeText(entry.title);
    const haystack = normalizeText(`${entry.title} ${entry.sub} ${entry.tag || ''} ${entry.keywords || ''}`);
    if (!words.every((word) => haystack.includes(word))) return -1;
    let score = 0;
    if (title === query) score += 60;
    else if (title.startsWith(query)) score += 40;
    else if (title.includes(query)) score += 25;
    entry.title.split(/\s+/).forEach((token) => { if (normalizeText(token).startsWith(query)) score += 8; });
    if (entry.group === 'section') score += 14;
    if (entry.group === 'action' && !query) score += 6;
    return score;
  }

  function computeItems(rawQuery) {
    const query = normalizeText(rawQuery.trim());
    const words = query.split(/\s+/).filter(Boolean);
    const state = Nexus.store.getState();
    const groups = {
      action: buildActions(), section: buildSections(), tool: buildTools(),
      library: buildLibrary(state), project: buildProjects(state),
    };
    const limits = { action: 4, section: 5, tool: 6, library: 7, project: 6 };
    const result = [];
    Object.keys(groups).forEach((groupKey) => {
      let list = groups[groupKey];
      if (query) {
        list = list.map((entry) => ({ entry, score: scoreEntry(entry, query, words) }))
          .filter((pair) => pair.score >= 0)
          .sort((a, b) => b.score - a.score)
          .map((pair) => pair.entry);
      } else if (groupKey === 'action') {
        list = list.slice(0, 3);
      } else {
        list = list.slice(0, 3);
      }
      list.slice(0, limits[groupKey]).forEach((entry) => result.push({ ...entry, groupLabel: GROUP_LABELS[groupKey] }));
    });
    return result;
  }

  function resultsHtml(rawQuery) {
    if (!items.length) {
      return `
        <div class="palette-empty">
          <i data-lucide="search-x"></i>
          <p class="palette-empty-title">Sin resultados para «${escapeHtml(rawQuery.trim())}»</p>
          <p class="palette-empty-text">Prueba con el nombre de una herramienta, etiqueta o proyecto.</p>
        </div>`;
    }
    let html = '';
    let lastGroup = null;
    items.forEach((item, index) => {
      if (item.groupLabel !== lastGroup) {
        if (lastGroup !== null) html += '</div>';
        html += `<p class="palette-section-label">${escapeHtml(item.groupLabel)}</p><div role="group">`;
        lastGroup = item.groupLabel;
      }
      html += `
        <button class="palette-item${index === selectedIndex ? ' is-selected' : ''}" type="button" role="option" id="paletteItem-${index}" aria-selected="${index === selectedIndex}" data-index="${index}" style="--item-rgb:${item.rgb}">
          <span class="palette-item-icon"><i data-lucide="${item.icon}"></i></span>
          <span class="palette-item-body">
            <span class="palette-item-title">${escapeHtml(item.title)}</span>
            <span class="palette-item-sub">${escapeHtml(item.sub)}</span>
          </span>
          ${item.tag ? `<span class="palette-item-tag">${escapeHtml(item.tag)}</span>` : ''}
          <span class="palette-item-enter"><i data-lucide="corner-down-left"></i></span>
        </button>`;
    });
    if (lastGroup !== null) html += '</div>';
    return html;
  }

  function updateSelection(scroll = true) {
    const root = $('#paletteRoot');
    if (!root) return;
    root.querySelectorAll('.palette-item').forEach((el) => {
      const active = Number(el.dataset.index) === selectedIndex;
      el.classList.toggle('is-selected', active);
      el.setAttribute('aria-selected', String(active));
    });
    const input = $('#paletteInput', root);
    if (input && items[selectedIndex]) input.setAttribute('aria-activedescendant', `paletteItem-${selectedIndex}`);
    if (scroll) {
      const selected = root.querySelector('.palette-item.is-selected');
      if (selected) selected.scrollIntoView({ block: 'nearest' });
    }
  }

  function renderResults(rawQuery) {
    const root = $('#paletteRoot');
    if (!root) return;
    const results = $('#paletteResults', root);
    if (!results) return;
    items = computeItems(rawQuery);
    selectedIndex = 0;
    results.innerHTML = resultsHtml(rawQuery);
    results.scrollTop = 0;
    Nexus.icons.refresh();
    updateSelection(false);
  }

  function close() {
    if (!isOpen) return;
    const root = $('#paletteRoot');
    if (keyHandler) document.removeEventListener('keydown', keyHandler, true);
    keyHandler = null;
    root.innerHTML = '';
    isOpen = false;
    document.body.classList.remove('has-palette-open');
    if (Nexus.ui.syncBodyLock) Nexus.ui.syncBodyLock();
    else document.body.classList.toggle('has-overlay', Boolean($('#modalRoot').firstElementChild));
    if (lastFocused && document.contains(lastFocused)) {
      try { lastFocused.focus({ preventScroll: true }); } catch (error) { /* sin foco */ }
    }
    lastFocused = null;
    // Si la vista activa cambió mientras la paleta estaba abierta, refrescar el módulo
    if (previousActiveModule !== Nexus.app.getActiveRoute()) {
      previousActiveModule = Nexus.app.getActiveRoute();
      const mod = Nexus.modules[previousActiveModule];
      if (mod) {
        if (typeof mod.refresh === 'function') mod.refresh(); else mod.render($('#view-' + previousActiveModule));
      }
      Nexus.app.refreshChrome();
    }
  }

  function execute(index) {
    const item = items[index];
    if (!item) return;
    close();
    // Esperar a que el hash cambie y se pinte la vista destino
    setTimeout(() => { try { item.run(); } catch (error) { console.error('NEXUS: error en acción de paleta', error); } }, 0);
  }

  function open(initialQuery = '') {
    if (isOpen) {
      const input = $('#paletteInput');
      if (input) { input.focus(); if (initialQuery) { input.value = initialQuery; renderResults(initialQuery); } }
      return;
    }
    const root = $('#paletteRoot');
    if (!root) return;
    isOpen = true;
    lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    previousActiveModule = Nexus.app.getActiveRoute ? Nexus.app.getActiveRoute() : '';
    root.innerHTML = `
      <div class="palette-backdrop" data-palette-backdrop>
        <div class="palette" role="dialog" aria-modal="true" aria-label="Búsqueda global">
          <div class="palette-search">
            <i data-lucide="search"></i>
            <input class="palette-input" id="paletteInput" type="text" placeholder="Buscar secciones, herramientas, notas, proyectos…" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="paletteResults" aria-autocomplete="list">
            <kbd class="palette-esc">Esc</kbd>
          </div>
          <div class="palette-results" id="paletteResults" role="listbox" aria-label="Resultados"></div>
          <div class="palette-foot">
            <div class="palette-keys">
              <span><kbd class="key">↑</kbd><kbd class="key">↓</kbd> navegar</span>
              <span><kbd class="key">Enter</kbd> abrir</span>
              <span><kbd class="key">Esc</kbd> cerrar</span>
            </div>
            <span>Búsqueda local · sin conexión</span>
          </div>
        </div>
      </div>`;
    Nexus.icons.refresh();
    if (Nexus.ui.syncBodyLock) Nexus.ui.syncBodyLock(); else document.body.classList.add('has-overlay');
    const input = $('#paletteInput', root);
    const backdrop = $('[data-palette-backdrop]', root);
    const results = $('#paletteResults', root);
    input.value = initialQuery;
    renderResults(initialQuery);

    backdrop.addEventListener('mousedown', (event) => { if (event.target === backdrop) close(); });
    input.addEventListener('input', () => renderResults(input.value));
    results.addEventListener('click', (event) => {
      const btn = event.target.closest('.palette-item');
      if (btn) execute(Number(btn.dataset.index));
    });
    results.addEventListener('mousemove', (event) => {
      const btn = event.target.closest('.palette-item');
      if (!btn) return;
      const idx = Number(btn.dataset.index);
      if (idx !== selectedIndex) { selectedIndex = idx; updateSelection(false); }
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown') { event.preventDefault(); if (!items.length) return; selectedIndex = (selectedIndex + 1) % items.length; updateSelection(); }
      else if (event.key === 'ArrowUp') { event.preventDefault(); if (!items.length) return; selectedIndex = (selectedIndex - 1 + items.length) % items.length; updateSelection(); }
      else if (event.key === 'Enter') { event.preventDefault(); execute(selectedIndex); }
      else if (event.key === 'Home' && items.length) { event.preventDefault(); selectedIndex = 0; updateSelection(); }
      else if (event.key === 'End' && items.length) { event.preventDefault(); selectedIndex = items.length - 1; updateSelection(); }
    });
    keyHandler = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
    };
    document.addEventListener('keydown', keyHandler, true);
    requestAnimationFrame(() => input.focus());
  }

  Nexus.palette = {
    open,
    close,
    isOpen: () => isOpen,
    refresh: () => {
      if (!isOpen) return;
      const input = $('#paletteInput');
      renderResults(input ? input.value : '');
    },
  };
  Nexus.bus.on('data:replaced', () => { if (isOpen) close(); });
})(window.Nexus);
