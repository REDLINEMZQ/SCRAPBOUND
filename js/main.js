'use strict';
(() => {
  const start = () => { SB.save.load(); SB.game.init(); SB.ui.init(); SB.online.ready(); };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', start); else start();
})();
