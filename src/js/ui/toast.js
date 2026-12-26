/* ============================================================
   Notificaciones toast (máximo 4 visibles, cierre manual o por tiempo)
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { $, escapeHtml } = Nexus.utils;
  const ICONS = { success: 'circle-check', error: 'circle-x', warning: 'triangle-alert', info: 'info' };
  const MAX_VISIBLE = 4;

  function dismiss(toastEl) {
    if (!toastEl || toastEl.classList.contains('is-leaving')) return;
    toastEl.classList.add('is-leaving');
    toastEl.addEventListener('animationend', () => toastEl.remove(), { once: true });
    setTimeout(() => toastEl.remove(), 320);
  }

  function toast(title, message = '', type = 'info', duration = 4200) {
    const container = $('#toasts');
    if (!container) return null;
    const validType = ICONS[type] ? type : 'info';
    while (container.children.length >= MAX_VISIBLE) container.firstElementChild.remove();

    const el = document.createElement('div');
    el.className = 'toast';
    el.dataset.type = validType;
    el.setAttribute('role', validType === 'error' ? 'alert' : 'status');
    el.innerHTML = `
      <span class="toast-icon"><i data-lucide="${ICONS[validType]}"></i></span>
      <div class="toast-body">
        <p class="toast-title">${escapeHtml(title)}</p>
        ${message ? `<p class="toast-message">${escapeHtml(message)}</p>` : ''}
      </div>
      <button class="toast-close" type="button" aria-label="Cerrar notificación"><i data-lucide="x"></i></button>`;
    container.appendChild(el);
    Nexus.icons.refresh();

    let timer = null;
    const arm = () => { if (duration > 0) timer = setTimeout(() => dismiss(el), duration); };
    const disarm = () => clearTimeout(timer);
    el.querySelector('.toast-close').addEventListener('click', () => { disarm(); dismiss(el); });
    el.addEventListener('mouseenter', disarm);
    el.addEventListener('mouseleave', arm);
    arm();
    return el;
  }

  Nexus.toast = toast;
  Nexus.ui.dismissToast = dismiss;
})(window.Nexus);
