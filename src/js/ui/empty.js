/* ============================================================
   Plantilla reutilizable de estado vacío
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { escapeHtml } = Nexus.utils;

  /**
   * actions: [{ label, icon, action, variant }]
   * data: objeto opcional con atributos data-* para los botones de acción
   */
  function emptyState({ icon = 'inbox', title = 'Nada por aquí', text = '', compact = false, actions = [], action = null, data = {} } = {}) {
    const list = action ? [action, ...actions] : actions;
    const dataAttrs = Object.entries(data).map(([key, value]) => ` data-${key}="${escapeHtml(value)}"`).join('');
    return `
      <div class="empty-state${compact ? ' is-compact' : ''}">
        <span class="empty-icon"><i data-lucide="${escapeHtml(icon)}"></i></span>
        <p class="empty-title">${escapeHtml(title)}</p>
        ${text ? `<p class="empty-text">${escapeHtml(text)}</p>` : ''}
        ${list.length ? `<div class="empty-actions">${list.map((item) => `<button class="btn ${item.variant === 'ghost' ? 'btn-ghost' : item.variant === 'soft' ? 'btn-soft' : 'btn-primary'} btn-sm" type="button" data-action="${escapeHtml(item.action)}"${item.data ? Object.entries(item.data).map(([k, v]) => ` data-${k}="${escapeHtml(v)}"`).join('') : dataAttrs}>${item.icon ? `<i data-lucide="${escapeHtml(item.icon)}"></i>` : ''}${escapeHtml(item.label)}</button>`).join('')}</div>` : ''}
      </div>`;
  }

  Nexus.ui.emptyState = emptyState;
})(window.Nexus);
