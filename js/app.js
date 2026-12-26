'use strict';

/* ============================================================
   NEXUS · Centro de inteligencia personal
   Lógica de la aplicación (JavaScript Vanilla, sin dependencias)
   ------------------------------------------------------------
   Índice:
    1. Constantes y utilidades
    2. Datos de ejemplo y estado (LocalStorage)
    3. Notificaciones toast, modales y confirmaciones
    4. Tema, navegación y topbar
    5. Dashboard
    6. Bóveda (notas, enlaces e ideas)
    7. Radar (proyectos)
    8. Terminal (reloj, calculadora, contraseñas, aleatorios)
    9. Archivo
   10. Configuración (exportar, importar, restablecer)
   11. Búsqueda global (paleta de comandos)
   12. Inicialización
   ============================================================ */

/* ============================================================
   1. CONSTANTES Y UTILIDADES
   ============================================================ */

const STORAGE_KEY = 'nexus.os.v1';
const MAX_ACTIVITY = 150;
const MAX_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MB

const ROUTES = {
  dashboard: { title: 'Dashboard', eyebrow: 'MÓDULO 01', render: renderDashboard },
  boveda: { title: 'Bóveda', eyebrow: 'MÓDULO 02', render: renderVault },
  radar: { title: 'Radar', eyebrow: 'MÓDULO 03', render: renderRadar },
  terminal: { title: 'Terminal', eyebrow: 'MÓDULO 04', render: renderTerminal },
  archivo: { title: 'Archivo', eyebrow: 'MÓDULO 05', render: renderArchive },
  configuracion: { title: 'Configuración', eyebrow: 'MÓDULO 06', render: renderSettings },
};

const VAULT_TYPES = {
  note: { label: 'Nota', plural: 'Notas', icon: 'file-text', rgb: '96, 165, 250' },
  link: { label: 'Enlace', plural: 'Enlaces', icon: 'link-2', rgb: '167, 139, 250' },
  idea: { label: 'Idea', plural: 'Ideas', icon: 'lightbulb', rgb: '251, 191, 36' },
};

const PROJECT_STATUS = {
  pendiente: { label: 'Pendiente', icon: 'clock', rgb: '245, 158, 11', defaultProgress: 0 },
  progreso: { label: 'En progreso', icon: 'loader', rgb: '56, 189, 248', defaultProgress: 50 },
  completado: { label: 'Completado', icon: 'circle-check', rgb: '52, 211, 153', defaultProgress: 100 },
};

const PRIORITIES = {
  baja: { label: 'Baja', level: 1 },
  media: { label: 'Media', level: 2 },
  alta: { label: 'Alta', level: 3 },
};

const ACTIVITY_ICONS = {
  created: 'plus', updated: 'pencil', deleted: 'trash-2', status: 'refresh-cw',
  imported: 'download', reset: 'rotate-ccw', samples: 'eraser', settings: 'sliders-horizontal',
};

// Filtros de las vistas (no se guardan en LocalStorage)
const ui = {
  vaultFilter: 'all',
  vaultSearch: '',
  vaultCategory: 'all',
  radarFilter: 'all',
  archiveSearch: '',
  archiveType: 'all',
  archiveSort: 'desc',
};

/* ---------- Utilidades generales ---------- */
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
  ));
}

// Normaliza texto para búsquedas: minúsculas y sin tildes
function normalizeText(value) {
  return String(value ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function uid() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function nowIso() { return new Date().toISOString(); }

function cleanLine(value, maxLength) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function cleanBlock(value, maxLength) {
  return String(value ?? '').replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').trim().slice(0, maxLength);
}

function safeIso(value) {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

// Valida y normaliza URLs: solo se permiten http y https
function normalizeUrl(rawValue) {
  let value = cleanLine(rawValue, 500);
  if (!value) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) value = 'https://' + value;
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname || (!url.hostname.includes('.') && url.hostname !== 'localhost')) return null;
    return url.href;
  } catch (error) {
    return null;
  }
}

function getHostname(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch (error) { return url; }
}

function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

/* ---------- Fechas ---------- */
const fmtLongDate = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtShortDate = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
const fmtDayMonth = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
const fmtWeekday = new Intl.DateTimeFormat('es-ES', { weekday: 'short' });

function capitalize(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
}

function formatLongDate(date = new Date()) { return capitalize(fmtLongDate.format(date)); }
function formatShortDate(iso) { return fmtShortDate.format(new Date(iso)).replace('.', ''); }
function formatDayMonth(iso) { return fmtDayMonth.format(new Date(iso)).replace('.', ''); }

function timeAgo(iso) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'ahora mismo';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'ayer';
  if (days < 7) return `hace ${days} días`;
  return formatShortDate(iso);
}

function localDayKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function greetingForHour(hour) {
  if (hour < 6) return 'Buenas noches';
  if (hour < 12) return 'Buenos días';
  if (hour < 20) return 'Buenas tardes';
  return 'Buenas noches';
}

/* ============================================================
   2. DATOS DE EJEMPLO Y ESTADO (LOCALSTORAGE)
   ============================================================ */

// Genera el estado inicial con datos de ejemplo repartidos en los últimos días
function createSeedState() {
  const hoursAgo = (hours) => new Date(Date.now() - hours * 3600 * 1000).toISOString();
  const daysAgo = (days, hour, minute = 0) => {
    const date = new Date();
    date.setDate(date.getDate() - days);
    date.setHours(hour, minute, 0, 0);
    return date.toISOString();
  };

  const rawItems = [
    { id: 'smp-note-1', type: 'note', title: 'Ideas para el sprint de otoño', category: 'Trabajo', content: 'Revisar el flujo de onboarding, simplificar el panel de métricas y preparar la demo mensual. Priorizar las mejoras rápidas de alto impacto.', createdAt: daysAgo(6, 9, 30) },
    { id: 'smp-link-1', type: 'link', title: 'Documentación de MDN', category: 'Desarrollo', url: 'https://developer.mozilla.org/es/', content: 'Referencia imprescindible de HTML, CSS y JavaScript. Guardada para consultas rápidas.', createdAt: daysAgo(6, 18, 10) },
    { id: 'smp-note-2', type: 'note', title: 'Rutina de enfoque profundo', category: 'Personal', content: 'Bloques de 50 minutos sin notificaciones, 10 minutos de descanso y una sola tarea principal por bloque.', createdAt: daysAgo(5, 8, 15) },
    { id: 'smp-idea-1', type: 'idea', title: 'App de finanzas con IA local', category: 'Producto', content: 'Un gestor que categorice gastos desde el propio navegador, sin enviar datos financieros a la nube.', createdAt: daysAgo(4, 12, 40) },
    { id: 'smp-link-2', type: 'link', title: 'Inspiración visual — Dribbble', category: 'Diseño', url: 'https://dribbble.com/', content: 'Tablero de referencias para interfaces oscuras y dashboards futuristas.', createdAt: daysAgo(4, 19, 5) },
    { id: 'smp-idea-2', type: 'idea', title: 'Newsletter semanal «Señales»', category: 'Contenido', content: 'Resumen de cinco hallazgos sobre tecnología, diseño y productividad. Formato corto, cada viernes.', createdAt: daysAgo(3, 17, 25) },
    { id: 'smp-note-3', type: 'note', title: 'Checklist de viaje', category: 'Viajes', content: 'Documentación, adaptador de enchufe, reservas confirmadas y copia offline de mapas y billetes.', createdAt: daysAgo(2, 20, 45) },
    { id: 'smp-link-3', type: 'link', title: 'Have I Been Pwned', category: 'Seguridad', url: 'https://haveibeenpwned.com/', content: 'Comprobar si una dirección de correo aparece en filtraciones de datos conocidas.', createdAt: daysAgo(1, 11, 30) },
    { id: 'smp-idea-3', type: 'idea', title: 'Mapa de ruido urbano en tiempo real', category: 'Experimental', content: 'Usar sensores ciudadanos para visualizar el ruido por barrios y proponer rutas más tranquilas.', createdAt: hoursAgo(2.2) },
  ];

  const rawProjects = [
    { id: 'smp-project-1', name: 'Rediseño del portfolio personal', description: 'Nueva identidad visual, arquitectura de contenido y animaciones cuidadas para la web personal.', status: 'progreso', priority: 'alta', progress: 65, createdAt: daysAgo(3, 10, 0) },
    { id: 'smp-project-2', name: 'Curso de fundamentos de ciberseguridad', description: 'Completar los módulos de redes, criptografía básica y análisis de vulnerabilidades.', status: 'pendiente', priority: 'media', progress: 0, createdAt: daysAgo(2, 9, 20) },
    { id: 'smp-project-3', name: 'Automatizar copias de seguridad', description: 'Copias locales y en la nube de documentos y fotos, con verificación automática semanal.', status: 'completado', priority: 'media', progress: 100, createdAt: daysAgo(1, 16, 10) },
    { id: 'smp-project-4', name: 'Montar un home lab', description: 'Configurar un mini servidor con contenedores para pruebas, DNS propio y monitorización.', status: 'progreso', priority: 'baja', progress: 35, createdAt: hoursAgo(5) },
  ];

  const settings = { accent: 'azul', animations: true, operator: 'Operador' };
  const data = sanitizeData({ settings, items: rawItems, projects: rawProjects, activity: [] }).data;

  // Todos los registros iniciales se marcan como ejemplos para poder eliminarlos después
  const items = data.items.map((item) => ({ ...item, isSample: true }));
  const projects = data.projects.map((project) => ({ ...project, isSample: true }));

  // Actividad inicial coherente con las fechas de creación de los ejemplos
  const messages = {
    note: (title) => `Nota creada: «${title}»`,
    link: (title) => `Enlace guardado: «${title}»`,
    idea: (title) => `Idea registrada: «${title}»`,
    project: (title) => `Proyecto creado: «${title}»`,
  };
  const activity = [];
  items.forEach((item) => {
    activity.push({ id: 'act-' + item.id, kind: item.type, action: 'created', message: messages[item.type](item.title), timestamp: item.createdAt });
  });
  projects.forEach((project) => {
    activity.push({ id: 'act-' + project.id, kind: 'project', action: 'created', message: messages.project(project.name), timestamp: project.createdAt });
  });
  activity.push({ id: 'act-sample-update', kind: 'project', action: 'updated', message: 'Proyecto actualizado: «Rediseño del portfolio personal»', timestamp: hoursAgo(1.2) });
  activity.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  return { settings, items, projects, activity };
}

/**
 * Valida y limpia un conjunto de datos (procedente de LocalStorage o de un JSON importado).
 * - Lanza un Error si la estructura es inválida.
 * - Omite los registros corruptos o incompletos.
 * Devuelve { data, skipped }.
 */
function sanitizeData(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('El archivo no contiene una estructura de datos válida.');
  }
  const rawItems = Array.isArray(raw.items) ? raw.items : null;
  const rawProjects = Array.isArray(raw.projects) ? raw.projects : null;
  if (!rawItems && !rawProjects) {
    throw new Error('No se han encontrado elementos ni proyectos en los datos.');
  }

  const usedIds = new Set();
  const makeId = (value) => {
    let id = typeof value === 'string' && value.trim() ? value.trim().slice(0, 80) : uid();
    while (usedIds.has(id)) id = uid();
    usedIds.add(id);
    return id;
  };

  const items = [];
  let skipped = 0;
  (rawItems || []).forEach((entry) => {
    if (!entry || typeof entry !== 'object' || !VAULT_TYPES[entry.type]) { skipped += 1; return; }
    const title = cleanLine(entry.title, 90);
    if (!title) { skipped += 1; return; }
    let url = '';
    if (entry.type === 'link') {
      url = normalizeUrl(entry.url || '');
      if (!url) { skipped += 1; return; }
    }
    items.push({
      id: makeId(entry.id),
      type: entry.type,
      title,
      content: cleanBlock(entry.content, 1200),
      category: cleanLine(entry.category, 28) || 'General',
      url,
      createdAt: safeIso(entry.createdAt),
      isSample: entry.isSample === true,
    });
  });

  const projects = [];
  (rawProjects || []).forEach((entry) => {
    if (!entry || typeof entry !== 'object') { skipped += 1; return; }
    const name = cleanLine(entry.name || entry.title, 80);
    if (!name) { skipped += 1; return; }
    const status = PROJECT_STATUS[entry.status] ? entry.status : 'pendiente';
    const priority = PRIORITIES[entry.priority] ? entry.priority : 'media';
    const numericProgress = Number(entry.progress);
    const progress = entry.progress === undefined || entry.progress === null || Number.isNaN(numericProgress)
      ? PROJECT_STATUS[status].defaultProgress
      : Math.max(0, Math.min(100, Math.round(numericProgress)));
    projects.push({
      id: makeId(entry.id),
      name,
      description: cleanBlock(entry.description || entry.content, 800),
      status,
      priority,
      progress,
      createdAt: safeIso(entry.createdAt),
      isSample: entry.isSample === true,
    });
  });

  const activity = (Array.isArray(raw.activity) ? raw.activity : [])
    .filter((entry) => entry && typeof entry === 'object' && typeof entry.message === 'string' && entry.message.trim())
    .slice(0, MAX_ACTIVITY)
    .map((entry) => ({
      id: makeId(entry.id),
      kind: ['note', 'link', 'idea', 'project', 'system'].includes(entry.kind) ? entry.kind : 'system',
      action: ACTIVITY_ICONS[entry.action] ? entry.action : 'updated',
      message: cleanLine(entry.message, 220),
      timestamp: safeIso(entry.timestamp),
    }));

  const rawSettings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  const settings = {
    accent: rawSettings.accent === 'violeta' ? 'violeta' : 'azul',
    animations: rawSettings.animations !== false,
    operator: cleanLine(rawSettings.operator, 24) || 'Operador',
  };

  return { data: { settings, items, projects, activity }, skipped };
}

let state = null;
let storageAvailable = true;
let bootNotice = null;
let activeSection = 'dashboard';
let lastFocusedElement = null;

function persistState() {
  if (!storageAvailable) return true; // Sesión en memoria (LocalStorage bloqueado)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.error('NEXUS: no se pudo guardar en LocalStorage', error);
    return false;
  }
}

function loadState() {
  // 1. Comprobar disponibilidad de LocalStorage
  try {
    const probe = '__nexus_probe__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
  } catch (error) {
    storageAvailable = false;
    bootNotice = {
      type: 'warning',
      title: 'Almacenamiento local no disponible',
      message: 'Puedes usar NEXUS con normalidad, pero los cambios no se conservarán al cerrar el navegador.',
    };
    return createSeedState();
  }

  // 2. Leer datos existentes
  let raw;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    storageAvailable = false;
    bootNotice = { type: 'warning', title: 'No se pudo leer el almacenamiento local', message: 'La sesión funcionará solo en memoria.' };
    return createSeedState();
  }

  if (!raw) {
    const seed = createSeedState();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(seed)); } catch (error) { /* se reintenta al guardar */ }
    return seed;
  }

  // 3. Validar los datos guardados
  try {
    const parsed = JSON.parse(raw);
    return sanitizeData(parsed).data;
  } catch (error) {
    console.warn('NEXUS: datos guardados corruptos, se reinicia con los ejemplos', error);
    try { localStorage.setItem(STORAGE_KEY + '.corrupt', raw); } catch (e) { /* sin espacio para la copia */ }
    const seed = createSeedState();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(seed)); } catch (e) { /* sin espacio */ }
    bootNotice = {
      type: 'warning',
      title: 'Datos guardados ilegibles',
      message: 'Se ha iniciado una sesión nueva con los datos de ejemplo. La copia anterior se conservó como "nexus.os.v1.corrupt".',
    };
    return seed;
  }
}

/**
 * Aplica un cambio al estado y lo guarda. Si falla el guardado, revierte el cambio.
 * `mutator` recibe el estado y puede modificarlo libremente.
 */
function commit(mutator, errorMessage = 'No se pudieron guardar los cambios. Revisa el espacio disponible en tu navegador.') {
  const snapshot = JSON.stringify(state);
  mutator(state);
  if (!persistState()) {
    state = JSON.parse(snapshot);
    toast('Error al guardar', errorMessage, 'error');
    return false;
  }
  return true;
}

function addActivity(draft, kind, action, message) {
  draft.activity.unshift({ id: uid(), kind, action, message, timestamp: nowIso() });
  if (draft.activity.length > MAX_ACTIVITY) draft.activity.length = MAX_ACTIVITY;
}

/* ============================================================
   3. TOASTS, MODALES Y CONFIRMACIONES
   ============================================================ */

const TOAST_ICONS = { success: 'circle-check', error: 'circle-x', warning: 'triangle-alert', info: 'info' };

function toast(title, message = '', type = 'success', duration = 4000) {
  const container = $('#toasts');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.dataset.type = type;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  el.innerHTML = `
    <span class="toast-icon"><i data-lucide="${TOAST_ICONS[type] || TOAST_ICONS.info}"></i></span>
    <div class="toast-body">
      <p class="toast-title">${escapeHtml(title)}</p>
      ${message ? `<p class="toast-message">${escapeHtml(message)}</p>` : ''}
    </div>
    <button class="toast-close" type="button" aria-label="Cerrar notificación"><i data-lucide="x"></i></button>`;
  container.appendChild(el);
  while (container.children.length > 4) container.firstElementChild.remove();
  refreshIcons();

  let timer = null;
  let dismissed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    clearTimeout(timer);
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), 260);
  };
  const arm = (delay) => { clearTimeout(timer); timer = setTimeout(dismiss, delay); };
  el.querySelector('.toast-close').addEventListener('click', dismiss);
  el.addEventListener('mouseenter', () => clearTimeout(timer));
  el.addEventListener('mouseleave', () => arm(1800));
  arm(duration);
}

let modalOnClose = null;

function syncBodyLock() {
  const hasModal = Boolean($('#modalRoot').firstElementChild);
  const paletteOpen = Boolean($('#paletteRoot').firstElementChild);
  const sidebarOpen = $('#sidebar').classList.contains('is-open');
  document.body.classList.toggle('has-overlay', hasModal || paletteOpen || sidebarOpen);
}

