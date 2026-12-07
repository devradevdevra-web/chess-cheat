// Background service worker - communicates with local backend

const BACKEND_URL = 'http://localhost:3000';
let backendReady = false;
let currentAnalysis = null;

// Initialize backend connection
async function initBackend() {
  try {
    const response = await fetch(`${BACKEND_URL}/health`);
    if (response.ok) {
      backendReady = true;
      console.log('✓ Connected to backend');
      
      // Initialize engines
      const initResponse = await fetch(`${BACKEND_URL}/init`, { method: 'POST' });
      if (initResponse.ok) {
        console.log('✓ Engines initialized');
      }
    }
  } catch (error) {
    console.error('Backend not available:', error);
    backendReady = false;
  }
}

// Listen for messages from popup and content script
// Returning true keeps the message channel open until sendResponse is called,
// which is what lets async handlers reply (an async listener alone doesn't).
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'positionChanged') return false;
  if (request.action === 'ensureInjected') {
    ensureInjected(request.tabId).then((ok) => sendResponse({ ok }));
    return true;
  }
  handleMessage(request, sendResponse);
  return true;
});

async function handleMessage(request, sendResponse) {
  try {
    if (request.action === 'analyze') {
      const result = await analyzePosition(request.fen, request.depth || 20, request);
      sendResponse(result);
    } else if (request.action === 'getBestMoves') {
      const result = await getBestMoves(request.fen, request.count || 5);
      sendResponse(result);
    } else if (request.action === 'evaluate') {
      const result = await evaluatePosition(request.fen);
      sendResponse(result);
    } else if (request.action === 'analyzeGame') {
      const result = await analyzeGame(request.pgn, request.depth || 18);
      sendResponse(result);
    } else if (request.action === 'getOpeningInfo') {
      const result = await getOpeningInfo(request.fen);
      sendResponse(result);
    } else if (request.action === 'engineInfo') {
      const result = await getEngineInfo();
      sendResponse(result);
    } else {
      sendResponse({ error: `Unknown action: ${request.action}` });
    }
  } catch (error) {
    console.error('Error processing request:', error);
    sendResponse({ error: error.message });
  }
}

async function analyzePosition(fen, depth = 20, opts = {}) {
  if (!backendReady) await initBackend();

  try {
    const response = await fetch(`${BACKEND_URL}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fen,
        depth,
        multiLine: opts.multiLine || 3,
        moveTime: opts.moveTime || 2000,   // hard cap in ms, whichever comes first
        latestOnly: !!opts.latestOnly      // board overlay: newest position wins
      })
    });

    if (response.status === 409) return { superseded: true };
    if (response.ok) {
      currentAnalysis = await response.json();
      return currentAnalysis;
    } else {
      throw new Error(await response.text());
    }
  } catch (error) {
    console.error('Analysis error:', error);
    throw error;
  }
}

async function getBestMoves(fen, count = 5) {
  if (!backendReady) await initBackend();

  try {
    const response = await fetch(`${BACKEND_URL}/best-moves`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fen, count, depth: 20 })
    });

    if (response.ok) {
      return await response.json();
    } else {
      throw new Error(await response.text());
    }
  } catch (error) {
    console.error('Best moves error:', error);
    throw error;
  }
}

async function evaluatePosition(fen) {
  if (!backendReady) await initBackend();

  try {
    const response = await fetch(`${BACKEND_URL}/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fen, depth: 15 })
    });

    if (response.ok) {
      return await response.json();
    } else {
      throw new Error(await response.text());
    }
  } catch (error) {
    console.error('Evaluation error:', error);
    throw error;
  }
}

async function analyzeGame(pgn, depth = 18) {
  if (!backendReady) await initBackend();

  try {
    const response = await fetch(`${BACKEND_URL}/analyze-game`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pgn, depth })
    });

    if (response.ok) {
      return await response.json();
    } else {
      throw new Error(await response.text());
    }
  } catch (error) {
    console.error('Game analysis error:', error);
    throw error;
  }
}

async function getOpeningInfo(fen) {
  if (!backendReady) await initBackend();

  try {
    const response = await fetch(`${BACKEND_URL}/opening-info`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fen })
    });

    if (response.ok) {
      return await response.json();
    } else {
      return null;
    }
  } catch (error) {
    console.error('Opening info error:', error);
    return null;
  }
}

async function getEngineInfo() {
  if (!backendReady) await initBackend();

  try {
    const response = await fetch(`${BACKEND_URL}/engine-info`);
    if (response.ok) {
      return await response.json();
    }
  } catch (error) {
    console.error('Engine info error:', error);
  }
  return null;
}

// Initialize on background start
chrome.runtime.onInstalled.addListener(() => {
  initBackend();
  injectIntoOpenTabs();
});
chrome.runtime.onStartup.addListener(injectIntoOpenTabs);

// Manifest content scripts only load on a fresh page load, so tabs that were
// already open when the extension was installed/reloaded wouldn't get the
// board overlay until refreshed. Inject into them directly. Both scripts guard
// against running twice.
async function ensureInjected(tabId) {
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['page-hook.js'], world: 'MAIN' });
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    return true;
  } catch (e) {
    console.warn('Inject failed for tab', tabId, e.message);
    return false;
  }
}

async function injectIntoOpenTabs() {
  const tabs = await chrome.tabs.query({ url: 'https://www.chess.com/*' });
  await Promise.all(tabs.map((t) => ensureInjected(t.id)));
}

// Keep trying to connect
setInterval(() => {
  if (!backendReady) {
    initBackend();
  }
}, 5000);

console.log('✓ Background service worker loaded');
