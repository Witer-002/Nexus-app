/* ============================================================
   Toolbox · catálogo de herramientas y categorías
   Los metadatos se cargan siempre; la lógica de cada herramienta
   se descarga bajo demanda desde js/tools/<archivo>.
   Para añadir una herramienta: registra aquí su entrada y crea
   el archivo correspondiente con Nexus.toolbox.register(...).
   ============================================================ */
(function (Nexus) {
  'use strict';

  const categories = [
    { id: 'web', label: 'Desarrollo web', icon: 'code-2', rgb: '96,165,250', description: 'Formatea, valida y transforma datos para tu trabajo diario.' },
    { id: 'system', label: 'Sistema y tecnología', icon: 'cpu', rgb: '66,191,255', description: 'Cálculos, conversiones y generadores seguros, sin conexión.' },
    { id: 'linux', label: 'Linux y terminal', icon: 'terminal', rgb: '52,211,153', description: 'Aprende y consulta comandos esenciales sin ejecutar nada.' },
  ];

  const tools = [
    // Desarrollo web
    { id: 'json', category: 'web', name: 'Formateador JSON', short: 'Formatea, valida y minimiza JSON.', icon: 'braces', rgb: '96,165,250', file: 'json.js', keywords: 'json formatear validar minificar pretty error sintaxis' },
    { id: 'base64', category: 'web', name: 'Base64', short: 'Codifica y decodifica texto en Base64.', icon: 'binary', rgb: '167,139,250', file: 'base64.js', keywords: 'base64 codificar decodificar texto utf-8 urlsafe' },
    { id: 'url', category: 'web', name: 'Codificador URL', short: 'Codifica y decodifica componentes de URL.', icon: 'link', rgb: '56,189,248', file: 'url.js', keywords: 'url uri encode decode percent escape enlace' },
    { id: 'regex', category: 'web', name: 'Probador de regex', short: 'Prueba patrones y revisa sus coincidencias.', icon: 'regex', rgb: '251,191,36', file: 'regex.js', keywords: 'regex expresion regular patron test match reemplazar grupos' },
    { id: 'markdown', category: 'web', name: 'Editor Markdown', short: 'Escribe y previsualiza Markdown al instante.', icon: 'file-text', rgb: '52,211,153', file: 'markdown.js', keywords: 'markdown editor preview html texto documentacion' },
    { id: 'color', category: 'web', name: 'Conversor de color', short: 'HEX, RGB y HSL con vista previa y contraste.', icon: 'palette', rgb: '244,114,182', file: 'color.js', keywords: 'color hex rgb hsl conversion contraste css' },
    { id: 'uuid', category: 'web', name: 'Generador de UUID', short: 'Crea identificadores UUID v4 únicos.', icon: 'fingerprint', rgb: '148,163,184', file: 'uuid.js', keywords: 'uuid guid v4 identificador unico aleatorio' },

    // Sistema y tecnología
    { id: 'calculator', category: 'system', name: 'Calculadora', short: 'Cálculos precisos con historial y teclado.', icon: 'calculator', rgb: '66,191,255', file: 'calculator.js', keywords: 'calculadora calcular matematicas operaciones porcentaje' },
    { id: 'units', category: 'system', name: 'Conversor de unidades', short: 'Longitud, masa, temperatura, área, volumen, velocidad y tiempo.', icon: 'ruler', rgb: '52,211,153', file: 'units.js', keywords: 'unidades convertir longitud masa temperatura area volumen velocidad tiempo' },
    { id: 'datasize', category: 'system', name: 'Tamaños digitales', short: 'Convierte bytes entre unidades binarias y decimales.', icon: 'hard-drive', rgb: '251,191,36', file: 'datasize.js', keywords: 'bytes kb mb gb tb pb almacenamiento binario decimal' },
    { id: 'timestamp', category: 'system', name: 'Timestamp Unix', short: 'Convierte marcas de tiempo en fechas legibles.', icon: 'history', rgb: '167,139,250', file: 'timestamp.js', keywords: 'unix timestamp epoch fecha hora utc iso convertir' },
    { id: 'password', category: 'system', name: 'Generador de contraseñas', short: 'Contraseñas seguras con entropía y opciones a medida.', icon: 'key-round', rgb: '244,114,182', file: 'password.js', keywords: 'contrasena password clave seguridad aleatoria generar' },
    { id: 'random', category: 'system', name: 'Números aleatorios', short: 'Genera números seguros en el rango que elijas.', icon: 'dices', rgb: '56,189,248', file: 'random.js', keywords: 'numero aleatorio random sorteo rango dados' },

    // Linux y terminal
    { id: 'linux', category: 'linux', name: 'Catálogo de comandos Linux', short: 'Explora, busca y guarda comandos esenciales.', icon: 'terminal', rgb: '52,211,155', file: 'linux.js', keywords: 'linux terminal bash comandos cheatsheet consola favoritos' },
  ];

  const categoryById = Object.fromEntries(categories.map((c) => [c.id, c]));
  const catalog = tools.map((tool) => ({ ...tool, categoryLabel: categoryById[tool.category].label }));

  Nexus.toolCategories = categories;
  Nexus.toolCatalog = catalog;
  Nexus.getToolMeta = (id) => catalog.find((tool) => tool.id === id) || null;
})(window.Nexus);
