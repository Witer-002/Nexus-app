/* ============================================================
   Dashboard · centro de operaciones personal
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { $, $$, escapeHtml, timeAgo, formatLongDate, formatShortDate, daysUntil, formatClock, greetingForHour, capitalize, truncate } = Nexus.utils;
  const { LIBRARY_TYPES, PRIORITIES, PROJECT_STATUS } = Nexus.schema;

  const ACTIVITY_ICONS = { library: 'library', project: 'folder-kanban', tool: 'wrench', system: 'sparkles' };
  const ACTIVITY_RGB = { library: '96,165,250', project: '244,114,182', tool: '66,191,255', system: '146,112,255' };

  function quickActionCatalog() {
    const catalog = [];
    const { LIBRARY_TYPE_ORDER } = Nexus.schema;
    LIBRARY_TYPE_ORDER.forEach((kind) => {
      const meta = LIBRARY_TYPES[kind];
      catalog.push({ id: `new:${kind}`, group: 'Crear en Biblioteca', label: `Nuevo ${meta.one}`, short: meta.label, icon: meta.icon, rgb: meta.rgb, description: `Añadir ${meta.one} a tu biblioteca` });
    });
    catalog.push({ id: 'new:project', group: 'Crear en Biblioteca', label: 'Nuevo proyecto', short: 'Proyecto', icon: 'folder-plus', rgb: '244,114,182', description: 'Registrar un proyecto personal' });
    (Nexus.toolCatalog || []).forEach((tool) => {
      catalog.push({ id: `tool:${tool.id}`, group: 'Abrir herramienta', label: tool.name, short: tool.categoryLabel, icon: tool.icon, rgb: tool.rgb, description: tool.short });
    });
    return catalog;
  }

  function resolveAction(id) {
    return quickActionCatalog().find((entry) => entry.id === id) || null;
  }

  function runAction(id) {
    if (id.startsWith('new:')) {
      const kind = id.slice(4);
      if (kind === 'project') {
        Nexus.app.navigate('proyectos', { after: () => Nexus.modules.proyectos.openCreate() });
      } else if (LIBRARY_TYPES[kind]) {
        Nexus.app.navigate('biblioteca', { after: () => Nexus.modules.biblioteca.openCreate(kind) });
      }
      return;
    }
    if (id.startsWith('tool:')) {
      Nexus.app.navigate('toolbox', { tool: id.slice(5) });
    }
  }

  function openCustomizeModal() {
    const state = Nexus.store.getState();
    const selected = new Set(state.settings.quickActions);
    const catalog = quickActionCatalog();
    const groups = ['Crear en Biblioteca', 'Abrir herramienta'];
    const body = groups.map((group) => `
      <div class="qa-group">
        <p class="qa-group-label">${escapeHtml(group)}</p>
        <div class="qa-options">
          ${catalog.filter((entry) => entry.group === group).map((entry) => `
            <label class="qa-option">
              <input type="checkbox" name="qaOption" value="${entry.id}" ${selected.has(entry.id) ? 'checked' : ''}>
              <span class="qa-option-card">
                <span class="qa-option-icon" style="--item-rgb:${entry.rgb}"><i data-lucide="${entry.icon}"></i></span>
                <span class="qa-option-text"><span class="qa-option-name">${escapeHtml(entry.label)}</span><span class="qa-option-desc">${escapeHtml(entry.description)}</span></span>
                <span class="qa-check"><i data-lucide="check"></i></span>
              </span>
            </label>`).join('')}
        </div>
      </div>`).join('');

    const modal = Nexus.modal.open(`
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal modal-lg" role="dialog" aria-modal="true" aria-labelledby="qaTitle">
          <div class="modal-head">
            <span class="modal-head-icon"><i data-lucide="layout-grid"></i></span>
            <div class="modal-head-text">
              <p class="modal-eyebrow">Dashboard</p>
              <h2 class="modal-title" id="qaTitle">Personalizar accesos rápidos</h2>
              <p class="modal-sub">Elige entre 1 y 6 accesos. Se guardarán en este dispositivo.</p>
            </div>
            <button class="icon-btn modal-close" type="button" data-modal-close aria-label="Cerrar"><i data-lucide="x"></i></button>
          </div>
          <form id="quickActionsForm" novalidate>
            <div class="modal-body">
              ${body}
              <p class="field-error" id="qaError"><i data-lucide="circle-alert"></i><span></span></p>
            </div>
            <div class="modal-foot">
              <span class="modal-foot-note"><span id="qaCount">0</span>/6 seleccionados</span>
              <button class="btn btn-ghost" type="button" data-modal-close>Cancelar</button>
              <button class="btn btn-primary" type="submit"><i data-lucide="save"></i>Guardar accesos</button>
            </div>
          </form>
        </div>
      </div>`);
    if (!modal) return;
    const form = $('#quickActionsForm', modal);
    const countEl = $('#qaCount', modal);
    const errorEl = $('#qaError', modal);
    const boxes = $$('input[name="qaOption"]', form);
    const updateCount = () => {
      const count = boxes.filter((b) => b.checked).length;
      countEl.textContent = String(count);
      countEl.classList.toggle('is-near', count >= 6);
      if (count > 0) errorEl.classList.remove('is-visible');
    };
    form.addEventListener('change', updateCount);
    modal.querySelectorAll('[data-modal-close]').forEach((btn) => btn.addEventListener('click', () => Nexus.modal.close()));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const chosen = boxes.filter((b) => b.checked).map((b) => b.value);
      const showError = (message) => { errorEl.querySelector('span').textContent = message; errorEl.classList.add('is-visible'); };
      if (chosen.length === 0) return showError('Selecciona al menos un acceso rápido.');
      if (chosen.length > 6) return showError('Puedes elegir como máximo 6 accesos rápidos.');
      const ok = Nexus.store.commit((draft) => { draft.settings.quickActions = chosen; return true; }, { source: 'settings' });
      if (ok) {
        Nexus.modal.close();
        Nexus.toast('Accesos rápidos actualizados', 'El Dashboard ya muestra tu nueva selección.', 'success');
      }
    });
    updateCount();
  }

  function renderDashboard(root) {
    const state = Nexus.store.getState();
    const { settings, library, projects, activity } = state;
    const hour = new Date().getHours();
    const now = new Date();
    const activeProjects = projects.filter((p) => p.status === 'pendiente' || p.status === 'en-progreso');
    const favoriteCount = Nexus.store.favoriteLibraryCount();
    const toolUses = Nexus.store.toolUseCount();
    const typeBreakdown = Nexus.schema.LIBRARY_TYPE_ORDER
      .map((kind) => ({ kind, count: library.filter((item) => item.type === kind).length }))
      .filter((entry) => entry.count > 0)
      .map((entry) => `${entry.count} ${LIBRARY_TYPES[entry.kind].plural.toLowerCase()}`);

    const actions = settings.quickActions.map(resolveAction).filter(Boolean).slice(0, 6);
    const favoriteTools = settings.favoriteTools.map((id) => (Nexus.toolCatalog || []).find((tool) => tool.id === id)).filter(Boolean);
    const featured = projects
      .filter((p) => p.status === 'pendiente' || p.status === 'en-progreso')
      .slice()
      .sort((a, b) => {
        const prio = PRIORITIES[b.priority].order - PRIORITIES[a.priority].order;
        if (prio !== 0) return prio;
        const da = a.dueDate ? daysUntil(a.dueDate) : 9999;
        const db = b.dueDate ? daysUntil(b.dueDate) : 9999;
        if (da !== db) return da - db;
        return new Date(b.updatedAt) - new Date(a.updatedAt);
      })
      .slice(0, 3);
    const recentActivity = activity.slice(0, 8);

    const summaryBits = [];
    summaryBits.push(`${library.length} ${library.length === 1 ? 'elemento guardado' : 'elementos guardados'}`);
    summaryBits.push(`${activeProjects.length} ${activeProjects.length === 1 ? 'proyecto activo' : 'proyectos activos'}`);
    const nextDue = featured.find((p) => p.dueDate);
    if (nextDue) {
      const days = daysUntil(nextDue.dueDate);
      if (days !== null) summaryBits.push(days < 0 ? `«${truncate(nextDue.name, 28)}» está vencido` : days === 0 ? `«${truncate(nextDue.name, 28)}» vence hoy` : `«${truncate(nextDue.name, 28)}» vence en ${days} ${days === 1 ? 'día' : 'días'}`);
    }

    root.innerHTML = `
      <div class="dash">
        <section class="dash-hero panel">
          <div class="dash-hero-orbit" aria-hidden="true"><span></span><span></span><span></span></div>
          <div class="dash-hero-main">
            <p class="view-kicker">Centro de operaciones · ${escapeHtml(Nexus.utils.formatWeekday(now))}</p>
            <h2 class="dash-greeting">${escapeHtml(greetingForHour(now))}, <span class="text-gradient">${escapeHtml(settings.operator)}</span>.</h2>
            <p class="dash-sub">${summaryBits.length ? escapeHtml(summaryBits.join(' · ')) : 'Tu espacio está listo. Empieza guardando una nota o abriendo una herramienta.'}</p>
            <div class="dash-hero-actions">
              <button class="btn btn-primary" type="button" data-action="dash-new-note"><i data-lucide="notebook-pen"></i>Nueva nota</button>
              <button class="btn btn-ghost" type="button" data-action="dash-open-toolbox"><i data-lucide="blocks"></i>Explorar Toolbox</button>
            </div>
          </div>
          <div class="dash-clock" aria-label="Fecha y hora actuales">
            <span class="dash-clock-label"><i data-lucide="clock-3"></i>Hora local</span>
            <div class="dash-clock-time" aria-hidden="true"><span id="dashClockTime">${formatClock(now)}</span><span class="dash-clock-sec" id="dashClockSeconds">:${String(now.getSeconds()).padStart(2, '0')}</span></div>
            <p class="dash-clock-date" id="dashClockDate">${escapeHtml(formatLongDate(now))}</p>
            <p class="dash-clock-zone">${escapeHtml(Intl.DateTimeFormat().resolvedOptions().timeZone || 'Hora local')}</p>
          </div>
        </section>

        <section class="stat-strip panel" aria-label="Resumen del sistema">
          <button class="stat-tile" type="button" data-action="stat-library">
            <span class="stat-icon" style="--item-rgb:96,165,250"><i data-lucide="library"></i></span>
            <span class="stat-body">
              <span class="stat-value">${library.length}</span>
              <span class="stat-label">Elementos guardados</span>
              <span class="stat-sub">${escapeHtml(typeBreakdown.length ? typeBreakdown.join(' · ') : 'Biblioteca vacía')}</span>
            </span>
            <i data-lucide="arrow-up-right" class="stat-arrow"></i>
          </button>
          <button class="stat-tile" type="button" data-action="stat-projects">
            <span class="stat-icon" style="--item-rgb:244,114,182"><i data-lucide="folder-kanban"></i></span>
            <span class="stat-body">
              <span class="stat-value">${activeProjects.length}</span>
              <span class="stat-label">Proyectos activos</span>
              <span class="stat-sub">${projects.length} en total · ${projects.filter((p) => p.status === 'completado').length} completados</span>
            </span>
            <i data-lucide="arrow-up-right" class="stat-arrow"></i>
          </button>
          <button class="stat-tile" type="button" data-action="stat-favorites">
            <span class="stat-icon" style="--item-rgb:251,191,36"><i data-lucide="star"></i></span>
            <span class="stat-body">
              <span class="stat-value">${favoriteCount}</span>
              <span class="stat-label">Favoritos en Biblioteca</span>
              <span class="stat-sub">${favoriteTools.length} ${favoriteTools.length === 1 ? 'herramienta fijada' : 'herramientas fijadas'}</span>
            </span>
            <i data-lucide="arrow-up-right" class="stat-arrow"></i>
          </button>
          <button class="stat-tile" type="button" data-action="stat-tools">
            <span class="stat-icon" style="--item-rgb:66,191,255"><i data-lucide="wrench"></i></span>
            <span class="stat-body">
              <span class="stat-value">${toolUses}</span>
              <span class="stat-label">Usos de herramientas</span>
              <span class="stat-sub">${(Nexus.toolCatalog || []).length} herramientas disponibles</span>
            </span>
            <i data-lucide="arrow-up-right" class="stat-arrow"></i>
          </button>
        </section>

        <div class="dash-columns">
          <div class="dash-col">
            <section class="panel dash-quick">
              <div class="panel-head">
                <div><h3 class="panel-title"><i data-lucide="zap"></i>Accesos rápidos</h3><p class="panel-sub">Un clic para crear o abrir lo que más usas.</p></div>
                <div class="panel-head-actions"><button class="btn btn-ghost btn-sm" type="button" data-action="customize-quick"><i data-lucide="sliders-horizontal"></i>Personalizar</button></div>
              </div>
              <div class="quick-grid">
                ${actions.map((action) => `
                  <button class="quick-action" type="button" data-action="run-quick" data-id="${escapeHtml(action.id)}">
                    <span class="quick-icon" style="--item-rgb:${action.rgb}"><i data-lucide="${action.icon}"></i></span>
                    <span class="quick-text"><span class="quick-label">${escapeHtml(action.label)}</span><span class="quick-sub">${escapeHtml(action.group === 'Crear en Biblioteca' ? 'Biblioteca' : action.short)}</span></span>
                    <i data-lucide="chevron-right" class="quick-arrow"></i>
                  </button>`).join('')}
              </div>
            </section>

            <section class="panel dash-projects">
              <div class="panel-head">
                <div><h3 class="panel-title"><i data-lucide="folder-kanban"></i>Proyectos destacados</h3><p class="panel-sub">Activos ordenados por prioridad y fecha límite.</p></div>
                <div class="panel-head-actions"><button class="btn btn-ghost btn-sm" type="button" data-action="open-projects"><i data-lucide="arrow-up-right"></i>Ver todos</button></div>
              </div>
              ${featured.length ? `
                <div class="featured-list">
                  ${featured.map((project) => {
                    const status = PROJECT_STATUS[project.status];
                    const prio = PRIORITIES[project.priority];
                    const due = project.dueDate ? dueLabel(project.dueDate) : '';
                    const checkItems = Array.isArray(project.checklist) ? project.checklist : [];
                    const checkDone = checkItems.filter((item) => item.done === true).length;
                    const checkComplete = checkItems.length > 0 && checkDone === checkItems.length;
                    return `
                      <button class="featured-project" type="button" data-action="open-project" data-id="${escapeHtml(project.id)}">
                        <span class="featured-top">
                          <span class="featured-name">${escapeHtml(project.name)}</span>
                          <span class="badge" style="background:rgba(${status.rgb},.1);border-color:rgba(${status.rgb},.25);color:${status.color}"><i data-lucide="${status.icon}"></i>${escapeHtml(status.label)}</span>
                        </span>
                        <span class="featured-desc">${escapeHtml(project.description || 'Sin descripción')}</span>
                        <span class="featured-meta">
                          <span class="featured-prio" style="color:${prio.color}"><span class="prio-dot" style="background:${prio.color}"></span>Prioridad ${escapeHtml(prio.label.toLowerCase())}</span>
                          <span class="featured-meta-right">
                            ${project.dueDate ? `<span class="featured-due ${due.tone}"><i data-lucide="calendar-days"></i>${escapeHtml(due.text)}</span>` : '<span class="featured-due"><i data-lucide="calendar-days"></i>Sin fecha límite</span>'}
                            ${checkItems.length ? `<span class="featured-due featured-check${checkComplete ? ' is-done' : ''}" title="Checklist: ${checkDone} de ${checkItems.length} pasos completados"><i data-lucide="list-checks"></i>${checkDone}/${checkItems.length} pasos</span>` : ''}
                          </span>
                        </span>
                        <span class="featured-progress"><span class="featured-bar"><span style="width:${project.progress}%;background:${status.color}"></span></span><span class="featured-pct">${project.progress}%</span></span>
                      </button>`;
                  }).join('')}
                </div>` : Nexus.ui.emptyState({ icon: 'folder-kanban', title: 'Sin proyectos activos', text: 'Cuando crees un proyecto pendiente o en progreso aparecerá aquí.', compact: true, action: { label: 'Crear proyecto', icon: 'folder-plus', action: 'dash-new-project' } })}
            </section>
          </div>

          <div class="dash-col">
            <section class="panel dash-tools">
              <div class="panel-head">
                <div><h3 class="panel-title"><i data-lucide="star"></i>Herramientas favoritas</h3><p class="panel-sub">Tus accesos directos al Toolbox.</p></div>
                <div class="panel-head-actions"><button class="btn btn-ghost btn-sm" type="button" data-action="open-toolbox"><i data-lucide="blocks"></i>Toolbox</button></div>
              </div>
              ${favoriteTools.length ? `
                <div class="fav-tools">
                  ${favoriteTools.map((tool) => `
                    <div class="fav-tool">
                      <button class="fav-tool-main" type="button" data-action="open-tool" data-id="${tool.id}">
                        <span class="fav-tool-icon" style="--item-rgb:${tool.rgb}"><i data-lucide="${tool.icon}"></i></span>
                        <span class="fav-tool-text"><span class="fav-tool-name">${escapeHtml(tool.name)}</span><span class="fav-tool-sub">${escapeHtml(tool.categoryLabel)}</span></span>
                        <i data-lucide="arrow-up-right" class="fav-tool-arrow"></i>
                      </button>
                      <button class="icon-btn icon-btn-sm fav-tool-star" type="button" data-action="unfavorite-tool" data-id="${tool.id}" aria-label="Quitar ${escapeHtml(tool.name)} de favoritos" title="Quitar de favoritos"><i data-lucide="star"></i></button>
                    </div>`).join('')}
                </div>` : Nexus.ui.emptyState({ icon: 'star', title: 'Sin herramientas fijadas', text: 'Marca la estrella de una herramienta en el Toolbox para tenerla siempre a mano.', compact: true, action: { label: 'Explorar Toolbox', icon: 'blocks', action: 'open-toolbox' } })}
            </section>

            <section class="panel dash-activity">
              <div class="panel-head">
                <div><h3 class="panel-title"><i data-lucide="history"></i>Actividad reciente</h3><p class="panel-sub">Últimos movimientos en tu sistema.</p></div>
                ${recentActivity.length ? '<div class="panel-head-actions"><button class="btn btn-ghost btn-sm" type="button" data-action="clear-activity"><i data-lucide="eraser"></i>Limpiar</button></div>' : ''}
              </div>
              ${recentActivity.length ? `
                <ol class="activity-list">
                  ${recentActivity.map((entry) => `
                    <li class="activity-item">
                      <span class="activity-icon" style="--item-rgb:${ACTIVITY_RGB[entry.kind] || ACTIVITY_RGB.system}"><i data-lucide="${ACTIVITY_ICONS[entry.kind] || 'sparkles'}"></i></span>
                      <span class="activity-body"><span class="activity-text">${escapeHtml(entry.text)}</span><span class="activity-time" title="${escapeHtml(formatLongDate(new Date(entry.at)))}">${escapeHtml(timeAgo(entry.at))}</span></span>
                    </li>`).join('')}
                </ol>` : Nexus.ui.emptyState({ icon: 'history', title: 'Sin actividad todavía', text: 'Crea un elemento, abre una herramienta o actualiza un proyecto para verlo aquí.', compact: true })}
            </section>
          </div>
        </div>
      </div>`;

    Nexus.icons.refresh();
    if (Nexus.app && typeof Nexus.app.refreshClock === 'function') Nexus.app.refreshClock();
  }

  function dueLabel(dateStr) {
    const days = daysUntil(dateStr);
    if (days === null) return { text: 'Sin fecha', tone: '' };
    if (days < 0) return { text: `Vencido hace ${Math.abs(days)} ${Math.abs(days) === 1 ? 'día' : 'días'}`, tone: 'is-overdue' };
    if (days === 0) return { text: 'Vence hoy', tone: 'is-today' };
    if (days === 1) return { text: 'Vence mañana', tone: 'is-soon' };
    return { text: `Vence en ${days} días · ${formatShortDate(dateStr + 'T00:00:00')}`, tone: days <= 5 ? 'is-soon' : '' };
  }

  function handleDashboardClick(event) {
    const target = event.target.closest('[data-action]');
    if (!target || !target.closest('#view-dashboard')) return;
    const action = target.dataset.action;
    event.preventDefault();

    if (action === 'dash-new-note') return runAction('new:note');
    if (action === 'dash-new-project') return runAction('new:project');
    if (action === 'dash-open-toolbox' || action === 'open-toolbox') return Nexus.app.navigate('toolbox');
    if (action === 'open-projects' || action === 'stat-projects') return Nexus.app.navigate('proyectos');
    if (action === 'stat-library') return Nexus.app.navigate('biblioteca');
    if (action === 'stat-favorites') {
      Nexus.app.navigate('biblioteca', { after: () => Nexus.modules.biblioteca.setFilters({ favoritesOnly: true, type: 'all' }) });
      return;
    }
    if (action === 'stat-tools') return Nexus.app.navigate('toolbox');
    if (action === 'customize-quick') return openCustomizeModal();
    if (action === 'run-quick') return runAction(target.dataset.id || '');
    if (action === 'open-project') {
      const id = target.dataset.id;
      Nexus.app.navigate('proyectos', { after: () => Nexus.modules.proyectos.openDetail(id) });
      return;
    }
    if (action === 'open-tool') return Nexus.app.navigate('toolbox', { tool: target.dataset.id });
    if (action === 'unfavorite-tool') {
      const id = target.dataset.id;
      const ok = Nexus.store.commit((draft) => {
        draft.settings.favoriteTools = draft.settings.favoriteTools.filter((toolId) => toolId !== id);
        return true;
      }, { source: 'toolbox' });
      if (ok) Nexus.toast('Herramienta quitada de favoritos', 'Puedes volver a fijarla desde el Toolbox.', 'info', 2400);
      return;
    }
    if (action === 'clear-activity') {
      Nexus.modal.confirm({
        title: '¿Limpiar la actividad reciente?',
        message: 'Se eliminará únicamente el historial de actividad del Dashboard. Tus elementos y proyectos no se verán afectados.',
        confirmLabel: 'Limpiar historial',
        icon: 'eraser',
        danger: false,
      }).then((ok) => {
        if (!ok) return;
        const done = Nexus.store.commit((draft) => { draft.activity = []; return true; }, { source: 'activity' });
        if (done) Nexus.toast('Actividad limpia', 'El historial reciente se ha vaciado.', 'info');
      });
    }
  }

  Nexus.routes.dashboard = { title: 'Dashboard', eyebrow: 'MÓDULO 01 · CENTRO DE OPERACIONES' };
  Nexus.modules.dashboard = {
    render(root) { renderDashboard(root); },
    refresh() { renderDashboard($('#view-dashboard')); },
  };

  // Un único listener global para las acciones del Dashboard
  document.addEventListener('click', handleDashboardClick);
})(window.Nexus);
