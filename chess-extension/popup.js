// Popup script - handles UI interactions with backend

let currentFen = null;
let currentAnalysis = null;
let evalChart = null;
let moveHistory = [];
let historyChart = null;

// DOM elements
const analyzeBtn = document.getElementById('analyzeBtn');
const getOpeningBtn = document.getElementById('getOpeningBtn');
const analyzeGameBtn = document.getElementById('analyzeGameBtn');
const loadingDiv = document.getElementById('loading');
const loadingText = document.getElementById('loadingText');
const resultsDiv = document.getElementById('results');
const errorDiv = document.getElementById('error');
const evalScore = document.getElementById('eval');
const bestMoveDiv = document.getElementById('bestMove');
const moveEval = document.getElementById('moveEval');
const movesList = document.getElementById('movesList');
const fenInput = document.getElementById('fenInput');
const copyFenBtn = document.getElementById('copyFenBtn');
const clearBtn = document.getElementById('clearBtn');
const depthSlider = document.getElementById('depthSlider');
const depthValue = document.getElementById('depthValue');
const multiLineSlider = document.getElementById('multiLineSlider');
const multiLineValue = document.getElementById('multiLineValue');
const threadsSlider = document.getElementById('threadsSlider');
const threadsValue = document.getElementById('threadsValue');
const hashSlider = document.getElementById('hashSlider');
const hashValue = document.getElementById('hashValue');
const applySettingsBtn = document.getElementById('applySettingsBtn');
const restartEngineBtn = document.getElementById('restartEngineBtn');
const backendStatus = document.getElementById('backendStatus');
const pgnInput = document.getElementById('pgnInput');
const gameResults = document.getElementById('gameResults');
const tabButtons = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

// Tab switching
tabButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.getAttribute('data-tab');
    
    // Update active button
    tabButtons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    
    // Update active content
    tabContents.forEach(content => content.classList.remove('active'));
    document.getElementById(`${tab}-tab`).classList.add('active');
  });
});

// Show loading state
function showLoading(text = 'Analyzing position...') {
  hideAll();
  loadingText.textContent = text;
  loadingDiv.style.display = 'block';
}

// Show error
function showError(message) {
  hideAll();
  errorDiv.textContent = message;
  errorDiv.style.display = 'block';
}

// Hide all results
function hideAll() {
  loadingDiv.style.display = 'none';
  resultsDiv.style.display = 'none';
  errorDiv.style.display = 'none';
  gameResults.style.display = 'none';
}

// Hide all results
function hideAll() {
  loadingDiv.style.display = 'none';
  resultsDiv.style.display = 'none';
  errorDiv.style.display = 'none';
  gameResults.style.display = 'none';
}

// Check backend status
async function checkBackendStatus() {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'engineInfo' });
    if (response && response.ready) {
      backendStatus.textContent = '✓ Backend Ready';
      backendStatus.style.color = '#4ade80';
    } else {
      backendStatus.textContent = '⏳ Backend Initializing...';
      backendStatus.style.color = '#fbbf24';
    }
  } catch (error) {
    backendStatus.textContent = '✗ Backend Unavailable';
    backendStatus.style.color = '#f87171';
  }
}

// Read the current board from the chess.com tab. Throws with a readable message.
async function getBoardPosition() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url?.includes('chess.com')) throw new Error('Not on chess.com - navigate to chess.com first');
  // 1) Ask the content script (fast path, uses page-hook.js).
  const response = await new Promise((resolve) => {
    const timeoutId = setTimeout(() => resolve(null), 2000);
    chrome.tabs.sendMessage(tab.id, { action: 'getPosition' }, (res) => {
      clearTimeout(timeoutId);
      resolve(chrome.runtime.lastError ? null : res);
    });
  });
  if (response?.fen) return response.fen;
  if (response?.blocked) throw new Error(response.error);

  // 2) Fallback: read the board straight from the page. Works even if the
  //    content scripts aren't there yet (e.g. extension reloaded, page not refreshed).
  const direct = await readBoardDirectly(tab.id);
  if (direct?.fen) return direct.fen;
  if (direct?.blocked) throw new Error('Board detection is off during games against people (chess.com Fair Play). It works vs bots, on the Analysis board, and after a game ends.');
  throw new Error('No chess board found on this page. Open a game, a bot game or the Analysis board, then try again.');
}

