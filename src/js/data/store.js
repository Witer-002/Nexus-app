/* ============================================================
   Persistencia y modelo de datos de NEXUS 2.0
   - Una única clave en LocalStorage: nexus.os.v2
   - Validación/normalización de datos propios y de copias JSON
   - Migración desde NEXUS 1.x (nexus.os.v1)
   - Escritura con reversión si LocalStorage falla
   ============================================================ */
(function (Nexus) {
  'use strict';

  const { deepClone, nowIso, daysAgo, hoursAgo, normalizeUrl, normalizeText, parseTags, uid, clamp, truncate } = Nexus.utils;

  /* ---------- Catálogos del modelo ---------- */
  const LIBRARY_TYPES = {
    snippet: { id: 'snippet', label: 'Fragmento', plural: 'Fragmentos', one: 'fragmento', icon: 'code-2', rgb: '96,165,250', color: '#60A5FA', titleLabel: 'Título', descPlaceholder: '¿Para qué sirve este código?' },
    command: { id: 'command', label: 'Comando', plural: 'Comandos', one: 'comando', icon: 'square-terminal', rgb: '52,211,153', color: '#34D399', titleLabel: 'Nombre del comando', descPlaceholder: '¿Qué hace y cuándo lo usas?' },
    note: { id: 'note', label: 'Apunte', plural: 'Apuntes', one: 'apunte', icon: 'notebook-pen', rgb: '251,191,36', color: '#FBBF24', titleLabel: 'Título', descPlaceholder: 'Breve resumen del apunte' },
    prompt: { id: 'prompt', label: 'Prompt', plural: 'Prompts', one: 'prompt', icon: 'message-square-text', rgb: '167,139,250', color: '#A78BFA', titleLabel: 'Título', descPlaceholder: '¿Qué problema resuelve este prompt?' },
    resource: { id: 'resource', label: 'Recurso', plural: 'Recursos', one: 'recurso', icon: 'link-2', rgb: '56,189,248', color: '#38BDF8', titleLabel: 'Título', descPlaceholder: '¿Por qué merece la pena guardarlo?' },
  };
  const LIBRARY_TYPE_ORDER = ['snippet', 'command', 'note', 'prompt', 'resource'];

  const PROJECT_STATUS = {
    pendiente: { id: 'pendiente', label: 'Pendiente', icon: 'circle-dashed', rgb: '148,163,184', color: '#94A3B8', defaultProgress: 0, order: 0 },
    'en-progreso': { id: 'en-progreso', label: 'En progreso', icon: 'circle-play', rgb: '66,191,255', color: '#42BFFF', defaultProgress: 50, order: 1 },
    pausado: { id: 'pausado', label: 'Pausado', icon: 'circle-pause', rgb: '251,191,36', color: '#FBBF24', defaultProgress: null, order: 2 },
    completado: { id: 'completado', label: 'Completado', icon: 'circle-check', rgb: '52,211,153', color: '#34D399', defaultProgress: 100, order: 3 },
  };
  const PROJECT_STATUS_ORDER = ['pendiente', 'en-progreso', 'pausado', 'completado'];

  const PRIORITIES = {
    baja: { id: 'baja', label: 'Baja', rgb: '100,116,139', color: '#94A3B8', order: 0 },
    media: { id: 'media', label: 'Media', rgb: '251,191,36', color: '#FBBF24', order: 1 },
    alta: { id: 'alta', label: 'Alta', rgb: '251,113,133', color: '#FB7185', order: 2 },
  };
  const PRIORITY_ORDER = ['baja', 'media', 'alta'];

  const DEFAULT_QUICK_ACTIONS = ['new:note', 'tool:json', 'tool:calculator', 'tool:password', 'new:snippet', 'new:project'];
  const DEFAULT_FAVORITE_TOOLS = ['json', 'regex', 'calculator', 'linux'];
  const START_SECTIONS = ['dashboard', 'toolbox', 'biblioteca', 'proyectos'];
  const QUICK_ACTION_PATTERN = /^(new:(note|snippet|command|prompt|resource|project)|tool:[a-z0-9-]+)$/;

  const DEFAULT_SETTINGS = {
    accent: 'azul',
    animations: true,
    density: 'comoda',
    operator: 'Operador',
    startSection: 'dashboard',
    quickActions: DEFAULT_QUICK_ACTIONS.slice(),
    favoriteTools: DEFAULT_FAVORITE_TOOLS.slice(),
    linuxFavorites: [],
  };

  /* ---------- Normalizadores ---------- */
  const text = (value, max = 500) => String(value ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);
  const singleLine = (value, max = 160) => text(value, max).replace(/\s*\n+\s*/g, ' ');
  const toIso = (value, fallback = nowIso()) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? fallback : date.toISOString();
  };
  const normalizeSettings = (raw) => {
    const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const quick = Array.isArray(source.quickActions)
      ? Array.from(new Set(source.quickActions.filter((id) => typeof id === 'string' && QUICK_ACTION_PATTERN.test(id)))).slice(0, 6)
      : [];
    const favoriteTools = Array.isArray(source.favoriteTools)
      ? Array.from(new Set(source.favoriteTools.filter((id) => typeof id === 'string' && /^[a-z0-9-]{1,40}$/.test(id)))).slice(0, 20)
      : DEFAULT_FAVORITE_TOOLS.slice();
    return {
      accent: source.accent === 'violeta' ? 'violeta' : 'azul',
      animations: source.animations !== false,
      density: source.density === 'compacta' ? 'compacta' : 'comoda',
      operator: singleLine(source.operator, 40) || 'Operador',
      startSection: START_SECTIONS.includes(source.startSection) ? source.startSection : 'dashboard',
      quickActions: quick.length ? quick : DEFAULT_QUICK_ACTIONS.slice(),
      favoriteTools,
      linuxFavorites: Array.isArray(source.linuxFavorites)
        ? Array.from(new Set(source.linuxFavorites.filter((id) => typeof id === 'string' && /^[a-z0-9-]{1,60}$/.test(id)))).slice(0, 120)
        : [],
    };
  };

  function sanitizeLibraryEntry(entry, forcedType) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
    const type = forcedType || entry.type;
    const meta = LIBRARY_TYPES[type];
    if (!meta) return null;

    const title = singleLine(entry.title, 140);
    if (!title) return null;

    const record = {
      id: typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim().slice(0, 80) : uid(),
      type,
      title,
      description: text(entry.description, 1600),
      category: singleLine(entry.category, 48),
      tags: parseTags(entry.tags),
      favorite: entry.favorite === true,
      isSample: entry.isSample === true,
      createdAt: toIso(entry.createdAt, nowIso()),
      updatedAt: toIso(entry.updatedAt || entry.createdAt, nowIso()),
    };

    if (type === 'snippet') {
      record.code = String(entry.code ?? '').replace(/\r\n/g, '\n').replace(/\s+$/, '').slice(0, 30000);
      if (!record.code.trim()) return null;
      record.language = singleLine(entry.language, 28).toLowerCase() || 'texto';
    } else if (type === 'command') {
      record.command = singleLine(entry.command, 600);
      if (!record.command) return null;
    } else if (type === 'note' || type === 'prompt') {
      record.content = text(entry.content, 30000);
      if (!record.content) return null;
      if (type === 'prompt') record.tool = singleLine(entry.tool, 48);
    } else if (type === 'resource') {
      record.url = normalizeUrl(entry.url);
      if (!record.url) return null;
    }
    return record;
  }

  function sanitizeHistoryEntry(entry) {
    if (!entry || typeof entry !== 'object') return null;
    const label = singleLine(entry.label, 180);
    if (!label) return null;
    return { id: typeof entry.id === 'string' && entry.id ? entry.id.slice(0, 80) : uid(), type: singleLine(entry.type, 24) || 'evento', label, at: toIso(entry.at, nowIso()) };
  }

  function sanitizeProject(entry) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
    const name = singleLine(entry.name, 120);
    if (!name) return null;
    const status = PROJECT_STATUS[entry.status] ? entry.status : 'pendiente';
    const priority = PRIORITIES[entry.priority] ? entry.priority : 'media';
    const createdAt = toIso(entry.createdAt, nowIso());
    let progress = Number.isFinite(Number(entry.progress)) ? clamp(Math.round(Number(entry.progress)), 0, 100) : null;
    if (status === 'completado') progress = 100;
    else if (status === 'pendiente') progress = 0;
    else if (progress === null) progress = PROJECT_STATUS[status].defaultProgress ?? 0;
    const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(String(entry.dueDate || '')) && !Number.isNaN(new Date(entry.dueDate + 'T00:00:00').getTime()) ? entry.dueDate : '';
    const seenChecklistIds = new Set();
    const checklist = Array.isArray(entry.checklist) ? entry.checklist.map((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
      const stepText = singleLine(item.text, 200);
      if (!stepText) return null;
      let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 80) : uid();
      while (seenChecklistIds.has(id)) id = uid();
      seenChecklistIds.add(id);
      const done = item.done === true;
      return {
        id,
        text: stepText,
        done,
        createdAt: toIso(item.createdAt, nowIso()),
        doneAt: done ? toIso(item.doneAt || item.completedAt, nowIso()) : '',
      };
    }).filter(Boolean).slice(0, 60) : [];
    const notes = Array.isArray(entry.notes) ? entry.notes.map((note) => {
      if (!note || typeof note !== 'object') return null;
      const noteText = text(note.text, 1200);
      if (!noteText) return null;
      return { id: typeof note.id === 'string' && note.id ? note.id.slice(0, 80) : uid(), text: noteText, createdAt: toIso(note.createdAt, nowIso()) };
    }).filter(Boolean).slice(0, 60) : [];
    let history = Array.isArray(entry.history) ? entry.history.map(sanitizeHistoryEntry).filter(Boolean).slice(-80) : [];
    if (!history.length) history = [{ id: uid(), type: 'created', label: 'Proyecto creado', at: createdAt }];
    return {
      id: typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim().slice(0, 80) : uid(),
      name,
      description: text(entry.description, 2500),
      status,
      priority,
      progress,
      dueDate,
      createdAt,
      updatedAt: toIso(entry.updatedAt || entry.createdAt, nowIso()),
      isSample: entry.isSample === true,
      checklist,
      notes,
      history,
    };
  }

  function sanitizeActivityEntry(entry) {
    if (!entry || typeof entry !== 'object') return null;
    const label = singleLine(entry.text, 180);
    if (!label) return null;
    const kinds = ['library', 'project', 'tool', 'system'];
    return {
      id: typeof entry.id === 'string' && entry.id ? entry.id.slice(0, 80) : uid(),
      kind: kinds.includes(entry.kind) ? entry.kind : 'system',
      text: label,
      section: ['dashboard', 'toolbox', 'biblioteca', 'proyectos', 'configuracion'].includes(entry.section) ? entry.section : 'dashboard',
      isSample: entry.isSample === true,
      at: toIso(entry.at, nowIso()),
    };
  }

  /**
   * Convierte datos de NEXUS 1.x (items + projects) al modelo 2.0.
   * Formato 1.x:
   *   - items: type 'note' | 'link' | 'idea'; el texto vive en `content`
   *     (en los enlaces, `content` es la descripción del recurso).
   *   - projects: status 'pendiente' | 'progreso' | 'completado'.
   *   - activity: { message, timestamp, kind: 'note' | 'link' | 'idea' | 'project' | 'system' }.
   * No se descarta ningún registro válido: los tipos desconocidos se
   * conservan como apuntes y los estados se traducen al modelo 2.0.
   */
  function migrateLegacy(raw) {
    const seenIds = new Set();
    const legacyId = (value) => {
      let id = typeof value === 'string' && value.trim() ? value.trim().slice(0, 80) : uid();
      while (seenIds.has(id)) id = uid();
      seenIds.add(id);
      return id;
    };
    let skipped = 0;
    const library = [];
    const rawItems = Array.isArray(raw.items) ? raw.items : [];
    rawItems.forEach((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) { skipped += 1; return; }
      const title = item.title;
      const content = item.content || '';
      const description = item.description || '';
      const base = {
        id: legacyId(item.id), title, category: item.category || '',
        tags: item.tags || [], favorite: item.favorite === true, isSample: item.isSample === true,
        createdAt: item.createdAt, updatedAt: item.updatedAt || item.createdAt,
      };
      let converted = null;
      if (item.type === 'link') {
        // En NEXUS 1.x los enlaces guardaban su descripción en `content`
        converted = sanitizeLibraryEntry({ ...base, type: 'resource', url: item.url, description: description || content });
      }
      if (!converted) {
        // 'note', 'idea', enlaces con URL no válida y tipos desconocidos se conservan como apuntes
        const legacyBody = String(content || description || title || '').trim();
        converted = sanitizeLibraryEntry({
          ...base, type: 'note', content: legacyBody || title,
          description: description && description !== content ? description : '',
        });
      }
      if (converted) library.push(converted);
      else skipped += 1;
    });

    const mapStatus = (status) => {
      const value = String(status || '').toLowerCase().trim();
      if (value === 'progreso' || value === 'en progreso' || value === 'en-progreso' || value === 'en_progreso') return 'en-progreso';
      if (value === 'completado' || value === 'completada') return 'completado';
      if (value === 'pausado' || value === 'pausada') return 'pausado';
      if (value === 'pendiente') return 'pendiente';
      return PROJECT_STATUS[status] ? status : 'pendiente';
    };
    const projects = [];
    const rawProjects = Array.isArray(raw.projects) ? raw.projects : [];
    rawProjects.forEach((p) => {
      if (!p || typeof p !== 'object' || Array.isArray(p)) { skipped += 1; return; }
      const createdAt = p.createdAt;
      const hasHistory = Array.isArray(p.history) && p.history.length > 0;
      const converted = sanitizeProject({
        id: legacyId(p.id), name: p.name || p.title, description: p.description || p.content || '',
        status: mapStatus(p.status), priority: p.priority || 'media', progress: p.progress,
        createdAt, updatedAt: p.updatedAt || createdAt, dueDate: p.dueDate || '', notes: p.notes || [],
        checklist: p.checklist || [],
        isSample: p.isSample === true,
        history: hasHistory ? p.history : [{ id: uid(), type: 'created', label: 'Proyecto creado', at: createdAt }],
      });
      if (converted) projects.push(converted);
      else skipped += 1;
    });

    const kindMap = { note: 'library', link: 'library', idea: 'library', project: 'project', tool: 'tool', system: 'system', library: 'library' };
    const sectionFor = (kind) => (kind === 'project' ? 'proyectos' : kind === 'tool' ? 'toolbox' : kind === 'system' ? 'dashboard' : 'biblioteca');
    const activity = [];
    const rawActivity = Array.isArray(raw.activity) ? raw.activity : [];
    rawActivity.forEach((entry) => {
      if (!entry || typeof entry !== 'object') { skipped += 1; return; }
      const legacyKind = entry.kind;
      const kind = kindMap[legacyKind] || (['library', 'project', 'tool', 'system'].includes(legacyKind) ? legacyKind : 'system');
      const converted = sanitizeActivityEntry({
        id: legacyId(entry.id), text: entry.message || entry.text, kind,
        section: entry.section || sectionFor(legacyKind),
        isSample: entry.isSample === true,
        at: entry.at || entry.createdAt || entry.timestamp,
      });
      if (converted) activity.push(converted);
      else skipped += 1;
    });
    activity.sort((a, b) => new Date(b.at) - new Date(a.at));
    return { library, projects, activity: activity.slice(0, 80), skipped };
  }

  /**
   * Valida y normaliza un estado o copia de seguridad.
   * Acepta: estado 2.0, envoltorio {app:'NEXUS', data} y copias de NEXUS 1.x.
   */
  function sanitizeState(raw, { forImport = false } = {}) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('El archivo no contiene una estructura de datos válida.');
    }
    let source = raw;
    let legacy = false;

    if ('data' in source && !('library' in source) && !('items' in source) && !('projects' in source)) {
      if (source.app && source.app !== 'NEXUS') throw new Error('El archivo no es una copia de seguridad de NEXUS.');
      source = source.data;
      if (!source || typeof source !== 'object' || Array.isArray(source)) throw new Error('La copia de seguridad no contiene datos válidos.');
    }
    if (!source || typeof source !== 'object' || Array.isArray(source)) {
      throw new Error('El archivo no contiene una estructura de datos válida.');
    }

    // NEXUS 1.x guardaba los elementos en `items` (sin `library`) y también
    // incluía `projects`, por lo que la detección no puede depender de que
    // falte `projects`. Sin `library` ni `schemaVersion`, la presencia de
    // `items` o `projects` identifica una estructura 1.x.
    const hasV2Shape = 'library' in source || 'schemaVersion' in source;
    legacy = !hasV2Shape && ('items' in source || 'projects' in source);

    if (!legacy && !Array.isArray(source.library) && !Array.isArray(source.projects)) {
      throw new Error('No se han encontrado elementos ni proyectos en los datos.');
    }
    if (legacy) {
      const migrated = migrateLegacy(source);
      if (forImport) {
        migrated.library.forEach((item) => { item.isSample = false; });
        migrated.projects.forEach((project) => { project.isSample = false; });
        migrated.activity.forEach((entry) => { entry.isSample = false; });
      }
      return {
        data: { schemaVersion: 2, settings: normalizeSettings(source.settings), library: migrated.library, projects: migrated.projects, activity: migrated.activity, toolUsage: {} },
        skipped: migrated.skipped,
        legacy: true,
      };
    }

    let skipped = 0;
    const rawLibrary = Array.isArray(source.library) ? source.library : [];
    const rawProjects = Array.isArray(source.projects) ? source.projects : [];
    const seenIds = new Set();
    const ensureId = (record) => {
      if (!record) return null;
      while (seenIds.has(record.id)) record.id = uid();
      seenIds.add(record.id);
      return record;
    };
    const library = rawLibrary.map((entry) => ensureId(sanitizeLibraryEntry(entry))).filter((entry) => {
      if (!entry) { skipped += 1; return false; }
      return true;
    });
    if (forImport) library.forEach((item) => { item.isSample = false; });

    const projects = rawProjects.map((entry) => {
      const project = sanitizeProject(entry);
      if (!project) { skipped += 1; return null; }
      return ensureId(project);
    }).filter((project) => {
      if (!project) return false;
      if (forImport) project.isSample = false;
      return true;
    });

    if (!legacy && (rawLibrary.length + rawProjects.length > 0) && (library.length + projects.length === 0)) {
      throw new Error('Los datos no contienen ningún registro válido que se pueda importar.');
    }

    const activity = (Array.isArray(source.activity) ? source.activity : []).map(sanitizeActivityEntry).filter(Boolean).slice(0, 80);
    if (forImport) activity.forEach((entry) => { entry.isSample = false; });

    const toolUsage = {};
    if (source.toolUsage && typeof source.toolUsage === 'object' && !Array.isArray(source.toolUsage)) {
      Object.entries(source.toolUsage).forEach(([key, value]) => {
        if (/^[a-z0-9-]{1,40}$/.test(key) && Number.isFinite(Number(value)) && Number(value) > 0) toolUsage[key] = Math.min(999999, Math.floor(Number(value)));
      });
    }

    return {
      data: { schemaVersion: 2, settings: normalizeSettings(source.settings), library, projects, activity, toolUsage },
      skipped,
      legacy: false,
    };
  }

  /* ---------- Datos de ejemplo (eliminables) ---------- */
  function createSeedState() {
    const library = [
      {
        id: uid(), type: 'snippet', title: 'Debounce en JavaScript', language: 'javascript',
        description: 'Retrasa la ejecución de una función hasta que dejan de producirse llamadas. Ideal para buscadores y eventos de scroll.',
        category: 'JavaScript', tags: ['utilidades', 'dom', 'rendimiento'], favorite: true, isSample: true,
        code: "function debounce(fn, wait = 200) {\n  let timer;\n  return function debounced(...args) {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn.apply(this, args), wait);\n  };\n}\n\nconst onSearch = debounce((query) => {\n  console.log('Buscar:', query);\n}, 300);",
        createdAt: daysAgo(1, 18), updatedAt: daysAgo(1, 18),
      },
      {
        id: uid(), type: 'snippet', title: 'Petición fetch con timeout', language: 'javascript',
        description: 'Corta una petición que tarda demasiado usando AbortController.',
        category: 'Red', tags: ['fetch', 'async'], favorite: false, isSample: true,
        code: "async function fetchWithTimeout(url, ms = 8000) {\n  const controller = new AbortController();\n  const timer = setTimeout(() => controller.abort(), ms);\n  try {\n    const response = await fetch(url, { signal: controller.signal });\n    if (!response.ok) throw new Error(`HTTP ${response.status}`);\n    return await response.json();\n  } finally {\n    clearTimeout(timer);\n  }\n}",
        createdAt: daysAgo(3, 12), updatedAt: daysAgo(3, 12),
      },
      {
        id: uid(), type: 'command', title: 'Buscar archivos por nombre', command: 'find . -type f -iname "*.log" -mtime -7',
        description: 'Localiza archivos .log modificados durante los últimos 7 días a partir del directorio actual.',
        category: 'Archivos y directorios', tags: ['find', 'archivos'], favorite: true, isSample: true,
        createdAt: daysAgo(2, 9), updatedAt: daysAgo(2, 9),
      },
      {
        id: uid(), type: 'command', title: 'Ver puertos en escucha (Windows)', command: 'netstat -ano | findstr LISTENING',
        description: 'Lista los puertos locales en escucha junto al PID del proceso que los ocupa.',
        category: 'Redes', tags: ['redes', 'windows'], favorite: false, isSample: true,
        createdAt: daysAgo(4, 17), updatedAt: daysAgo(4, 17),
      },
      {
        id: uid(), type: 'command', title: 'Seguir los logs de un servicio', command: 'journalctl -u nginx -f',
        description: 'Muestra en tiempo real los registros del servicio nginx en sistemas con systemd.',
        category: 'Servicios', tags: ['logs', 'systemd', 'linux'], favorite: false, isSample: true,
        createdAt: daysAgo(5, 11), updatedAt: daysAgo(5, 11),
      },
      {
        id: uid(), type: 'note', title: 'Checklist de despliegue web', category: 'DevOps',
        description: 'Pasos mínimos antes de publicar cualquier proyecto en producción.',
        tags: ['deploy', 'checklist'], favorite: true, isSample: true,
        content: "## Antes de publicar\n\n- [ ] Ejecutar la suite de pruebas y revisar la consola\n- [ ] Revisar variables de entorno y secretos\n- [ ] Comprobar el build de producción\n- [ ] Verificar cabeceras de caché y compresión\n- [ ] Probar la copia de seguridad y la restauración\n\n> Si un paso falla, no se publica: se corrige primero.\n\n### Comprobación rápida\n\n```bash\nnpm run build && npm test\n```\n\nMás detalles en la [guía de despliegue](https://developer.mozilla.org/es/docs/Learn).",
        createdAt: daysAgo(1, 8), updatedAt: daysAgo(1, 8),
      },
      {
        id: uid(), type: 'note', title: 'Git: deshacer cambios sin perder trabajo', category: 'Git',
        description: 'Tres situaciones habituales y el comando adecuado para cada una.',
        tags: ['git', 'comandos'], favorite: false, isSample: true,
        content: "### 1. Descartar cambios de un archivo\n\n```bash\ngit restore archivo.js\n```\n\n### 2. Quitar del staging sin borrar cambios\n\n```bash\ngit restore --staged archivo.js\n```\n\n### 3. Deshacer el último commit conservando los cambios\n\n```bash\ngit reset --soft HEAD~1\n```\n\n**Regla de oro:** antes de reescribir historial compartido, crea una rama de respaldo.",
        createdAt: daysAgo(3, 19), updatedAt: daysAgo(3, 19),
      },
      {
        id: uid(), type: 'note', title: 'Ideas para automatizar el flujo de trabajo', category: 'Productividad',
        description: 'Pequeñas automatizaciones que ahorran tiempo cada semana.',
        tags: ['automatización', 'ideas'], favorite: false, isSample: true,
        content: "## Candidatos\n\n1. Script que renombre y archive capturas de pantalla por fecha.\n2. Plantilla de notas para reuniones con secciones fijas.\n3. Copia de seguridad semanal del proyecto activo.\n4. Alias para los comandos de Git que más repito.\n\n**Siguiente paso:** elegir una idea y dedicarle 30 minutos.",
        createdAt: daysAgo(6, 10), updatedAt: daysAgo(6, 10),
      },
      {
        id: uid(), type: 'prompt', title: 'Revisión de código senior', category: 'Desarrollo', tool: 'Claude / ChatGPT',
        description: 'Obtén una revisión estructurada con prioridades claras y ejemplos de mejora.',
        tags: ['código', 'revisión'], favorite: true, isSample: true,
        content: "Actúa como un ingeniero de software senior especializado en {{lenguaje}}.\n\nRevisa el siguiente código y devuelve la respuesta con esta estructura:\n1. Resumen en dos frases.\n2. Problemas de corrección (si los hay), ordenados por gravedad.\n3. Oportunidades de legibilidad y rendimiento.\n4. Riesgos de seguridad.\n5. Versión refactorizada con comentarios breves.\n\nContexto: {{qué hace el código y dónde se ejecuta}}\n\n```\n{{pega aquí el código}}\n```",
        createdAt: daysAgo(2, 16), updatedAt: daysAgo(2, 16),
      },
      {
        id: uid(), type: 'prompt', title: 'Resumen ejecutivo de documentación', category: 'Análisis', tool: 'Gemini',
        description: 'Convierte un documento largo en decisiones y puntos clave.',
        tags: ['resumen', 'productividad'], favorite: false, isSample: true,
        content: "Resume el siguiente documento para alguien que debe tomar una decisión en menos de cinco minutos.\n\nIncluye:\n- Objetivo principal en una frase.\n- Cinco puntos clave con su implicación práctica.\n- Riesgos o supuestos que conviene verificar.\n- Próximos pasos recomendados.\n\nDocumento:\n{{texto}}",
        createdAt: daysAgo(5, 13), updatedAt: daysAgo(5, 13),
      },
      {
        id: uid(), type: 'resource', title: 'MDN Web Docs', url: 'https://developer.mozilla.org/es/', category: 'Desarrollo web',
        description: 'La referencia esencial de HTML, CSS y JavaScript, con guías en español.',
        tags: ['documentación', 'frontend'], favorite: true, isSample: true,
        createdAt: daysAgo(4, 10), updatedAt: daysAgo(4, 10),
      },
      {
        id: uid(), type: 'resource', title: 'Aprender Rust', url: 'https://www.rust-lang.org/learn', category: 'Rust',
        description: 'Libro oficial, ejercicios y documentación para empezar con Rust.',
        tags: ['rust', 'aprendizaje'], favorite: false, isSample: true,
        createdAt: daysAgo(6, 9), updatedAt: daysAgo(6, 9),
      },
      {
        id: uid(), type: 'resource', title: 'Referencia de Git', url: 'https://git-scm.com/docs', category: 'Git',
        description: 'Manual oficial de todos los comandos de Git.',
        tags: ['git', 'referencia'], favorite: false, isSample: true,
        createdAt: daysAgo(7, 12), updatedAt: daysAgo(7, 12),
      },
      {
        id: uid(), type: 'resource', title: 'Iconos de Lucide', url: 'https://lucide.dev/icons/', category: 'Diseño',
        description: 'Catálogo completo de iconos para interfaces, con búsqueda por nombre.',
        tags: ['iconos', 'diseño'], favorite: false, isSample: true,
        createdAt: daysAgo(7, 16), updatedAt: daysAgo(7, 16),
      },
    ];

    const dueIn = (days) => {
      const d = new Date();
      d.setDate(d.getDate() + days);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const hist = (type, label, at) => ({ id: uid(), type, label, at });
    const note = (textValue, at) => ({ id: uid(), text: textValue, createdAt: at });
    const step = (textValue, done, createdAt, doneAt = createdAt) => ({ id: uid(), text: textValue, done: Boolean(done), createdAt, doneAt: done ? doneAt : '' });

    const projects = [
      {
        id: uid(), name: 'Rediseño de mi portafolio personal', status: 'en-progreso', priority: 'alta', progress: 65, dueDate: dueIn(12),
        description: 'Nueva identidad visual, estudios de caso más breves y una carga inicial mucho más rápida.',
        createdAt: daysAgo(6, 10), updatedAt: daysAgo(0, 9), isSample: true,
        checklist: [
          step('Definir la paleta y la tipografía', true, daysAgo(6, 11), daysAgo(4, 12)),
          step('Rediseñar la página de inicio', true, daysAgo(5, 10), daysAgo(2, 17)),
          step('Reescribir dos estudios de caso', false, daysAgo(3, 10)),
          step('Optimizar la carga de imágenes', false, daysAgo(2, 10)),
        ],
        notes: [
          note('Definir la paleta y la tipografía antes de tocar los componentes.', daysAgo(3, 17)),
          note('La página de proyectos debe cargar en menos de un segundo.', hoursAgo(5)),
        ],
        history: [hist('created', 'Proyecto creado', daysAgo(6, 10)), hist('status', 'Estado cambiado a En progreso', daysAgo(4, 11)), hist('progress', 'Progreso actualizado al 65 %', daysAgo(1, 18))],
      },
      {
        id: uid(), name: 'Automatizar copias de seguridad', status: 'pendiente', priority: 'media', progress: 0, dueDate: dueIn(20),
        description: 'Script semanal que archive la carpeta de proyectos y verifique que la copia se puede restaurar.',
        createdAt: daysAgo(2, 12), updatedAt: daysAgo(2, 12), isSample: true,
        checklist: [
          step('Elegir la carpeta de destino', false, daysAgo(2, 12)),
          step('Escribir el script de copia semanal', false, daysAgo(2, 12)),
          step('Probar la restauración de una copia', false, daysAgo(2, 12)),
        ],
        notes: [note('Probar primero con una carpeta de prueba y registrar el resultado.', daysAgo(2, 12))],
        history: [hist('created', 'Proyecto creado', daysAgo(2, 12))],
      },
      {
        id: uid(), name: 'Curso de Rust: fundamentos', status: 'en-progreso', priority: 'media', progress: 40, dueDate: dueIn(30),
        description: 'Completar el libro oficial, el capítulo de ownership y dos ejercicios prácticos por semana.',
        createdAt: daysAgo(8, 18), updatedAt: daysAgo(1, 20), isSample: true,
        checklist: [
          step('Leer los capítulos 1–6 del libro oficial', true, daysAgo(8, 19), daysAgo(5, 20)),
          step('Completar los ejercicios de ownership', true, daysAgo(6, 18), daysAgo(2, 19)),
          step('Repasar lifetimes y borrowing', false, daysAgo(4, 18)),
          step('Hacer el proyecto del capítulo 12', false, daysAgo(2, 18)),
        ],
        notes: [note('Repasar lifetimes antes de empezar el proyecto del capítulo 12.', daysAgo(1, 20))],
        history: [hist('created', 'Proyecto creado', daysAgo(8, 18)), hist('status', 'Estado cambiado a En progreso', daysAgo(7, 9)), hist('progress', 'Progreso actualizado al 40 %', daysAgo(1, 20))],
      },
      {
        id: uid(), name: 'Migrar el blog a Markdown', status: 'pausado', priority: 'baja', progress: 30, dueDate: dueIn(45),
        description: 'Exportar las entradas antiguas, limpiar enlaces rotos y unificar el formato de las imágenes.',
        createdAt: daysAgo(12, 11), updatedAt: daysAgo(4, 13), isSample: true,
        checklist: [
          step('Exportar las entradas antiguas', true, daysAgo(12, 12), daysAgo(8, 13)),
          step('Limpiar enlaces rotos', false, daysAgo(10, 12)),
          step('Unificar el formato de las imágenes', false, daysAgo(9, 12)),
        ],
        notes: [],
        history: [hist('created', 'Proyecto creado', daysAgo(12, 11)), hist('status', 'Estado cambiado a Pausado', daysAgo(4, 13))],
      },
      {
        id: uid(), name: 'Configurar el entorno de desarrollo', status: 'completado', priority: 'alta', progress: 100, dueDate: dueIn(-2),
        description: 'Editor, terminal, Git y extensiones listos para empezar a trabajar sin fricción.',
        createdAt: daysAgo(14, 9), updatedAt: daysAgo(2, 15), isSample: true,
        checklist: [
          step('Instalar el editor y las extensiones', true, daysAgo(14, 10), daysAgo(13, 12)),
          step('Configurar Git y las claves SSH', true, daysAgo(13, 10), daysAgo(12, 12)),
          step('Preparar la terminal', true, daysAgo(12, 10), daysAgo(11, 12)),
          step('Documentar la configuración inicial', true, daysAgo(4, 10), daysAgo(2, 15)),
        ],
        notes: [note('Todo documentado en la nota de configuración inicial.', daysAgo(2, 15))],
        history: [hist('created', 'Proyecto creado', daysAgo(14, 9)), hist('status', 'Estado cambiado a En progreso', daysAgo(10, 9)), hist('status', 'Estado cambiado a Completado', daysAgo(2, 15))],
      },
    ];

    const activity = [
      { id: uid(), kind: 'project', text: 'Actualizaste el progreso de «Rediseño de mi portafolio personal»', section: 'proyectos', at: daysAgo(0, 9), isSample: true },
      { id: uid(), kind: 'library', text: 'Guardaste el fragmento «Debounce en JavaScript»', section: 'biblioteca', at: daysAgo(1, 18), isSample: true },
      { id: uid(), kind: 'library', text: 'Añadiste el apunte «Checklist de despliegue web»', section: 'biblioteca', at: daysAgo(1, 8), isSample: true },
      { id: uid(), kind: 'tool', text: 'Usaste el probador de expresiones regulares', section: 'toolbox', at: daysAgo(1, 19), isSample: true },
      { id: uid(), kind: 'library', text: 'Guardaste el recurso «MDN Web Docs»', section: 'biblioteca', at: daysAgo(3, 10), isSample: true },
      { id: uid(), kind: 'project', text: 'Creaste el proyecto «Automatizar copias de seguridad»', section: 'proyectos', at: daysAgo(2, 12), isSample: true },
      { id: uid(), kind: 'library', text: 'Añadiste el prompt «Revisión de código senior»', section: 'biblioteca', at: daysAgo(2, 16), isSample: true },
      { id: uid(), kind: 'system', text: 'Bienvenido a NEXUS 2.0', section: 'dashboard', at: daysAgo(7, 9), isSample: true },
    ].sort((a, b) => new Date(b.at) - new Date(a.at));

    return {
      schemaVersion: 2,
      settings: normalizeSettings({ ...DEFAULT_SETTINGS }),
      library,
      projects,
      activity,
      toolUsage: { json: 3, regex: 2, calculator: 4, password: 2 },
    };
  }

  /* ---------- Estado en memoria y carga inicial ---------- */
  let state = null;
  let storageAvailable = true;
  let bootNotice = null;
  let migratedFromV1 = false;

  function persistState() {
    if (!storageAvailable) return true;
    try {
      localStorage.setItem(Nexus.storageKey, JSON.stringify(state));
      return true;
    } catch (error) {
      console.error('NEXUS: no se pudo guardar en LocalStorage', error);
      return false;
    }
  }

  function safeBackup(key, raw) {
    try { localStorage.setItem(key, raw); } catch (error) { /* la copia es un extra, no bloquea el arranque */ }
  }

  function loadState() {
    // 1. ¿Está disponible LocalStorage?
    try {
      const probe = '__nexus_probe__';
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
    } catch (error) {
      storageAvailable = false;
      bootNotice = {
        type: 'warning',
        title: 'Almacenamiento local no disponible',
        message: 'Puedes usar NEXUS con normalidad, pero los cambios no se conservarán al cerrar la aplicación.',
      };
      state = createSeedState();
      return state;
    }

    // 2. Leer versión 2.0
    let rawV2 = null;
    try { rawV2 = localStorage.getItem(Nexus.storageKey); } catch (error) { rawV2 = null; }

    if (rawV2 !== null) {
      try {
        state = sanitizeState(JSON.parse(rawV2)).data;
        return state;
      } catch (error) {
        safeBackup(Nexus.storageKey + '.corrupt', rawV2);
        state = createSeedState();
        persistState();
        bootNotice = {
          type: 'warning',
          title: 'Datos guardados ilegibles',
          message: 'Se inició una sesión nueva con los datos de ejemplo. La copia anterior se conservó como «nexus.os.v2.corrupt».',
        };
        return state;
      }
    }

    // 3. ¿Existen datos de NEXUS 1.x? Migrarlos
    let rawV1 = null;
    try { rawV1 = localStorage.getItem(Nexus.legacyKey); } catch (error) { rawV1 = null; }
    if (rawV1 !== null) {
      try {
        const parsed = JSON.parse(rawV1);
        const legacySource = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? (parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data) && !('items' in parsed) ? parsed.data : parsed)
          : null;
        if (!legacySource || (!Array.isArray(legacySource.items) && !Array.isArray(legacySource.projects))) {
          throw new Error('La copia 1.x no tiene el formato esperado.');
        }
        const migrated = migrateLegacy(legacySource);
        if (migrated.library.length || migrated.projects.length) {
          state = {
            schemaVersion: 2,
            settings: normalizeSettings(legacySource.settings || parsed.settings),
            library: migrated.library,
            projects: migrated.projects,
            activity: migrated.activity.length ? migrated.activity : [{ id: uid(), kind: 'system', text: 'Datos migrados desde NEXUS 1.x', section: 'dashboard', at: nowIso(), isSample: false }],
            toolUsage: {},
          };
          migratedFromV1 = true;
          persistState();
          bootNotice = {
            type: 'info',
            title: 'Datos migrados desde NEXUS 1.x',
            message: `Se recuperaron ${state.library.length} elementos y ${state.projects.length} proyectos. Tu versión anterior sigue intacta.`,
          };
          return state;
        }
      } catch (error) {
        safeBackup(Nexus.legacyKey + '.corrupt', rawV1);
      }
    }

    // 4. Primera ejecución: datos de ejemplo
    state = createSeedState();
    persistState();
    return state;
  }

  /**
   * Aplica un cambio de forma atómica. Si no se puede guardar, revierte el estado.
   * opciones.render = false evita que la interfaz active se vuelva a pintar en ese instante.
   */
  function commit(mutator, options = {}) {
    const { errorMessage = 'No se pudo guardar el cambio.', render = true, source = 'mutation' } = options;
    const snapshot = deepClone(state);
    try {
      const result = mutator(state);
      if (result === false) { state = snapshot; return false; }
    } catch (error) {
      console.error('NEXUS: error al aplicar el cambio', error);
      state = snapshot;
      if (Nexus.toast) Nexus.toast('Error al guardar', error.message || errorMessage, 'error');
      return false;
    }
    if (!persistState()) {
      state = snapshot;
      if (Nexus.toast) Nexus.toast('Error al guardar', 'No se pudo escribir en el almacenamiento local. Puede que el espacio esté lleno.', 'error');
      return false;
    }
    Nexus.bus.emit('state:changed', { render, source });
    return true;
  }

  /* ---------- Actividad e historial ---------- */
  function pushActivity(draft, kind, textValue, section) {
    draft.activity.unshift({ id: uid(), kind, text: singleLine(textValue, 170), section, at: nowIso(), isSample: false });
    draft.activity = draft.activity.slice(0, 80);
  }
  function pushHistory(project, type, label) {
    if (!Array.isArray(project.history)) project.history = [];
    project.history.push({ id: uid(), type, label, at: nowIso() });
    project.history = project.history.slice(-80);
    project.updatedAt = nowIso();
  }

  /* ---------- Copias de seguridad ---------- */
  function buildBackup() {
    return {
      app: 'NEXUS',
      version: Nexus.version,
      schemaVersion: 2,
      exportedAt: nowIso(),
      data: deepClone(state),
    };
  }

  function validateBackup(fileText) {
    let parsed;
    try { parsed = JSON.parse(fileText); } catch (error) { throw new Error('El archivo no contiene un JSON válido. Revisa que no esté dañado o incompleto.'); }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('El archivo no contiene una copia de seguridad de NEXUS.');
    if ('app' in parsed && parsed.app !== 'NEXUS') throw new Error('El archivo no es una copia de seguridad de NEXUS.');
    const result = sanitizeState(parsed, { forImport: true });
    const total = result.data.library.length + result.data.projects.length;
    if (total === 0) throw new Error('La copia no contiene elementos ni proyectos que importar.');
    return result;
  }

  function replaceWithBackup(sanitized, { skipped = 0 } = {}) {
    return commit((draft) => {
      draft.schemaVersion = 2;
      draft.settings = normalizeSettings(sanitized.settings);
      draft.library = sanitized.library;
      draft.projects = sanitized.projects;
      draft.toolUsage = sanitized.toolUsage || {};
      draft.activity = Array.isArray(sanitized.activity) ? sanitized.activity : [];
      draft.activity.unshift({ id: uid(), kind: 'system', text: `Copia de seguridad restaurada (${draft.library.length} elementos, ${draft.projects.length} proyectos)`, section: 'configuracion', at: nowIso(), isSample: false });
      draft.activity = draft.activity.slice(0, 80);
      return true;
    }, { source: 'backup-import' });
  }

  function removeSamples() {
    const before = state.library.length + state.projects.length;
    const after = state.library.filter((i) => !i.isSample).length + state.projects.filter((p) => !p.isSample).length;
    if (before === after) return 0;
    const ok = commit((draft) => {
      draft.library = draft.library.filter((item) => !item.isSample);
      draft.projects = draft.projects.filter((project) => !project.isSample);
      draft.activity = draft.activity.filter((entry) => !entry.isSample);
      pushActivity(draft, 'system', 'Se eliminaron los datos de ejemplo', 'configuracion');
    }, { source: 'remove-samples' });
    return ok ? before - after : 0;
  }

  function resetAll() {
    const fresh = createSeedState();
    return commit((draft) => {
      draft.schemaVersion = 2;
      draft.settings = fresh.settings;
      draft.library = fresh.library;
      draft.projects = fresh.projects;
      draft.activity = fresh.activity;
      draft.toolUsage = fresh.toolUsage;
      return true;
    }, { source: 'reset' });
  }

  /* ---------- API pública ---------- */
  Nexus.schema = { LIBRARY_TYPES, LIBRARY_TYPE_ORDER, PROJECT_STATUS, PROJECT_STATUS_ORDER, PRIORITIES, PRIORITY_ORDER, DEFAULT_SETTINGS, DEFAULT_QUICK_ACTIONS, DEFAULT_FAVORITE_TOOLS, START_SECTIONS };

  Nexus.store = {
    loadState, commit, createSeedState, sanitizeState, normalizeSettings, validateBackup, buildBackup, replaceWithBackup, removeSamples, resetAll,
    pushActivity, pushHistory,
    getState: () => state,
    isStorageAvailable: () => storageAvailable,
    takeBootNotice: () => { const notice = bootNotice; bootNotice = null; return notice; },
    wasMigrated: () => migratedFromV1,
    getStats() {
      const bytes = (() => { try { return new Blob([JSON.stringify(state)]).size; } catch (error) { return JSON.stringify(state).length; } })();
      return {
        library: state.library.length,
        projects: state.projects.length,
        activity: state.activity.length,
        bytes,
        samples: state.library.filter((i) => i.isSample).length + state.projects.filter((p) => p.isSample).length,
      };
    },
    activeProjectCount: () => state.projects.filter((p) => p.status === 'pendiente' || p.status === 'en-progreso').length,
    favoriteLibraryCount: () => state.library.filter((i) => i.favorite).length,
    toolUseCount: () => Object.values(state.toolUsage || {}).reduce((sum, n) => sum + Number(n || 0), 0),
    logActivity(kind, textValue, section, options = {}) {
      return commit((draft) => { pushActivity(draft, kind, textValue, section); return true; }, { render: false, source: 'activity', ...options });
    },
  };
})(window.Nexus);
