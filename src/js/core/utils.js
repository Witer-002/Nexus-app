/* ============================================================
   Utilidades generales: DOM, texto, fechas, números y azar seguro
   ============================================================ */
(function (Nexus) {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const ESCAPE_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ESCAPE_MAP[char]);
  }

  // Minúsculas y sin tildes: búsquedas tolerantes a acentos y mayúsculas
  function normalizeText(value) {
    return String(value ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function uid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  const nowIso = () => new Date().toISOString();
  const daysAgo = (days, hour = 10) => {
    const d = new Date();
    d.setDate(d.getDate() - days);
    d.setHours(hour, 24, 0, 0);
    return d.toISOString();
  };
  const hoursAgo = (hours) => new Date(Date.now() - hours * 3600000).toISOString();
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const deepClone = (value) => JSON.parse(JSON.stringify(value));
  const truncate = (text, max = 140) => {
    const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
    return clean.length > max ? clean.slice(0, max - 1).trimEnd() + '…' : clean;
  };

  /* ---------- Fechas ---------- */
  const fmtLongDate = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const fmtShortDate = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
  const fmtDayMonth = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
  const fmtDateTime = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const fmtWeekday = new Intl.DateTimeFormat('es-ES', { weekday: 'long' });
  const fmtMonthYear = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' });

  const capitalize = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : '');
  const validDate = (value) => { const d = new Date(value); return Number.isNaN(d.getTime()) ? null : d; };

  const formatLongDate = (date = new Date()) => capitalize(fmtLongDate.format(date));
  const formatShortDate = (value, fallback = '—') => {
    const d = value instanceof Date ? value : validDate(value);
    return d ? fmtShortDate.format(d).replace('.', '') : fallback;
  };
  const formatDayMonth = (value, fallback = '—') => {
    const d = value instanceof Date ? value : validDate(value);
    return d ? fmtDayMonth.format(d).replace('.', '') : fallback;
  };
  const formatDateTime = (value, fallback = '—') => {
    const d = value instanceof Date ? value : validDate(value);
    return d ? fmtDateTime.format(d).replace('.', '') : fallback;
  };
  const formatWeekday = (date = new Date()) => capitalize(fmtWeekday.format(date));
  const formatMonthYear = (date = new Date()) => capitalize(fmtMonthYear.format(date));
  const formatClock = (date = new Date(), seconds = false) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(date.getHours())}:${pad(date.getMinutes())}${seconds ? ':' + pad(date.getSeconds()) : ''}`;
  };
  const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const localDayKey = (value) => {
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const toDateInputValue = (value) => (value ? localDayKey(value) : '');

  function timeAgo(value) {
    const d = validDate(value);
    if (!d) return '';
    const diffMs = Date.now() - d.getTime();
    const future = diffMs < 0;
    const seconds = Math.abs(diffMs) / 1000;
    if (seconds < 60) return 'ahora mismo';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `hace ${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `hace ${hours} h`;
    const days = Math.floor(hours / 24);
    if (days === 1) return future ? 'mañana' : 'ayer';
    if (days < 30) return `hace ${days} días`;
    const months = Math.floor(days / 30);
    if (months < 12) return `hace ${months} ${months === 1 ? 'mes' : 'meses'}`;
    return formatShortDate(d);
  }

  function greetingForHour(date = new Date()) {
    const h = date.getHours();
    if (h < 6) return 'Buenas noches';
    if (h < 13) return 'Buenos días';
    if (h < 20) return 'Buenas tardes';
    return 'Buenas noches';
  }

  // Devuelve el número de días entre hoy y una fecha YYYY-MM-DD (negativo si venció)
  function daysUntil(dateStr) {
    if (!dateStr) return null;
    const parts = String(dateStr).split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    const target = new Date(parts[0], parts[1] - 1, parts[2]);
    const today = new Date();
    return Math.round((startOfDay(target) - startOfDay(today)) / 86400000);
  }

  /* ---------- Etiquetas y URLs ---------- */
  function parseTags(input) {
    const raw = Array.isArray(input) ? input : String(input ?? '').split(/[,\n]/);
    const seen = new Set();
    const tags = [];
    raw.forEach((entry) => {
      const tag = String(entry ?? '').trim().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, 28);
      const key = normalizeText(tag);
      if (tag && !seen.has(key)) {
        seen.add(key);
        tags.push(tag);
      }
    });
    return tags.slice(0, 10);
  }

  function serializeTags(tags) { return (Array.isArray(tags) ? tags : []).join(', '); }

  function normalizeUrl(value) {
    let raw = String(value ?? '').trim();
    if (!raw) return '';
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) raw = 'https://' + raw;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
      return parsed.href;
    } catch (error) { return ''; }
  }

  function getHostname(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (error) { return url; }
  }

  /* ---------- Números y azar criptográfico ---------- */
  const secureRandomInt = (maxExclusive) => {
    if (maxExclusive <= 0) return 0;
    if (window.crypto && window.crypto.getRandomValues) {
      const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
      const buffer = new Uint32Array(1);
      let value;
      do { window.crypto.getRandomValues(buffer); value = buffer[0]; } while (value >= limit);
      return value % maxExclusive;
    }
    return Math.floor(Math.random() * maxExclusive);
  };

  function secureShuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = secureRandomInt(i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  const formatNumber = (value, maxDecimals = 4) => {
    if (!Number.isFinite(value)) return '—';
    return new Intl.NumberFormat('es-ES', { maximumFractionDigits: maxDecimals }).format(value);
  };

  /* ---------- Utilidades DOM ---------- */
  function debounce(fn, wait = 180) {
    let timer = null;
    return function debounced(...args) {
      clearTimeout(timer);
      timer = setTimeout(() => { timer = null; fn.apply(this, args); }, wait);
    };
  }

  function downloadText(filename, content, mime = 'application/json') {
    const blob = new Blob([content], { type: mime + ';charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  // Crea una clave de orden estable y segura para usar en atributos HTML
  const slugify = (text) => normalizeText(text).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'nexus';

  Nexus.utils = {
    $, $$, escapeHtml, normalizeText, uid, nowIso, daysAgo, hoursAgo, clamp, deepClone, truncate,
    validDate, formatLongDate, formatShortDate, formatDayMonth, formatDateTime, formatWeekday, formatMonthYear,
    formatClock, startOfDay, localDayKey, toDateInputValue, timeAgo, greetingForHour, daysUntil,
    parseTags, serializeTags, normalizeUrl, getHostname, getGreeting: greetingForHour,
    secureRandomInt, secureShuffle, formatNumber, debounce, downloadText, slugify, capitalize,
  };
})(window.Nexus);
