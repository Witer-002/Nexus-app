/* ============================================================
   Modales accesibles, confirmaciones y bloqueo de scroll
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { $, escapeHtml } = Nexus.utils;

  let lastFocused = null;
  let onCloseCallback = null;
  let escapeHandler = null;
  let trapHandler = null;
  let modalOpen = false;

  function syncBodyLock() {
    const hasPalette = Boolean($('#paletteRoot .palette-backdrop'));
    document.body.classList.toggle('has-overlay', modalOpen || hasPalette);
  }

  function focusableIn(container) {
    return Array.from(container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      .filter((el) => el.offsetParent !== null || el === document.activeElement);
  }

  function closeModal({ silent = false } = {}) {
    const root = $('#modalRoot');
    if (!root || !root.firstElementChild) { modalOpen = false; return; }
    const backdrop = root.firstElementChild;
    if (escapeHandler) document.removeEventListener('keydown', escapeHandler, true);
    if (trapHandler) document.removeEventListener('keydown', trapHandler);
    escapeHandler = null;
    trapHandler = null;
    root.innerHTML = '';
    modalOpen = false;
    syncBodyLock();
    const callback = onCloseCallback;
    onCloseCallback = null;
    if (lastFocused && document.contains(lastFocused)) {
      try { lastFocused.focus({ preventScroll: true }); } catch (error) { /* sin foco previo */ }
    }
    lastFocused = null;
    if (!silent && typeof callback === 'function') callback();
  }

  /**
   * Abre un modal. El HTML debe tener la forma:
   * <div class="modal-backdrop" data-modal-backdrop><div class="modal">…</div></div>
   */
  function openModal(html, { onClose = null, initialFocus = null } = {}) {
    const root = $('#modalRoot');
    if (!root) return null;
    if (modalOpen) closeModal({ silent: true });
    lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    onCloseCallback = onClose;
    root.innerHTML = html;
    modalOpen = true;
    syncBodyLock();
    Nexus.icons.refresh();

    const backdrop = root.firstElementChild;
    const modal = backdrop ? backdrop.querySelector('.modal') : null;
    if (!modal) return null;

    // Cerrar con clic en el fondo
    backdrop.addEventListener('mousedown', (event) => {
      if (event.target === backdrop) closeModal();
    });

    // Cerrar con Escape y atrapar el foco dentro del modal
    escapeHandler = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeModal();
      }
    };
    trapHandler = (event) => {
      if (event.key !== 'Tab') return;
      const items = focusableIn(modal);
      if (!items.length) { event.preventDefault(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', escapeHandler, true);
    document.addEventListener('keydown', trapHandler);

    requestAnimationFrame(() => {
      let target = initialFocus ? modal.querySelector(initialFocus) : null;
      if (!target) target = modal.querySelector('[data-autofocus]');
      if (!target) target = modal.querySelector('input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])');
      if (!target) target = modal.querySelector('.modal-close, button');
      if (target) {
        target.focus({ preventScroll: true });
        if (target instanceof HTMLInputElement && target.type !== 'checkbox' && target.type !== 'radio' && target.type !== 'range' && target.dataset.select !== 'false') {
          try { target.select(); } catch (error) { /* algunos tipos no admiten select */ }
        }
      }
    });
    return modal;
  }

  function confirmDialog({ title, message, eyebrow = 'Confirmar acción', confirmLabel = 'Confirmar', cancelLabel = 'Cancelar', danger = false, icon = '', note = '', html = '' }) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      const modalHtml = `
        <div class="modal-backdrop" data-modal-backdrop>
          <div class="modal modal-sm" role="dialog" aria-modal="true" aria-labelledby="confirmTitle">
            <div class="modal-head">
              <span class="modal-head-icon ${danger ? 'is-danger' : ''}"><i data-lucide="${escapeHtml(icon || (danger ? 'triangle-alert' : 'circle-help'))}"></i></span>
              <div class="modal-head-text">
                <p class="modal-eyebrow">${escapeHtml(eyebrow)}</p>
                <h2 class="modal-title" id="confirmTitle">${escapeHtml(title)}</h2>
              </div>
              <button class="icon-btn modal-close" type="button" data-confirm-cancel aria-label="Cerrar"><i data-lucide="x"></i></button>
            </div>
            <div class="confirm-body">
              ${message ? `<p>${message}</p>` : ''}
              ${html || ''}
              ${note ? `<p class="confirm-note"><i data-lucide="triangle-alert"></i><span>${escapeHtml(note)}</span></p>` : ''}
            </div>
            <div class="modal-foot">
              <button class="btn btn-ghost" type="button" data-confirm-cancel>${escapeHtml(cancelLabel)}</button>
              <button class="btn ${danger ? 'btn-danger-solid' : 'btn-primary'}" type="button" data-confirm-ok data-autofocus>${escapeHtml(confirmLabel)}</button>
            </div>
          </div>
        </div>`;
      const modal = openModal(modalHtml, { onClose: () => finish(false) });
      if (!modal) { finish(false); return; }
      modal.querySelectorAll('[data-confirm-cancel]').forEach((btn) => btn.addEventListener('click', () => { finish(false); closeModal({ silent: true }); }));
      modal.querySelector('[data-confirm-ok]').addEventListener('click', () => { finish(true); closeModal({ silent: true }); });
      const focusTarget = modal.querySelector('[data-confirm-cancel].btn') || modal.querySelector('[data-confirm-ok]');
      if (focusTarget) setTimeout(() => focusTarget.focus({ preventScroll: true }), 30);
    });
  }

  Nexus.modal = { open: openModal, close: closeModal, isOpen: () => modalOpen, confirm: confirmDialog };
  Nexus.ui.syncBodyLock = syncBodyLock;
})(window.Nexus);