async function readBoardDirectly(tabId) {
  try {
    const [res] = await chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN',
      func: () => {
        for (const board of document.querySelectorAll('wc-chess-board, chess-board')) {
          const game = board.game;
          if (typeof game?.getFEN === 'function') {
            return { fen: game.getFEN() };
          }
        }
        return null;
      },
    });
    return res?.result ?? null;
  } catch {
    return null;
  }
}

// Analyze position
async function analyzePosition() {
  try {
    showLoading('Reading board from chess.com...');
    console.log('🚀 analyzePosition called');
    
    let fen;
    try {
      fen = await getBoardPosition();
    } catch (error) {
      showError(error.message);
      return;
    }

    currentFen = fen;
    showLoading('Analyzing with Stockfish...');
    
    const depth = parseInt(depthSlider.value);
    console.log('🔍 Sending analysis request, depth:', depth);

    const response = await chrome.runtime.sendMessage({
      action: 'analyze',
      fen: currentFen,
      depth,
      moveTime: 1500 // never wait more than 1.5 s
    });

    console.log('✅ Analysis response:', response);

    if (response.error) {
      throw new Error(response.error);
    }

    displayAnalysis(response);
    addToMoveHistory(currentFen, response);
    drawOnBoard(currentFen, response);
  } catch (error) {
    console.error('❌ Error:', error);
    showError(error.message || 'Analysis failed');
  }
}

