/* ============================================================
   Resaltado de sintaxis ligero (sin dependencias)
   Cubre las familias de lenguajes más habituales; el resto se
   muestra como texto plano escapado.
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { escapeHtml } = Nexus.utils;

  const KEYWORDS = {
    js: 'const let var function return if else for while do switch case break continue new class extends super this async await try catch finally throw typeof instanceof in of import export from default null undefined true false void delete yield static get set',
    python: 'def class return if elif else for while break continue import from as pass with try except finally raise lambda None True False and or not in is global nonlocal yield async await assert del',
    rust: 'fn let mut const static struct enum impl trait pub use mod crate super self Self match if else for while loop in return break continue as where async await move ref type unsafe extern dyn true false',
    sql: 'SELECT FROM WHERE INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE ALTER DROP INDEX JOIN LEFT RIGHT INNER OUTER ON GROUP BY ORDER HAVING LIMIT OFFSET UNION ALL DISTINCT AS AND OR NOT NULL IS IN LIKE BETWEEN CASE WHEN THEN ELSE END PRIMARY KEY FOREIGN REFERENCES',
    bash: 'if then else elif fi for while do done case esac function in select until time return exit export local readonly declare set unset source alias echo cd ls sudo',
    c: 'int float double char void long short unsigned signed bool struct class public private protected return if else for while do switch case break continue new delete const static true false null nullptr include define using namespace try catch throw template typename auto',
  };

  const LANG_MAP = {
    javascript: 'js', js: 'js', jsx: 'js', typescript: 'js', ts: 'js', tsx: 'js', mjs: 'js', node: 'js',
    python: 'python', py: 'python', rust: 'rust', rs: 'rust', sql: 'sql', mysql: 'sql', postgresql: 'sql', sqlite: 'sql',
    bash: 'bash', sh: 'bash', shell: 'bash', zsh: 'bash', powershell: 'bash', ps1: 'bash', console: 'bash',
    html: 'html', xml: 'html', svg: 'html', vue: 'html',
    css: 'css', scss: 'css', sass: 'css', less: 'css', json: 'json',
    c: 'c', cpp: 'c', 'c++': 'c', java: 'c', csharp: 'c', cs: 'c', go: 'c', golang: 'c', kotlin: 'c', swift: 'c', php: 'c',
  };

  const REGEXES = {
    js: /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|`(?:\\[\s\S]|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b|\b[A-Za-z_$][\w$]*\b)/g,
    python: /(#[^\n]*|"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b)/g,
    rust: /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])'|\b\d+(?:_\d+)*(?:\.\d+)?\b|\b[A-Za-z_]\w*\b)/g,
    sql: /(--[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|"(?:""|[^"])*"|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b)/g,
    bash: /(#[^\n]*|"(?:\\.|[^"\\])*"|'[^']*'|\$\{?[\w@#?*]+\}?|--?[A-Za-z][\w-]*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][\w-]*\b)/g,
    c: /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b)/g,
  };

  function tokenize(code, regex, classify) {
    let out = '';
    let last = 0;
    let match;
    regex.lastIndex = 0;
    while ((match = regex.exec(code)) !== null) {
      if (match[0].length === 0) { regex.lastIndex += 1; continue; }
      const token = match[0];
      out += escapeHtml(code.slice(last, match.index));
      const cls = classify(token, code, match.index + token.length);
      out += cls ? `<span class="tok-${cls}">${escapeHtml(token)}</span>` : escapeHtml(token);
      last = regex.lastIndex;
    }
    return out + escapeHtml(code.slice(last));
  }

  function classifyIdent(token, code, end, family) {
    const words = (KEYWORDS[family] || '').split(' ');
    if (family === 'sql') return words.includes(token.toUpperCase()) ? 'kw' : '';
    if (words.includes(token)) return 'kw';
    const rest = code.slice(end);
    if ((family === 'js' || family === 'python' || family === 'c') && /^\s*\(/.test(rest)) return 'fn';
    if ((family === 'js' || family === 'python') && /^[A-Z][A-Za-z0-9_$]*$/.test(token)) return 'type';
    if (family === 'rust' && /^\s*[!(]/.test(rest)) return 'fn';
    if (family === 'bash' && /^\s*\(\)/.test(rest)) return 'fn';
    return '';
  }

  function highlightFamily(code, family) {
    return tokenize(code, REGEXES[family], (token, text, end) => {
      const first = token.charAt(0);
      if (family === 'bash' && first === '#') return 'com';
      if (first === '$') return 'var';
      if (first === '-' && /^--?[A-Za-z]/.test(token)) return 'flag';
      if (family === 'sql' && (token.startsWith('--') || token.startsWith('/*'))) return 'com';
      if (token.startsWith('//') || token.startsWith('/*') || token.startsWith('#')) return 'com';
      if (first === '"' || first === "'" || first === '`') return 'str';
      if (/^\d/.test(token)) return 'num';
      if (/^[A-Za-z_$]/.test(token)) return classifyIdent(token, text, end, family);
      return '';
    });
  }

  function highlightHtml(code) {
    const regex = /(<!--[\s\S]*?-->|<!DOCTYPE[^>]*>|<\/?[A-Za-z][\w:-]*|\/?>|"[^"]*"|'[^']*'|[A-Za-z_:][\w:.-]*(?=\s*=))/g;
    return tokenize(code, regex, (token) => {
      if (token.startsWith('<!--')) return 'com';
      if (/^<!DOCTYPE/i.test(token)) return 'kw';
      if (/^<\/?[A-Za-z]/.test(token) || token === '>' || token === '/>') return 'tag';
      if (token.startsWith('"') || token.startsWith("'")) return 'str';
      return 'attr';
    });
  }

  function highlightCss(code) {
    const regex = /(\/\*[\s\S]*?\*\/|"[^"]*"|'[^']*'|#[0-9a-fA-F]{3,8}\b|@[\w-]+|--[\w-]+|[A-Za-z-]+(?=\s*:)|-?\b\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|s|ms|deg|fr|ch)?\b)/g;
    return tokenize(code, regex, (token) => {
      if (token.startsWith('/*')) return 'com';
      if (token.startsWith('"') || token.startsWith("'")) return 'str';
      if (token.startsWith('#')) return 'num';
      if (token.startsWith('@')) return 'kw';
      if (token.startsWith('--')) return 'var';
      if (/^[A-Za-z-]+$/.test(token)) return 'attr';
      if (/^-?\d/.test(token)) return 'num';
      return '';
    });
  }

  function highlightJson(code) {
    const regex = /("(?:\\.|[^"\\])*"|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b|\b(?:true|false|null)\b)/g;
    return tokenize(code, regex, (token, text, end) => {
      if (token.startsWith('"')) return /^\s*:/.test(text.slice(end)) ? 'attr' : 'str';
      if (/^-?\d/.test(token)) return 'num';
      return 'lit';
    });
  }

  function renderHighlight(code, language) {
    const source = String(code ?? '');
    const family = LANG_MAP[String(language || '').toLowerCase().trim()];
    if (!family) return escapeHtml(source);
    if (family === 'html') return highlightHtml(source);
    if (family === 'css') return highlightCss(source);
    if (family === 'json') return highlightJson(source);
    return highlightFamily(source, family);
  }

  Nexus.highlight = { code: renderHighlight, detect: (lang) => LANG_MAP[String(lang || '').toLowerCase()] || null };
})(window.Nexus);
