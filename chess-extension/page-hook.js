

(() => {
  if (window.__ccaHookLoaded) return;
  window.__ccaHookLoaded = true;
  const SRC = 'chess-analyzer-ext';
  let lastKey = null;
  let hookedGame = null;

  function findGame() {
    const boards = document.querySelectorAll('wc-chess-board, chess-board');
    for (const b of boards) {
      if (b.game && typeof b.game.getFEN === 'function') return { board: b, game: b.game };
    }
    return null;
  }

  function readState() {
    const found = findGame();
    if (!found) return { found: false };
    const { board, game } = found;
    let mode = null, over = false, fen = null;
    try { mode = game.getMode?.()?.name ?? null; } catch {}
    try { over = !!game.isGameOver?.(); } catch {}
    try { fen = game.getFEN(); } catch {}
    const vsBot = board.id === 'board-play-computer' || location.pathname.startsWith('/play/computer');
    const allowed = true; 
    return {
      found: true,
      boardId: board.id || null,
      vsBot,
      mode,
      over,
      allowed,
      flipped: board.classList.contains('flipped'),
      fen: allowed ? fen : null,
    };
  }

  function publish(force = false) {
    const state = readState();
    const key = JSON.stringify(state);
    if (!force && key === lastKey) return;
    lastKey = key;
    window.postMessage({ src: SRC, type: 'state', state }, location.origin);
  }

  function hookGame() {
    const found = findGame();
    if (!found || found.game === hookedGame) return;
    hookedGame = found.game;
    try {
      hookedGame.onAll?.(() => setTimeout(publish, 0));
    } catch {}
    publish(true);
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window || e.data?.src !== SRC || e.data.type !== 'request') return;
    hookGame();
    publish(true);
  });

  setInterval(() => { hookGame(); publish(); }, 750);
  hookGame();
})();
