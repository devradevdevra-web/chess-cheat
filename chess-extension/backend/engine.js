import { spawn } from 'child_process';
import { EventEmitter } from 'events';
import os from 'os';

// Speed notes:
// - Threads/Hash are applied at startup (ENGINE_THREADS / ENGINE_HASH in .env,
//   default: all cores but two, 256 MB). Stockfish's default is 1 thread / 16 MB.
// - The top N moves come from ONE search with MultiPV, not N searches.
// - No `ucinewgame` per request, so the hash table carries over while you step
//   through a game and nearby positions are found much faster.
// - Every search has a time cap (`go depth D movetime T`, whichever comes first).
// - Only one search runs at a time. A new request stops the running one
//   (it still returns its best result so far), so the newest position wins.
// - Engine output is only logged when ENGINE_DEBUG=1.

let DEBUG = false; // set from ENGINE_DEBUG=1 in init() (after .env is loaded)
const DEFAULT_THREADS = Math.max(1, (os.cpus()?.length || 2) - 2);

export class StockfishEngine extends EventEmitter {
  constructor(pathToEngine, { threads, hash } = {}) {
    super();
    this.path = pathToEngine;
    this.process = null;
    this.isReady = false;
    this.lineBuffer = '';
    this.currentAnalysis = null;
    this.engineName = 'Stockfish';
    this.options = {
      Threads: +(threads || process.env.ENGINE_THREADS || DEFAULT_THREADS),
      Hash: +(hash || process.env.ENGINE_HASH || 256),
      MultiPV: 1,
    };
    this.current = null;        // the running search, if any
    this.queue = Promise.resolve();
    this.searchSeq = 0;
    this.latestOnlyId = 0;
  }

  async init() {
    DEBUG = process.env.ENGINE_DEBUG === '1';
    this.process = spawn(this.path, [], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    this.process.stdout.on('data', (d) => this.handleOutput(d.toString()));
    this.process.stderr.on('data', (d) => console.error('Stockfish stderr:', d.toString()));
    this.process.on('exit', (code) => {
      this.isReady = false;
      if (this.current) this.current.reject(new Error(`Stockfish exited (code ${code})`));
    });

    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Stockfish initialization timeout')), 5000);
      this.process.once('error', (err) => { clearTimeout(timeout); reject(err); });
      this.once('uciok', () => { clearTimeout(timeout); resolve(); });
      this.send('uci');
    });

