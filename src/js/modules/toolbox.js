/* ============================================================
   Módulo Toolbox · catálogo, favoritos y carga bajo demanda
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { $, $$, escapeHtml, normalizeText, debounce } = Nexus.utils;
  const catalog = Nexus.toolCatalog;
  const categories = Nexus.toolCategories;

  let activeToolId = null;
  let cleanup = null;
  let loadToken = 0;
  const scriptPromises = new Map();
  let ui = { search: '', onlyFavorites: false };

  function root() { return $('#view-toolbox'); }

  function loadToolScript(meta) {
    if (Nexus.tools[meta.id] && typeof Nexus.tools[meta.id].mount === 'function') return Promise.resolve(Nexus.tools[meta.id]);
    if (scriptPromises.has(meta.id)) return scriptPromises.get(meta.id);
    const promise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'js/tools/' + meta.file;
      script.async = true;
      script.dataset.toolScript = meta.id;
      script.onload = () => {
        if (Nexus.tools[meta.id] && typeof Nexus.tools[meta.id].mount === 'function') resolve(Nexus.tools[meta.id]);
        else reject(new Error('La herramienta no se registró correctamente.'));
      };
      script.onerror = () => {
        scriptPromises.delete(meta.id);
        script.remove();
        reject(new Error('No se pudo cargar el archivo de la herramienta.'));
      };
      document.head.appendChild(script);
    });
    scriptPromises.set(meta.id, promise);
    return promise;
  }

  function register(definition) {
    if (!definition || !definition.id) throw new Error('Definición de herramienta inválida');
    Nexus.tools[definition.id] = definition;
  }

  function cleanupActive() {
    if (typeof cleanup === 'function') {
      try { cleanup(); } catch (error) { console.error('NEXUS: error al cerrar la herramienta', error); }
    }
    cleanup = null;
    activeToolId = null;
  }

  function isFavorite(id) { return Nexus.store.getState().settings.favoriteTools.includes(id); }

  function starButton(meta, extraClass = '') {
    const fav = isFavorite(meta.id);
    return `<button class="icon-btn tool-fav-btn js-tool-fav ${fav ? 'is-active' : ''} ${extraClass}" type="button" data-action="toggle-tool-fav" data-id="${meta.id}" aria-pressed="${fav}" aria-label="${fav ? 'Quitar de favoritos' : 'Añadir a favoritos'}: ${escapeHtml(meta.name)}" title="${fav ? 'Quitar de favoritos' : 'Añadir a favoritos'}"><i data-lucide="star"></i></button>`;
  }

  function syncFavoriteButtons() {
    $$('.js-tool-fav', root()).forEach((btn) => {
      const fav = isFavorite(btn.dataset.id);
      btn.classList.toggle('is-active', fav);
      btn.setAttribute('aria-pressed', String(fav));
      const label = `${fav ? 'Quitar de favoritos' : 'Añadir a favoritos'}: ${btn.dataset.name || 'herramienta'}`;
      btn.setAttribute('aria-label', label);
      btn.title = fav ? 'Quitar de favoritos' : 'Añadir a favoritos';
      btn.innerHTML = '<i data-lucide="star"></i>';
    });
    Nexus.icons.refresh();
  }

  /* ---------- Vista general ---------- */
  function toolCardTemplate(tool) {
    return `
      <article class="tool-card" data-tool-card="${tool.id}" style="--item-rgb:${tool.rgb}">
        <button class="tool-card-open" type="button" data-action="open-tool" data-id="${tool.id}">
          <span class="tool-card-icon"><i data-lucide="${tool.icon}"></i></span>
          <span class="tool-card-name">${escapeHtml(tool.name)}</span>
          <span class="tool-card-desc">${escapeHtml(tool.short)}</span>
          <span class="tool-card-cta">Abrir herramienta<i data-lucide="arrow-up-right"></i></span>
        </button>
        <div class="tool-card-fav">${starButton(tool).replace('data-id="', 'data-name="' + escapeHtml(tool.name) + '" data-id="')}</div>
      </article>`;
  }

  function filteredTools() {
    const query = normalizeText(ui.search.trim());
    return catalog.filter((tool) => {
      if (ui.onlyFavorites && !isFavorite(tool.id)) return false;
      if (!query) return true;
      const haystack = normalizeText([tool.name, tool.short, tool.keywords, tool.categoryLabel].join(' '));
      return query.split(/\s+/).every((word) => haystack.includes(word));
    });
  }

  function renderOverview(target) {
    const favoritesCount = Nexus.store.getState().settings.favoriteTools.filter((id) => catalog.some((t) => t.id === id)).length;
    const shown = filteredTools();
    const groupsHtml = categories.map((category) => {
      const list = shown.filter((tool) => tool.category === category.id);
      if (!list.length) return '';
      return `
        <section class="tool-group" aria-labelledby="toolcat-${category.id}">
          <div class="tool-group-head">
            <span class="tool-group-icon" style="--item-rgb:${category.rgb}"><i data-lucide="${category.icon}"></i></span>
            <div class="tool-group-text">
              <h2 class="tool-group-title" id="toolcat-${category.id}">${escapeHtml(category.label)} <span class="tool-group-count">${list.length}</span></h2>
              <p class="tool-group-desc">${escapeHtml(category.description)}</p>
            </div>
          </div>
          <div class="tool-grid">${list.map(toolCardTemplate).join('')}</div>
        </section>`;
    }).join('');

    target.innerHTML = `
      <div class="toolbox-overview">
        <div class="view-head">
          <div>
            <p class="view-kicker">Módulo 02 · Caja de herramientas</p>
            <h2 class="view-title">Toolbox</h2>
            <p class="view-desc">${catalog.length} herramientas locales para desarrollar, calcular y aprender. Todo se procesa en tu dispositivo y se carga solo cuando lo necesitas.</p>
          </div>
          <div class="view-actions">
            <span class="tb-privacy"><i data-lucide="shield-check"></i>100 % local · Sin envíos a servidores</span>
          </div>
        </div>

        <div class="tb-toolbar panel">
          <div class="input-icon tb-search">
            <i data-lucide="search"></i>
            <input class="input" id="toolSearch" type="search" placeholder="Buscar herramientas: json, color, contraseña…" aria-label="Buscar herramientas" value="${escapeHtml(ui.search)}" autocomplete="off">
          </div>
          <div class="tb-toolbar-stats">
            <span class="stat-pill"><i data-lucide="blocks"></i>${catalog.length} herramientas</span>
            <span class="stat-pill"><i data-lucide="star"></i>${favoritesCount} favoritas</span>
            <span class="stat-pill"><i data-lucide="zap"></i>Carga bajo demanda</span>
          </div>
          <div class="tb-quick-favs">
            <span class="tb-quick-label">Favoritas:</span>
            <div class="pill-group" role="group" aria-label="Filtrar por favoritas">
              <button class="pill ${!ui.onlyFavorites ? 'is-active' : ''}" type="button" data-action="filter-favs" data-value="all"><i data-lucide="layout-grid"></i>Todas</button>
              <button class="pill ${ui.onlyFavorites ? 'is-active' : ''}" type="button" data-action="filter-favs" data-value="favs"><i data-lucide="star"></i>Solo favoritas<span class="pill-count">${favoritesCount}</span></button>
            </div>
          </div>
        </div>

        <div id="toolGroups">
          ${shown.length ? groupsHtml : Nexus.ui.emptyState({ icon: 'search-x', title: 'Sin resultados', text: `No hay herramientas que coincidan con «${ui.search.trim()}». Prueba con otro término.`, action: { label: 'Limpiar búsqueda', icon: 'rotate-ccw', action: 'clear-tool-search', variant: 'ghost' } })}
        </div>
      </div>`;
    Nexus.icons.refresh();
  }

  function renderGroupArea() {
    // Re-renderiza solo las tarjetas cuando se escribe o cambia el filtro, para no perder el foco del buscador
    const groupsEl = $('#toolGroups', root());
    if (!groupsEl) return;
    const query = normalizeText(ui.search.trim());
    let shown = catalog.filter((tool) => {
      if (ui.onlyFavorites && !isFavorite(tool.id)) return false;
      if (!query) return true;
      return query.split(/\s+/).every((word) => normalizeText([tool.name, tool.short, tool.keywords, tool.categoryLabel].join(' ')).includes(word));
    });
    groupsEl.innerHTML = shown.length ? categories.map((category) => {
      const list = shown.filter((tool) => tool.category === category.id);
      if (!list.length) return '';
      return `
        <section class="tool-group" aria-labelledby="toolcat-${category.id}">
          <div class="tool-group-head">
            <span class="tool-group-icon" style="--item-rgb:${category.rgb}"><i data-lucide="${category.icon}"></i></span>
            <div class="tool-group-text">
              <h2 class="tool-group-title" id="toolcat-${category.id}">${escapeHtml(category.label)} <span class="tool-group-count">${list.length}</span></h2>
              <p class="tool-group-desc">${escapeHtml(category.description)}</p>
            </div>
          </div>
          <div class="tool-grid">${list.map(toolCardTemplate).join('')}</div>
        </section>`;
    }).join('') : Nexus.ui.emptyState({
      icon: 'search-x',
      title: 'Sin resultados',
      text: ui.search.trim() ? `No hay herramientas que coincidan con «${ui.search.trim()}». Prueba con otro término.` : 'Todavía no has marcado ninguna herramienta como favorita. Pulsa la estrella de una tarjeta para fijarla aquí.',
      action: { label: ui.search.trim() ? 'Limpiar búsqueda' : 'Ver todas', icon: 'rotate-ccw', action: 'clear-tool-search', variant: 'ghost' },
    });
    Nexus.icons.refresh();
  }

  /* ---------- Espacio de trabajo de una herramienta ---------- */
  function workspaceHtml(meta) {
    return `
      <div class="tool-workspace" data-tool="${meta.id}" style="--item-rgb:${meta.rgb}">
        <div class="tool-ws-bar">
          <button class="btn btn-ghost btn-sm" type="button" data-action="tool-back"><i data-lucide="arrow-left"></i>Toolbox</button>
          <nav class="tool-breadcrumb" aria-label="Ruta"><span>Toolbox</span><i data-lucide="chevron-right"></i><span>${escapeHtml(meta.categoryLabel)}</span><i data-lucide="chevron-right"></i><strong>${escapeHtml(meta.name)}</strong></nav>
          ${starButton(meta, 'tool-ws-fav').replace('class="icon-btn', 'data-name="' + escapeHtml(meta.name) + '" class="icon-btn')}
        </div>
        <header class="tool-ws-head">
          <span class="tool-ws-icon"><i data-lucide="${meta.icon}"></i></span>
          <div class="tool-ws-titles">
            <p class="view-kicker">${escapeHtml(meta.categoryLabel)}</p>
            <h2 class="view-title">${escapeHtml(meta.name)}</h2>
            <p class="view-desc">${escapeHtml(meta.short)}</p>
          </div>
        </header>
        <div class="tool-mount" id="toolMount">
          <div class="loading-state panel"><i data-lucide="loader-circle"></i><span>Cargando herramienta…</span></div>
        </div>
      </div>`;
  }

  async function openTool(id) {
    const meta = Nexus.getToolMeta(id);
    if (!meta) { Nexus.toast('Herramienta no encontrada', 'La dirección no corresponde a ninguna herramienta del Toolbox.', 'warning'); return false; }
    const view = root();
    if (!view) return false;
    cleanupActive();
    activeToolId = id;
    const token = ++loadToken;
    view.innerHTML = workspaceHtml(meta);
    Nexus.icons.refresh();
    window.scrollTo({ top: 0, behavior: 'auto' });

    // Registrar uso (no provoca re-render del módulo)
    Nexus.store.commit((draft) => {
      draft.toolUsage[id] = (Number(draft.toolUsage[id]) || 0) + 1;
      Nexus.store.pushActivity(draft, 'tool', `Usaste ${meta.name}`, 'toolbox');
      return true;
    }, { render: false, source: 'tool-open' });

    try {
      const definition = await loadToolScript(meta);
      if (token !== loadToken || activeToolId !== id) return false;
      const mount = $('#toolMount', view);
      if (!mount) return false;
      mount.innerHTML = '';
      const result = definition.mount(mount, { meta, toast: Nexus.toast, copy: Nexus.copy });
      cleanup = typeof result === 'function' ? result : (result && typeof result.destroy === 'function' ? () => result.destroy() : null);
      Nexus.icons.refresh();
      return true;
    } catch (error) {
      if (token !== loadToken) return false;
      console.error('NEXUS: no se pudo abrir la herramienta', error);
      const mount = $('#toolMount', view);
      if (mount) {
        mount.innerHTML = Nexus.ui.emptyState({ icon: 'triangle-alert', title: 'No se pudo cargar la herramienta', text: error.message || 'Comprueba que los archivos de la aplicación estén completos.', action: { label: 'Reintentar', icon: 'refresh-cw', action: 'tool-retry', data: { id } } });
        Nexus.icons.refresh();
      }
      return false;
    }
  }

  function backToOverview() {
    cleanupActive();
    loadToken += 1;
    if (window.location.hash && window.location.hash !== '#/toolbox') {
      Nexus.app.navigate('toolbox');
    } else {
      renderOverview(root());
    }
  }

  function renderView(view, param) {
    const id = param || null;
    if (id) {
      const meta = Nexus.getToolMeta(id);
      if (meta) { openTool(id); return; }
      Nexus.toast('Herramienta no encontrada', 'Se muestra el catálogo completo del Toolbox.', 'warning', 3200);
      if (window.location.hash !== '#/toolbox') { history.replaceState(null, '', '#/toolbox'); }
    }
    cleanupActive();
    loadToken += 1;
    ui = { search: '', onlyFavorites: false };
    renderOverview(view);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function refresh() {
    if (activeToolId) {
      syncFavoriteButtons();
      return;
    }
    const view = root();
    if (!view) return;
    const active = document.activeElement;
    const typingSearch = active && active.id === 'toolSearch';
    renderOverview(view);
    if (typingSearch) {
      const input = $('#toolSearch', view);
      if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
    }
  }

  /* ---------- Eventos ---------- */
  function handleToolboxClick(event) {
    const view = root();
    if (!view || !view.contains(event.target)) return;
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (action === 'open-tool') {
      event.preventDefault();
      Nexus.app.navigate('toolbox', { tool: target.dataset.id });
    } else if (action === 'tool-back') {
      event.preventDefault();
      backToOverview();
    } else if (action === 'toggle-tool-fav') {
      event.preventDefault();
      const id = target.dataset.id;
      const meta = Nexus.getToolMeta(id);
      if (!meta) return;
      const wasFav = isFavorite(id);
      Nexus.store.commit((draft) => {
        const set = new Set(draft.settings.favoriteTools);
        if (set.has(id)) set.delete(id); else set.add(id);
        draft.settings.favoriteTools = Array.from(set).slice(0, 20);
        return true;
      }, { source: 'toolbox' });
      Nexus.toast(wasFav ? 'Quitada de favoritas' : 'Añadida a favoritas', wasFav ? `«${meta.name}» ya no está fijada en el Dashboard.` : `«${meta.name}» aparecerá en tus favoritas del Dashboard.`, wasFav ? 'info' : 'success', 2400);
    } else if (action === 'filter-favs') {
      event.preventDefault();
      ui.onlyFavorites = target.dataset.value === 'favs';
      $$('[data-action="filter-favs"]', view).forEach((btn) => btn.classList.toggle('is-active', btn.dataset.value === target.dataset.value));
      renderGroupArea();
    } else if (action === 'clear-tool-search') {
      event.preventDefault();
      ui.search = '';
      ui.onlyFavorites = false;
      $$('[data-action="filter-favs"]', view).forEach((btn) => btn.classList.toggle('is-active', btn.dataset.value === 'all'));
      const input = $('#toolSearch', view);
      if (input) { input.value = ''; input.focus(); }
      renderGroupArea();
    } else if (action === 'tool-retry') {
      event.preventDefault();
      openTool(target.dataset.id);
    }
  }

  function handleToolboxInput(event) {
    if (event.target && event.target.id === 'toolSearch') {
      ui.search = event.target.value;
      renderGroupArea();
    }
  }

  Nexus.toolbox = { register, loadToolScript };
  Nexus.app.toolbox = { open: openTool, back: backToOverview };
  Nexus.routes.toolbox = { title: 'Toolbox', eyebrow: 'MÓDULO 02 · CAJA DE HERRAMIENTAS' };
  Nexus.modules.toolbox = {
    render: renderView,
    refresh,
    getActiveTool: () => activeToolId,
  };

  document.addEventListener('click', handleToolboxClick);
  document.addEventListener('input', handleToolboxInput);
  Nexus.bus.on('data:replaced', () => { cleanupActive(); loadToken += 1; });
})(window.Nexus);