/** Abre un modal genérico. `html` debe incluir un elemento .modal-backdrop */
function openModal(html, { onClose = null } = {}) {
  lastFocusedElement = document.activeElement;
  modalOnClose = onClose;
  const root = $('#modalRoot');
  root.innerHTML = html;
  document.body.classList.add('has-overlay');
  refreshIcons();
  const backdrop = root.querySelector('.modal-backdrop');
  if (backdrop) {
    backdrop.addEventListener('mousedown', (event) => {
      if (event.target === backdrop) closeModal();
    });
  }
  root.querySelectorAll('[data-modal-close]').forEach((button) => button.addEventListener('click', closeModal));
}

function closeModal() {
  const root = $('#modalRoot');
  if (!root.firstElementChild) return;
  root.innerHTML = '';
  const callback = modalOnClose;
  modalOnClose = null;
  syncBodyLock();
  if (callback) callback();
  if (lastFocusedElement && document.contains(lastFocusedElement)) {
    lastFocusedElement.focus({ preventScroll: true });
  }
  lastFocusedElement = null;
}

/** Diálogo de confirmación basado en promesa. Devuelve true si se acepta. */
function confirmDialog({ title, message, note = '', confirmLabel = 'Confirmar', cancelLabel = 'Cancelar', danger = true, icon = 'triangle-alert' }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      closeModal();
      resolve(value);
    };
    openModal(`
      <div class="modal-backdrop" role="presentation">
        <div class="modal modal-sm" role="alertdialog" aria-modal="true" aria-labelledby="confirmTitle">
          <div class="modal-head">
            <div class="modal-head-icon ${danger ? 'is-danger' : ''}"><i data-lucide="${icon}"></i></div>
            <div class="modal-head-text">
              <span class="modal-eyebrow">Confirmación</span>
              <h2 class="modal-title" id="confirmTitle">${escapeHtml(title)}</h2>
            </div>
            <button class="icon-btn modal-close" type="button" data-modal-close aria-label="Cerrar"><i data-lucide="x"></i></button>
          </div>
          <div class="confirm-body">
            <p>${message}</p>
            ${note ? `<p class="confirm-note"><i data-lucide="triangle-alert"></i><span>${note}</span></p>` : ''}
          </div>
          <div class="modal-foot">
            <button class="btn btn-ghost" type="button" data-modal-close>${escapeHtml(cancelLabel)}</button>
            <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" type="button" id="confirmAccept">${escapeHtml(confirmLabel)}</button>
          </div>
        </div>
      </div>`, { onClose: () => finish(false) });

    const accept = $('#confirmAccept');
    if (accept) accept.focus();
    if (accept) accept.addEventListener('click', () => finish(true));
  });
}

/* ============================================================
   4. TEMA, NAVEGACIÓN Y TOPBAR
   ============================================================ */

function applyAppearance() {
  const root = document.documentElement;
  root.dataset.accent = state.settings.accent === 'violeta' ? 'violeta' : 'azul';
  root.dataset.motion = state.settings.animations === false ? 'off' : 'on';
  updateSystemStatus();
}

function updateSystemStatus() {
  const isWarn = !storageAvailable;
  const dot = $('#topbarDot');
  const chip = $('#statusChip');
  const chipText = $('#statusChipText');
  const sidebarDot = $('#sidebarDot');
  const sidebarTitle = $('#sidebarStatusTitle');
  const sidebarText = $('#sidebarStatusText');
  if (dot) dot.classList.toggle('is-warn', isWarn);
  if (chip) chip.classList.toggle('is-warn', isWarn);
  if (chipText) chipText.textContent = isWarn ? 'Sin persistencia' : 'Sistema operativo';
  if (chip) chip.title = isWarn ? 'LocalStorage no disponible: los cambios no se conservarán' : 'Todos los sistemas funcionando correctamente';
  if (sidebarDot) sidebarDot.classList.toggle('is-warn', isWarn);
  if (sidebarTitle) sidebarTitle.textContent = isWarn ? 'Modo efímero' : 'Sistema estable';
  if (sidebarText) sidebarText.textContent = isWarn
    ? 'Almacenamiento local bloqueado. Los cambios se perderán al cerrar.'
    : 'Datos guardados localmente en este dispositivo.';
}

function updateTopbarDate() {
  const el = $('#topbarDate');
  if (el) el.textContent = formatLongDate(new Date());
}

function updateSidebarCounts() {
  const vaultCount = $('[data-count="vault"]');
  const radarCount = $('[data-count="radar"]');
  if (vaultCount) {
    vaultCount.textContent = String(state.items.length);
    vaultCount.hidden = state.items.length === 0;
  }
  if (radarCount) {
    const active = state.projects.filter((project) => project.status !== 'completado').length;
    radarCount.textContent = String(active);
    radarCount.hidden = active === 0;
  }
}

