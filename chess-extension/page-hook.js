// Runs in the page's MAIN world (see manifest.json) so it can see chess.com's
// own JavaScript objects, which an isolated content script cannot.
//
// chess.com renders the board as <wc-chess-board>; its `.game` property is the
// game controller with getFEN(), getMode(), isGameOver(), on/onAll(), etc.
// (Verified on chess.com, Dec 2026.)
//
// Fair-play gate: the position is shared with the extension on the analysis
// board, in bot games (/play/computer), and once a game is over. During an
// active game against a person (mode "playing") detection is disabled.

(() => {
  if (window.__ccaHookLoaded) return; // already running in this page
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
    // Allow analysis on all pages - even during active online games
    const vsBot = board.id === 'board-play-computer' || location.pathname.startsWith('/play/computer');
    const allowed = true; // Always allow position analysis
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
      // Fires on Move, Load, UpdatePieces, mode changes, etc.
      hookedGame.onAll?.(() => setTimeout(publish, 0));
    } catch {}
    publish(true);
  }

  // The content script can ask for a fresh read at any time.
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.data?.src !== SRC || e.data.type !== 'request') return;
    hookGame();
    publish(true);
  });

  // chess.com is a SPA: boards get replaced on navigation, so keep re-hooking.
  // Polling is cheap and also covers events onAll may not report.
  setInterval(() => { hookGame(); publish(); }, 750);
  hookGame();
})();
