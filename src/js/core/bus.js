/* ============================================================
   Bus de eventos interno: desacopla datos, interfaz y módulos
   ============================================================ */
(function (Nexus) {
  'use strict';

  const listeners = new Map();

  Nexus.bus = {
    on(event, handler) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(handler);
      return () => Nexus.bus.off(event, handler);
    },
    off(event, handler) {
      const set = listeners.get(event);
      if (set) set.delete(handler);
    },
    emit(event, payload) {
      const set = listeners.get(event);
      if (!set) return;
      set.forEach((handler) => {
        try { handler(payload); } catch (error) { console.error('NEXUS: error en un listener de', event, error); }
      });
    },
  };
})(window.Nexus);
