export class GameAnalyzer {
  constructor(engine, openingBook) {
    this.engine = engine;
    this.openingBook = openingBook;
  }

  async analyzeGame(pgn, depth = 18) {
    // Parse PGN and analyze each position
    const moves = this.parsePGN(pgn);
    const analysis = {
      moves: [],
      stats: {
        totalMoves: moves.length,
        bestMoves: 0,
        inaccuracies: 0,
        mistakes: 0,
        blunders: 0,
        avgEval: 0
      }
    };

    let fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    let totalEval = 0;

    for (let i = 0; i < moves.length; i++) {
      const move = moves[i];
      
      try {
        // Analyze position before move
        const evaluation = await this.engine.evaluate(fen, depth);
        const beforeEval = evaluation.score.value;
        const bestMove = evaluation.bestMove;

        // Check if move is best
        const isBestMove = move === bestMove;
        
        // Calculate evaluation drop
        const moveAnalysis = await this.engine.evaluate(fen + ` ${move}`, depth - 2);
        const afterEval = moveAnalysis.score.value;
        const evalDrop = Math.abs(afterEval - beforeEval);

        // Classify move
        let moveClass = 'best';
        if (!isBestMove) {
          if (evalDrop < 50) moveClass = 'good';
          else if (evalDrop < 150) moveClass = 'inaccuracy';
          else if (evalDrop < 300) moveClass = 'mistake';
          else moveClass = 'blunder';
        }

        analysis.moves.push({
          moveNumber: Math.floor(i / 2) + 1,
          isWhite: i % 2 === 0,
          move,
          evaluation: beforeEval,
          afterEval,
          evalDrop,
          bestMove,
          classification: moveClass,
          depth: evaluation.depth,
          pv: evaluation.pv
        });

        // Update stats
        if (moveClass === 'best') analysis.stats.bestMoves++;
        if (moveClass === 'inaccuracy') analysis.stats.inaccuracies++;
        if (moveClass === 'mistake') analysis.stats.mistakes++;
        if (moveClass === 'blunder') analysis.stats.blunders++;
        
        totalEval += beforeEval;

      } catch (error) {
        console.error(`Error analyzing move ${i}:`, error);
      }
    }

    analysis.stats.avgEval = Math.round(totalEval / moves.length);
    return analysis;
  }

  parsePGN(pgn) {
    // Simple PGN parser - extracts moves
    const moves = [];
    
    // Remove headers
    let content = pgn.replace(/\[.*?\]/g, '');
    
    // Extract moves
    const moveRegex = /\b([a-h][1-8]|O-O-O|O-O|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[!?]*\b/g;
    let match;
    
    while ((match = moveRegex.exec(content)) !== null) {
      const move = match[1];
      if (move && !move.match(/^\d+\.?$/)) {
        moves.push(move);
      }
    }
    
    return moves;
  }

  findWeaknesses(analysis) {
    // Identify patterns in mistakes
    const weaknesses = {
      blunders: analysis.moves.filter(m => m.classification === 'blunder'),
      mistakes: analysis.moves.filter(m => m.classification === 'mistake'),
      inaccuracies: analysis.moves.filter(m => m.classification === 'inaccuracy')
    };

    return {
      count: {
        blunders: weaknesses.blunders.length,
        mistakes: weaknesses.mistakes.length,
        inaccuracies: weaknesses.inaccuracies.length
      },
      details: weaknesses
    };
  }

  getGameSummary(analysis) {
    return {
      accuracy: ((analysis.stats.bestMoves / analysis.stats.totalMoves) * 100).toFixed(1),
      bestMoves: analysis.stats.bestMoves,
      inaccuracies: analysis.stats.inaccuracies,
      mistakes: analysis.stats.mistakes,
      blunders: analysis.stats.blunders,
      avgEvaluation: analysis.stats.avgEval,
      criticalMoments: analysis.moves.filter(
        m => Math.abs(m.evalDrop) > 150
      ).length
    };
  }
}
