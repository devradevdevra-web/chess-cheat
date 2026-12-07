import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { StockfishEngine } from './engine.js';
import { OpeningBook } from './openingBook.js';
import { EndgameTablebases } from './endgameTablebases.js';
import { GameAnalyzer } from './analyzer.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const STOCKFISH_PATH = process.env.STOCKFISH_PATH || 'C:\\Users\\timbe\\Desktop\\Cloudflared\\stockfish-windows-x86-64-universal.exe';

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// One line per request, e.g. "POST /analyze [board overlay] 200 452ms"
app.use((req, res, next) => {
  if (req.path === '/health') return next();
  const start = Date.now();
  res.on('finish', () => {
    const who = req.path === '/analyze' ? (req.body?.latestOnly ? ' [board overlay]' : ' [popup]') : '';
    console.log(`${req.method} ${req.path}${who} ${res.statusCode} ${Date.now() - start}ms`);
  });
  next();
});

// Initialize engines
let engine = null;
let openingBook = null;
let endgameDB = null;
let analyzer = null;

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    stockfish: engine ? 'ready' : 'initializing',
    version: '1.0.0',
    openingBookSize: openingBook ? openingBook.getStats() : null,
    endgameDatabases: endgameDB ? endgameDB.getAllTablebases().length : 0
  });
});

// Load Stockfish, the opening book and endgame data once. Shared by startup,
// /init and the middleware below, so concurrent callers wait on the same load.
let initPromise = null;
function ensureInit() {
  if (!initPromise) {
    initPromise = (async () => {
      if (!engine) {
        const e = new StockfishEngine(STOCKFISH_PATH);
        await e.init();
        engine = e;
      }
      if (!openingBook) {
        const b = new OpeningBook();
        await b.load();
        openingBook = b;
      }
      if (!endgameDB) endgameDB = new EndgameTablebases();
      if (!analyzer) analyzer = new GameAnalyzer(engine, openingBook);
    })().catch((err) => {
      initPromise = null; // allow a retry on the next request
      throw err;
    });
  }
  return initPromise;
}

// Every route except these needs the engine: load it on demand instead of
// answering 400 "Engine not initialized".
const NO_INIT = new Set(['/health', '/init', '/shutdown']);
app.use(async (req, res, next) => {
  if (NO_INIT.has(req.path)) return next();
  try {
    await ensureInit();
    next();
  } catch (error) {
    console.error('Init error:', error);
    res.status(503).json({ error: `Stockfish failed to start: ${error.message}` });
  }
});

