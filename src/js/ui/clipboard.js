/* ============================================================
   Portapapeles: API moderna con respaldo para entornos restrictivos
   ============================================================ */
(function (Nexus) {
  'use strict';

  async function writeToClipboard(textValue) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(textValue);
        return true;
      } catch (error) { /* se intenta el método clásico */ }
    }
    try {
      const area = document.createElement('textarea');
      area.value = textValue;
      area.setAttribute('readonly', '');
      area.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;';
      document.body.appendChild(area);
      area.focus();
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch (error) {
      return false;
    }
  }

  async function copyText(textValue, label = 'Contenido', { silent = false } = {}) {
    const value = String(textValue ?? '');
    if (!value.trim()) {
      if (!silent) Nexus.toast('Nada que copiar', 'El contenido está vacío.', 'warning');
      return false;
    }
    const ok = await writeToClipboard(value);
    if (ok) {
      if (!silent) Nexus.toast('Copiado al portapapeles', `${label}: contenido listo para pegar.`, 'success', 2400);
    } else if (!silent) {
      Nexus.toast('No se pudo copiar', 'El portapapeles no está disponible en este entorno. Selecciona el texto y pulsa Ctrl+C.', 'error');
    }
    return ok;
  }

  Nexus.copy = copyText;
  Nexus.ui.writeToClipboard = writeToClipboard;
})(window.Nexus);
