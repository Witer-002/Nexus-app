/* ============================================================
   Arranque y núcleo de la aplicación
   - Router por hash (#/seccion y #/toolbox/herramienta)
   - Barra lateral, topbar, reloj, atajos y enlaces externos
   - Sincronización entre datos y módulo activo
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { $, $$, escapeHtml, formatClock, formatLongDate, normalizeUrl } = Nexus.utils;

  const ROUTE_ORDER = ['dashboard', 'toolbox', 'biblioteca', 'proyectos', 'configuracion'];
  const TITLES = { dashboard: 'Dashboard', toolbox: 'Toolbox', biblioteca: 'Biblioteca', proyectos: 'Proyectos', configuracion: 'Configuración' };

  let currentRoute = null;
  let currentParam = null;
  let pendingAfter = null;
  let pendingTarget = null;
  let clockTimer = null;
  let clockCache = { topbar: '', date: '', dashTime: '', dashSeconds: '', dashDate: '' };

  /* ---------- Utilidades de ruta ---------- */
  function buildHash(route, tool) {
    return '#/' + route + (tool ? '/' + encodeURIComponent(tool) : '');
  }

  function parseHash() {
    const raw = String(window.location.hash || '').replace(/^#\/?/, '').trim();
    if (!raw) return null;
    const parts = raw.split('/');
    const route = decodeURIComponent(parts[0] || '');
    const param = parts.length > 1 && parts[1] ? decodeURIComponent(parts.slice(1).join('/')) : null;
    if (!ROUTE_ORDER.includes(route)) return { route: null, param: null, unknown: route };
    return { route, param };
  }

  /* ---------- Apariencia ---------- */
  function applyAppearance() {
    const settings = Nexus.store.getState().settings;
    const root = document.documentElement;
    root.dataset.accent = settings.accent === 'violeta' ? 'violeta' : 'azul';
    root.dataset.motion = settings.animations === false ? 'off' : 'on';
    root.dataset.density = settings.density === 'compacta' ? 'compacta' : 'comoda';
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', '#080B12');
  }

  /* ---------- Reloj y fecha (un único temporizador, pausado si la pestaña no está visible) ---------- */
  function tickClock(force = false) {
    const now = new Date();
    const clockText = formatClock(now);
    const dateText = formatLongDate(now);
    const topbarClock = $('#topbarClock');
    if (topbarClock && (force || clockCache.topbar !== clockText)) {
      topbarClock.textContent = clockText;
      clockCache.topbar = clockText;
    }
    const topbarDate = $('#topbarDate');
    if (topbarDate && (force || clockCache.date !== dateText)) {
      topbarDate.textContent = dateText;
      clockCache.date = dateText;
    }
    if (currentRoute === 'dashboard') {
      const dashTime = $('#dashClockTime');
      const dashSeconds = $('#dashClockSeconds');
      const dashDate = $('#dashClockDate');
      if (dashTime && (force || clockCache.dashTime !== clockText)) {
        dashTime.textContent = clockText;
        clockCache.dashTime = clockText;
      }
      const secText = ':' + String(now.getSeconds()).padStart(2, '0');
      if (dashSeconds && (force || clockCache.dashSeconds !== secText)) {
        dashSeconds.textContent = secText;
        clockCache.dashSeconds = secText;
      }
      if (dashDate && (force || clockCache.dashDate !== dateText)) {
        dashDate.textContent = dateText;
        clockCache.dashDate = dateText;
      }
    }
  }

  function startClock() {
    stopClock();
    clockCache = { topbar: '', date: '', dashTime: '', dashSeconds: '', dashDate: '' };
    tickClock(true);
    clockTimer = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      tickClock(false);
    }, 1000);
  }

  function stopClock() {
    if (clockTimer) clearInterval(clockTimer);
    clockTimer = null;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') tickClock(true);
  });

  /* ---------- Barra lateral móvil ---------- */
  function openDrawer() {
    const sidebar = $('#sidebar');
    const overlay = $('#sidebarOverlay');
    const menuBtn = $('#menuBtn');
    if (!sidebar) return;
    sidebar.classList.add('is-open');
    if (overlay) overlay.classList.add('is-visible');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('drawer-open');
  }

  function closeDrawer() {
    const sidebar = $('#sidebar');
    const overlay = $('#sidebarOverlay');
    const menuBtn = $('#menuBtn');
    if (!sidebar) return;
    sidebar.classList.remove('is-open');
    if (overlay) overlay.classList.remove('is-visible');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('drawer-open');
  }

  function drawerIsOpen() {
    const sidebar = $('#sidebar');
    return Boolean(sidebar && sidebar.classList.contains('is-open'));
  }

  /* ---------- Cromo de la aplicación (sidebar, topbar, contadores) ---------- */
  function refreshChrome() {
    const state = Nexus.store.getState();
    const route = currentRoute || 'dashboard';
    const meta = Nexus.routes[route] || { title: TITLES[route] || 'NEXUS', eyebrow: '' };

    const titleEl = $('#topbarTitle');
    if (titleEl) titleEl.textContent = meta.title;
    const eyebrowEl = $('#topbarEyebrow');
    if (eyebrowEl) eyebrowEl.textContent = meta.eyebrow || '';
    document.title = `${meta.title} · NEXUS`;

    $$('.nav-item').forEach((link) => {
      const active = link.dataset.route === route;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    });
    $$('.topbar-settings').forEach((link) => {
      const active = link.dataset.route === route;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    });

    const libCount = $('[data-count="library"]');
    if (libCount) {
      libCount.textContent = String(state.library.length);
      libCount.hidden = state.library.length === 0;
    }
    const projCount = $('[data-count="projects"]');
    if (projCount) {
      projCount.textContent = String(state.projects.length);
      projCount.hidden = state.projects.length === 0;
    }

    // Estado del sistema
    const available = Nexus.store.isStorageAvailable();
    const chip = $('#statusChip');
    const chipText = $('#statusChipText');
    const chipDot = $('#topbarDot');
    const sideDot = $('#sidebarDot');
    const sideTitle = $('#sidebarStatusTitle');
    const sideText = $('#sidebarStatusText');
    if (chip) chip.classList.toggle('is-warn', !available);
    if (chipText) chipText.textContent = available ? 'Sistema operativo' : 'Sin persistencia';
    if (chipDot) chipDot.classList.toggle('is-warn', !available);
    if (sideDot) sideDot.classList.toggle('is-warn', !available);
    if (sideTitle) sideTitle.textContent = available ? 'Sistema estable' : 'Sin persistencia';
    if (sideText) sideText.textContent = available
      ? 'Datos guardados localmente en este dispositivo.'
      : 'El almacenamiento local no está disponible; los cambios solo durarán esta sesión.';

    tickClock(true);
  }

  /* ---------- Router ---------- */
  function renderModule(route, param) {
    const mod = Nexus.modules[route];
    const view = $('#view-' + route);
    if (!mod || !view) {
      Nexus.toast('Módulo no disponible', `No se pudo cargar la sección «${route}».`, 'error');
      return;
    }
    try {
      mod.render(view, param || null);
    } catch (error) {
      console.error('NEXUS: error al renderizar', route, error);
      view.innerHTML = Nexus.ui.emptyState({ icon: 'triangle-alert', title: 'No se pudo mostrar esta sección', text: error.message || 'Ha ocurrido un error inesperado al preparar la vista.', action: { label: 'Recargar sección', icon: 'refresh-cw', action: 'reload-route' } });
      Nexus.icons.refresh();
    }
  }

  function applyRoute(route, param, { initial = false } = {}) {
    const routeChanged = currentRoute !== route || currentParam !== (param || null);
    currentRoute = route;
    currentParam = param || null;

    ROUTE_ORDER.forEach((name) => {
      const view = $('#view-' + name);
      if (view) view.classList.toggle('is-active', name === route);
    });

    renderModule(route, currentParam);
    refreshChrome();
    closeDrawer();

    if (!initial && routeChanged) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  function onHashChange() {
    const parsed = parseHash();
    const after = pendingAfter;
    const matchedPending = Boolean(after && pendingTarget === window.location.hash);
    pendingAfter = null;
    pendingTarget = null;

    let route = parsed ? parsed.route : null;
    let param = parsed ? parsed.param : null;
    if (!route) {
      const fallback = Nexus.routes.dashboard ? 'dashboard' : ROUTE_ORDER[0];
      history.replaceState(null, '', buildHash(fallback));
      route = fallback;
      param = null;
    }
    applyRoute(route, param);
    if (matchedPending) {
      try { after(); } catch (error) { console.error('NEXUS: error en la acción posterior a la navegación', error); }
    }
  }

  function navigate(route, options = {}) {
    if (!ROUTE_ORDER.includes(route)) route = 'dashboard';
    const tool = options.tool || null;
    const target = buildHash(route, tool);
    const after = typeof options.after === 'function' ? options.after : null;
    closeDrawer();

    if (window.location.hash === target) {
      applyRoute(route, tool);
      if (after) {
        try { after(); } catch (error) { console.error('NEXUS: error en la acción posterior a la navegación', error); }
      }
      return;
    }
    pendingAfter = after;
    pendingTarget = target;
    window.location.hash = target;
  }

  /**
   * Navega a un módulo y resalta visualmente un registro concreto.
   */
  function focusRecord(route, id) {
    if (!id) return;
    navigate(route, {
      after: () => {
        const mod = Nexus.modules[route];
        if (mod && typeof mod.focus === 'function') mod.focus(id);
        else highlightRecord(route, id);
      },
    });
  }

  function highlightRecord(route, id) {
    const view = $('#view-' + route);
    if (!view) return false;
    const safeId = (window.CSS && typeof window.CSS.escape === 'function') ? window.CSS.escape(id) : String(id).replace(/["\\]/g, '\\$&');
    const el = view.querySelector(`[data-record-id="${safeId}"]`);
    if (!el) return false;
    try { el.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (error) { /* navegadores antiguos */ }
    el.classList.remove('card-highlight');
    void el.offsetWidth;
    el.classList.add('card-highlight');
    setTimeout(() => el.classList.remove('card-highlight'), 2400);
    return true;
  }

  function getActiveRoute() { return currentRoute; }

  function refreshActiveModule() {
    if (!currentRoute) return;
    const mod = Nexus.modules[currentRoute];
    if (!mod) return;
    if (typeof mod.refresh === 'function') mod.refresh();
    else mod.render($('#view-' + currentRoute), currentParam);
  }

  /* ---------- Enlaces externos ---------- */
  async function openExternal(rawUrl) {
    let parsed;
    try { parsed = new URL(String(rawUrl || '')); } catch (error) { parsed = null; }
    if (!parsed || (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')) {
      Nexus.toast('Enlace no válido', 'Solo se pueden abrir direcciones http y https.', 'warning');
      return false;
    }
    const href = parsed.href;
    const tauri = window.__TAURI__;
    if (tauri && tauri.core && typeof tauri.core.invoke === 'function') {
      try {
        await tauri.core.invoke('open_external', { url: href });
        return true;
      } catch (error) {
        console.error('NEXUS: open_external falló', error);
        Nexus.toast('No se pudo abrir el navegador', 'El sistema no aceptó la solicitud para abrir el enlace.', 'error');
        return false;
      }
    }
    try {
      const win = window.open(href, '_blank', 'noopener,noreferrer');
      if (win) {
        try { win.opener = null; } catch (error) { /* ventana ya aislada */ }
        return true;
      }
      Nexus.toast('Ventana bloqueada', 'El navegador bloqueó la nueva pestaña. Permite ventanas emergentes para abrir recursos.', 'warning');
      return false;
    } catch (error) {
      Nexus.toast('No se pudo abrir el enlace', 'Copia la dirección y pégala en tu navegador.', 'error');
      return false;
    }
  }

  /* ---------- Importación de copias (modo web) ---------- */
  function handleImportFile(file) {
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      Nexus.toast('Archivo demasiado grande', 'La copia de seguridad supera los 12 MB permitidos.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const textValue = String(reader.result || '');
      const settings = Nexus.modules.configuracion || Nexus.modules.settings;
      if (settings && typeof settings.importFromText === 'function') {
        if (getActiveRoute() !== 'configuracion') navigate('configuracion', { after: () => settings.importFromText(textValue, file.name) });
        else settings.importFromText(textValue, file.name);
      } else {
        Nexus.toast('Importación no disponible', 'El módulo de configuración aún no está listo.', 'error');
      }
    };
    reader.onerror = () => Nexus.toast('No se pudo leer el archivo', 'Comprueba que el archivo sea accesible e inténtalo de nuevo.', 'error');
    reader.readAsText(file);
  }

  /* ---------- Estado: sincronización entre datos y UI ---------- */
  function onStateChanged(payload = {}) {
    const { render = true, source = 'mutation' } = payload;
    applyAppearance();
    refreshChrome();
    if (render) refreshActiveModule();
    if (Nexus.palette && Nexus.palette.isOpen()) Nexus.palette.refresh();
    if (source === 'backup-import' || source === 'reset') {
      Nexus.bus.emit('data:replaced', { source });
    }
  }

  /* ---------- Eventos globales ---------- */
  const isTypingTarget = (target) => {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    if (tag === 'INPUT') {
      const type = (target.getAttribute('type') || 'text').toLowerCase();
      return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file'].includes(type);
    }
    return tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  };

  function bindGlobalEvents() {
    window.addEventListener('hashchange', onHashChange);

    // Menú lateral móvil
    const menuBtn = $('#menuBtn');
    if (menuBtn) menuBtn.addEventListener('click', () => { if (drawerIsOpen()) closeDrawer(); else openDrawer(); });
    const overlay = $('#sidebarOverlay');
    if (overlay) overlay.addEventListener('click', closeDrawer);

    // Buscador global
    const searchTrigger = $('#searchTrigger');
    if (searchTrigger) searchTrigger.addEventListener('click', () => Nexus.palette.open());

    // Enlace "saltar al contenido": evita cambiar el hash de la ruta
    const skipLink = $('.skip-link');
    if (skipLink) {
      skipLink.addEventListener('click', (event) => {
        event.preventDefault();
        const main = $('#main');
        if (main) main.focus({ preventScroll: false });
      });
    }

    // Enlaces externos
    document.addEventListener('click', (event) => {
      const link = event.target.closest('a[data-external]');
      if (!link) return;
      event.preventDefault();
      openExternal(link.getAttribute('href'));
    });

    // Cualquier clic sobre un enlace de navegación cierra el menú móvil
    document.addEventListener('click', (event) => {
      const navLink = event.target.closest('.sidebar a[href^="#/"]');
      if (navLink) closeDrawer();
    });

    // Acción de reintento genérica de vista
    document.addEventListener('click', (event) => {
      const retry = event.target.closest('[data-action="reload-route"]');
      if (!retry) return;
      if (currentRoute) renderModule(currentRoute, currentParam);
    });

    // Atajos de teclado
    document.addEventListener('keydown', (event) => {
      const mod = event.ctrlKey || event.metaKey;
      if (mod && !event.altKey && (event.key === 'k' || event.key === 'K')) {
        event.preventDefault();
        if (Nexus.palette.isOpen()) Nexus.palette.close();
        else if (!Nexus.modal.isOpen()) Nexus.palette.open();
        return;
      }
      if (event.altKey && !event.ctrlKey && !event.metaKey && /^Digit[1-5]$/.test(event.code)) {
        if (isTypingTarget(event.target) || Nexus.modal.isOpen() || Nexus.palette.isOpen()) return;
        event.preventDefault();
        const route = ROUTE_ORDER[Number(event.code.slice(-1)) - 1];
        if (route) navigate(route);
        return;
      }
      if (event.key === 'Escape' && !event.defaultPrevented) {
        if (Nexus.palette.isOpen()) { Nexus.palette.close(); return; }
        if (drawerIsOpen()) closeDrawer();
      }
    });

    // Importación modo web
    const importInput = $('#importFile');
    if (importInput) {
      importInput.addEventListener('change', () => {
        const file = importInput.files && importInput.files[0];
        importInput.value = '';
        if (file) handleImportFile(file);
      });
    }

    // Cerrar el menú móvil si la ventana vuelve a tamaño de escritorio
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { if (window.innerWidth > 960 && drawerIsOpen()) closeDrawer(); }, 120);
    });
  }

  function updatePlatformHints() {
    const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || '');
    const kbd = $('#searchKbd');
    if (kbd) kbd.textContent = isMac ? '⌘ K' : 'Ctrl K';
    const trigger = $('#searchTrigger');
    if (trigger) trigger.setAttribute('aria-label', `Abrir búsqueda global (${isMac ? 'Cmd' : 'Ctrl'}+K)`);
  }

  /* ---------- Inicio ---------- */
  function init() {
    Nexus.store.loadState();
    applyAppearance();
    updatePlatformHints();
    bindGlobalEvents();

    Nexus.bus.on('state:changed', onStateChanged);

    // Ruta inicial
    const parsed = parseHash();
    let route = parsed && parsed.route ? parsed.route : null;
    let param = parsed && parsed.route ? parsed.param : null;
    if (!route) {
      const start = Nexus.store.getState().settings.startSection;
      route = ROUTE_ORDER.includes(start) && Nexus.routes[start] ? start : 'dashboard';
      history.replaceState(null, '', buildHash(route));
    }
    currentRoute = null;
    currentParam = null;
    applyRoute(route, param, { initial: true });

    startClock();

    // Aviso de arranque (migración, datos corruptos o almacenamiento no disponible)
    const notice = Nexus.store.takeBootNotice();
    if (notice) {
      setTimeout(() => Nexus.toast(notice.title, notice.message, notice.type, 7000), 350);
    }
  }

  // API pública
  Nexus.app = {
    navigate,
    focusRecord,
    highlightRecord,
    refresh: () => { applyAppearance(); refreshChrome(); refreshActiveModule(); },
    refreshChrome,
    refreshClock: () => tickClock(true),
    openExternal,
    handleImportFile,
    getActiveRoute,
    openDrawer,
    closeDrawer,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window.Nexus);
