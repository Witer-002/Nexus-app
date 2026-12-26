/* ============================================================
   Iconos Lucide (paquete local, sin CDN)
   ============================================================ */
(function (Nexus) {
  'use strict';

  Nexus.icons = {
    refresh() {
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons({ attrs: { 'stroke-width': 1.8 } });
      }
    },
  };
})(window.Nexus);
