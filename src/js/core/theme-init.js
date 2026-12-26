/* ============================================================
   Tema inicial · se ejecuta antes de pintar la interfaz
   Evita parpadeos al recargar aplicando acento, movimiento y
   densidad guardados. No depende de ningún otro script.
   ============================================================ */
(function () {
  'use strict';
  try {
    var raw = localStorage.getItem('nexus.os.v2') || localStorage.getItem('nexus.os.v1');
    var saved = JSON.parse(raw || 'null');
    var settings = saved && saved.settings ? saved.settings : {};
    var root = document.documentElement;
    root.dataset.accent = settings.accent === 'violeta' ? 'violeta' : 'azul';
    root.dataset.motion = settings.animations === false ? 'off' : 'on';
    root.dataset.density = settings.density === 'compacta' ? 'compacta' : 'comoda';
  } catch (error) {
    /* Si localStorage no está disponible se usan los valores por defecto del HTML */
  }
})();