function getRouteFromHash() {
  const match = window.location.hash.match(/^#\/([a-z]+)/);
  return match && ROUTES[match[1]] ? match[1] : 'dashboard';
}

function navigate(section) {
  if (!ROUTES[section]) section = 'dashboard';
  if (getRouteFromHash() === section) {
    renderActiveSection();
  } else {
    window.location.hash = '#/' + section;
  }
}

/** Re-renderiza la vista activa y refresca iconos y contadores */
function renderActiveSection() {
  const meta = ROUTES[activeSection];
  const container = $('#view-' + activeSection);
  if (meta && container) meta.render(container);
  refreshIcons();
  updateSidebarCounts();
}

function renderCurrentSection() {
  const meta = ROUTES[activeSection];
  meta.render($('#view-' + activeSection));
  refreshIcons();
  updateSidebarCounts();
}

function handleRouteChange() {
  const section = getRouteFromHash();
  activeSection = section;
  const meta = ROUTES[section];

  $$('.view').forEach((view) => view.classList.toggle('is-active', view.dataset.view === section));
  $$('.nav-item').forEach((item) => {
    const isActive = item.dataset.route === section;
    item.classList.toggle('is-active', isActive);
    if (isActive) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
  });

  const title = $('#topbarTitle');
  const eyebrow = $('#topbarEyebrow');
  if (title) title.textContent = meta.title;
  if (eyebrow) eyebrow.textContent = meta.eyebrow;
  document.title = `${meta.title} · NEXUS`;

  closeSidebar();
  renderActiveSection();
  window.scrollTo(0, 0);

  // Si venimos de la búsqueda global, resaltamos el registro de destino
  if (pendingHighlight) {
    const target = pendingHighlight;
    pendingHighlight = null;
    setTimeout(() => highlightRecord(target.kind, target.id), 60);
  }
}

/* ---------- Sidebar móvil ---------- */
function openSidebar() {
  $('#sidebar').classList.add('is-open');
  $('#sidebarOverlay').classList.add('is-visible');
  $('#menuBtn').setAttribute('aria-expanded', 'true');
  syncBodyLock();
}

function closeSidebar() {
  const sidebar = $('#sidebar');
  if (!sidebar || !sidebar.classList.contains('is-open')) return;
  sidebar.classList.remove('is-open');
  $('#sidebarOverlay').classList.remove('is-visible');
  $('#menuBtn').setAttribute('aria-expanded', 'false');
  syncBodyLock();
}

function toggleSidebar() {
  if ($('#sidebar').classList.contains('is-open')) closeSidebar(); else openSidebar();
}

/* ---------- Utilidades de actividad ---------- */
const ACTIVITY_VERBS = {
  created: { note: 'Nota creada', link: 'Enlace guardado', idea: 'Idea registrada', project: 'Proyecto creado' },
  updated: { note: 'Nota actualizada', link: 'Enlace actualizado', idea: 'Idea actualizada', project: 'Proyecto actualizado' },
  deleted: { note: 'Nota eliminada', link: 'Enlace eliminado', idea: 'Idea eliminada', project: 'Proyecto eliminado' },
};

function activityMessage(kind, action, title) {
  const verb = ACTIVITY_VERBS[action] && ACTIVITY_VERBS[action][kind];
  return `${verb || 'Cambio registrado'}: «${title}»`;
}

function activityRgb(kind) {
  if (kind === 'project') return 'var(--type-project-rgb)';
  if (VAULT_TYPES[kind]) return `var(--type-${kind}-rgb)`;
  return 'var(--accent-rgb)';
}

function formatFullDateTime(iso) {
  const date = new Date(iso);
  return `${formatLongDate(date)} · ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function activityItemTemplate(entry) {
  const icon = ACTIVITY_ICONS[entry.action] || 'activity';
  return `
    <li class="activity-item" style="--act-rgb:${activityRgb(entry.kind)}">
      <span class="activity-icon"><i data-lucide="${icon}"></i></span>
      <div class="activity-body">
        <p class="activity-text">${escapeHtml(entry.message)}</p>
        <p class="activity-time" title="${escapeHtml(formatFullDateTime(entry.timestamp))}">${escapeHtml(timeAgo(entry.timestamp))}</p>
      </div>
    </li>`;
}

function emptyStateTemplate({ icon, title, text, actionLabel = '', actionAttrs = '', actionIcon = 'plus' }) {
  return `
    <div class="empty-state">
      <div class="empty-icon"><i data-lucide="${icon}"></i></div>
      <h3 class="empty-title">${escapeHtml(title)}</h3>
      <p class="empty-text">${escapeHtml(text)}</p>
      ${actionLabel ? `<button class="btn btn-primary" type="button" ${actionAttrs}><i data-lucide="${actionIcon}"></i>${escapeHtml(actionLabel)}</button>` : ''}
    </div>`;
}

/* ============================================================
   5. DASHBOARD
   ============================================================ */

/** Cuenta las acciones de actividad de los últimos 7 días (incluido hoy) */
function getWeeklyActivity() {
  const counts = new Map();
  state.activity.forEach((entry) => {
    const date = new Date(entry.timestamp);
    if (Number.isNaN(date.getTime())) return;
    const key = localDayKey(date);
    counts.set(key, (counts.get(key) || 0) + 1);
  });

  const today = new Date();
  const days = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const key = localDayKey(date);
    days.push({ key, date, count: counts.get(key) || 0, isToday: offset === 0 });
  }
  return days;
}

function renderDashboard(container) {
  const { items, projects, activity } = state;
  const operator = escapeHtml(state.settings.operator || 'Operador');
  const notes = items.filter((item) => item.type === 'note');
  const links = items.filter((item) => item.type === 'link');
  const ideas = items.filter((item) => item.type === 'idea');
  const activeProjects = projects.filter((project) => project.status !== 'completado');
  const completedProjects = projects.filter((project) => project.status === 'completado');
  const totalElements = items.length + projects.length;

  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
  const recentCount = (list) => list.filter((entry) => new Date(entry.createdAt).getTime() >= weekAgo).length;
  const recentNotes = recentCount(notes);
  const recentLinks = recentCount(links);
  const now = new Date();

  const lastActivity = activity[0];
  const heroText = totalElements === 0
    ? 'Tu centro de operaciones está listo. Crea tu primera nota, guarda un enlace o registra un proyecto para empezar.'
    : `Tienes <strong>${activeProjects.length}</strong> ${activeProjects.length === 1 ? 'proyecto activo' : 'proyectos activos'} y <strong>${items.length}</strong> ${items.length === 1 ? 'elemento' : 'elementos'} en la bóveda. Todo está sincronizado en este dispositivo.`;

  // --- Gráfico semanal ---
  const week = getWeeklyActivity();
  const maxCount = Math.max(1, ...week.map((day) => day.count));
  const weekTotal = week.reduce((sum, day) => sum + day.count, 0);
  const chartHtml = week.map((day, index) => {
    const height = day.count === 0 ? 0 : Math.max(8, Math.round((day.count / maxCount) * 100));
    const weekday = capitalize(fmtWeekday.format(day.date).replace('.', ''));
    const fullLabel = `${fmtLongDate.format(day.date)}: ${day.count} ${day.count === 1 ? 'acción' : 'acciones'}`;
    return `
      <div class="chart-col ${day.count === 0 ? 'is-zero' : ''} ${day.isToday ? 'is-today' : ''}" title="${escapeHtml(fullLabel)}" aria-label="${escapeHtml(fullLabel)}">
        <span class="chart-value">${day.count}</span>
        <div class="chart-track">
          <div class="chart-bar" style="--h:${height}%; --delay:${(index * 0.06).toFixed(2)}s"></div>
        </div>
        <span class="chart-label"><b>${day.isToday ? 'Hoy' : weekday}</b><span>${day.date.getDate()}</span></span>
      </div>`;
  }).join('');

  // --- Proyectos en foco: activos ordenados por prioridad y progreso ---
  const priorityOrder = { alta: 0, media: 1, baja: 2 };
  const focusProjects = [...activeProjects]
    .sort((a, b) => (priorityOrder[a.priority] - priorityOrder[b.priority]) || (b.progress - a.progress))
    .slice(0, 3);
  const focusHtml = focusProjects.length
    ? `<div class="focus-list">${focusProjects.map((project) => {
      const status = PROJECT_STATUS[project.status];
      const priority = PRIORITIES[project.priority];
      return `
        <button class="focus-item" type="button" data-action="goto" data-section="radar" data-highlight-id="${escapeHtml(project.id)}" style="--focus-rgb:${status.rgb}" title="Ver en Radar">
          <span class="focus-top">
            <span class="focus-status"><i></i>${escapeHtml(status.label)}</span>
            <span class="focus-prio">Prioridad ${escapeHtml(priority.label.toLowerCase())}</span>
          </span>
          <span class="focus-title">${escapeHtml(project.name)}</span>
          <span class="focus-bar"><i style="width:${project.progress}%"></i></span>
          <span class="focus-foot"><span>${project.progress}% completado</span><span>${escapeHtml(formatDayMonth(project.createdAt))}</span></span>
        </button>`;
    }).join('')}</div>`
    : `<div class="focus-empty">${projects.length === 0 ? 'Aún no hay proyectos. Registra el primero para verlo aquí.' : '¡Todo al día! No tienes proyectos activos.'}</div>`;

  const recentActivityHtml = activity.length
    ? `<ul class="activity-list">${activity.slice(0, 8).map(activityItemTemplate).join('')}</ul>`
    : `<div class="focus-empty">Sin actividad todavía. Lo que hagas en NEXUS aparecerá aquí.</div>`;

  container.innerHTML = `
    <div class="hero panel">
      <div class="hero-content">
        <span class="chip"><i data-lucide="sparkles"></i> Centro de operaciones</span>
        <h2 class="hero-title">${greetingForHour(now.getHours())}, <span class="text-gradient">${operator}</span>.</h2>
        <p class="hero-text">${heroText}</p>
        <div class="hero-meta">
          <span class="hero-meta-item"><i data-lucide="calendar-days"></i>${escapeHtml(formatLongDate(now))}</span>
          <span class="hero-meta-item"><i data-lucide="activity"></i>${lastActivity ? `Última actividad ${escapeHtml(timeAgo(lastActivity.timestamp))}` : 'Sin actividad reciente'}</span>
          <span class="hero-meta-item"><i data-lucide="shield-check"></i>Datos 100% locales</span>
        </div>
      </div>
      <div class="hero-radar" aria-hidden="true">
        <span class="radar-blip b1"></span>
        <span class="radar-blip b2"></span>
        <span class="radar-blip b3"></span>
        <span class="radar-label">NEXUS CORE</span>
      </div>
    </div>

    <div class="stats-grid">
      <button class="stat-card" type="button" data-action="goto" data-section="boveda" style="--stat-rgb:var(--type-note-rgb)" aria-label="Ver notas en la Bóveda">
        <span class="stat-top">
          <span class="stat-icon"><i data-lucide="file-text"></i></span>
          <span class="stat-go"><i data-lucide="arrow-up-right"></i></span>
        </span>
        <span class="stat-value">${notes.length}</span>
        <span class="stat-label">Notas guardadas</span>
        <span class="stat-foot">${recentNotes > 0 ? `+${recentNotes} en los últimos 7 días` : 'Sin novedades esta semana'}</span>
      </button>
      <button class="stat-card" type="button" data-action="goto" data-section="boveda" style="--stat-rgb:var(--type-link-rgb)" aria-label="Ver enlaces en la Bóveda">
        <span class="stat-top">
          <span class="stat-icon"><i data-lucide="link-2"></i></span>
          <span class="stat-go"><i data-lucide="arrow-up-right"></i></span>
        </span>
        <span class="stat-value">${links.length}</span>
        <span class="stat-label">Enlaces almacenados</span>
        <span class="stat-foot">${recentLinks > 0 ? `+${recentLinks} en los últimos 7 días` : 'Sin novedades esta semana'}</span>
      </button>
      <button class="stat-card" type="button" data-action="goto" data-section="radar" style="--stat-rgb:var(--type-project-rgb)" aria-label="Ver proyectos en Radar">
        <span class="stat-top">
          <span class="stat-icon"><i data-lucide="rocket"></i></span>
          <span class="stat-go"><i data-lucide="arrow-up-right"></i></span>
        </span>
        <span class="stat-value">${activeProjects.length}</span>
        <span class="stat-label">Proyectos activos</span>
        <span class="stat-foot">${completedProjects.length} completados de ${projects.length} en total</span>
      </button>
      <button class="stat-card" type="button" data-action="goto" data-section="archivo" style="--stat-rgb:var(--accent-rgb)" aria-label="Ver todo en el Archivo">
        <span class="stat-top">
          <span class="stat-icon"><i data-lucide="database"></i></span>
          <span class="stat-go"><i data-lucide="arrow-up-right"></i></span>
        </span>
        <span class="stat-value">${totalElements}</span>
        <span class="stat-label">Elementos registrados</span>
        <span class="stat-foot">${items.length} en bóveda · ${projects.length} proyectos</span>
      </button>
    </div>

    <div class="dash-grid">
      <section class="panel" aria-labelledby="chartTitle">
        <div class="panel-head">
          <div>
            <h3 class="panel-title" id="chartTitle"><i data-lucide="chart-column"></i>Actividad de la semana</h3>
            <p class="panel-sub">Acciones registradas en NEXUS durante los últimos 7 días.</p>
          </div>
          <div class="chart-total"><strong>${weekTotal}</strong><span>acciones esta semana</span></div>
        </div>
        <div class="chart" role="img" aria-label="Gráfico de barras con la actividad de los últimos 7 días">${chartHtml}</div>
        <div class="chart-legend">
          <span><i class="legend-dot"></i>Acciones registradas</span>
          <span><i class="legend-dot today"></i>Hoy</span>
          <span><i class="legend-dot muted"></i>Sin actividad</span>
        </div>
      </section>

      <section class="panel" aria-labelledby="quickTitle">
        <div class="panel-head">
          <div>
            <h3 class="panel-title" id="quickTitle"><i data-lucide="zap"></i>Accesos rápidos</h3>
            <p class="panel-sub">Captura algo nuevo sin salir del dashboard.</p>
          </div>
        </div>
        <div class="quick-list">
          <button class="quick-btn" type="button" data-action="new-vault" data-type="note" style="--quick-rgb:var(--type-note-rgb)">
            <span class="quick-icon"><i data-lucide="notebook-pen"></i></span>
            <span class="quick-text"><span class="quick-title">Nueva nota</span><span class="quick-sub">Guarda una idea o un apunte rápido.</span></span>
            <span class="quick-go"><i data-lucide="chevron-right"></i></span>
          </button>
          <button class="quick-btn" type="button" data-action="new-vault" data-type="link" style="--quick-rgb:var(--type-link-rgb)">
            <span class="quick-icon"><i data-lucide="link-2"></i></span>
            <span class="quick-text"><span class="quick-title">Guardar enlace</span><span class="quick-sub">Archiva una web para leerla después.</span></span>
            <span class="quick-go"><i data-lucide="chevron-right"></i></span>
          </button>
          <button class="quick-btn" type="button" data-action="new-project" style="--quick-rgb:var(--type-project-rgb)">
            <span class="quick-icon"><i data-lucide="rocket"></i></span>
            <span class="quick-text"><span class="quick-title">Registrar proyecto</span><span class="quick-sub">Pon una nueva meta en el radar.</span></span>
            <span class="quick-go"><i data-lucide="chevron-right"></i></span>
          </button>
        </div>
        <p class="quick-note"><i data-lucide="shield-check"></i>Todo se guarda al instante y solo en este dispositivo.</p>
      </section>
    </div>

    <div class="dash-grid-2">
      <section class="panel" aria-labelledby="activityTitle">
        <div class="panel-head">
          <div>
            <h3 class="panel-title" id="activityTitle"><i data-lucide="activity"></i>Actividad reciente</h3>
            <p class="panel-sub">Los últimos movimientos de tu centro de operaciones.</p>
          </div>
          <button class="btn btn-ghost btn-sm" type="button" data-action="goto" data-section="archivo"><i data-lucide="archive"></i>Abrir archivo</button>
        </div>
        ${recentActivityHtml}
      </section>

      <section class="panel" aria-labelledby="focusTitle">
        <div class="panel-head">
          <div>
            <h3 class="panel-title" id="focusTitle"><i data-lucide="target"></i>En foco</h3>
            <p class="panel-sub">Tus proyectos activos con mayor prioridad.</p>
          </div>
        </div>
        ${focusHtml}
      </section>
    </div>`;
}

/* ============================================================
   6. BÓVEDA (NOTAS, ENLACES E IDEAS)
   ============================================================ */

function getAllCategories() {
  const categories = new Set();
  state.items.forEach((item) => { if (item.category) categories.add(item.category); });
  return Array.from(categories).sort((a, b) => a.localeCompare(b, 'es'));
}

function getFilteredVaultItems() {
  const query = normalizeText(ui.vaultSearch.trim());
  return state.items
    .filter((item) => ui.vaultFilter === 'all' || item.type === ui.vaultFilter)
    .filter((item) => ui.vaultCategory === 'all' || item.category === ui.vaultCategory)
    .filter((item) => !query || normalizeText(item.title).includes(query))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function vaultCardTemplate(item, index) {
  const type = VAULT_TYPES[item.type];
  const isLink = item.type === 'link';
  const safeUrl = isLink ? normalizeUrl(item.url) : null;
  const delay = Math.min(index, 10) * 0.035;
  const descriptionHtml = item.content
    ? `<p class="card-desc">${escapeHtml(item.content)}</p>`
    : isLink ? '<p class="card-desc is-empty">Sin descripción. Abre el enlace para ver su contenido.</p>' : '';

  const linkHtml = isLink && safeUrl
    ? `<a class="link-preview" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" title="Abrir enlace en una pestaña nueva">
        <span class="link-favicon"><i data-lucide="globe"></i></span>
        <span class="link-preview-text">
          <span class="link-domain">${escapeHtml(getHostname(safeUrl))}</span>
          <span class="link-open-label">Abrir enlace en pestaña nueva</span>
        </span>
        <i data-lucide="arrow-up-right"></i>
      </a>` : '';

  return `
    <article class="item-card vault-card" data-item-id="${escapeHtml(item.id)}" data-kind="${item.type}" style="--kind-rgb:var(--type-${item.type}-rgb); --delay:${delay.toFixed(3)}s">
      <div class="card-top">
        <span class="type-badge"><i data-lucide="${type.icon}"></i>${type.label}</span>
        <span class="cat-chip" title="Categoría: ${escapeHtml(item.category)}"><i data-lucide="folder"></i>${escapeHtml(item.category)}</span>
        <div class="card-actions">
          <button class="icon-btn" type="button" data-action="edit-vault" data-id="${escapeHtml(item.id)}" aria-label="Editar ${type.label.toLowerCase()} «${escapeHtml(item.title)}»" title="Editar"><i data-lucide="pencil"></i></button>
          <button class="icon-btn is-danger" type="button" data-action="delete-vault" data-id="${escapeHtml(item.id)}" aria-label="Eliminar ${type.label.toLowerCase()} «${escapeHtml(item.title)}»" title="Eliminar"><i data-lucide="trash-2"></i></button>
        </div>
      </div>
      <h3 class="card-title">${escapeHtml(item.title)}</h3>
      ${descriptionHtml}
      ${linkHtml}
      <div class="card-foot">
        <span class="card-date" title="Fecha de creación"><i data-lucide="calendar"></i>${escapeHtml(formatShortDate(item.createdAt))}</span>
      </div>
    </article>`;
}

function renderVault(container) {
  const total = state.items.length;
  const countByType = (type) => state.items.filter((item) => item.type === type).length;
  const categories = getAllCategories();

  if (ui.vaultCategory !== 'all' && !categories.includes(ui.vaultCategory)) ui.vaultCategory = 'all';
  if (ui.vaultFilter !== 'all' && !VAULT_TYPES[ui.vaultFilter]) ui.vaultFilter = 'all';

  const headHtml = `
    <div class="view-head">
      <div>
        <p class="view-kicker">// Bóveda</p>
        <h2 class="view-title">Tu conocimiento, bajo llave.</h2>
        <p class="view-desc">Guarda notas, enlaces e ideas en un espacio privado. Todo se queda en este navegador.</p>
      </div>
      <div class="view-actions">
        <button class="btn btn-primary" type="button" data-action="new-vault"><i data-lucide="plus"></i>Nuevo elemento</button>
      </div>
    </div>`;

  // Bóveda vacía: estado vacío principal
  if (total === 0) {
    container.innerHTML = headHtml + `<div class="panel">${emptyStateTemplate({
      icon: 'shield-check',
      title: 'La bóveda está vacía',
      text: 'Empieza guardando una nota, un enlace de interés o esa idea que no quieres olvidar.',
      actionLabel: 'Crear mi primer elemento',
      actionAttrs: 'data-action="new-vault"',
    })}</div>`;
    return;
  }

  const filtered = getFilteredVaultItems();
  const filtersActive = ui.vaultFilter !== 'all' || ui.vaultCategory !== 'all' || ui.vaultSearch.trim() !== '';

  const filterButtons = [
    { key: 'all', label: 'Todos', count: total },
    { key: 'note', label: 'Notas', count: countByType('note') },
    { key: 'link', label: 'Enlaces', count: countByType('link') },
    { key: 'idea', label: 'Ideas', count: countByType('idea') },
  ].map((filter) => `
    <button class="pill ${ui.vaultFilter === filter.key ? 'is-active' : ''}" type="button" data-action="set-vault-filter" data-filter="${filter.key}" aria-pressed="${ui.vaultFilter === filter.key}">
      ${filter.label}<span class="pill-count">${filter.count}</span>
    </button>`).join('');

  const categoryOptions = categories.map((category) => (
    `<option value="${escapeHtml(category)}" ${ui.vaultCategory === category ? 'selected' : ''}>${escapeHtml(category)}</option>`
  )).join('');

  const contentHtml = filtered.length
    ? `<div class="cards-grid">${filtered.map(vaultCardTemplate).join('')}</div>`
    : `<div class="panel">${emptyStateTemplate({
      icon: 'search',
      title: 'Sin resultados',
      text: 'No hay elementos que coincidan con la búsqueda o los filtros seleccionados.',
      actionLabel: 'Limpiar filtros',
      actionAttrs: 'data-action="clear-vault-filters"',
      actionIcon: 'rotate-ccw',
    })}</div>`;

  container.innerHTML = headHtml + `
    <div class="toolbar">
      <div class="input-icon">
        <i data-lucide="search"></i>
        <input class="input" id="vaultSearch" type="search" placeholder="Buscar por título…" value="${escapeHtml(ui.vaultSearch)}" aria-label="Buscar elementos por título" autocomplete="off">
      </div>
      <div class="pill-group" role="group" aria-label="Filtrar por tipo">${filterButtons}</div>
      <select class="select" id="vaultCategory" aria-label="Filtrar por categoría">
        <option value="all">Todas las categorías</option>
        ${categoryOptions}
      </select>
    </div>
    <div class="toolbar-meta">
      <span>Mostrando <strong>${filtered.length}</strong> de ${total} ${total === 1 ? 'elemento' : 'elementos'}${filtersActive ? ' · filtros activos' : ''}</span>
      ${filtersActive ? '<button class="link-btn" type="button" data-action="clear-vault-filters"><i data-lucide="x"></i>Limpiar filtros</button>' : ''}
    </div>
    ${contentHtml}`;

  // Eventos de los filtros (la vista se vuelve a pintar y se conserva el foco en la búsqueda)
  const searchInput = $('#vaultSearch', container);
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      ui.vaultSearch = searchInput.value;
      rerenderPreservingFocus(container, 'vaultSearch');
    });
  }
  const categorySelect = $('#vaultCategory', container);
  if (categorySelect) {
    categorySelect.addEventListener('change', () => {
      ui.vaultCategory = categorySelect.value;
      renderVault(container);
      refreshIcons();
      updateSidebarCounts();
    });
  }
}

/** Re-renderiza la vista activa manteniendo el foco y el cursor en un campo de texto */
function rerenderPreservingFocus(container, elementId) {
  const current = document.getElementById(elementId);
  const start = current && typeof current.selectionStart === 'number' ? current.selectionStart : null;
  const end = current && typeof current.selectionEnd === 'number' ? current.selectionEnd : null;
  ROUTES[activeSection].render(container);
  refreshIcons();
  updateSidebarCounts();
  const next = document.getElementById(elementId);
  if (next && typeof next.focus === 'function') {
    next.focus({ preventScroll: true });
    if (start !== null && typeof next.setSelectionRange === 'function') {
      try { next.setSelectionRange(start, end); } catch (error) { /* algunos tipos de input no lo permiten */ }
    }
  }
}

/* ---------- Modal para crear / editar elementos de la bóveda ---------- */
function openVaultModal({ itemId = null, presetType = 'note' } = {}) {
  const existing = itemId ? state.items.find((item) => item.id === itemId) : null;
  if (itemId && !existing) {
    toast('Elemento no encontrado', 'Puede que ya se haya eliminado.', 'error');
    return;
  }
  const initialType = existing ? existing.type : (VAULT_TYPES[presetType] ? presetType : 'note');
  const categories = getAllCategories();

  const contentPlaceholders = {
    note: 'Escribe aquí tu nota: detalles, pasos, conclusiones…',
    link: '¿Por qué merece la pena guardar este enlace? (opcional)',
    idea: 'Desarrolla la idea en unas líneas: qué es y por qué te interesa…',
  };

  openModal(`
    <div class="modal-backdrop" role="presentation">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="vaultModalTitle">
        <div class="modal-head">
          <div class="modal-head-icon" id="vaultModalIcon"><i data-lucide="${existing ? 'pencil' : 'plus'}"></i></div>
          <div class="modal-head-text">
            <span class="modal-eyebrow" id="vaultModalEyebrow">Bóveda · ${existing ? 'Editar' : 'Nuevo registro'}</span>
            <h2 class="modal-title" id="vaultModalTitle">${existing ? 'Editar ' + VAULT_TYPES[existing.type].label.toLowerCase() : 'Nuevo elemento'}</h2>
            <p class="modal-sub" id="vaultModalSub">${existing ? 'Actualiza los datos y guarda los cambios.' : 'Elige el tipo de elemento y completa la información.'}</p>
          </div>
          <button class="icon-btn modal-close" type="button" data-modal-close aria-label="Cerrar"><i data-lucide="x"></i></button>
        </div>
        <form id="vaultForm" novalidate autocomplete="off">
          <div class="modal-body">
            <div class="form-grid">
              <div class="field span-2">
                <span class="field-label">Tipo de elemento</span>
                <div class="type-selector" role="radiogroup" aria-label="Tipo de elemento">
                  ${Object.entries(VAULT_TYPES).map(([type, meta]) => `
                    <div class="type-option" data-type="${type}">
                      <input type="radio" name="type" id="vaultType-${type}" value="${type}" ${type === initialType ? 'checked' : ''}>
                      <label class="type-option-label" for="vaultType-${type}"><i data-lucide="${meta.icon}"></i>${meta.label}</label>
                    </div>`).join('')}
                </div>
              </div>

              <div class="field span-2">
                <label class="field-label" for="vaultTitle">
                  <span>Título</span>
                  <span class="char-count" id="vaultTitleCount">0/90</span>
                </label>
                <input class="input" id="vaultTitle" name="title" type="text" maxlength="90" placeholder="Un título claro y breve" value="${escapeHtml(existing ? existing.title : '')}">
                <p class="field-error" id="err-title"><i data-lucide="circle-alert"></i><span></span></p>
              </div>

              <div class="field span-2" id="vaultUrlField">
                <label class="field-label" for="vaultUrl">
                  <span>URL del enlace</span>
                  <span class="optional">Se abrirá en una pestaña nueva</span>
                </label>
                <div class="input-icon">
                  <i data-lucide="link"></i>
                  <input class="input" id="vaultUrl" name="url" type="text" inputmode="url" placeholder="https://ejemplo.com" value="${escapeHtml(existing ? existing.url : '')}">
                </div>
                <p class="field-hint">Si no escribes el protocolo, se añadirá https:// automáticamente.</p>
                <p class="field-error" id="err-url"><i data-lucide="circle-alert"></i><span></span></p>
              </div>

              <div class="field span-2">
                <label class="field-label" for="vaultItemCategory">
                  <span>Categoría</span>
                  <span class="optional">Obligatoria</span>
                </label>
                <input class="input" id="vaultItemCategory" name="category" type="text" maxlength="28" list="vaultItemCategoryList" placeholder="Ej. Trabajo, Personal, Diseño…" value="${escapeHtml(existing ? existing.category : '')}">
                <datalist id="vaultItemCategoryList">${categories.map((category) => `<option value="${escapeHtml(category)}"></option>`).join('')}</datalist>
                <p class="field-hint">Escribe una categoría nueva o elige una de las que ya usas.</p>
                <p class="field-error" id="err-category"><i data-lucide="circle-alert"></i><span></span></p>
              </div>

              <div class="field span-2">
                <label class="field-label" for="vaultContent">
                  <span><span id="vaultContentLabel">Contenido</span> <span class="optional" id="vaultContentOptional" hidden>· opcional</span></span>
                  <span class="char-count" id="vaultContentCount">0/1200</span>
                </label>
                <textarea class="textarea" id="vaultContent" name="content" maxlength="1200" rows="5" placeholder="${contentPlaceholders[initialType]}">${escapeHtml(existing ? existing.content : '')}</textarea>
                <p class="field-error" id="err-content"><i data-lucide="circle-alert"></i><span></span></p>
              </div>
            </div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-ghost" type="button" data-modal-close>Cancelar</button>
            <button class="btn btn-primary" type="submit"><i data-lucide="${existing ? 'check' : 'plus'}"></i>${existing ? 'Guardar cambios' : 'Guardar en la bóveda'}</button>
          </div>
        </form>
      </div>
    </div>`);

  const form = $('#vaultForm');
  const titleInput = $('#vaultTitle');
  const urlInput = $('#vaultUrl');
  const categoryInput = $('#vaultItemCategory', form);
  const contentInput = $('#vaultContent', form);
  const typeRadios = $$('input[name="type"]', form);

  const setError = (fieldName, message) => {
    const input = form.elements[fieldName];
    const errorEl = $('#err-' + fieldName, form);
    if (!input || !errorEl) return;
    if (message) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    errorEl.classList.toggle('is-visible', Boolean(message));
    const textEl = errorEl.querySelector('span');
    if (textEl && message) textEl.textContent = message;
  };

  const updateCounter = (input, counterId, max) => {
    const counter = $('#' + counterId, form);
    if (!counter) return;
    counter.textContent = `${input.value.length}/${max}`;
    counter.classList.toggle('is-near', input.value.length >= max * 0.9);
  };

  const getSelectedType = () => (typeRadios.find((radio) => radio.checked) || typeRadios[0]).value;

  // Muestra u oculta el campo URL y adapta los textos según el tipo elegido
  const syncTypeUI = () => {
    const type = getSelectedType();
    const meta = VAULT_TYPES[type];
    const isLink = type === 'link';
    $('#vaultUrlField').hidden = !isLink;
    $('#vaultContentLabel').textContent = isLink ? 'Descripción' : (type === 'note' ? 'Contenido' : 'Describe la idea');
    $('#vaultContentOptional').hidden = !isLink;
    contentInput.placeholder = contentPlaceholders[type];
    $('#vaultModalTitle').textContent = existing ? `Editar ${meta.label.toLowerCase()}` : `Nuevo ${meta.label.toLowerCase()}`;
    $('#vaultModalEyebrow').textContent = `Bóveda · ${existing ? 'Editar' : 'Nuevo registro'} · ${meta.label}`;
    if (isLink) setError('content', '');
  };

  typeRadios.forEach((radio) => radio.addEventListener('change', () => {
    syncTypeUI();
    setError('type', '');
  }));

  titleInput.addEventListener('input', () => { setError('title', ''); updateCounter(titleInput, 'vaultTitleCount', 90); });
  urlInput.addEventListener('input', () => setError('url', ''));
  categoryInput.addEventListener('input', () => setError('category', ''));
  contentInput.addEventListener('input', () => { setError('content', ''); updateCounter(contentInput, 'vaultContentCount', 1200); });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const type = getSelectedType();
    const isLink = type === 'link';
    const title = cleanLine(titleInput.value, 90);
    const category = cleanLine(categoryInput.value, 28);
    const content = cleanBlock(contentInput.value, 1200);
    const url = isLink ? normalizeUrl(urlInput.value) : '';

    let firstInvalid = null;
    if (!title) { setError('title', 'El título es obligatorio.'); firstInvalid = firstInvalid || titleInput; }
    else if (title.length < 2) { setError('title', 'El título debe tener al menos 2 caracteres.'); firstInvalid = firstInvalid || titleInput; }
    else setError('title', '');

    if (isLink) {
      if (!urlInput.value.trim()) { setError('url', 'La URL es obligatoria para un enlace.'); firstInvalid = firstInvalid || urlInput; }
      else if (!url) { setError('url', 'Introduce una URL válida, por ejemplo https://ejemplo.com.'); firstInvalid = firstInvalid || urlInput; }
      else setError('url', '');
    }

    if (!category) { setError('category', 'La categoría es obligatoria.'); firstInvalid = firstInvalid || categoryInput; }
    else if (category.length < 2) { setError('category', 'La categoría debe tener al menos 2 caracteres.'); firstInvalid = firstInvalid || categoryInput; }
    else setError('category', '');

    if (!isLink) {
      if (!content) { setError('content', type === 'note' ? 'Escribe el contenido de la nota.' : 'Describe tu idea en unas líneas.'); firstInvalid = firstInvalid || contentInput; }
      else if (content.length < 2) { setError('content', 'Añade un poco más de contenido.'); firstInvalid = firstInvalid || contentInput; }
      else setError('content', '');
    }

    if (firstInvalid) { firstInvalid.focus(); return; }

    const saved = commit((draft) => {
      if (existing) {
        const target = draft.items.find((item) => item.id === existing.id);
        if (!target) return;
        Object.assign(target, { type, title, category, content, url });
        addActivity(draft, type, 'updated', activityMessage(type, 'updated', title));
      } else {
        draft.items.unshift({ id: uid(), type, title, category, content, url, createdAt: nowIso(), isSample: false });
        addActivity(draft, type, 'created', activityMessage(type, 'created', title));
      }
    });
    if (!saved) return;

    closeModal();
    if (!existing) {
      // Los filtros se limpian para que el elemento recién creado siempre quede visible
      if (activeSection === 'boveda') { ui.vaultFilter = 'all'; ui.vaultSearch = ''; ui.vaultCategory = 'all'; }
      if (activeSection === 'archivo') { ui.archiveType = 'all'; ui.archiveSearch = ''; }
    }
    renderCurrentSection();
    if (existing) {
      toast('Cambios guardados', `«${title}» se actualizó correctamente.`);
    } else {
      const savedLabel = type === 'link' ? 'Enlace guardado' : type === 'note' ? 'Nota guardada' : 'Idea guardada';
      toast(savedLabel, `«${title}» ya está disponible en tu bóveda.`);
    }
  });

  // Estado inicial
  syncTypeUI();
  updateCounter(titleInput, 'vaultTitleCount', 90);
  updateCounter(contentInput, 'vaultContentCount', 1200);
  setTimeout(() => titleInput.focus(), 60);
}

async function deleteVaultItem(id) {
  const item = state.items.find((entry) => entry.id === id);
  if (!item) return;
  const type = VAULT_TYPES[item.type];
  const accepted = await confirmDialog({
    title: `¿Eliminar ${type.label.toLowerCase()}?`,
    message: `Se eliminará <strong>«${escapeHtml(item.title)}»</strong> de la bóveda.`,
    note: 'Esta acción no se puede deshacer.',
    confirmLabel: 'Eliminar',
    icon: 'trash-2',
  });
  if (!accepted) return;

  const saved = commit((draft) => {
    draft.items = draft.items.filter((entry) => entry.id !== id);
    addActivity(draft, item.type, 'deleted', activityMessage(item.type, 'deleted', item.title));
  });
  if (!saved) return;
  renderCurrentSection();
  toast('Elemento eliminado', `«${item.title}» se quitó de la bóveda.`, 'success');
}

/* ============================================================
   7. RADAR (PROYECTOS PERSONALES)
   ============================================================ */

function getFilteredProjects() {
  return state.projects
    .filter((project) => ui.radarFilter === 'all' || project.status === ui.radarFilter)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function projectCardTemplate(project, index) {
  const status = PROJECT_STATUS[project.status];
  const priority = PRIORITIES[project.priority];
  const delay = Math.min(index, 10) * 0.035;
  const priorityBars = [1, 2, 3].map((step) => `<i class="${step <= priority.level ? 'is-on' : ''}"></i>`).join('');
  const statusButtons = Object.entries(PROJECT_STATUS).map(([key, meta]) => `
    <button class="status-opt ${project.status === key ? 'is-active' : ''}" type="button" data-action="set-project-status" data-id="${escapeHtml(project.id)}" data-status="${key}" aria-pressed="${project.status === key}" title="Marcar como ${meta.label.toLowerCase()}">${meta.label}</button>`).join('');

  return `
    <article class="item-card project-card" data-item-id="${escapeHtml(project.id)}" data-status="${project.status}" style="--delay:${delay.toFixed(3)}s">
      <div class="card-top">
        <span class="priority-badge" data-priority="${project.priority}"><span class="prio-bars" aria-hidden="true">${priorityBars}</span>Prioridad ${priority.label.toLowerCase()}</span>
        <div class="card-actions">
          <button class="icon-btn" type="button" data-action="edit-project" data-id="${escapeHtml(project.id)}" aria-label="Editar proyecto «${escapeHtml(project.name)}»" title="Editar"><i data-lucide="pencil"></i></button>
          <button class="icon-btn is-danger" type="button" data-action="delete-project" data-id="${escapeHtml(project.id)}" aria-label="Eliminar proyecto «${escapeHtml(project.name)}»" title="Eliminar"><i data-lucide="trash-2"></i></button>
        </div>
      </div>
      <h3 class="card-title">${escapeHtml(project.name)}</h3>
      <p class="card-desc ${project.description ? '' : 'is-empty'}">${project.description ? escapeHtml(project.description) : 'Sin descripción.'}</p>

      <div class="progress-block">
        <div class="progress-head"><span>Progreso</span><strong>${project.progress}%</strong></div>
        <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${project.progress}" aria-label="Progreso de ${escapeHtml(project.name)}">
          <div class="progress-fill" style="width:${project.progress}%"></div>
        </div>
      </div>

      <div class="status-switch" role="group" aria-label="Cambiar estado de ${escapeHtml(project.name)}">${statusButtons}</div>

      <div class="card-foot">
        <span class="card-date" title="Fecha de creación"><i data-lucide="calendar"></i>${escapeHtml(formatShortDate(project.createdAt))}</span>
        <span class="status-tag"><i></i>${status.label}</span>
      </div>
    </article>`;
}

function renderRadar(container) {
  const total = state.projects.length;
  if (ui.radarFilter !== 'all' && !PROJECT_STATUS[ui.radarFilter]) ui.radarFilter = 'all';

  const headHtml = `
    <div class="view-head">
      <div>
        <p class="view-kicker">// Radar</p>
        <h2 class="view-title">Proyectos en órbita.</h2>
        <p class="view-desc">Controla el estado, la prioridad y el avance de tus proyectos personales de un vistazo.</p>
      </div>
      <div class="view-actions">
        <button class="btn btn-primary" type="button" data-action="new-project"><i data-lucide="plus"></i>Nuevo proyecto</button>
      </div>
    </div>`;

  if (total === 0) {
    container.innerHTML = headHtml + `<div class="panel">${emptyStateTemplate({
      icon: 'radar',
      title: 'Radar despejado',
      text: 'Aún no has registrado ningún proyecto. Añade tu primera meta y sigue su progreso desde aquí.',
      actionLabel: 'Registrar mi primer proyecto',
      actionAttrs: 'data-action="new-project"',
    })}</div>`;
    return;
  }

  const filtered = getFilteredProjects();
  const filterButtons = [
    { key: 'all', label: 'Todos', count: total },
    ...Object.entries(PROJECT_STATUS).map(([key, meta]) => ({
      key, label: meta.label, count: state.projects.filter((project) => project.status === key).length,
    })),
  ].map((filter) => `
    <button class="pill ${ui.radarFilter === filter.key ? 'is-active' : ''}" type="button" data-action="set-radar-filter" data-filter="${filter.key}" aria-pressed="${ui.radarFilter === filter.key}">
      ${filter.label}<span class="pill-count">${filter.count}</span>
    </button>`).join('');

  const contentHtml = filtered.length
    ? `<div class="cards-grid">${filtered.map(projectCardTemplate).join('')}</div>`
    : `<div class="panel">${emptyStateTemplate({
      icon: 'filter',
      title: 'Sin proyectos en esta vista',
      text: 'No hay proyectos con este estado. Cambia el filtro para ver el resto.',
      actionLabel: 'Ver todos los proyectos',
      actionAttrs: 'data-action="set-radar-filter" data-filter="all"',
      actionIcon: 'rotate-ccw',
    })}</div>`;

  container.innerHTML = headHtml + `
    <div class="toolbar">
      <div class="pill-group" role="group" aria-label="Filtrar proyectos por estado">${filterButtons}</div>
    </div>
    ${contentHtml}`;
}

/* ---------- Modal para crear / editar proyectos ---------- */
function openProjectModal({ projectId = null } = {}) {
  const existing = projectId ? state.projects.find((project) => project.id === projectId) : null;
  if (projectId && !existing) {
    toast('Proyecto no encontrado', 'Puede que ya se haya eliminado.', 'error');
    return;
  }

  const initial = existing || { name: '', description: '', status: 'pendiente', priority: 'media', progress: 0 };

  openModal(`
    <div class="modal-backdrop" role="presentation">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="projectModalTitle">
        <div class="modal-head">
          <div class="modal-head-icon"><i data-lucide="${existing ? 'pencil' : 'rocket'}"></i></div>
          <div class="modal-head-text">
            <span class="modal-eyebrow">Radar · ${existing ? 'Editar' : 'Nuevo proyecto'}</span>
            <h2 class="modal-title" id="projectModalTitle">${existing ? 'Editar proyecto' : 'Registrar proyecto'}</h2>
            <p class="modal-sub">${existing ? 'Ajusta los detalles y guarda los cambios.' : 'Define la meta, su prioridad y el punto de partida.'}</p>
          </div>
          <button class="icon-btn modal-close" type="button" data-modal-close aria-label="Cerrar"><i data-lucide="x"></i></button>
        </div>
        <form id="projectForm" novalidate autocomplete="off">
          <div class="modal-body">
            <div class="form-grid">
              <div class="field span-2">
                <label class="field-label" for="projectName">
                  <span>Nombre del proyecto</span>
                  <span class="char-count" id="projectNameCount">0/60</span>
                </label>
                <input class="input" id="projectName" name="name" type="text" maxlength="60" placeholder="Ej. Lanzar mi portfolio personal" value="${escapeHtml(initial.name)}">
                <p class="field-error" id="err-name"><i data-lucide="circle-alert"></i><span></span></p>
              </div>

              <div class="field span-2">
                <label class="field-label" for="projectDescription">
                  <span>Descripción</span>
                  <span class="char-count" id="projectDescriptionCount">0/600</span>
                </label>
                <textarea class="textarea" id="projectDescription" name="description" maxlength="600" rows="3" placeholder="¿Qué quieres conseguir? ¿Cuál es el siguiente paso?">${escapeHtml(initial.description)}</textarea>
                <p class="field-error" id="err-description"><i data-lucide="circle-alert"></i><span></span></p>
              </div>

              <div class="field span-2">
                <span class="field-label">Estado</span>
                <div class="type-selector" role="radiogroup" aria-label="Estado del proyecto">
                  ${Object.entries(PROJECT_STATUS).map(([key, meta]) => `
                    <div class="type-option" style="--opt-rgb:${meta.rgb}">
                      <input type="radio" name="status" id="projectStatus-${key}" value="${key}" ${initial.status === key ? 'checked' : ''}>
                      <label class="type-option-label" for="projectStatus-${key}"><i data-lucide="${meta.icon}"></i>${meta.label}</label>
                    </div>`).join('')}
                </div>
              </div>

              <div class="field span-2">
                <span class="field-label">Prioridad</span>
                <div class="priority-selector" role="radiogroup" aria-label="Prioridad del proyecto">
                  ${Object.entries(PRIORITIES).map(([key, meta]) => `
                    <div class="priority-option" data-priority="${key}">
                      <input type="radio" name="priority" id="projectPriority-${key}" value="${key}" ${initial.priority === key ? 'checked' : ''}>
                      <label class="priority-label" for="projectPriority-${key}"><span class="priority-dot"></span>${meta.label}</label>
                    </div>`).join('')}
                </div>
              </div>

              <div class="field span-2">
                <label class="field-label" for="projectProgress">
                  <span>Progreso</span>
                  <span class="optional">Arrastra para ajustarlo</span>
                </label>
                <div class="range-row">
                  <input class="range" id="projectProgress" name="progress" type="range" min="0" max="100" step="5" value="${initial.progress}" aria-label="Progreso del proyecto">
                  <output class="range-value" id="projectProgressValue" for="projectProgress">${initial.progress}%</output>
                </div>
              </div>
            </div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-ghost" type="button" data-modal-close>Cancelar</button>
            <button class="btn btn-primary" type="submit"><i data-lucide="${existing ? 'check' : 'plus'}"></i>${existing ? 'Guardar cambios' : 'Registrar proyecto'}</button>
          </div>
        </form>
      </div>
    </div>`);

  const form = $('#projectForm');
  const nameInput = $('#projectName');
  const descriptionInput = $('#projectDescription');
  const progressInput = $('#projectProgress');
  const progressValue = $('#projectProgressValue');
  const statusRadios = $$('input[name="status"]', form);

  const setError = (fieldName, message) => {
    const input = form.elements[fieldName];
    const errorEl = $('#err-' + fieldName, form);
    if (!input || !errorEl) return;
    if (message) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    errorEl.classList.toggle('is-visible', Boolean(message));
    const textEl = errorEl.querySelector('span');
    if (textEl && message) textEl.textContent = message;
  };

  const updateCounter = (input, counterId, max) => {
    const counter = $('#' + counterId, form);
    if (!counter) return;
    counter.textContent = `${input.value.length}/${max}`;
    counter.classList.toggle('is-near', input.value.length >= max * 0.9);
  };

  const syncProgressUI = () => {
    const value = Number(progressInput.value);
    progressValue.textContent = `${value}%`;
    progressInput.style.setProperty('--fill', `${value}%`);
  };

  // Al cambiar el estado se proponen valores de progreso coherentes
  statusRadios.forEach((radio) => radio.addEventListener('change', () => {
    const value = Number(progressInput.value);
    if (radio.value === 'completado') progressInput.value = 100;
    else if (radio.value === 'pendiente') progressInput.value = 0;
    else if (radio.value === 'progreso' && (value === 0 || value === 100)) progressInput.value = 50;
    syncProgressUI();
  }));
  progressInput.addEventListener('input', syncProgressUI);

  nameInput.addEventListener('input', () => { setError('name', ''); updateCounter(nameInput, 'projectNameCount', 60); });
  descriptionInput.addEventListener('input', () => { setError('description', ''); updateCounter(descriptionInput, 'projectDescriptionCount', 600); });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = cleanLine(nameInput.value, 60);
    const description = cleanBlock(descriptionInput.value, 600);
    const statusRadio = statusRadios.find((radio) => radio.checked) || statusRadios[0];
    const status = PROJECT_STATUS[statusRadio.value] ? statusRadio.value : 'pendiente';
    const priorityRadio = form.querySelector('input[name="priority"]:checked');
    const priority = priorityRadio && PRIORITIES[priorityRadio.value] ? priorityRadio.value : 'media';
    const progress = Math.max(0, Math.min(100, Math.round(Number(progressInput.value) || 0)));

    let firstInvalid = null;
    if (!name) { setError('name', 'El nombre del proyecto es obligatorio.'); firstInvalid = firstInvalid || nameInput; }
    else if (name.length < 2) { setError('name', 'El nombre debe tener al menos 2 caracteres.'); firstInvalid = firstInvalid || nameInput; }
    else setError('name', '');

    if (!description) { setError('description', 'Escribe una descripción breve del proyecto.'); firstInvalid = firstInvalid || descriptionInput; }
    else if (description.length < 2) { setError('description', 'Añade un poco más de detalle.'); firstInvalid = firstInvalid || descriptionInput; }
    else setError('description', '');

    if (firstInvalid) { firstInvalid.focus(); return; }

    const saved = commit((draft) => {
      if (existing) {
        const target = draft.projects.find((project) => project.id === existing.id);
        if (!target) return;
        Object.assign(target, { name, description, status, priority, progress });
        addActivity(draft, 'project', 'updated', activityMessage('project', 'updated', name));
      } else {
        draft.projects.unshift({ id: uid(), name, description, status, priority, progress, createdAt: nowIso(), isSample: false });
        addActivity(draft, 'project', 'created', activityMessage('project', 'created', name));
      }
    });
    if (!saved) return;

    closeModal();
    if (!existing) {
      if (activeSection === 'radar') ui.radarFilter = 'all';
      if (activeSection === 'archivo') { ui.archiveType = 'all'; ui.archiveSearch = ''; }
    }
    renderCurrentSection();
    if (existing) toast('Cambios guardados', `El proyecto «${name}» se actualizó correctamente.`);
    else toast('Proyecto registrado', `«${name}» ya está en tu radar.`);
  });

  syncProgressUI();
  updateCounter(nameInput, 'projectNameCount', 60);
  updateCounter(descriptionInput, 'projectDescriptionCount', 600);
  setTimeout(() => nameInput.focus(), 60);
}

async function setProjectStatus(id, newStatus) {
  const project = state.projects.find((entry) => entry.id === id);
  if (!project || !PROJECT_STATUS[newStatus] || project.status === newStatus) return;

  const previous = PROJECT_STATUS[project.status];
  const next = PROJECT_STATUS[newStatus];
  let newProgress = project.progress;
  if (newStatus === 'completado') newProgress = 100;
  else if (newStatus === 'pendiente') newProgress = 0;
  else if (newStatus === 'progreso' && (project.progress === 0 || project.progress === 100)) newProgress = 50;

  const saved = commit((draft) => {
    const target = draft.projects.find((entry) => entry.id === id);
    if (!target) return;
    target.status = newStatus;
    target.progress = newProgress;
    addActivity(draft, 'project', 'status', `Estado de «${project.name}»: ${previous.label} → ${next.label}`);
  });
  if (!saved) return;
  renderCurrentSection();
  toast('Estado actualizado', `«${project.name}» ahora está ${next.label.toLowerCase()}.`, 'info', 3200);
}

async function deleteProject(id) {
  const project = state.projects.find((entry) => entry.id === id);
  if (!project) return;
  const accepted = await confirmDialog({
    title: '¿Eliminar proyecto?',
    message: `Se eliminará <strong>«${escapeHtml(project.name)}»</strong> y todo su progreso.`,
    note: 'Esta acción no se puede deshacer.',
    confirmLabel: 'Eliminar',
    icon: 'trash-2',
  });
  if (!accepted) return;

  const saved = commit((draft) => {
    draft.projects = draft.projects.filter((entry) => entry.id !== id);
    addActivity(draft, 'project', 'deleted', activityMessage('project', 'deleted', project.name));
  });
  if (!saved) return;
  renderCurrentSection();
  toast('Proyecto eliminado', `«${project.name}» se quitó del radar.`, 'success');
}

/* ============================================================
   8. TERMINAL (RELOJ, CALCULADORA, CONTRASEÑAS, ALEATORIOS)
   ============================================================ */

/* ---------- 8.1 Reloj en tiempo real ---------- */
function getIsoWeek(date) {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNumber = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNumber);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  return Math.ceil((((target - yearStart) / 86400000) + 1) / 7);
}

function updateClock() {
  const timeEl = $('#clockTime');
  if (!timeEl) return;
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  timeEl.innerHTML = `<span>${hours}</span><span class="colon">:</span><span>${minutes}</span><span class="secs">${seconds}</span>`;

  const dateEl = $('#clockDate');
  if (dateEl) dateEl.textContent = formatLongDate(now);
  const subEl = $('#clockSub');
  if (subEl) {
    const timezone = (Intl.DateTimeFormat().resolvedOptions().timeZone || 'local').replace(/_/g, ' ');
    subEl.textContent = `Semana ${getIsoWeek(now)} · Zona horaria: ${timezone}`;
  }
  updateTopbarDate();
}

/* ---------- 8.2 Calculadora ---------- */
const calcState = { expr: '', history: '', justEvaluated: false, error: '' };

// Evalúa una expresión aritmética (+ - * /) sin usar eval: analizador descendente recursivo
function evaluateExpression(expression) {
  let index = 0;
  const input = expression;
  const skipSpaces = () => { while (input[index] === ' ') index += 1; };
  const isDigit = (char) => char >= '0' && char <= '9';

  function parseNumber() {
    skipSpaces();
    const start = index;
    let sawDigit = false;
    while (index < input.length && isDigit(input[index])) { index += 1; sawDigit = true; }
    if (input[index] === '.') {
      index += 1;
      while (index < input.length && isDigit(input[index])) { index += 1; sawDigit = true; }
    }
    if (!sawDigit) throw new Error('INCOMPLETE');
    return parseFloat(input.slice(start, index));
  }

  function parseFactor() {
    skipSpaces();
    let sign = 1;
    while (input[index] === '+' || input[index] === '-') {
      if (input[index] === '-') sign = -sign;
      index += 1;
      skipSpaces();
    }
    return sign * parseNumber();
  }

  function parseTerm() {
    let value = parseFactor();
    for (;;) {
      skipSpaces();
      const operator = input[index];
      if (operator !== '*' && operator !== '/') break;
      index += 1;
      const right = parseFactor();
      if (operator === '/') {
        if (right === 0) throw new Error('No se puede dividir entre cero');
        value /= right;
      } else {
        value *= right;
      }
    }
    return value;
  }

  function parseSum() {
    let value = parseTerm();
    for (;;) {
      skipSpaces();
      const operator = input[index];
      if (operator !== '+' && operator !== '-') break;
      index += 1;
      const right = parseTerm();
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  }

  const result = parseSum();
  skipSpaces();
  if (index < input.length) throw new Error('Expresión no válida');
  if (!Number.isFinite(result)) throw new Error('Resultado fuera de rango');
  return result;
}

// Convierte un número a texto interno (punto decimal) sin ruido de coma flotante
function numberToPlain(value) {
  const rounded = parseFloat(value.toPrecision(12));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

function formatCalcNumber(value) {
  const plain = numberToPlain(value);
  if (plain.includes('e')) return plain.replace('.', ',').replace('e', ' × 10^');
  return plain.replace('.', ',');
}

function prettyExpression(expression) {
  return expression.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−').replace(/\./g, ',');
}

function updateCalcDisplay() {
  const exprEl = $('#calcExpression');
  if (!exprEl) return;
  const previewEl = $('#calcPreview');
  const historyEl = $('#calcHistory');
  exprEl.textContent = prettyExpression(calcState.expr) || '0';
  exprEl.classList.toggle('is-placeholder', !calcState.expr);
  historyEl.textContent = calcState.history;

  let preview = '';
  let isError = false;
  if (calcState.error) {
    preview = calcState.error;
    isError = true;
  } else if (calcState.expr && !calcState.justEvaluated && /[+\-*/]/.test(calcState.expr)) {
    try {
      preview = '= ' + formatCalcNumber(evaluateExpression(calcState.expr));
    } catch (error) {
      if (error.message !== 'INCOMPLETE') { preview = error.message; isError = true; }
    }
  }
  previewEl.textContent = preview;
  previewEl.classList.toggle('is-error', isError);
}

function flashCalcKey(key) {
  const button = document.querySelector(`.calc-key[data-key="${key}"]`);
  if (!button) return;
  button.classList.add('is-pressed');
  setTimeout(() => button.classList.remove('is-pressed'), 130);
}

function pressCalcKey(key) {
  const isDigit = /^[0-9]$/.test(key);
  const isOperator = ['+', '-', '*', '/'].includes(key);
  let expr = calcState.expr;
  calcState.error = '';

  if (isDigit) {
    if (calcState.justEvaluated) { expr = ''; calcState.justEvaluated = false; }
    const trailing = expr.match(/(\d+\.?\d*)$/);
    if (trailing) {
      // Evita ceros a la izquierda y limita la longitud del número
      if (trailing[0] === '0') expr = expr.slice(0, -1) + key;
      else if (trailing[0].replace('.', '').length < 15) expr += key;
    } else {
      expr += key;
    }
  } else if (key === '.') {
    if (calcState.justEvaluated) { expr = ''; calcState.justEvaluated = false; }
    const trailing = expr.match(/(\d*\.?\d*)$/)[0];
    if (trailing.includes('.')) return; // ya tiene decimal
    if (!trailing) expr += '0.';
    else expr += '.';
  } else if (isOperator) {
    if (calcState.justEvaluated) calcState.justEvaluated = false;
    if (!expr) {
      if (key === '-') expr = '-';
    } else if (/[+\-*/]$/.test(expr)) {
      const last = expr.slice(-1);
      // Permite escribir un número negativo después de × o ÷; en el resto, sustituye el operador
      if (key === '-' && (last === '*' || last === '/')) expr += '-';
      else if (key === '-' && last === '-') expr = expr; // evita "5--"
      else expr = expr.slice(0, -1) + key;
    } else {
      expr += key;
    }
  } else if (key === '=') {
    if (!expr) return;
    try {
      const result = evaluateExpression(expr);
      calcState.history = `${prettyExpression(expr)} = ${prettyExpression(formatCalcNumber(result))}`;
      expr = numberToPlain(result);
      calcState.justEvaluated = true;
    } catch (error) {
      calcState.error = error.message === 'INCOMPLETE' ? 'Expresión incompleta' : error.message;
    }
  } else if (key === 'C') {
    expr = '';
    calcState.history = '';
    calcState.justEvaluated = false;
  } else if (key === 'back') {
    if (calcState.justEvaluated) { expr = ''; calcState.justEvaluated = false; }
    else expr = expr.slice(0, -1);
  } else if (key === 'percent') {
    if (calcState.justEvaluated) calcState.justEvaluated = false;
    const match = expr.match(/(\d+\.?\d*|\.\d+)$/);
    if (match) {
      expr = expr.slice(0, expr.length - match[0].length) + numberToPlain(parseFloat(match[0]) / 100);
    }
  } else if (key === 'sign') {
    if (calcState.justEvaluated) calcState.justEvaluated = false;
    const match = expr.match(/(\d+\.?\d*|\.\d+)$/);
    if (match) {
      const before = expr.slice(0, expr.length - match[0].length);
      const hasUnaryMinus = before.endsWith('-') && (before.length === 1 || /[+\-*/]$/.test(before.slice(0, -1)));
      expr = hasUnaryMinus ? before.slice(0, -1) + match[0] : before + '-' + match[0];
    } else if (!expr || /[*/]$/.test(expr)) {
      expr += '-';
    } else if (expr.endsWith('-')) {
      // Si solo hay un signo pendiente, se mantiene
    }
  }

  calcState.expr = expr;
  updateCalcDisplay();
}

function handleCalculatorKeyboard(event) {
  if (activeSection !== 'terminal') return;
  if ($('#modalRoot').firstElementChild || $('#paletteRoot').firstElementChild) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const target = event.target;
  const tag = target && target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target && target.isContentEditable)) return;
  // No interferir con la activación por teclado de otros botones y enlaces
  // (las teclas de la propia calculadora sí responden al teclado, incluido Enter)
  const interactive = target && target.closest ? target.closest('button, a') : null;
  if ((event.key === 'Enter' || event.key === ' ') && interactive && !interactive.classList.contains('calc-key')) return;

  let key = null;
  if (/^[0-9]$/.test(event.key)) key = event.key;
  else if (event.key === '.' || event.key === ',') key = '.';
  else if (['+', '-', '*', '/'].includes(event.key)) key = event.key;
  else if (event.key === 'x' || event.key === 'X') key = '*';
  else if (event.key === '%') key = 'percent';
  else if (event.key === 'Enter' || event.key === '=') key = '=';
  else if (event.key === 'Backspace') key = 'back';
  else if (event.key === 'Escape' || event.key === 'c' || event.key === 'C') key = 'C';
  else if (event.key === 'n' || event.key === 'N') key = 'sign';

  if (!key) return;
  event.preventDefault();
  flashCalcKey(key);
  pressCalcKey(key);
}

/* ---------- Render de la Terminal ---------- */
function renderTerminal(container) {
  const calcKeys = [
    { key: 'C', label: 'AC', cls: 'is-fn is-clear', aria: 'Limpiar todo' },
    { key: 'back', label: '<i data-lucide="delete"></i>', cls: 'is-fn', aria: 'Borrar último carácter' },
    { key: 'percent', label: '%', cls: 'is-fn', aria: 'Porcentaje' },
    { key: '/', label: '÷', cls: 'is-op', aria: 'Dividir' },
    { key: '7', label: '7', cls: '', aria: '7' },
    { key: '8', label: '8', cls: '', aria: '8' },
    { key: '9', label: '9', cls: '', aria: '9' },
    { key: '*', label: '×', cls: 'is-op', aria: 'Multiplicar' },
    { key: '4', label: '4', cls: '', aria: '4' },
    { key: '5', label: '5', cls: '', aria: '5' },
    { key: '6', label: '6', cls: '', aria: '6' },
    { key: '-', label: '−', cls: 'is-op', aria: 'Restar' },
    { key: '1', label: '1', cls: '', aria: '1' },
    { key: '2', label: '2', cls: '', aria: '2' },
    { key: '3', label: '3', cls: '', aria: '3' },
    { key: '+', label: '+', cls: 'is-op', aria: 'Sumar' },
    { key: 'sign', label: '±', cls: 'is-fn', aria: 'Cambiar signo' },
    { key: '0', label: '0', cls: '', aria: '0' },
    { key: '.', label: ',', cls: '', aria: 'Separador decimal' },
    { key: '=', label: '=', cls: 'is-eq', aria: 'Calcular resultado' },
  ];

  const pwChip = (id, key, label) => `
    <label class="check-chip">
      <input type="checkbox" id="${id}" ${pwState[key] ? 'checked' : ''}>
      <span><span class="box"><i data-lucide="check"></i></span>${label}</span>
    </label>`;

  container.innerHTML = `
    <div class="view-head">
      <div>
        <p class="view-kicker">// Terminal</p>
        <h2 class="view-title">Herramientas de bolsillo.</h2>
        <p class="view-desc">Reloj, calculadora, contraseñas seguras y números aleatorios. Funcionan al instante y sin conexión.</p>
      </div>
    </div>

    <section class="panel clock-panel" aria-label="Reloj y fecha actual">
      <div class="clock-left">
        <p class="clock-label"><i data-lucide="timer"></i>sys.time · Hora local</p>
        <div class="clock-time" id="clockTime" role="timer" aria-label="Hora actual">--<span class="colon">:</span>--<span class="secs">--</span></div>
      </div>
      <div class="clock-right">
        <p class="clock-date" id="clockDate">—</p>
        <p class="clock-sub" id="clockSub">—</p>
        <span class="clock-sync"><span class="pulse-dot"></span>Reloj del sistema</span>
      </div>
    </section>

    <div class="terminal-grid">
      <div class="terminal-col">
        <section class="panel terminal-panel" aria-labelledby="calcTitle">
          <div class="term-head">
            <span class="term-dots" aria-hidden="true"><i></i><i></i><i></i></span>
            <h3 class="term-title" id="calcTitle"><i data-lucide="calculator"></i>Calculadora</h3>
            <span class="term-tag">calc.exe</span>
          </div>
          <div class="term-body">
            <div class="calc-screen" aria-live="polite">
              <div class="calc-history" id="calcHistory"></div>
              <div class="calc-expression" id="calcExpression">0</div>
              <div class="calc-preview" id="calcPreview"></div>
            </div>
            <div class="calc-keys" role="group" aria-label="Teclado de la calculadora">
              ${calcKeys.map((item) => `<button class="calc-key ${item.cls}" type="button" data-action="calc-key" data-key="${item.key}" aria-label="${item.aria}">${item.label}</button>`).join('')}
            </div>
            <p class="calc-hint"><i data-lucide="keyboard"></i>Teclado: números, + − * /, Enter para calcular, Retroceso para borrar y Esc para limpiar.</p>
          </div>
        </section>
      </div>

      <div class="terminal-col">
        <section class="panel terminal-panel" aria-labelledby="pwTitle">
          <div class="term-head">
            <span class="term-dots" aria-hidden="true"><i></i><i></i><i></i></span>
            <h3 class="term-title" id="pwTitle"><i data-lucide="key-round"></i>Generador de contraseñas</h3>
            <span class="term-tag">vault.key</span>
          </div>
          <div class="term-body">
            <div class="pw-output">
              <code class="pw-value" id="pwValue">—</code>
              <button class="icon-btn" type="button" data-action="pw-copy" title="Copiar contraseña" aria-label="Copiar contraseña"><i data-lucide="copy"></i></button>
            </div>
            <div class="pw-row">
              <span class="pw-row-label" id="pwLengthLabel">Longitud</span>
              <input class="range" id="pwLength" type="range" min="6" max="64" step="1" value="${pwState.length}" aria-labelledby="pwLengthLabel">
              <output class="pw-length-badge" id="pwLengthValue" for="pwLength">${pwState.length}</output>
            </div>
            <div class="pw-options" role="group" aria-label="Tipos de caracteres incluidos">
              ${pwChip('pwUpper', 'upper', 'Mayúsculas')}
              ${pwChip('pwLower', 'lower', 'Minúsculas')}
              ${pwChip('pwNumbers', 'numbers', 'Números')}
              ${pwChip('pwSymbols', 'symbols', 'Símbolos')}
              ${pwChip('pwNoAmbiguous', 'noAmbiguous', 'Sin ambiguos')}
            </div>
            <div class="pw-meter pw-strength-1" id="pwMeter">
              <div class="pw-meter-head"><span>Seguridad: <strong id="pwStrengthLabel">—</strong></span><span id="pwEntropy">—</span></div>
              <div class="pw-meter-bars" id="pwMeterBars" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
            </div>
            <div class="term-actions">
              <button class="btn btn-primary" type="button" data-action="pw-generate"><i data-lucide="refresh-cw"></i>Generar nueva</button>
              <button class="btn btn-ghost" type="button" data-action="pw-copy"><i data-lucide="copy"></i>Copiar</button>
            </div>
          </div>
        </section>

        <section class="panel terminal-panel" aria-labelledby="rngTitle">
          <div class="term-head">
            <span class="term-dots" aria-hidden="true"><i></i><i></i><i></i></span>
            <h3 class="term-title" id="rngTitle"><i data-lucide="dices"></i>Números aleatorios</h3>
            <span class="term-tag">random.gen</span>
          </div>
          <div class="term-body">
            <div class="rng-grid">
              <label class="field" for="rngMin">
                <span class="field-label">Mínimo</span>
                <input class="input" id="rngMin" type="number" step="1" inputmode="numeric" value="${escapeHtml(rngState.min)}">
              </label>
              <label class="field" for="rngMax">
                <span class="field-label">Máximo</span>
                <input class="input" id="rngMax" type="number" step="1" inputmode="numeric" value="${escapeHtml(rngState.max)}">
              </label>
              <label class="field" for="rngCount">
                <span class="field-label">Cantidad</span>
                <input class="input" id="rngCount" type="number" min="1" max="50" step="1" inputmode="numeric" value="${escapeHtml(rngState.count)}">
              </label>
            </div>
            <div class="rng-bottom">
              <label class="rng-check">
                <span class="switch"><input type="checkbox" id="rngUnique" ${rngState.unique ? 'checked' : ''} aria-label="Sin repetir números"><span class="switch-track"></span></span>
                Sin repetir números
              </label>
              <button class="btn btn-primary" type="button" data-action="rng-generate"><i data-lucide="shuffle"></i>Generar números</button>
            </div>
            <p class="inline-error" id="rngError" role="alert"><i data-lucide="circle-alert"></i><span></span></p>
            <div class="rng-results" id="rngResults" aria-live="polite"></div>
            <div class="rng-meta">
              <span id="rngMeta"></span>
              <button class="link-btn" type="button" data-action="rng-copy"><i data-lucide="copy"></i>Copiar resultados</button>
            </div>
          </div>
        </section>
      </div>
    </div>`;

  // Reloj y calculadora
  updateClock();
  updateCalcDisplay();

  // Contraseñas: longitud y opciones
  const pwLength = $('#pwLength', container);
  if (pwLength) {
    pwLength.addEventListener('input', () => {
      pwState.length = Number(pwLength.value);
      generatePassword();
      updatePasswordUI();
    });
  }
  const pwToggles = [
    ['pwUpper', 'upper'], ['pwLower', 'lower'], ['pwNumbers', 'numbers'],
    ['pwSymbols', 'symbols'], ['pwNoAmbiguous', 'noAmbiguous'],
  ];
  pwToggles.forEach(([id, key]) => {
    const input = $('#' + id, container);
    if (!input) return;
    input.addEventListener('change', () => {
      const previous = pwState[key];
      pwState[key] = input.checked;
      // Siempre debe quedar al menos un conjunto de caracteres activo
      if (!pwState.upper && !pwState.lower && !pwState.numbers && !pwState.symbols) {
        pwState[key] = previous;
        input.checked = previous;
        toast('Opciones no válidas', 'Activa al menos un tipo de carácter para generar la contraseña.', 'warning', 3200);
        return;
      }
      generatePassword();
      updatePasswordUI();
    });
  });

  // Números aleatorios: mantener los valores al navegar entre secciones
  const rngInputs = [['rngMin', 'min'], ['rngMax', 'max'], ['rngCount', 'count']];
  rngInputs.forEach(([id, key]) => {
    const input = $('#' + id, container);
    if (!input) return;
    input.addEventListener('input', () => {
      rngState[key] = input.value;
      hideRngError();
    });
  });
  const rngUnique = $('#rngUnique', container);
  if (rngUnique) rngUnique.addEventListener('change', () => { rngState.unique = rngUnique.checked; hideRngError(); });

  if (!pwState.value) generatePassword();
  updatePasswordUI();
  if (rngState.results.length === 0) generateRandomNumbers(false);
  updateRngUI();
}

/* ---------- 8.3 Generador de contraseñas ---------- */
const PASSWORD_SETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  numbers: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?/',
};
const AMBIGUOUS_CHARS = '0O1lI|`\'"';
const pwState = { length: 16, upper: true, lower: true, numbers: true, symbols: true, noAmbiguous: false, value: '' };

/** Entero aleatorio uniforme en [0, maxExclusive) usando criptografía del navegador */
function secureRandomInt(maxExclusive) {
  if (maxExclusive <= 0) return 0;
  const cryptoObj = window.crypto || window.msCrypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function' && maxExclusive <= 0x100000000) {
    // Se descartan los valores que caen en el tramo residual para evitar sesgo
    const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
    const buffer = new Uint32Array(1);
    let value;
    do {
      cryptoObj.getRandomValues(buffer);
      value = buffer[0];
    } while (value >= limit);
    return value % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

function secureShuffle(array) {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = secureRandomInt(i + 1);
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function getActivePasswordSets() {
  return ['lower', 'upper', 'numbers', 'symbols']
    .filter((key) => pwState[key])
    .map((key) => {
      let chars = PASSWORD_SETS[key];
      if (pwState.noAmbiguous) chars = chars.split('').filter((char) => !AMBIGUOUS_CHARS.includes(char)).join('');
      return chars;
    })
    .filter(Boolean);
}

function generatePassword() {
  const sets = getActivePasswordSets();
  if (sets.length === 0) { pwState.value = ''; return false; }
  const pool = sets.join('');
  const chars = [];
  // Garantiza al menos un carácter de cada conjunto seleccionado
  sets.forEach((set) => {
    if (chars.length < pwState.length) chars.push(set.charAt(secureRandomInt(set.length)));
  });
  while (chars.length < pwState.length) chars.push(pool.charAt(secureRandomInt(pool.length)));
  pwState.value = secureShuffle(chars).join('');
  return true;
}

function updatePasswordUI() {
  const valueEl = $('#pwValue');
  if (!valueEl) return;
  valueEl.textContent = pwState.value || '—';

  const poolSize = getActivePasswordSets().reduce((total, set) => total + set.length, 0);
  const entropy = poolSize > 0 && pwState.value ? Math.round(pwState.length * Math.log2(poolSize)) : 0;
  let level = 1;
  let label = 'Débil';
  if (entropy >= 90) { level = 4; label = 'Excelente'; }
  else if (entropy >= 65) { level = 3; label = 'Fuerte'; }
  else if (entropy >= 45) { level = 2; label = 'Media'; }

  const meter = $('#pwMeter');
  if (meter) meter.className = `pw-meter pw-strength-${level}`;
  const strengthLabel = $('#pwStrengthLabel');
  if (strengthLabel) strengthLabel.textContent = label;
  const entropyEl = $('#pwEntropy');
  if (entropyEl) entropyEl.textContent = `${entropy} bits de entropía`;
  $$('#pwMeterBars i').forEach((bar, index) => bar.classList.toggle('is-on', index < level));

  const lengthValue = $('#pwLengthValue');
  if (lengthValue) lengthValue.textContent = String(pwState.length);
  const range = $('#pwLength');
  if (range) {
    range.value = String(pwState.length);
    range.style.setProperty('--fill', `${((pwState.length - 6) / (64 - 6)) * 100}%`);
  }
}

/* ---------- 8.4 Copiar al portapapeles ---------- */
function fallbackCopy(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-1000px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  textarea.remove();
  if (!ok) throw new Error('No se pudo copiar');
}

async function copyToClipboard(text) {
  if (!text) return false;
  if (navigator.clipboard && window.isSecureContext) {
    try { await navigator.clipboard.writeText(text); return true; } catch (error) { /* se intenta el método clásico */ }
  }
  try { fallbackCopy(text); return true; } catch (error) { return false; }
}

/* ---------- 8.5 Generador de números aleatorios ---------- */
const rngState = { min: 1, max: 100, count: 5, unique: false, results: [], error: '', rangeText: '' };

function showRngError(message) {
  rngState.error = message;
  const errorEl = $('#rngError');
  if (!errorEl) return;
  errorEl.classList.add('is-visible');
  const textEl = errorEl.querySelector('span');
  if (textEl) textEl.textContent = message;
}

function hideRngError() {
  rngState.error = '';
  const errorEl = $('#rngError');
  if (errorEl) errorEl.classList.remove('is-visible');
}

function parseIntegerField(raw) {
  const text = String(raw ?? '').trim();
  if (!/^-?\d+$/.test(text)) return null;
  const value = Number(text);
  return Number.isSafeInteger(value) ? value : null;
}

/** Valida los campos y genera los números. Devuelve true si ha tenido éxito */
function generateRandomNumbers(silent = true) {
  const minInput = $('#rngMin');
  const maxInput = $('#rngMax');
  const countInput = $('#rngCount');
  const uniqueInput = $('#rngUnique');
  const minRaw = minInput ? minInput.value : rngState.min;
  const maxRaw = maxInput ? maxInput.value : rngState.max;
  const countRaw = countInput ? countInput.value : rngState.count;
  const unique = uniqueInput ? uniqueInput.checked : rngState.unique;

  const min = parseIntegerField(minRaw);
  const max = parseIntegerField(maxRaw);
  const count = parseIntegerField(countRaw);

  let error = '';
  if (min === null || max === null || count === null) error = 'Introduce números enteros válidos en todos los campos.';
  else if (Math.abs(min) > 1000000000 || Math.abs(max) > 1000000000) error = 'Usa valores entre -1.000.000.000 y 1.000.000.000.';
  else if (min > max) error = 'El valor mínimo no puede ser mayor que el máximo.';
  else if (count < 1 || count > 50) error = 'La cantidad debe estar entre 1 y 50.';
  else if (unique && count > max - min + 1) error = `Solo hay ${(max - min + 1).toLocaleString('es-ES')} números distintos en ese rango. Reduce la cantidad o amplía el rango.`;

  if (error) {
    showRngError(error);
    if (!silent) toast('No se pudieron generar', error, 'error');
    return false;
  }

  hideRngError();
  rngState.min = min;
  rngState.max = max;
  rngState.count = count;
  rngState.unique = unique;
  if (minInput) minInput.value = String(min);
  if (maxInput) maxInput.value = String(max);
  if (countInput) countInput.value = String(count);

  const range = max - min + 1;
  let results;
  if (unique) {
    const chosen = new Set();
    while (chosen.size < count) chosen.add(min + secureRandomInt(range));
    results = Array.from(chosen);
  } else {
    results = Array.from({ length: count }, () => min + secureRandomInt(range));
  }
  rngState.results = results;
  rngState.rangeText = `entre ${min.toLocaleString('es-ES')} y ${max.toLocaleString('es-ES')}`;
  return true;
}

function updateRngUI() {
  const box = $('#rngResults');
  if (!box) return;
  if (rngState.results.length === 0) {
    box.innerHTML = '<span class="rng-empty">Pulsa «Generar números» para obtener resultados.</span>';
  } else {
    box.innerHTML = rngState.results.map((value, index) => (
      `<span class="rng-chip" style="--delay:${(Math.min(index, 20) * 0.025).toFixed(3)}s">${escapeHtml(value.toLocaleString('es-ES'))}</span>`
    )).join('');
  }
  const meta = $('#rngMeta');
  if (meta) {
    const total = rngState.results.length;
    meta.textContent = total
      ? `${total} ${total === 1 ? 'número' : 'números'} ${rngState.rangeText}${rngState.unique ? ' · sin repetir' : ''}`
      : '';
  }
  const errorEl = $('#rngError');
  if (errorEl) {
    errorEl.classList.toggle('is-visible', Boolean(rngState.error));
    const textEl = errorEl.querySelector('span');
    if (textEl && rngState.error) textEl.textContent = rngState.error;
  }
}

/* ============================================================
   9. ARCHIVO (VISTA GLOBAL)
   ============================================================ */

/** Convierte notas, enlaces, ideas y proyectos en registros homogéneos */
function getArchiveRecords() {
  const records = state.items.map((item) => {
    const type = VAULT_TYPES[item.type];
    return {
      id: item.id,
      kind: item.type,
      typeLabel: type.label,
      typeIcon: type.icon,
      rgb: `var(--type-${item.type}-rgb)`,
      title: item.title,
      excerpt: item.content || (item.type === 'link' ? `Enlace guardado sin descripción · ${getHostname(item.url)}` : 'Sin descripción'),
      searchText: normalizeText([item.title, item.content, item.category, item.url].filter(Boolean).join(' ')),
      meta: item.category,
      metaHtml: `<span class="archive-meta"><i data-lucide="folder"></i>${escapeHtml(item.category)}</span>`,
      date: item.createdAt,
      url: item.type === 'link' ? normalizeUrl(item.url) : '',
    };
  });

  state.projects.forEach((project) => {
    const status = PROJECT_STATUS[project.status];
    const priority = PRIORITIES[project.priority];
    records.push({
      id: project.id,
      kind: 'project',
      typeLabel: 'Proyecto',
      typeIcon: 'rocket',
      rgb: status.rgb,
      title: project.name,
      excerpt: project.description || 'Proyecto sin descripción',
      searchText: normalizeText([project.name, project.description, status.label, priority.label].join(' ')),
      meta: status.label,
      metaHtml: `<span class="status-tag" style="--status-rgb:${status.rgb}"><i></i>${status.label}</span>`,
      date: project.createdAt,
      url: '',
    });
  });

  return records;
}

function getFilteredArchiveRecords() {
  const query = normalizeText(ui.archiveSearch.trim());
  const filtered = getArchiveRecords()
    .filter((record) => ui.archiveType === 'all' || record.kind === ui.archiveType)
    .filter((record) => !query || record.searchText.includes(query));
  filtered.sort((a, b) => {
    const diff = new Date(a.date).getTime() - new Date(b.date).getTime();
    return ui.archiveSort === 'asc' ? diff : -diff;
  });
  return filtered;
}

function archiveRowTemplate(record, index) {
  const delay = Math.min(index, 14) * 0.03;
  const openLinkHtml = record.url
    ? `<a class="icon-btn" href="${escapeHtml(record.url)}" target="_blank" rel="noopener noreferrer" title="Abrir enlace en una pestaña nueva" aria-label="Abrir enlace «${escapeHtml(record.title)}» en una pestaña nueva"><i data-lucide="external-link"></i></a>`
    : '';
  return `
    <tr data-item-id="${escapeHtml(record.id)}" data-kind="${record.kind}" style="--delay:${delay.toFixed(3)}s">
      <td class="col-main">
        <div class="archive-item">
          <span class="archive-icon" style="--kind-rgb:${record.rgb}"><i data-lucide="${record.typeIcon}"></i></span>
          <span class="archive-item-text">
            <span class="archive-item-title" title="${escapeHtml(record.title)}">${escapeHtml(record.title)}</span>
            <span class="archive-item-sub" title="${escapeHtml(record.excerpt)}">${escapeHtml(record.excerpt)}</span>
          </span>
        </div>
      </td>
      <td class="col-type">
        <span class="badge-type" style="--kind-rgb:${record.rgb}">${record.typeLabel}</span>
      </td>
      <td class="col-meta">${record.metaHtml}</td>
      <td class="col-date"><span class="archive-date" title="Creado el ${escapeHtml(formatFullDateTime(record.date))}">${escapeHtml(formatShortDate(record.date))}</span></td>
      <td class="col-actions">
        ${openLinkHtml}
        <button class="icon-btn" type="button" data-action="edit-archive" data-kind="${record.kind}" data-id="${escapeHtml(record.id)}" title="Editar" aria-label="Editar «${escapeHtml(record.title)}»"><i data-lucide="pencil"></i></button>
        <button class="icon-btn is-danger" type="button" data-action="delete-archive" data-kind="${record.kind}" data-id="${escapeHtml(record.id)}" title="Eliminar" aria-label="Eliminar «${escapeHtml(record.title)}»"><i data-lucide="trash-2"></i></button>
      </td>
    </tr>`;
}

function renderArchive(container) {
  const allRecords = getArchiveRecords();
  const total = allRecords.length;

  if (ui.archiveType !== 'all' && !['note', 'link', 'idea', 'project'].includes(ui.archiveType)) ui.archiveType = 'all';
  if (!['asc', 'desc'].includes(ui.archiveSort)) ui.archiveSort = 'desc';

  const headHtml = `
    <div class="view-head">
      <div>
        <p class="view-kicker">// Archivo</p>
        <h2 class="view-title">Todo tu universo, indexado.</h2>
        <p class="view-desc">Consulta, busca y ordena notas, enlaces, ideas y proyectos desde una única vista global.</p>
      </div>
    </div>`;

  if (total === 0) {
    container.innerHTML = headHtml + `<div class="panel">${emptyStateTemplate({
      icon: 'archive',
      title: 'El archivo está vacío',
      text: 'Cuando guardes notas, enlaces, ideas o proyectos aparecerán aquí automáticamente.',
      actionLabel: 'Crear mi primer elemento',
      actionAttrs: 'data-action="new-vault"',
    })}</div>`;
    return;
  }

  const countByType = (kind) => allRecords.filter((record) => record.kind === kind).length;
  const filters = [
    { key: 'all', label: 'Todos', count: total },
    { key: 'note', label: 'Notas', count: countByType('note') },
    { key: 'link', label: 'Enlaces', count: countByType('link') },
    { key: 'idea', label: 'Ideas', count: countByType('idea') },
    { key: 'project', label: 'Proyectos', count: countByType('project') },
  ];
  const filtered = getFilteredArchiveRecords();
  const filtersActive = ui.archiveType !== 'all' || ui.archiveSearch.trim() !== '';

  const contentHtml = filtered.length
    ? `
      <div class="table-wrap">
        <table class="archive-table">
          <thead>
            <tr>
              <th scope="col">Elemento</th>
              <th scope="col">Tipo</th>
              <th scope="col">Categoría / Estado</th>
              <th scope="col">Fecha</th>
              <th scope="col">Acciones</th>
            </tr>
          </thead>
          <tbody>${filtered.map(archiveRowTemplate).join('')}</tbody>
        </table>
      </div>`
    : `<div class="archive-empty">${emptyStateTemplate({
      icon: 'search',
      title: 'Sin coincidencias',
      text: 'No hay registros que coincidan con tu búsqueda o filtro. Prueba con otras palabras.',
      actionLabel: 'Limpiar filtros',
      actionAttrs: 'data-action="clear-archive-filters"',
      actionIcon: 'rotate-ccw',
    })}</div>`;

  container.innerHTML = headHtml + `
    <section class="panel archive-panel" aria-label="Archivo global de elementos">
      <div class="archive-toolbar">
        <div class="input-icon">
          <i data-lucide="search"></i>
          <input class="input" id="archiveSearch" type="search" placeholder="Buscar por título, contenido o categoría…" value="${escapeHtml(ui.archiveSearch)}" aria-label="Buscar en el archivo" autocomplete="off">
        </div>
        <div class="pill-group" role="group" aria-label="Filtrar por tipo">
          ${filters.map((filter) => `
            <button class="pill ${ui.archiveType === filter.key ? 'is-active' : ''}" type="button" data-action="set-archive-type" data-type="${filter.key}" aria-pressed="${ui.archiveType === filter.key}">
              ${filter.label}<span class="pill-count">${filter.count}</span>
            </button>`).join('')}
        </div>
        <select class="select" id="archiveSort" aria-label="Ordenar por fecha">
          <option value="desc" ${ui.archiveSort === 'desc' ? 'selected' : ''}>Más recientes primero</option>
          <option value="asc" ${ui.archiveSort === 'asc' ? 'selected' : ''}>Más antiguos primero</option>
        </select>
      </div>
      <div class="archive-count">
        <span>Mostrando <strong>${filtered.length}</strong> de ${total} ${total === 1 ? 'registro' : 'registros'}${filtersActive ? ' · filtros activos' : ''}</span>
        ${filtersActive ? '<button class="link-btn" type="button" data-action="clear-archive-filters"><i data-lucide="x"></i>Limpiar filtros</button>' : ''}
      </div>
      ${contentHtml}
    </section>`;

  const searchInput = $('#archiveSearch', container);
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      ui.archiveSearch = searchInput.value;
      rerenderPreservingFocus(container, 'archiveSearch');
    });
  }
  const sortSelect = $('#archiveSort', container);
  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      ui.archiveSort = sortSelect.value;
      renderCurrentSection();
    });
  }
}