    for (const [k, v] of Object.entries(this.options)) this.send(`setoption name ${k} value ${v}`);
    await this.waitReady();
    this.isReady = true;
    console.log(`✓ ${this.engineName} ready: ${this.options.Threads} threads, ${this.options.Hash} MB hash`);
  }

  send(command) {
    if (this.process?.stdin?.writable) {
      this.process.stdin.write(command + '\n');
      if (DEBUG) console.log(`> ${command}`);
    }
  }

  waitReady(timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('Stockfish not responding')), timeoutMs);
      this.once('readyok', () => { clearTimeout(t); resolve(); });
      this.send('isready');
    });
  }

  handleOutput(output) {
    this.lineBuffer += output;
    const lines = this.lineBuffer.split('\n');
    this.lineBuffer = lines.pop() || '';

    for (let line of lines) {
      line = line.trim();
      if (!line) continue;
      if (DEBUG) console.log(`< ${line}`);
      this.emit('line', line);

      if (line.startsWith('id name ')) this.engineName = line.slice(8);
      else if (line === 'uciok') this.emit('uciok');
      else if (line === 'readyok') this.emit('readyok');
      else if (line.startsWith('info') && line.includes(' pv ')) this.parseInfo(line);
      else if (line.startsWith('bestmove')) this.emit('bestmove', line);
    }
  }

  parseInfo(line) {
    const num = (re) => { const m = line.match(re); return m ? parseInt(m[1]) : undefined; };
    const info = {
      depth: num(/ depth (\d+)/),
      seldepth: num(/ seldepth (\d+)/),
      multipv: num(/ multipv (\d+)/) || 1,
      nodes: num(/ nodes (\d+)/),
      nps: num(/ nps (\d+)/),
      time: num(/ time (\d+)/),
    };
    const score = line.match(/ score (cp|mate) (-?\d+)/);
    if (score) info.score = { type: score[1], value: parseInt(score[2]) };
    info.bound = / (lower|upper)bound/.test(line);
    const pv = line.match(/ pv (.+)$/);
    info.pv = pv ? pv[1].split(/\s+/) : [];
    if (info.multipv === 1) this.currentAnalysis = info;
    this.emit('info', info);
  }

  // Core search. Runs searches one at a time.
  // latestOnly (used by the live board overlay): a newer latestOnly request
  // stops this one early, or skips it if it hasn't started yet. Other searches
  // (popup, game analysis) always run to completion.
  // Returns { bestMove, lines: [info per multipv, best first], time }.
  search({ fen, moves = [], depth = 20, multiPV = 1, moveTime = 2000, nodes, latestOnly = false } = {}) {
    const id = ++this.searchSeq;
    if (latestOnly) {
      this.latestOnlyId = id;
      if (this.current?.latestOnly) this.send('stop');
    }
    const run = async () => {
      if (!this.isReady) throw new Error('Engine not ready');
      if (latestOnly && id !== this.latestOnlyId) {
        const err = new Error('Superseded by a newer position');
        err.superseded = true;
        throw err;
      }
      if (this.options.MultiPV !== multiPV) {
        this.send(`setoption name MultiPV value ${multiPV}`);
        this.options.MultiPV = multiPV;
      }
      return new Promise((resolve, reject) => {
        const started = Date.now();
        const lines = new Map();
        const onInfo = (info) => {
          // Keep the latest exact result for each line; bound results are partial.
          const prev = lines.get(info.multipv);
          if (!info.bound || !prev || prev.depth < info.depth) lines.set(info.multipv, info);
        };
        const cleanup = () => {
          this.removeListener('info', onInfo);
          this.removeListener('bestmove', onBest);
          clearTimeout(safety);
          this.current = null;
        };
        const onBest = (line) => {
          cleanup();
          const bestMove = line.split(/\s+/)[1];
          const sorted = [...lines.values()]
            .filter((l) => l.pv.length && l.score)
            .sort((a, b) => a.multipv - b.multipv);
          resolve({ bestMove: bestMove === '(none)' ? null : bestMove, lines: sorted, time: Date.now() - started });
        };
        // If Stockfish never answers, stop it rather than hang the request.
        const safety = setTimeout(() => this.send('stop'), (moveTime || 30000) + 5000);
        this.current = { latestOnly, reject: (e) => { cleanup(); reject(e); } };
        this.on('info', onInfo);
        this.on('bestmove', onBest);

        this.send(`position fen ${fen}${moves.length ? ' moves ' + moves.join(' ') : ''}`);
        const limits = [];
        if (depth) limits.push(`depth ${depth}`);
        if (moveTime) limits.push(`movetime ${moveTime}`);
        if (nodes) limits.push(`nodes ${nodes}`);
        this.send(`go ${limits.join(' ') || 'depth 20'}`);
      });
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }

  // Top `multiLine` candidate moves for the side to move, from one MultiPV search.
  // Shape kept compatible with the extension: [{ move, analysis: { depth, score, pv, ... } }]
  async analyze(fen, depth = 20, multiLine = 3, moveTime = 2000, latestOnly = false) {
    const r = await this.search({ fen, depth, multiPV: Math.max(1, +multiLine || 1), moveTime, latestOnly });
    return r.lines.map((l) => ({ move: l.pv[0], analysis: { ...l, time: r.time } }));
  }

  async evaluate(fen, depth = 15, moveTime = 3000) {
    const r = await this.search({ fen, depth, multiPV: 1, moveTime });
    const l = r.lines[0];
    return {
      depth: l?.depth || 0,
      score: l?.score || { type: 'cp', value: 0 },
      bestMove: r.bestMove || 'none',
      pv: l?.pv || [],
      time: r.time,
      nodes: l?.nodes || 0,
      nps: l?.nps || 0,
    };
  }

  async getBestMoves(fen, count = 5, depth = 20, moveTime = 3000) {
    const lines = await this.analyze(fen, depth, count, moveTime);
    return lines.map((a) => ({ move: a.move, evaluation: a.analysis.score, depth: a.analysis.depth, pv: a.analysis.pv }));
  }

  async getEngineInfo() {
    return { name: this.engineName, version: this.engineName.replace(/^Stockfish\s*/, '') || 'unknown', ready: this.isReady, threads: this.options.Threads, hash: this.options.Hash };
  }

  async setOptions(options) {
    if (this.current) this.send('stop');
    await this.queue;
    for (const [key, value] of Object.entries(options)) {
      this.send(`setoption name ${key} value ${value}`);
      this.options[key] = isNaN(+value) ? value : +value;
    }
    await this.waitReady();
  }

  async getOptions() {
    return { threads: this.options.Threads, hash: this.options.Hash, multiPV: this.options.MultiPV };
  }

  async analyzeWithTime(fen, timeMs = 2000) {
    const r = await this.search({ fen, depth: 0, moveTime: timeMs });
    return { bestMove: r.bestMove || 'none', analysis: r.lines[0] || null };
  }

  async analyzeWithNodes(fen, nodes = 1000000) {
    const r = await this.search({ fen, depth: 0, moveTime: 0, nodes });
    return { bestMove: r.bestMove || 'none', analysis: r.lines[0] || null };
  }

  async analyzePerft(fen, depth = 5) {
    if (this.current) this.send('stop');
    await this.queue;
    return new Promise((resolve) => {
      const start = Date.now();
      const onLine = (line) => {
        const m = line.match(/^Nodes searched\s*:\s*(\d+)/);
        if (!m) return;
        this.removeListener('line', onLine);
        const time = Math.max(1, Date.now() - start);
        const nodes = parseInt(m[1]);
        resolve({ depth, nodes, time, nps: Math.round(nodes / (time / 1000)) });
      };
      this.on('line', onLine);
      this.send(`position fen ${fen}`);
      this.send(`go perft ${depth}`);
    });
  }

  async quit() {
    if (!this.process) return;
    await new Promise((resolve) => {
      const t = setTimeout(() => { this.process.kill(); resolve(); }, 2000);
      this.process.once('exit', () => { clearTimeout(t); resolve(); });
      this.send('quit');
    });
  }
}
