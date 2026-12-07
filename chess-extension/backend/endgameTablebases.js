export class EndgameTablebases {
  constructor() {
    this.tablebases = new Map();
    this.loadTablebases();
  }

  loadTablebases() {
    // Syzygy tablebase information and patterns
    // This is representative data - full Syzygy tablebases are very large files
    
    this.tablebases.set('KPk', {
      name: 'King and Pawn vs King',
      pieces: 3,
      dtm: 'varies',
      wdl: { win: 45, draw: 15, loss: 40 },
      notes: 'Depends heavily on pawn position and opposition.',
      tips: ['Opposition is key', 'Control the queening square', 'Don\'t advance too early']
    });

    this.tablebases.set('KQk', {
      name: 'Queen vs King',
      pieces: 3,
      dtm: 'max 10 moves to mate',
      wdl: { win: 99, draw: 0, loss: 1 },
      notes: 'Always winning with correct play.',
      tips: ['Use queen actively', 'Drive king to edge', 'Mate on first rank or file']
    });

    this.tablebases.set('KRk', {
      name: 'Rook vs King',
      pieces: 3,
      dtm: 'max 16 moves to mate',
      wdl: { win: 99, draw: 0, loss: 1 },
      notes: 'Always winning but requires technique.',
      tips: ['Use rook to cut king off', 'Drive king to edge', 'Create escape squares']
    });

    this.tablebases.set('KBBk', {
      name: 'Two Bishops vs King',
      pieces: 4,
      dtm: 'max 19 moves to mate',
      wdl: { win: 99, draw: 0, loss: 1 },
      notes: 'Always winning. Mate in corner.',
      tips: ['Control long diagonal', 'Restrict king movement', 'Coordinate bishops']
    });

    this.tablebases.set('KBNk', {
      name: 'Bishop and Knight vs King',
      pieces: 4,
      dtm: 'max 19 moves to mate',
      wdl: { win: 95, draw: 4, loss: 1 },
      notes: 'Very difficult to win. Mate in corner with specific color.',
      tips: ['Know the mating pattern', 'Knight controls key squares', 'Patience required']
    });

    this.tablebases.set('KRPk', {
      name: 'Rook and Pawn vs King',
      pieces: 4,
      dtm: 'varies',
      wdl: { win: 95, draw: 4, loss: 1 },
      notes: 'Almost always winning.',
      tips: ['Activate rook', 'Support pawn advance', 'Avoid stalemate']
    });

    this.tablebases.set('KQPk', {
      name: 'Queen and Pawn vs King',
      pieces: 4,
      dtm: 'varies',
      wdl: { win: 98, draw: 1, loss: 1 },
      notes: 'Overwhelming material advantage.',
      tips: ['Coordinate queen and pawn', 'Drive king away', 'Promote safely']
    });

    this.tablebases.set('KBPk', {
      name: 'Bishop and Pawn vs King',
      pieces: 4,
      dtm: 'varies',
      wdl: { win: 85, draw: 10, loss: 5 },
      notes: 'Usually winning, but pawn position matters.',
      tips: ['Advance pawn', 'Support with bishop', 'Watch for drawn positions']
    });

    this.tablebases.set('KNPk', {
      name: 'Knight and Pawn vs King',
      pieces: 4,
      dtm: 'varies',
      wdl: { win: 70, draw: 20, loss: 10 },
      notes: 'Pawn position is critical.',
      tips: ['Knight restricts king', 'Pawn advance is key', 'Avoid perpetual check']
    });

    this.tablebases.set('KQKQ', {
      name: 'Queen vs Queen',
      pieces: 4,
      dtm: 'theoretically drawn',
      wdl: { win: 0, draw: 100, loss: 0 },
      notes: 'Theoretical draw with best play.',
      tips: ['Avoid blunders', 'Perpetual check is possible', 'Exchange carefully']
    });

    this.tablebases.set('KRKR', {
      name: 'Rook vs Rook',
      pieces: 4,
      dtm: 'theoretically drawn',
      wdl: { win: 0, draw: 100, loss: 0 },
      notes: 'Theoretical draw with best play.',
      tips: ['Active rook', 'Control center', 'Avoid back rank']
    });

    this.tablebases.set('KBKB', {
      name: 'Bishop vs Bishop (same color)',
      pieces: 4,
      dtm: 'theoretically drawn',
      wdl: { win: 0, draw: 100, loss: 0 },
      notes: 'Draw if both on same color squares.',
      tips: ['Avoid blunders', 'Trade pieces carefully']
    });

    this.tablebases.set('KBKN', {
      name: 'Bishop vs Knight',
      pieces: 4,
      dtm: 'theoretically drawn',
      wdl: { win: 5, draw: 90, loss: 5 },
      notes: 'Generally drawn but depends on pawn structure.',
      tips: ['Avoid blunders', 'Pawn position is key', 'Activity matters']
    });

    this.tablebases.set('KPkp', {
      name: 'King and Pawn vs King and Pawn',
      pieces: 4,
      dtm: 'varies greatly',
      wdl: { win: 30, draw: 40, loss: 30 },
      notes: 'Depends on pawn positions, opposition, and tempo.',
      tips: ['Opposition is crucial', 'Create passed pawns', 'Race to queen']
    });
  }

  lookup(fen) {
    // Extract material signature from FEN
    const signature = this.getMaterialSignature(fen);
    return this.tablebases.get(signature) || null;
  }

  getMaterialSignature(fen) {
    // Convert FEN to material signature (e.g., KQk, KRPk)
    const piecePart = fen.split(' ')[0];
    
    let signature = '';
    
    // Count pieces
    const whiteKing = piecePart.includes('K') ? 'K' : '';
    const blackKing = piecePart.includes('k') ? 'k' : '';
    
    const pieces = piecePart.replace(/[0-8/]/g, '').split('');
    const whitePieces = pieces.filter(p => p === p.toUpperCase() && p !== 'K').sort().join('');
    const blackPieces = pieces.filter(p => p === p.toLowerCase() && p !== 'k').sort().join('');
    
    signature = whiteKing + whitePieces + blackKing + blackPieces;
    
    return signature;
  }

  isTablebaseMaterial(fen) {
    // Check if position has tablebase available (5 pieces or less)
    const signature = this.getMaterialSignature(fen);
    return signature.length <= 5;
  }

  getEndgameStats(fen) {
    const info = this.lookup(fen);
    if (!info) return null;

    return {
      type: info.name,
      material: this.getMaterialSignature(fen),
      winDrawLoss: info.wdl,
      mateDistance: info.dtm,
      tips: info.tips,
      notes: info.notes
    };
  }

  evaluateEndgame(fen) {
    // Provide evaluation guidance for endgames
    const info = this.lookup(fen);
    if (!info) return null;

    const result = {
      tablebaseHit: true,
      position: info.name,
      material: this.getMaterialSignature(fen),
      assessment: this.assessPosition(info.wdl),
      tips: info.tips
    };

    return result;
  }

  assessPosition(wdl) {
    if (wdl.win > 70) return 'Winning';
    if (wdl.win > 40) return 'Better';
    if (Math.abs(wdl.win - wdl.loss) < 20) return 'Drawn/Balanced';
    if (wdl.loss > 70) return 'Losing';
    return 'Unclear';
  }

  getAllTablebases() {
    const result = [];
    for (const [signature, info] of this.tablebases) {
      result.push({
        signature,
        name: info.name,
        pieces: info.pieces,
        wdl: info.wdl
      });
    }
    return result;
  }
}