/* ============================================================
   10. CONFIGURACIÓN (APARIENCIA, EXPORTAR, IMPORTAR, RESET)
   ============================================================ */

function resetUiFilters() {
  ui.vaultFilter = 'all';
  ui.vaultSearch = '';
  ui.vaultCategory = 'all';
  ui.radarFilter = 'all';
  ui.archiveSearch = '';
  ui.archiveType = 'all';
  ui.archiveSort = 'desc';
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
}

function getStorageInfo() {
  let used = 0;
  try { used = new Blob([JSON.stringify(state)]).size; } catch (error) { used = JSON.stringify(state).length; }
  const quota = 5 * 1024 * 1024; // Estimación habitual de LocalStorage por origen
  return { used, quota, percent: Math.max(2, Math.min(100, (used / quota) * 100)) };
}

function renderSettings(container) {
  const { settings, items, projects } = state;
  const sampleItems = items.filter((item) => item.isSample).length;
  const sampleProjects = projects.filter((project) => project.isSample).length;
  const sampleTotal = sampleItems + sampleProjects;
  const storage = getStorageInfo();
  const countType = (type) => items.filter((item) => item.type === type).length;

  container.innerHTML = `
    <div class="view-head">
      <div>
        <p class="view-kicker">// Configuración</p>
        <h2 class="view-title">Ajusta NEXUS a tu manera.</h2>
        <p class="view-desc">Personaliza la apariencia, protege tus datos con copias de seguridad y gestiona el almacenamiento local.</p>
      </div>
    </div>

    <div class="settings-grid">
      <div class="settings-col">
        <section class="panel" aria-labelledby="appearanceTitle">
          <div class="panel-head">
            <div>
              <h3 class="panel-title" id="appearanceTitle"><i data-lucide="palette"></i>Apariencia</h3>
              <p class="panel-sub">Color de acento, movimiento y saludo personal.</p>
            </div>
          </div>

          <div class="setting-block">
            <p class="setting-label">Color de acento</p>
            <p class="setting-desc">Elige el color protagonista de botones, focos e indicadores. El cambio se aplica al instante.</p>
            <div class="theme-options" role="radiogroup" aria-label="Color de acento">
              <div class="theme-option" data-accent-opt="azul">
                <input type="radio" name="accent" id="accentAzul" value="azul" ${settings.accent === 'azul' ? 'checked' : ''}>
                <label class="theme-card" for="accentAzul">
                  <span class="theme-swatch" aria-hidden="true"></span>
                  <span class="theme-text"><span class="theme-name">Azul eléctrico</span><span class="theme-sub">Azul protagonista, violeta de apoyo</span></span>
                  <span class="theme-check"><i data-lucide="check"></i></span>
                </label>
              </div>
              <div class="theme-option" data-accent-opt="violeta">
                <input type="radio" name="accent" id="accentVioleta" value="violeta" ${settings.accent === 'violeta' ? 'checked' : ''}>
                <label class="theme-card" for="accentVioleta">
                  <span class="theme-swatch" aria-hidden="true"></span>
                  <span class="theme-text"><span class="theme-name">Violeta neón</span><span class="theme-sub">Violeta protagonista, azul de apoyo</span></span>
                  <span class="theme-check"><i data-lucide="check"></i></span>
                </label>
              </div>
            </div>
          </div>

          <div class="setting-row setting-row--switch">
            <div class="setting-row-text">
              <p class="setting-row-title"><i data-lucide="sparkles"></i>Animaciones y transiciones</p>
              <p class="setting-row-desc">Desactívalas para una interfaz totalmente estática, sin movimiento ni efectos.</p>
            </div>
            <label class="switch" title="Activar o desactivar animaciones">
              <input type="checkbox" id="motionToggle" ${settings.animations ? 'checked' : ''} aria-label="Activar animaciones">
              <span class="switch-track"></span>
            </label>
          </div>

          <div class="setting-block" style="margin-top:18px; padding-top:18px; border-top:1px dashed var(--border);">
            <label class="setting-label" for="operatorName">Nombre del operador</label>
            <p class="setting-desc">Se usa para personalizar el saludo del dashboard.</p>
            <div class="profile-row">
              <div class="input-icon">
                <i data-lucide="user-round"></i>
                <input class="input" id="operatorName" type="text" maxlength="24" value="${escapeHtml(settings.operator)}" placeholder="Tu nombre o alias" autocomplete="off">
              </div>
              <button class="btn btn-ghost" type="button" data-action="save-operator"><i data-lucide="check"></i>Aplicar</button>
            </div>
          </div>
        </section>

        <section class="panel" aria-labelledby="dataTitle">
          <div class="panel-head">
            <div>
              <h3 class="panel-title" id="dataTitle"><i data-lucide="database"></i>Datos y respaldo</h3>
              <p class="panel-sub">Tus datos viven en este navegador. Llévate una copia cuando quieras.</p>
            </div>
          </div>

          <div class="setting-row">
            <div class="setting-row-text">
              <p class="setting-row-title"><i data-lucide="download"></i>Exportar datos</p>
              <p class="setting-row-desc">Descarga un archivo JSON con todas tus notas, enlaces, ideas, proyectos y preferencias.</p>
            </div>
            <button class="btn btn-ghost btn-sm" type="button" data-action="export-data"><i data-lucide="file-json"></i>Exportar JSON</button>
          </div>

          <div class="setting-row">
            <div class="setting-row-text">
              <p class="setting-row-title"><i data-lucide="upload"></i>Importar copia de seguridad</p>
              <p class="setting-row-desc">Restaura NEXUS desde un archivo exportado. Se validará el contenido antes de reemplazar tus datos.</p>
            </div>
            <button class="btn btn-ghost btn-sm" type="button" data-action="import-data"><i data-lucide="folder-open"></i>Importar JSON</button>
          </div>

          <div class="setting-row">
            <div class="setting-row-text">
              <p class="setting-row-title"><i data-lucide="eraser"></i>Eliminar datos de ejemplo</p>
              <p class="setting-row-desc">${sampleTotal > 0
                ? `Quedan ${sampleTotal} ${sampleTotal === 1 ? 'registro de ejemplo' : 'registros de ejemplo'} (${sampleItems} en la bóveda y ${sampleProjects} proyectos). Tus propios registros no se tocarán.`
                : 'No quedan datos de ejemplo: todo lo que ves es tuyo.'}</p>
            </div>
            <button class="btn btn-ghost btn-sm" type="button" data-action="remove-samples" ${sampleTotal === 0 ? 'disabled' : ''}><i data-lucide="trash-2"></i>Quitar ejemplos</button>
          </div>

          <div class="setting-row">
            <div class="setting-row-text">
              <p class="setting-row-title"><i data-lucide="rotate-ccw"></i>Restablecer aplicación</p>
              <p class="setting-row-desc">Elimina todos tus datos y preferencias y vuelve al estado inicial con los datos de ejemplo.</p>
            </div>
            <button class="btn btn-danger btn-sm" type="button" data-action="reset-app"><i data-lucide="triangle-alert"></i>Restablecer…</button>
          </div>
        </section>
      </div>

      <div class="settings-col">
        <section class="panel" aria-labelledby="systemTitle">
          <div class="panel-head">
            <div>
              <h3 class="panel-title" id="systemTitle"><i data-lucide="hard-drive"></i>Almacenamiento y sistema</h3>
              <p class="panel-sub">Resumen de lo que NEXUS guarda en este dispositivo.</p>
            </div>
          </div>

          <div class="storage-box">
            <div class="storage-top">
              <span>Almacenamiento local usado</span>
              <span>${escapeHtml(formatBytes(storage.used))} / ~5 MB</span>
            </div>
            <div class="storage-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(storage.percent)}" aria-label="Espacio de almacenamiento usado"><i style="width:${storage.percent.toFixed(2)}%"></i></div>
            <div class="storage-stats">
              <div class="storage-stat"><strong>${countType('note')}</strong><span>Notas</span></div>
              <div class="storage-stat"><strong>${countType('link')}</strong><span>Enlaces</span></div>
              <div class="storage-stat"><strong>${countType('idea')}</strong><span>Ideas</span></div>
              <div class="storage-stat"><strong>${projects.length}</strong><span>Proyectos</span></div>
            </div>
          </div>

          <div class="about-list" style="margin-top:18px">
            <p class="about-item"><i data-lucide="shield-check"></i><span><strong>Privacidad total.</strong> NEXUS no tiene servidor ni cuentas: todo se guarda en el LocalStorage de este navegador.</span></p>
            <p class="about-item"><i data-lucide="command"></i><span><strong>Atajos.</strong> <kbd class="key">Ctrl</kbd> + <kbd class="key">K</kbd> abre la búsqueda global y <kbd class="key">Esc</kbd> cierra modales y diálogos.</span></p>
            <p class="about-item"><i data-lucide="calculator"></i><span><strong>Calculadora.</strong> Con la Terminal abierta puedes escribir directamente con el teclado: números, operadores, <kbd class="key">Enter</kbd> para calcular y <kbd class="key">Esc</kbd> para limpiar.</span></p>
            <p class="about-item"><i data-lucide="download"></i><span><strong>Copias de seguridad.</strong> Exporta un JSON antes de limpiar el navegador o cambiar de dispositivo.</span></p>
          </div>

          <div class="settings-version">
            <span>NEXUS CORE · v1.0.0</span>
            <span>nexus.os.v1</span>
          </div>
        </section>
      </div>
    </div>`;

  // --- Color de acento ---
  $$('input[name="accent"]', container).forEach((radio) => {
    radio.addEventListener('change', () => {
      if (!radio.checked) return;
      const accent = radio.value === 'violeta' ? 'violeta' : 'azul';
      if (accent === state.settings.accent) return;
      const saved = commit((draft) => { draft.settings.accent = accent; });
      if (!saved) {
        const previous = container.querySelector(`input[name="accent"][value="${state.settings.accent}"]`);
        if (previous) previous.checked = true;
        applyAppearance();
        return;
      }
      applyAppearance();
      toast('Acento actualizado', accent === 'violeta' ? 'Ahora manda el violeta neón con apoyo azul.' : 'Ahora manda el azul eléctrico con apoyo violeta.', 'success', 2800);
    });
  });

  // --- Animaciones ---
  const motionToggle = $('#motionToggle', container);
  if (motionToggle) {
    motionToggle.addEventListener('change', () => {
      const enabled = motionToggle.checked;
      const saved = commit((draft) => { draft.settings.animations = enabled; });
      if (!saved) { motionToggle.checked = !enabled; applyAppearance(); return; }
      applyAppearance();
      toast(enabled ? 'Animaciones activadas' : 'Animaciones desactivadas', enabled ? 'La interfaz vuelve a moverse con suavidad.' : 'Interfaz estática, sin transiciones ni efectos.', 'success', 2800);
    });
  }

  // --- Nombre del operador ---
  const operatorInput = $('#operatorName', container);
  if (operatorInput) {
    operatorInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); saveOperatorName(); }
    });
  }
}

