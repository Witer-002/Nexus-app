/* ============================================================
   Configuración · apariencia, datos, copias de seguridad y app
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { $, escapeHtml, downloadText } = Nexus.utils;
  const { LIBRARY_TYPES, LIBRARY_TYPE_ORDER, PROJECT_STATUS, PROJECT_STATUS_ORDER, START_SECTIONS } = Nexus.schema;

  const SECTION_LABELS = { dashboard: 'Dashboard', toolbox: 'Toolbox', biblioteca: 'Biblioteca', proyectos: 'Proyectos' };
  const ACCENTS = [
    { id: 'azul', name: 'Azul eléctrico', color: '#42BFFF', partner: '#9270FF', description: 'Acento principal azul con apoyo violeta.' },
    { id: 'violeta', name: 'Violeta', color: '#9270FF', partner: '#42BFFF', description: 'Acento principal violeta con apoyo azul.' },
  ];
  const TYPE_COLORS = { snippet: '96,165,250', command: '52,211,153', note: '251,191,36', prompt: '167,139,250', resource: '56,189,248' };

  function root() { return $('#view-configuracion'); }
  function isTauri() { return Boolean(window.__TAURI__ && window.__TAURI__.core && typeof window.__TAURI__.core.invoke === 'function'); }

  function formatBytes(bytes) {
    const value = Number(bytes) || 0;
    if (value < 1024) return `${value} B`;
    if (value < 1024 * 1024) return `${(value / 1024).toFixed(1).replace('.', ',')} KB`;
    return `${(value / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
  }

  function backupFileName() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `nexus-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.json`;
  }

  /* ---------- Plantillas ---------- */
  function appearanceHtml(state) {
    const s = state.settings;
    const themeCards = ACCENTS.map((accent) => `
      <button class="theme-card${s.accent === accent.id ? ' is-active' : ''}" type="button" data-action="set-accent" data-value="${accent.id}" aria-pressed="${s.accent === accent.id}" style="--swatch:${accent.color};--swatch-2:${accent.partner}">
        <span class="theme-swatch" aria-hidden="true"><span class="theme-swatch-bar"></span><span class="theme-swatch-dot"></span><span class="theme-swatch-dot is-alt"></span></span>
        <span class="theme-text">
          <span class="theme-name">${accent.name}</span>
          <span class="theme-desc">${escapeHtml(accent.description)}</span>
        </span>
        <span class="theme-check" aria-hidden="true"><i data-lucide="check"></i></span>
      </button>`).join('');

    const densityButtons = [['comoda', 'Cómoda'], ['compacta', 'Compacta']].map(([id, label]) => `
      <button class="pill${s.density === id ? ' is-active' : ''}" type="button" data-action="set-density" data-value="${id}" aria-pressed="${s.density === id}"><i data-lucide="${id === 'comoda' ? 'rows-3' : 'rows-2'}"></i>${label}</button>`).join('');

    return `
      <section class="panel settings-panel" aria-labelledby="settingsAppearance">
        <div class="panel-head">
          <div>
            <h3 class="panel-title" id="settingsAppearance"><i data-lucide="palette"></i>Apariencia</h3>
            <p class="panel-sub">Ajusta el aspecto y el comportamiento visual de NEXUS.</p>
          </div>
        </div>

        <div class="settings-block">
          <div class="settings-block-head">
            <div><h4 class="settings-block-title">Color de acento</h4><p class="settings-block-desc">Se aplica a botones, focos, gráficos y detalles de toda la interfaz.</p></div>
          </div>
          <div class="theme-grid">${themeCards}</div>
        </div>

        <div class="settings-row">
          <div class="settings-row-text">
            <p class="settings-row-title">Animaciones y transiciones</p>
            <p class="settings-row-desc">Desactívalas si prefieres una interfaz completamente estática o usas un equipo con recursos limitados.</p>
          </div>
          <label class="switch" title="Activar o desactivar animaciones">
            <input type="checkbox" id="setAnimations" ${s.animations ? 'checked' : ''} aria-label="Animaciones y transiciones">
            <span class="switch-track"></span>
          </label>
        </div>

        <div class="settings-row">
          <div class="settings-row-text">
            <p class="settings-row-title">Densidad de la interfaz</p>
            <p class="settings-row-desc">La densidad compacta reduce espacios y tamaños para mostrar más información en pantalla.</p>
          </div>
          <div class="pill-group" role="group" aria-label="Densidad de la interfaz">${densityButtons}</div>
        </div>

        <div class="settings-row">
          <div class="settings-row-text">
            <p class="settings-row-title"><label for="setOperator">Tu nombre o alias</label></p>
            <p class="settings-row-desc">Se usa en el saludo del Dashboard. Pulsa Enter o sal del campo para guardarlo.</p>
          </div>
          <div class="settings-inline-field">
            <input class="input input-sm" id="setOperator" type="text" maxlength="40" value="${escapeHtml(s.operator)}" placeholder="Operador" autocomplete="off" aria-label="Tu nombre o alias">
          </div>
        </div>

        <div class="settings-row">
          <div class="settings-row-text">
            <label class="settings-row-title" for="setStartSection">Sección de inicio</label>
            <p class="settings-row-desc">Qué sección se abre al iniciar NEXUS sin una dirección concreta.</p>
          </div>
          <div class="settings-inline-field">
            <select class="select input-sm" id="setStartSection" aria-label="Sección de inicio">
              ${START_SECTIONS.map((id) => `<option value="${id}"${s.startSection === id ? ' selected' : ''}>${escapeHtml(SECTION_LABELS[id])}</option>`).join('')}
            </select>
          </div>
        </div>
      </section>`;
  }

  function statsHtml(state) {
    const stats = Nexus.store.getStats();
    const available = Nexus.store.isStorageAvailable();
    return `
      <div class="settings-stats">
        <div class="settings-stat"><span class="settings-stat-label">Biblioteca</span><span class="settings-stat-value">${stats.library}</span><span class="settings-stat-sub">elementos</span></div>
        <div class="settings-stat"><span class="settings-stat-label">Proyectos</span><span class="settings-stat-value">${stats.projects}</span><span class="settings-stat-sub">registrados</span></div>
        <div class="settings-stat"><span class="settings-stat-label">Actividad</span><span class="settings-stat-value">${stats.activity}</span><span class="settings-stat-sub">eventos guardados</span></div>
        <div class="settings-stat"><span class="settings-stat-label">Almacenamiento</span><span class="settings-stat-value">${escapeHtml(formatBytes(stats.bytes))}</span><span class="settings-stat-sub">${available ? 'LocalStorage local' : 'Solo memoria'}</span></div>
      </div>`;
  }

  function dataHtml(state) {
    const stats = Nexus.store.getStats();
    const available = Nexus.store.isStorageAvailable();
    const tauri = isTauri();
    return `
      <section class="panel settings-panel" aria-labelledby="settingsData">
        <div class="panel-head">
          <div>
            <h3 class="panel-title" id="settingsData"><i data-lucide="database"></i>Datos y copias de seguridad</h3>
            <p class="panel-sub">Todo se guarda en este dispositivo. Sin cuentas, sin nube y sin telemetría.</p>
          </div>
        </div>

        ${statsHtml(state)}

        ${!available ? '<div class="tool-note is-danger settings-note"><i data-lucide="triangle-alert"></i><span>El almacenamiento local no está disponible en este entorno: los cambios solo se conservarán durante esta sesión. Puedes exportar una copia para no perder tu trabajo.</span></div>' : ''}

        <div class="settings-block">
          <div class="settings-block-head">
            <div>
              <h4 class="settings-block-title">Exportar copia de seguridad</h4>
              <p class="settings-block-desc">Genera un archivo JSON con tu Biblioteca, Proyectos, actividad, uso de herramientas y preferencias. ${tauri ? 'Se abrirá el diálogo nativo para elegir dónde guardarlo.' : 'Se descargará en tu carpeta de descargas.'}</p>
            </div>
            <button class="btn btn-primary btn-sm" type="button" data-action="export-backup"><i data-lucide="download"></i>Exportar copia</button>
          </div>
        </div>

        <div class="settings-block">
          <div class="settings-block-head">
            <div>
              <h4 class="settings-block-title">Importar copia de seguridad</h4>
              <p class="settings-block-desc">Acepta copias de NEXUS 2.0 y de NEXUS 1.x. Primero se valida el archivo y se muestra un resumen; nunca se reemplazan tus datos sin tu confirmación.</p>
            </div>
            <button class="btn btn-ghost btn-sm" type="button" data-action="import-backup"><i data-lucide="upload"></i>Importar copia</button>
          </div>
        </div>

        <div class="settings-danger">
          <div class="settings-block-head">
            <div>
              <h4 class="settings-block-title">Limpieza y restablecimiento</h4>
              <p class="settings-block-desc">Elimina solo los datos de ejemplo o vuelve al estado inicial de fábrica. Ambas acciones piden confirmación.</p>
            </div>
          </div>
          <div class="settings-danger-actions">
            <button class="btn btn-ghost btn-sm" type="button" data-action="remove-samples" ${stats.samples === 0 ? 'disabled' : ''}><i data-lucide="sparkles"></i>Eliminar datos de ejemplo${stats.samples ? ` (${stats.samples})` : ''}</button>
            <button class="btn btn-danger btn-sm" type="button" data-action="reset-app"><i data-lucide="rotate-ccw"></i>Restablecer NEXUS</button>
          </div>
          <p class="settings-danger-hint">${stats.samples ? `Actualmente hay ${stats.samples} ${stats.samples === 1 ? 'registro de ejemplo' : 'registros de ejemplo'} entre elementos y proyectos.` : 'No quedan datos de ejemplo en tu biblioteca ni en tus proyectos.'} Tus registros propios nunca se borran al eliminar los ejemplos.</p>
        </div>
      </section>`;
  }

  function infoHtml() {
    const tauri = isTauri();
    const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || '');
    const modKey = isMac ? '⌘' : 'Ctrl';
    const shortcuts = [
      { keys: [modKey, 'K'], label: 'Abrir la búsqueda global' },
      { keys: ['Alt', '1'], label: 'Ir al Dashboard' },
      { keys: ['Alt', '2'], label: 'Ir al Toolbox' },
      { keys: ['Alt', '3'], label: 'Ir a la Biblioteca' },
      { keys: ['Alt', '4'], label: 'Ir a Proyectos' },
      { keys: ['Alt', '5'], label: 'Ir a Configuración' },
      { keys: ['Esc'], label: 'Cerrar modal, paleta o menú móvil' },
    ];
    return `
      <section class="panel settings-panel" aria-labelledby="settingsApp">
        <div class="panel-head">
          <div>
            <h3 class="panel-title" id="settingsApp"><i data-lucide="info"></i>Aplicación</h3>
            <p class="panel-sub">Información de esta instalación de NEXUS.</p>
          </div>
        </div>

        <div class="settings-app-card">
          <span class="settings-app-mark" aria-hidden="true">
            <svg viewBox="0 0 44 44" width="42" height="42" fill="none">
              <path d="M22 3.5 38 12.6v18.8L22 40.5 6 31.4V12.6L22 3.5Z" fill="rgba(var(--accent-rgb), .1)" stroke="var(--accent)" stroke-width="1.6"/>
              <path d="M15.5 28.5V15.5l13 13v-13" stroke="var(--accent-2)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </span>
          <div class="settings-app-text">
            <p class="settings-app-name">NEXUS <span>2.0</span></p>
            <p class="settings-app-tagline">Sistema operativo personal · Centro de herramientas, conocimiento y proyectos.</p>
          </div>
        </div>

        <div class="settings-info-list">
          <div class="tool-kv"><span class="tool-kv-label">Versión</span><span class="tool-kv-value">${escapeHtml(Nexus.version)}</span></div>
          <div class="tool-kv"><span class="tool-kv-label">Entorno de ejecución</span><span class="tool-kv-value">${tauri ? 'Escritorio Windows (Tauri)' : 'Navegador web local'}</span></div>
          <div class="tool-kv"><span class="tool-kv-label">Tecnologías</span><span class="tool-kv-value">HTML5 · CSS3 · JavaScript · LocalStorage</span></div>
          <div class="tool-kv"><span class="tool-kv-label">Almacenamiento</span><span class="tool-kv-value">100 % local · clave nexus.os.v2</span></div>
          <div class="tool-kv"><span class="tool-kv-label">Privacidad</span><span class="tool-kv-value">Sin cuentas · sin telemetría · sin conexión</span></div>
          <div class="tool-kv"><span class="tool-kv-label">Recursos sin conexión</span><span class="tool-kv-value">Iconos Lucide y fuentes incluidos en la app</span></div>
        </div>

        <div class="settings-block">
          <div class="settings-block-head">
            <div><h4 class="settings-block-title">Atajos de teclado</h4><p class="settings-block-desc">Pensados para moverte rápido sin soltar el teclado.</p></div>
          </div>
          <ul class="settings-shortcuts">
            ${shortcuts.map((shortcut) => `<li><span class="settings-shortcut-label">${escapeHtml(shortcut.label)}</span><span class="settings-shortcut-keys">${shortcut.keys.map((key) => `<kbd class="key">${escapeHtml(key)}</kbd>`).join('')}</span></li>`).join('')}
          </ul>
        </div>
      </section>`;
  }

  function renderView(view) {
    if (!view) return;
    const state = Nexus.store.getState();
    view.innerHTML = `
      <div class="settings-view">
        <div class="view-head">
          <div>
            <p class="view-kicker">Módulo 05 · Preferencias y control</p>
            <h2 class="view-title">Configuración</h2>
            <p class="view-desc">Personaliza el aspecto, gestiona tus copias de seguridad y consulta la información de la aplicación.</p>
          </div>
          <div class="view-actions">
            <span class="tb-privacy"><i data-lucide="shield-check"></i>Privacidad local por diseño</span>
          </div>
        </div>
        <div class="settings-grid">
          <div class="settings-col">
            ${appearanceHtml(state)}
            ${infoHtml()}
          </div>
          <div class="settings-col">
            ${dataHtml(state)}
          </div>
        </div>
      </div>`;
    Nexus.icons.refresh();
  }

  /* ---------- Apariencia ---------- */
  function setAccent(value) {
    const state = Nexus.store.getState();
    if (!ACCENTS.some((accent) => accent.id === value) || state.settings.accent === value) return;
    const ok = Nexus.store.commit((draft) => { draft.settings.accent = value; return true; }, { source: 'settings', errorMessage: 'No se pudo cambiar el color de acento.' });
    if (ok) {
      const accent = ACCENTS.find((entry) => entry.id === value);
      Nexus.toast('Color de acento actualizado', `Ahora se usa ${accent.name}.`, 'success', 2200);
    }
  }

  function setDensity(value) {
    const state = Nexus.store.getState();
    if (!['comoda', 'compacta'].includes(value) || state.settings.density === value) return;
    const ok = Nexus.store.commit((draft) => { draft.settings.density = value; return true; }, { source: 'settings', errorMessage: 'No se pudo cambiar la densidad.' });
    if (ok) Nexus.toast('Densidad actualizada', value === 'compacta' ? 'Interfaz compacta activada.' : 'Interfaz cómoda activada.', 'success', 2000);
  }

  function toggleAnimations(enabled) {
    const state = Nexus.store.getState();
    if (state.settings.animations === enabled) return;
    const ok = Nexus.store.commit((draft) => { draft.settings.animations = enabled; return true; }, { source: 'settings', errorMessage: 'No se pudo cambiar la preferencia de animaciones.' });
    if (ok) Nexus.toast(enabled ? 'Animaciones activadas' : 'Animaciones desactivadas', enabled ? 'La interfaz vuelve a animarse con suavidad.' : 'Se han reducido las animaciones y transiciones.', 'info', 2200);
  }

  function saveOperator(rawValue) {
    const input = $('#setOperator');
    const value = String(rawValue || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    if (!value) {
      Nexus.toast('Nombre no válido', 'Escribe un nombre o alias para el saludo del Dashboard.', 'warning');
      if (input) input.value = Nexus.store.getState().settings.operator;
      return;
    }
    if (value === Nexus.store.getState().settings.operator) { if (input) input.value = value; return; }
    const ok = Nexus.store.commit((draft) => { draft.settings.operator = value; return true; }, { source: 'settings', errorMessage: 'No se pudo guardar tu nombre.' });
    if (ok) Nexus.toast('Nombre actualizado', `El Dashboard te saludará como «${value}».`, 'success', 2200);
  }

  function saveStartSection(value) {
    if (!START_SECTIONS.includes(value)) return;
    if (value === Nexus.store.getState().settings.startSection) return;
    const ok = Nexus.store.commit((draft) => { draft.settings.startSection = value; return true; }, { source: 'settings', errorMessage: 'No se pudo guardar la sección de inicio.' });
    if (ok) Nexus.toast('Sección de inicio guardada', `Al abrir NEXUS se mostrará ${SECTION_LABELS[value]}.`, 'success', 2400);
  }

  /* ---------- Exportar ---------- */
  async function exportBackup() {
    const backup = Nexus.store.buildBackup();
    const content = JSON.stringify(backup, null, 2);
    const fileName = backupFileName();
    if (isTauri()) {
      try {
        const savedPath = await window.__TAURI__.core.invoke('export_backup', { suggestedName: fileName, content });
        if (savedPath) Nexus.toast('Copia exportada', `Guardada en: ${savedPath}`, 'success', 5000);
      } catch (error) {
        console.error('NEXUS: error al exportar', error);
        Nexus.toast('No se pudo exportar', (error && error.message) || 'El sistema no permitió guardar el archivo. Inténtalo de nuevo.', 'error');
      }
      return;
    }
    try {
      downloadText(fileName, content, 'application/json');
      Nexus.toast('Copia exportada', `Se descargó «${fileName}» con ${backup.data.library.length} elementos y ${backup.data.projects.length} proyectos.`, 'success', 4600);
    } catch (error) {
      console.error('NEXUS: error al exportar', error);
      Nexus.toast('No se pudo exportar', 'El navegador no permitió iniciar la descarga del archivo.', 'error');
    }
  }

  /* ---------- Importar ---------- */
  function showImportError(fileName, message) {
    const modal = Nexus.modal.open(`
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal modal-sm" role="dialog" aria-modal="true" aria-labelledby="importErrorTitle">
          <div class="modal-head">
            <span class="modal-head-icon is-danger"><i data-lucide="circle-x"></i></span>
            <div class="modal-head-text">
              <p class="modal-eyebrow">Importar copia</p>
              <h2 class="modal-title" id="importErrorTitle">No se pudo importar la copia</h2>
              <p class="modal-sub">${escapeHtml(fileName || 'Archivo seleccionado')}</p>
            </div>
            <button class="icon-btn modal-close" type="button" data-modal-close aria-label="Cerrar"><i data-lucide="x"></i></button>
          </div>
          <div class="confirm-body">
            <p>${escapeHtml(message)}</p>
            <p class="confirm-note"><i data-lucide="shield-check"></i><span>Tus datos actuales no se han modificado en absoluto.</span></p>
          </div>
          <div class="modal-foot">
            <button class="btn btn-primary" type="button" data-modal-close data-autofocus>Entendido</button>
          </div>
        </div>
      </div>`);
    if (!modal) Nexus.toast('No se pudo importar la copia', message, 'error', 6000);
    else modal.querySelectorAll('[data-modal-close]').forEach((btn) => btn.addEventListener('click', () => Nexus.modal.close()));
  }

  function countLabel(count, singular, plural) {
    return `${count} ${count === 1 ? singular : plural}`;
  }

  function importPreviewHtml(data, result, fileName) {
    const typeChips = LIBRARY_TYPE_ORDER
      .map((type) => ({ type, count: data.library.filter((item) => item.type === type).length }))
      .filter((entry) => entry.count > 0)
      .map((entry) => `<span class="import-chip" style="--type-rgb:${TYPE_COLORS[entry.type]}"><strong>${entry.count}</strong> ${escapeHtml(entry.count === 1 ? LIBRARY_TYPES[entry.type].label : LIBRARY_TYPES[entry.type].plural)}</span>`)
      .join('');
    const statusChips = PROJECT_STATUS_ORDER
      .map((status) => ({ status, count: data.projects.filter((project) => project.status === status).length }))
      .filter((entry) => entry.count > 0)
      .map((entry) => `<span class="import-chip"><strong>${entry.count}</strong> ${escapeHtml(PROJECT_STATUS[entry.status].label)}</span>`)
      .join('');
    const current = Nexus.store.getState();
    return `
      <div class="import-preview">
        <div class="import-file"><i data-lucide="file-json"></i><div><span class="import-file-name">${escapeHtml(fileName || 'copia-seguridad.json')}</span><span class="import-file-note">${result.legacy ? 'Copia de NEXUS 1.x · se convertirá al formato 2.0' : 'Copia de seguridad de NEXUS'}${result.skipped ? ` · ${result.skipped} ${result.skipped === 1 ? 'registro no válido se omitirá' : 'registros no válidos se omitirán'}` : ''}</span></div></div>
        <div class="import-section">
          <p class="import-section-title"><i data-lucide="library"></i>Biblioteca importada · ${data.library.length}</p>
          <div class="import-chips">${typeChips || '<span class="import-chip is-muted">Sin elementos</span>'}</div>
        </div>
        <div class="import-section">
          <p class="import-section-title"><i data-lucide="folder-kanban"></i>Proyectos importados · ${data.projects.length}</p>
          <div class="import-chips">${statusChips || '<span class="import-chip is-muted">Sin proyectos</span>'}</div>
        </div>
        <div class="import-compare">
          <div class="import-compare-col"><span class="import-compare-label">Ahora tienes</span><strong>${countLabel(current.library.length, 'elemento', 'elementos')} · ${countLabel(current.projects.length, 'proyecto', 'proyectos')}</strong></div>
          <i data-lucide="arrow-right"></i>
          <div class="import-compare-col"><span class="import-compare-label">Quedará</span><strong>${countLabel(data.library.length, 'elemento', 'elementos')} · ${countLabel(data.projects.length, 'proyecto', 'proyectos')}</strong></div>
        </div>
      </div>`;
  }

  async function importFromText(text, fileName = 'copia-seguridad.json') {
    let result;
    try {
      result = Nexus.store.validateBackup(text);
    } catch (error) {
      showImportError(fileName, error.message || 'El archivo no contiene una copia de seguridad válida.');
      return false;
    }
    const data = result.data;
    const confirmed = await Nexus.modal.confirm({
      title: '¿Reemplazar tus datos actuales?',
      eyebrow: 'Importar copia de seguridad',
      icon: 'upload',
      message: `Se importará la copia <strong>«${escapeHtml(fileName)}»</strong>. Revisa el resumen antes de confirmar.`,
      html: importPreviewHtml(data, result, fileName),
      note: 'Se reemplazarán todos tus elementos, proyectos, actividad y preferencias actuales. Esta acción no se puede deshacer.',
      confirmLabel: 'Importar y reemplazar',
      cancelLabel: 'Cancelar',
      danger: true,
    });
    if (!confirmed) return false;
    const ok = Nexus.store.replaceWithBackup(data, { skipped: result.skipped });
    if (ok) {
      Nexus.toast('Copia de seguridad importada', `Se restauraron ${data.library.length} elementos y ${data.projects.length} proyectos.`, 'success', 4800);
      return true;
    }
    return false;
  }

  async function importBackup() {
    if (isTauri()) {
      try {
        const picked = await window.__TAURI__.core.invoke('import_backup');
        if (!picked) return;
        await importFromText(picked.content, picked.name || 'copia-seguridad.json');
      } catch (error) {
        console.error('NEXUS: error al leer la copia', error);
        Nexus.toast('No se pudo leer el archivo', (error && error.message) || 'El diálogo del sistema no pudo abrir el archivo seleccionado.', 'error');
      }
      return;
    }
    const input = $('#importFile');
    if (!input) { Nexus.toast('Importación no disponible', 'No se encontró el selector de archivos.', 'error'); return; }
    input.value = '';
    input.click();
  }

  /* ---------- Limpieza y restablecimiento ---------- */
  async function removeSamplesFlow() {
    const state = Nexus.store.getState();
    const sampleItems = state.library.filter((item) => item.isSample).length;
    const sampleProjects = state.projects.filter((project) => project.isSample).length;
    if (sampleItems + sampleProjects === 0) { Nexus.toast('Sin datos de ejemplo', 'No hay registros de ejemplo que eliminar.', 'info'); return; }
    const confirmed = await Nexus.modal.confirm({
      title: '¿Eliminar los datos de ejemplo?',
      message: `Se eliminarán ${sampleItems} ${sampleItems === 1 ? 'elemento' : 'elementos'} y ${sampleProjects} ${sampleProjects === 1 ? 'proyecto' : 'proyectos'} marcados como ejemplo, además de su actividad asociada.`,
      note: 'Tus registros propios, tus favoritos y tus preferencias se conservarán intactos.',
      confirmLabel: 'Eliminar ejemplos',
      icon: 'sparkles',
      danger: true,
    });
    if (!confirmed) return;
    const removed = Nexus.store.removeSamples();
    if (removed > 0) Nexus.toast('Datos de ejemplo eliminados', `Se quitaron ${removed} ${removed === 1 ? 'registro de ejemplo' : 'registros de ejemplo'}. Tu contenido propio sigue guardado.`, 'success', 4200);
    else Nexus.toast('Sin cambios', 'No había datos de ejemplo que eliminar.', 'info');
  }

  async function resetAppFlow() {
    const confirmed = await Nexus.modal.confirm({
      title: '¿Restablecer NEXUS a su estado inicial?',
      message: 'Se borrarán todos tus elementos, proyectos, notas, historial, actividad y preferencias, y se restaurarán los datos de ejemplo originales.',
      note: 'Esta acción no se puede deshacer. Si quieres conservar algo, exporta una copia de seguridad antes de continuar.',
      confirmLabel: 'Restablecer todo',
      icon: 'rotate-ccw',
      danger: true,
    });
    if (!confirmed) return;
    const ok = Nexus.store.resetAll();
    if (ok) Nexus.toast('NEXUS restablecido', 'Todo volvió al estado inicial con los datos de ejemplo.', 'success', 4200);
  }

  /* ---------- Eventos ---------- */
  function handleClick(event) {
    const view = root();
    if (!view || !view.contains(event.target)) return;
    const actionEl = event.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;
    if (action === 'set-accent') { event.preventDefault(); setAccent(actionEl.dataset.value); }
    else if (action === 'set-density') { event.preventDefault(); setDensity(actionEl.dataset.value); }
    else if (action === 'export-backup') { event.preventDefault(); exportBackup(); }
    else if (action === 'import-backup') { event.preventDefault(); importBackup(); }
    else if (action === 'remove-samples') { event.preventDefault(); removeSamplesFlow(); }
    else if (action === 'reset-app') { event.preventDefault(); resetAppFlow(); }
  }

  function handleChange(event) {
    const view = root();
    if (!view || !view.contains(event.target)) return;
    const target = event.target;
    if (target.id === 'setAnimations') toggleAnimations(target.checked);
    else if (target.id === 'setOperator') saveOperator(target.value);
    else if (target.id === 'setStartSection') saveStartSection(target.value);
  }

  function handleKeydown(event) {
    const view = root();
    if (!view || !view.contains(event.target)) return;
    if (event.target.id === 'setOperator' && event.key === 'Enter') {
      event.preventDefault();
      event.target.blur();
    }
  }

  function refresh() {
    renderView(root());
  }

  const moduleApi = { render: renderView, refresh, importFromText, exportBackup, importBackup };
  Nexus.routes.configuracion = { title: 'Configuración', eyebrow: 'MÓDULO 05 · PREFERENCIAS Y CONTROL' };
  Nexus.modules.configuracion = moduleApi;
  Nexus.modules.settings = moduleApi;

  document.addEventListener('click', handleClick);
  document.addEventListener('change', handleChange);
  document.addEventListener('keydown', handleKeydown);
})(window.Nexus);
