/* ============================================================
   Proyectos · seguimiento personal con estados, notas e historial
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { $, $$, escapeHtml, uid, nowIso, formatShortDate, formatDateTime, formatLongDate, normalizeText, truncate, clamp, daysUntil } = Nexus.utils;
  const { PROJECT_STATUS, PROJECT_STATUS_ORDER, PRIORITIES, PRIORITY_ORDER } = Nexus.schema;

  const DEFAULT_FILTERS = { search: '', status: 'all', priority: 'all', sort: 'recent' };
  const SORT_OPTIONS = [
    { id: 'recent', label: 'Actualizados recientemente' },
    { id: 'priority', label: 'Mayor prioridad' },
    { id: 'due', label: 'Fecha límite próxima' },
    { id: 'name', label: 'Nombre (A–Z)' },
  ];
  const HISTORY_ICONS = {
    created: 'sparkles', status: 'refresh-cw', progress: 'trending-up', priority: 'flag',
    details: 'pencil', due: 'calendar-days', note: 'message-square-text', edited: 'pencil',
    checklist: 'list-checks',
  };
  const CHECKLIST_MAX_ITEMS = 60;
  const CHECKLIST_MAX_TEXT = 200;
  const PRIORITY_ICONS = { alta: 'flame', media: 'flag', baja: 'leaf' };
  let filters = { ...DEFAULT_FILTERS };

  function root() { return $('#view-proyectos'); }
  function getProject(id) { return Nexus.store.getState().projects.find((project) => project.id === id) || null; }
  function resetFilters() { filters = { ...DEFAULT_FILTERS }; }

  /* ---------- Cálculos y filtros ---------- */
  function nextProgressFor(current, newStatus) {
    if (newStatus === 'pendiente') return 0;
    if (newStatus === 'completado') return 100;
    if (newStatus === 'en-progreso') return (current <= 0 || current >= 100) ? 50 : clamp(Math.round(current), 0, 100);
    return clamp(Math.round(Number(current) || 0), 0, 100);
  }

  function overallProgress() {
    const projects = Nexus.store.getState().projects;
    if (!projects.length) return 0;
    return Math.round(projects.reduce((sum, project) => sum + project.progress, 0) / projects.length);
  }

  function checklistStats(project) {
    const items = Array.isArray(project && project.checklist) ? project.checklist : [];
    const total = items.length;
    const done = items.filter((item) => item.done === true).length;
    return { items, total, done, pct: total ? Math.round((done / total) * 100) : 0 };
  }

  function dueInfo(dueDate, status) {
    if (!dueDate) return { text: 'Sin fecha límite', tone: '', short: '' };
    const dateLabel = formatShortDate(dueDate + 'T00:00:00');
    const days = daysUntil(dueDate);
    if (days === null) return { text: 'Sin fecha límite', tone: '', short: '' };
    if (status === 'completado') return { text: `Fecha límite: ${dateLabel}`, tone: 'is-done', short: dateLabel };
    if (days < 0) return { text: `Venció hace ${Math.abs(days)} ${Math.abs(days) === 1 ? 'día' : 'días'} · ${dateLabel}`, tone: 'is-overdue', short: `Venció hace ${Math.abs(days)} d` };
    if (days === 0) return { text: `Vence hoy · ${dateLabel}`, tone: 'is-today', short: 'Vence hoy' };
    if (days === 1) return { text: `Vence mañana · ${dateLabel}`, tone: 'is-soon', short: 'Vence mañana' };
    return { text: `En ${days} días · ${dateLabel}`, tone: days <= 5 ? 'is-soon' : '', short: `En ${days} días` };
  }

  function visibleProjects() {
    const query = normalizeText(filters.search.trim());
    const words = query.split(/\s+/).filter(Boolean);
    const list = Nexus.store.getState().projects.filter((project) => {
      if (filters.status !== 'all' && project.status !== filters.status) return false;
      if (filters.priority !== 'all' && project.priority !== filters.priority) return false;
      if (!words.length) return true;
      const haystack = normalizeText([project.name, project.description, (project.checklist || []).map((item) => item.text).join(' '), (project.notes || []).map((note) => note.text).join(' '), PROJECT_STATUS[project.status].label, PRIORITIES[project.priority].label].join(' '));
      return words.every((word) => haystack.includes(word));
    });
    const sorted = list.slice();
    if (filters.sort === 'priority') {
      sorted.sort((a, b) => (PRIORITIES[b.priority].order - PRIORITIES[a.priority].order) || (new Date(b.updatedAt) - new Date(a.updatedAt)));
    } else if (filters.sort === 'due') {
      sorted.sort((a, b) => {
        const da = a.dueDate || '9999-12-31';
        const db = b.dueDate || '9999-12-31';
        if (da !== db) return da < db ? -1 : 1;
        return new Date(b.updatedAt) - new Date(a.updatedAt);
      });
    } else if (filters.sort === 'name') {
      sorted.sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
    } else {
      sorted.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    }
    return sorted;
  }

  function hasActiveFilters() {
    return Boolean(filters.search.trim() || filters.status !== 'all' || filters.priority !== 'all' || filters.sort !== 'recent');
  }

  /* ---------- Plantillas ---------- */
  function cardHtml(project) {
    const status = PROJECT_STATUS[project.status];
    const prio = PRIORITIES[project.priority];
    const due = dueInfo(project.dueDate, project.status);
    const notesCount = (project.notes || []).length;
    const check = checklistStats(project);
    const checkComplete = check.total > 0 && check.done === check.total;
    const name = escapeHtml(project.name);
    return `
      <article class="proj-card" data-record-id="${escapeHtml(project.id)}" data-status="${project.status}" style="--status-rgb:${status.rgb}">
        <div class="proj-card-top">
          <span class="badge proj-status-badge" style="background:rgba(${status.rgb},.11);border-color:rgba(${status.rgb},.28);color:${status.color}"><i data-lucide="${status.icon}"></i>${escapeHtml(status.label)}</span>
          <span class="proj-prio" style="color:${prio.color};--prio-rgb:${prio.rgb}"><i data-lucide="${PRIORITY_ICONS[project.priority]}"></i>Prioridad ${escapeHtml(prio.label.toLowerCase())}</span>
        </div>
        <button class="proj-card-title" type="button" data-action="open-detail" data-id="${escapeHtml(project.id)}">${name}</button>
        <p class="proj-card-desc">${escapeHtml(project.description || 'Sin descripción. Añade contexto para recordar el objetivo.')}</p>
        <div class="proj-progress">
          <div class="proj-progress-head">
            <span>Progreso</span>
            <strong>${project.progress}%</strong>
          </div>
          <div class="proj-bar" role="progressbar" aria-label="Progreso de ${name}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${project.progress}"><span style="width:${project.progress}%;background:${status.color}"></span></div>
        </div>
        <div class="proj-card-facts">
          <span class="proj-fact ${due.tone}" title="${escapeHtml(due.text)}"><i data-lucide="calendar-days"></i>${escapeHtml(due.short || 'Sin fecha límite')}</span>
          <span class="proj-fact proj-fact-check${checkComplete ? ' is-complete' : ''}" title="${check.total ? `Checklist: ${check.done} de ${check.total} pasos completados` : 'Sin pasos en la checklist'}"><i data-lucide="list-checks"></i>${check.total ? `${check.done}/${check.total} pasos` : 'Sin checklist'}</span>
          <span class="proj-fact" title="Notas asociadas"><i data-lucide="notebook-pen"></i>${notesCount} ${notesCount === 1 ? 'nota' : 'notas'}</span>
          <span class="proj-fact proj-fact-history" title="Eventos en el historial"><i data-lucide="history"></i>${(project.history || []).length}</span>
        </div>
        <div class="proj-card-foot">
          <label class="proj-quick-status" title="Cambiar estado rápidamente">
            <span class="sr-only">Cambiar estado de ${name}</span>
            <span class="proj-quick-dot" style="background:${status.color}" aria-hidden="true"></span>
            <select class="select input-sm" data-quick-status="${escapeHtml(project.id)}" aria-label="Cambiar estado de ${name}">
              ${PROJECT_STATUS_ORDER.map((id) => `<option value="${id}"${id === project.status ? ' selected' : ''}>${escapeHtml(PROJECT_STATUS[id].label)}</option>`).join('')}
            </select>
          </label>
          <div class="proj-card-actions">
            <button class="icon-btn icon-btn-sm" type="button" data-action="open-detail" data-id="${escapeHtml(project.id)}" aria-label="Ver detalle de ${name}" title="Ver detalle e historial"><i data-lucide="list-tree"></i></button>
            <button class="icon-btn icon-btn-sm" type="button" data-action="edit-project" data-id="${escapeHtml(project.id)}" aria-label="Editar ${name}" title="Editar"><i data-lucide="pencil"></i></button>
            <button class="icon-btn icon-btn-sm is-danger" type="button" data-action="delete-project" data-id="${escapeHtml(project.id)}" aria-label="Eliminar ${name}" title="Eliminar"><i data-lucide="trash-2"></i></button>
          </div>
        </div>
      </article>`;
  }

  function listHtml() {
    const all = Nexus.store.getState().projects;
    const items = visibleProjects();
    const total = all.length;
    if (total === 0) {
      return Nexus.ui.emptyState({
        icon: 'folder-kanban', title: 'Aún no hay proyectos',
        text: 'Crea tu primer proyecto para organizar objetivos, fechas límite, notas e historial de avances.',
        action: { label: 'Crear proyecto', icon: 'folder-plus', action: 'new-project' },
      });
    }
    if (!items.length) {
      return Nexus.ui.emptyState({
        icon: 'search-x', title: 'Sin resultados',
        text: 'Ningún proyecto coincide con los filtros actuales. Prueba a cambiar la búsqueda o a limpiar los filtros.',
        action: { label: 'Limpiar filtros', icon: 'rotate-ccw', action: 'clear-filters', variant: 'ghost' },
      });
    }
    const countText = total === items.length ? `${total} ${total === 1 ? 'proyecto' : 'proyectos'}` : `${items.length} de ${total} proyectos`;
    return `<div class="proj-grid">${items.map(cardHtml).join('')}</div><p class="proj-result-count" id="projectsResultCount" aria-live="polite">${countText}</p>`;
  }

  function toolbarHtml() {
    const statusOptions = [{ id: 'all', label: 'Todos los estados' }].concat(PROJECT_STATUS_ORDER.map((id) => ({ id, label: PROJECT_STATUS[id].label })));
    const priorityOptions = [{ id: 'all', label: 'Todas las prioridades' }].concat(PRIORITY_ORDER.map((id) => ({ id, label: `Prioridad ${PRIORITIES[id].label.toLowerCase()}` })));
    return `
      <div class="proj-toolbar panel">
        <div class="input-icon proj-search">
          <i data-lucide="search"></i>
          <input class="input" id="projSearch" type="search" placeholder="Buscar proyectos por nombre, descripción, checklist o notas…" aria-label="Buscar proyectos" value="${escapeHtml(filters.search)}" autocomplete="off">
        </div>
        <div class="proj-filter-selects">
          <select class="select input-sm" id="projStatusFilter" aria-label="Filtrar por estado">
            ${statusOptions.map((option) => `<option value="${option.id}"${filters.status === option.id ? ' selected' : ''}>${escapeHtml(option.label)}</option>`).join('')}
          </select>
          <select class="select input-sm" id="projPriorityFilter" aria-label="Filtrar por prioridad">
            ${priorityOptions.map((option) => `<option value="${option.id}"${filters.priority === option.id ? ' selected' : ''}>${escapeHtml(option.label)}</option>`).join('')}
          </select>
          <select class="select input-sm" id="projSort" aria-label="Ordenar proyectos">
            ${SORT_OPTIONS.map((option) => `<option value="${option.id}"${filters.sort === option.id ? ' selected' : ''}>${escapeHtml(option.label)}</option>`).join('')}
          </select>
          <button class="btn btn-ghost btn-sm" type="button" data-action="clear-filters" ${hasActiveFilters() ? '' : 'hidden'}><i data-lucide="rotate-ccw"></i>Limpiar</button>
        </div>
      </div>`;
  }

  function overviewHtml() {
    const projects = Nexus.store.getState().projects;
    const overall = overallProgress();
    const activeCount = Nexus.store.activeProjectCount();
    const tiles = PROJECT_STATUS_ORDER.map((id) => {
      const status = PROJECT_STATUS[id];
      const count = projects.filter((project) => project.status === id).length;
      const active = filters.status === id;
      return `
        <button class="proj-status-tile${active ? ' is-active' : ''}" type="button" data-action="filter-status" data-status="${id}" style="--status-rgb:${status.rgb}" aria-pressed="${active}" title="Filtrar por estado: ${escapeHtml(status.label)}">
          <span class="proj-status-tile-icon"><i data-lucide="${status.icon}"></i></span>
          <span class="proj-status-tile-body">
            <span class="proj-status-tile-count">${count}</span>
            <span class="proj-status-tile-label">${escapeHtml(status.label)}</span>
          </span>
        </button>`;
    }).join('');
    return `
      <section class="proj-overview panel" aria-label="Resumen de proyectos">
        <div class="proj-overall">
          <div class="proj-overall-head">
            <div>
              <p class="proj-overall-label">Progreso global</p>
              <p class="proj-overall-sub">${projects.length ? `Media de ${projects.length} ${projects.length === 1 ? 'proyecto' : 'proyectos'} · ${activeCount} ${activeCount === 1 ? 'activo' : 'activos'}` : 'Sin proyectos todavía'}</p>
            </div>
            <span class="proj-overall-value">${overall}<small>%</small></span>
          </div>
          <div class="proj-bar proj-overall-bar" role="progressbar" aria-label="Progreso global" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${overall}"><span style="width:${overall}%"></span></div>
        </div>
        <div class="proj-status-tiles">${tiles}</div>
      </section>`;
  }

  function updateList() {
    const view = root();
    if (!view) return;
    const list = $('#projectList', view);
    if (!list) { renderView(view); return; }
    list.innerHTML = listHtml();
    const clearBtn = $('[data-action="clear-filters"]', view);
    if (clearBtn) clearBtn.hidden = !hasActiveFilters();
    Nexus.icons.refresh();
  }

  function renderView(view) {
    if (!view) return;
    if (filters.status !== 'all' && !PROJECT_STATUS[filters.status]) filters.status = 'all';
    if (filters.priority !== 'all' && !PRIORITIES[filters.priority]) filters.priority = 'all';
    if (!SORT_OPTIONS.some((option) => option.id === filters.sort)) filters.sort = 'recent';
    view.innerHTML = `
      <div class="proj-view">
        <div class="view-head">
          <div>
            <p class="view-kicker">Módulo 04 · Objetivos en marcha</p>
            <h2 class="view-title">Proyectos</h2>
            <p class="view-desc">Organiza lo que tienes entre manos: estado, prioridad, fecha límite, checklist de pasos, notas e historial de cada proyecto.</p>
          </div>
          <div class="view-actions">
            <button class="btn btn-primary" type="button" data-action="new-project"><i data-lucide="folder-plus"></i>Nuevo proyecto</button>
          </div>
        </div>
        ${overviewHtml()}
        ${toolbarHtml()}
        <div id="projectList" class="proj-list">${listHtml()}</div>
      </div>`;
    Nexus.icons.refresh();
  }

  /* ---------- Editor de proyecto ---------- */
  function progressDefaultFor(status, current) {
    if (status === 'pendiente') return 0;
    if (status === 'completado') return 100;
    if (status === 'en-progreso') return (current <= 0 || current >= 100) ? 50 : current;
    if (typeof current === 'number' && current > 0 && current < 100) return current;
    return 25;
  }

  function openEditor(project) {
    const isNew = !project;
    const value = project || {
      name: '', description: '', status: 'pendiente', priority: 'media', progress: 0, dueDate: '',
    };
    const todayStr = Nexus.utils.localDayKey(new Date());
    const statusChoices = PROJECT_STATUS_ORDER.map((id) => {
      const status = PROJECT_STATUS[id];
      return `
        <div class="choice-option" data-opt="${id}">
          <input type="radio" id="projStatus-${id}" name="status" value="${id}" ${value.status === id ? 'checked' : ''}>
          <label class="choice-label" for="projStatus-${id}"><i data-lucide="${status.icon}"></i>${escapeHtml(status.label)}</label>
        </div>`;
    }).join('');
    const priorityChoices = PRIORITY_ORDER.map((id) => {
      const prio = PRIORITIES[id];
      return `
        <div class="choice-option" data-opt="${id}">
          <input type="radio" id="projPrio-${id}" name="priority" value="${id}" ${value.priority === id ? 'checked' : ''}>
          <label class="choice-label" for="projPrio-${id}"><i data-lucide="${PRIORITY_ICONS[id]}"></i>${escapeHtml(prio.label)}</label>
        </div>`;
    }).join('');
    let checklistDraft = (Array.isArray(value.checklist) ? value.checklist : []).map((item) => ({
      id: item.id || uid(),
      text: String(item.text || ''),
      done: item.done === true,
      createdAt: item.createdAt || nowIso(),
      doneAt: item.doneAt || '',
    }));

    const modal = Nexus.modal.open(`
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal modal-lg" role="dialog" aria-modal="true" aria-labelledby="projectEditorTitle">
          <div class="modal-head">
            <span class="modal-head-icon"><i data-lucide="${isNew ? 'folder-plus' : 'pencil'}"></i></span>
            <div class="modal-head-text">
              <p class="modal-eyebrow">Proyectos</p>
              <h2 class="modal-title" id="projectEditorTitle">${isNew ? 'Nuevo proyecto' : 'Editar proyecto'}</h2>
              <p class="modal-sub">${isNew ? 'Define el objetivo y el estado inicial. Podrás añadir notas e ir actualizando el progreso.' : 'Los cambios quedan registrados en el historial del proyecto.'}</p>
            </div>
            <button class="icon-btn modal-close" type="button" data-modal-close aria-label="Cerrar"><i data-lucide="x"></i></button>
          </div>
          <form id="projectEditorForm" novalidate>
            <div class="modal-body">
              <div class="form-grid">
                <div class="field span-2">
                  <label class="field-label" for="projName">Nombre del proyecto <span class="required-mark" aria-hidden="true">*</span></label>
                  <input class="input" id="projName" name="name" type="text" maxlength="120" required autocomplete="off" data-autofocus value="${escapeHtml(value.name)}" placeholder="p. ej. Rediseñar mi portafolio personal">
                  <p class="field-error" data-error-for="name"><i data-lucide="circle-alert"></i><span></span></p>
                </div>
                <div class="field span-2">
                  <label class="field-label" for="projDescription">Descripción <span class="optional">Opcional</span></label>
                  <textarea class="textarea" id="projDescription" name="description" rows="3" maxlength="2500" placeholder="¿Qué quieres conseguir? ¿Cuál es el primer paso?">${escapeHtml(value.description || '')}</textarea>
                </div>
                <div class="field span-2">
                  <span class="field-label" id="projStatusLabel">Estado</span>
                  <div class="choice-grid cols-4" role="radiogroup" aria-labelledby="projStatusLabel">${statusChoices}</div>
                </div>
                <div class="field">
                  <span class="field-label" id="projPrioLabel">Prioridad</span>
                  <div class="choice-grid cols-3" role="radiogroup" aria-labelledby="projPrioLabel">${priorityChoices}</div>
                </div>
                <div class="field">
                  <label class="field-label" for="projDueDate">Fecha límite <span class="optional">Opcional</span></label>
                  <input class="input" id="projDueDate" name="dueDate" type="date" value="${escapeHtml(value.dueDate || '')}" min="2000-01-01" max="2100-12-31">
                  <p class="field-hint">Déjala vacía si el proyecto no tiene una fecha concreta. Hoy es ${escapeHtml(formatShortDate(todayStr + 'T00:00:00'))}.</p>
                  <p class="field-error" data-error-for="dueDate"><i data-lucide="circle-alert"></i><span></span></p>
                </div>
                <div class="field span-2">
                  <label class="field-label" for="projProgress">Progreso <span class="optional" id="projProgressHint"></span></label>
                  <div class="range-row">
                    <input class="range" id="projProgress" name="progress" type="range" min="0" max="100" step="5" value="${clamp(Number(value.progress) || 0, 0, 100)}">
                    <output class="range-value" id="projProgressValue">${clamp(Number(value.progress) || 0, 0, 100)}%</output>
                  </div>
                </div>
                <div class="field span-2">
                  <span class="field-label" id="projChecklistLabel">Checklist de pasos <span class="optional">Opcional</span></span>
                  <p class="field-hint">Divide el proyecto en pasos concretos. Podrás marcarlos y añadir más desde el detalle.</p>
                  <ul class="proj-check-edit" id="projChecklistEdit" aria-labelledby="projChecklistLabel"></ul>
                  <div class="proj-check-add">
                    <label class="sr-only" for="projChecklistInput">Nuevo paso de la checklist</label>
                    <input class="input input-sm" id="projChecklistInput" type="text" maxlength="${CHECKLIST_MAX_TEXT}" placeholder="Nuevo paso… p. ej. Definir la paleta de colores" autocomplete="off">
                    <button class="btn btn-ghost btn-sm" type="button" data-checklist-add><i data-lucide="plus"></i>Añadir paso</button>
                  </div>
                  <p class="field-hint" id="projChecklistCount"></p>
                  <p class="field-error" id="projChecklistError"><i data-lucide="circle-alert"></i><span></span></p>
                </div>
              </div>
            </div>
            <div class="modal-foot">
              <span class="modal-foot-note">Los campos con <span class="required-mark">*</span> son obligatorios</span>
              <button class="btn btn-ghost" type="button" data-modal-close>Cancelar</button>
              <button class="btn btn-primary" type="submit"><i data-lucide="${isNew ? 'plus' : 'save'}"></i>${isNew ? 'Crear proyecto' : 'Guardar cambios'}</button>
            </div>
          </form>
        </div>
      </div>`);
    if (!modal) return;
    const form = $('#projectEditorForm', modal);
    const range = $('#projProgress', modal);
    const rangeValue = $('#projProgressValue', modal);
    const rangeHint = $('#projProgressHint', modal);
    let lastStatus = (form.querySelector('input[name="status"]:checked') || {}).value || 'pendiente';

    function paintRange() {
      const pct = clamp(Number(range.value) || 0, 0, 100);
      range.style.setProperty('--fill', pct + '%');
      rangeValue.textContent = pct + '%';
    }
    function syncStatusRules() {
      const status = (form.querySelector('input[name="status"]:checked') || {}).value || 'pendiente';
      const locked = status === 'pendiente' || status === 'completado';
      if (locked) range.value = String(status === 'pendiente' ? 0 : 100);
      else if (status !== lastStatus) range.value = String(progressDefaultFor(status, Number(range.value) || 0));
      range.disabled = locked;
      rangeHint.textContent = status === 'pendiente' ? 'Se asigna 0 % a los proyectos pendientes.' : status === 'completado' ? 'Se asigna 100 % a los proyectos completados.' : 'Ajusta el avance real del proyecto.';
      lastStatus = status;
      paintRange();
    }
    form.querySelectorAll('input[name="status"]').forEach((radio) => radio.addEventListener('change', syncStatusRules));
    range.addEventListener('input', paintRange);
    paintRange();
    syncStatusRules();

    const checkListEl = $('#projChecklistEdit', modal);
    const checkInput = $('#projChecklistInput', modal);
    const checkErrorEl = $('#projChecklistError', modal);
    const checkCountEl = $('#projChecklistCount', modal);

    function setCheckError(message) {
      if (!checkErrorEl) return;
      const span = checkErrorEl.querySelector('span');
      if (span) span.textContent = message || '';
      checkErrorEl.classList.toggle('is-visible', Boolean(message));
    }
    function updateChecklistMeta() {
      if (!checkCountEl) return;
      const done = checklistDraft.filter((item) => item.done).length;
      checkCountEl.textContent = checklistDraft.length
        ? `${checklistDraft.length} ${checklistDraft.length === 1 ? 'paso' : 'pasos'} · ${done} ${done === 1 ? 'completado' : 'completados'}`
        : '';
    }
    function renderChecklistDraft() {
      if (!checkListEl) return;
      if (!checklistDraft.length) {
        checkListEl.innerHTML = '<li class="proj-check-edit-empty"><i data-lucide="list-checks"></i><span>Aún no hay pasos. Añade el primero para dividir el proyecto en tareas concretas.</span></li>';
      } else {
        checkListEl.innerHTML = checklistDraft.map((item) => `
          <li class="proj-check-edit-item${item.done ? ' is-done' : ''}" data-check-row="${escapeHtml(item.id)}">
            <label class="proj-check-toggle" title="${item.done ? 'Marcar como pendiente' : 'Marcar como completado'}">
              <input type="checkbox" data-check-done="${escapeHtml(item.id)}" ${item.done ? 'checked' : ''} aria-label="Paso completado: ${escapeHtml(item.text)}">
              <span class="proj-check-box" aria-hidden="true"><i data-lucide="check"></i></span>
            </label>
            <input class="input input-sm proj-check-edit-input" type="text" maxlength="${CHECKLIST_MAX_TEXT}" value="${escapeHtml(item.text)}" data-check-text="${escapeHtml(item.id)}" aria-label="Texto del paso" placeholder="Describe el paso" autocomplete="off">
            <button class="icon-btn icon-btn-sm is-danger" type="button" data-check-remove="${escapeHtml(item.id)}" aria-label="Eliminar paso: ${escapeHtml(item.text || 'sin texto')}" title="Eliminar paso"><i data-lucide="trash-2"></i></button>
          </li>`).join('');
      }
      updateChecklistMeta();
      Nexus.icons.refresh();
    }
    function addDraftStep() {
      const raw = checkInput.value.replace(/\s+/g, ' ').trim();
      if (!raw) {
        setCheckError('Escribe el texto del paso antes de añadirlo.');
        checkInput.focus();
        return;
      }
      if (checklistDraft.length >= CHECKLIST_MAX_ITEMS) {
        setCheckError(`La checklist admite como máximo ${CHECKLIST_MAX_ITEMS} pasos.`);
        checkInput.focus();
        return;
      }
      checklistDraft.push({ id: uid(), text: raw.slice(0, CHECKLIST_MAX_TEXT), done: false, createdAt: nowIso(), doneAt: '' });
      checkInput.value = '';
      setCheckError('');
      renderChecklistDraft();
      checkInput.focus();
    }
    if (checkListEl) {
      checkListEl.addEventListener('click', (event) => {
        const removeBtn = event.target.closest('[data-check-remove]');
        if (!removeBtn) return;
        checklistDraft = checklistDraft.filter((item) => item.id !== removeBtn.dataset.checkRemove);
        setCheckError('');
        renderChecklistDraft();
      });
      checkListEl.addEventListener('input', (event) => {
        const textInput = event.target.closest('[data-check-text]');
        if (!textInput) return;
        const item = checklistDraft.find((entry) => entry.id === textInput.dataset.checkText);
        if (item) item.text = textInput.value;
        if (textInput.value.trim()) setCheckError('');
      });
      checkListEl.addEventListener('change', (event) => {
        const box = event.target.closest('[data-check-done]');
        if (!box) return;
        const item = checklistDraft.find((entry) => entry.id === box.dataset.checkDone);
        if (!item) return;
        item.done = box.checked;
        item.doneAt = box.checked ? (item.doneAt || nowIso()) : '';
        const row = box.closest('.proj-check-edit-item');
        if (row) row.classList.toggle('is-done', item.done);
        updateChecklistMeta();
      });
    }
    if (checkInput) {
      checkInput.addEventListener('input', () => { if (checkInput.value.trim()) setCheckError(''); });
      checkInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') { event.preventDefault(); addDraftStep(); }
      });
    }
    const addStepBtn = modal.querySelector('[data-checklist-add]');
    if (addStepBtn) addStepBtn.addEventListener('click', addDraftStep);
    renderChecklistDraft();

    modal.querySelectorAll('[data-modal-close]').forEach((btn) => btn.addEventListener('click', () => Nexus.modal.close()));
    const setError = (name, message) => {
      const err = form.querySelector(`[data-error-for="${name}"]`);
      const input = form.querySelector(`[name="${name}"]`);
      if (err) { err.classList.toggle('is-visible', Boolean(message)); const span = err.querySelector('span'); if (span) span.textContent = message || ''; }
      if (input) { if (message) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
    };
    form.elements.name.addEventListener('input', () => setError('name', ''));
    form.elements.dueDate.addEventListener('input', () => setError('dueDate', ''));

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      setError('name', ''); setError('dueDate', ''); setCheckError('');
      const status = (form.querySelector('input[name="status"]:checked') || {}).value;
      const priority = (form.querySelector('input[name="priority"]:checked') || {}).value;
      const name = form.elements.name.value.trim();
      const description = form.elements.description.value.trim();
      const dueDate = form.elements.dueDate.value;
      let progress = Number(range.value);
      let firstInvalid = null;
      if (!name) { setError('name', 'El nombre del proyecto es obligatorio.'); firstInvalid = form.elements.name; }
      else if (name.length > 120) { setError('name', 'El nombre no puede superar los 120 caracteres.'); firstInvalid = firstInvalid || form.elements.name; }
      if (!PROJECT_STATUS[status]) { setError('name', 'Selecciona un estado válido.'); firstInvalid = firstInvalid || form.elements.name; }
      if (!PRIORITIES[priority]) { setError('name', 'Selecciona una prioridad válida.'); firstInvalid = firstInvalid || form.elements.name; }
      if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) { setError('dueDate', 'La fecha límite no es válida.'); firstInvalid = firstInvalid || form.elements.dueDate; }
      else if (dueDate) {
        const check = new Date(dueDate + 'T00:00:00');
        if (Number.isNaN(check.getTime())) { setError('dueDate', 'La fecha límite no es válida.'); firstInvalid = firstInvalid || form.elements.dueDate; }
      }
      const cleanedChecklist = [];
      let checklistError = '';
      for (const item of checklistDraft) {
        const stepText = String(item.text || '').replace(/\s+/g, ' ').trim();
        if (!stepText) {
          const emptyInput = checkListEl ? Array.from(checkListEl.querySelectorAll('[data-check-text]')).find((el) => el.dataset.checkText === item.id) : null;
          firstInvalid = firstInvalid || emptyInput || checkInput;
          checklistError = 'Los pasos de la checklist no pueden estar vacíos. Completa el texto o elimínalos.';
          break;
        }
        cleanedChecklist.push({
          id: item.id || uid(),
          text: stepText.slice(0, CHECKLIST_MAX_TEXT),
          done: item.done === true,
          createdAt: item.createdAt || nowIso(),
          doneAt: item.done ? (item.doneAt || nowIso()) : '',
        });
      }
      if (!checklistError && cleanedChecklist.length > CHECKLIST_MAX_ITEMS) {
        checklistError = `La checklist admite como máximo ${CHECKLIST_MAX_ITEMS} pasos.`;
        firstInvalid = firstInvalid || checkInput;
      }
      if (checklistError) setCheckError(checklistError);
      if (firstInvalid) { firstInvalid.focus(); return; }
      if (status === 'pendiente') progress = 0; else if (status === 'completado') progress = 100; else progress = clamp(Math.round(progress), 0, 100);
      saveProject(project || null, { name, description, status, priority, progress, dueDate, checklist: cleanedChecklist });
    });
  }

  function logChecklistDiff(previous, next, log) {
    const prevById = new Map((previous || []).map((item) => [item.id, item]));
    const nextById = new Map((next || []).map((item) => [item.id, item]));
    (next || []).forEach((item) => {
      const old = prevById.get(item.id);
      if (!old) {
        log('checklist', `Paso añadido: «${truncate(item.text, 80)}»`);
        return;
      }
      if (old.done !== item.done) log('checklist', item.done ? `Paso completado: «${truncate(item.text, 80)}»` : `Paso reabierto: «${truncate(item.text, 80)}»`);
      if (old.text !== item.text) log('checklist', `Paso actualizado: «${truncate(item.text, 80)}»`);
    });
    (previous || []).forEach((item) => {
      if (!nextById.has(item.id)) log('checklist', `Paso eliminado: «${truncate(item.text, 80)}»`);
    });
  }

  function saveProject(original, data) {
    const isNew = !original;
    const now = nowIso();
    const savedId = isNew ? uid() : original.id;
    const checklist = Array.isArray(data.checklist) ? data.checklist : [];
    const ok = Nexus.store.commit((draft) => {
      if (isNew) {
        const history = [{ id: uid(), type: 'created', label: 'Proyecto creado', at: now }];
        if (checklist.length) history.push({ id: uid(), type: 'checklist', label: `Checklist inicial con ${checklist.length} ${checklist.length === 1 ? 'paso' : 'pasos'}`, at: now });
        const project = {
          id: savedId, name: data.name, description: data.description, status: data.status, priority: data.priority,
          progress: data.progress, dueDate: data.dueDate || '', createdAt: now, updatedAt: now, isSample: false,
          checklist, notes: [], history,
        };
        draft.projects.unshift(project);
        Nexus.store.pushActivity(draft, 'project', `Creaste el proyecto «${data.name}»`, 'proyectos');
      } else {
        const project = draft.projects.find((entry) => entry.id === original.id);
        if (!project) throw new Error('El proyecto ya no existe. Puede que se haya eliminado.');
        if (!Array.isArray(project.history) || !project.history.length) project.history = [{ id: uid(), type: 'created', label: 'Proyecto creado', at: project.createdAt || now }];
        const previousChecklist = Array.isArray(project.checklist) ? project.checklist : [];
        let logged = 0;
        const log = (type, label) => { Nexus.store.pushHistory(project, type, label); logged += 1; };
        if (project.status !== data.status) log('status', `Estado cambiado a ${PROJECT_STATUS[data.status].label}`);
        if (project.priority !== data.priority) log('priority', `Prioridad cambiada a ${PRIORITIES[data.priority].label.toLowerCase()}`);
        if (project.progress !== data.progress) log('progress', `Progreso actualizado al ${data.progress} %`);
        if (project.name !== data.name || project.description !== data.description) log('details', 'Detalles del proyecto actualizados');
        if ((project.dueDate || '') !== (data.dueDate || '')) {
          log('due', data.dueDate ? `Fecha límite fijada: ${formatShortDate(data.dueDate + 'T00:00:00')}` : 'Fecha límite eliminada');
        }
        logChecklistDiff(previousChecklist, checklist, log);
        if (logged === 0) log('edited', 'Proyecto editado');
        project.name = data.name;
        project.description = data.description;
        project.status = data.status;
        project.priority = data.priority;
        project.progress = data.progress;
        project.dueDate = data.dueDate || '';
        project.checklist = checklist;
        Nexus.store.pushActivity(draft, 'project', `Actualizaste el proyecto «${data.name}»`, 'proyectos');
      }
      return true;
    }, { source: 'proyecto', errorMessage: isNew ? 'No se pudo crear el proyecto.' : 'No se pudieron guardar los cambios.' });

    if (!ok) return;
    Nexus.modal.close();
    if (isNew) { resetFilters(); renderView(root()); }
    else if (!visibleProjects().some((project) => project.id === savedId)) { resetFilters(); renderView(root()); }
    Nexus.app.highlightRecord('proyectos', savedId);
    Nexus.toast(isNew ? 'Proyecto creado' : 'Proyecto actualizado', isNew ? `«${data.name}» ya está en tu lista de proyectos.` : `Se guardaron los cambios de «${data.name}».`, 'success');
  }

  /* ---------- Cambios rápidos ---------- */
  function reopenIfDetail(id, refreshDetail, focusTarget = null) {
    if (!refreshDetail || !Nexus.modal.isOpen()) return;
    if (!getProject(id)) return;
    const previousBackdrop = document.querySelector('#modalRoot .modal-backdrop');
    const scrollTop = previousBackdrop ? previousBackdrop.scrollTop : 0;
    openDetail(id);
    const nextBackdrop = document.querySelector('#modalRoot .modal-backdrop');
    if (nextBackdrop) nextBackdrop.scrollTop = scrollTop;
    const modalRoot = document.querySelector('#modalRoot');
    if (!modalRoot) return;
    if (!focusTarget) return;
    // Se enfoca después del rAF de Nexus.modal.open, que enfoca el primer campo del modal.
    requestAnimationFrame(() => {
      const currentRoot = document.querySelector('#modalRoot');
      if (!currentRoot) return;
      const target = typeof focusTarget === 'function'
        ? focusTarget(currentRoot)
        : currentRoot.querySelector(focusTarget.startsWith('#') || focusTarget.startsWith('[') ? focusTarget : '#' + focusTarget);
      if (target && typeof target.focus === 'function') target.focus({ preventScroll: true });
    });
  }

  function changeStatus(id, status, { refreshDetail = false } = {}) {
    const project = getProject(id);
    if (!project) return;
    if (!PROJECT_STATUS[status] || project.status === status) return;
    if (project.status === 'completado' && status === 'en-progreso') {
      // Reabrir un proyecto completado: se mantiene el progreso como referencia salvo que fuera 100
    }
    const ok = Nexus.store.commit((draft) => {
      const entry = draft.projects.find((item) => item.id === id);
      if (!entry) throw new Error('El proyecto ya no existe.');
      const newProgress = nextProgressFor(entry.progress, status);
      const progressChanged = newProgress !== entry.progress;
      entry.status = status;
      entry.progress = newProgress;
      Nexus.store.pushHistory(entry, 'status', `Estado cambiado a ${PROJECT_STATUS[status].label}`);
      if (progressChanged) Nexus.store.pushHistory(entry, 'progress', `Progreso actualizado al ${newProgress} %`);
      Nexus.store.pushActivity(draft, 'project', `Cambiaste «${entry.name}» a ${PROJECT_STATUS[status].label}`, 'proyectos');
      return true;
    }, { source: 'proyecto', errorMessage: 'No se pudo cambiar el estado del proyecto.' });
    if (!ok) return;
    Nexus.toast('Estado actualizado', `«${project.name}» ahora está en ${PROJECT_STATUS[status].label}.`, 'success', 2600);
    reopenIfDetail(id, refreshDetail);
  }

  function updateProgress(id, value, { refreshDetail = false } = {}) {
    const project = getProject(id);
    if (!project) return;
    const pct = clamp(Math.round(Number(value) || 0), 0, 100);
    if (project.progress === pct) return;
    const ok = Nexus.store.commit((draft) => {
      const entry = draft.projects.find((item) => item.id === id);
      if (!entry) throw new Error('El proyecto ya no existe.');
      if (entry.status === 'pendiente' || entry.status === 'completado') return false;
      entry.progress = pct;
      Nexus.store.pushHistory(entry, 'progress', `Progreso actualizado al ${pct} %`);
      Nexus.store.pushActivity(draft, 'project', `Actualizaste el progreso de «${entry.name}» al ${pct} %`, 'proyectos');
      return true;
    }, { source: 'proyecto', errorMessage: 'No se pudo actualizar el progreso.' });
    if (!ok) return;
    Nexus.toast('Progreso actualizado', `«${project.name}» va al ${pct} %.`, 'success', 2200);
    reopenIfDetail(id, refreshDetail);
  }

  function addNote(id, text) {
    const clean = String(text || '').trim();
    if (!clean) return false;
    const ok = Nexus.store.commit((draft) => {
      const entry = draft.projects.find((item) => item.id === id);
      if (!entry) throw new Error('El proyecto ya no existe.');
      entry.notes = Array.isArray(entry.notes) ? entry.notes : [];
      entry.notes.push({ id: uid(), text: clean.slice(0, 1200), createdAt: nowIso() });
      Nexus.store.pushHistory(entry, 'note', 'Nota añadida al proyecto');
      return true;
    }, { source: 'proyecto', errorMessage: 'No se pudo añadir la nota.' });
    return ok;
  }

  function deleteNote(id, noteId) {
    const project = getProject(id);
    if (!project) return;
    const ok = Nexus.store.commit((draft) => {
      const entry = draft.projects.find((item) => item.id === id);
      if (!entry) throw new Error('El proyecto ya no existe.');
      const index = (entry.notes || []).findIndex((note) => note.id === noteId);
      if (index < 0) return false;
      entry.notes.splice(index, 1);
      Nexus.store.pushHistory(entry, 'note', 'Nota eliminada del proyecto');
      return true;
    }, { source: 'proyecto', errorMessage: 'No se pudo eliminar la nota.' });
    if (ok) {
      Nexus.toast('Nota eliminada', '', 'info', 1800);
      reopenIfDetail(id, true);
    }
  }

  function addChecklistStep(id, rawText) {
    const clean = String(rawText || '').replace(/\s+/g, ' ').trim().slice(0, CHECKLIST_MAX_TEXT);
    if (!clean) return { ok: false, error: 'Escribe el texto del paso antes de añadirlo.' };
    const project = getProject(id);
    if (!project) return { ok: false, error: 'El proyecto ya no existe. Puede que se haya eliminado.' };
    if ((project.checklist || []).length >= CHECKLIST_MAX_ITEMS) return { ok: false, error: `La checklist admite como máximo ${CHECKLIST_MAX_ITEMS} pasos.` };
    const ok = Nexus.store.commit((draft) => {
      const entry = draft.projects.find((item) => item.id === id);
      if (!entry) throw new Error('El proyecto ya no existe.');
      entry.checklist = Array.isArray(entry.checklist) ? entry.checklist : [];
      entry.checklist.push({ id: uid(), text: clean, done: false, createdAt: nowIso(), doneAt: '' });
      Nexus.store.pushHistory(entry, 'checklist', `Paso añadido: «${truncate(clean, 80)}»`);
      return true;
    }, { source: 'proyecto', errorMessage: 'No se pudo añadir el paso a la checklist.' });
    return ok ? { ok: true } : { ok: false, error: '' };
  }

  function toggleChecklistStep(id, stepId, done, { refreshDetail = false } = {}) {
    const project = getProject(id);
    if (!project) return;
    const step = (project.checklist || []).find((item) => item.id === stepId);
    if (!step || step.done === done) return;
    const ok = Nexus.store.commit((draft) => {
      const entry = draft.projects.find((item) => item.id === id);
      if (!entry) throw new Error('El proyecto ya no existe.');
      const target = (entry.checklist || []).find((item) => item.id === stepId);
      if (!target || target.done === done) return false;
      target.done = done;
      target.doneAt = done ? nowIso() : '';
      Nexus.store.pushHistory(entry, 'checklist', `${done ? 'Paso completado' : 'Paso reabierto'}: «${truncate(target.text, 80)}»`);
      Nexus.store.pushActivity(draft, 'project', `${done ? 'Completaste' : 'Reabriste'} el paso «${truncate(target.text, 55)}» de «${truncate(entry.name, 45)}»`, 'proyectos');
      return true;
    }, { source: 'proyecto', errorMessage: 'No se pudo actualizar el paso de la checklist.' });
    const focusToggle = (modalRoot) => Array.from(modalRoot.querySelectorAll('[data-check-toggle]')).find((node) => node.dataset.checkToggle === stepId) || null;
    if (!ok) { reopenIfDetail(id, refreshDetail, focusToggle); return; }
    const stats = checklistStats(getProject(id));
    if (done && stats.total && stats.done === stats.total) {
      Nexus.toast('¡Checklist completada!', `Has completado los ${stats.total} ${stats.total === 1 ? 'paso' : 'pasos'} de «${truncate(project.name, 45)}».`, 'success', 3200);
    } else {
      Nexus.toast(done ? 'Paso completado' : 'Paso reabierto', `«${truncate(step.text, 55)}» · ${stats.done}/${stats.total} pasos.`, 'success', 2200);
    }
    reopenIfDetail(id, refreshDetail, focusToggle);
  }

  function deleteChecklistStep(id, stepId, { refreshDetail = false } = {}) {
    const project = getProject(id);
    if (!project) return;
    const step = (project.checklist || []).find((item) => item.id === stepId);
    if (!step) return;
    const ok = Nexus.store.commit((draft) => {
      const entry = draft.projects.find((item) => item.id === id);
      if (!entry) throw new Error('El proyecto ya no existe.');
      const index = (entry.checklist || []).findIndex((item) => item.id === stepId);
      if (index < 0) return false;
      entry.checklist.splice(index, 1);
      Nexus.store.pushHistory(entry, 'checklist', `Paso eliminado: «${truncate(step.text, 80)}»`);
      return true;
    }, { source: 'proyecto', errorMessage: 'No se pudo eliminar el paso de la checklist.' });
    if (!ok) return;
    Nexus.toast('Paso eliminado', `«${truncate(step.text, 55)}» se quitó de la checklist.`, 'info', 2000);
    reopenIfDetail(id, refreshDetail, '#projCheckInput');
  }

  function syncProgressFromChecklist(id, { refreshDetail = false } = {}) {
    const project = getProject(id);
    if (!project) return;
    if (project.status === 'pendiente' || project.status === 'completado') return;
    const stats = checklistStats(project);
    if (!stats.total || project.progress === stats.pct) return;
    const ok = Nexus.store.commit((draft) => {
      const entry = draft.projects.find((item) => item.id === id);
      if (!entry) throw new Error('El proyecto ya no existe.');
      if (entry.status === 'pendiente' || entry.status === 'completado') return false;
      entry.progress = stats.pct;
      Nexus.store.pushHistory(entry, 'progress', `Progreso actualizado al ${stats.pct} % (según la checklist)`);
      Nexus.store.pushActivity(draft, 'project', `Actualizaste el progreso de «${truncate(entry.name, 55)}» al ${stats.pct} %`, 'proyectos');
      return true;
    }, { source: 'proyecto', errorMessage: 'No se pudo aplicar el progreso de la checklist.' });
    if (!ok) return;
    Nexus.toast('Progreso sincronizado', `«${truncate(project.name, 45)}» va al ${stats.pct} % según la checklist.`, 'success', 2400);
    reopenIfDetail(id, refreshDetail, '[data-checklist-sync]');
  }

  async function deleteProject(id) {
    const project = getProject(id);
    if (!project) return;
    const check = checklistStats(project);
    const confirmed = await Nexus.modal.confirm({
      title: `¿Eliminar el proyecto «${truncate(project.name, 55)}»?`,
      message: 'Se eliminará el proyecto junto con su checklist, notas e historial.',
      html: `<div class="confirm-summary"><div class="confirm-summary-item"><span>Pasos de checklist</span><strong>${check.total ? `${check.done}/${check.total}` : '0'}</strong></div><div class="confirm-summary-item"><span>Notas</span><strong>${(project.notes || []).length}</strong></div><div class="confirm-summary-item"><span>Eventos de historial</span><strong>${(project.history || []).length}</strong></div></div>`,
      note: 'Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar proyecto',
      icon: 'trash-2',
      danger: true,
    });
    if (!confirmed) return;
    const ok = Nexus.store.commit((draft) => {
      const index = draft.projects.findIndex((entry) => entry.id === id);
      if (index < 0) throw new Error('El proyecto ya no existe.');
      draft.projects.splice(index, 1);
      Nexus.store.pushActivity(draft, 'project', `Eliminaste el proyecto «${project.name}»`, 'proyectos');
      return true;
    }, { source: 'proyecto', errorMessage: 'No se pudo eliminar el proyecto.' });
    if (ok) Nexus.toast('Proyecto eliminado', `«${project.name}» se eliminó junto con su checklist, notas e historial.`, 'success');
  }

  /* ---------- Detalle: notas e historial ---------- */
  function openDetail(id) {
    const project = getProject(id);
    if (!project) { Nexus.toast('Proyecto no encontrado', 'Puede que se haya eliminado.', 'warning'); return; }
    const status = PROJECT_STATUS[project.status];
    const prio = PRIORITIES[project.priority];
    const due = dueInfo(project.dueDate, project.status);
    const notes = (project.notes || []).slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const history = (project.history || []).slice().reverse();
    const progressLocked = project.status === 'pendiente' || project.status === 'completado';
    const check = checklistStats(project);
    const checkSynced = check.pct === project.progress;
    const syncTitle = progressLocked
      ? 'Cambia el estado del proyecto a En progreso o Pausado para aplicar el avance.'
      : checkSynced
        ? 'El progreso del proyecto ya coincide con la checklist.'
        : 'Usar el porcentaje de la checklist como progreso del proyecto.';

    const checklistHtml = check.items.length ? check.items.map((item) => `
      <li class="proj-check-item${item.done ? ' is-done' : ''}">
        <label class="proj-check-toggle" title="${item.done ? 'Marcar como pendiente' : 'Marcar como completado'}">
          <input type="checkbox" data-check-toggle="${escapeHtml(item.id)}" ${item.done ? 'checked' : ''} aria-label="${item.done ? 'Marcar como pendiente' : 'Marcar como completado'}: ${escapeHtml(item.text)}">
          <span class="proj-check-box" aria-hidden="true"><i data-lucide="check"></i></span>
        </label>
        <span class="proj-check-text">${escapeHtml(item.text)}</span>
        <button class="icon-btn icon-btn-sm is-danger proj-check-delete" type="button" data-check-delete="${escapeHtml(item.id)}" aria-label="Eliminar paso: ${escapeHtml(item.text)}" title="Eliminar paso"><i data-lucide="trash-2"></i></button>
      </li>`).join('') : '<li class="proj-empty-mini"><i data-lucide="list-checks"></i><span>Sin pasos todavía. Añade el primero para dividir el proyecto en tareas concretas.</span></li>';

    const notesHtml = notes.length ? notes.map((note) => `
      <li class="proj-note">
        <p class="proj-note-text">${escapeHtml(note.text)}</p>
        <div class="proj-note-foot">
          <span class="proj-note-date"><i data-lucide="clock-3"></i>${escapeHtml(formatDateTime(note.createdAt))}</span>
          <button class="icon-btn icon-btn-sm is-danger" type="button" data-note-delete="${escapeHtml(note.id)}" aria-label="Eliminar nota" title="Eliminar nota"><i data-lucide="trash-2"></i></button>
        </div>
      </li>`).join('') : '<li class="proj-empty-mini"><i data-lucide="notebook-pen"></i><span>Sin notas todavía. Usa el campo de arriba para registrar decisiones y próximos pasos.</span></li>';

    const historyHtml = history.length ? history.map((entry) => `
      <li class="proj-history-item">
        <span class="proj-history-dot"><i data-lucide="${HISTORY_ICONS[entry.type] || 'circle-dot'}"></i></span>
        <div class="proj-history-body">
          <p class="proj-history-label">${escapeHtml(entry.label)}</p>
          <p class="proj-history-date">${escapeHtml(formatDateTime(entry.at))}</p>
        </div>
      </li>`).join('') : '<li class="proj-empty-mini"><span>Sin eventos registrados.</span></li>';

    const modal = Nexus.modal.open(`
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal modal-lg" role="dialog" aria-modal="true" aria-labelledby="projectDetailTitle">
          <div class="modal-head">
            <span class="modal-head-icon" style="background:rgba(${status.rgb},.14);border-color:rgba(${status.rgb},.32);color:${status.color}"><i data-lucide="folder-kanban"></i></span>
            <div class="modal-head-text">
              <p class="modal-eyebrow">Proyectos · ${escapeHtml(status.label)}</p>
              <h2 class="modal-title" id="projectDetailTitle">${escapeHtml(project.name)}</h2>
              <p class="modal-sub">Creado el ${escapeHtml(formatLongDate(new Date(project.createdAt)))}</p>
            </div>
            <button class="icon-btn modal-close" type="button" data-modal-close aria-label="Cerrar"><i data-lucide="x"></i></button>
          </div>
          <div class="modal-body proj-detail-body">
            ${project.description ? `<p class="detail-desc">${escapeHtml(project.description)}</p>` : '<p class="detail-desc is-empty">Sin descripción.</p>'}
            <div class="proj-detail-meta">
              <div class="proj-meta-item" style="--status-rgb:${status.rgb}"><span class="proj-meta-label">Estado</span><span class="badge proj-status-badge" style="background:rgba(${status.rgb},.11);border-color:rgba(${status.rgb},.28);color:${status.color}"><i data-lucide="${status.icon}"></i>${escapeHtml(status.label)}</span></div>
              <div class="proj-meta-item"><span class="proj-meta-label">Prioridad</span><span class="proj-prio" style="color:${prio.color}"><i data-lucide="${PRIORITY_ICONS[project.priority]}"></i>Prioridad ${escapeHtml(prio.label.toLowerCase())}</span></div>
              <div class="proj-meta-item"><span class="proj-meta-label">Fecha límite</span><span class="proj-fact ${due.tone}"><i data-lucide="calendar-days"></i>${escapeHtml(due.text)}</span></div>
              <div class="proj-meta-item"><span class="proj-meta-label">Última actualización</span><span class="proj-fact"><i data-lucide="refresh-cw"></i>${escapeHtml(formatDateTime(project.updatedAt))}</span></div>
            </div>

            <section class="proj-detail-section">
              <h3 class="proj-section-title"><i data-lucide="gauge"></i>Estado y progreso</h3>
              <div class="proj-quick-panel">
                <div class="field">
                  <label class="field-label" for="detailStatus">Cambiar estado</label>
                  <select class="select input-sm" id="detailStatus">
                    ${PROJECT_STATUS_ORDER.map((sid) => `<option value="${sid}"${sid === project.status ? ' selected' : ''}>${escapeHtml(PROJECT_STATUS[sid].label)}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label class="field-label" for="detailProgress">Progreso <span class="optional" id="detailProgressHint">${progressLocked ? (project.status === 'pendiente' ? 'Se asigna 0 % a los proyectos pendientes.' : 'Se asigna 100 % a los proyectos completados.') : 'Desliza para actualizar el avance.'}</span></label>
                  <div class="range-row">
                    <input class="range" id="detailProgress" type="range" min="0" max="100" step="5" value="${project.progress}" style="--fill:${project.progress}%" ${progressLocked ? 'disabled' : ''}>
                    <output class="range-value" id="detailProgressValue">${project.progress}%</output>
                  </div>
                </div>
              </div>
            </section>

            <section class="proj-detail-section proj-checklist-section">
              <div class="proj-checklist-head">
                <h3 class="proj-section-title"><i data-lucide="list-checks"></i>Checklist <span class="proj-section-count" id="projChecklistCounter">${check.done}/${check.total}</span></h3>
                ${check.total ? `<button class="btn btn-ghost btn-sm proj-check-sync" type="button" data-checklist-sync ${(progressLocked || checkSynced) ? 'disabled' : ''} title="${syncTitle}"><i data-lucide="refresh-cw"></i>Aplicar ${check.pct} % al progreso</button>` : ''}
              </div>
              ${check.total ? `<div class="proj-check-progress" aria-hidden="true"><div class="proj-bar"><span style="width:${check.pct}%"></span></div><span class="proj-check-pct">${check.pct}%</span></div>` : ''}
              <ul class="proj-checklist" id="projChecklist">${checklistHtml}</ul>
              <form class="proj-check-form" id="projCheckForm" novalidate>
                <label class="sr-only" for="projCheckInput">Nuevo paso de la checklist</label>
                <input class="input input-sm" id="projCheckInput" name="step" type="text" maxlength="${CHECKLIST_MAX_TEXT}" placeholder="Añadir un paso…" autocomplete="off">
                <button class="btn btn-primary btn-sm" type="submit"><i data-lucide="plus"></i>Añadir paso</button>
              </form>
              <p class="field-error" id="projCheckError"><i data-lucide="circle-alert"></i><span></span></p>
            </section>

            <section class="proj-detail-section">
              <h3 class="proj-section-title"><i data-lucide="notebook-pen"></i>Notas del proyecto <span class="proj-section-count">${notes.length}</span></h3>
              <form class="proj-note-form" id="projNoteForm" novalidate>
                <label class="sr-only" for="projNoteInput">Nueva nota</label>
                <textarea class="textarea" id="projNoteInput" name="note" rows="2" maxlength="1200" placeholder="Añade una nota: decisiones, siguiente paso, enlaces…"></textarea>
                <div class="proj-note-form-foot">
                  <p class="field-error" id="projNoteError"><i data-lucide="circle-alert"></i><span></span></p>
                  <button class="btn btn-primary btn-sm" type="submit"><i data-lucide="plus"></i>Añadir nota</button>
                </div>
              </form>
              <ul class="proj-notes-list" id="projNotesList">${notesHtml}</ul>
            </section>

            <section class="proj-detail-section">
              <h3 class="proj-section-title"><i data-lucide="history"></i>Historial <span class="proj-section-count">${history.length}</span></h3>
              <ol class="proj-history">${historyHtml}</ol>
            </section>
          </div>
          <div class="modal-foot detail-foot">
            <button class="btn btn-ghost btn-sm lib-detail-delete" type="button" data-project-delete><i data-lucide="trash-2"></i>Eliminar</button>
            <span class="detail-foot-spacer"></span>
            <button class="btn btn-ghost btn-sm" type="button" data-modal-close>Cerrar</button>
            <button class="btn btn-primary btn-sm" type="button" data-project-edit><i data-lucide="pencil"></i>Editar proyecto</button>
          </div>
        </div>
      </div>`);
    if (!modal) return;

    modal.querySelectorAll('[data-modal-close]').forEach((btn) => btn.addEventListener('click', () => Nexus.modal.close()));
    modal.querySelector('[data-project-edit]').addEventListener('click', () => { Nexus.modal.close(); openEditor(getProject(id) || project); });
    modal.querySelector('[data-project-delete]').addEventListener('click', () => deleteProject(id));

    const statusSelect = $('#detailStatus', modal);
    statusSelect.addEventListener('change', () => changeStatus(id, statusSelect.value, { refreshDetail: true }));

    const range = $('#detailProgress', modal);
    const rangeValue = $('#detailProgressValue', modal);
    range.addEventListener('input', () => {
      range.style.setProperty('--fill', range.value + '%');
      rangeValue.textContent = range.value + '%';
    });
    range.addEventListener('change', () => updateProgress(id, Number(range.value), { refreshDetail: true }));

    const checkList = $('#projChecklist', modal);
    if (checkList) {
      checkList.addEventListener('change', (event) => {
        const box = event.target.closest('[data-check-toggle]');
        if (!box) return;
        toggleChecklistStep(id, box.dataset.checkToggle, box.checked, { refreshDetail: true });
      });
      checkList.addEventListener('click', (event) => {
        const removeBtn = event.target.closest('[data-check-delete]');
        if (!removeBtn) return;
        deleteChecklistStep(id, removeBtn.dataset.checkDelete, { refreshDetail: true });
      });
    }
    const checkForm = $('#projCheckForm', modal);
    const checkInput = $('#projCheckInput', modal);
    const checkErrorEl = $('#projCheckError', modal);
    if (checkInput && checkErrorEl) checkInput.addEventListener('input', () => checkErrorEl.classList.remove('is-visible'));
    if (checkForm && checkInput && checkErrorEl) {
      checkForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const raw = checkInput.value.replace(/\s+/g, ' ').trim();
        if (!raw) {
          checkErrorEl.querySelector('span').textContent = 'Escribe el texto del paso antes de añadirlo.';
          checkErrorEl.classList.add('is-visible');
          checkInput.focus();
          return;
        }
        const result = addChecklistStep(id, raw);
        if (!result.ok) {
          if (result.error) {
            checkErrorEl.querySelector('span').textContent = result.error;
            checkErrorEl.classList.add('is-visible');
            checkInput.focus();
          }
          return;
        }
        Nexus.toast('Paso añadido', `«${truncate(raw, 55)}» se añadió a la checklist.`, 'success', 2200);
        reopenIfDetail(id, true, '#projCheckInput');
      });
    }
    const syncButton = modal.querySelector('[data-checklist-sync]');
    if (syncButton) syncButton.addEventListener('click', () => syncProgressFromChecklist(id, { refreshDetail: true }));

    const noteForm = $('#projNoteForm', modal);
    const noteInput = $('#projNoteInput', modal);
    const noteError = $('#projNoteError', modal);
    const noteList = $('#projNotesList', modal);
    noteInput.addEventListener('input', () => noteError.classList.remove('is-visible'));
    noteForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const text = noteInput.value.trim();
      if (!text) {
        noteError.querySelector('span').textContent = 'Escribe el contenido de la nota antes de añadirla.';
        noteError.classList.add('is-visible');
        noteInput.focus();
        return;
      }
      if (addNote(id, text)) {
        Nexus.toast('Nota añadida', 'La nota quedó registrada en el proyecto.', 'success', 2200);
        openDetail(id);
        const freshInput = $('#projNoteInput');
        if (freshInput) freshInput.focus();
      }
    });
    noteList.querySelectorAll('[data-note-delete]').forEach((btn) => btn.addEventListener('click', () => deleteNote(id, btn.dataset.noteDelete)));
  }

  /* ---------- Eventos ---------- */
  function handleClick(event) {
    const view = root();
    if (!view || !view.contains(event.target)) return;
    const actionEl = event.target.closest('[data-action]');
    if (!actionEl) {
      const card = event.target.closest('.proj-card');
      if (card && !event.target.closest('button, a, input, select, textarea, label')) openDetail(card.dataset.recordId);
      return;
    }
    const action = actionEl.dataset.action;
    const id = actionEl.dataset.id;
    if (action === 'new-project') { event.preventDefault(); openEditor(null); }
    else if (action === 'open-detail') { event.preventDefault(); openDetail(id); }
    else if (action === 'edit-project') { event.preventDefault(); const project = getProject(id); if (project) openEditor(project); }
    else if (action === 'delete-project') { event.preventDefault(); deleteProject(id); }
    else if (action === 'filter-status') {
      const status = actionEl.dataset.status;
      filters.status = filters.status === status ? 'all' : status;
      renderView(view);
    } else if (action === 'clear-filters') {
      resetFilters();
      renderView(view);
    }
  }

  function handleInput(event) {
    const view = root();
    if (!view || !view.contains(event.target)) return;
    const target = event.target;
    if (target.id === 'projSearch') { filters.search = target.value; updateList(); }
  }

  function handleChange(event) {
    const view = root();
    if (!view || !view.contains(event.target)) return;
    const target = event.target;
    if (target.id === 'projStatusFilter') { filters.status = target.value; renderView(view); }
    else if (target.id === 'projPriorityFilter') { filters.priority = target.value; updateList(); }
    else if (target.id === 'projSort') { filters.sort = target.value; updateList(); }
    else if (target.dataset && target.dataset.quickStatus) { changeStatus(target.dataset.quickStatus, target.value); }
  }

  function refresh() {
    renderView(root());
  }

  function focus(id) {
    const project = getProject(id);
    if (!project) { Nexus.toast('Proyecto no encontrado', 'Puede que se haya eliminado.', 'warning'); return; }
    const visible = visibleProjects().some((entry) => entry.id === id);
    if (!visible) {
      resetFilters();
      renderView(root());
    }
    requestAnimationFrame(() => Nexus.app.highlightRecord('proyectos', id));
  }

  Nexus.routes.proyectos = { title: 'Proyectos', eyebrow: 'MÓDULO 04 · OBJETIVOS EN MARCHA' };
  Nexus.modules.proyectos = {
    render: renderView,
    refresh,
    focus,
    openCreate: () => openEditor(null),
    openDetail,
    setFilters: (partial = {}) => { filters = { ...DEFAULT_FILTERS, ...partial }; renderView(root()); },
    getFilters: () => ({ ...filters }),
  };

  document.addEventListener('click', handleClick);
  document.addEventListener('input', handleInput);
  document.addEventListener('change', handleChange);
  Nexus.bus.on('data:replaced', () => {
    resetFilters();
    if (Nexus.app.getActiveRoute && Nexus.app.getActiveRoute() === 'proyectos') renderView(root());
  });
})(window.Nexus);