function saveOperatorName() {
  const input = $('#operatorName');
  if (!input) return;
  const name = cleanLine(input.value, 24);
  if (!name) {
    toast('Nombre no válido', 'Escribe un nombre o alias para el operador.', 'error');
    input.focus();
    return;
  }
  if (name === state.settings.operator) {
    input.value = name;
    toast('Sin cambios', 'El nombre del operador ya es ese.', 'info', 2400);
    return;
  }
  const saved = commit((draft) => {
    draft.settings.operator = name;
    addActivity(draft, 'system', 'settings', `Nombre del operador actualizado: ${name}`);
  });
  if (!saved) return;
  input.value = name;
  toast('Nombre actualizado', `El dashboard te saludará como ${name}.`);
}

/* ---------- Exportar ---------- */
function exportData() {
  try {
    const payload = {
      app: 'NEXUS',
      version: 1,
      exportedAt: nowIso(),
      data: {
        settings: state.settings,
        items: state.items,
        projects: state.projects,
        activity: state.activity,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const now = new Date();
    const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const link = document.createElement('a');
    link.href = url;
    link.download = `nexus-backup-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast('Copia de seguridad exportada', `Archivo nexus-backup-${stamp}.json con ${state.items.length} elementos y ${state.projects.length} proyectos.`);
  } catch (error) {
    console.error('NEXUS: error al exportar', error);
    toast('No se pudo exportar', 'El navegador bloqueó la descarga. Inténtalo de nuevo.', 'error');
  }
}

/* ---------- Importar ---------- */
async function handleImportFile(file) {
  if (!file) return;
  if (file.size > MAX_IMPORT_BYTES) {
    toast('Archivo demasiado grande', 'La copia de seguridad no puede superar los 2 MB.', 'error');
    return;
  }

  let text;
  try {
    text = await file.text();
  } catch (error) {
    toast('No se pudo leer el archivo', 'Comprueba que el archivo es accesible e inténtalo de nuevo.', 'error');
    return;
  }

  let parsed;
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (error) {
    toast('JSON no válido', 'El archivo seleccionado no es un JSON correcto. Elige una copia de seguridad exportada por NEXUS.', 'error', 5000);
    return;
  }

  const rawData = parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)
    ? parsed.data
    : parsed;

  let result;
  try {
    result = sanitizeData(rawData);
  } catch (error) {
    toast('Copia de seguridad no válida', error.message, 'error', 5000);
    return;
  }

  const { data, skipped } = result;
  const itemCount = data.items.length;
  const projectCount = data.projects.length;
  const accepted = await confirmDialog({
    title: '¿Importar copia de seguridad?',
    message: `Se reemplazarán todos tus datos actuales por los del archivo: <strong>${itemCount} ${itemCount === 1 ? 'elemento' : 'elementos'}</strong> en la bóveda y <strong>${projectCount} ${projectCount === 1 ? 'proyecto' : 'proyectos'}</strong>.`,
    note: 'Esta acción no se puede deshacer. Si tienes datos importantes, expórtalos antes de continuar.',
    confirmLabel: 'Importar y reemplazar',
    danger: false,
    icon: 'upload',
  });
  if (!accepted) return;

  const saved = commit((draft) => {
    draft.settings = { ...data.settings };
    draft.items = data.items.map((item) => ({ ...item, isSample: false }));
    draft.projects = data.projects.map((project) => ({ ...project, isSample: false }));
    draft.activity = data.activity;
    addActivity(draft, 'system', 'imported', `Copia de seguridad importada: ${itemCount} elementos y ${projectCount} proyectos`);
  }, 'No se pudo guardar la copia importada. Revisa el espacio disponible en tu navegador.');
  if (!saved) return;

  applyAppearance();
  resetUiFilters();
  renderActiveSection();
  toast(
    'Copia de seguridad importada',
    `Se restauraron ${itemCount} ${itemCount === 1 ? 'elemento' : 'elementos'} y ${projectCount} ${projectCount === 1 ? 'proyecto' : 'proyectos'}${skipped > 0 ? ` (${skipped} ${skipped === 1 ? 'registro no válido se omitió' : 'registros no válidos se omitieron'})` : ''}.`,
    skipped > 0 ? 'warning' : 'success',
    5000
  );
}

/* ---------- Eliminar solo los datos de ejemplo ---------- */
async function removeSampleData() {
  const sampleItems = state.items.filter((item) => item.isSample).length;
  const sampleProjects = state.projects.filter((project) => project.isSample).length;
  if (sampleItems + sampleProjects === 0) {
    toast('No hay datos de ejemplo', 'Ya has eliminado todos los registros de ejemplo.', 'info');
    return;
  }
  const accepted = await confirmDialog({
    title: '¿Eliminar datos de ejemplo?',
    message: `Se eliminarán <strong>${sampleItems} ${sampleItems === 1 ? 'elemento' : 'elementos'}</strong> de la bóveda y <strong>${sampleProjects} ${sampleProjects === 1 ? 'proyecto' : 'proyectos'}</strong> creados como ejemplo. Tus propios registros no se tocarán.`,
    note: 'Esta acción no se puede deshacer.',
    confirmLabel: 'Eliminar ejemplos',
    icon: 'eraser',
  });
  if (!accepted) return;

  const saved = commit((draft) => {
    draft.items = draft.items.filter((item) => !item.isSample);
    draft.projects = draft.projects.filter((project) => !project.isSample);
    addActivity(draft, 'system', 'samples', `Datos de ejemplo eliminados (${sampleItems} elementos y ${sampleProjects} proyectos)`);
  });
  if (!saved) return;
  renderActiveSection();
  toast('Datos de ejemplo eliminados', `Se quitaron ${sampleItems} elementos y ${sampleProjects} proyectos.`, 'success');
}

/* ---------- Restablecer toda la aplicación ---------- */
async function resetApplication() {
  const accepted = await confirmDialog({
    title: '¿Restablecer NEXUS?',
    message: 'Se eliminarán <strong>todos tus datos</strong>: notas, enlaces, ideas, proyectos, actividad y preferencias. Después se restaurará la aplicación con los datos de ejemplo.',
    note: 'Esta acción no se puede deshacer. Exporta una copia de seguridad antes si quieres conservar tu información.',
    confirmLabel: 'Sí, restablecer todo',
    icon: 'rotate-ccw',
  });
  if (!accepted) return;

  const previous = JSON.stringify(state);
  const seed = createSeedState();
  state = seed;
  if (!persistState()) {
    state = JSON.parse(previous);
    toast('Error al restablecer', 'No se pudo guardar el estado inicial. Revisa el espacio disponible en tu navegador.', 'error');
    return;
  }
  applyAppearance();
  resetUiFilters();
  if (window.location.hash === '#/dashboard') handleRouteChange();
  else window.location.hash = '#/dashboard';
  toast('Aplicación restablecida', 'Se han restaurado los datos de ejemplo y la configuración por defecto.');
}

/* ============================================================
   11. BÚSQUEDA GLOBAL (PALETA DE COMANDOS)
   ============================================================ */

const SECTION_META = {
  dashboard: { icon: 'layout-dashboard', sub: 'Resumen general y actividad' },
  boveda: { icon: 'shield-check', sub: 'Notas, enlaces e ideas' },
  radar: { icon: 'radar', sub: 'Proyectos personales' },
  terminal: { icon: 'square-terminal', sub: 'Reloj, calculadora y generadores' },
  archivo: { icon: 'archive', sub: 'Vista global de todo lo guardado' },
  configuracion: { icon: 'settings', sub: 'Apariencia, copias y almacenamiento' },
};

const paletteState = { flat: [], selectedIndex: 0 };
let paletteTrigger = null;
let pendingHighlight = null;

function isPaletteOpen() { return Boolean($('#paletteRoot').firstElementChild); }

function vaultItemToPaletteItem(item) {
  const type = VAULT_TYPES[item.type];
  const detail = item.type === 'link' ? getHostname(item.url) : (item.content || 'Sin descripción');
  return {
    type: 'record',
    section: 'boveda',
    kind: item.type,
    id: item.id,
    title: item.title,
    sub: `${item.category} · ${detail}`,
    icon: type.icon,
    rgb: `var(--type-${item.type}-rgb)`,
    tag: type.label,
    searchText: normalizeText([item.title, item.content, item.category, item.url].filter(Boolean).join(' ')),
    titleText: normalizeText(item.title),
    date: new Date(item.createdAt).getTime(),
  };
}

function projectToPaletteItem(project) {
  const status = PROJECT_STATUS[project.status];
  return {
    type: 'record',
    section: 'radar',
    kind: 'project',
    id: project.id,
    title: project.name,
    sub: `${status.label} · ${project.progress}% · ${project.description || 'Sin descripción'}`,
    icon: 'rocket',
    rgb: status.rgb,
    tag: 'Proyecto',
    searchText: normalizeText([project.name, project.description, status.label, PRIORITIES[project.priority].label].join(' ')),
    titleText: normalizeText(project.name),
    date: new Date(project.createdAt).getTime(),
  };
}

function buildPaletteGroups(query) {
  const normalizedQuery = normalizeText(query.trim());
  const shortcuts = Object.entries(ROUTES).map(([key, meta]) => ({
    type: 'section', section: key, title: meta.title, sub: SECTION_META[key].sub,
    icon: SECTION_META[key].icon, rgb: 'var(--accent-rgb)', tag: 'Ir',
  }));

  if (!normalizedQuery) {
    const recent = [
      ...state.items.map(vaultItemToPaletteItem),
      ...state.projects.map(projectToPaletteItem),
    ].sort((a, b) => b.date - a.date).slice(0, 4);
    const groups = [{ label: 'Accesos rápidos', items: shortcuts }];
    if (recent.length) groups.push({ label: 'Recientes', items: recent });
    return groups;
  }

  const matches = [];
  [...state.items.map(vaultItemToPaletteItem), ...state.projects.map(projectToPaletteItem)].forEach((entry) => {
    if (!entry.searchText.includes(normalizedQuery)) return;
    let score = 2;
    if (entry.titleText.startsWith(normalizedQuery)) score = 0;
    else if (entry.titleText.includes(normalizedQuery)) score = 1;
    matches.push({ score, date: entry.date, entry });
  });
  matches.sort((a, b) => (a.score - b.score) || (b.date - a.date));
  const flat = matches.slice(0, 10).map((match) => match.entry);
  return flat.length ? [{ label: `Resultados · ${flat.length}`, items: flat }] : [];
}

function paletteItemTemplate(item, index) {
  const selected = index === paletteState.selectedIndex;
  return `
    <button class="palette-item ${selected ? 'is-selected' : ''}" type="button" role="option" aria-selected="${selected}" data-palette-index="${index}" style="--item-rgb:${item.rgb}">
      <span class="palette-item-icon"><i data-lucide="${item.icon}"></i></span>
      <span class="palette-item-body">
        <span class="palette-item-title">${escapeHtml(item.title)}</span>
        <span class="palette-item-sub">${escapeHtml(item.sub)}</span>
      </span>
      <span class="palette-item-tag">${escapeHtml(item.tag)}</span>
      <span class="palette-item-enter"><i data-lucide="corner-down-left"></i></span>
    </button>`;
}

function renderPaletteResults() {
  const input = $('#paletteInput');
  const resultsEl = $('#paletteResults');
  if (!input || !resultsEl) return;

  const groups = buildPaletteGroups(input.value);
  const flat = groups.flatMap((group) => group.items);
  paletteState.flat = flat;
  if (paletteState.selectedIndex >= flat.length) paletteState.selectedIndex = 0;

  if (flat.length === 0) {
    resultsEl.innerHTML = `
      <div class="palette-empty">
        <i data-lucide="search"></i>
        <p class="palette-empty-title">Sin resultados para «${escapeHtml(input.value.trim())}»</p>
        <p class="palette-empty-text">Prueba con otro título, categoría o palabra del contenido.</p>
      </div>`;
  } else {
    let index = 0;
    resultsEl.innerHTML = groups.map((group) => {
      const rows = group.items.map((item) => paletteItemTemplate(item, index++)).join('');
      return `<div class="palette-section-label">${escapeHtml(group.label)}</div>${rows}`;
    }).join('');
  }
  const count = $('#paletteCount');
  if (count) count.textContent = `${flat.length} ${flat.length === 1 ? 'resultado' : 'resultados'}`;
  refreshIcons();
}

function updatePaletteSelection() {
  $$('.palette-item').forEach((element) => {
    const index = Number(element.dataset.paletteIndex);
    const selected = index === paletteState.selectedIndex;
    element.classList.toggle('is-selected', selected);
    element.setAttribute('aria-selected', selected ? 'true' : 'false');
    if (selected) element.scrollIntoView({ block: 'nearest' });
  });
}

function closePalette() {
  const root = $('#paletteRoot');
  if (!root.firstElementChild) return;
  root.innerHTML = '';
  paletteState.flat = [];
  paletteState.selectedIndex = 0;
  syncBodyLock();
  if (paletteTrigger && document.contains(paletteTrigger)) paletteTrigger.focus({ preventScroll: true });
  paletteTrigger = null;
}

function openPalette() {
  if (isPaletteOpen()) {
    const existing = $('#paletteInput');
    if (existing) existing.focus();
    return;
  }
  paletteTrigger = document.activeElement;
  paletteState.flat = [];
  paletteState.selectedIndex = 0;

  const root = $('#paletteRoot');
  root.innerHTML = `
    <div class="palette-backdrop" id="paletteBackdrop">
      <div class="palette" role="dialog" aria-modal="true" aria-label="Búsqueda global">
        <div class="palette-search">
          <i data-lucide="search"></i>
          <input class="palette-input" id="paletteInput" type="text" placeholder="Buscar notas, enlaces, ideas, proyectos…" autocomplete="off" spellcheck="false" aria-label="Buscar en NEXUS" aria-controls="paletteResults">
          <kbd class="palette-esc">Esc</kbd>
        </div>
        <div class="palette-results" id="paletteResults" role="listbox" aria-label="Resultados de la búsqueda"></div>
        <div class="palette-foot">
          <div class="palette-keys">
            <span><kbd class="key">↑</kbd><kbd class="key">↓</kbd> navegar</span>
            <span><kbd class="key">Enter</kbd> abrir</span>
            <span><kbd class="key">Esc</kbd> cerrar</span>
          </div>
          <span id="paletteCount"></span>
        </div>
      </div>
    </div>`;
  document.body.classList.add('has-overlay');

  const backdrop = $('#paletteBackdrop');
  backdrop.addEventListener('mousedown', (event) => {
    if (event.target === backdrop) closePalette();
  });
  const input = $('#paletteInput');
  input.addEventListener('input', () => {
    paletteState.selectedIndex = 0;
    renderPaletteResults();
  });
  const resultsEl = $('#paletteResults');
  resultsEl.addEventListener('mousemove', (event) => {
    const row = event.target.closest('.palette-item');
    if (!row) return;
    const index = Number(row.dataset.paletteIndex);
    if (Number.isInteger(index) && index !== paletteState.selectedIndex) {
      paletteState.selectedIndex = index;
      updatePaletteSelection();
    }
  });
  resultsEl.addEventListener('click', (event) => {
    const row = event.target.closest('.palette-item');
    if (!row) return;
    activatePaletteItem(Number(row.dataset.paletteIndex));
  });

  renderPaletteResults();
  refreshIcons();
  input.focus();
}

function highlightRecord(kind, id) {
  const escaped = window.CSS && typeof window.CSS.escape === 'function' ? window.CSS.escape(id) : String(id).replace(/["\\]/g, '\\$&');
  let selector = null;
  if (activeSection === 'boveda' && VAULT_TYPES[kind]) selector = `#view-boveda .vault-card[data-item-id="${escaped}"]`;
  else if (activeSection === 'radar' && kind === 'project') selector = `#view-radar .project-card[data-item-id="${escaped}"]`;
  else if (activeSection === 'archivo') selector = `#view-archivo tr[data-item-id="${escaped}"]`;
  if (!selector) return;
  const element = document.querySelector(selector);
  if (!element) return;
  element.classList.add('is-highlighted');
  element.scrollIntoView({ behavior: state.settings.animations ? 'smooth' : 'auto', block: 'center' });
  setTimeout(() => element.classList.remove('is-highlighted'), 2800);
}

/** Navega a la sección del registro, limpia filtros que lo ocultarían y lo resalta */
function navigateToRecord(section, id, kind) {
  if (section === 'boveda') {
    const item = state.items.find((entry) => entry.id === id);
    if (item) {
      if (ui.vaultFilter !== 'all' && ui.vaultFilter !== item.type) ui.vaultFilter = 'all';
      if (ui.vaultCategory !== 'all' && ui.vaultCategory !== item.category) ui.vaultCategory = 'all';
      ui.vaultSearch = '';
    }
  } else if (section === 'radar') {
    const project = state.projects.find((entry) => entry.id === id);
    if (project && ui.radarFilter !== 'all' && ui.radarFilter !== project.status) ui.radarFilter = 'all';
  } else if (section === 'archivo') {
    if (ui.archiveType !== 'all' && ui.archiveType !== kind) ui.archiveType = 'all';
    ui.archiveSearch = '';
  }

  if (activeSection === section) {
    renderCurrentSection();
    highlightRecord(kind, id);
  } else if (getRouteFromHash() === section) {
    handleRouteChange();
    highlightRecord(kind, id);
  } else {
    pendingHighlight = { kind, id };
    window.location.hash = '#/' + section;
  }
}

function activatePaletteItem(index) {
  const item = paletteState.flat[index];
  if (!item) return;
  closePalette();
  if (item.type === 'section') navigate(item.section);
  else navigateToRecord(item.section, item.id, item.kind);
}

/* ============================================================
   12. EVENTOS GLOBALES E INICIALIZACIÓN
   ============================================================ */

function handleDocumentClick(event) {
  const actionEl = event.target.closest('[data-action]');
  if (!actionEl) return;
  const action = actionEl.dataset.action;
  const id = actionEl.dataset.id;

  switch (action) {
    case 'goto': {
      const section = actionEl.dataset.section;
      const highlightId = actionEl.dataset.highlightId;
      if (section === 'radar' && highlightId) navigateToRecord('radar', highlightId, 'project');
      else navigate(section);
      break;
    }
    case 'new-vault':
      openVaultModal({ presetType: actionEl.dataset.type || 'note' });
      break;
    case 'edit-vault':
      openVaultModal({ itemId: id });
      break;
    case 'delete-vault':
      deleteVaultItem(id);
      break;
    case 'new-project':
      openProjectModal();
      break;
    case 'edit-project':
      openProjectModal({ projectId: id });
      break;
    case 'delete-project':
      deleteProject(id);
      break;
    case 'set-project-status':
      setProjectStatus(id, actionEl.dataset.status);
      break;
    case 'set-vault-filter':
      ui.vaultFilter = actionEl.dataset.filter;
      renderCurrentSection();
      break;
    case 'clear-vault-filters':
      ui.vaultFilter = 'all';
      ui.vaultSearch = '';
      ui.vaultCategory = 'all';
      renderCurrentSection();
      break;
    case 'set-radar-filter':
      ui.radarFilter = actionEl.dataset.filter;
      renderCurrentSection();
      break;
    case 'edit-archive':
      if (actionEl.dataset.kind === 'project') openProjectModal({ projectId: id });
      else openVaultModal({ itemId: id });
      break;
    case 'delete-archive':
      if (actionEl.dataset.kind === 'project') deleteProject(id);
      else deleteVaultItem(id);
      break;
    case 'set-archive-type':
      ui.archiveType = actionEl.dataset.type;
      renderCurrentSection();
      break;
    case 'clear-archive-filters':
      ui.archiveType = 'all';
      ui.archiveSearch = '';
      renderCurrentSection();
      break;
    case 'calc-key':
      flashCalcKey(actionEl.dataset.key);
      pressCalcKey(actionEl.dataset.key);
      break;
    case 'pw-generate':
      if (generatePassword()) {
        updatePasswordUI();
        toast('Contraseña generada', 'Se creó una nueva contraseña con los ajustes seleccionados.', 'success', 2200);
      }
      break;
    case 'pw-copy':
      copyToClipboard(pwState.value).then((ok) => {
        if (ok) toast('Contraseña copiada', 'Lista para pegar donde la necesites.', 'success', 2400);
        else toast('No se pudo copiar', 'Selecciona la contraseña y cópiala manualmente con Ctrl+C.', 'error');
      });
      break;
    case 'rng-generate':
      if (generateRandomNumbers(false)) {
        updateRngUI();
        const total = rngState.results.length;
        toast('Números generados', `${total} ${total === 1 ? 'número' : 'números'} ${rngState.rangeText}${rngState.unique ? ' sin repetir' : ''}.`, 'success', 2300);
      }
      break;
    case 'rng-copy':
      copyToClipboard(rngState.results.join(', ')).then((ok) => {
        if (ok) toast('Resultados copiados', 'Los números están en tu portapapeles.', 'success', 2400);
        else toast('No se pudo copiar', 'Selecciona los números y cópialos manualmente.', 'error');
      });
      break;
    case 'export-data':
      exportData();
      break;
    case 'import-data':
      $('#importFile').click();
      break;
    case 'remove-samples':
      removeSampleData();
      break;
    case 'reset-app':
      resetApplication();
      break;
    case 'save-operator':
      saveOperatorName();
      break;
    default:
      break;
  }
}

function handleGlobalKeydown(event) {
  const key = event.key;
  const lower = key.length === 1 ? key.toLowerCase() : key;

  // Ctrl/Cmd + K: abrir o enfocar la búsqueda global
  if ((event.ctrlKey || event.metaKey) && lower === 'k') {
    event.preventDefault();
    if (!isPaletteOpen() && !$('#modalRoot').firstElementChild) openPalette();
    else if (isPaletteOpen()) { const input = $('#paletteInput'); if (input) input.focus(); }
    return;
  }

  // Navegación dentro de la paleta de búsqueda
  if (isPaletteOpen()) {
    const total = paletteState.flat.length;
    if (key === 'Escape') { event.preventDefault(); closePalette(); return; }
    if (key === 'ArrowDown' && total > 0) {
      event.preventDefault();
      paletteState.selectedIndex = (paletteState.selectedIndex + 1) % total;
      updatePaletteSelection();
      return;
    }
    if (key === 'ArrowUp' && total > 0) {
      event.preventDefault();
      paletteState.selectedIndex = (paletteState.selectedIndex - 1 + total) % total;
      updatePaletteSelection();
      return;
    }
    if (key === 'Enter') {
      event.preventDefault();
      if (total > 0) activatePaletteItem(paletteState.selectedIndex);
      return;
    }
    if (key === 'Tab') {
      event.preventDefault();
      const input = $('#paletteInput');
      if (input) input.focus();
      return;
    }
    return;
  }

  // Escape: cerrar modal o sidebar
  if (key === 'Escape') {
    if ($('#modalRoot').firstElementChild) { event.preventDefault(); closeModal(); return; }
    if ($('#sidebar').classList.contains('is-open')) { event.preventDefault(); closeSidebar(); return; }
  }

  // Calculadora con el teclado (solo actúa si la Terminal está visible)
  handleCalculatorKeyboard(event);
}

function init() {
  state = loadState();

  // Atajo visible según la plataforma
  const kbd = $('#searchKbd');
  if (kbd) kbd.textContent = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent) ? '⌘ K' : 'Ctrl K';

  applyAppearance();
  updateTopbarDate();

  // Enrutado por hash (permite atrás/adelante y recargar en la misma sección)
  window.addEventListener('hashchange', handleRouteChange);
  if (!/^#\/[a-z]+/.test(window.location.hash)) {
    try { window.history.replaceState(null, '', '#/dashboard'); } catch (error) { window.location.hash = '#/dashboard'; }
  }
  handleRouteChange();

  // Barra lateral en móvil
  $('#menuBtn').addEventListener('click', toggleSidebar);
  $('#sidebarOverlay').addEventListener('click', closeSidebar);
  $('#nav').addEventListener('click', (event) => {
    if (event.target.closest('.nav-item')) closeSidebar();
  });

  // Enlace "Saltar al contenido": mueve el foco sin tocar el hash de la ruta
  const skipLink = document.querySelector('.skip-link');
  if (skipLink) {
    skipLink.addEventListener('click', (event) => {
      event.preventDefault();
      const main = $('#main');
      if (!main) return;
      main.focus({ preventScroll: true });
      main.scrollIntoView({ block: 'start' });
    });
  }

  // Búsqueda global
  $('#searchTrigger').addEventListener('click', openPalette);

  // Acciones y teclado (delegación de eventos)
  document.addEventListener('click', handleDocumentClick);
  document.addEventListener('keydown', handleGlobalKeydown);

  // Importación de copias de seguridad
  $('#importFile').addEventListener('change', (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (file) handleImportFile(file);
  });

  // Reloj: actualiza la terminal (si está visible) y la fecha de la topbar
  setInterval(() => {
    if ($('#clockTime')) updateClock();
    updateTopbarDate();
  }, 1000);

  // Aviso inicial si LocalStorage no estaba disponible
  if (bootNotice) {
    setTimeout(() => toast(bootNotice.title, bootNotice.message, bootNotice.type, 7000), 500);
  }
}

init();