// Display analysis results
function displayAnalysis(analysis) {
  hideAll();
  
  if (!analysis.analysis || analysis.analysis.length === 0) {
    showError('No analysis data received');
    return;
  }

  fenInput.value = currentFen;
  currentAnalysis = analysis;

  // Display best move and evaluation
  const firstLine = analysis.analysis[0];
  if (firstLine) {
    const move = firstLine.move;
    const eval_ = firstLine.analysis.score;
    
    // Format evaluation
    if (eval_.type === 'mate') {
      evalScore.textContent = `M${eval_.value}`;
      evalScore.className = eval_.value > 0 ? 'eval-score' : 'eval-score negative';
    } else {
      const cp = eval_.value / 100;
      evalScore.textContent = (cp >= 0 ? '+' : '') + cp.toFixed(2);
      evalScore.className = cp >= 0 ? 'eval-score' : 'eval-score negative';
    }

    bestMoveDiv.textContent = `${move.substring(0, 2)} → ${move.substring(2, 4)}`;
    moveEval.textContent = `Depth ${firstLine.analysis.depth}`;
  }

  // Show only top 3 moves with scores in the line
  movesList.innerHTML = '';
  
  for (let i = 0; i < Math.min(3, analysis.analysis.length); i++) {
    const line = analysis.analysis[i];
    const moveStr = `${line.move.substring(0, 2)} → ${line.move.substring(2, 4)}`;
    const evalStr = line.analysis.score.type === 'mate' 
      ? `M${line.analysis.score.value}`
      : (line.analysis.score.value / 100).toFixed(2);
    
    // Create main move container
    const li = document.createElement('li');
    li.className = i === 0 ? 'best-move' : 'alt-move';
    li.style.borderLeft = i === 0 ? '4px solid #4ade80' : `4px solid rgba(74, 222, 128, ${1 - i * 0.15})`;
    
    // Rank label
    const rankLabel = i === 0 ? '🏆 TOP' : `#${i + 1}`;
    
    // Main move line with evaluation
    li.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
        <div>
          <span style="font-weight: 600; color: #60a5fa;">${rankLabel}</span>
          <span class="move-notation" style="margin: 0 8px; font-weight: 600; font-size: 14px;">${moveStr}</span>
          <span class="move-eval" style="font-size: 13px; font-weight: 600; color: #4ade80;">${(line.analysis.score.value >= 0 ? '+' : '')}${evalStr}</span>
        </div>
      </div>
    `;
    
    // Show principal variation with inline scores for each of your moves
    if (line.analysis.pv && line.analysis.pv.length > 0) {
      const pvDiv = document.createElement('div');
      pvDiv.style.cssText = 'font-size: 10px; color: #aaa; margin-top: 4px; padding-top: 4px; border-top: 1px solid rgba(100,100,100,0.2); line-height: 1.6; font-family: monospace;';
      
      let pvHtml = '';
      let currentScore = line.analysis.score.value;
      
      for (let j = 0; j < Math.min(3, line.analysis.pv.length); j++) {
        const mv = line.analysis.pv[j];
        if (typeof mv === 'string') {
          // Only show your moves (even indices are your moves in PV)
          const isYourMove = j % 2 === 0;
          if (isYourMove) {
            const moveDisplay = `${mv.substring(0, 2)}${mv.substring(2, 4)}`;
            const scoreDisplay = currentScore >= 0 ? '+' : '';
            const scoreValue = (currentScore / 100).toFixed(2);
            pvHtml += `🟢${moveDisplay} <span style="color: #4ade80; font-weight: 600;">${scoreDisplay}${scoreValue}</span>  `;
          } else {
            // Update score after opponent move (flip perspective)
            currentScore = -currentScore;
          }
        }
      }
      
      pvDiv.innerHTML = pvHtml;
      li.appendChild(pvDiv);
    }
    
    movesList.appendChild(li);
  }

  // Show opening info if available
  if (analysis.opening) {
    document.getElementById('openingInfo').style.display = 'block';
    document.getElementById('openingName').textContent = analysis.opening.name;
    document.getElementById('openingEco').textContent = analysis.opening.eco;
  } else {
    document.getElementById('openingInfo').style.display = 'none';
  }

  // Show endgame info if available
  if (analysis.endgame) {
    const endgameDiv = document.getElementById('endgameInfo');
    if (!endgameDiv) {
      const newDiv = document.createElement('div');
      newDiv.id = 'endgameInfo';
      newDiv.className = 'endgame-info';
      resultsDiv.appendChild(newDiv);
    }
    const info = analysis.endgame;
    document.getElementById('endgameInfo').innerHTML = `
      <label>Endgame Pattern</label>
      <div>
        <strong>${info.type}</strong>
        <span class="assessment">${info.assessment}</span>
      </div>
      <small>${info.tips.join(' • ')}</small>
    `;
    document.getElementById('endgameInfo').style.display = 'block';
  }

  resultsDiv.style.display = 'block';
  updateEvalChart();
}

// Add to move history
function addToMoveHistory(fen, analysis) {
  if (!analysis.analysis || analysis.analysis.length === 0) return;
  
  const firstLine = analysis.analysis[0];
  const eval_ = firstLine.analysis.score;
  const evalNum = eval_.type === 'mate' 
    ? (eval_.value > 0 ? 10 : -10)
    : eval_.value / 100;

  moveHistory.push({
    fen: fen,
    move: firstLine.move,
    evaluation: evalNum,
    depth: firstLine.analysis.depth,
    timestamp: new Date().toLocaleTimeString()
  });

  if (moveHistory.length > 50) {
    moveHistory = moveHistory.slice(-50);
  }

  updateHistoryChart();
}

// Update evaluation chart
function updateEvalChart() {
  if (!currentAnalysis || currentAnalysis.analysis.length === 0) return;

  const ctx = document.getElementById('evalChart');
  if (!ctx) {
    console.log('Chart container not found, skipping chart');
    return;
  }

  try {
    const labels = currentAnalysis.analysis.map((_, i) => `${i + 1}`);
    const data = currentAnalysis.analysis.map(line => {
      return line.analysis.score.type === 'mate' 
        ? (line.analysis.score.value > 0 ? 10 : -10)
        : line.analysis.score.value / 100;
    });

    if (evalChart) {
      evalChart.destroy();
    }

    // Check if Chart library is available
    if (typeof Chart === 'undefined') {
      console.log('Chart.js not loaded yet, skipping chart');
      return;
    }

    const canvasContext = ctx.getContext('2d');
    evalChart = new Chart(canvasContext, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Evaluation',
          data,
          borderColor: '#2563eb',
          backgroundColor: 'rgba(37, 99, 235, 0.1)',
          borderWidth: 2,
          fill: true,
          pointRadius: 3,
          pointBackgroundColor: '#2563eb',
          tension: 0.3
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          y: {
            beginAtZero: true,
            max: 5,
            min: -5
          }
        }
      }
    });
  } catch (error) {
    console.error('Chart error:', error);
  }
}

// Update history chart
function updateHistoryChart() {
  if (moveHistory.length === 0) return;

  const ctx = document.getElementById('historyChart');
  if (!ctx) return;

  const labels = moveHistory.map(m => m.timestamp);
  const data = moveHistory.map(m => m.evaluation);

  if (historyChart) {
    historyChart.destroy();
  }

  historyChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Position Evaluation',
        data,
        borderColor: '#7c3aed',
        backgroundColor: 'rgba(124, 58, 237, 0.1)',
        borderWidth: 2,
        fill: true,
        pointRadius: 4,
        pointBackgroundColor: '#7c3aed',
        pointHoverBackgroundColor: '#a78bfa',
        tension: 0.3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          beginAtZero: true,
          title: { display: true, text: 'Centipawns' }
        }
      }
    }
  });
}

// Analyze game
async function analyzeGame() {
  try {
    const pgn = pgnInput.value.trim();
    if (!pgn) {
      showError('Please paste a PGN');
      return;
    }

    showLoading('Analyzing game... This may take a while');
    
    const depth = parseInt(depthSlider.value);
    const response = await chrome.runtime.sendMessage({
      action: 'analyzeGame',
      pgn,
      depth
    });

    if (response.error) {
      throw new Error(response.error);
    }

    displayGameAnalysis(response);
  } catch (error) {
    showError(error.message || 'Game analysis failed');
  }
}

// Display game analysis results
function displayGameAnalysis(analysis) {
  hideAll();
  
  // Update stats
  document.getElementById('accuracy').textContent = analysis.stats.accuracy + '%';
  document.getElementById('bestMoveCount').textContent = analysis.stats.bestMoves;
  document.getElementById('blunderCount').textContent = analysis.stats.blunders;
  document.getElementById('mistakeCount').textContent = analysis.stats.mistakes;

  // Display critical moves
  const criticalMoves = analysis.moves.filter(m => m.classification !== 'best');
  const criticalList = document.getElementById('criticalMovesList');
  criticalList.innerHTML = '';

  for (const move of criticalMoves.slice(0, 10)) {
    const li = document.createElement('li');
    const moveNum = move.isWhite ? `${move.moveNumber}.` : `${move.moveNumber}...`;
    const evalDrop = (move.evalDrop / 100).toFixed(2);
    
    li.innerHTML = `
      <strong>${moveNum} ${move.move}</strong> - ${move.classification.toUpperCase()} (eval drop: ${evalDrop})
    `;
    li.style.borderLeftColor = move.classification === 'blunder' ? '#dc2626' : '#f59e0b';
    
    criticalList.appendChild(li);
  }

  gameResults.style.display = 'block';
}

// Settings
depthSlider.addEventListener('input', e => {
  depthValue.textContent = e.target.value;
});

multiLineSlider.addEventListener('input', e => {
  multiLineValue.textContent = e.target.value;
});

threadsSlider.addEventListener('input', e => {
  threadsValue.textContent = e.target.value;
});

hashSlider.addEventListener('input', e => {
  hashValue.textContent = e.target.value;
});

// Analysis mode selector
document.getElementById('analysisMode').addEventListener('change', (e) => {
  const valueUnit = document.getElementById('analysisValueUnit');
  const valueInput = document.getElementById('analysisValue');
  
  switch(e.target.value) {
    case 'depth':
      valueUnit.textContent = 'plies';
      valueInput.value = 20;
      valueInput.min = 10;
      valueInput.max = 30;
      break;
    case 'time':
      valueUnit.textContent = 'ms';
      valueInput.value = 2000;
      valueInput.min = 100;
      valueInput.max = 10000;
      valueInput.step = 100;
      break;
    case 'nodes':
      valueUnit.textContent = 'nodes';
      valueInput.value = 1000000;
      valueInput.min = 1000;
      valueInput.max = 100000000;
      valueInput.step = 100000;
      break;
  }
});

applySettingsBtn.addEventListener('click', async () => {
  try {
    const mode = document.getElementById('analysisMode').value;
    const value = parseInt(document.getElementById('analysisValue').value);
    
    const options = {
      'Threads': threadsSlider.value,
      'Hash': hashSlider.value,
      'MultiPV': multiLineSlider.value
    };
    
    await chrome.runtime.sendMessage({
      action: 'setOptions',
      options
    });
    
    // Store analysis mode preference
    chrome.storage.sync.set({
      analysisMode: mode,
      analysisValue: value,
      ...options
    });
    
    showError('✓ Settings applied successfully');
    setTimeout(() => hideAll(), 2000);
  } catch (error) {
    showError('Failed to apply settings: ' + error.message);
  }
});

restartEngineBtn.addEventListener('click', async () => {
  try {
    showLoading('Restarting engine...');
    await chrome.runtime.sendMessage({ action: 'restartEngine' });
    checkBackendStatus();
    setTimeout(() => hideAll(), 2000);
  } catch (error) {
    showError('Failed to restart engine');
  }
});

// Performance test
document.getElementById('perftBtn').addEventListener('click', async () => {
  try {
    if (!currentFen) {
      currentFen = await getBoardPosition();
    }

    showLoading('Running performance test...');
    
    const response = await chrome.runtime.sendMessage({
      action: 'perft',
      fen: currentFen,
      depth: 5
    });

    if (response.error) {
      throw new Error(response.error);
    }

    displayAdvancedResults(`
      Performance Test Results:
      ━━━━━━━━━━━━━━━━━━━━━━━━━━
      Nodes: ${response.nodes.toLocaleString()}
      Time: ${response.time}ms
      NPS: ${(response.nps / 1000000).toFixed(2)}M
      Depth: ${response.depth}
    `);
  } catch (error) {
    showError(error.message || 'Performance test failed');
  }
});

function displayAdvancedResults(text) {
  hideAll();
  document.getElementById('advancedResults').style.display = 'block';
  document.getElementById('advancedOutput').textContent = text;
  resultsDiv.style.display = 'block';
}

// Copy FEN
copyFenBtn.addEventListener('click', () => {
  navigator.clipboard.writeText(fenInput.value);
  copyFenBtn.textContent = '✓ Copied!';
  setTimeout(() => {
    copyFenBtn.textContent = '📋 Copy FEN';
  }, 2000);
});

// Clear
clearBtn.addEventListener('click', () => {
  hideAll();
  currentFen = null;
  movesList.innerHTML = '';
});

// Get opening info
document.getElementById('getOpeningBtn').addEventListener('click', async () => {
  try {
    if (!currentFen) {
      showError('Analyze a position first to get opening info');
      return;
    }
    
    showLoading('Looking up opening...');
    
    const response = await chrome.runtime.sendMessage({
      action: 'getOpeningInfo',
      fen: currentFen
    });

    if (response && response.name) {
      document.getElementById('openingInfo').style.display = 'block';
      document.getElementById('openingName').textContent = response.name;
      document.getElementById('openingEco').textContent = response.eco;
      hideAll();
      resultsDiv.style.display = 'block';
    } else {
      showError('Position not in opening book');
    }
  } catch (error) {
    showError(error.message);
  }
});

// Button listeners
analyzeBtn.addEventListener('click', analyzePosition);
analyzeGameBtn.addEventListener('click', analyzeGame);

// Manual FEN input
document.getElementById('analyzeFenBtn').addEventListener('click', async () => {
  const fen = document.getElementById('fenManualInput').value.trim();
  if (!fen) {
    showError('Please paste a FEN position');
    return;
  }
  
  currentFen = fen;
  try {
    showLoading('Analyzing FEN position...');
    const depth = parseInt(depthSlider.value);
    const response = await chrome.runtime.sendMessage({
      action: 'analyze',
      fen: currentFen,
      depth,
      moveTime: 1500 // never wait more than 1.5 s
    });

    if (response.error) {
      throw new Error(response.error);
    }

    displayAnalysis(response);
    addToMoveHistory(currentFen, response);
  } catch (error) {
    showError(error.message || 'Analysis failed');
  }
});

// Make sure the board overlay scripts are running in the chess.com tab.
// (They only auto-load on a fresh page load; this covers tabs that were open
// before the extension was installed or reloaded.)
async function ensureBoardScripts() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url?.includes('chess.com')) return null;
  const alive = await new Promise((resolve) => {
    chrome.tabs.sendMessage(tab.id, { action: 'ping' }, (res) => resolve(!chrome.runtime.lastError && res?.alive));
  });
  if (!alive) await chrome.runtime.sendMessage({ action: 'ensureInjected', tabId: tab.id });
  return tab;
}

// After "Analyze Position", draw the best move on the board right away.
async function drawOnBoard(fen, response) {
  const line = response?.analysis?.[0];
  if (!line?.move || !showOnBoardToggle.checked) return;
  const tab = await ensureBoardScripts();
  if (!tab) return;
  chrome.tabs.sendMessage(tab.id, { action: 'showBestMove', fen, move: line.move, score: line.analysis?.score }, () => void chrome.runtime.lastError);
}

// Initialize
checkBackendStatus();
setInterval(checkBackendStatus, 5000);
ensureBoardScripts();

console.log('✓ Popup script loaded');

// On-board best-move overlay toggle (content.js reads this setting)
const showOnBoardToggle = document.getElementById('showOnBoardToggle');
chrome.storage.sync.get(['showOnBoard'], (s) => {
  showOnBoardToggle.checked = s.showOnBoard !== false;
});
showOnBoardToggle.addEventListener('change', () => {
  chrome.storage.sync.set({ showOnBoard: showOnBoardToggle.checked });
});