// Initialize engines
app.post('/init', async (req, res) => {
  try {
    await ensureInit();
    res.json({
      success: true, 
      message: 'Engines initialized',
      stats: {
        openingBook: openingBook.getStats(),
        endgameDatabases: endgameDB.getAllTablebases().length
      }
    });
  } catch (error) {
    console.error('Init error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Analyze position
app.post('/analyze', async (req, res) => {
  try {
    if (!engine) {
      return res.status(400).json({ error: 'Engine not initialized. Call /init first' });
    }

    const { fen, depth = 20, multiLine = 3, moveTime = 2000, latestOnly = false } = req.body;

    if (!fen) {
      return res.status(400).json({ error: 'FEN required' });
    }

    let analysis;
    try {
      analysis = await engine.analyze(fen, depth, multiLine, moveTime, latestOnly);
    } catch (err) {
      if (err.superseded) return res.status(409).json({ error: err.message, superseded: true });
      throw err;
    }
    
    // Get opening info with randomized variation suggestions
    const book = openingBook ? openingBook.lookup(fen, true) : null;
    const endgame = endgameDB ? endgameDB.evaluateEndgame(fen) : null;

    res.json({
      fen,
      analysis,
      opening: book,
      endgame,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Analysis error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get best moves
app.post('/best-moves', async (req, res) => {
  try {
    if (!engine) {
      return res.status(400).json({ error: 'Engine not initialized' });
    }

    const { fen, count = 5, depth = 20 } = req.body;

    if (!fen) {
      return res.status(400).json({ error: 'FEN required' });
    }

    const moves = await engine.getBestMoves(fen, count, depth);
    res.json({ fen, moves });
  } catch (error) {
    console.error('Best moves error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Evaluate position
app.post('/evaluate', async (req, res) => {
  try {
    if (!engine) {
      return res.status(400).json({ error: 'Engine not initialized' });
    }

    const { fen, depth = 15 } = req.body;

    if (!fen) {
      return res.status(400).json({ error: 'FEN required' });
    }

    const evaluation = await engine.evaluate(fen, depth);
    res.json({ fen, ...evaluation });
  } catch (error) {
    console.error('Evaluation error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Analyze full game
app.post('/analyze-game', async (req, res) => {
  try {
    if (!analyzer) {
      return res.status(400).json({ error: 'Analyzer not initialized' });
    }

    const { pgn, depth = 18 } = req.body;

    if (!pgn) {
      return res.status(400).json({ error: 'PGN required' });
    }

    const gameAnalysis = await analyzer.analyzeGame(pgn, depth);
    res.json(gameAnalysis);
  } catch (error) {
    console.error('Game analysis error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get opening book info
app.post('/opening-info', async (req, res) => {
  try {
    if (!openingBook) {
      return res.status(400).json({ error: 'Opening book not loaded' });
    }

    const { fen, randomVariation = true } = req.body;

    if (!fen) {
      return res.status(400).json({ error: 'FEN required' });
    }

    // randomVariation defaults to true - gives varied opening suggestions
    const info = openingBook.lookup(fen, randomVariation);
    res.json(info || { message: 'Position not in opening book' });
  } catch (error) {
    console.error('Opening info error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get endgame tablebase info
app.post('/endgame-info', async (req, res) => {
  try {
    if (!endgameDB) {
      return res.status(400).json({ error: 'Endgame database not loaded' });
    }

    const { fen } = req.body;

    if (!fen) {
      return res.status(400).json({ error: 'FEN required' });
    }

    const info = endgameDB.getEndgameStats(fen);
    res.json(info || { message: 'Position not in endgame database' });
  } catch (error) {
    console.error('Endgame info error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get all available tablebases
app.get('/tablebases', async (req, res) => {
  try {
    if (!endgameDB) {
      return res.status(400).json({ error: 'Endgame database not loaded' });
    }

    const tablebases = endgameDB.getAllTablebases();
    res.json({ count: tablebases.length, tablebases });
  } catch (error) {
    console.error('Tablebases error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Analyze with time limit
app.post('/analyze-time', async (req, res) => {
  try {
    if (!engine) {
      return res.status(400).json({ error: 'Engine not initialized' });
    }

    const { fen, timeMs = 2000 } = req.body;

    if (!fen) {
      return res.status(400).json({ error: 'FEN required' });
    }

    const result = await engine.analyzeWithTime(fen, timeMs);
    res.json(result);
  } catch (error) {
    console.error('Time-based analysis error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Analyze with node limit
app.post('/analyze-nodes', async (req, res) => {
  try {
    if (!engine) {
      return res.status(400).json({ error: 'Engine not initialized' });
    }

    const { fen, nodes = 1000000 } = req.body;

    if (!fen) {
      return res.status(400).json({ error: 'FEN required' });
    }

    const result = await engine.analyzeWithNodes(fen, nodes);
    res.json(result);
  } catch (error) {
    console.error('Node-based analysis error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Performance test (perft)
app.post('/perft', async (req, res) => {
  try {
    if (!engine) {
      return res.status(400).json({ error: 'Engine not initialized' });
    }

    const { fen, depth = 5 } = req.body;

    if (!fen) {
      return res.status(400).json({ error: 'FEN required' });
    }

    const result = await engine.analyzePerft(fen, depth);
    res.json(result);
  } catch (error) {
    console.error('Perft error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get current engine options
app.get('/options', async (req, res) => {
  try {
    if (!engine) {
      return res.status(400).json({ error: 'Engine not initialized' });
    }

    const options = await engine.getOptions();
    res.json(options);
  } catch (error) {
    console.error('Options error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get engine info
app.get('/engine-info', async (req, res) => {
  try {
    if (!engine) {
      return res.status(400).json({ error: 'Engine not initialized' });
    }

    const info = await engine.getEngineInfo();
    res.json(info);
  } catch (error) {
    console.error('Engine info error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Set engine options
app.post('/engine-options', async (req, res) => {
  try {
    if (!engine) {
      return res.status(400).json({ error: 'Engine not initialized' });
    }

    const { options } = req.body;

    if (!options) {
      return res.status(400).json({ error: 'Options required' });
    }

    await engine.setOptions(options);
    res.json({ success: true, options });
  } catch (error) {
    console.error('Set options error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Shutdown engine
app.post('/shutdown', async (req, res) => {
  try {
    if (engine) {
      await engine.quit();
    }
    res.json({ success: true, message: 'Engine shut down' });
  } catch (error) {
    console.error('Shutdown error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Error handling
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(PORT, () => {
  console.log(`\n🚀 Chess Stockfish Backend Server running on http://localhost:${PORT}`);
  console.log(`📦 Stockfish: ${STOCKFISH_PATH}`);
  ensureInit()
    .then(() => console.log('✅ Stockfish ready\n'))
    .catch((err) => console.error('❌ Stockfish failed to start:', err.message, '\n'));
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nShutting down...');
  if (engine) {
    await engine.quit();
  }
  process.exit(0);
});
