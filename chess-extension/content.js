
(() => {
if (window.__ccaContentLoaded) return;
window.__ccaContentLoaded = true;


const alive = () => { try { return !!chrome.runtime?.id; } catch { return false; } };

const SRC = 'chess-analyzer-ext';
let latest = null; // last state from page-hook.js

window.addEventListener('message', (e) => {
  if (e.source !== window || e.data?.src !== SRC || e.data.type !== 'state') return;
  if (!alive()) return; // orphaned copy from before an extension reload
  latest = e.data.state;
  chrome.runtime.sendMessage({ action: 'positionChanged', state: latest }).catch(() => {});
  onPositionChanged(latest);
});



const PIECE_NAMES = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' };
let overlaySettings = { showOnBoard: true, boardDepth: 30 };
let pendingFen = null;
let debounceTimer = null;

chrome.storage.sync.get(['showOnBoard', 'boardDepth'], (s) => {
  if (typeof s.showOnBoard === 'boolean') overlaySettings.showOnBoard = s.showOnBoard;
  if (s.boardDepth) overlaySettings.boardDepth = +s.boardDepth;
  if (latest) onPositionChanged(latest);
});
chrome.storage.onChanged.addListener((changes) => {
  if (changes.showOnBoard) overlaySettings.showOnBoard = changes.showOnBoard.newValue;
  if (changes.boardDepth) overlaySettings.boardDepth = +changes.boardDepth.newValue;
  if (!overlaySettings.showOnBoard) clearOverlay();
  else if (latest) onPositionChanged(latest, true);
});

function onPositionChanged(state, force = false) {
  if (!state?.allowed || !state.fen || !overlaySettings.showOnBoard) {
    clearOverlay();
    pendingFen = null;
    return;
  }
  if (!force && state.fen === pendingFen) return;
  pendingFen = state.fen;
  clearOverlay();
  showLabel('Thinking…');
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => requestBestMove(state.fen), 120);
}

async function requestBestMove(fen) {
  try {
    const res = await chrome.runtime.sendMessage({
      action: 'analyze', fen, depth: overlaySettings.boardDepth,
      multiLine: 5, moveTime: 450, latestOnly: true,
    });
    if (fen !== pendingFen || res?.superseded) return;
    
    if (!res?.analysis || res.analysis.length === 0) {
      showLabel(res?.error ? 'Engine unavailable – is the backend running?' : 'No legal moves');
      return;
    }
    
    drawAllTopMoves(fen, res.analysis);
  } catch {
    if (!alive()) return; 
    if (fen === pendingFen) showLabel('Engine unavailable – is the backend running?');
  }
}

function drawAllTopMoves(fen, analysis) {
  clearOverlay();
  const board = getBoardEl();
  if (!board) return;
  
  const flipped = board.classList.contains('flipped');
  
  for (let i = 0; i < Math.min(3, analysis.length); i++) {
    const line = analysis[i];
    const uci = line.move;
    
    const opacity = [0.95, 0.75, 0.55][i];
    
    drawArrow(uci, flipped, `rgba(74, 222, 128, ${opacity})`, i, 'your', line.analysis.score);
    
    if (line.analysis.pv && line.analysis.pv.length > 1) {
      let currentScore = line.analysis.score;
      for (let j = 1; j < Math.min(4, line.analysis.pv.length); j++) {
        const contMove = line.analysis.pv[j];
        if (typeof contMove === 'string') {
          const isYourMove = j % 2 === 0; 
          if (isYourMove) {
            const moveScore = {
              type: currentScore.type,
              value: -currentScore.value
            };
            drawArrow(contMove, flipped, `rgba(74, 222, 128, ${opacity * 0.5})`, i * 10 + j, 'your', moveScore);
            currentScore = moveScore;
          } else {
            currentScore = {
              type: currentScore.type,
              value: -currentScore.value
            };
          }
        }
      }
    }
  }
  
  createMovesPanel(analysis, fen);
  
  if (analysis.length > 0) {
    const topMove = analysis[0];
    const moveStr = describeMove(fen, topMove.move);
    const scoreStr = formatScore(topMove.analysis?.score, fen);
    
    let opponentResponse = '';
    if (topMove.analysis.pv && topMove.analysis.pv.length > 1) {
      const opMove = topMove.analysis.pv[1];
      if (typeof opMove === 'string') {
        opponentResponse = ` → ${opMove.substring(0, 2)}.${opMove.substring(2, 4)}`;
      }
    }
    
    showLabel(`${moveStr}${scoreStr ? ' · ' + scoreStr : ''}${opponentResponse ? ' then ' + opponentResponse : ''}`);
  }
}

function drawArrow(uci, flipped, color, id, moveType, score) {
  const board = getBoardEl();
  if (!board) return;
  
  const from = uci.slice(0, 2), to = uci.slice(2, 4);
  const [x1, y1] = squareCenter(from, flipped);
  const [x2, y2] = squareCenter(to, flipped);

  const len = Math.hypot(x2 - x1, y2 - y1);
  const ex = x2 - ((x2 - x1) / len) * 3.2, ey = y2 - ((y2 - y1) / len) * 3.2;
  
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
  
  svg.innerHTML = `
    <defs><marker id="cca-head-${id}" markerWidth="4" markerHeight="4" refX="1.2" refY="2" orient="auto" markerUnits="strokeWidth">
      <path d="M0,0 L4,2 L0,4 Z" fill="${color}"/></marker></defs>
    <line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="${color}"
      stroke-width="2.3" stroke-linecap="round" marker-end="url(#cca-head-${id})"/>`;
  
  getOverlay().appendChild(svg);
  
  addHighlight(to, `rgba(74, 222, 128, 0.3)`);
}

function pieceAt(fen, sq) {
  const rows = fen.split(' ')[0].split('/');
  const row = rows[8 - +sq[1]];
  let file = 0;
  for (const ch of row) {
    if (/\d/.test(ch)) file += +ch;
    else { if (file === sq.charCodeAt(0) - 97) return ch; file++; }
  }
  return null;
}

function formatScore(score, fen) {
  if (!score) return '';
  const sign = fen.split(' ')[1] === 'b' ? -1 : 1;
  const v = score.value * sign;
  if (score.type === 'mate') return v > 0 ? `#${Math.abs(v)} for White` : `#${Math.abs(v)} for Black`;
  return (v >= 0 ? '+' : '') + (v / 100).toFixed(2);
}

function describeMove(fen, uci) {
  const from = uci.slice(0, 2), to = uci.slice(2, 4), promo = uci[4];
  const piece = pieceAt(fen, from);
  const name = PIECE_NAMES[piece?.toLowerCase()] || 'Piece';
  let text = `Move ${name} ${from} → ${to}`;
  if (piece?.toLowerCase() === 'k' && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2) {
    text = `Castle ${to[0] === 'g' ? 'kingside' : 'queenside'} (King ${from} → ${to})`;
  }
  if (promo) text += ` = ${PIECE_NAMES[promo]}`;
  if (pieceAt(fen, to)) text += ` (takes ${PIECE_NAMES[pieceAt(fen, to).toLowerCase()]})`;
  return text;
}

function getBoardEl() {
  return document.querySelector('wc-chess-board, chess-board');
}

function getOverlay() {
  const board = getBoardEl();
  if (!board) return null;
  let ov = board.querySelector(':scope > .cca-overlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.className = 'cca-overlay';
    ov.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:200;';
    if (getComputedStyle(board).position === 'static') board.style.position = 'relative';
    board.appendChild(ov);
  }
  return ov;
}

function createMovesPanel(analysis, fen) {
  const board = getBoardEl();
  if (!board) return;
  
  const panel = document.createElement('div');
  panel.className = 'cca-moves-panel';
  panel.style.cssText = `
    position: absolute;
    bottom: 10px;
    left: 10px;
    background: rgba(0, 0, 0, 0.9);
    color: #fff;
    padding: 12px;
    border-radius: 8px;
    font-size: 11px;
    font-family: system-ui, sans-serif;
    max-width: 280px;
    border: 2px solid #81b64c;
    z-index: 1001;
    pointer-events: auto;
  `;
  
  let html = '<div style="font-weight: 700; margin-bottom: 8px; border-bottom: 1px solid #81b64c; padding-bottom: 6px;">📊 TOP 3 MOVES</div>';
  
  for (let i = 0; i < Math.min(3, analysis.length); i++) {
    const line = analysis[i];
    const moveStr = `${line.move.substring(0, 2)}${line.move.substring(2, 4)}`;
    const evalStr = line.analysis.score.type === 'mate' 
      ? `M${line.analysis.score.value}`
      : (line.analysis.score.value / 100).toFixed(2);
    
    const color = i === 0 ? '#4ade80' : `rgba(74, 222, 128, ${0.8 - i * 0.15})`;
    const rank = i === 0 ? '🏆' : `#${i + 1}`;
    
    const scoreSign = line.analysis.score.value >= 0 ? '+' : '';
    
    let lineHtml = '';
    if (line.analysis.pv && line.analysis.pv.length > 0) {
      let currentScore = line.analysis.score.value;
      for (let j = 0; j < Math.min(3, line.analysis.pv.length); j++) {
        const mv = line.analysis.pv[j];
        if (typeof mv === 'string') {
          const isYourMove = j % 2 === 0;
          if (isYourMove) {
            const mvStr = `${mv.substring(0, 2)}${mv.substring(2, 4)}`;
            const mvScore = (currentScore / 100).toFixed(2);
            const mvSign = currentScore >= 0 ? '+' : '';
            lineHtml += `🟢${mvStr} <span style="color: #4ade80; font-weight: 600; font-size: 10px;">${mvSign}${mvScore}</span>  `;
          } else {
            currentScore = -currentScore;
          }
        }
      }
    }
    
    html += `
      <div style="margin: 6px 0; padding: 6px; border-left: 3px solid ${color}; padding-left: 8px;">
        <div style="color: ${color}; font-weight: 700; display: flex; gap: 6px; align-items: center;">
          <span>${rank}</span>
          <span style="color: #fff; font-family: monospace;">${moveStr}</span>
          <span style="color: #aaa; font-size: 10px; font-weight: 600;">${scoreSign}${evalStr}</span>
        </div>
        <div style="color: #ccc; font-size: 9px; margin-top: 3px; margin-left: 24px; font-family: monospace;">
          ${lineHtml || '...'}
        </div>
      </div>
    `;
  }
  
  panel.innerHTML = html;
  getOverlay().appendChild(panel);
}

function clearOverlay() {
  document.querySelectorAll('.cca-overlay, .cca-highlight, .cca-moves-panel').forEach((el) => el.remove());
}

function showLabel(text) {
  const ov = getOverlay();
  if (!ov) return;
  let label = ov.querySelector('.cca-label');
  if (!label) {
    label = document.createElement('div');
    label.className = 'cca-label';
    label.style.cssText = [
      'position:absolute', 'left:50%', 'top:6px', 'transform:translateX(-50%)',
      'background:rgba(20,20,20,0.95)', 'color:#fff', 'font:600 14px/1.4 system-ui,sans-serif',
      'padding:8px 14px', 'border-radius:8px', 'white-space:normal', 'max-width:85%',
      'box-shadow:0 4px 12px rgba(0,0,0,0.6)', 'border:2px solid #81b64c',
      'z-index:1000', 'text-align:center'
    ].join(';');
    ov.appendChild(label);
  }
  label.textContent = text;
  label.style.display = 'block';
}

function squareCenter(sq, flipped) {
  const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1;
  const col = flipped ? 7 - f : f;
  const row = flipped ? r : 7 - r;
  return [col * 12.5 + 6.25, row * 12.5 + 6.25];
}

function drawBestMove(fen, uci, score) {
  clearOverlay();
  const board = getBoardEl();
  if (!board) return;
  const flipped = board.classList.contains('flipped');
  const from = uci.slice(0, 2), to = uci.slice(2, 4);

  addHighlight(from, 'rgba(129, 182, 76, 0.55)');
  addHighlight(to, 'rgba(129, 182, 76, 0.85)');

  const [x1, y1] = squareCenter(from, flipped);
  const [x2, y2] = squareCenter(to, flipped);
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ex = x2 - ((x2 - x1) / len) * 3.2, ey = y2 - ((y2 - y1) / len) * 3.2;
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
  svg.innerHTML = `
    <defs><marker id="cca-head" markerWidth="4" markerHeight="4" refX="1.2" refY="2" orient="auto" markerUnits="strokeWidth">
      <path d="M0,0 L4,2 L0,4 Z" fill="rgba(129,182,76,0.95)"/></marker></defs>
    <line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="rgba(129,182,76,0.9)"
      stroke-width="2.3" stroke-linecap="round" marker-end="url(#cca-head)"/>`;
  getOverlay().appendChild(svg);

  const s = formatScore(score, fen);
  showLabel(`${describeMove(fen, uci)}${s ? ' · ' + s : ''}`);
}

function requestFreshState(timeoutMs = 400) {
  return new Promise((resolve) => {
    const before = latest;
    const onMsg = (e) => {
      if (e.source !== window || e.data?.src !== SRC || e.data.type !== 'state') return;
      window.removeEventListener('message', onMsg);
      resolve(e.data.state);
    };
    window.addEventListener('message', onMsg);
    window.postMessage({ src: SRC, type: 'request' }, location.origin);
    setTimeout(() => { window.removeEventListener('message', onMsg); resolve(before); }, timeoutMs);
  });
}


function isAnalysisPage() {
  return /^\/(analysis|game\/.*review|.*\/review)/.test(location.pathname);
}

function readFenFromDom() {
  const board = document.querySelector('wc-chess-board, chess-board');
  if (!board) return null;
  const grid = Array.from({ length: 8 }, () => Array(8).fill(null));
  let count = 0;
  for (const p of board.querySelectorAll('.piece')) {
    const cls = [...p.classList];
    const type = cls.find((c) => /^[wb][prnbqk]$/.test(c));
    const sq = cls.find((c) => /^square-[1-8][1-8]$/.test(c));
    if (!type || !sq) continue;
    const file = +sq[7] - 1;
    const rank = +sq[8] - 1;
    grid[7 - rank][file] = type[0] === 'w' ? type[1].toUpperCase() : type[1];
    count++;
  }
  if (count < 2) return null;
  const placement = grid.map((row) => {
    let s = '', empty = 0;
    for (const c of row) {
      if (c) { if (empty) { s += empty; empty = 0; } s += c; } else empty++;
    }
    return s + (empty || '');
  }).join('/');

  const castling = [
    grid[7][4] === 'K' && grid[7][7] === 'R' ? 'K' : '',
    grid[7][4] === 'K' && grid[7][0] === 'R' ? 'Q' : '',
    grid[0][4] === 'k' && grid[0][7] === 'r' ? 'k' : '',
    grid[0][4] === 'k' && grid[0][0] === 'r' ? 'q' : '',
  ].join('') || '-';
  return `${placement} w ${castling} - 0 1`;
}


async function getPosition() {
  const state = await requestFreshState();
  if (state?.found) {
    
    if (state.fen) return { fen: state.fen, source: 'game', mode: state.mode, flipped: state.flipped };
  }
  if (isAnalysisPage()) {
    const fen = readFenFromDom();
    if (fen) return { fen, source: 'dom', approximate: true };
  }
  return { error: 'No chess board found on this page.' };
}



function squareClass(sq) {
  if (!/^[a-h][1-8]$/.test(sq)) return null;
  return `square-${sq.charCodeAt(0) - 96}${sq[1]}`;
}

function clearHighlights() {
  document.querySelectorAll('.cca-highlight').forEach((el) => el.remove());
}

function addHighlight(sq, color) {
  const board = document.querySelector('wc-chess-board, chess-board');
  const cls = squareClass(sq);
  if (!board || !cls) return;
  const el = document.createElement('div');
  el.className = `cca-highlight highlight ${cls}`;
  el.style.cssText = `background-color:${color};opacity:1;pointer-events:none;`;
  board.appendChild(el);
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getPosition') {
    getPosition().then(sendResponse);
    return true; // async response
  }
  if (request.action === 'showBestMove') {
    if (request.fen && request.move) {
      pendingFen = request.fen;
      drawBestMove(request.fen, request.move, request.score);
    }
    sendResponse({ success: true });
    return;
  }
  if (request.action === 'ping') {
    sendResponse({ alive: true, hasState: !!latest });
    return;
  }
  if (request.action === 'highlightSquare') {
    clearHighlights();
    addHighlight(request.square, 'rgba(255, 255, 0, 0.5)');
    sendResponse({ success: true });
  } else if (request.action === 'highlightMoves') {
    clearHighlights();
    (request.moves || []).forEach((sq, i) => addHighlight(sq, `rgba(100, 200, 100, ${Math.max(0.2, 0.7 - i * 0.15)})`));
    sendResponse({ success: true });
  } else if (request.action === 'clearHighlights') {
    clearHighlights();
    sendResponse({ success: true });
  }
});
})();
