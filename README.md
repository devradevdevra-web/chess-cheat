# Chess.com Stockfish Analyzer Browser Extension

A powerful browser extension that integrates Stockfish chess engine analysis directly into chess.com, providing real-time evaluations and best move suggestions.

## Features

- 🔍 **Real-time Position Analysis** - Analyze any position on chess.com with Stockfish
- 📊 **Evaluation Scores** - Get precise centipawn evaluations
- 🎯 **Best Move Suggestions** - See the top recommended moves
- ⚙️ **Adjustable Depth** - Control analysis depth from 10 to 30 plies
- 📋 **FEN Extraction** - Export positions as FEN notation
- 🌙 **Dark Mode Support** - Comfortable UI for any time of day

## Installation

### Prerequisites
- Chrome or Chromium-based browser (Edge, Brave, etc.)
- Stockfish 11 or later (automatically loaded from CDN)

### Setup Instructions

1. **Clone or Download** this extension folder to your computer
   
2. **Open Chrome Extensions Page**
   - Go to `chrome://extensions`
   - Enable "Developer mode" (top right corner)

3. **Load the Extension**
   - Click "Load unpacked"
   - Select the `chess-extension` folder
   - The extension will appear in your extensions list

4. **Verify Installation**
   - Visit https://www.chess.com
   - Look for the chess analyzer icon in your extension menu
   - Click the extension popup to test

## Usage

### Basic Analysis
1. Go to any chess.com page with a board visible
2. Click the extension icon in the browser toolbar
3. Click "🔍 Analyze Position"
4. Wait for analysis to complete
5. View the evaluation, best move, and legal move suggestions

### Keyboard Shortcut
- You can set a keyboard shortcut for quick analysis (see Chrome extensions settings)

### Settings
- Adjust analysis **depth** (deeper = more accurate but slower)
- Adjust **time per move** for analysis duration
- Settings are automatically saved

## How It Works

### Technical Architecture

```
Chess.com Page
     ↓
Content Script (extracts FEN)
     ↓
Background Worker (Stockfish)
     ↓
Popup UI (displays results)
```

### Component Breakdown

- **manifest.json** - Extension configuration and permissions
- **content.js** - Extracts board position from chess.com DOM
- **background.js** - Manages Stockfish engine process
- **popup.js** - Handles UI interactions and analysis workflow
- **popup.html/css** - User interface

## Limitations & Notes

- Stockfish.js runs in the browser, so analysis is limited to your computer's processing power
- Chess.com board position extraction depends on their DOM structure (may need updates)
- Real-time analysis during games may be blocked by chess.com's terms of service on some game modes
- Use for analysis and learning, not to gain unfair advantage in rated games

## Future Enhancements

- [ ] Integration with your local stockfish-windows-x86-64-universal.exe
- [ ] Opening book database
- [ ] Endgame tablebase support
- [ ] Multi-line analysis (principal variations)
- [ ] Game history analysis
- [ ] Move history/game annotations
- [ ] Chrome sync for settings

## Troubleshooting

### "Could not read board position"
- Make sure you're on chess.com (not lichess.org or other chess sites)
- Check that the board is visible and loaded
- Try refreshing the page

### Extension not responding
- Reload the extension: go to `chrome://extensions` and toggle it off/on
- Clear extension storage: Chrome → Settings → Privacy → Clear browsing data

### Analysis is slow
- Reduce the depth setting to get faster results
- Close other heavy applications to free up CPU
- Try reducing time-per-move setting

## Contributing

To improve this extension:
1. Test on different board positions
2. Report any chess.com DOM structure changes
3. Suggest new features or improvements

## Legal & Ethics

- For **learning and analysis only**
- Not for cheating on rated games (violates chess.com terms)
- Stockfish is open-source and free to use
- Respect chess.com's terms of service

## License

MIT - Feel free to modify and distribute

## Resources

- [Stockfish Documentation](https://github.com/official-stockfish/Stockfish)
- [Chrome Extension Docs](https://developer.chrome.com/docs/extensions/)
- [chess.com API](https://www.chess.com/news/view/chess-com-api)
- [FEN Notation](https://en.wikipedia.org/wiki/Forsyth%E2%80%93Edwards_Notation)

---

**Note**: This extension uses Stockfish.js loaded from a CDN. For better performance or to use your local Stockfish executable, you would need to set up a local backend server.

## Automatic board detection

- `page-hook.js` runs in the page's MAIN world and reads chess.com's own board object:
  `document.querySelector('wc-chess-board').game.getFEN()`. It pushes the position to
  `content.js` with `window.postMessage` whenever it changes.
- `content.js` answers the popup's `getPosition` request. If the hook can't find the board,
  it falls back to the piece classes in the DOM (`piece wp square-52` = white pawn on e2),
  but only on analysis/review pages.
- **Fair play:** detection is off while a game is in progress (`game.getMode().name === 'playing'`
  and the game isn't over). It works on the Analysis board, in game review, and once a game ends.
  Manual FEN input still works everywhere.
